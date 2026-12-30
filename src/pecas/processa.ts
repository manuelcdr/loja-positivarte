// De uma arte e de um desenho do relevo saem todos os arquivos que a loja usa. Roda no navegador:
// no painel, e pela skill, que abre este mesmo arquivo num navegador sem tela (ferramentas/pecas/).
import {
  borra,
  caixaDoRecorte,
  calcosDoRecorte,
  contornoDoRecorte,
  distancias,
  fatiasDoRecorte,
  gravacaoPertoDoCorte,
  limpaRecorte,
  luzNoTransparente,
  preencheFundo,
  recorta,
  reduz,
  type Mapa,
} from '../regras/recorte';
import { ajustaDobra, engrossa, FOLGA_DA_SOMBRA, partesFinas, separaCorpo } from '../regras/dobra';
import { oQueFalta } from '../regras/relevo';
import { MAIS_FINO, SEMPRE_CORTA } from '../regras/selecao';
import { calcosEmPorCento } from '../cena/dobra';
import type { Acabamento, Relevo } from '../tipos';

export interface Entrada {
  arte: Blob;
  /** PNG transparente, do mesmo tamanho da arte, só com o detalhe no lugar dele */
  relevo?: Blob;
  /** a arte sem o detalhe. Sem ele, o buraco é preenchido com as cores de volta */
  fundo?: Blob;
  /** só para os de acrílico: os traços gravados a laser, do mesmo tamanho da arte */
  gravacao?: Blob;
  nomeDoDetalhe?: string;
  /** de que ele vem, com o primeiro da loja na frente. Sem nada = MDF. As imagens servem para qualquer um */
  acabamentos?: Acabamento[];
  /** a mesma peça do relevo, aberta e de frente: é impressa assim e dobrada depois. Só no acetato */
  aberta?: Blob;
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
export const LOJA = [640, 908];
/** 148 mm a 300 pontos por polegada: acima disso a impressora não aproveita. */
const MAIOR_ALTA = 1748;
/** Qualidade do JPG de impressão. A loja também baixa esse arquivo, para ver de perto: acima disso só pesa mais. */
const NA_ALTA = 0.86;
/** Em mm, entre a gravação e o corte. */
const FOLGA_DA_GRAVACAO = 0.8;
/** Pontos do recorte para cada ponto da imagem da loja. */
export const K = 2;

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
  const porMm = (W * K) / larguraMm;
  const forma = limpaRecorte(camada.mapa, SEMPRE_CORTA * porMm ** 2);
  // a peça dobrada é cortada aberta, e lá as partes finas já engrossam
  if (!entrada.aberta && partesFinas(forma, MAIS_FINO * porMm).achou)
    pronta.avisos.push(`O relevo tem partes com menos de ${MAIS_FINO} mm: podem quebrar no corte.`);
  const riscos =
    entrada.gravacao && !entrada.aberta
      ? (await mapaDaCamada(entrada.gravacao, 'A gravação', arte, tamanho)).mapa
      : undefined;
  if (riscos && gravacaoPertoDoCorte(forma, riscos, FOLGA_DA_GRAVACAO * porMm))
    pronta.avisos.push(
      `A gravação chega a menos de ${FOLGA_DA_GRAVACAO.toLocaleString('pt-BR')} mm do corte.`,
    );
  const [x0, y0, x1, y1] = caixaDoRecorte(forma, 3 * K)!;
  const cortado = recorta(forma, x0, y0, x1 - x0, y1 - y0);

  // o recorte vai preto, com a forma na transparência, e no máximo com 860 de lado
  const marca = riscos ? recorta(riscos, x0, y0, x1 - x0, y1 - y0) : cortado;
  const escala = Math.min(1, 860 / Math.max(marca.largura, marca.altura));
  const [m, pincel] = novaFolha(Math.round(marca.largura * escala), Math.round(marca.altura * escala));
  pincel.imageSmoothingQuality = 'high';
  pincel.drawImage(pinta(marca), 0, 0, m.width, m.height);
  pronta.imagens['-m'] = await grava(m, 'image/webp', 0.8);

