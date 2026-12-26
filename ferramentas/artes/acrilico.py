"""Efeito 3D em acrílico: a placa "deus" perde as faixas de frequência, que passam para uma chapa transparente gravada.

Parte de originais/deus.webp. Gera deus (a arte sem os ramos e a flor), -b (também sem as faixas), -m (a gravação),
-s (sombra do sol), -e (a do acrílico espelhado) e -a (sombra de contato) e atualiza relevos.json.
Rode da raiz do projeto: python3 ferramentas/artes/acrilico.py && npx prettier --write src/dados/relevos.json
(precisa de numpy e opencv-python-headless)
"""
import json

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
BORDA_DA_CHAPA = 2 * MM  # do fim das faixas até o corte
CHAPA = (72, 314, 542, 656)  # esquerda, topo, direita, base
SEM_PLANTAS = True  # False volta a arte com os ramos e a flor
K = 3  # desenha maior e reduz


def desenha(engorda=0.0, escala=K):
    folha = np.zeros((H * escala, W * escala), np.uint8)
    ponto = lambda x, y: (round(x * escala * 16), round(y * escala * 16))
    for x, a, b in FAIXAS:
        cv2.line(folha, ponto(x, a + 1.7), ponto(x, max(b - 1.7, a + 1.8)), 255, round((3.7 + engorda) * escala), cv2.LINE_AA, 4)
    for x, y, x2, y2 in LINHAS:
        cv2.line(folha, ponto(x, y), ponto(x2, y2), 255, round((1.7 + engorda) * escala), cv2.LINE_AA, 4)
    return folha


def lado(pontos):
    """Curva que segue as pontas das faixas de um lado. Tira só o serrilhado: as faixas não são perfeitamente iguais."""
    x, y = np.array(pontos, float).T
    for _ in range(2):
        y[1:-1] = y[1:-1] * 0.5 + (y[:-2] + y[2:]) * 0.25 if len(y) > 3 else y[1:-1]
    return np.column_stack([x, y])


