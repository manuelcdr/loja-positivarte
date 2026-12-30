// Escolher o relevo dentro da própria arte. A IA (src/pecas/olho.ts) diz onde está o elemento tocado; aqui se escolhe
// entre as respostas dela, se acerta o contorno pela cor da tinta e se prepara a forma que vai para o corte.
// Funções puras. As medidas são em pontos da folha de trabalho, do tamanho em que o recorte é feito.
import { engrossa, partesFinas } from './dobra';
import { borra, caixaDoRecorte, distancias, limpaRecorte, pedacos, recorta, type Mapa } from './recorte';

/** O tamanho da folha e quantos pontos dela dão um milímetro da placa. */
export interface FolhaDeTrabalho {
  largura: number;
  altura: number;
  porMm: number;
}

export type Area = [x0: number, y0: number, x1: number, y1: number];
/** O que a pessoa fez na arte: um toque ou uma área marcada. */
export type Marca = { ponto: [x: number, y: number] } | { area: Area };

/** Quatro palpites do mesmo lugar, do detalhe ao conjunto. Acima de 0 = dentro do elemento. */
export interface Resposta {
  palpites: Float32Array;
  notas: number[];
}

/** Um recorte pequeno e o lugar dele na folha: guardar a folha inteira a cada toque pesaria no celular. */
export interface Pedaco {
  x: number;
  y: number;
  m: Mapa;
}

/** O lado de cada palpite: a folha cabe inteira nele, encostada em cima e à esquerda. */
export const LADO = 256;
const escalaDo = ({ largura, altura }: FolhaDeTrabalho) => LADO / Math.max(largura, altura);

const tamanhoNoPalpite = (folha: FolhaDeTrabalho) =>
  [folha.largura, folha.altura].map((n) => Math.min(LADO, Math.round(n * escalaDo(folha))));

/** A área marcada, com um pouco de folga: ninguém marca rente. */
function comFolga([x0, y0, x1, y1]: Area, porMm: number): Area {
  const f = 1.5 * porMm;
  return [x0 - f, y0 - f, x1 + f, y1 + f];
}

/** O palpite n em pequeno, sem os respingos. */
function emPequeno({ palpites }: Resposta, n: number, folha: FolhaDeTrabalho, marca: Marca) {
  const [l, a] = tamanhoNoPalpite(folha);
  const escala = escalaDo(folha);
  const dentro = new Uint8Array(l * a);
  const area = 'area' in marca && comFolga(marca.area, folha.porMm).map((v) => v * escala);
  for (let y = 0; y < a; y++)
    for (let x = 0; x < l; x++)
      if (
        palpites[(n * LADO + y) * LADO + x] > 0 &&
        (!area || (x + 1 > area[0] && x < area[2] && y + 1 > area[1] && y < area[3]))
      )
        dentro[y * l + x] = 1;
  return { l, a, dentro: semRespingos(dentro, l, a, 0.04) };
}

/** Só os pedaços que têm mais que esta parte do maior, ou mais que `sempre` pontos. */
function semRespingos(dentro: Uint8Array, l: number, a: number, parte: number, menor = 0) {
  const { numero, tamanhos } = pedacos(dentro, l, a);
  const maior = tamanhos.reduce((x, y) => Math.max(x, y), 0);
  return Uint8Array.from(numero, (n) => (n && tamanhos[n] >= Math.max(parte * maior, menor) ? 1 : 0));
}

const quantos = (dentro: Uint8Array) => dentro.reduce((s, n) => s + n, 0);

/** Um toque que pega quase a placa toda errou de elemento; numa área marcada, a pessoa já disse o tamanho. */
const MAIOR_PARTE = { ponto: 0.3, area: 0.7 };
const MENOR_PARTE = 0.0004;

/**
 * Os palpites que servem, do menor elemento ao maior, e o que a IA acha mais certo. Dois quase iguais viram um só.
 * Vazio = não há um elemento claro ali.
 */
export function palpitesQueServem(resposta: Resposta, folha: FolhaDeTrabalho, marca: Marca) {
  const limite = 'ponto' in marca ? MAIOR_PARTE.ponto : MAIOR_PARTE.area;
  const ficam: { n: number; dentro: Uint8Array; tamanho: number }[] = [];
  const porNota = resposta.notas.map((_, n) => n).sort((x, y) => resposta.notas[y] - resposta.notas[x]);
  for (const n of porNota) {
    const { dentro } = emPequeno(resposta, n, folha, marca);
    const tamanho = quantos(dentro);
    const parte = tamanho / dentro.length;
    if (parte < MENOR_PARTE || parte > limite) continue;
    const repetido = ficam.some((f) => {
      let comum = 0;
      dentro.forEach((d, p) => (comum += d & f.dentro[p]));
      return comum > 0.85 * (tamanho + f.tamanho - comum);
    });
    if (!repetido) ficam.push({ n, dentro, tamanho });
  }
  const melhor = ficam[0]?.n;
  ficam.sort((x, y) => x.tamanho - y.tamanho);
  return { ordem: ficam.map((f) => f.n), melhor };
}

