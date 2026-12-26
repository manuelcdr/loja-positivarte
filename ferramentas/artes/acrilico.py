"""Efeito 3D em acrílico: a placa "deus" perde as faixas de frequência, que passam para uma chapa transparente gravada.

Gera deus-b (a arte sem as faixas), -m (a gravação), -s (sombra do sol) e -a (sombra de contato) e atualiza relevos.json.
Rode da raiz do projeto: python3 ferramentas/artes/acrilico.py && npx prettier --write src/dados/relevos.json
(precisa de numpy e opencv-python-headless)
"""
import json
import math

import cv2
import numpy as np

ID = 'deus'
W, H = 640, 908
MM = W / 148
# cada faixa: x, topo e base, em pixels da arte
FAIXAS = [
    (122.5, 482.8, 490.2), (138.2, 480.8, 494.2), (153, 480.5, 495.2), (167.8, 477.5, 497.8), (183, 474, 502),
    (198.5, 473, 503), (214.2, 467.5, 507.5), (229.5, 462.2, 512.8), (244.2, 453, 522.8), (259.8, 437.5, 536),
    (274.2, 417.8, 556.5), (289.5, 390, 583), (305.2, 359.5, 609.2), (321, 325, 644.5), (337, 355, 611.5),
    (352, 393.2, 583.8), (367.2, 418, 558.8), (381.8, 440.2, 535), (397, 457, 520.8), (411.5, 462.2, 513.8),
    (426.5, 470.5, 506.8), (442.5, 474.5, 502), (456.8, 477.5, 498.5), (472.5, 480.2, 496.5), (487.8, 482.8, 493.5),
    (502.8, 485.8, 492.5), (518.2, 486.8, 492),
]
LINHAS = [(83, 486.6, 214, 486.8), (442.5, 488.6, 531, 489.2)]
# a chapa acompanha as faixas, sem cobrir a flor, os ramos nem as letras: um losango com folga e pontas redondas
PONTAS = [(83, 487), (321, 325), (531, 489), (321, 644.5)]
FOLGA = 3.5 * MM
CHAPA = (66, 308, 548, 662)  # esquerda, topo, direita, base
K = 3  # desenha maior e reduz


def desenha(engorda=0.0, escala=K):
    folha = np.zeros((H * escala, W * escala), np.uint8)
    ponto = lambda x, y: (round(x * escala * 16), round(y * escala * 16))
    for x, a, b in FAIXAS:
        cv2.line(folha, ponto(x, a + 1.7), ponto(x, max(b - 1.7, a + 1.8)), 255, round((3.7 + engorda) * escala), cv2.LINE_AA, 4)
    for x, y, x2, y2 in LINHAS:
        cv2.line(folha, ponto(x, y), ponto(x2, y2), 255, round((1.7 + engorda) * escala), cv2.LINE_AA, 4)
    return folha


def chapa(encolhe=0.0):
    """1 dentro da chapa, 0 fora."""
    pontos = (np.float32(PONTAS) * K * 16).round().astype(np.int32)
    fora = np.full((H * K, W * K), 255, np.uint8)
    cv2.fillPoly(fora, [pontos], 0, cv2.LINE_8, 4)
    distancia = cv2.distanceTransform(fora, cv2.DIST_L2, 5) / K
    if encolhe:  # por dentro da borda
        distancia = np.where(distancia > 0, distancia, -1)
    return cv2.resize(np.clip(FOLGA - encolhe - distancia + 0.5, 0, 1).astype(np.float32), (W, H), interpolation=cv2.INTER_AREA)


def contorno_da_chapa():
    """O corte da chapa como desenho vetorial, em pixels da arte a partir do canto dela."""
    trechos = []
    for (ax, ay), (bx, by) in zip(PONTAS, PONTAS[1:] + PONTAS[:1]):
        tamanho = math.hypot(bx - ax, by - ay)
        nx, ny = (by - ay) / tamanho * FOLGA - CHAPA[0], -(bx - ax) / tamanho * FOLGA - CHAPA[1]
        comeco, fim = f'{ax + nx:.1f} {ay + ny:.1f}', f'{bx + nx:.1f} {by + ny:.1f}'
        trechos.append((f'A{FOLGA:.1f} {FOLGA:.1f} 0 0 1 {comeco}' if trechos else f'M{comeco}') + f'L{fim}')
    volta = trechos[0][1:].split('L')[0]
    return ''.join(trechos) + f'A{FOLGA:.1f} {FOLGA:.1f} 0 0 1 {volta}Z'


