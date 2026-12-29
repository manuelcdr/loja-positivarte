import { describe, expect, it } from 'vitest';
import {
  ajustaDobra,
  calcosDaDobra,
  engrossa,
  matrizDaAsa,
  MEIO_DO_CORPO,
  separaCorpo,
} from '../../src/regras/dobra';
import type { Mapa } from '../../src/regras/recorte';

const mapa = (largura: number, altura: number, tem: (x: number, y: number) => boolean): Mapa => ({
  largura,
  altura,
  v: Float32Array.from({ length: largura * altura }, (_, p) =>
    tem((p % largura) + 0.5, ((p / largura) | 0) + 0.5) ? 1 : 0,
  ),
});

const [L, A] = [300, 200];
/** Uma borboleta simples: asas maiores em cima, corpo comprido e duas antenas soltas das asas. */
const naBorboleta = (x: number, y: number) => {
  const u = Math.abs(x - L / 2);
  const asa =
    ((u - 72) / 70) ** 2 + ((y - 90) / 48) ** 2 < 1 || ((u - 45) / 42) ** 2 + ((y - 145) / 40) ** 2 < 1;
  const corpo = u < 4 && y > 40 && y < 185;
  const antena = y > 8 && y < 42 && Math.abs(u - (42 - y) * 0.6) < 2;
  return asa || corpo || antena;
};
const aberta = mapa(L, A, naBorboleta);

describe('peça dobrada', () => {
  it('separa as asas do corpo e das antenas', () => {
    const { asas, corpo } = separaCorpo(aberta);
    const em = (x: number, y: number) => y * L + x;
    expect([asas[em(60, 90)], asas[em(240, 90)]]).toEqual([1, 1]);
    expect([corpo[em(150, 100)], corpo[em(168, 12)]]).toEqual([1, 1]);
    expect(asas[em(168, 12)]).toBe(0);
    aberta.v.forEach((n, p) => n && expect(asas[p] + corpo[p]).toBe(1));
  });

  it('acha o tamanho, o giro e a dobra que estão na arte', () => {
    const [escala, giro, angulo] = [0.5, (-20 * Math.PI) / 180, (35 * Math.PI) / 180];
    const { asas, corpo } = separaCorpo(aberta);
    const faixa = MEIO_DO_CORPO * L;
    const naArte = mapa(300, 420, (x, y) => {
      const [dx, dy] = [(x - 160) / escala, (y - 210) / escala];
      const u = Math.cos(giro) * dx + Math.sin(giro) * dy;
      const v = Math.cos(giro) * dy - Math.sin(giro) * dx;
      const em = (m: Uint8Array, a: number) => {
        const [px, py] = [Math.floor(a + L / 2), Math.floor(v + A / 2)];
        return px >= 0 && py >= 0 && px < L && py < A && m[py * L + px] > 0;
      };
      const naAsa = Math.sign(u) * (faixa + (Math.abs(u) - faixa) / Math.cos(angulo));
      return em(corpo, u) || (Math.abs(u) > faixa && em(asas, naAsa));
    });
    const achado = ajustaDobra(aberta, naArte);
    expect(achado.erro).toBeLessThan(0.08);
    expect(Math.abs(achado.giro + 20)).toBeLessThan(2);
    expect(Math.abs(achado.angulo - 35)).toBeLessThan(5);
    expect(Math.abs(achado.escala - 0.5)).toBeLessThan(0.02);
    expect(Math.hypot(achado.centro[0] - 160, achado.centro[1] - 210)).toBeLessThan(3);
  }, 20_000); // procura em muitas posições: numa máquina ocupada passa dos 5 segundos de costume

  it('engrossa só o que é fino, sem criar moldura na borda', () => {
    const fino = mapa(
      120,
      80,
      (x, y) => (x > 10 && x < 60 && y > 20 && y < 60) || (x >= 60 && x < 100 && Math.abs(y - 40) < 1),
    );
    const { v } = engrossa(fino, 10);
    const altura = (x: number) =>
      Array.from({ length: 80 }, (_, y) => v[y * 120 + x]).filter((n) => n > 0.5).length;
    expect(altura(80)).toBeGreaterThanOrEqual(7);
    expect(altura(30)).toBe(40);
    expect(v[0]).toBe(0);
    expect(v[79 * 120 + 119]).toBe(0);
  });

  const dobra = { centro: [50, 50], largura: 60, altura: 40, giro: 0, angulo: 60 } as const;
  const leva = (m: number[], x: number, y: number) => [
    m[0] * x + m[2] * y + m[4],
    m[1] * x + m[3] * y + m[5],
  ];

  it('a asa encolhe de frente e continua presa no corpo', () => {
    const d = { ...dobra, centro: [50, 50] as [number, number] };
    const faixa = MEIO_DO_CORPO * 60;
    for (const lado of [-1, 1] as const) {
      const asa = matrizDaAsa(d, lado, [148, 210]);
      expect(leva(asa, lado * faixa, 0)[0]).toBeCloseTo(74 + lado * faixa);
      expect(leva(asa, lado * 30, 0)[0]).toBeCloseTo(74 + lado * (faixa + (30 - faixa) / 2));
    }
  });

  it('a sombra da ponta cai mais longe que a do corpo', () => {
    const d = { ...dobra, centro: [50, 50] as [number, number] };
    const faixa = MEIO_DO_CORPO * 60;
    const deFrente = matrizDaAsa(d, 1, [148, 210]);
    const naSombra = matrizDaAsa(d, 1, [148, 210], 6, [1, 0]);
    expect(leva(naSombra, faixa, 0)[0] - leva(deFrente, faixa, 0)[0]).toBeCloseTo(6);
    expect(leva(naSombra, 30, 0)[0] - leva(deFrente, 30, 0)[0]).toBeCloseTo(
      6 + (30 - faixa) * Math.sin(Math.PI / 3),
    );
  });

  it('os calços ficam na linha do corpo, mesmo girado', () => {
    for (const [x, y] of calcosDaDobra({ altura: 40, giro: 90 })) {
      expect(y).toBeCloseTo(0);
      expect(Math.abs(x)).toBeLessThan(8);
    }
  });
});
