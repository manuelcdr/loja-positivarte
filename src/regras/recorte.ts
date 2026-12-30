// As contas do efeito 3D, a partir do desenho do detalhe. Vêm de ferramentas/artes/relevos.py, para uma peça
// nova ficar igual às que já estão na loja. Funções puras: recebem números e devolvem números.
import { contorna, simplifica } from '../producao/tracos';
import type { Ponto } from '../tipos';

/** Quanto de detalhe há em cada ponto, de 0 (nada) a 1 (cheio). */
export interface Mapa {
  largura: number;
  altura: number;
  v: Float32Array;
}

const cheio = (m: Mapa) => Uint8Array.from(m.v, (n) => (n > 0.5 ? 1 : 0));

/** Os pedaços soltos do desenho: o número de cada ponto (0 = fora) e o tamanho de cada pedaço. */
export function pedacos(dentro: Uint8Array, largura: number, altura: number) {
  const numero = new Int32Array(dentro.length);
  const tamanhos = [0];
  const fila = new Int32Array(dentro.length);
  for (let inicio = 0; inicio < dentro.length; inicio++) {
    if (!dentro[inicio] || numero[inicio]) continue;
    const n = tamanhos.length;
    let fim = 0;
    fila[fim++] = inicio;
    numero[inicio] = n;
    for (let i = 0; i < fim; i++) {
      const p = fila[i];
      const x = p % largura;
      const y = (p - x) / largura;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          const q = yy * largura + xx;
          if (xx < 0 || yy < 0 || xx >= largura || yy >= altura || !dentro[q] || numero[q]) continue;
          numero[q] = n;
          fila[fim++] = q;
        }
    }
    tamanhos.push(fim);
  }
  return { numero, tamanhos };
}

/**
 * Fica o pedaço principal e os que têm mais de 12% dele: um respingo perdido não vira peça de MDF. Quem tem mais que
 * `sempre` pontos fica de qualquer jeito: uma estrela ao lado de uma montanha não é respingo.
 */
export function limpaRecorte(m: Mapa, sempre = Infinity): Mapa {
  const { numero, tamanhos } = pedacos(cheio(m), m.largura, m.altura);
  if (tamanhos.length <= 2) return m;
  const maior = Math.max(...tamanhos);
  const fica = new Uint8Array(m.v.length);
  for (let p = 0; p < numero.length; p++) {
    if (!numero[p] || tamanhos[numero[p]] <= Math.min(0.12 * maior, sempre)) continue;
    // com um ponto de folga em volta, para não perder a borda suave
    for (const d of [-1, 0, 1])
      for (const e of [-m.largura, 0, m.largura]) if (p + d + e >= 0) fica[p + d + e] = 1;
  }
  return { ...m, v: m.v.map((n, p) => (fica[p] ? n : 0)) };
}

/** [x0, y0, x1, y1] do que está desenhado, ou null se não há nada. */
export function caixaDoRecorte(m: Mapa, folga = 0, corte = 0.02) {
  let x0 = m.largura;
  let y0 = m.altura;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < m.altura; y++)
    for (let x = 0; x < m.largura; x++)
      if (m.v[y * m.largura + x] > corte) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  if (x1 < 0) return null;
  return [
    Math.max(0, x0 - folga),
    Math.max(0, y0 - folga),
    Math.min(m.largura, x1 + folga + 1),
    Math.min(m.altura, y1 + folga + 1),
  ] as const;
}

/** Um pedaço do mapa. O que passar da borda vem vazio. */
export function recorta(m: Mapa, x0: number, y0: number, largura: number, altura: number): Mapa {
  const v = new Float32Array(largura * altura);
  for (let y = Math.max(0, -y0); y < altura && y + y0 < m.altura; y++)
    for (let x = Math.max(0, -x0); x < largura && x + x0 < m.largura; x++)
      v[y * largura + x] = m.v[(y + y0) * m.largura + x + x0];
  return { largura, altura, v };
}

