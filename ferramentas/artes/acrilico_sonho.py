"""A lua da placa "sonho" em acrílico espelhado prata, com as hachuras do desenho gravadas a laser.

Parte só de sonho.webp. Gera o corte (relevos.json), a gravação (-m) e as sombras (-s e -a).
Rode da raiz do projeto: python3 ferramentas/artes/acrilico_sonho.py && npx prettier --write src/dados/relevos.json
"""

import json

import cv2
import numpy as np

from curvas import curvas

ID = 'sonho'
K = 6  # pixels do desenho por pixel da arte
X, Y, X2, Y2 = 396, 28, 552, 172  # a lua com folga, em pixels da arte
BORDA = 60

arte = cv2.imread(f'public/artes/{ID}.webp')
H, W = arte.shape[:2]
recorte = cv2.resize(arte[Y:Y2, X:X2], None, fx=K, fy=K, interpolation=cv2.INTER_CUBIC)
luz = cv2.GaussianBlur(cv2.cvtColor(recorte, cv2.COLOR_BGR2GRAY), (0, 0), 2).astype(np.float32)
redondo = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))

# corte: o que o traço preto do contorno fecha
tinta = cv2.morphologyEx((luz < 95).astype(np.uint8), cv2.MORPH_CLOSE, redondo(9))
fora = tinta.copy()
for ponto in ((3, 3), (450, 330)):  # o céu em volta e o céu dentro da curva da lua
    cv2.floodFill(fora, np.zeros((fora.shape[0] + 2, fora.shape[1] + 2), np.uint8), ponto, 2)
cheia = (fora != 2).astype(np.uint8)
_, partes, medidas, _ = cv2.connectedComponentsWithStats(cheia)
lua = (partes == 1 + medidas[1:, 4].argmax()).astype(np.uint8)
# a escada gruda embaixo: ali o lado de fora é refeito, seguindo a curva que vem dos dois lados
CX, CY = 400, 390
angulos = np.radians(np.arange(25, 200, 0.5))
alcance = np.arange(150, 480)
raios = np.array([alcance[lua[np.clip((CY + alcance * np.sin(g)).astype(int), 0, lua.shape[0] - 1), np.clip((CX + alcance * np.cos(g)).astype(int), 0, lua.shape[1] - 1)] > 0].max(initial=0) for g in angulos])
na_escada = np.abs(CX + raios * np.cos(angulos) - 465) < 165
bons = ~na_escada & (raios > 0)
curva = np.polynomial.Polynomial.fit(angulos[bons], raios[bons], 5)
yy, xx = np.mgrid[0 : lua.shape[0], 0 : lua.shape[1]]
g = np.arctan2(yy - CY, xx - CX)
embaixo = (np.abs(xx - 465) < 175) & (yy > 600)
lua[embaixo & (np.hypot(xx - CX, yy - CY) > curva(g))] = 0
lua = (cv2.GaussianBlur(lua.astype(np.float32), (0, 0), 3) > 0.5).astype(np.float32)
pecas = curvas(lua, 1 / K, 4, 5, quina=60, minimo=4000)

# gravação: o que é mais escuro que a vizinhança, longe do contorno, que no acrílico é a própria borda
dentro = cv2.erode(lua, redondo(43)) > 0
cor = luz.copy()
cor[~dentro] = np.nan
peso = cv2.GaussianBlur(dentro.astype(np.float32), (0, 0), 16)
media = cv2.GaussianBlur(np.nan_to_num(cor), (0, 0), 16) / np.maximum(peso, 1e-3)
risco = np.clip((media - luz - 5) / 9, 0, 1) * dentro
risco = np.clip((cv2.GaussianBlur(risco, (0, 0), 2.2) - 0.36) / 0.28, 0, 1)
# sem os farelos: o laser grava traço, não ruído
_, partes, medidas, _ = cv2.connectedComponentsWithStats((risco > 0.4).astype(np.uint8))
grandes = np.isin(partes, [i for i in range(1, len(medidas)) if medidas[i][4] > 450])
risco *= cv2.dilate(grandes.astype(np.uint8), redondo(5))


def grava(sufixo, alfa):
    escuro = [np.full(alfa.shape, tom, np.uint8) for tom in (8, 24, 44)]
    cv2.imwrite(f'public/artes/{ID}{sufixo}.webp', np.dstack([*escuro, (alfa * 255).round().astype(np.uint8)]), [cv2.IMWRITE_WEBP_QUALITY, 85])


folha = np.zeros((H + 2 * BORDA, W + 2 * BORDA), np.float32)
folha[Y + BORDA : Y2 + BORDA, X + BORDA : X2 + BORDA] = cv2.resize(lua, (X2 - X, Y2 - Y), interpolation=cv2.INTER_AREA)
solta = folha[Y : Y2 + 2 * BORDA, X : X2 + 2 * BORDA]
grava('-m', cv2.resize(risco, None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA))
grava('-s', cv2.GaussianBlur(solta, (0, 0), 3) * 0.5)
grava('-a', cv2.resize(cv2.GaussianBlur(solta, (0, 0), 9) * 0.16, None, fx=0.4, fy=0.4, interpolation=cv2.INTER_AREA))

caixa = lambda x, y, x2, y2: [round(v, 2) for v in (x / W * 100, y / H * 100, (x2 - x) / W * 100, (y2 - y) / H * 100)]
relevos = json.load(open('src/dados/relevos.json'))
relevos[ID].update(
    material='acrilico',
    acabamentos=['prata'],
    gravado=True,
    tintaDaGravacao='#3f4c59',
    lugar=caixa(X, Y, X2, Y2),
    sombra=caixa(X - BORDA, Y - BORDA, X2 + BORDA, Y2 + BORDA),
    contorno={'quadro': f'0 0 {X2 - X} {Y2 - Y}', 'pecas': pecas},
)
with open('src/dados/relevos.json', 'w') as arquivo:
    json.dump(relevos, arquivo, ensure_ascii=False)
print(pecas)
