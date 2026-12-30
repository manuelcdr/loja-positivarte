import { describe, expect, it } from 'vitest';
import {
  comPedaco,
  corteEntreDois,
  formaCheia,
  formaDoCorte,
  formaRente,
  LADO,
  palpitesQueServem,
  pedacoTocado,
  type FolhaDeTrabalho,
  type Resposta,
} from '../../src/regras/selecao';

// uma placa pequena, de 100 x 142, com 2 pontos por milímetro
const folha: FolhaDeTrabalho = { largura: 200, altura: 284, porMm: 2 };
const POR_PALPITE = LADO / folha.altura;

type Caixa = [x: number, y: number, l: number, a: number];
const dentroDe = (caixas: Caixa[], x: number, y: number) =>
  caixas.some(([a, b, l, h]) => x >= a && x < a + l && y >= b && y < b + h);

/** O que a IA responderia: cada palpite é um grupo de caixas, em pontos da folha. */
function resposta(...palpites: { nota: number; caixas: Caixa[] }[]): Resposta {
  const v = new Float32Array(4 * LADO * LADO).fill(-5);
  palpites.forEach(({ caixas }, n) => {
    for (let y = 0; y < LADO; y++)
      for (let x = 0; x < LADO; x++)
        if (dentroDe(caixas, x / POR_PALPITE, y / POR_PALPITE)) v[(n * LADO + y) * LADO + x] = 5;
  });
  return { palpites: v, notas: [0, 1, 2, 3].map((n) => palpites[n]?.nota ?? 0) };
}

const selecao = (...caixas: Caixa[]) =>
  Uint8Array.from({ length: folha.largura * folha.altura }, (_, p) =>
    dentroDe(caixas, p % folha.largura, Math.floor(p / folha.largura)) ? 1 : 0,
  );
const quantos = (v: ArrayLike<number>) => Array.from(v).filter((n) => n > 0.5).length;
const toque = { ponto: [50, 50] as [number, number] };

describe('escolher entre os palpites', () => {
  const folhinha: Caixa = [40, 40, 20, 20];
  const ramo: Caixa = [30, 30, 40, 80];
  const tudo: Caixa = [0, 0, 200, 250];

  it('vai do menor ao maior e aponta o de melhor nota', () => {
    const r = resposta({ nota: 0.8, caixas: [ramo] }, { nota: 0.95, caixas: [folhinha] });
    expect(palpitesQueServem(r, folha, toque)).toEqual({ ordem: [1, 0], melhor: 1 });
  });
  it('um toque não pega quase a placa toda, mas uma área grande pode', () => {
    const quase: Caixa = [10, 10, 160, 180];
    const r = resposta({ nota: 0.99, caixas: [quase] });
    expect(palpitesQueServem(r, folha, toque).melhor).toBeUndefined();
    expect(palpitesQueServem(r, folha, { area: [10, 10, 170, 190] }).melhor).toBe(0);
    expect(
      palpitesQueServem(resposta({ nota: 0.99, caixas: [tudo] }), folha, { area: [0, 0, 199, 283] }).melhor,
    ).toBeUndefined();
  });
  it('dois palpites quase iguais contam como um', () => {
    const r = resposta({ nota: 0.9, caixas: [ramo] }, { nota: 0.8, caixas: [[30, 30, 40, 78]] });
    expect(palpitesQueServem(r, folha, toque).ordem).toEqual([0]);
  });
  it('a área marcada corta o que passa dela', () => {
    const r = resposta({ nota: 0.9, caixas: [ramo] });
    const { y, m } = formaCheia(r, 0, folha, { area: [28, 28, 72, 60] });
    const ultima = Math.max(...Array.from(m.v, (n, p) => (n ? y + Math.floor(p / m.largura) : 0)));
    expect(ultima).toBeGreaterThan(55);
    expect(ultima).toBeLessThanOrEqual(63);
  });
});

