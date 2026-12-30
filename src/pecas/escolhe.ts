// A folha em que o relevo é escolhido e o PNG que sai dela. Usado pela tela (escolher-relevo.ts) e pela skill.
import {
  comPedaco,
  formaCheia,
  formaDoCorte,
  formaRente,
  palpitesQueServem,
  type FolhaDeTrabalho,
  type FormaPronta,
  type Marca,
  type Pedaco,
  type Resposta,
} from '../regras/selecao';
import { olhaArte } from './olho';
import { K, LOJA } from './processa';

export interface ArteAberta {
  tela: HTMLCanvasElement;
  folha: FolhaDeTrabalho;
  deitada: boolean;
}

const novaTela = (largura: number, altura: number) => {
  const tela = document.createElement('canvas');
  tela.width = largura;
  tela.height = altura;
  return tela;
};
const pincelDe = (tela: HTMLCanvasElement) => {
  const pincel = tela.getContext('2d', { willReadFrequently: true })!;
  pincel.imageSmoothingQuality = 'high';
  return pincel;
};

/** A arte inteira no tamanho em que o recorte é feito, para o corte sair igual ao que se vê aqui. */
export async function abreArte(arte: Blob): Promise<ArteAberta> {
  const imagem = await createImageBitmap(arte).catch(() => {
    throw new Error('Não deu para abrir a arte. Use JPG, PNG ou WebP.');
  });
  const deitada = imagem.width > imagem.height;
  const [W, H] = (deitada ? [LOJA[1], LOJA[0]] : LOJA).map((n) => n * K);
  const escala = Math.max(W / imagem.width, H / imagem.height);
  const tela = novaTela(Math.round(imagem.width * escala), Math.round(imagem.height * escala));
  pincelDe(tela).drawImage(imagem, 0, 0, tela.width, tela.height);
  imagem.close();
  return {
    tela,
    deitada,
    folha: { largura: tela.width, altura: tela.height, porMm: W / (deitada ? 210 : 148) },
  };
}

export type Contorno = 'rente' | 'cheia';

/** O palpite n nos dois contornos, e qual deles combina com o desenho. */
export function contornosDe({ tela, folha }: ArteAberta, resposta: Resposta, n: number, marca: Marca) {
  const cheia = formaCheia(resposta, n, folha, marca);
  const { largura, altura } = cheia.m;
  const { data } = pincelDe(tela).getImageData(cheia.x, cheia.y, largura, altura);
  const { pedaco: rente, certo } = formaRente(data, cheia, folha.porMm);
  return { cheia, rente, melhor: (certo ? 'rente' : 'cheia') as Contorno };
}

/** Uma seleção que já existe, para continuar dela. */
export async function selecaoDoPng(png: Blob, { folha }: ArteAberta) {
  const tela = novaTela(folha.largura, folha.altura);
  const pincel = pincelDe(tela);
  pincel.drawImage(await createImageBitmap(png), 0, 0, tela.width, tela.height);
  const { data } = pincel.getImageData(0, 0, tela.width, tela.height);
  const selecao = new Uint8Array(folha.largura * folha.altura);
  for (let p = 0; p < selecao.length; p++) selecao[p] = data[p * 4 + 3] > 127 ? 1 : 0;
  return selecao;
}

/** O relevo em PNG transparente, como a pessoa mandaria: do tamanho da arte, só com o detalhe no lugar dele. */
export async function pngDoRelevo(arte: Blob, { folha }: ArteAberta, { x, y, m }: Pedaco) {
  const imagem = await createImageBitmap(arte);
  // a arte pequena cresce até a folha, para a curva do corte não perder pontos
  const largura = Math.max(folha.largura, Math.min(imagem.width, folha.largura * 1.5));
  const escala = largura / folha.largura;
  const saida = novaTela(Math.round(largura), Math.round(folha.altura * escala));
  const forma = novaTela(m.largura, m.altura);
  const pontos = pincelDe(forma).createImageData(m.largura, m.altura);
  m.v.forEach((n, p) => (pontos.data[p * 4 + 3] = Math.round(n * 255)));
  pincelDe(forma).putImageData(pontos, 0, 0);
  const pincel = pincelDe(saida);
  pincel.drawImage(forma, x * escala, y * escala, m.largura * escala, m.altura * escala);
  pincel.globalCompositeOperation = 'source-in';
  pincel.drawImage(imagem, 0, 0, saida.width, saida.height);
  imagem.close();
  return new Promise<Blob>((certo, errado) =>
    saida.toBlob((b) => (b ? certo(b) : errado(new Error('A imagem não coube na memória'))), 'image/png'),
  );
}

/** Tudo de uma vez, sem tela: é assim que a skill escolhe. As marcas vêm em % da arte. */
export async function escolheNaArte(arte: Blob, marcas: Marca[], borda = 0) {
  const aberta = await abreArte(arte);
  const { folha } = aberta;
  const responde = await olhaArte(aberta.tela, folha);
  let selecao = new Uint8Array(folha.largura * folha.altura);
  const emPontos = (n: number, i: number) => (n / 100) * (i % 2 ? folha.altura : folha.largura);
  for (const emPorCento of marcas) {
    const marca = (
      'ponto' in emPorCento
        ? { ponto: emPorCento.ponto.map(emPontos) }
        : { area: emPorCento.area.map(emPontos) }
    ) as Marca;
    const resposta = await responde(marca);
    const { melhor } = palpitesQueServem(resposta, folha, marca);
    if (melhor === undefined) throw new Error('Não achei um elemento em ' + JSON.stringify(emPorCento));
    const contornos = contornosDe(aberta, resposta, melhor, marca);
    selecao = comPedaco(selecao, folha, contornos[contornos.melhor]);
  }
  const forma: FormaPronta | null = formaDoCorte(selecao, folha, { borda });
  if (!forma) throw new Error('A seleção ficou vazia.');
  return pngDoRelevo(arte, aberta, forma);
}
