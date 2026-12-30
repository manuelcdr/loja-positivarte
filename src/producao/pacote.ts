import { carregaRelevo } from '../cena/relevo';
import { pintaRelevoPlano } from '../cena/relevo-plano';
import { arquivoDaArte, arteDe, imagemDa } from '../dados/artes';
import { A4, PLACA, SANGRIA, SUPORTE_DE_PAREDE } from '../dados/moldes';
import { RELEVOS } from '../dados/relevos';
import { arquivosDoItem, placasDoItem, type IdDoArquivo } from '../regras/producao';
import { impresso } from '../regras/relevo';
import { escolhasDoItem } from '../regras/sacola';
import { quemRecebe } from '../regras/pedidos';
import { criaDxf } from './dxf';
import { carregaLetra, gravaPintura, pintaEstrela, pintaFrase, pintaNome } from './gravura';
import {
  contornoDaFrente,
  FOLGA_DOS_SUPORTES,
  guiasNaA4,
  LUGAR_DO_SUPORTE_DE_PAREDE,
  LUGAR_NA_A4,
  moldeComEncaixes,
  moldesDosSuportes,
} from './moldes';
import {
  corteDoRelevo,
  LUGAR_COM_RELEVO,
  lugarDoRelevo,
  SOBRA_DO_RELEVO,
  type LugarDoRelevo,
} from './relevo-mdf';
import { quebraLinhas } from './linhas';
import { criaPdf } from './pdf';
import { fechado, move, pontosDoCaminho, type ImagemNaPrancha, type Prancha } from './tracos';
import { criaZip } from './zip';
import type { Acabamento, Escolha, ItemDaSacola, Pedido } from '../tipos';

export interface ArquivoPronto {
  id: IdDoArquivo | 'ficha';
  /** sem acento nem espaço: vai para o computador da laser */
  nome: string;
  dados: string | Uint8Array<ArrayBuffer>;
  prancha: Prancha;
}

const NOMES: Record<IdDoArquivo, string> = {
  impressao: '1-impressao-a4.pdf',
  relevoImpresso: '1b-impressao-relevo.pdf',
  frente: '2-corte-frente.dxf',
  relevoCorte: '2b-corte-relevo.dxf',
  relevo: '3-relevo-acrilico.dxf',
  miolo: '4-corte-miolo.dxf',
  verso: '5-verso.dxf',
  suportes: '6-suportes.dxf',
};

async function carregaImagem(endereco: string) {
  const imagem = new Image();
  imagem.src = endereco;
  await imagem.decode();
  return imagem;
}

async function emJpeg(folha: HTMLCanvasElement, lugar: ImagemNaPrancha['lugar']): Promise<ImagemNaPrancha> {
  const blob = await new Promise<Blob | null>((r) => folha.toBlob(r, 'image/jpeg', 0.95));
  if (!blob) throw new Error('A imagem não coube na memória');
  return { jpeg: new Uint8Array(await blob.arrayBuffer()), pixels: [folha.width, folha.height], lugar };
}

/** A arte com a borda espelhada em volta: a sangria. */
async function imagemComSangria(arte: HTMLImageElement, { x, y } = LUGAR_NA_A4) {
  const { naturalWidth: w, naturalHeight: h } = arte;
  const sobra = Math.round((SANGRIA * w) / PLACA.largura);
  const folha = document.createElement('canvas');
  folha.width = w + 2 * sobra;
  folha.height = h + 2 * sobra;
  const pincel = folha.getContext('2d')!;
  for (const i of [-1, 0, 1])
    for (const j of [-1, 0, 1]) {
      pincel.setTransform(
        i ? -1 : 1,
        0,
        0,
        j ? -1 : 1,
        sobra + (i ? (i + 1) * w : 0),
        sobra + (j ? (j + 1) * h : 0),
      );
      pincel.drawImage(arte, 0, 0);
    }
  return emJpeg(folha, [x - SANGRIA, y - SANGRIA, PLACA.largura + 2 * SANGRIA, PLACA.altura + 2 * SANGRIA]);
}

