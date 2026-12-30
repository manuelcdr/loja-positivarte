import { aoMudarAjustes, ajustesDeAgora } from './estado/ajustes';
import { aoMudarCatalogo, carregaImagensDoAparelho } from './estado/catalogo';
import { buscaMeusPedidos, temPedidos } from './estado/pedidos';
import { aVenda } from './regras/catalogo';
import { COM_SERVIDOR } from './dados/modo';
import { $, campoDaBusca, campoDaFrase, tela } from './apoio/dom';
import { leMemoria } from './apoio/memoria';
import { adiantaCenarios } from './cena/adianta';
import { ligaDedo } from './cena/dedo';
import { ligaVoltaDaAba } from './cena/giro';
import { posicionaKit } from './cena/kit';
import { ligaTelaCheia, telaCheia } from './cena/tela-cheia';
import { ajustaLetra } from './cena/verso';
import { ligaZoom } from './cena/zoom';
import { arteDe, existeArte } from './dados/artes';
import { existeKit, kitDe } from './dados/kits';
import { cena } from './estado/cena';
import { atual, loja, trocaSacola } from './estado/loja';
import { trocaVerbos } from './telas/abertura';
import { abrePeca, ligaEnderecos, segueEndereco, voltaParaGaleria } from './telas/abrir';
import { fechaBusca, ligaBusca, temas } from './telas/busca';
import { ligaEtapas } from './telas/etapas';
import { ligaFolha, mostraFolha } from './telas/folha';
import { ligaGaleria, mostraGaleria, sorteiaDeNovo } from './telas/galeria';
import { encaixaGrade } from './telas/grade';
import { ligaPe } from './telas/paginas';
import { ligaPersonalizacao } from './telas/personalizar';
import { ligaPincaDaGaleria } from './telas/pinca-galeria';
import { fechaSacola, ligaSacola } from './telas/sacola';
import { ajustaAoTeclado, alturaSemTeclado, ligaTeclado } from './telas/teclado';
import type { Filtro, PecaAberta } from './tipos';

function ligaJanela() {
  addEventListener('keydown', (e) => {
    if (e.key == 'Escape') {
      if (temas.classList.contains('buscando') && !loja.peca && $('sacola').hidden) return fechaBusca();
      if (!$('sacola').hidden) fechaSacola();
      else if (cena.cheia) telaCheia(false);
      else if (loja.peca) voltaParaGaleria();
    }
  });
  addEventListener('resize', () => {
    if (innerWidth != larguraAnterior) {
      larguraAnterior = innerWidth;
      encaixaGrade();
    }
    if (tela.classList.contains('digita')) {
      if (alturaSemTeclado - innerHeight > 100) tecladoEstavaAberto = true;
      else if (tecladoEstavaAberto) {
        tecladoEstavaAberto = false;
        campoDaFrase.blur();
      }
      ajustaAoTeclado();
    }
    ajustaLetra();
    if (loja.peca?.vista == 'kit') posicionaKit();
    if (loja.peca)
      $('paineis').scrollTo({ left: atual().etapa * $('paineis').clientWidth, behavior: 'instant' });
  });
  document.fonts?.ready.then(() => {
    ajustaLetra();
    encaixaGrade();
  });
}

let tecladoEstavaAberto = false;
let larguraAnterior = 0;

// a ordem é a mesma em que os toques devem ser ouvidos na cena
ligaVoltaDaAba();
ligaZoom();
ligaTelaCheia();
ligaEtapas();
ligaEnderecos();
ligaFolha();
ligaPe();
ligaDedo();
ligaPersonalizacao();
ligaTeclado();
ligaSacola();
ligaGaleria();
ligaBusca();
ligaPincaDaGaleria();
ligaJanela();
adiantaCenarios();
trocaVerbos();

/** Dentro do Claude a página troca de versão ao vivo: ela guarda onde a pessoa estava e continua dali. */
interface Retomada {
  filtro?: Partial<Filtro>;
  peca?: PecaAberta | null;
  editando?: number;
}
interface TrocaAoVivo {
  data?: Retomada;
  snapshot?: (guarda: () => Retomada) => void;
  ready?: (retoma: (d?: Retomada) => void) => void;
}
const aoVivo = (window as Window & { claude?: { hot?: TrocaAoVivo } }).claude?.hot;

function comeca(antes?: Retomada) {
  if (leMemoria('virou', 0)) tela.classList.add('virou');
  if (antes?.filtro) loja.filtro = { ...loja.filtro, ...antes.filtro, soReais: false };
  campoDaBusca.value = loja.filtro.busca;
  temas.classList.toggle('buscando', !!loja.filtro.busca);
  mostraGaleria();
  const peca = antes?.peca;
  if (peca && existeArte(peca.id) && (!peca.kit || existeKit(peca.kit)))
    abrePeca(peca.id, null, { escolha: peca, naSacola: antes.editando });
  else segueEndereco();
  mostraFolha();
  // para a sacola já mostrar o caminho do último pedido
  if (COM_SERVIDOR && temPedidos()) void buscaMeusPedidos().catch(() => {});
}

aoVivo?.snapshot?.(() => ({ filtro: loja.filtro, peca: loja.peca, editando: loja.editando }));
/** As imagens das peças deste aparelho chegam antes do primeiro desenho; sem peça nova, é na hora. */
const comecaComAsImagens = (antes?: Retomada) => void carregaImagensDoAparelho().then(() => comeca(antes));

// o painel mudou o catálogo: a loja atrás dele se redesenha e a sacola solta o que saiu de venda
aoMudarCatalogo(() => {
  const vendavel = (id: string) => existeArte(id) && aVenda(arteDe(id));
  const sacola = loja.sacola.filter((i) => (i.kit ? kitDe(i.kit).artes : [i.id]).every(vendavel));
  if (sacola.length != loja.sacola.length) trocaSacola(sacola);
  sorteiaDeNovo();
  mostraGaleria();
});

// preço novo, material em falta ou opção do relevo: a loja atrás do painel se redesenha, e o mural não mostra o que não se vende
const oferta = () => JSON.stringify([ajustesDeAgora().emFalta, ajustesDeAgora().relevos]);
let antes = oferta();
aoMudarAjustes(() => {
  if (antes != oferta()) sorteiaDeNovo();
  antes = oferta();
  mostraGaleria();
});

if (aoVivo?.ready) aoVivo.ready(comecaComAsImagens);
else comecaComAsImagens(aoVivo?.data);
