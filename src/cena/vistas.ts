import { $, menosMovimento, palco, tela, vibra } from '../apoio/dom';
import { guardaMemoria } from '../apoio/memoria';
import { CENTRO } from './camera';
import { mudaCenario } from './cenario';
import { posicionaKit } from './kit';
import { vaiParaPose } from './movimento';
import { pintaParedeLisa } from './parede-lisa';
import { telaDaSombra } from './sombra';
import { mudaZoom } from './zoom';
import { arteDe } from '../dados/artes';
import { cena, cenarioAtual } from '../estado/cena';
import { atual, loja } from '../estado/loja';
import type { Cenario, Vista } from '../tipos';

const ICONES: Record<string, string> = {
  kit: 'M4 4h6.500v7H4ZM13.500 4H20v7h-6.500ZM4 14h6.500v6H4ZM13.500 14H20v6h-6.500Z',
  mesa: 'M2.500 17.500h19M5 17.500V21M19 17.500V21M8 4h8v10.500H8Z',
  parede: 'M12 2.500 7.500 7M12 2.500 16.500 7M6 7h12v14H6Z',
  verso: 'M12 3v18M9 6H4v12h5M15 6h5v12h-5',
  caixa:
    'M4 11h16v9.500H4ZM3 7h18v4H3ZM12 7v13.500M12 7C9 7 7 5.500 8 3.800 9.500 2 12 4.500 12 7c0-2.500 2.500-5 4-3.200 1 1.700-1 3.200-4 3.200',
};

// na mesa, o verso aparece de lado, com o suporte encaixado; ao escrever a frase (etapa 2) ele fica de frente, sem o suporte
const temSuporte = () =>
  atual().versao == 'par' && cenarioAtual() == 'mesa' && !(atual().vista == 'verso' && atual().etapa == 1);

export const anguloDaVista = () =>
  atual().vista == 'mesa'
    ? [17, 7, -8.8]
    : atual().vista == 'parede'
      ? [6.6, 0, -2]
      : atual().vista == 'verso' && temSuporte()
        ? [30, 7, -8.8]
        : [0, 0, 0];

// a placa volta para o suporte: como o topo dele é redondo, ela balança de leve e apruma
function balancaNoSuporte() {
  if (menosMovimento || loja.peca?.vista != 'parede' || atual().versao != 'par') return;
  const deitada = arteDe(atual().id).deitada;
  const [x, y] = CENTRO[deitada ? 'parede-h' : 'parede-p'];
  const alturaDoSuporte = deitada ? 0.54 : 0.85;
  const forca = deitada ? 0.7 : 1;
  for (const [el, eixo] of [
    [$('placa').parentElement!, `50% ${deitada ? 13 : 9.5}%`],
    [telaDaSombra('parede'), `${x * 100}% ${(y - alturaDoSuporte / 5.4) * 100}%`],
  ] as const) {
    el.style.transformOrigin = eixo;
    el.animate(
      [0, 1.7 * forca, -1, 0.45, 0].map((a) => ({ rotate: a + 'deg', easing: 'ease-in-out' })),
      { duration: 760 },
    ).onfinish = () => (el.style.transformOrigin = '');
  }
  vibra(6);
}

// perto = aproxima para ler o verso (botão Verso e campo da frase); virando com o dedo a distância fica como está
let zoomAntesDoVerso = 0;

export const aproximaVerso = () => mostraVista('verso', false, true);

/** O verso aparece onde a placa já estava. A versão só colar não fica na mesa. */
function cenarioDoVerso(): Cenario {
  const cenario = cenarioAtual();
  if (cenario == 'parede' || (cenario == 'mesa' && atual().versao == 'par')) return cenario;
  return atual().versao == 'par' ? 'mesa' : 'parede';
}

export function mostraVista(vista: Vista, manterAngulo = false, perto = false) {
  const anterior = atual().vista;
  const temZoomLivre = (x: Vista) => x == 'mesa' || x == 'parede';
  let novoZoom = temZoomLivre(vista) ? cena.zoom : 1;
  if (vista == 'verso') {
    if (perto) {
      if (anterior != 'verso')
        zoomAntesDoVerso = Math.abs(cena.zoom - 1) > 0.02 && temZoomLivre(anterior) ? cena.zoom : 0;
      else if (Math.abs(cena.zoom - 1) > 0.02) zoomAntesDoVerso = cena.zoom;
    } else {
      zoomAntesDoVerso = 0;
      novoZoom = anterior == 'verso' || temZoomLivre(anterior) ? cena.zoom : 1;
    }
  } else {
    if (temZoomLivre(vista) && anterior == 'verso' && zoomAntesDoVerso && Math.abs(cena.zoom - 1) < 0.02)
      novoZoom = zoomAntesDoVerso;
    zoomAntesDoVerso = 0;
  }
  if (vista == 'parede' && atual().vista == 'verso' && cenarioAtual() == 'parede') {
    const vez = cena.vez;
    setTimeout(() => {
      if (vez == cena.vez) balancaNoSuporte();
    }, 470);
  }
  if (vista == 'verso' && atual().etapa != 1) {
    tela.classList.add('virou');
    guardaMemoria('virou', 1);
  }
  atual().vista = vista;

  palco.dataset.v = vista;
  palco.dataset.c = vista == 'verso' ? cenarioDoVerso() : vista;
  if (vista == 'kit') posicionaKit();
  else $('placas-juntas').classList.remove('pousou');
  mudaZoom(novoZoom);
  palco.classList.remove('fechada');
  const lado = vista == 'verso' ? 1 : 0;
  if (!manterAngulo) {
    const meiaVolta = Math.round(cena.angulo / 180);
    if (Math.abs(meiaVolta % 2) != lado) cena.angulo = (meiaVolta + 1) * 180;
    else cena.angulo = meiaVolta * 180;
  }
  const cenario = cenarioAtual();
  if (vista == 'parede') setTimeout(pintaParedeLisa, 900);
  mudaCenario(cenario, cena.nascendo);
  $('suporte').classList.toggle('comsup', temSuporte());
  const descanso = anguloDaVista();
  vaiParaPose(cena.angulo + descanso[0], descanso[1], descanso[2], cena.nascendo);
  cena.nascendo = false;
  $('vistas').innerHTML = [
    ...(atual().kit ? [['kit', 'Juntas']] : []),
    ...(atual().versao == 'par' ? [['mesa', 'Mesa']] : []),
    ['parede', 'Parede'],
    ['verso', 'Verso'],
    ...(atual().caixa ? [['caixa', 'Caixa']] : []),
  ]
    .map(
      ([chave, nome]) =>
        `<button data-v="${chave}" aria-pressed="${chave == vista}"><svg viewBox="0 0 24 24" class="ln" aria-hidden="true"><path d="${ICONES[chave]}"/></svg>${nome}</button>`,
    )
    .join('');
}

export const vistaDeFrente = () => {
  const cenario = cenarioAtual();
  return atual().vista == 'verso' && (cenario == 'parede' || cenario == 'mesa')
    ? cenario
    : atual().versao == 'par'
      ? 'mesa'
      : 'parede';
};

export const vistaBase = () => (atual().kit ? 'kit' : vistaDeFrente());
