import { $, campoDaFrase, palco, tela, telaDeToque } from '../apoio/dom';
import { guardaMemoria, leMemoria } from '../apoio/memoria';
import { ajustaLetra } from '../cena/verso';
import { aproximaVerso } from '../cena/vistas';

// Teclado: na página solta o navegador informa a altura; dentro do app não, então a página descobre
// se a janela encolheu (campo cola embaixo) ou, se nada mudar, usa uma estimativa.
const janelaVisivel = window.visualViewport;

const paginaSolta = (() => {
  try {
    return window.top === window;
  } catch {
    return false;
  }
})();

const tecladoVirtual = (
  navigator as Navigator & { virtualKeyboard?: EventTarget & { boundingRect?: DOMRect } }
).virtualKeyboard;

export let alturaSemTeclado = 0;

let modoDoTeclado = leMemoria('teclado', 'estima');

export function ajustaAoTeclado() {
  if (!tela.classList.contains('digita')) return;
  const encolheu = alturaSemTeclado - innerHeight;
  let altura;
  const virtual = tecladoVirtual?.boundingRect?.height || 0;
  if (encolheu > 100) {
    altura = 0;
    if (modoDoTeclado != 'encolhe') guardaMemoria('teclado', (modoDoTeclado = 'encolhe'));
  } else if (paginaSolta && janelaVisivel && innerHeight - janelaVisivel.height > 100)
    altura = innerHeight - janelaVisivel.height - janelaVisivel.offsetTop;
  else if (virtual > 100) altura = Math.min(virtual, innerHeight * 0.6);
  else altura = Math.round(innerHeight * 0.49);
  tela.style.setProperty('--alt', innerHeight + 'px');
  tela.style.setProperty('--kb', altura + 'px');
  tela.style.setProperty('--cp', $('escrita').offsetHeight - 14 + 'px');
  tela.scrollTop = 0;
  setTimeout(ajustaLetra, 60);
  setTimeout(ajustaLetra, 400);
}

export function ligaTeclado() {
  campoDaFrase.onfocus = () => {
    aproximaVerso();
    if (!telaDeToque()) return;
    alturaSemTeclado = innerHeight;
    tela.classList.add('digita');
    ajustaAoTeclado();
  };
  campoDaFrase.onblur = () => {
    tela.classList.remove('digita');
    setTimeout(ajustaLetra, 400);
  };
  $('fechar-teclado').onclick = () => campoDaFrase.blur();
  palco.addEventListener(
    'pointerdown',
    (e) => {
      if (tela.classList.contains('digita')) {
        e.stopImmediatePropagation();
        campoDaFrase.blur();
      }
    },
    true,
  );
  janelaVisivel?.addEventListener('resize', ajustaAoTeclado);
  tecladoVirtual?.addEventListener?.('geometrychange', ajustaAoTeclado);
}
