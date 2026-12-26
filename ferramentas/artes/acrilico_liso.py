"""O "Luz" da placa sorrir em acrílico espelhado, sem gravação: corte, recorte (-m) e sombras (-s e -a).

A forma vem dos traços de luz.py. A base sem a palavra (-b) é a que relevos2.py já fez.
Rode da raiz do projeto: python3 ferramentas/artes/acrilico_liso.py
"""

import json

import cv2
import numpy as np

import luz
from curvas import curvas

ID = 'sorrir'
W, H = 640, 908
K = 6  # pixels do desenho por pixel da arte
FOLGA = 6

x0, y0, x1, y1 = luz.RECORTE
tracos = json.load(open(luz.ARTE))
forma = luz.pinta(tracos, K / luz.Z, ((y1 - y0) * K, (x1 - x0) * K)).astype(np.float32)
ys, xs = np.nonzero(forma)
# a chapa: o retângulo justo em volta das letras, em pixels inteiros da arte
bx0, by0 = xs.min() // K - FOLGA, ys.min() // K - FOLGA
bx1, by1 = xs.max() // K + 1 + FOLGA, ys.max() // K + 1 + FOLGA
folha = np.zeros((H, W), np.float32)
folha[y0:y1, x0:x1] = cv2.resize(forma, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA)
forma = forma[by0 * K : by1 * K, bx0 * K : bx1 * K]
pecas = curvas(forma, 1 / K, 2, 7, quina=60, minimo=4000)
ax0, ay0, ax1, ay1 = (int(v) for v in (x0 + bx0, y0 + by0, x0 + bx1, y0 + by1))


def grava(sufixo, alfa):
    escuro = [np.full(alfa.shape, cor, np.uint8) for cor in (8, 24, 44)]
    cv2.imwrite(f'public/artes/{ID}{sufixo}.webp', np.dstack([*escuro, (alfa * 255).round().astype(np.uint8)]), [cv2.IMWRITE_WEBP_QUALITY, 85])


BORDA = 60
grava('-m', cv2.resize(forma, None, fx=2 / K, fy=2 / K, interpolation=cv2.INTER_AREA))
solta = cv2.copyMakeBorder(folha, BORDA, BORDA, BORDA, BORDA, cv2.BORDER_CONSTANT)[ay0 : ay1 + 2 * BORDA, ax0 : ax1 + 2 * BORDA]
grava('-s', cv2.GaussianBlur(solta, (0, 0), 3) * 0.5)
grava('-a', cv2.resize(cv2.GaussianBlur(solta, (0, 0), 9) * 0.16, None, fx=0.4, fy=0.4, interpolation=cv2.INTER_AREA))

caixa = lambda x, y, x2, y2: [round(v, 2) for v in (x / W * 100, y / H * 100, (x2 - x) / W * 100, (y2 - y) / H * 100)]
fatias = []
for x in range(ax0 + 10, ax1 - 6, 34):
    cheio = np.flatnonzero(np.diff(np.concatenate([[0], folha[:, x] > 0.5, [0]]).astype(int)))
    fatias += [caixa(x, a, x, b)[:2] + caixa(x, a, x, b)[3:] for a, b in zip(cheio[::2], cheio[1::2]) if b - a > 8]
relevos = json.load(open('src/dados/relevos.json'))
relevos[ID] = {
    'nome': 'Luz',
    'material': 'acrilico',
    'acabamentos': ['dourado'],
    'lugar': caixa(ax0, ay0, ax1, ay1),
    'sombra': caixa(ax0 - BORDA, ay0 - BORDA, ax1 + BORDA, ay1 + BORDA),
    'contorno': {'quadro': f'0 0 {ax1 - ax0} {ay1 - ay0}', 'pecas': pecas},
    'fatias': fatias,
    'calcos': relevos[ID]['calcos'],
}
with open('src/dados/relevos.json', 'w') as arquivo:
    json.dump(relevos, arquivo, ensure_ascii=False)
