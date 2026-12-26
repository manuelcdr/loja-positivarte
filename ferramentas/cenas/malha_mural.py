"""Azulejo do mural da galeria: o mesmo desenho da parede da cena (src/cena/malha.json), mas que emenda sem costura.

As células de um pedaço da malha viram sementes; as linhas saem do meio do caminho entre elas (Voronoi), dando a volta
nas bordas. Rode da raiz do projeto: python3 ferramentas/cenas/malha_mural.py
"""
import json
import math
from collections import defaultdict

from PIL import Image, ImageDraw

LADO = 16  # dm de parede no azulejo
PIXELS = 1200
LINHA = 0.2  # dm, como em pintaMalha
BRANCO = 0.46  # como em corDaLinha
VEZES = 3  # desenha maior e reduz, para a linha ficar lisa

linhas = json.load(open('src/cena/malha.json'))

# as células são as voltas fechadas do desenho
vizinhos = defaultdict(set)
for x, z, x2, z2 in linhas:
    vizinhos[x, z].add((x2, z2))
    vizinhos[x2, z2].add((x, z))
ordem = {p: sorted(v, key=lambda q: math.atan2(q[1] - p[1], q[0] - p[0])) for p, v in vizinhos.items()}
vistas, sementes = set(), []
for p in ordem:
    for q in ordem[p]:
        volta, a, b = [], p, q
        while (a, b) not in vistas:
            vistas.add((a, b))
            volta.append(a)
            em = ordem[b]
            a, b = b, em[(em.index(a) - 1) % len(em)]
        area = sum(m[0] * n[1] - n[0] * m[1] for m, n in zip(volta, volta[1:] + volta[:1])) / 2
        if len(volta) > 2 and 0 < area < 60:
            sementes.append((sum(m[0] for m in volta) / len(volta), sum(m[1] for m in volta) / len(volta)))


def distancia(a, b):
    return math.hypot(*[abs((m - n + LADO / 2) % LADO - LADO / 2) for m, n in zip(a, b)])


# na emenda duas sementes podem cair juntas demais: fica só uma
escolhidas = []
for s in sorted(sementes, key=lambda s: math.hypot(*s)):
    if max(abs(s[0]), abs(s[1])) <= LADO / 2 and all(distancia(s, e) > 2.3 for e in escolhidas):
        escolhidas.append(s)

grande = PIXELS * VEZES
escala = grande / LADO
folha = Image.new('L', (grande, grande))
pincel = ImageDraw.Draw(folha)
todas = [(x + i * LADO, z + j * LADO) for x, z in escolhidas for i in (-1, 0, 1) for j in (-1, 0, 1)]
for s in todas:
    celula = [(s[0] + a * LADO, s[1] + b * LADO) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for o in todas:
        if o == s:
            continue
        lado = lambda p: (p[0] - (s[0] + o[0]) / 2) * (o[0] - s[0]) + (p[1] - (s[1] + o[1]) / 2) * (o[1] - s[1])
        nova = []
        for m, n in zip(celula, celula[1:] + celula[:1]):
            dm, dn = lado(m), lado(n)
            if dm <= 0:
                nova.append(m)
            if dm * dn < 0:
                t = dm / (dm - dn)
                nova.append((m[0] + (n[0] - m[0]) * t, m[1] + (n[1] - m[1]) * t))
        celula = nova
    pontos = [((x + LADO / 2) * escala, (LADO / 2 - z) * escala) for x, z in celula]
    raio = LINHA * escala / 2
    for m, n in zip(pontos, pontos[1:] + pontos[:1]):
        pincel.line([m, n], fill=255, width=round(raio * 2))
        pincel.ellipse([m[0] - raio, m[1] - raio, m[0] + raio, m[1] + raio], fill=255)

opacidade = folha.resize((PIXELS, PIXELS), Image.LANCZOS).point(lambda v: round(v * BRANCO))
azulejo = Image.new('RGBA', (PIXELS, PIXELS), (255, 255, 255, 0))
azulejo.putalpha(opacidade)
azulejo.save('public/cena/malha.webp', lossless=True, exact=True)
print(len(sementes), 'células na malha,', len(escolhidas), 'no azulejo')
