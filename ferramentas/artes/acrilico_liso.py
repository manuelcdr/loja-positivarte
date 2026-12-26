"""Troca o relevo de MDF por acrílico espelhado sem gravação, usando o recorte que já existe (-m).

As outras folhas continuam as mesmas: o MDF e o espelho fazem sombra igual. Só acrescenta em relevos.json o
material, os acabamentos e o corte. Rode da raiz do projeto: python3 ferramentas/artes/acrilico_liso.py
"""

import json

import cv2
import numpy as np

PECAS = {'sorrir': ['dourado']}
LISO = 6  # quanto alisa o tremido do recorte, em pixels do -m: no espelho a borda aparece mais que no MDF
Z = 3

relevos = json.load(open('src/dados/relevos.json'))
for peca, acabamentos in PECAS.items():
    recorte = cv2.imread(f'public/artes/{peca}-m.webp', cv2.IMREAD_UNCHANGED)[..., 3]
    alto, largo = recorte.shape
    # folga em volta, para o desfoque não comer o que encosta na beirada
    grande = cv2.resize(cv2.copyMakeBorder(recorte, 20, 20, 20, 20, cv2.BORDER_CONSTANT), None, fx=Z, fy=Z, interpolation=cv2.INTER_CUBIC)
    liso = cv2.GaussianBlur(grande.astype(np.float32), (0, 0), LISO * Z)
    voltas, _ = cv2.findContours((liso > 127).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    linha = ''
    for volta in voltas:
        if cv2.contourArea(volta) < 60 * Z * Z:
            continue
        p = volta[:, 0].astype(float)
        n = 6 * Z + 1
        q = np.vstack([p[-(n // 2) :], p, p[: n // 2]])
        p = np.column_stack([np.convolve(q[:, i], np.ones(n) / n, 'valid') for i in (0, 1)]) / Z - 20
        p = p[np.linspace(0, len(p), max(12, len(p) // (9 * Z)), endpoint=False).astype(int)]
        linha += f'M{p[0][0]:.1f} {p[0][1]:.1f}C'
        for i in range(len(p)):
            a, b, c, d = p[i - 1], p[i], p[(i + 1) % len(p)], p[(i + 2) % len(p)]
            linha += ' '.join(f'{v:.1f}' for v in (*(b + (c - a) / 6), *(c - (d - b) / 6), *c)) + ' '
        linha = linha.rstrip() + 'Z'
    relevos[peca] |= {'material': 'acrilico', 'acabamentos': acabamentos, 'contorno': {'quadro': f'0 0 {largo} {alto}', 'linha': linha}}

with open('src/dados/relevos.json', 'w') as arquivo:
    json.dump(relevos, arquivo, ensure_ascii=False)
