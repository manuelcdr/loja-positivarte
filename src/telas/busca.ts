import { $, campoDaBusca, um } from '../apoio/dom';
import { loja } from '../estado/loja';
import { mostraGaleria } from './galeria';

export const cabecalho = um('header');

export function fechaBusca() {
  cabecalho.classList.remove('buscando');
  campoDaBusca.value = '';
  campoDaBusca.blur();
  if (loja.filtro.busca) {
    loja.filtro.busca = '';
    mostraGaleria();
  }
}

export function ligaBusca() {
  $('abrir-busca').onclick = () => {
    cabecalho.classList.add('buscando');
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
    const comecoDaParede = $('mural').offsetTop - 60;
    if (loja.filtro.busca && scrollY != comecoDaParede)
      scrollTo({ top: comecoDaParede, behavior: 'instant' });
  };
}
