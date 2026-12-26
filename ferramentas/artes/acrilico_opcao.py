"""Passa para acrílico espelhado, ou dá a opção dele, a peças que já têm relevo em MDF: o corte sai do próprio recorte (-m).

Rode da raiz do projeto: python3 ferramentas/artes/acrilico_opcao.py
"""

import json

import cv2
import numpy as np

from curvas import curvas

PECAS = {
    **dict.fromkeys(['silencio', 'descansa', 'luzfe', 'luz', 'amo', 'h-noite'], ['dourado']),
    'somos': ['mdf', 'prata', 'dourado'],
}
K = 4

relevos = json.load(open('src/dados/relevos.json'))
for id, acabamentos in PECAS.items():
    alfa = cv2.imread(f'public/artes/{id}-m.webp', cv2.IMREAD_UNCHANGED)[..., 3].astype(np.float32) / 255
    altura, largura = alfa.shape
    # a borda em volta evita que o corte seja aparado na margem do arquivo
    grande = cv2.resize(cv2.copyMakeBorder(alfa, 8, 8, 8, 8, cv2.BORDER_CONSTANT), None, fx=K, fy=K, interpolation=cv2.INTER_CUBIC)
    # o infinito veio de uma foto: alisa mais, para o corte não copiar o tremido
    pecas = curvas(grande, 1 / K, *((5, 14) if id == 'somos' else (1.5, 3)), quina=60, minimo=2000)
    relevo = relevos[id]
    relevo.update(
        material='acrilico',
        acabamentos=acabamentos,
        contorno={'quadro': f'8 8 {largura} {altura}', 'pecas': pecas},
    )
    print(id, len(pecas), len(''.join(pecas)))
with open('src/dados/relevos.json', 'w') as arquivo:
    json.dump(relevos, arquivo, ensure_ascii=False)