arte = cv2.imread(f'public/artes/{ID}.webp')

# a arte sem as faixas: apaga e devolve a granulação do papel
furo = (desenha(5, 1) > 40).astype(np.uint8)
liso = cv2.GaussianBlur(cv2.inpaint(cv2.medianBlur(arte, 3), furo, 5, cv2.INPAINT_TELEA), (0, 0), 2).astype(np.float32)
detalhe = np.abs(arte.astype(np.float32) - cv2.GaussianBlur(arte, (0, 0), 2.5).astype(np.float32))
grao = cv2.GaussianBlur(np.random.default_rng(3).normal(0, 1, (H, W)).astype(np.float32), (0, 0), 0.8)
grao = (grao / grao.std() * np.median(detalhe) * 1.48)[..., None]
peso = cv2.GaussianBlur(furo.astype(np.float32), (0, 0), 1.2)[..., None]
base = (arte * (1 - peso) + (liso + grao) * peso).clip(0, 255).round().astype(np.uint8)
cv2.imwrite(f'public/artes/{ID}-b.webp', base, [cv2.IMWRITE_WEBP_QUALITY, 90])


def grava(folha, alfa):
    escuro = [np.full(alfa.shape, cor, np.uint8) for cor in (8, 24, 44)]
    cv2.imwrite(f'public/artes/{ID}{folha}.webp', np.dstack([*escuro, (alfa * 255).round().astype(np.uint8)]), [cv2.IMWRITE_WEBP_QUALITY, 85])


x0, y0, x1, y1 = CHAPA
gravacao = desenha()[y0 * K : y1 * K, x0 * K : x1 * K]
grava('-m', cv2.resize(gravacao, None, fx=2 / K, fy=2 / K, interpolation=cv2.INTER_AREA) / 255)

# o acrílico deixa a luz passar: a sombra é das bordas e da gravação, que espalham a luz
BORDA = 60
faixas = cv2.resize(desenha(0.6), (W, H), interpolation=cv2.INTER_AREA) / 255
contorno = chapa() - chapa(1.1 * MM)
sol = chapa() * 0.015 + contorno * 0.24 + faixas * 0.5
folga = lambda m: cv2.copyMakeBorder(m.astype(np.float32), BORDA, BORDA, BORDA, BORDA, cv2.BORDER_CONSTANT)[y0 : y1 + 2 * BORDA, x0 : x1 + 2 * BORDA]
grava('-s', cv2.GaussianBlur(folga(sol), (0, 0), 1.5))
grava('-a', cv2.resize(cv2.GaussianBlur(folga(chapa()), (0, 0), 12) * 0.05, None, fx=0.4, fy=0.4, interpolation=cv2.INTER_AREA))

caixa = lambda x, y, x2, y2: [round(v, 2) for v in (x / W * 100, y / H * 100, (x2 - x) / W * 100, (y2 - y) / H * 100)]
relevos = json.load(open('src/dados/relevos.json'))
relevos[ID] = {
    'nome': 'Faixas',
    'material': 'acrilico',
    'lugar': caixa(*CHAPA),
    'sombra': caixa(x0 - BORDA, y0 - BORDA, x1 + BORDA, y1 + BORDA),
    'contorno': {'quadro': f'0 0 {x1 - x0} {y1 - y0}', 'linha': contorno_da_chapa()},
    # de perfil: o meio inteiro e as duas pontas
    'fatias': [caixa(x, y, x, y2)[:2] + caixa(x, y, x, y2)[3:] for x, y, y2 in ((321, y0, y1), (72, 478, 496), (542, 480, 498))],
    'calcos': [caixa(x, y, 0, 0)[:2] + [3.2] for x in (172, 470) for y in (457, 518)],
}
with open('src/dados/relevos.json', 'w') as arquivo:
    json.dump(relevos, arquivo, ensure_ascii=False)