/** O detalhe recortado da arte, com um pouco de sobra em volta do corte, já no lugar dele na folha. */
async function imagemDoRelevo(
  id: string,
  arte: HTMLImageElement,
  onde: LugarDoRelevo,
): Promise<ImagemNaPrancha> {
  const relevo = RELEVOS[id];
  // a peça aberta tem mais pontos por milímetro que a arte: a folha acompanha, para não perder nitidez
  const aberta = relevo.dobra && (await carregaImagem(arquivoDaArte(id, '-m')));
  const porMm = aberta ? aberta.naturalWidth / onde.largura : arte.naturalWidth / PLACA.largura;
  const s = SOBRA_DO_RELEVO;
  const folha = document.createElement('canvas');
  folha.width = Math.round((onde.largura + 2 * s) * porMm);
  folha.height = Math.round((onde.altura + 2 * s) * porMm);
  const pincel = folha.getContext('2d')!;
  const [qx, qy, unidades] = relevo.contorno!.quadro.split(' ').map(Number);
  const escala = (onde.largura / unidades) * porMm;
  pincel.setTransform(escala, 0, 0, escala, s * porMm - qx * escala, s * porMm - qy * escala);
  const corte = new Path2D(relevo.contorno!.pecas.join(''));
  pincel.lineWidth = (2 * s * porMm) / escala;
  pincel.lineJoin = 'round';
  pincel.fill(corte, 'evenodd');
  pincel.stroke(corte);
  pincel.resetTransform();
  pincel.globalCompositeOperation = 'source-in';
  pincel.drawImage(
    arte,
    (s - (relevo.lugar[0] / 100) * PLACA.largura) * porMm,
    (s - (relevo.lugar[1] / 100) * PLACA.altura) * porMm,
    PLACA.largura * porMm,
    PLACA.altura * porMm,
  );
  pincel.globalCompositeOperation = 'destination-over';
  pincel.fillStyle = '#fff';
  pincel.fillRect(0, 0, folha.width, folha.height);
  if (relevo.dobra) await pintaAberta(id, folha, s * porMm);
  if (!onde.girado) return emJpeg(folha, [onde.x - s, onde.y - s, onde.largura + 2 * s, onde.altura + 2 * s]);
  const virada = document.createElement('canvas');
  virada.width = folha.height;
  virada.height = folha.width;
  const giro = virada.getContext('2d')!;
  giro.setTransform(0, -1, 1, 0, 0, folha.width);
  giro.drawImage(folha, 0, 0);
  return emJpeg(virada, [onde.x - s, onde.y - s, onde.altura + 2 * s, onde.largura + 2 * s]);
}

/** A peça que vai ser dobrada, aberta. A cor da borda se espalha pela sobra, para o corte não deixar fio branco. */
async function pintaAberta(id: string, folha: HTMLCanvasElement, sobra: number) {
  const pincel = folha.getContext('2d')!;
  pincel.clearRect(0, 0, folha.width, folha.height);
  const imagens = await Promise.all(['-m', '-c'].map((parte) => carregaImagem(arquivoDaArte(id, parte))));
  const [largura, altura] = [folha.width - 2 * sobra, folha.height - 2 * sobra];
  const pinta = (dx: number, dy: number) =>
    imagens.forEach((imagem) => pincel.drawImage(imagem, sobra + dx, sobra + dy, largura, altura));
  for (let raio = sobra; raio > 1; raio -= sobra / 6)
    for (let i = 0; i < 24; i++)
      pinta(raio * Math.cos((i * Math.PI) / 12), raio * Math.sin((i * Math.PI) / 12));
  pinta(0, 0);
  pincel.globalCompositeOperation = 'destination-over';
  pincel.fillStyle = '#fff';
  pincel.fillRect(0, 0, folha.width, folha.height);
  pincel.globalCompositeOperation = 'source-over';
}

