"""Alisa o contorno de um relevo que veio serrilhado, sem arredondar as pontas. Para acrílico, antes do cadastro.

Uso: python3 ferramentas/pecas/alisa.py relevo.png arte.png relevo-liso.png
(relevo e arte do mesmo tamanho; precisa de numpy e opencv-python-headless)
"""
import sys

import cv2
import numpy as np

MAIOR = 8  # trabalha maior e reduz
FORTE, LEVE = 2.0, 0.3  # em mm: quanto alisa nos lados e nas pontas
PONTA = 0.25  # em mm: onde alisar forte tiraria mais que isso, é ponta


def media(valores, sigma):
    """Média em volta de cada ponto, com o fim emendado no começo."""
    alcance = int(min(4 * sigma, len(valores) // 2 - 1))
    k = np.arange(-alcance, alcance + 1)
    peso = np.exp(-k * k / 2 / sigma**2)
    volta = np.concatenate([valores[-alcance:], valores, valores[:alcance]])
    return np.convolve(volta, peso / peso.sum(), 'valid')


def alisa(linha, mm):
    fechada = np.vstack([linha, linha[:1]])
    ate = np.r_[0, np.cumsum(np.hypot(*np.diff(fechada, axis=0).T))]
    n = max(400, int(ate[-1] / 3))
    passo = ate[-1] / n
    onde = np.linspace(0, ate[-1], n, endpoint=False)
    p = np.column_stack([np.interp(onde, ate, fechada[:, i]) for i in (0, 1)])
    forte, leve = (np.column_stack([media(p[:, i], s * mm / passo) for i in (0, 1)]) for s in (FORTE, LEVE))
    ponta = (np.hypot(*(forte - leve).T) > PONTA * mm).astype(float)
    # a passagem entre um e outro é larga, para não criar um degrau
    ponta = np.clip(media(ponta, FORTE * mm / passo) * 3, 0, 1)[:, None]
    return forte * (1 - ponta) + leve * ponta


relevo = cv2.imread(sys.argv[1], cv2.IMREAD_UNCHANGED)
arte = cv2.imread(sys.argv[2])
if relevo is None or arte is None or relevo.ndim < 3 or relevo.shape[2] != 4 or relevo.shape[:2] != arte.shape[:2]:
    sys.exit('Preciso do relevo em PNG transparente e da arte, do mesmo tamanho.')
altura, largura = arte.shape[:2]
mm = MAIOR * largura / (210 if largura > altura else 148)
forma = cv2.resize(relevo[:, :, 3], None, fx=MAIOR, fy=MAIOR, interpolation=cv2.INTER_LINEAR)
linhas, _ = cv2.findContours((forma > 127).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
lisas = [alisa(x[:, 0].astype(float), mm) for x in linhas if cv2.contourArea(x) > mm * mm]
folha = np.zeros_like(forma)
cv2.fillPoly(folha, [(x * 16).round().astype(np.int32) for x in lisas], 255, cv2.LINE_AA, 4)
# a cor vem da arte: onde o contorno saiu um tiquinho, o relevo original não tem tinta
transparencia = cv2.resize(folha, (largura, altura), interpolation=cv2.INTER_AREA)
cv2.imwrite(sys.argv[3], np.dstack([arte, transparencia]))
mudou = np.count_nonzero((folha > 127) != (forma > 127)) / mm / mm
print(f'{len(lisas)} contorno(s). Mudou {mudou:.1f} mm² da peça. Confira as pontas na imagem.')