describe('o contorno', () => {
  const [x, y, l, a]: Caixa = [40, 60, 80, 60];
  const r = resposta({ nota: 0.9, caixas: [[x, y, l, a]] });
  /** a arte: papel claro com a tinta pedida */
  const arte =
    (tinta: (x: number, y: number) => number[] | null) =>
    (pedaco: { x: number; y: number }, w: number, h: number) =>
      Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => {
        const p = i >> 2;
        const cor = tinta(pedaco.x + (p % w), pedaco.y + Math.floor(p / w)) ?? [246, 240, 228];
        return i % 4 == 3 ? 255 : cor[i % 4];
      });

  it('cheio, fica do tamanho do elemento e sem buracos', () => {
    const { m, ...lugar } = formaCheia(r, 0, folha, toque);
    expect(Math.abs(quantos(m.v) - l * a)).toBeLessThan(0.06 * l * a);
    expect(lugar.x).toBeLessThan(x);
  });
  it('só a tinta tira o papel que ficou entre as folhas', () => {
    const cheia = formaCheia(r, 0, folha, toque);
    // três faixas de tinta com papel no meio, ligadas por um cabo
    const ramo = (a1: number, b1: number) =>
      dentroDe(
        [
          [40, 60, 80, 12],
          [40, 84, 80, 12],
          [40, 108, 80, 12],
          [76, 60, 8, 60],
        ],
        a1,
        b1,
      )
        ? [60, 90, 70]
        : null;
    const { pedaco, certo } = formaRente(
      arte(ramo)(cheia, cheia.m.largura, cheia.m.altura),
      cheia,
      folha.porMm,
    );
    expect(certo).toBe(true);
    const pintado = quantos(selecao([40, 60, 80, 12], [40, 84, 80, 12], [40, 108, 80, 12], [76, 60, 8, 60]));
    expect(Math.abs(quantos(pedaco.m.v) - pintado)).toBeLessThan(0.12 * pintado);
  });
  it('numa pintura cheia de traços, prefere a forma cheia', () => {
    const cheia = formaCheia(r, 0, folha, toque);
    // manchas escuras, médias e claras por toda parte, e o elemento só um pouco mais escuro que a volta
    const riscada = (a1: number, b1: number) => {
      const mancha = (Math.floor(a1 / 6) * 5 + Math.floor(b1 / 6) * 3) % 4;
      const claro = (dentroDe([[x, y, l, a]], a1, b1) ? 60 : 110) + mancha * 35;
      return [claro, claro + 10, claro];
    };
    expect(formaRente(arte(riscada)(cheia, cheia.m.largura, cheia.m.altura), cheia, folha.porMm).certo).toBe(
      false,
    );
  });
  it('acha o corte entre dois grupos de números', () => {
    const corte = corteEntreDois([...Array(50).fill(2), ...Array(30).fill(40)]);
    expect(corte).toBeGreaterThan(2);
    expect(corte).toBeLessThan(40);
  });
});

describe('somar, tirar e preparar para o corte', () => {
  const pedaco = (lado: number, lugar: number) => ({
    x: lugar,
    y: lugar,
    m: { largura: lado, altura: lado, v: new Float32Array(lado * lado).fill(1) },
  });
  it('soma e tira sem mexer na seleção de antes', () => {
    const antes = selecao([10, 10, 20, 20]);
    const mais = comPedaco(antes, folha, pedaco(30, 60));
    expect(quantos(mais)).toBe(400 + 900);
    expect(quantos(comPedaco(mais, folha, pedaco(30, 60), true))).toBe(400);
    expect(quantos(antes)).toBe(400);
  });
  it('acha o pedaço solto embaixo do dedo, com folga', () => {
    const duas = selecao([10, 10, 20, 20], [100, 100, 30, 10]);
    const solto = pedacoTocado(duas, folha, [98, 104])!;
    expect(quantos(solto.m.v)).toBe(300);
    expect(comPedaco(duas, folha, solto, true)).toEqual(selecao([10, 10, 20, 20]));
    expect(pedacoTocado(duas, folha, [70, 70])).toBeUndefined();
    // um só: tirar ele inteiro seria limpar tudo
    expect(pedacoTocado(selecao([10, 10, 20, 20]), folha, [15, 15])).toBeUndefined();
  });
  it('nada escolhido não tem forma', () => {
    expect(formaDoCorte(selecao(), folha)).toBeNull();
  });
  it('a borda cresce por igual dos quatro lados', () => {
    const forma = formaDoCorte(selecao([60, 60, 60, 60]), folha, { borda: 2 })!;
    const lados = quantos(
      forma.m.v.filter((_, p) => Math.floor(p / forma.m.largura) == Math.floor(forma.m.altura / 2)),
    );
    expect(Math.abs(lados - 68)).toBeLessThanOrEqual(2);
  });
  it('avisa o que é fino demais, e engrossar resolve', () => {
    // na escala de verdade: um quadrado de 9 mm com um cabo de meio milímetro
    const real = { largura: 400, altura: 400, porMm: 8.6 };
    const com = (cabo: number) =>
      Uint8Array.from({ length: 400 * 400 }, (_, p) =>
        dentroDe(
          [
            [100, 60, 80, 80],
            [138, 140, cabo, 100],
          ],
          p % 400,
          Math.floor(p / 400),
        )
          ? 1
          : 0,
      );
    expect(formaDoCorte(com(10), real)!.finas).toBeUndefined();
    expect(formaDoCorte(com(4), real)!.finas).toBeDefined();
    expect(formaDoCorte(com(4), real, { engrossada: true })!.finas).toBeUndefined();
    expect(formaDoCorte(com(4), real, { borda: 0.5 })!.finas).toBeUndefined();
  });
  it('a peça pequena ao lado de uma grande também é cortada', () => {
    const duas = selecao([10, 10, 120, 120], [150, 200, 12, 12]); // 36 mm² ao lado de 3600
    expect(formaDoCorte(duas, folha)!.soltos).toBe(2);
    // já um respingo de 1 mm² some
    expect(formaDoCorte(selecao([10, 10, 120, 120], [150, 200, 2, 2]), folha)!.soltos).toBe(1);
  });
});