/** Fecha os buracos com até `ate` pontos. Sem limite, fecha todos. */
function fechaBuracos(dentro: Uint8Array, l: number, a: number, ate = Infinity) {
  const { numero, tamanhos } = pedacos(
    dentro.map((n) => 1 - n),
    l,
    a,
  );
  const aberto = new Set<number>();
  for (let x = 0; x < l; x++) aberto.add(numero[x]).add(numero[(a - 1) * l + x]);
  for (let y = 0; y < a; y++) aberto.add(numero[y * l]).add(numero[y * l + l - 1]);
  return dentro.map((n, p) => (n || (!aberto.has(numero[p]) && tamanhos[numero[p]] <= ate) ? 1 : 0));
}

const comoMapa = (dentro: Uint8Array, largura: number, altura: number): Mapa => ({
  largura,
  altura,
  v: Float32Array.from(dentro),
});
const cheio = (m: Mapa) => Uint8Array.from(m.v, (n) => (n > 0.5 ? 1 : 0));

/** O palpite na folha, com 6 mm de volta para se ver a cor do papel. É a forma cheia: sem furos. */
export function formaCheia(resposta: Resposta, n: number, folha: FolhaDeTrabalho, marca: Marca): Pedaco {
  const { l, a, dentro } = emPequeno(resposta, n, folha, marca);
  const escala = escalaDo(folha);
  const caixa = caixaDoRecorte(comoMapa(dentro, l, a), 1)!;
  const folga = 6 * folha.porMm;
  const x0 = Math.max(0, Math.floor(caixa[0] / escala - folga));
  const y0 = Math.max(0, Math.floor(caixa[1] / escala - folga));
  const largura = Math.min(folha.largura, Math.ceil(caixa[2] / escala + folga)) - x0;
  const altura = Math.min(folha.altura, Math.ceil(caixa[3] / escala + folga)) - y0;
  const area = 'area' in marca && comFolga(marca.area, folha.porMm);
  // longe do que ficou do palpite, o que ele diz não vale: são os respingos
  const em = (x: number, y: number) => {
    const [xx, yy] = [Math.min(l - 1, Math.max(0, x)), Math.min(a - 1, Math.max(0, y))];
    const valor = resposta.palpites[(n * LADO + yy) * LADO + xx];
    return dentro[yy * l + xx] ? valor : Math.min(valor, -0.01);
  };
  const novo = new Uint8Array(largura * altura);
  for (let y = 0; y < altura; y++) {
    const v = (y + y0 + 0.5) * escala - 0.5;
    const ya = Math.floor(v);
    for (let x = 0; x < largura; x++) {
      if (area && (x + x0 < area[0] || x + x0 > area[2] || y + y0 < area[1] || y + y0 > area[3])) continue;
      const u = (x + x0 + 0.5) * escala - 0.5;
      const xa = Math.floor(u);
      const [fx, fy] = [u - xa, v - ya];
      const valor =
        (em(xa, ya) * (1 - fx) + em(xa + 1, ya) * fx) * (1 - fy) +
        (em(xa, ya + 1) * (1 - fx) + em(xa + 1, ya + 1) * fx) * fy;
      if (valor > 0) novo[y * largura + x] = 1;
    }
  }
  return { x: x0, y: y0, m: comoMapa(fechaBuracos(novo, largura, altura), largura, altura) };
}

const LINEAR = Float32Array.from({ length: 256 }, (_, n) =>
  n > 10 ? ((n / 255 + 0.055) / 1.055) ** 2.4 : n / 255 / 12.92,
);

/** As cores em Lab, onde a distância entre duas é parecida com a que o olho vê. */
function emLab(rgba: Uint8ClampedArray, largura: number, altura: number): Mapa[] {
  const canais = [0, 1, 2].map(() => new Float32Array(largura * altura));
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  for (let p = 0; p < largura * altura; p++) {
    const [r, g, b] = [LINEAR[rgba[p * 4]], LINEAR[rgba[p * 4 + 1]], LINEAR[rgba[p * 4 + 2]]];
    const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505);
    const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
    const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
    canais[0][p] = 116 * y - 16;
    canais[1][p] = 500 * (x - y);
    canais[2][p] = 200 * (y - z);
  }
  return canais.map((v) => ({ largura, altura, v }));
}