/** O acrílico numa folha só dele, visto de frente. */
async function pranchaDoRelevo(id: string): Promise<Prancha> {
  const relevo = RELEVOS[id];
  const { quadro, pecas } = relevo.contorno!;
  const largura = (relevo.lugar[2] / 100) * PLACA.largura;
  const altura = (relevo.lugar[3] / 100) * PLACA.altura;
  const [x, y, unidades] = quadro.split(' ').map(Number);
  const escala = largura / unidades;
  const margem = 5;
  const tracos = pontosDoCaminho(pecas.join(''), escala).map((c) =>
    fechado('corte', move(c, margem - x * escala, margem - y * escala)),
  );
  if (relevo.gravado) {
    const gravacao = await carregaImagem(arquivoDaArte(id, '-m'));
    const riscos = gravaPintura(largura, altura, (p) => p.drawImage(gravacao, 0, 0, largura, altura), 24);
    tracos.unshift(...riscos.map((r) => ({ ...r, pontos: move(r.pontos, margem, margem) })));
  }
  return { largura: largura + 2 * margem, altura: altura + 2 * margem, tracos };
}

/** Gravação primeiro e corte depois: na laser, a peça solta poderia sair do lugar. */
async function pranchaDoVerso(frase: string, fonte: string): Promise<Prancha> {
  const { largura, altura } = PLACA;
  await carregaLetra('Figtree', '@positivarte.br');
  if (frase) await carregaLetra(fonte, frase);
  const gravacao = gravaPintura(largura, altura, (pincel) => {
    pincel.font = '600 4px Figtree';
    pincel.fillText('@positivarte.br', 17, 203);
    if (!frase) {
      pintaEstrela(pincel, 64.5, 106, 19);
      pintaNome(pincel, 54.5, 127, 39);
      return;
    }
    pintaEstrela(pincel, 43, 86.5, 12);
    pintaNome(pincel, 58, 87.5, 47);
    // a mesma caixa da frase na tela, sem descer até o rasgo do suporte
    pintaFrase(pincel, frase, fonte, { x: 13.3, y: 103, largura: 121.4, altura: 84 }, 25);
  });
  return { largura, altura, tracos: [...gravacao, ...moldeComEncaixes()] };
}

async function pranchaDosSuportes(): Promise<Prancha> {
  const { x, y } = LUGAR_DO_SUPORTE_DE_PAREDE;
  const largura = x + SUPORTE_DE_PAREDE.largura + FOLGA_DOS_SUPORTES;
  const altura = SUPORTE_DE_PAREDE.altura + 2 * FOLGA_DOS_SUPORTES;
  await carregaLetra('Figtree', 'suporte');
  const gravacao = gravaPintura(largura, altura, (pincel) => {
    const seta = (cx: number, cy: number, lado: number) => {
      pincel.lineWidth = 0.6;
      pincel.beginPath();
      pincel.moveTo(cx - lado, cy + lado);
      pincel.lineTo(cx, cy);
      pincel.lineTo(cx + lado, cy + lado);
      pincel.stroke();
    };
    pincel.font = '600 5px Figtree';
    pincel.textAlign = 'center';
    const meio = x + SUPORTE_DE_PAREDE.largura / 2;
    seta(meio, y + 4, 2.6);
    pincel.fillText('suporte', meio, y + 14);
    pincel.fillText('parede', meio, y + 19.5);
    pincel.translate(FOLGA_DOS_SUPORTES + 3, FOLGA_DOS_SUPORTES + 26.5);
    pincel.rotate((-6.9 * Math.PI) / 180);
    pincel.textAlign = 'left';
    pincel.font = '600 3.8px Figtree';
    pincel.fillText('suporte mesa', 0, 0);
    seta(12, -10, 2.4);
  });
  return { largura, altura, tracos: [...gravacao, ...moldesDosSuportes()] };
}