/** Diminui por um número inteiro de vezes, pela média. */
export function reduz(m: Mapa, k: number): Mapa {
  const largura = Math.floor(m.largura / k);
  const altura = Math.floor(m.altura / k);
  const v = new Float32Array(largura * altura);
  for (let y = 0; y < altura * k; y++)
    for (let x = 0; x < largura * k; x++)
      v[((y / k) | 0) * largura + ((x / k) | 0)] += m.v[y * m.largura + x] / (k * k);
  return { largura, altura, v };
}

/** Desfoque quase gaussiano: três passadas de média, na deitada e em pé. */
export function borra(m: Mapa, sigma: number): Mapa {
  const raio = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
  let v = Float32Array.from(m.v);
  const passa = (quantas: number, comprimento: number, salto: number, passo: number) => {
    const novo = new Float32Array(v.length);
    for (let linha = 0; linha < quantas; linha++) {
      const base = linha * salto;
      let soma = 0;
      const em = (i: number) => (i < 0 || i >= comprimento ? 0 : v[base + i * passo]);
      for (let i = -raio; i <= raio; i++) soma += em(i);
      for (let i = 0; i < comprimento; i++) {
        novo[base + i * passo] = soma / (2 * raio + 1);
        soma += em(i + raio + 1) - em(i - raio);
      }
    }
    v = novo;
  };
  for (let n = 0; n < 3; n++) {
    passa(m.altura, m.largura, m.largura, 1);
    passa(m.largura, m.altura, 1, m.largura);
  }
  return { ...m, v };
}