/** O valor que melhor separa os números em dois grupos (Otsu). */
export function corteEntreDois(valores: number[]) {
  const maior = valores.reduce((a, b) => Math.max(a, b), 1e-6);
  const caixas = new Float64Array(128);
  for (const n of valores) caixas[Math.min(127, Math.floor((n / maior) * 128))]++;
  const soma = caixas.reduce((s, n, i) => s + n * i, 0);
  let [antes, somaAntes, melhor, corte] = [0, 0, -1, 0];
  for (let i = 0; i < 127; i++) {
    antes += caixas[i];
    somaAntes += caixas[i] * i;
    const depois = valores.length - antes;
    if (!antes || !depois) continue;
    const ganho = antes * depois * (somaAntes / antes - (soma - somaAntes) / depois) ** 2;
    if (ganho > melhor) [melhor, corte] = [ganho, i + 1];
  }
  return (corte / 128) * maior;
}

/**
 * O contorno rente à tinta, sem o papel que a IA deixa entre as folhas de um ramo ou as letras de uma palavra.
 * Separa pela diferença para a cor do papel em volta. `certo` = o papel é liso o bastante para confiar.
 */
export function formaRente(rgba: Uint8ClampedArray, { x, y, m }: Pedaco, porMm: number) {
  const { largura, altura } = m;
  const ateForma = distancias(
    cheio(m).map((n) => 1 - n),
    largura,
    altura,
  );
  // distancias conta a borda do recorte como fim: perto dela a conta não vale, e lá não há forma mesmo
  const naBorda = (p: number) =>
    Math.min(
      (p % largura) + 1,
      largura - (p % largura),
      ((p / largura) | 0) + 1,
      altura - ((p / largura) | 0),
    );
  const longe = (p: number) => (ateForma[p] >= naBorda(p) ? Infinity : ateForma[p]);
  const perto = Uint8Array.from(ateForma, (d, p) =>
    m.v[p] > 0.5 || (d <= 0.5 * porMm && longe(p) < Infinity) ? 1 : 0,
  );
  const volta = Float32Array.from(ateForma, (_, p) => {
    const d = longe(p);
    return !perto[p] && d > 0.6 * porMm && d < 3 * porMm ? 1 : 0;
  });
  const quantaVolta = volta.reduce((s, n) => s + n, 0);
  const nada = { pedaco: { x, y, m }, certo: false };
  if (quantaVolta < 4 * porMm * porMm) return nada;
  const lab = emLab(rgba, largura, altura).map((canal) => borra(canal, 1));
  const peso = borra({ largura, altura, v: volta }, 4 * porMm).v;
  const papel = lab.map((canal) => {
    const media = canal.v.reduce((s, n, p) => s + n * volta[p], 0) / quantaVolta;
    const soma = borra({ largura, altura, v: canal.v.map((n, p) => n * volta[p]) }, 4 * porMm).v;
    return soma.map((n, p) => (n + 0.002 * media) / (peso[p] + 0.002));
  });
  const diferenca = lab[0].v.map((_, p) => Math.hypot(...[0, 1, 2].map((c) => lab[c].v[p] - papel[c][p])));
  const corte = corteEntreDois(Array.from(diferenca).filter((_, p) => perto[p]));
  const tinta = Uint8Array.from(diferenca, (d, p) => (perto[p] && d > corte ? 1 : 0));
  const limpa = fechaBuracos(
    semRespingos(tinta, largura, altura, 0.01, 1.2 * porMm * porMm),
    largura,
    altura,
    0.8 * porMm * porMm,
  );
  return { pedaco: { x, y, m: comoMapa(limpa, largura, altura) }, certo: soTirouPapel() };

  /** Numa pintura cheia de traços, seguir a tinta esburaca o desenho: ali vale a forma cheia. */
  function soTirouPapel() {
    const cheia = cheio(m);
    const media = (onde: (p: number) => unknown) => {
      let [soma, n] = [0, 0];
      diferenca.forEach((d, p) => onde(p) && ((soma += d), n++));
      return n ? soma / n : 0;
    };
    const contraste = media((p) => limpa[p]);
    const sobra = media((p) => cheia[p] && !limpa[p]);
    const sujeira = diferenca.reduce((s, d, p) => s + (volta[p] && d > corte ? 1 : 0), 0);
    const parte = limpa.reduce((s, n, p) => s + (n & cheia[p]), 0) / quantos(cheia);
    const mais = beira(limpa, largura) / beira(cheia, largura);
    if (contraste < 12 || sujeira > 0.2 * quantaVolta) return false;
    return (parte > 0.6 && mais < 1.3) || (parte > 0.25 && mais < 2.4 && sobra < 0.26 * contraste);
  }
}