/** Uma folha para acompanhar a peça na bancada: a foto, as escolhas e a lista do que fazer. */
async function pranchaDaFicha(pedido: Pedido, item: ItemDaSacola, id: string): Promise<Prancha> {
  const placa = placasDoItem(item).find((x) => x.id == id)!;
  const folhas = item.efeito3d && (await carregaRelevo(id, placa.acabamento));
  const arte = await carregaImagem(imagemDa(arteDe(id)));
  let foto = document.createElement('canvas');
  if (folhas) foto = pintaRelevoPlano(id, folhas, arte.naturalWidth, placa.acabamento);
  else {
    foto.width = arte.naturalWidth;
    foto.height = arte.naturalHeight;
    foto.getContext('2d')!.drawImage(arte, 0, 0);
  }
  const textos: NonNullable<Prancha['textos']> = [];
  let y = 28;
  const escreve = (texto: string, tamanho = 4.2, forte = false, x = 102) => {
    const mede = (t: string) => t.length * tamanho * 0.52;
    for (const linha of quebraLinhas(texto, 195 - x, mede)) {
      textos.push({ x, y, tamanho, texto: linha, forte });
      y += tamanho * 1.45;
    }
  };
  textos.push({ x: 15, y: 18, tamanho: 7, texto: 'Pedido ' + pedido.numero, forte: true });
  escreve(arteDe(id).frase, 5.4, true);
  escreve(escolhasDoItem(item));
  escreve(`Fazer ${item.quantidade}`, 5, true);
  y += 3;
  if (placa.frase) {
    escreve('Gravar no verso, letra ' + letraDe(item), 3.8);
    escreve(`“${placa.frase}”`, 4.8, true);
    y += 3;
  }
  escreve('Para ' + quemRecebe(pedido.entrega), 3.8);
  escreve('Envio ' + pedido.envio.nome.toLowerCase(), 3.8);
  y = 162;
  escreve('Conferir', 5.4, true, 15);
  const tracos: Prancha['tracos'] = [];
  const passos = [
    ...arquivosDoItem(item)
      .find((x) => x.id == id)!
      .arquivos.map((a) => `${a.nome}: ${a.detalhe}`),
    ...(item.efeito3d && RELEVOS[id]?.dobra
      ? [`Dobrar as asas para a frente, uns ${Math.round(RELEVOS[id].dobra.angulo)} graus, com o corpo reto`]
      : []),
    'Colar as chapas',
    ...(item.caixa ? ['Caixa de presente'] : []),
  ];
  for (const passo of passos) {
    y += 3;
    tracos.push(
      fechado('corte', [
        [15, y - 4],
        [20, y - 4],
        [20, y + 1],
        [15, y + 1],
      ]),
    );
    escreve(passo, 4, false, 24);
  }
  textos.push({ x: 15, y: 285, tamanho: 3.4, texto: AVISO });
  const imagem = await emJpeg(foto, [15, 26, 78, (78 * foto.height) / foto.width]);
  return { ...A4, largura: A4.largura, tracos, textos, imagens: [imagem] };
}

const AVISO = 'TESTE. Moldes provisórios: confira as medidas antes de cortar material bom.';
const letraDe = (item: Escolha) => (item.letra == 'mao' ? 'Caveat' : 'Bellota');

const montagens = new Map<string, Promise<ArquivoPronto[]>>();

/** Todos os arquivos de uma placa do pedido, com a ficha primeiro. Guarda o que já montou. */
export function montaArquivos(pedido: Pedido, item: ItemDaSacola, id: string) {
  const chave = pedido.numero + id + JSON.stringify(item);
  const pronta = montagens.get(chave);
  if (pronta) return pronta;
  const montagem = monta(pedido, item, id);
  montagens.set(chave, montagem);
  // se falhou (sem internet, por exemplo), a próxima tentativa começa do zero
  montagem.catch(() => montagens.delete(chave));
  return montagem;
}

