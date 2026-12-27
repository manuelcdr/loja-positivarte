"""Amplia uma arte pequena até o tamanho de impressão (1800 x 2550), com IA, sem embaçar. Antes do cadastro.

Uso: python3 ferramentas/pecas/amplia.py arte.png arte-grande.png
(precisa de numpy, opencv-python-headless e ncnn; leva uns minutos, só com o processador)

Rode na arte e no fundo. O relevo não precisa: o cadastro só pede o mesmo formato. A IA inventa um pouco de detalhe:
compare as letras e os rostos com o original antes de usar.
"""
import io
import json
import os
import sys
import tempfile
import urllib.request
import zipfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import cv2
import ncnn
import numpy as np

# Real-ESRGAN (licença BSD), do pacote do PyPI: são 33 MB, por isso não ficam no repositório
PACOTE = 'https://pypi.org/pypi/realesrgan-ncnn-py/2.0.0/json'
MODELO = 'realesrgan-x4plus'
ONDE = Path(tempfile.gettempdir()) / 'positivarte-amplia'
VEZES = 4
# em pontos: vai em pedaços que se sobrepõem, para não aparecer emenda. Pedaço maior estoura a memória
LADO, BORDA = 128, 12
IDEAL = (1800, 2550)


def busca_modelo():
    if all((ONDE / (MODELO + fim)).exists() for fim in ('.param', '.bin')):
        return
    ONDE.mkdir(exist_ok=True)
    arquivos = json.load(urllib.request.urlopen(PACOTE))['urls']
    roda = next(a['url'] for a in arquivos if a['filename'].endswith('.whl'))
    with zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(roda).read())) as pacote:
        for fim in ('.param', '.bin'):
            (ONDE / (MODELO + fim)).write_bytes(pacote.read(f'realesrgan_ncnn_py/models/{MODELO}{fim}'))


def abre_rede():
    global rede
    rede = ncnn.Net()
    rede.opt.num_threads = 1
    rede.load_param(str(ONDE / (MODELO + '.param')))
    rede.load_model(str(ONDE / (MODELO + '.bin')))


def amplia_pedaco(pedido):
    pedaco, x, y, w, h = pedido
    valores = np.ascontiguousarray(pedaco[..., ::-1].transpose(2, 0, 1).astype(np.float32) / 255)
    # a cópia fica: sem ela, a rede lê uma memória que já foi solta e a cor sai trocada
    entrada = ncnn.Mat(valores).clone()
    conta = rede.create_extractor()
    conta.input('data', entrada)
    saida = np.array(conta.extract('output')[1]).copy().transpose(1, 2, 0)[..., ::-1]
    b = BORDA * VEZES
    miolo = saida[b : b + h * VEZES, b : b + w * VEZES]
    return x, y, w, h, (np.clip(miolo, 0, 1) * 255 + 0.5).astype(np.uint8)


def amplia(imagem):
    h, w = imagem.shape[:2]
    com_borda = cv2.copyMakeBorder(imagem, BORDA, BORDA, BORDA, BORDA, cv2.BORDER_REFLECT_101)
    pedidos = []
    for y in range(0, h, LADO):
        for x in range(0, w, LADO):
            l, a = min(LADO, w - x), min(LADO, h - y)
            pedidos.append((com_borda[y : y + a + 2 * BORDA, x : x + l + 2 * BORDA].copy(), x, y, l, a))
    grande = np.zeros((h * VEZES, w * VEZES, 3), np.uint8)
    # se faltar memória e um processo cair, este tipo de fila avisa; o Pool comum esperaria para sempre
    with ProcessPoolExecutor(min(4, os.cpu_count()), initializer=abre_rede) as fila:
        for x, y, l, a, pronto in fila.map(amplia_pedaco, pedidos):
            grande[y * VEZES : (y + a) * VEZES, x * VEZES : (x + l) * VEZES] = pronto
    return grande


def devolve_cor(grande, original):
    """A IA muda um pouco o tom. O detalhe fica o dela; a cor de cada região volta a ser a do original."""
    h, w = original.shape[:2]
    pequena = cv2.resize(grande, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32)
    falta = cv2.GaussianBlur(original.astype(np.float32) - pequena, (0, 0), 6)
    falta = cv2.resize(falta, grande.shape[1::-1], interpolation=cv2.INTER_LINEAR)
    return np.clip(grande + falta + 0.5, 0, 255).astype(np.uint8)


if __name__ == '__main__':
    imagem = cv2.imread(sys.argv[1])
    if imagem is None:
        sys.exit('Não consegui abrir ' + sys.argv[1])
    h, w = imagem.shape[:2]
    menor, maior = IDEAL
    falta = max((menor if w < h else maior) / w, (maior if w < h else menor) / h)
    if falta <= 1:
        sys.exit('Já está no tamanho ideal.')
    busca_modelo()
    grande = amplia(imagem)
    # reduzir de 4x para o tamanho certo também limpa o que a IA exagerou
    escala = min(1, falta / VEZES)
    grande = cv2.resize(grande, None, fx=escala, fy=escala, interpolation=cv2.INTER_AREA)
    cv2.imwrite(sys.argv[2], devolve_cor(grande, imagem))
    print(f'{w} x {h} virou {grande.shape[1]} x {grande.shape[0]}')
