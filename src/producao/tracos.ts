import type { Ponto } from '../tipos';

/** No RDWorks: corte em preto, gravação em vermelho e guia em verde. */
export type Camada = 'corte' | 'gravacao' | 'guia';

export interface Traco {
  camada: Camada;
  pontos: Ponto[];
  fechado: boolean;
}

export interface ImagemNaPrancha {
  jpeg: Uint8Array<ArrayBuffer>;
  /** em pixels */
  pixels: [largura: number, altura: number];
  /** x, y, largura e altura em milímetros */
  lugar: [number, number, number, number];
}

/** Uma folha de produção, em milímetros, a partir do canto de cima. Dela saem o DXF, o PDF e o desenho no painel. */
export interface Prancha {
  largura: number;
  altura: number;
  tracos: Traco[];
  imagens?: ImagemNaPrancha[];
  textos?: { x: number; y: number; tamanho: number; texto: string; forte?: boolean }[];
}

export const fechado = (camada: Camada, pontos: Ponto[]): Traco => ({ camada, pontos, fechado: true });

export const move = (pontos: Ponto[], dx: number, dy: number): Ponto[] =>
  pontos.map(([x, y]) => [x + dx, y + dy]);

/** Um pedaço de elipse, em graus, no sentido dos ponteiros (0 = direita, 90 = embaixo). */
export function arco(x: number, y: number, rx: number, ry: number, de: number, ate: number): Ponto[] {
  // passos de uns 0,3 mm: a laser não mostra os cantos
  const passos = Math.max(4, Math.ceil((Math.max(rx, ry) * Math.abs(ate - de) * Math.PI) / 180 / 0.3));
  return Array.from({ length: passos + 1 }, (_, i) => {
    const angulo = ((de + ((ate - de) * i) / passos) * Math.PI) / 180;
    return [x + rx * Math.cos(angulo), y + ry * Math.sin(angulo)];
  });
}

export const circulo = (x: number, y: number, raio: number) => arco(x, y, raio, raio, 0, 360).slice(0, -1);

