import { $, palco, tela } from '../apoio/dom';
import { poupaInternet } from './fotos';
import { preparaGiro } from './giro';
import { fixaKit, montaKit3D } from './kit';
import { pintaParedeLisa } from './parede-lisa';
import { folhasProntas } from './relevo';
import { aplicaZoom, medeTelaCheia } from './tela-cheia';
import { RELEVOS } from '../dados/relevos';
import { cena, cenarioAtual } from '../estado/cena';
import { atual, kitAberto, loja } from '../estado/loja';

export function preparaGiroSeguinte() {
  if (!loja.peca) return;
  if (
    cena.voando ||
    cena.pinca ||
    cena.quadro ||
    palco.classList.contains('arrasta') ||
    tela.matches('.chega,.forma')
  ) {
    cena.preparo = setTimeout(preparaGiroSeguinte, 200);
    return;
  }
  if (atual().vista == 'kit') {
    if (atual().efeito3d && kitAberto()!.artes.some((i) => RELEVOS[i] && !folhasProntas[i])) {
      cena.preparo = setTimeout(preparaGiroSeguinte, 200);
      return;
    }
    montaKit3D();
    if (!poupaInternet()) preparaGiro('k');
  } else if (atual().vista == 'parede') {
    pintaParedeLisa();
    if (!poupaInternet()) preparaGiro('p');
  }
}

export function mudaZoom(novo: number) {
  const [menor, maior] =
    loja.peca?.vista == 'kit' ? [0.58, 1.6] : loja.peca?.vista == 'caixa' ? [0.8, 1.6] : [0.42, 1.8];
  cena.zoom = Math.min(maior, Math.max(menor, novo));
  cena.mexeuEm = performance.now();
  cena.recorte = cena.medida = null;
  clearTimeout(cena.preparo);
  cena.preparo = setTimeout(preparaGiroSeguinte, 450);
  if (cena.cheia) medeTelaCheia();
  aplicaZoom();
  palco.classList.toggle('perto', cena.zoom > 1.1);
  const estavaLonge = palco.classList.contains('longe');
  palco.classList.toggle(
    'longe',
    cena.zoom <
      (palco.classList.contains('longe') ? 0.86 : 0.8) * (cena.cheia && loja.peca?.vista == 'kit' ? 1.5 : 1),
  );
  if (loja.peca?.vista != 'kit' || estavaLonge != palco.classList.contains('longe')) fixaKit();
  if (cena.cheia || palco.classList.contains('longe')) {
    if (loja.peca?.vista == 'parede' || (loja.peca?.vista == 'verso' && cenarioAtual() == 'parede'))
      preparaGiro('p');
    if (loja.peca?.vista == 'kit') preparaGiro('k');
  }
  $('lupa').setAttribute('aria-label', cena.zoom < 0.82 ? 'Aproximar da placa' : 'Afastar e ver a sala');
}

export function ligaZoom() {
  const distancia = (e: TouchEvent) =>
    Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  palco.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length == 2 && loja.peca && !tela.classList.contains('digita')) {
        e.preventDefault();
        cena.soltaGiro();
        cena.pinca = { distancia: distancia(e), zoom: cena.zoom };
        palco.classList.add('pinca');
      }
    },
    { passive: false },
  );
  palco.addEventListener(
    'touchmove',
    (e) => {
      if (cena.pinca && e.touches.length == 2) {
        e.preventDefault();
        mudaZoom((cena.pinca.zoom * distancia(e)) / cena.pinca.distancia);
      }
    },
    { passive: false },
  );
  const termina = (e: TouchEvent) => {
    if (cena.pinca && e.touches.length < 2) {
      cena.pinca = null;
      palco.classList.remove('pinca');
      if (Math.abs(cena.zoom - 1) < 0.1) mudaZoom(1);
    }
  };
  palco.addEventListener('touchend', termina);
  palco.addEventListener('touchcancel', termina);
  palco.addEventListener(
    'wheel',
    (e) => {
      if (loja.peca) {
        e.preventDefault();
        mudaZoom(cena.zoom * Math.exp(-e.deltaY * 0.0015));
      }
    },
    { passive: false },
  );
  $('lupa').onclick = () => mudaZoom(cena.zoom < 0.82 ? 1 : 0.42);
}
