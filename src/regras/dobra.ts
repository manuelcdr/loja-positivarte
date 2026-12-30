// O relevo dobrado: impresso aberto, em acetato, com as duas asas levantadas a partir do corpo.
// Aqui ficam as contas: separar o corpo das asas e achar a dobra que deixa a peça aberta igual à da arte.
import { caixaDoRecorte, distancias, pedacos, type Mapa } from './recorte';
import type { Dobra } from '../tipos';

/** Metade da faixa do meio que fica reta, em parte da largura da peça aberta. */
export const MEIO_DO_CORPO = 0.015;
/** Quanto a imagem da sombra passa da peça de cada lado, em parte da largura. */
export const FOLGA_DA_SOMBRA = 0.12;

/** A maior parte de cada lado é a asa. O resto (corpo, cabeça, antenas) fica reto. */
export function separaCorpo({ largura, altura, v }: Mapa) {
  const meio = largura / 2;
  const faixa = MEIO_DO_CORPO * largura;
  const corpo = Uint8Array.from(v, (n) => (n > 0 ? 1 : 0));
  const asas = new Uint8Array(v.length);
  for (const lado of [-1, 1]) {
    const metade = Uint8Array.from(v, (n, p) =>
      n > 0.5 && lado * ((p % largura) + 0.5 - meio) > faixa ? 1 : 0,
    );
    const { numero, tamanhos } = pedacos(metade, largura, altura);
    const maior = tamanhos.indexOf(Math.max(...tamanhos.slice(1), 0), 1);
    // um ponto a mais em volta leva junto a borda suave
    for (let p = 0; p < numero.length; p++) {
      if (maior < 1 || numero[p] != maior) continue;
      for (const d of [-1, 0, 1])
        for (const e of [-largura, 0, largura]) {
          const q = p + d + e;
          if (q < 0 || q >= v.length || !v[q] || lado * ((q % largura) + 0.5 - meio) <= faixa) continue;
          asas[q] = 1;
          corpo[q] = 0;
        }
    }
  }
  return { asas, corpo };
}

/** Onde a peça tem menos que `minimo` pontos de largura. Farpinhas não contam. */
export function partesFinas({ largura, altura, v }: Mapa, minimo: number) {
  const dentro = Uint8Array.from(v, (n) => (n > 0.5 ? 1 : 0));
  const fundo = distancias(dentro, largura, altura);
  const semMiolo = Uint8Array.from(fundo, (d) => (d > minimo / 2 ? 0 : 1));
  const ateMiolo = distancias(semMiolo, largura, altura);
  const fino = Uint8Array.from(dentro, (n, p) => (n && ateMiolo[p] > minimo / 2 + 1 ? 1 : 0));
  const { numero, tamanhos } = pedacos(fino, largura, altura);
  // pelo comprimento, e não pela área: uma antena é longa mesmo com pouca tinta
  const caixas = tamanhos.map(() => [largura, altura, 0, 0]);
  numero.forEach((n, p) => {
    const [x, y] = [p % largura, (p / largura) | 0];
    const c = caixas[n];
    caixas[n] = [Math.min(c[0], x), Math.min(c[1], y), Math.max(c[2], x), Math.max(c[3], y)];
  });
  const comprido = caixas.map(([x0, y0, x1, y1]) => Math.max(x1 - x0, y1 - y0) > 1.5 * minimo);
  return {
    fino: Uint8Array.from(numero, (n) => (n && comprido[n] ? 1 : 0)),
    achou: comprido.some((c, n) => n > 0 && c),
  };
}

/** O que é mais fino que `minimo` pontos ganha corpo, para não quebrar no corte. */
export function engrossa(m: Mapa, minimo: number): Mapa {
  const { largura, altura, v } = m;
  const longe = partesFinas(m, minimo).fino.map((n) => 1 - n);
  const ateFino = distancias(longe, largura, altura);
  const raio = minimo * 0.36;
  const novo = v.map((n, p) => {
    const x = p % largura;
    const y = (p - x) / largura;
    // para distancias, fora do mapa também é longe: perto da borda a conta não vale
    const ateBorda = Math.min(x + 1, y + 1, largura - x, altura - y);
    if (ateBorda <= ateFino[p]) return n;
    return Math.max(n, Math.min(1, Math.max(0, raio + 0.5 - ateFino[p])));
  });
  return { largura, altura, v: novo };
}

/** Nelder e Mead: procura o menor valor sem precisar de derivada. */
function desce(f: (x: number[]) => number, inicio: number[], passos: number[], voltas: number) {
  const n = inicio.length;
  let pontos = [inicio, ...passos.map((d, i) => inicio.map((x, j) => (i == j ? x + d : x)))].map((x) => ({
    x,
    v: f(x),
  }));
  for (let volta = 0; volta < voltas; volta++) {
    pontos.sort((a, b) => a.v - b.v);
    const pior = pontos[n];
    const centro = inicio.map((_, j) => pontos.slice(0, n).reduce((s, p) => s + p.x[j], 0) / n);
    const anda = (k: number) => {
      const x = centro.map((c, j) => c + k * (pior.x[j] - c));
      return { x, v: f(x) };
    };
    const refletido = anda(-1);
    if (refletido.v < pontos[0].v) {
      const longe = anda(-2);
      pontos[n] = longe.v < refletido.v ? longe : refletido;
    } else if (refletido.v < pontos[n - 1].v) pontos[n] = refletido;
    else {
      const perto = anda(0.5);
      if (perto.v < pior.v) pontos[n] = perto;
      else {
        const melhor = pontos[0];
        pontos = pontos.map((p) => {
          if (p == melhor) return p;
          const x = p.x.map((c, j) => (c + melhor.x[j]) / 2);
          return { x, v: f(x) };
        });
      }
    }
  }
  return pontos.reduce((a, b) => (b.v < a.v ? b : a));
}