/** Um caminho de SVG com M, L, C e Z, em coordenadas absolutas, virado em pontos: uma lista por contorno. */
export function pontosDoCaminho(d: string, escala = 1): Ponto[][] {
  const contornos: Ponto[][] = [];
  let atual: Ponto[] = [];
  for (const [, letra, resto] of d.matchAll(/([A-Z])([^A-Z]*)/gi)) {
    const n = (resto.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    if (letra == 'M') contornos.push((atual = [[n[0], n[1]]]));
    else if (letra == 'L') for (let i = 0; i < n.length; i += 2) atual.push([n[i], n[i + 1]]);
    else if (letra == 'C')
      for (let i = 0; i < n.length; i += 6) {
        const [x0, y0] = atual.at(-1)!;
        const [x1, y1, x2, y2, x3, y3] = n.slice(i, i + 6);
        for (let k = 1; k <= 12; k++) {
          const t = k / 12;
          const u = 1 - t;
          const em = (a: number, b: number, c: number, e: number) =>
            u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * e;
          atual.push([em(x0, x1, x2, x3), em(y0, y1, y2, y3)]);
        }
      }
    else if (letra != 'Z') throw new Error('Caminho com ' + letra + ' ainda não é aceito');
  }
  return contornos.map((c) => c.map(([x, y]): Ponto => [x * escala, y * escala]));
}

/** De cada tipo de encontro dos 4 pontos, por qual lado o contorno entra e sai: cima, direita, baixo, esquerda. */
const LADOS: [number, number][][] = [
  [],
  [[3, 0]],
  [[0, 1]],
  [[3, 1]],
  [[1, 2]],
  [
    [3, 0],
    [1, 2],
  ],
  [[0, 2]],
  [[3, 2]],
  [[2, 3]],
  [[2, 0]],
  [
    [0, 1],
    [2, 3],
  ],
  [[2, 1]],
  [[1, 3]],
  [[1, 0]],
  [[0, 3]],
  [],
];

/**
 * O contorno do que está pintado, em pixels. opaco = 0 a 255 por ponto.
 * Usa a borda suave da pintura para achar a linha entre um pixel e outro, então fica mais fino que o pixel.
 */
export function contorna(opaco: ArrayLike<number>, largura: number, altura: number): Ponto[][] {
  const em = (x: number, y: number) =>
    x < 0 || y < 0 || x >= largura || y >= altura ? 0 : opaco[y * largura + x];
  const passo = largura + 2;
  // cada aresta da grade tem um número: par na horizontal, ímpar na vertical
  const aresta = (x: number, y: number, lado: number) => {
    const [ax, ay, deitada] = [
      [x, y, 0],
      [x + 1, y, 1],
      [x, y + 1, 0],
      [x, y, 1],
    ][lado];
    return 2 * ((ay + 1) * passo + ax + 1) + deitada;
  };
  const seguinte = new Map<number, number>();
  for (let y = -1; y < altura; y++)
    for (let x = -1; x < largura; x++) {
      const tipo =
        (em(x, y) > 127 ? 1 : 0) |
        (em(x + 1, y) > 127 ? 2 : 0) |
        (em(x + 1, y + 1) > 127 ? 4 : 0) |
        (em(x, y + 1) > 127 ? 8 : 0);
      for (const [entra, sai] of LADOS[tipo]) seguinte.set(aresta(x, y, entra), aresta(x, y, sai));
    }
  const ponto = (numero: number): Ponto => {
    const celula = numero >> 1;
    const x = (celula % passo) - 1;
    const y = Math.floor(celula / passo) - 1;
    const vertical = numero & 1;
    const a = em(x, y);
    const b = vertical ? em(x, y + 1) : em(x + 1, y);
    const t = (127.5 - a) / (b - a);
    // o meio do pixel fica em 0,5
    return vertical ? [x + 0.5, y + t + 0.5] : [x + t + 0.5, y + 0.5];
  };
  const contornos: Ponto[][] = [];
  for (const [comeco] of seguinte) {
    if (!seguinte.has(comeco)) continue;
    const pontos: Ponto[] = [];
    for (let n: number | undefined = comeco; n != undefined && seguinte.has(n);) {
      pontos.push(ponto(n));
      const proximo: number = seguinte.get(n)!;
      seguinte.delete(n);
      n = proximo;
    }
    contornos.push(pontos);
  }
  return contornos;
}

/** Tira os pontos que não fazem falta: o que sobra passa a menos de `folga` dos que saíram. */
export function simplifica(pontos: Ponto[], folga: number): Ponto[] {
  if (pontos.length < 4) return pontos;
  const fica = new Uint8Array(pontos.length);
  // um contorno fechado é dividido no ponto mais longe do começo
  const [ox, oy] = pontos[0];
  let longe = 0;
  pontos.forEach(([x, y], i) => {
    if (Math.hypot(x - ox, y - oy) > Math.hypot(pontos[longe][0] - ox, pontos[longe][1] - oy)) longe = i;
  });
  fica[0] = fica[longe] = 1;
  const pilha = [
    [0, longe],
    [longe, pontos.length],
  ];
  while (pilha.length) {
    const [de, ate] = pilha.pop()!;
    const [ax, ay] = pontos[de];
    const [bx, by] = pontos[ate % pontos.length];
    const comprimento = Math.hypot(bx - ax, by - ay) || 1e-9;
    let maior = folga;
    let onde = -1;
    for (let i = de + 1; i < ate; i++) {
      const [x, y] = pontos[i];
      const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / comprimento ** 2));
      const distancia = Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay));
      if (distancia > maior) [maior, onde] = [distancia, i];
    }
    if (onde < 0) continue;
    fica[onde] = 1;
    pilha.push([de, onde], [onde, ate]);
  }
  return pontos.filter((_, i) => fica[i]);
}
