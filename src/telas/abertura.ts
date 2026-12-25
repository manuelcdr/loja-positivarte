import { $, menosMovimento } from '../apoio/dom';
import { VERBOS } from '../dados/frases';
import { loja } from '../estado/loja';

export function trocaVerbos() {
  // frase de abertura: o verbo troca sozinho; para com a placa ou a sacola aberta
  if (!menosMovimento) {
    let atual_ = 0;
    setInterval(() => {
      if (document.hidden || loja.peca || !$('sacola').hidden || scrollY > 400) return;
      const lugar = $('verbos');
      const sai = lugar.lastElementChild;
      const entra = document.createElement('b');
      atual_ = (atual_ + 1) % VERBOS.length;
      entra.innerHTML = VERBOS[atual_] + '...' + sai!.querySelector<HTMLElement>('svg')!.outerHTML;
      lugar.append(entra);
      sai!.animate([{}, { transform: 'translateY(-60%)', opacity: 0 }], {
        duration: 260,
        easing: 'ease-in',
        fill: 'forwards',
      }).onfinish = () => sai!.remove();
      entra.animate([{ transform: 'translateY(60%)', opacity: 0 }, {}], {
        duration: 460,
        delay: 260,
        easing: 'cubic-bezier(.2,1.3,.4,1)',
        fill: 'backwards',
      });
    }, 2600);
  }
}