export interface Ajuste {
  /** onde fica o meio da peça aberta, em pontos do alvo */
  centro: [number, number];
  /** pontos do alvo para cada ponto da peça aberta */
  escala: number;
  giro: number;
  angulo: number;
  /** 0 = igual à da arte; 1 = nada em comum */
  erro: number;
}

/** O tamanho, o giro e a dobra que deixam a peça aberta, vista de frente, em cima da que está na arte. */
export function ajustaDobra(aberta: Mapa, alvo: Mapa): Ajuste {
  const { asas, corpo } = separaCorpo(aberta);
  const [L, A] = [aberta.largura, aberta.altura];
  const faixa = MEIO_DO_CORPO * L;
  const [x0, y0, x1, y1] = caixaDoRecorte(alvo, 0, 0.5)!;
  const lado = Math.max(x1 - x0, y1 - y0);
  const passo = lado / 150;
  const folga = lado * 0.25;
  const pontos: [number, number, number][] = [];
  let soma = 0;
  let cx = 0;
  let cy = 0;
  for (let y = y0 - folga; y < y1 + folga; y += passo)
    for (let x = x0 - folga; x < x1 + folga; x += passo) {
      const [px, py] = [Math.round(x), Math.round(y)];
      const tem =
        px >= 0 && py >= 0 && px < alvo.largura && py < alvo.altura && alvo.v[py * alvo.largura + px] > 0.5
          ? 1
          : 0;
      pontos.push([x, y, tem]);
      soma += tem;
      cx += tem * x;
      cy += tem * y;
    }
  cx /= soma;
  cy /= soma;
  const em = (mascara: Uint8Array, u: number, v: number) => {
    const [x, y] = [(u + L / 2) | 0, (v + A / 2) | 0];
    return x >= 0 && y >= 0 && x < L && y < A && mascara[y * L + x];
  };
  const erro = ([escala, giro, angulo, tx, ty]: number[]) => {
    if (escala <= 0 || angulo < 0.05 || angulo > 1.3) return 2;
    const [c, s, estreita] = [Math.cos(giro) / escala, Math.sin(giro) / escala, Math.cos(angulo)];
    let junto = 0;
    let tudo = 0;
    for (const [x, y, tem] of pontos) {
      const [dx, dy] = [x - tx, y - ty];
      const u = c * dx + s * dy;
      const v = c * dy - s * dx;
      const naAsa = Math.sign(u) * (faixa + (Math.abs(u) - faixa) / estreita);
      const cobre = em(corpo, u, v) || (Math.abs(u) > faixa && em(asas, naAsa, v)) ? 1 : 0;
      junto += tem & cobre;
      tudo += tem | cobre;
    }
    return 1 - junto / tudo;
  };
  const area = aberta.v.reduce((n, x) => n + (x > 0.5 ? 1 : 0), 0);
  const escala = Math.sqrt((soma * passo * passo) / area / Math.cos(0.5));
  const inicios = Array.from({ length: 24 }, (_, i) => [escala, ((i - 12) * Math.PI) / 12, 0.5, cx, cy])
    .map((x) => ({ x, v: erro(x) }))
    .sort((a, b) => a.v - b.v)
    .slice(0, 3);
  const passos = [escala * 0.1, 0.15, 0.2, lado * 0.05, lado * 0.05];
  const melhor = inicios.map(({ x }) => desce(erro, x, passos, 90)).reduce((a, b) => (b.v < a.v ? b : a));
  const { x, v } = desce(
    erro,
    melhor.x,
    passos.map((d) => d / 3),
    120,
  );
  const graus = 180 / Math.PI;
  return { centro: [x[3], x[4]], escala: x[0], giro: x[1] * graus, angulo: x[2] * graus, erro: v };
}

/** Os calços ficam atrás do corpo, onde a chapa não se mexe. [x, y] em mm, a partir do meio da peça. */
export const calcosDaDobra = ({ altura, giro }: Pick<Dobra, 'altura' | 'giro'>) =>
  [-0.06, 0.16].map((parte) => {
    const g = (giro * Math.PI) / 180;
    return [-Math.sin(g) * parte * altura, Math.cos(g) * parte * altura];
  });

/**
 * Leva um ponto da peça aberta (em mm, a partir do meio) para a placa (em mm), como a matriz do canvas.
 * O vento é quanto o ponto anda para cada mm de altura: zero = a peça vista de frente; o do sol = a sombra dela.
 */
export function matrizDaAsa(
  dobra: Dobra,
  lado: -1 | 0 | 1,
  placa: readonly [largura: number, altura: number],
  calco = 0,
  vento: readonly [number, number] = [0, 0],
): [number, number, number, number, number, number] {
  const g = (dobra.giro * Math.PI) / 180;
  const a = lado ? (dobra.angulo * Math.PI) / 180 : 0;
  const [cos, sen] = [Math.cos(g), Math.sin(g)];
  const [estreita, sobe] = [Math.cos(a), Math.sin(a)];
  const faixa = MEIO_DO_CORPO * dobra.largura;
  const naLinha = lado * faixa * (1 - estreita);
  const alto = calco - faixa * sobe;
  return [
    estreita * cos + lado * sobe * vento[0],
    estreita * sen + lado * sobe * vento[1],
    -sen,
    cos,
    (dobra.centro[0] / 100) * placa[0] + naLinha * cos + alto * vento[0],
    (dobra.centro[1] / 100) * placa[1] + naLinha * sen + alto * vento[1],
  ];
}