def corte():
    """O losango curvo, já com a borda: pontos em pixels da arte, no sentido do relógio."""
    meio = max(range(len(FAIXAS)), key=lambda i: FAIXAS[i][2] - FAIXAS[i][1])
    cima = [(83, 485)] + [(x, a) for x, a, _ in FAIXAS] + [(531, 486.5)]
    baixo = [(83, 489)] + [(x, b) for x, _, b in FAIXAS] + [(531, 491)]
    m = meio + 1
    voltas = [lado(cima[: m + 1]), lado(cima[m:]), lado(baixo[m:])[::-1], lado(baixo[: m + 1])[::-1]]
    dentro = np.vstack(voltas)
    # abre a borda com um pincel redondo e lê o contorno de volta
    z = 8
    folha = np.zeros((H * z, W * z), np.uint8)
    cv2.fillPoly(folha, [(dentro * z).round().astype(np.int32)], 255)
    raio = round(BORDA_DA_CHAPA * z)
    folha = cv2.dilate(folha, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * raio + 1, 2 * raio + 1)))
    linha = max(cv2.findContours(folha, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=len)[:, 0].astype(float) / z
    n = 121  # alisa 15 pixels da arte
    alisa = np.hanning(n) / np.hanning(n).sum()
    volta = np.vstack([linha[-(n // 2) :], linha, linha[: n // 2]])
    linha = np.column_stack([np.convolve(volta[:, i], alisa, 'valid') for i in (0, 1)])
    # mais pontos onde a curva fecha (as quatro pontas), menos nos lados
    passo = np.roll(linha, -20, 0) - linha
    angulo = np.unwrap(np.arctan2(passo[:, 1], passo[:, 0]))
    peso = np.cumsum(1 + 90 * np.abs(np.gradient(angulo)).clip(0, 0.2))
    return linha[np.searchsorted(peso, np.linspace(peso[0], peso[-1], 90, endpoint=False))]


CORTE = corte()


def chapa(encolhe=0.0):
    """1 dentro da chapa, 0 fora."""
    folha = np.zeros((H * K, W * K), np.uint8)
    cv2.fillPoly(folha, [(CORTE * K * 16).round().astype(np.int32)], 255, cv2.LINE_AA, 4)
    if encolhe:
        folha = np.clip(cv2.distanceTransform((folha > 127).astype(np.uint8), cv2.DIST_L2, 5) - encolhe * K, 0, 1) * 255
    return cv2.resize(folha.astype(np.float32), (W, H), interpolation=cv2.INTER_AREA) / 255


def contorno_da_chapa():
    """O corte como curva lisa (Catmull-Rom em Bézier), em pixels da arte a partir do canto da chapa."""
    p = CORTE - np.array(CHAPA[:2])
    n = len(p)
    linha = f'M{p[0][0]:.1f} {p[0][1]:.1f}C'
    trechos = []
    for i in range(n):
        a, b, c, d = p[i - 1], p[i], p[(i + 1) % n], p[(i + 2) % n]
        trechos.append(' '.join(f'{v:.1f}' for v in (*(b + (c - a) / 6), *(c - (d - b) / 6), *c)))
    return linha + ' '.join(trechos) + 'Z'


original = cv2.imread(f'ferramentas/artes/originais/{ID}.webp')


def apaga(imagem, furo):
    """Refaz o papel no lugar do que saiu: a cor vem de volta das beiradas e a granulação, de um pedaço liso do papel."""
    pequena = cv2.resize(imagem, None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA)
    # letras e pontos vizinhos também ficam de fora, para a cor deles não escorrer
    cinza = cv2.cvtColor(original, cv2.COLOR_BGR2GRAY).astype(np.float32)
    tinta = cinza < cv2.GaussianBlur(cv2.medianBlur(original, 41), (0, 0), 3).mean(2) * 0.85
    fora = cv2.dilate(((furo > 0) | tinta).astype(np.uint8), np.ones((5, 5), np.uint8))
    fora = (cv2.resize(fora.astype(np.float32), pequena.shape[1::-1], interpolation=cv2.INTER_AREA) > 0).astype(np.uint8)
    liso = cv2.GaussianBlur(cv2.inpaint(pequena, fora, 6, cv2.INPAINT_TELEA), (0, 0), 1.5)
    liso = cv2.resize(liso, (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32)
    papel = original[826:890, 60:580].astype(np.float32)
    papel -= cv2.GaussianBlur(papel, (0, 0), 6)
    papel[cv2.dilate((papel.min(2) < -28).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0] = 0
    ladrilho = np.vstack([np.hstack([papel, papel[:, ::-1]])] * 2)
    ladrilho[64:] = ladrilho[64:][::-1]
    grao = np.tile(ladrilho, (H // 128 + 1, 1, 1))[:H, :W]
    peso = cv2.GaussianBlur(furo.astype(np.float32), (0, 0), 1.2)[..., None]
    return (imagem * (1 - peso) + (liso + grao) * peso).clip(0, 255).round().astype(np.uint8)


def plantas():
    """O maior desenho ligado de cada lado: o ramo da esquerda e a flor com o caule."""
    cinza = cv2.cvtColor(original, cv2.COLOR_BGR2GRAY).astype(np.float32)
    tinta = (cinza < cv2.GaussianBlur(cinza, (0, 0), 25) * 0.86).astype(np.uint8)
    tinta[desenha(5, 1) > 40] = 0
    furo = np.zeros((H, W), np.uint8)
    for x0, y0, x1, y1 in ((0, 335, 137, 664), (504, 385, 620, 675)):
        parte = cv2.morphologyEx(tinta[y0:y1, x0:x1], cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
        _, nomes, medidas, _ = cv2.connectedComponentsWithStats(parte)
        for nome in range(1, len(medidas)):
            if medidas[nome][4] > 150:
                furo[y0:y1, x0:x1][nomes == nome] = 1
    furo = cv2.dilate(furo, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11)))
    furo[(desenha(3, 1) > 40) & (cv2.erode(furo, np.ones((3, 3), np.uint8)) >= 0)] = 0
    return furo


arte = apaga(original, plantas()) if SEM_PLANTAS else original
cv2.imwrite(f'public/artes/{ID}.webp', arte, [cv2.IMWRITE_WEBP_QUALITY, 90])
base = apaga(arte, (desenha(5, 1) > 40).astype(np.uint8))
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
# espelhado, não passa luz nenhuma
grava('-e', cv2.GaussianBlur(folga(chapa()), (0, 0), 3) * 0.5)
grava('-a', cv2.resize(cv2.GaussianBlur(folga(chapa()), (0, 0), 12) * 0.05, None, fx=0.4, fy=0.4, interpolation=cv2.INTER_AREA))

caixa = lambda x, y, x2, y2: [round(v, 2) for v in (x / W * 100, y / H * 100, (x2 - x) / W * 100, (y2 - y) / H * 100)]
relevos = json.load(open('src/dados/relevos.json'))
relevos[ID] = {
    'nome': 'Faixas',
    'material': 'acrilico',
    'acabamentos': ['transparente', 'prata', 'dourado'],
    'gravado': True,
    'lugar': caixa(*CHAPA),
    'sombra': caixa(x0 - BORDA, y0 - BORDA, x1 + BORDA, y1 + BORDA),
    'contorno': {'quadro': f'0 0 {x1 - x0} {y1 - y0}', 'pecas': [contorno_da_chapa()]},
    # de perfil: o meio inteiro e pedaços menores para os lados
    'fatias': [
        caixa(x, y, x, y2)[:2] + caixa(x, y, x, y2)[3:]
        for x, y, y2 in ((321, y0, y1), (290, 385, 588), (352, 388, 588), (245, 445, 531), (397, 450, 528), (80, 480, 494), (534, 482, 496))
    ],
    'calcos': [caixa(x, 487.5, 0, 0)[:2] + [3.2] for x in (267, 375)],
}
with open('src/dados/relevos.json', 'w') as arquivo:
    json.dump(relevos, arquivo, ensure_ascii=False)
