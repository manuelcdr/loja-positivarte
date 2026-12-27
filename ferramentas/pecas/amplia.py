"""Amplia uma imagem com IA, sem embaçar. Quem chama é o amplia.mjs, que instala o que falta: npm run amplia

Uso: python3 amplia.py entrada saida
Saída .png: a imagem inteira, com ao menos 1800 x 2550, para cadastrar. Saída .jpg: pronta para public/artes, no A5 a
300 pontos por polegada. Ao lado do modelo fica uma imagem para conferir, com o antes em cima e o depois embaixo.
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
PRONTA = (1748, 2480)  # MAIOR_ALTA, em src/pecas/processa.ts, no formato da imagem da loja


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


def corta_no_a5(imagem):
    """O mesmo corte de src/pecas/processa.ts: o centro, no formato da imagem da loja."""
    h, w = imagem.shape[:2]
    largura, altura = PRONTA if w < h else PRONTA[::-1]
    escala = max(largura / w, altura / h)
    tamanho = max(largura, round(w * escala)), max(altura, round(h * escala))
    imagem = cv2.resize(imagem, tamanho, interpolation=cv2.INTER_AREA if escala < 1 else cv2.INTER_CUBIC)
    x, y = (tamanho[0] - largura) // 2, (tamanho[1] - altura) // 2
    return imagem[y : y + altura, x : x + largura]


def folha_de_conferir(antes, depois, lado=420):
    """Os quatro pedaços com mais detalhe, que é onde a IA pode inventar."""
    antes = cv2.resize(antes, depois.shape[1::-1], interpolation=cv2.INTER_CUBIC)
    traco = np.abs(cv2.Laplacian(cv2.cvtColor(depois, cv2.COLOR_BGR2GRAY), cv2.CV_32F))
    h, w = traco.shape
    cantos = [(x, y) for y in range(0, h - lado + 1, lado) for x in range(0, w - lado + 1, lado)]
    cantos.sort(key=lambda c: -traco[c[1] : c[1] + lado, c[0] : c[0] + lado].mean())
    corta = lambda im, x, y: im[y : y + lado, x : x + lado]
    return np.hstack([np.vstack([corta(im, x, y) for im in (antes, depois)]) for x, y in cantos[:4]])


if __name__ == '__main__':
    entrada, saida = sys.argv[1:3]
    original = cv2.imread(entrada)
    if original is None:
        sys.exit('Não consegui abrir ' + entrada)
    h, w = original.shape[:2]
    em_pe = w < h
    pronta = saida.endswith('.jpg')
    if w >= PRONTA[not em_pe] and h >= PRONTA[em_pe]:
        print(f'{entrada} já tem {w} x {h}: não precisa ampliar.')
        grande = original
    else:
        busca_modelo()
        print(f'Ampliando {Path(entrada).name} ({w} x {h})...', flush=True)
        grande = amplia(original)
        # reduzir de 4x para o tamanho certo também limpa o que a IA exagerou
        falta = max(IDEAL[not em_pe] / w, IDEAL[em_pe] / h)
        escala = min(1, falta / VEZES)
        grande = cv2.resize(grande, None, fx=escala, fy=escala, interpolation=cv2.INTER_AREA)
        grande = devolve_cor(grande, original)
        confere = ONDE / f'conferir-{Path(saida).stem}.png'
        cv2.imwrite(str(confere), folha_de_conferir(original, grande))
        print(f'  virou {grande.shape[1]} x {grande.shape[0]}. Para conferir: {confere}')
    if pronta:
        cv2.imwrite(saida, corta_no_a5(grande), [cv2.IMWRITE_JPEG_QUALITY, 86])
    else:
        cv2.imwrite(saida, grande)
