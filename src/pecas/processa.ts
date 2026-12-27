// De uma arte e de um desenho do relevo saem todos os arquivos que a loja usa. Roda no navegador:
// no painel, e pela skill, que abre este mesmo arquivo num navegador sem tela (ferramentas/pecas/).
import {
  borra,
  caixaDoRecorte,
  calcosDoRecorte,
  contornoDoRecorte,
  distancias,
  fatiasDoRecorte,
  limpaRecorte,
  preencheFundo,
  recorta,
  reduz,
  type Mapa,
} from '../regras/recorte';
import type { Acabamento, Relevo } from '../tipos';

export interface Entrada {
  arte: Blob;
  /** PNG transparente, do mesmo tamanho da arte, só com o detalhe no lugar dele */
  relevo?: Blob;
  /** a arte sem o detalhe. Sem ele, o buraco é preenchido com as cores de volta */
  fundo?: Blob;
  /** só no acrílico: os traços gravados a laser, do mesmo tamanho da arte */
  gravacao?: Blob;
  nomeDoDetalhe?: string;
  /** sem nada = relevo em MDF */
  acabamentos?: Acabamento[];
  /** impresso na chapa de menos de 1 mm, em vez de MDF */
  chapaFina?: boolean;
}

export interface PecaPronta {
  deitada: boolean;
  alta: boolean;
  relevo?: Relevo;
  /** '' = imagem da loja; -alta = impressão; -b, -m, -s, -a, -e = folhas do relevo */
  imagens: Record<string, Blob>;
  avisos: string[];
}

/** Tamanho das imagens da loja, em pé. Deitada é o contrário. */
const LOJA = [640, 908];
/** 148 mm a 300 pontos por polegada: acima disso a impressora não aproveita. */
const MAIOR_ALTA = 1748;
/** Pontos do recorte para cada ponto da imagem da loja. */
const K = 2;

async function abre(arquivo: Blob, nome: string) {
  try {
    return await createImageBitmap(arquivo);
  } catch {
    throw new Error(`Não deu para abrir ${nome}. Use JPG, PNG ou WebP.`);
  }
}

function novaFolha(largura: number, altura: number) {
  const folha = document.createElement('canvas');
  folha.width = largura;
  folha.height = altura;
  return [folha, folha.getContext('2d', { willReadFrequently: true })!] as const;
}

/** A imagem cobrindo a folha inteira, cortando o que sobra por igual dos dois lados. */
function cobre(imagem: ImageBitmap, largura: number, altura: number) {
  const [folha, pincel] = novaFolha(largura, altura);
  const escala = Math.max(largura / imagem.width, altura / imagem.height);
  const w = imagem.width * escala;
  const h = imagem.height * escala;
  pincel.imageSmoothingQuality = 'high';
  pincel.drawImage(imagem, (largura - w) / 2, (altura - h) / 2, w, h);
  return folha;
}

const grava = (folha: HTMLCanvasElement, tipo = 'image/webp', qualidade = 0.86) =>
  new Promise<Blob>((certo, errado) =>
    folha.toBlob((b) => (b ? certo(b) : errado(new Error('A imagem não coube na memória'))), tipo, qualidade),
  );

const opacidade = (folha: HTMLCanvasElement): Mapa => {
  const { data } = folha.getContext('2d')!.getImageData(0, 0, folha.width, folha.height);
  const v = new Float32Array(folha.width * folha.height);
  for (let p = 0; p < v.length; p++) v[p] = data[p * 4 + 3] / 255;
  return { largura: folha.width, altura: folha.height, v };
};

/** Um mapa pintado de uma cor só, com a opacidade dele. */
function pinta({ largura, altura, v }: Mapa, [r, g, b]: [number, number, number] = [0, 0, 0], forca = 1) {
  const [folha, pincel] = novaFolha(largura, altura);
  const imagem = pincel.createImageData(largura, altura);
  for (let p = 0; p < v.length; p++)
    imagem.data.set([r, g, b, Math.round(Math.min(1, v[p]) * forca * 255)], p * 4);
  pincel.putImageData(imagem, 0, 0);
  return folha;
}