  // o detalhe inteiro sai da base, também no gravado: de lado, ele apareceria embaixo do relevo
  const { base, furo } = await baseSemDetalhe(entrada, loja, reduz(forma, K));
  pronta.imagens['-b'] = await grava(base);
  if (pronta.alta) {
    const alta = await abre(pronta.imagens['-alta'], 'A arte');
    if (!furo) {
      const fundo = cobre(await abre(entrada.fundo!, 'O fundo'), alta.width, alta.height);
      pronta.imagens['-alta-b'] = await grava(fundo, 'image/jpeg', NA_ALTA);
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
      pronta.imagens['-alta-b'] = await grava(folha, 'image/jpeg', NA_ALTA);
    }
  }

  // sombras
  const folga = 60;
  const X0 = Math.floor(x0 / K);
  const Y0 = Math.floor(y0 / K);
  const X1 = Math.ceil(x1 / K);
  const Y1 = Math.ceil(y1 / K);
  const area = recorta(reduz(forma, K), X0 - folga, Y0 - folga, X1 - X0 + 2 * folga, Y1 - Y0 + 2 * folga);
  const sombra = async (mapa: Mapa, sigma: number, forca: number, menor = 0.4) => {
    const grande = pinta(borra(mapa, sigma), [44, 24, 8], forca);
    const [folha, p] = novaFolha(Math.round(grande.width * menor), Math.round(grande.height * menor));
    p.drawImage(grande, 0, 0, folha.width, folha.height);
    return grava(folha, 'image/webp', menor < 1 ? 0.7 : 0.85);
  };
  // as sombras servem para qualquer material (docs/materiais.md): a cheia, para quem tampa a luz, e a do
  // transparente, que só existe com a gravação. O contato é o do MDF; no acrílico a loja usa ele mais fraco
  pronta.imagens['-a'] = await sombra(area, 17, 0.34);
  // traço fino e borda de acrílico pedem a imagem inteira
  const cheia = await sombra(area, 3, 0.5, 1);
  if (riscos) {
    const gravados = recorta(
      reduz(riscos, K),
      X0 - folga,
      Y0 - folga,
      X1 - X0 + 2 * folga,
      Y1 - Y0 + 2 * folga,
    );
    pronta.imagens['-s'] = await sombra(luzNoTransparente(area, W / larguraMm, gravados), 1.5, 1, 1);
    pronta.imagens['-e'] = cheia;
  } else pronta.imagens['-s'] = cheia;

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
  if (riscos) relevo.gravado = relevo.vidro = true;
  if (entrada.aberta) {
    relevo.material = 'fina';
    await fazDobra(entrada.aberta, forma, relevo, pronta);
  } else if (entrada.acabamentos?.length && String(entrada.acabamentos) != 'mdf') {
    const falta = entrada.acabamentos.find((a) => oQueFalta(relevo, a));
    if (falta) throw new Error('O acrílico transparente precisa da gravação: sem ela, quase some na placa.');
    relevo.acabamentos = entrada.acabamentos;
  }
  pronta.relevo = relevo;
}

/** Lado maior das imagens da peça aberta. Dá mais de 300 pontos por polegada até 7 cm. */
const LADO_DA_ABERTA = 860;