/** A distância de cada ponto de dentro até a borda do desenho (Felzenszwalb e Huttenlocher). */
export function distancias(dentro: Uint8Array, largura: number, altura: number) {
  const L = largura + 2;
  const A = altura + 2;
  const g = new Float64Array(L * A);
  for (let y = 0; y < altura; y++)
    for (let x = 0; x < largura; x++) if (dentro[y * largura + x]) g[(y + 1) * L + x + 1] = 1e12;
  const n = Math.max(L, A);
  const f = new Float64Array(n);
  const d = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  const umaLinha = (tamanho: number) => {
    let k = 0;
    v[0] = 0;
    z[0] = -Infinity;
    z[1] = Infinity;
    for (let q = 1; q < tamanho; q++) {
      let s = 0;
      for (;;) {
        s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
        if (s > z[k]) break;
        k--;
      }
      v[++k] = q;
      z[k] = s;
      z[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < tamanho; q++) {
      while (z[k + 1] < q) k++;
      d[q] = (q - v[k]) ** 2 + f[v[k]];
    }
  };
  for (let x = 0; x < L; x++) {
    for (let y = 0; y < A; y++) f[y] = g[y * L + x];
    umaLinha(A);
    for (let y = 0; y < A; y++) g[y * L + x] = d[y];
  }
  for (let y = 0; y < A; y++) {
    for (let x = 0; x < L; x++) f[x] = g[y * L + x];
    umaLinha(L);
    for (let x = 0; x < L; x++) g[y * L + x] = d[x];
  }
  const fora = new Float32Array(largura * altura);
  for (let y = 0; y < altura; y++)
    for (let x = 0; x < largura; x++) fora[y * largura + x] = Math.sqrt(g[(y + 1) * L + x + 1]);
  return fora;
}

const porCento = (parte: number, todo: number, casas = 2) => +((parte / todo) * 100).toFixed(casas);

/**
 * Colunas do recorte que juntas cobrem toda a altura vista de perfil, para a lateral ficar maciça.
 * k = quantos pontos do mapa há em cada ponto da imagem da loja. larguraMm = 148 ou 210.
 */
export function fatiasDoRecorte(m: Mapa, k: number, larguraMm: number): [number, number, number][] {
  const b = cheio(m);
  const caixa = caixaDoRecorte(m, 0, 0.5);
  if (!caixa) return [];
  const [x0, y0, x1, y1] = caixa;
  type Trecho = [x: number, de: number, ate: number];
  const trechos: Trecho[] = [];
  for (let x = x0; x < x1; x += Math.max(1, Math.floor(2 * k))) {
    let de = -1;
    for (let y = 0; y <= m.altura; y++) {
      const tem = y < m.altura && b[y * m.largura + x];
      if (tem && de < 0) de = y;
      if (!tem && de >= 0) {
        if (y - de > 1.2 * k) trechos.push([x, de, y]);
        de = -1;
      }
    }
  }
  if (!trechos.length) return [];
  const falta = new Uint8Array(m.altura);
  b.forEach((n, p) => n && (falta[(p / m.largura) | 0] = 1));
  const principais: Trecho[] = [];
  while (principais.length < 26) {
    let melhor = trechos[0];
    let ganho = 0;
    for (const t of trechos) {
      let soma = 0;
      for (let y = t[1]; y < t[2]; y++) soma += falta[y];
      if (soma > ganho) [melhor, ganho] = [t, soma];
    }
    if (ganho < (principais.length < 9 ? 2.5 : 1.2) * k) break;
    principais.push(melhor);
    falta.fill(0, melhor[1], melhor[2]);
  }
  // uma a cada poucos milímetros, porque a câmera olha de cima
  let passo = Math.max((3.4 * m.largura) / larguraMm, (x1 - 1 - x0) / 26);
  const media = trechos.reduce((soma, t) => soma + t[2] - t[1], 0) / trechos.length;
  if (media > 0.45 * (y1 - 1 - y0)) passo *= 2.2;
  const colunas = [...new Set(trechos.map((t) => t[0]))];
  let escolhidos = principais;
  for (;;) {
    escolhidos = [...principais];
    for (let xx = x0 + passo * 0.4; xx < x1 - 1; xx += passo) {
      const perto = colunas.reduce((a, c) => (Math.abs(c - xx) < Math.abs(a - xx) ? c : a));
      for (const t of trechos) if (t[0] == perto && !escolhidos.includes(t)) escolhidos.push(t);
    }
    if (escolhidos.length <= 30 || passo > m.largura) break;
    passo *= 1.15;
  }
  return escolhidos
    .slice(0, 30)
    .map(([x, de, ate]) => [
      porCento(x, m.largura, 1),
      porCento(de, m.altura, 1),
      porCento(ate - de, m.altura, 1),
    ]);
}

/** A área do elástico que se passa em volta dos pontos. */
function areaEmVolta(pontos: Ponto[]) {
  const p = [...pontos].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const vira = (o: Ponto, a: Ponto, b: Ponto) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const metade = (lista: Ponto[]) => {
    const h: Ponto[] = [];
    for (const q of lista) {
      while (h.length > 1 && vira(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop();
      h.push(q);
    }
    return h.slice(0, -1);
  };
  const volta = [...metade(p), ...metade([...p].reverse())];
  return (
    Math.abs(
      volta.reduce((soma, [x, y], i) => {
        const [x2, y2] = volta[(i + 1) % volta.length];
        return soma + x * y2 - x2 * y;
      }, 0),
    ) / 2
  );
}

/** Calços de acrílico: perto do meio do detalhe e longe da borda, para quase não aparecerem. */
export function calcosDoRecorte(m: Mapa, k: number, larguraMm: number): [number, number, number][] {
  const b = cheio(m);
  const distancia = distancias(b, m.largura, m.altura);
  const mm = m.largura / larguraMm;
  const { numero, tamanhos } = pedacos(b, m.largura, m.altura);
  const porPedaco: number[][] = tamanhos.map(() => []);
  numero.forEach((n, p) => n && porPedaco[n].push(p));
  const calcos: [number, number, number][] = [];
  for (const [n, todos] of porPedaco.entries()) {
    if (!n) continue;
    const pontos = todos.filter((_, i) => i % 7 == 0).map((p): Ponto => [p % m.largura, (p / m.largura) | 0]);
    const d = pontos.map(([x, y]) => distancia[y * m.largura + x]);
    const media = (lista: Ponto[]): Ponto => [
      lista.reduce((s, p) => s + p[0], 0) / lista.length,
      lista.reduce((s, p) => s + p[1], 0) / lista.length,
    ];
    const meio = media(pontos);
    // o eixo mais comprido do detalhe
    let xx = 0;
    let yy = 0;
    let xy = 0;
    for (const [x, y] of pontos) {
      xx += (x - meio[0]) ** 2;
      yy += (y - meio[1]) ** 2;
      xy += (x - meio[0]) * (y - meio[1]);
    }
    const angulo = 0.5 * Math.atan2(2 * xy, xx - yy);
    const t = pontos.map(([x, y]) => (x - meio[0]) * Math.cos(angulo) + (y - meio[1]) * Math.sin(angulo));
    const menor = t.reduce((a, x) => Math.min(a, x), Infinity);
    const extensao = t.reduce((a, x) => Math.max(a, x), -Infinity) - menor;
    const maiorD = d.reduce((a, x) => Math.max(a, x), 0);
    const solido = todos.length / 7 / Math.max(areaEmVolta(pontos) / 7, 1);
    const macico = solido > 0.82 && maiorD > 9 * mm;
    const quantos = macico || extensao < 48 * mm ? 1 : extensao < 125 * mm ? 2 : 3;
    for (let q = 0; q < quantos; q++) {
      const de = menor + (extensao * q) / quantos;
      const ate = menor + (extensao * (q + 1)) / quantos;
      const aqui = pontos.map((_, i) => i).filter((i) => t[i] >= de - 1e-6 && t[i] <= ate + 1e-6);
      if (!aqui.length) continue;
      const centro = media(aqui.map((i) => pontos[i]));
      const fundo = Math.min(9 * mm, 0.72 * aqui.reduce((a, i) => Math.max(a, d[i]), 0));
      let escolhido = aqui[0];
      let custo = Infinity;
      for (const i of aqui) {
        if (d[i] < fundo) continue;
        const [x, y] = pontos[i];
        const c =
          Math.hypot(x - centro[0], y - centro[1]) +
          (quantos > 1 ? 0.6 * Math.hypot(x - meio[0], y - meio[1]) : 0) -
          0.8 * Math.min(d[i], 9 * mm);
        if (c < custo) [escolhido, custo] = [i, c];
      }
      const teto = (quantos == 1 && solido > 0.82 ? 12 : 9) * mm;
      calcos.push([
        porCento(pontos[escolhido][0], m.largura),
        porCento(pontos[escolhido][1], m.altura),
        porCento(Math.min(d[escolhido], teto), m.largura),
      ]);
    }
  }
  return calcos;
}

const dentroDe = ([x, y]: Ponto, volta: Ponto[]) => {
  let dentro = false;
  for (let i = 0, j = volta.length - 1; i < volta.length; j = i++) {
    const [ax, ay] = volta[i];
    const [bx, by] = volta[j];
    if (ay > y != by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) dentro = !dentro;
  }
  return dentro;
};

/** O corte em contorno, em pontos do mapa: um caminho por peça solta, com os furos dela. */
export function contornoDoRecorte(m: Mapa): string[] {
  const opaco = Array.from(m.v, (n) => n * 255);
  const voltas = contorna(opaco, m.largura, m.altura)
    .filter((c) => c.length > 8)
    .map((c) => simplifica(c, 0.25)); // mais folga que isso deixa a curva em trechos retos na laser
  const escreve = (c: Ponto[]) => 'M' + c.map((p) => p.map((n) => +n.toFixed(2)).join(' ')).join('L') + 'Z';
  // dentro de um número par de voltas = peça; ímpar = furo da menor peça que o envolve
  const niveis = voltas.map((c) => voltas.filter((o) => o != c && dentroDe(c[0], o)));
  return voltas.flatMap((c, i) => {
    if (niveis[i].length % 2) return [];
    const furos = voltas.filter((_, j) => niveis[j].length == niveis[i].length + 1 && niveis[j].includes(c));
    return [escreve(c) + furos.map(escreve).join('')];
  });
}

/** Em pontos: quanto falta até a borda da peça. 0 = fora dela. */
const ateABorda = (m: Mapa) =>
  distancias(
    Uint8Array.from(m.v, (n) => (n > 0.5 ? 1 : 0)),
    m.largura,
    m.altura,
  );

/**
 * A sombra do acrílico transparente, antes de borrar. Ele deixa a luz passar: escurece a borda e os traços
 * gravados, e o miolo fica limpo. É a receita da placa "deus" (ferramentas/artes/acrilico.py).
 */
export function luzNoTransparente(forma: Mapa, porMm: number, gravacao?: Mapa): Mapa {
  const dentro = ateABorda(forma);
  const v = forma.v.map((n, p) => {
    const miolo = Math.min(1, Math.max(0, dentro[p] - 1.1 * porMm));
    return n * 0.015 + Math.max(0, n - miolo) * 0.24 + (gravacao ? gravacao.v[p] * 0.5 : 0);
  });
  return { ...forma, v };
}

/** Se algum traço gravado chega a menos de `folga` pontos do corte. Desconta a borda suave da imagem. */
export function gravacaoPertoDoCorte(forma: Mapa, gravacao: Mapa, folga: number) {
  const dentro = ateABorda(forma);
  return gravacao.v.some((n, p) => n > 0.5 && dentro[p] < folga * 0.8);
}

/**
 * Preenche o lugar de onde o detalhe saiu com as cores de volta. Vai juntando a imagem em versões menores
 * e devolve de cima para baixo: fica bom em fundo liso, e pode deixar marca em aquarela.
 */
export function preencheFundo(rgba: Uint8ClampedArray, buraco: Uint8Array, largura: number, altura: number) {
  interface Nivel {
    l: number;
    a: number;
    cor: Float32Array;
    peso: Float32Array;
  }
  let nivel: Nivel = {
    l: largura,
    a: altura,
    cor: new Float32Array(largura * altura * 3),
    peso: Float32Array.from(buraco, (b) => (b ? 0 : 1)),
  };
  for (let p = 0; p < buraco.length; p++) for (let c = 0; c < 3; c++) nivel.cor[p * 3 + c] = rgba[p * 4 + c];
  const niveis = [nivel];
  while (nivel.l > 1 || nivel.a > 1) {
    const l = Math.ceil(nivel.l / 2);
    const a = Math.ceil(nivel.a / 2);
    const cor = new Float32Array(l * a * 3);
    const peso = new Float32Array(l * a);
    const soma = new Float32Array(l * a);
    for (let y = 0; y < nivel.a; y++)
      for (let x = 0; x < nivel.l; x++) {
        const p = y * nivel.l + x;
        const q = (y >> 1) * l + (x >> 1);
        soma[q] += nivel.peso[p];
        for (let c = 0; c < 3; c++) cor[q * 3 + c] += nivel.cor[p * 3 + c] * nivel.peso[p];
      }
    for (let q = 0; q < l * a; q++) {
      if (!soma[q]) continue;
      for (let c = 0; c < 3; c++) cor[q * 3 + c] /= soma[q];
      peso[q] = Math.min(1, soma[q]);
    }
    nivel = { l, a, cor, peso };
    niveis.push(nivel);
  }
  for (let i = niveis.length - 2; i >= 0; i--) {
    const fino = niveis[i];
    const grosso = niveis[i + 1];
    for (let y = 0; y < fino.a; y++)
      for (let x = 0; x < fino.l; x++) {
        const p = y * fino.l + x;
        const falta = 1 - fino.peso[p];
        if (!falta) continue;
        // mistura os quatro vizinhos da versão menor, para não aparecer quadriculado
        const gx = Math.max(0, Math.min(grosso.l - 1, (x + 0.5) / 2 - 0.5));
        const gy = Math.max(0, Math.min(grosso.a - 1, (y + 0.5) / 2 - 0.5));
        const xa = gx | 0;
        const ya = gy | 0;
        const xb = Math.min(grosso.l - 1, xa + 1);
        const yb = Math.min(grosso.a - 1, ya + 1);
        const fx = gx - xa;
        const fy = gy - ya;
        for (let c = 0; c < 3; c++) {
          const em = (xx: number, yy: number) => grosso.cor[(yy * grosso.l + xx) * 3 + c];
          const de =
            (em(xa, ya) * (1 - fx) + em(xb, ya) * fx) * (1 - fy) +
            (em(xa, yb) * (1 - fx) + em(xb, yb) * fx) * fy;
          fino.cor[p * 3 + c] = fino.cor[p * 3 + c] * fino.peso[p] + de * falta;
        }
      }
  }
  const [pronto] = niveis;
  for (let p = 0; p < buraco.length; p++)
    if (buraco[p]) for (let c = 0; c < 3; c++) rgba[p * 4 + c] = pronto.cor[p * 3 + c];
  return rgba;
}