/** A camada do relevo, conferida: mesmo formato da arte e com o fundo transparente. */
async function mapaDaCamada(arquivo: Blob, nome: string, arte: ImageBitmap, [largura, altura]: number[]) {
  const imagem = await abre(arquivo, nome);
  if (Math.abs(imagem.width / imagem.height / (arte.width / arte.height) - 1) > 0.01)
    throw new Error(
      `${nome} precisa ter o mesmo tamanho da arte (${arte.width} x ${arte.height}). Veio ${imagem.width} x ${imagem.height}.`,
    );
  const mapa = opacidade(cobre(imagem, largura, altura));
  let pintados = 0;
  for (const n of mapa.v) if (n > 0.5) pintados++;
  if (pintados > 0.92 * mapa.v.length)
    throw new Error(`${nome} precisa ter o fundo transparente. Salve em PNG, só com o detalhe.`);
  if (pintados < 0.001 * mapa.v.length) throw new Error(`${nome} está vazio ou quase: não achei o detalhe.`);
  return { mapa, parte: pintados / mapa.v.length };
}

/** A arte sem o detalhe, no tamanho da loja, e o pedaço que foi preenchido. */
async function baseSemDetalhe(entrada: Entrada, arte: HTMLCanvasElement, buraco: Mapa) {
  const { width: w, height: h } = arte;
  if (entrada.fundo) return { base: cobre(await abre(entrada.fundo, 'O fundo'), w, h) };
  const [folha, pincel] = novaFolha(w, h);
  pincel.drawImage(arte, 0, 0);
  const imagem = pincel.getImageData(0, 0, w, h);
  // um pouco maior que o detalhe, para a borda dele não deixar um halo
  const fora = Uint8Array.from(buraco.v, (n) => (n > 0.06 ? 0 : 1));
  const perto = distancias(fora, w, h);
  const fura = Uint8Array.from(perto, (d, p) => (!fora[p] || d <= 5 ? 1 : 0));
  preencheFundo(imagem.data, fura, w, h);
  pincel.putImageData(imagem, 0, 0);
  return { base: folha, furo: { ...buraco, v: Float32Array.from(fura) } };
}

async function fazRelevo(
  entrada: Entrada,
  arte: ImageBitmap,
  loja: HTMLCanvasElement,
  [W, H]: number[],
  pronta: PecaPronta,
) {
  const larguraMm = pronta.deitada ? 210 : 148;
  const tamanho = [W * K, H * K];
  const camada = await mapaDaCamada(entrada.relevo!, 'O relevo', arte, tamanho);
  if (camada.parte > 0.6)
    pronta.avisos.push('O detalhe cobre quase a placa toda. O efeito fica melhor num pedaço menor.');
  const forma = limpaRecorte(camada.mapa);
  const acrilico = !!entrada.acabamentos?.some((a) => a != 'mdf');
  const riscos =
    acrilico && entrada.gravacao
      ? (await mapaDaCamada(entrada.gravacao, 'A gravação', arte, tamanho)).mapa
      : undefined;
  const [x0, y0, x1, y1] = caixaDoRecorte(forma, 3 * K)!;
  const cortado = recorta(forma, x0, y0, x1 - x0, y1 - y0);

  // o recorte vai preto, com a forma na transparência, e no máximo com 860 de lado
  const marca = riscos ? recorta(riscos, x0, y0, x1 - x0, y1 - y0) : cortado;
  const escala = Math.min(1, 860 / Math.max(marca.largura, marca.altura));
  const [m, pincel] = novaFolha(Math.round(marca.largura * escala), Math.round(marca.altura * escala));
  pincel.imageSmoothingQuality = 'high';
  pincel.drawImage(pinta(marca), 0, 0, m.width, m.height);
  pronta.imagens['-m'] = await grava(m, 'image/webp', 0.8);

  const { base, furo } = await baseSemDetalhe(entrada, loja, reduz(riscos ?? forma, K));
  pronta.imagens['-b'] = await grava(base);
  if (pronta.alta) {
    const alta = await abre(pronta.imagens['-alta'], 'A arte');
    if (!furo) {
      const fundo = cobre(await abre(entrada.fundo!, 'O fundo'), alta.width, alta.height);
      pronta.imagens['-alta-b'] = await grava(fundo, 'image/jpeg', 0.92);
    } else {
      // só o pedaço preenchido vem da imagem pequena: o resto continua nítido
      const [folha, p] = novaFolha(alta.width, alta.height);
      // o mesmo buraco que foi preenchido, com a folga: a borda do detalhe não pode sobrar no papel
      const molde = pinta(furo);
      p.filter = 'blur(1px)';
      for (let i = 0; i < 3; i++) p.drawImage(molde, 0, 0, alta.width, alta.height);
      p.filter = 'none';
      p.globalCompositeOperation = 'source-in';
      p.drawImage(base, 0, 0, alta.width, alta.height);
      p.globalCompositeOperation = 'destination-over';
      p.drawImage(alta, 0, 0);
      pronta.imagens['-alta-b'] = await grava(folha, 'image/jpeg', 0.92);
    }
  }

  // sombras em baixa resolução: são borradas mesmo
  const folga = 60;
  const X0 = Math.floor(x0 / K);
  const Y0 = Math.floor(y0 / K);
  const X1 = Math.ceil(x1 / K);
  const Y1 = Math.ceil(y1 / K);
  const area = recorta(reduz(forma, K), X0 - folga, Y0 - folga, X1 - X0 + 2 * folga, Y1 - Y0 + 2 * folga);
  const sombra = async (mapa: Mapa, sigma: number, forca: number) => {
    const grande = pinta(borra(mapa, sigma), [44, 24, 8], forca);
    const [folha, p] = novaFolha(Math.round(grande.width * 0.4), Math.round(grande.height * 0.4));
    p.drawImage(grande, 0, 0, folha.width, folha.height);
    return grava(folha, 'image/webp', 0.7);
  };
  pronta.imagens['-a'] = await sombra(area, 17, 0.34);
  if (entrada.acabamentos?.includes('transparente')) {
    // o acrílico transparente só faz sombra de verdade na borda; espelhado ele tampa a luz
    const fundoDaPlaca = distancias(
      Uint8Array.from(area.v, (n) => (n > 0.5 ? 1 : 0)),
      area.largura,
      area.altura,
    );
    const borda = { ...area, v: area.v.map((n, p) => n * (fundoDaPlaca[p] > 5 ? 0.22 : 1)) };
    pronta.imagens['-s'] = await sombra(borda, 4.2, 0.5);
    pronta.imagens['-e'] = await sombra(area, 4.2, 0.5);
  } else pronta.imagens['-s'] = await sombra(area, 4.2, 0.5);

  const porCento = (parte: number, todo: number) => +((parte / todo) * 100).toFixed(2);
  const relevo: Relevo = {
    nome: entrada.nomeDoDetalhe?.trim() || 'Detalhe',
    lugar: [porCento(x0, W * K), porCento(y0, H * K), porCento(x1 - x0, W * K), porCento(y1 - y0, H * K)],
    sombra: [
      porCento(X0 - folga, W),
      porCento(Y0 - folga, H),
      porCento(X1 - X0 + 2 * folga, W),
      porCento(Y1 - Y0 + 2 * folga, H),
    ],
    calcos: calcosDoRecorte(forma, K, larguraMm),
    fatias: fatiasDoRecorte(forma, K, larguraMm),
    contorno: { quadro: `0 0 ${x1 - x0} ${y1 - y0}`, pecas: contornoDoRecorte(cortado) },
  };
  if (acrilico) {
    relevo.material = 'acrilico';
    relevo.acabamentos = entrada.acabamentos;
    if (riscos) relevo.gravado = true;
  } else if (entrada.chapaFina) relevo.material = 'fina';
  pronta.relevo = relevo;
}

