import { $, campoDaBusca } from '../apoio/dom';
import { SENTIMENTOS } from '../dados/sentimentos';
import { loja } from '../estado/loja';
import { mostraGaleria } from './galeria';

/** O campo cresce por cima da fila dos temas, a partir da lupa. */
export const temas = $('temas');

export function fechaBusca() {
  temas.classList.remove('buscando');
  campoDaBusca.value = '';
  campoDaBusca.blur();
  if (loja.filtro.busca) {
    loja.filtro.busca = '';
    mostraGaleria();
  }
}

export function ligaBusca() {
  $('abrir-busca').onclick = () => {
    const { categoria, soFavoritas } = loja.filtro;
    // o campo cobre os temas: sem isso, ninguém lembraria que a busca é só dentro do escolhido
    campoDaBusca.placeholder = soFavoritas
      ? 'Buscar nas favoritas'
      : categoria == 'todas'
        ? 'Buscar uma palavra'
        : 'Buscar em ' + SENTIMENTOS[categoria][0];
    temas.classList.add('buscando');
    campoDaBusca.focus({ preventScroll: true });
  };
  $('fechar-busca').onclick = () => {
    fechaBusca();
    $('abrir-busca').focus({ preventScroll: true });
  };
  $('form-busca').onsubmit = (e) => {
    e.preventDefault();
    campoDaBusca.blur();
  };
  campoDaBusca.oninput = () => {
    loja.filtro.busca = campoDaBusca.value;
    mostraGaleria();
    // o campo encosta no topo da loja: continua à vista e sobra mais tela para o resultado
    const altura = temas.getBoundingClientRect().top + scrollY - 68;
    if (loja.filtro.busca && scrollY != altura) scrollTo({ top: altura, behavior: 'instant' });
  };
}
