import { $, campoDaBusca, campoDaFrase, tela } from './apoio/dom';
import { leMemoria } from './apoio/memoria';
import { adiantaCenarios } from './cena/adianta';
import { ligaDedo } from './cena/dedo';
import { ligaVoltaDaAba } from './cena/giro';
import { posicionaKit } from './cena/kit';
import { ligaTelaCheia, telaCheia } from './cena/tela-cheia';
import { ajustaLetra } from './cena/verso';
import { ligaZoom } from './cena/zoom';
import { existeArte } from './dados/artes';
import { existeKit } from './dados/kits';
import { cena } from './estado/cena';
import { atual, loja } from './estado/loja';
import { trocaVerbos } from './telas/abertura';
import { abrePeca, ligaEnderecos, segueEndereco, voltaParaGaleria } from './telas/abrir';
import { cabecalho, fechaBusca, ligaBusca } from './telas/busca';
import { ligaDiferenciais } from './telas/diferenciais';
import { ligaEtapas } from './telas/etapas';
import { ligaFolha, mostraFolha } from './telas/folha';
import { ligaGaleria, mostraGaleria } from './telas/galeria';
import { encaixaGrade } from './telas/grade';
import { ligaPersonalizacao } from './telas/personalizar';
import { ligaPincaDaGaleria } from './telas/pinca-galeria';
import { fechaSacola, ligaSacola } from './telas/sacola';
import { ajustaAoTeclado, alturaSemTeclado, ligaTeclado } from './telas/teclado';
import type { Filtro, PecaAberta } from './tipos';

function ligaJanela() {
  addEventListener('keydown', (e) => {
    if (e.key == 'Escape') {
      if (cabecalho.classList.contains('buscando') && !loja.peca && $('sacola').hidden) return fechaBusca();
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
ligaDiferenciais();
ligaEnderecos();
ligaFolha();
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
  cabecalho.classList.toggle('buscando', !!loja.filtro.busca);
  mostraGaleria();
  const peca = antes?.peca;
  if (peca && existeArte(peca.id) && (!peca.kit || existeKit(peca.kit)))
    abrePeca(peca.id, null, { escolha: peca, naSacola: antes.editando });
  else segueEndereco();
  mostraFolha();
}

aoVivo?.snapshot?.(() => ({ filtro: loja.filtro, peca: loja.peca, editando: loja.editando }));
if (aoVivo?.ready) aoVivo.ready(comeca);
else comeca(aoVivo?.data);
