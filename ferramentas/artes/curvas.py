"""Transforma uma máscara em poucas curvas longas (Bézier), como um desenho feito à mão, sem copiar o tremido.

É o ajuste de Schneider (Graphics Gems): cada curva cresce até o erro passar da tolerância.
"""

import cv2
import numpy as np


def _une(v):
    return v / (np.hypot(*v) or 1)


def _bezier(c, t):
    t = np.asarray(t)[:, None]
    return (1 - t) ** 3 * c[0] + 3 * t * (1 - t) ** 2 * c[1] + 3 * t**2 * (1 - t) * c[2] + t**3 * c[3]


def _ajusta(p, t1, t2, u):
    b = np.column_stack([(1 - u) ** 3, 3 * u * (1 - u) ** 2, 3 * u**2 * (1 - u), u**3])
    a1, a2 = b[:, 1:2] * t1, b[:, 2:3] * t2
    resto = p - (b[:, :2].sum(1)[:, None] * p[0] + b[:, 2:].sum(1)[:, None] * p[-1])
    m = np.array([[(a1 * a1).sum(), (a1 * a2).sum()], [(a1 * a2).sum(), (a2 * a2).sum()]])
    x = np.array([(a1 * resto).sum(), (a2 * resto).sum()])
    corda = np.hypot(*(p[-1] - p[0]))
    try:
        l1, l2 = np.linalg.solve(m, x)
    except np.linalg.LinAlgError:
        l1 = l2 = 0
    if min(l1, l2) < corda * 1e-3 or max(l1, l2) > corda * 3:
        l1 = l2 = corda / 3
    return np.array([p[0], p[0] + t1 * l1, p[-1] + t2 * l2, p[-1]])


def _curvas(p, t1, t2, tolerancia, braco):
    if len(p) < 4:
        d = np.hypot(*(p[-1] - p[0])) / 3
        return [np.array([p[0], p[0] + t1 * d, p[-1] + t2 * d, p[-1]])]
    u = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))])
    u /= u[-1]
    for _ in range(12):
        c = _ajusta(p, t1, t2, u)
        fora = np.hypot(*(_bezier(c, u) - p).T)
        if fora.max() <= tolerancia:
            return [c]
        if fora.max() > tolerancia * 6:
            break
        # Newton: aproxima cada ponto do lugar dele na curva
        d1 = 3 * np.diff(c, axis=0)
        d2 = 2 * np.diff(d1, axis=0)
        w = u[:, None]
        q = _bezier(c, u) - p
        q1 = (1 - w) ** 2 * d1[0] + 2 * w * (1 - w) * d1[1] + w**2 * d1[2]
        q2 = (1 - w) * d2[0] + w * d2[1]
        baixo = (q1 * q1 + q * q2).sum(1)
        u = np.clip(u - np.where(np.abs(baixo) > 1e-9, (q * q1).sum(1) / np.where(baixo == 0, 1, baixo), 0), 0, 1)
        u = np.maximum.accumulate(u)
    m = int(np.clip(fora.argmax(), 2, len(p) - 3)) if len(p) > 5 else len(p) // 2
    a, b = max(0, m - braco), min(len(p) - 1, m + braco)
    meio = _une(p[a] - p[b])
    return _curvas(p[: m + 1], t1, meio, tolerancia, braco) + _curvas(p[m:], -meio, t2, tolerancia, braco)


def _volta(p, tolerancia, quina, braco):
    """Um contorno fechado. Quina é o ângulo (graus) a partir do qual a ponta fica viva."""
    n = len(p)
    antes, depois = p - np.roll(p, braco, 0), np.roll(p, -braco, 0) - p
    giro = np.abs(np.degrees(np.arctan2(antes[:, 0] * depois[:, 1] - antes[:, 1] * depois[:, 0], (antes * depois).sum(1))))
    vivas = [i for i in range(n) if giro[i] > quina and giro[i] == max(giro[(i + k) % n] for k in range(-2 * braco, 2 * braco + 1))]
    cortes = vivas or [int(giro.argmin())]
    saida = []
    for i, j in zip(cortes, cortes[1:] + [cortes[0] + n]):
        q = p[np.arange(i, j + 1) % n]
        if vivas:
            b = min(braco, len(q) - 1)
            t1, t2 = _une(q[b] - q[0]), _une(q[-1 - b] - q[-1])
        else:  # fecha liso
            t1 = _une(p[(i + braco) % n] - p[i - braco])
            t2 = -t1
        saida += _curvas(q, t1, t2, tolerancia, braco)
    return saida


def curvas(mascara, escala=1.0, tolerancia=1.0, liso=1.0, quina=65, minimo=30, casas=2):
    """Máscara de 0 a 1 -> lista de peças; cada peça é um path com os furos dela. Medidas em pixels da máscara."""
    m = cv2.GaussianBlur(mascara.astype(np.float32), (0, 0), liso) if liso else mascara.astype(np.float32)
    voltas, dentro = cv2.findContours((m > 0.5).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    pecas = {}
    for i, volta in enumerate(voltas):
        if cv2.contourArea(volta) < minimo:
            continue
        p = volta[:, 0].astype(float)
        k = max(1, int(liso * 2) | 1)
        q = np.vstack([p[-(k // 2) :], p, p[: k // 2]]) if k > 1 else p
        p = np.column_stack([np.convolve(q[:, j], np.ones(k) / k, 'valid') for j in (0, 1)])
        passo = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(np.vstack([p, p[:1]]), axis=0).T))])
        quantos = max(8, int(passo[-1] / 1.5))
        onde = np.linspace(0, passo[-1], quantos, endpoint=False)
        fechado = np.vstack([p, p[:1]])
        p = np.column_stack([np.interp(onde, passo, fechado[:, j]) for j in (0, 1)])
        cs = _volta(p, tolerancia, quina, max(2, min(int(4 * liso / 1.5) + 2, quantos // 6)))
        f = lambda v: f'{v[0] * escala:.{casas}f} {v[1] * escala:.{casas}f}'
        linha = f'M{f(cs[0][0])}C' + ' '.join(f'{f(c[1])} {f(c[2])} {f(c[3])}' for c in cs) + 'Z'
        pai = dentro[0][i][3]
        pecas.setdefault(i if pai < 0 else pai, []).insert(0 if pai < 0 else 99, linha)
    return [''.join(x) for x in pecas.values()]