/** As pranchas de uma placa. `titulo` vai no rodapé das folhas, para não se perderem na bancada. */
function pranchasDa(item: Escolha, id: string, titulo: string): Record<IdDoArquivo, () => Promise<Prancha>> {
  const { frase, acabamento } = placasDoItem(item).find((x) => x.id == id)!;
  const arte = arteDe(id);
  const comRelevo = item.efeito3d && id in RELEVOS;
  // o relevo impresso (MDF, acetato, acrílico adesivado) sai aqui; o acrílico gravado tem um arquivo só dele
  const onde =
    acabamento && impresso(acabamento) && RELEVOS[id].contorno
      ? lugarDoRelevo(RELEVOS[id], acabamento)
      : undefined;
  const lugar = onde?.junto ? LUGAR_COM_RELEVO : LUGAR_NA_A4;
  const corteDoDetalhe = () => corteDoRelevo(RELEVOS[id], onde!).map((volta) => fechado('corte', volta));
  // a imagem grande, quando a peça tem, é a que vai para o papel
  const daArte = (folha: string) => carregaImagem(arquivoDaArte(id, arte.alta ? '-alta' + folha : folha));
  const rodape = (texto: string) => [
    { x: lugar.x, y: 3.5, tamanho: 2.6, texto },
    { x: lugar.x, y: 294, tamanho: 3, texto: AVISO + ' Imprima em 100%.' },
  ];
  return {
    impressao: async () => ({
      ...A4,
      tracos: guiasNaA4(lugar),
      imagens: [
        await imagemComSangria(await daArte(comRelevo ? '-b' : ''), lugar),
        ...(onde?.junto ? [await imagemDoRelevo(id, await daArte(''), onde)] : []),
      ],
      textos: rodape(`${titulo}, ${arte.frase}`),
    }),
    relevoImpresso: async () => ({
      ...A4,
      tracos: guiasNaA4(),
      imagens: [await imagemDoRelevo(id, await daArte(''), onde!)],
      textos: rodape(`${titulo}, relevo de ${arte.frase}`),
    }),
    frente: async () => ({
      ...A4,
      tracos: [
        ...guiasNaA4(lugar),
        ...(onde?.junto ? corteDoDetalhe() : []),
        fechado('corte', move(contornoDaFrente, lugar.x, lugar.y)),
      ],
    }),
    relevoCorte: async () => ({ ...A4, tracos: [...guiasNaA4(), ...corteDoDetalhe()] }),
    relevo: () => pranchaDoRelevo(id),
    miolo: async () => ({ largura: PLACA.largura, altura: PLACA.altura, tracos: moldeComEncaixes() }),
    verso: () => pranchaDoVerso(frase, letraDe(item)),
    suportes: pranchaDosSuportes,
  };
}

async function monta(pedido: Pedido, item: ItemDaSacola, id: string): Promise<ArquivoPronto[]> {
  const ficha = await pranchaDaFicha(pedido, item, id);
  return [
    { id: 'ficha', nome: '0-ficha.pdf', dados: criaPdf(ficha), prancha: ficha },
    ...(await arquivosDa(item, id, 'Pedido ' + pedido.numero)),
  ];
}

async function arquivosDa(item: Escolha, id: string, titulo: string) {
  const pranchas = pranchasDa(item, id, titulo);
  const prontos: ArquivoPronto[] = [];
  for (const arquivo of arquivosDoItem(item).find((a) => a.id == id)!.arquivos) {
    const prancha = await pranchas[arquivo.id]();
    const nome = NOMES[arquivo.id];
    prontos.push({
      id: arquivo.id,
      nome,
      dados: nome.endsWith('.pdf') ? criaPdf(prancha) : criaDxf(prancha),
      prancha,
    });
  }
  return prontos;
}

/** Sem pedido nenhum: a frente e o relevo de um teste, para cortar uma vez na laser antes de decidir. */
export const arquivosDoTeste = (id: string, acabamento: Acabamento) =>
  arquivosDa(
    {
      id,
      versao: 'cola',
      comFrase: false,
      frase: '',
      letra: 'mao',
      caixa: false,
      efeito3d: true,
      acabamento,
    },
    id,
    'Teste de relevo',
  );

export const pacoteDe = (arquivos: ArquivoPronto[], pasta: string) =>
  criaZip(arquivos.map(({ nome, dados }) => ({ nome: `${pasta}/${nome}`, dados })));
