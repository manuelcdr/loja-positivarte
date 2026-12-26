"""A sala que o acrílico espelhado reflete: 360 graus de largura por 120 de altura, em tons de cinza e fora de foco.

Não é para reconhecer nada, só para o reflexo mudar quando a placa gira. A cor (prata ou dourado) entra na loja.
Rode da raiz do projeto: python3 ferramentas/cenas/reflexo.py
"""

import cv2
import numpy as np

G = 4  # pixels por grau
L, A = 360 * G, 120 * G
Z = 2
sala = np.zeros((A * Z, L * Z), np.float32)
y = np.linspace(0, 1, A * Z)[:, None]
# teto claro, parede média, chão escuro com um pouco de brilho
sala[:] = np.interp(y, [0, 0.2, 0.26, 0.62, 0.66, 0.72, 1], [0.86, 0.74, 0.6, 0.5, 0.3, 0.36, 0.2])
x = np.linspace(0, 2 * np.pi, L * Z, endpoint=False)[None]
sala *= 1 + 0.12 * np.sin(x + 0.6) + 0.05 * np.sin(3 * x)


def bloco(x0, y0, x1, y1, tom, foco=1.0, forca=1.0):
    """Retângulo em graus (y de cima para baixo), com a borda mais ou menos fora de foco. Dá a volta em 360."""
    folha = np.zeros((A * Z, L * Z * 2), np.float32)
    k = G * Z
    cv2.rectangle(folha, (int(x0 * k), int(y0 * k)), (int(x1 * k), int(y1 * k)), 1, -1)
    folha = cv2.GaussianBlur(folha, (0, 0), foco * k)
    m = (folha[:, : L * Z] + folha[:, L * Z :]).clip(0, 1) * forca
    sala[:] = sala * (1 - m) + tom * m


def bola(cx, cy, r, tom, foco=1.5, forca=1.0, achata=1.0):
    folha = np.zeros((A * Z, L * Z * 2), np.float32)
    k = G * Z
    cv2.ellipse(folha, (int(cx * k), int(cy * k)), (int(r * k), int(r * achata * k)), 0, 0, 360, 1, -1)
    folha = cv2.GaussianBlur(folha, (0, 0), foco * k)
    m = (folha[:, : L * Z] + folha[:, L * Z :]).clip(0, 1) * forca
    sala[:] = sala * (1 - m) + tom * m


def janela(x0, y0, largura, altura, folhas=2):
    bloco(x0 - 7, y0 - 5, x0 + largura + 7, y0 + altura + 5, 0.95, 5, 0.45)  # a luz que vaza
    for i in range(folhas):
        w = largura / folhas
        for j in range(2):
            bloco(x0 + i * w + 0.8, y0 + j * altura / 2 + 0.8, x0 + (i + 1) * w - 0.8, y0 + (j + 1) * altura / 2 - 0.8, 1.0, 0.45)


def cortina(x0, x1, y0, y1):
    n = int((x1 - x0) / 2.4)
    for i in range(n):
        bloco(x0 + i * 2.4, y0, x0 + i * 2.4 + 1.3, y1, 0.42 + 0.3 * (i % 2), 0.55, 0.8)


# de frente para a placa (0 grau): a pessoa que olha é só um vulto; dos lados, janela, estante, porta, planta e luminária
bloco(352, 34, 368, 120, 0.3, 3, 0.55)
bola(360, 32, 7, 0.32, 2, 0.5, 1.25)
janela(18, 26, 34, 44)
cortina(9, 17, 22, 82)
cortina(54, 63, 22, 82)
bloco(74, 30, 98, 84, 0.2, 1, 0.9)
for i in range(4):
    bloco(75.5, 33 + i * 12.5, 96.5, 41 + i * 12.5, 0.62, 0.7, 0.6)
bola(112, 40, 7, 1.0, 2.2, 0.95, 0.8)
bloco(111, 46, 113, 84, 0.22, 0.6, 0.8)
bloco(128, 24, 150, 88, 0.78, 0.9, 0.85)
bloco(131, 28, 147, 88, 0.4, 0.8, 0.8)
janela(172, 24, 26, 40)
bloco(206, 62, 246, 86, 0.18, 2, 0.85)
bloco(212, 34, 238, 52, 0.85, 0.8, 0.8)
bloco(214, 36, 236, 50, 0.45, 0.8, 0.8)
rng = np.random.default_rng(7)
for _ in range(26):
    bola(262 + rng.normal(0, 7), 52 + rng.normal(0, 11), rng.uniform(1.5, 4), rng.uniform(0.12, 0.34), 0.7, 0.8, rng.uniform(0.5, 1.6))
bloco(256, 72, 268, 88, 0.7, 0.8, 0.8)
janela(290, 26, 30, 44)
cortina(281, 289, 22, 82)
cortina(322, 330, 22, 82)
bola(341, 38, 5, 0.98, 1.6, 0.85)
# lâmpadas no teto, para quando a placa inclina
for cx in (40, 130, 220, 310):
    bola(cx, 10, 9, 1.0, 2.5, 0.9, 0.35)

# o acrílico nunca é perfeitamente plano: entorta de leve as linhas retas
gx, gy = np.meshgrid(np.arange(L * Z, dtype=np.float32), np.arange(A * Z, dtype=np.float32))
f = 2 * np.pi / (L * Z)
dx = 7 * np.sin(gy / 46 + 3 * np.sin(gx * f * 5)) + 5 * np.sin(gy / 23 + gx * f * 9)
dy = 6 * np.sin(gx * f * 17) + 3 * np.sin(gx * f * 31 + gy / 60)
sala = cv2.remap(sala, (gx + dx) % (L * Z - 1), gy + dy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
sala = cv2.resize(sala, (L, A), interpolation=cv2.INTER_AREA)
# emenda da volta
n = 12
for i in range(n):
    p = 0.5 * (1 - i / n)
    a, b = sala[:, i].copy(), sala[:, -1 - i].copy()
    sala[:, i], sala[:, -1 - i] = a * (1 - p) + b * p, b * (1 - p) + a * p
sala = cv2.GaussianBlur(sala, (0, 0), 1.2)
cv2.imwrite('public/cena/reflexo.webp', (sala.clip(0, 1) * 255).round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 82])
