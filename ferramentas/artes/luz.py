"""Redesenha o "Luz" da placa sorrir como traços de pincel: um caminho liso com espessura que varia.

O recorte antigo copiava o tremido da foto. Aqui poucos nós são encaixados sobre a letra original e a curva entre eles
sai lisa. Imprime os nós já encaixados; acrilico_liso.py usa o resultado guardado em NOS.
Rode da raiz do projeto: python3 ferramentas/artes/luz.py
"""

import json
import sys

import cv2
import numpy as np
from scipy.interpolate import CubicSpline

ARTE = 'ferramentas/artes/luz.json'
# rascunho à mão, em pixels de um recorte 3,4x da arte a partir de (85, 515): x, y, espessura
RASCUNHO = [
    # L, sem tirar o pincel do papel: gancho, laço de cima, haste, laço de baixo e o rabo
    [(256, 388, 22), (292, 438, 40), (365, 458, 46), (480, 442, 46), (590, 366, 46), (680, 240, 46), (704, 140, 46), (660, 76, 48),
     (580, 90, 70), (505, 200, 92), (450, 330, 96), (400, 460, 92), (345, 590, 82), (270, 705, 62), (170, 790, 54), (84, 785, 58),
     (72, 720, 56), (140, 668, 52), (260, 660, 60), (400, 692, 74), (560, 745, 84), (740, 795, 92), (880, 780, 80), (978, 710, 34)],
    [(760, 332, 84), (712, 440, 84), (694, 550, 80), (735, 622, 60), (810, 590, 46), (870, 510, 50), (930, 400, 70), (966, 326, 84)],
    [(966, 326, 84), (930, 440, 84), (898, 550, 78), (930, 612, 58), (1000, 580, 44), (1052, 492, 24)],
    [(1080, 390, 26), (1086, 320, 56), (1160, 282, 58), (1260, 288, 56), (1345, 268, 74)],
    [(1345, 268, 74), (1260, 390, 70), (1160, 510, 66), (1094, 592, 58)],
    [(1094, 592, 58), (1180, 570, 66), (1290, 610, 74), (1375, 590, 62), (1424, 534, 28)],
]
RECORTE = (85, 515, 520, 790)
Z = 3.4


def pinta(tracos, escala, tamanho):
    folha = np.zeros(tamanho, np.uint8)
    for nos in tracos:
        nos = np.asarray(nos, float)
        t = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(nos[:, :2], axis=0).T) ** 0.5)])
        curva = CubicSpline(t, nos, bc_type='natural')(np.linspace(0, t[-1], len(nos) * 22))
        for x, y, g in curva * escala:
            cv2.circle(folha, (round(x * 16), round(y * 16)), max(8, round(g * 8)), 255, -1, cv2.LINE_8, 4)
    return folha > 0


def original():
    """A letra como está impressa, com a sombra desenhada nela."""
    x0, y0, x1, y1 = RECORTE
    a = cv2.bilateralFilter(cv2.imread('public/artes/sorrir.webp'), 7, 40, 3)[y0:y1, x0:x1]
    a = cv2.resize(a, None, fx=Z, fy=Z, interpolation=cv2.INTER_CUBIC).clip(0, 255).astype(np.float32) / 255
    lab = cv2.GaussianBlur(cv2.cvtColor(a, cv2.COLOR_BGR2LAB), (0, 0), 2.5)
    m = ((lab[..., 1] > 6) & (np.hypot(lab[..., 1], lab[..., 2]) > 20)).astype(np.uint8)
    _, nomes, medidas, _ = cv2.connectedComponentsWithStats(m)
    return np.isin(nomes, [i for i in range(1, len(medidas)) if medidas[i][4] > 20000])


if __name__ == '__main__':
    meta = original()
    E = 0.4
    pequena = cv2.resize(meta.astype(np.float32), None, fx=E, fy=E, interpolation=cv2.INTER_AREA) > 0.5
    tracos = [np.array(t, float) for t in RASCUNHO]

    def erro():
        # nós que ligam um traço ao outro andam juntos
        tracos[2][0] = tracos[1][-1]
        tracos[4][0] = tracos[3][-1]
        tracos[5][0] = tracos[4][-1]
        dureza = sum((np.diff(t, 2, axis=0) ** 2).sum() for t in tracos)
        return (pinta(tracos, E, pequena.shape) ^ pequena).sum() + dureza * 0.0012

    melhor = erro()
    print('diferença no começo', melhor, file=sys.stderr)
    for passo in (12, 7, 4, 2, 1.2):
        for _ in range(3):
            antes = melhor
            for t in tracos:
                for i in range(len(t)):
                    for k in range(3):
                        for d in (passo, -passo):
                            t[i][k] += d
                            agora = erro()
                            if agora < melhor and t[i][2] > 14:
                                melhor = agora
                                break
                            t[i][k] -= d
            if antes - melhor < 3:
                break
    print('diferença no fim', melhor, 'de', int(pequena.sum()), file=sys.stderr)
    json.dump([t.round(1).tolist() for t in tracos], open(ARTE, 'w'))