export async function processaPeca(entrada: Entrada): Promise<PecaPronta> {
  const arte = await abre(entrada.arte, 'A arte');
  const deitada = arte.width > arte.height;
  const [W, H] = deitada ? [LOJA[1], LOJA[0]] : LOJA;
  const avisos: string[] = [];
  const sobra = arte.width / arte.height / (W / H);
  if (sobra > 1.2 || sobra < 1 / 1.2)
    throw new Error('A arte precisa estar no formato da placa A5 (14,8 x 21 cm).');
  if (Math.abs(sobra - 1) > 0.02)
    avisos.push('A arte não está no formato A5: um pouco das bordas vai ser cortado.');
  if (arte.width < W || arte.height < H)
    throw new Error(`A arte é pequena demais (${arte.width} x ${arte.height}). O mínimo é ${W} x ${H}.`);
  // o maior recorte A5 que cabe na arte, sem passar do que a impressora aproveita
  const largura = Math.round(Math.min(arte.width, arte.height * (W / H), (MAIOR_ALTA * W) / 640));
  if (largura < 0.97 * ((MAIOR_ALTA * W) / 640))
    avisos.push(
      `A arte tem ${arte.width} x ${arte.height}. Serve para a loja; para imprimir nítido, o ideal é ${deitada ? '2550 x 1800' : '1800 x 2550'}.`,
    );
  const loja = cobre(arte, W, H);
  const pronta: PecaPronta = { deitada, alta: largura > W * 1.2, imagens: { '': await grava(loja) }, avisos };
  if (pronta.alta)
    pronta.imagens['-alta'] = await grava(
      cobre(arte, largura, Math.round((largura * H) / W)),
      'image/jpeg',
      0.92,
    );
  if (entrada.relevo) await fazRelevo(entrada, arte, loja, [W, H], pronta);
  return pronta;
}