/** A peça que se dobra: as folhas dela aberta, o corte e a dobra que a deixa igual à da arte. */
async function fazDobra(arquivo: Blob, naArte: Mapa, relevo: Relevo, pronta: PecaPronta) {
  const imagem = await abre(arquivo, 'O relevo aberto');
  const reduzida = Math.min(1, 1600 / Math.max(imagem.width, imagem.height));
  const inteira = cobre(imagem, Math.round(imagem.width * reduzida), Math.round(imagem.height * reduzida));
  const caixa = caixaDoRecorte(limpaRecorte(opacidade(inteira)), 0, 0.5);
  if (!caixa || (caixa[2] - caixa[0]) * (caixa[3] - caixa[1]) > 0.995 * inteira.width * inteira.height)
    throw new Error('O relevo aberto precisa ter o fundo transparente. Salve em PNG, só com a peça.');
  // a folga é igual dos dois lados: a linha da dobra é o meio da imagem
  const folga = 14;
  const [largura, altura] = [caixa[2] - caixa[0] + 2 * folga, caixa[3] - caixa[1] + 2 * folga];
  const [cortada, pincel] = novaFolha(largura, altura);
  pincel.drawImage(inteira, folga - caixa[0], folga - caixa[1]);
  const mapa = opacidade(cortada);
  const { centro, escala, giro, angulo, erro } = ajustaDobra(mapa, naArte);
  if (erro > 0.3)
    pronta.avisos.push(
      'O relevo aberto, dobrado, ficou diferente do que está na arte. Confira se é a mesma peça.',
    );
  const porMm = naArte.largura / (pronta.deitada ? 210 : 148) / escala;
  const forma = engrossa(mapa, MAIS_FINO * porMm);
  if (forma.v.some((n, p) => n - mapa.v[p] > 0.9))
    pronta.avisos.push(`Engrossei para ${MAIS_FINO} mm as partes finas demais para cortar.`);

  // a cor da borda se espalha por baixo, para o que engrossou não ficar branco
  const [cheia, p] = novaFolha(largura, altura);
  for (let raio = Math.ceil(MAIS_FINO * porMm * 0.5); raio > 0; raio -= 2)
    for (let i = 0; i < 16; i++)
      p.drawImage(cortada, raio * Math.cos((i * Math.PI) / 8), raio * Math.sin((i * Math.PI) / 8));
  p.drawImage(cortada, 0, 0);
  const { asas, corpo } = separaCorpo(forma);
  const menor = Math.min(1, LADO_DA_ABERTA / Math.max(largura, altura));
  for (const [folha, parte] of [
    ['-m', asas],
    ['-c', corpo],
  ] as const) {
    const [recortada, r] = novaFolha(largura, altura);
    r.drawImage(cheia, 0, 0);
    r.globalCompositeOperation = 'destination-in';
    r.drawImage(pinta({ ...forma, v: forma.v.map((n, q) => (parte[q] ? n : 0)) }), 0, 0);
    const [pequena, q] = novaFolha(Math.round(largura * menor), Math.round(altura * menor));
    q.imageSmoothingQuality = 'high';
    q.drawImage(recortada, 0, 0, pequena.width, pequena.height);
    pronta.imagens[folha] = await grava(pequena, 'image/webp', 0.88);
  }
  const f = Math.round(FOLGA_DA_SOMBRA * largura);
  const area = recorta(forma, -f, -f, largura + 2 * f, altura + 2 * f);
  // a asa fica mais longe da placa que um relevo comum: a sombra é mais solta
  const grande = pinta(borra(area, 1.1 * porMm), [44, 24, 8], 0.42);
  const [sombra, s] = novaFolha(400, Math.round((400 * grande.height) / grande.width));
  s.imageSmoothingQuality = 'high';
  s.drawImage(grande, 0, 0, sombra.width, sombra.height);
  pronta.imagens['-s'] = await grava(sombra, 'image/webp', 0.7);

  const duas = (n: number) => +n.toFixed(2);
  relevo.dobra = {
    centro: [duas((centro[0] / naArte.largura) * 100), duas((centro[1] / naArte.altura) * 100)],
    largura: duas(largura / porMm),
    altura: duas(altura / porMm),
    giro: duas(giro),
    angulo: Math.round(angulo),
  };
  relevo.calcos = calcosEmPorCento(relevo.dobra, pronta.deitada);
  relevo.fatias = [];
  relevo.contorno = { quadro: `0 0 ${largura} ${altura}`, pecas: contornoDoRecorte(forma) };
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
      NA_ALTA,
    );
  if (entrada.relevo) await fazRelevo(entrada, arte, loja, [W, H], pronta);
  return pronta;
}
