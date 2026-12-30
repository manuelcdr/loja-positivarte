import { $, menosMovimento, palco, tela } from '../apoio/dom';
import { internetFraca } from './fotos';
import { pose } from './movimento';
import { pintaPerolado, pintaRelevo } from './relevo';
import { arquivoDaArte, arteDe, imagemDa } from '../dados/artes';
import { RELEVOS } from '../dados/relevos';
import { relevoNaCena } from '../estado/ajustes';
import { impresso, jeitosDe } from '../regras/relevo';
import { cena } from '../estado/cena';
import { atual, loja } from '../estado/loja';
import { larguraNitida } from '../regras/nitidez';

// O navegador desenha a `.frente`, com tudo o que tem dentro, no tamanho de antes do zoom e depois só estica: de
// perto, embaça. Por isso a folha `.nitida` fica fora dela, por cima, já com os cantos e o brilho do papel. Ela nasce
// com a placa e recebe a arte com mais pontos quando tudo para.

/** Lembra o que está pintado, para não repetir. */
interface FolhaNitida extends HTMLCanvasElement {
  conta?: string;
  /** o detalhe também foi repintado, com mais pontos */
  comRelevo?: boolean;
}

/** O zoom leva 0,55 s para assentar. */
const ESPERA = menosMovimento ? 60 : 620;

let relogio = 0;
let relogioDaArte = 0;
/** Só as da peça aberta: são grandes. */
let grandes: Record<string, Promise<HTMLImageElement | null>> = {};
let daPeca = '';

/** A arte de impressão, que tem mais pontos que a da loja. null = não tem, ou não deu para baixar. */
function buscaGrande(id: string, folha: '-alta' | '-alta-b') {
  if (daPeca != id) grandes = {};
  daPeca = id;
  // pelo endereço, e não pelo nome: no painel, a mesma peça pode voltar com outra imagem
  return (grandes[arquivoDaArte(id, folha)] ??= (() => {
    if (!arteDe(id).alta || internetFraca()) return Promise.resolve(null);
    const imagem = new Image();
    imagem.src = arquivoDaArte(id, folha);
    return imagem.decode().then(
      () => imagem,
      () => null,
    );
  })());
}

/** A imagem do fundo e, se o detalhe também mostra a arte, a inteira. */
const buscaGrandes = (id: string, levantado: boolean) =>
  Promise.all([
    buscaGrande(id, levantado ? '-alta-b' : '-alta'),
    levantado && !RELEVOS[id].dobra && mostraArte(id) ? buscaGrande(id, '-alta') : null,
  ]);

/** Baixa a arte grande assim que a placa pousa, para já estar pronta quando a pessoa aproximar. */
export function adiantaArteGrande() {
  clearTimeout(relogioDaArte);
  relogioDaArte = window.setTimeout(() => {
    if (!loja.peca || atual().vista == 'kit') return;
    if (mexendo()) return adiantaArteGrande();
    void buscaGrandes(atual().id, !!RELEVOS[atual().id] && atual().efeito3d);
  }, ESPERA);
}

const mexendo = () =>
  cena.voando ||
  !!cena.pinca ||
  !!cena.quadro ||
  palco.classList.contains('arrasta') ||
  tela.matches('.chega,.forma,.mao');

/** Chame quando o zoom ou o movimento mudar: espera tudo parar e deixa a placa com os pontos que a tela pede. */
export function cuidaDaNitidez() {
  clearTimeout(relogio);
  relogio = window.setTimeout(() => (mexendo() ? cuidaDaNitidez() : void acerta()), ESPERA);
}

async function acerta() {
  const folha = $('placa').querySelector<FolhaNitida>('.nitida');
  if (!folha || !loja.peca || ['kit', 'verso'].includes(atual().vista)) return;
  const { id } = atual();
  const relevo = RELEVOS[id];
  const levantado = pose.relevo > 0.5 && cena.relevoPronto == id && !!cena.folhasDoRelevo;
  const pontos = devicePixelRatio || 1;
  const camada = $('placa').offsetWidth * pontos;
  const naTela = camada * cena.zoom * (cena.cheia?.escala ?? 1);
  const daLoja = levantado ? cena.folhasDoRelevo![0] : await imagemDaLoja(id);
  const jaTem = Math.min(camada, daLoja.naturalWidth);
  // antes de baixar a grande, só para saber se de perto falta ponto
  if (!larguraNitida(naTela, jaTem, Infinity)) return volta(folha, id);
  const [grande, inteira] = await buscaGrandes(id, levantado);
  // enquanto baixava, a pessoa pode ter mexido ou trocado de peça
  if (!folha.isConnected) return;
  if (mexendo() || levantado != pose.relevo > 0.5) return cuidaDaNitidez();
  const fonte = grande ?? daLoja;
  const largura = larguraNitida(naTela, jaTem, fonte.naturalWidth);
  if (!largura) return volta(folha, id);
  const conta = [levantado, largura, fonte.src].join();
  if (folha.conta == conta) return;
  folha.width = largura;
  folha.height = Math.round((largura * fonte.naturalHeight) / fonte.naturalWidth);
  const pincel = folha.getContext('2d')!;
  pincel.imageSmoothingQuality = 'high';
  // os cantos vão pintados: um recorte do CSS traria de volta o desenho no tamanho sem zoom
  const canto = 0.07 * Math.min(folha.width, folha.height);
  pincel.beginPath();
  pincel.roundRect(0, 0, folha.width, folha.height, canto);
  pincel.clip();
  pincel.drawImage(fonte, 0, 0, folha.width, folha.height);
  pintaPerolado(pincel, $('placa').offsetWidth);
  folha.classList.toggle('da-base', levantado);
  folha.classList.toggle('da-arte', !levantado);
  folha.conta = conta;
  if (levantado && (relevo.dobra || inteira)) {
    pintaRelevo(id, cena.folhasDoRelevo!, $('placa'), { arte: inteira, largura });
    folha.comRelevo = true;
  }
}

const imagemDaLoja = async (id: string) => {
  const imagem = new Image();
  imagem.src = imagemDa(arteDe(id));
  await imagem.decode().catch(() => {});
  return imagem;
};

/** O acrílico só espelhado ou gravado não mostra a arte: não há o que repintar nele. */
const mostraArte = (id: string) => jeitosDe(relevoNaCena(id, !!atual().kit)!).some(impresso);

/** De longe, mais pontos que a tela só serrilham: volta a pintura comum. */
function volta(folha: FolhaNitida, id: string) {
  if (!folha.conta) return;
  folha.conta = '';
  folha.classList.remove('da-base', 'da-arte');
  if (folha.comRelevo && cena.folhasDoRelevo && cena.relevoPronto == id) pintaRelevo(id, cena.folhasDoRelevo);
  folha.comRelevo = false;
}