/** Quantos pontos ficam na beira: uma forma esburacada tem muito mais beira que a mesma forma lisa. */
const beira = (dentro: Uint8Array, l: number) =>
  dentro.reduce(
    (s, n, p) => s + (n && !(dentro[p - 1] && dentro[p + 1] && dentro[p - l] && dentro[p + l]) ? 1 : 0),
    0,
  );

/** Soma ou tira um pedaço da seleção. Devolve outra: a de antes é guardada para o desfazer. */
export function comPedaco(
  selecao: Uint8Array,
  { largura }: FolhaDeTrabalho,
  { x, y, m }: Pedaco,
  tira = false,
) {
  const nova = selecao.slice();
  m.v.forEach((n, p) => {
    if (n > 0.5) nova[(y + ((p / m.largura) | 0)) * largura + x + (p % m.largura)] = tira ? 0 : 1;
  });
  return nova;
}

/** O pedaço solto da seleção que está embaixo do dedo. Um só pedaço, ou nenhum ali perto = undefined. */
export function pedacoTocado(selecao: Uint8Array, folha: FolhaDeTrabalho, [x, y]: [number, number]) {
  const { largura, altura, porMm } = folha;
  const { numero, tamanhos } = pedacos(selecao, largura, altura);
  if (tamanhos.length < 3) return undefined;
  const alcance = Math.round(2 * porMm);
  let perto = Infinity;
  let qual = 0;
  for (let b = Math.max(0, Math.round(y) - alcance); b < Math.min(altura, y + alcance); b++)
    for (let a = Math.max(0, Math.round(x) - alcance); a < Math.min(largura, x + alcance); a++) {
      const longe = Math.hypot(a - x, b - y);
      if (numero[b * largura + a] && longe < perto) [perto, qual] = [longe, numero[b * largura + a]];
    }
  if (!qual) return undefined;
  const so = comoMapa(
    Uint8Array.from(numero, (n) => (n == qual ? 1 : 0)),
    largura,
    altura,
  );
  const [x0, y0, x1, y1] = caixaDoRecorte(so, 1)!;
  return { x: x0, y: y0, m: recorta(so, x0, y0, x1 - x0, y1 - y0) };
}

/** Em mm: menos que isso quebra no corte ou no dedo, em qualquer material. */
export const MAIS_FINO = 1;
/** Em mm²: um pedaço solto deste tamanho ou maior é cortado mesmo ao lado de um bem maior. */
export const SEMPRE_CORTA = 25;

export interface FormaPronta extends Pedaco {
  /** onde ela é fina demais, no mesmo recorte. Sem isso, está tudo bem */
  finas?: Mapa;
  soltos: number;
}

/** A seleção como vai para o corte: com a borda pedida, sem furinhos e com a linha macia. null = nada escolhido. */
export function formaDoCorte(
  selecao: Uint8Array,
  folha: FolhaDeTrabalho,
  { borda = 0, engrossada = false } = {},
): FormaPronta | null {
  const { largura, altura, porMm } = folha;
  const inteira = comoMapa(selecao, largura, altura);
  const caixa = caixaDoRecorte(inteira, 0, 0.5);
  if (!caixa) return null;
  const folga = Math.ceil((borda + 2) * porMm);
  const [x0, y0] = [caixa[0] - folga, caixa[1] - folga];
  const [l, a] = [caixa[2] - caixa[0] + 2 * folga, caixa[3] - caixa[1] + 2 * folga];
  let dentro = cheio(recorta(inteira, x0, y0, l, a));
  if (borda) {
    const ate = distancias(
      dentro.map((n) => 1 - n),
      l,
      a,
    );
    // na beira do recorte a distância é até a própria beira, e lá nunca há forma: a folga é maior que a borda
    dentro = Uint8Array.from(ate, (d, p) => {
      const [x, y] = [p % l, (p / l) | 0];
      return d <= borda * porMm && d < Math.min(x + 1, y + 1, l - x, a - y) ? 1 : dentro[p];
    });
  }
  dentro = fechaBuracos(dentro, l, a, porMm * porMm);
  // o serrilhado viraria tremido na laser
  const macia = borra(comoMapa(dentro, l, a), 0.14 * porMm);
  macia.v = macia.v.map((n) => Math.min(1, Math.max(0, (n - 0.5) * 2.4 + 0.5)));
  const forma = limpaRecorte(
    engrossada ? engrossa(macia, MAIS_FINO * porMm) : macia,
    SEMPRE_CORTA * porMm * porMm,
  );
  const { fino, achou } = partesFinas(forma, MAIS_FINO * porMm);
  return {
    x: x0,
    y: y0,
    m: forma,
    ...(achou && { finas: comoMapa(fino, l, a) }),
    soltos: pedacos(cheio(forma), l, a).tamanhos.length - 1,
  };
}
