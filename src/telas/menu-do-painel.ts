import { todos } from '../apoio/dom';
import { vaiPara } from '../apoio/endereco';

/** As duas áreas do painel. Troca no lugar, para o voltar sair do painel de uma vez. */
export const menuDoPainel = (aqui: 'painel' | 'pecas') =>
  '<div class="pmenu" role="group" aria-label="Área do painel">' +
  [
    ['painel', 'Pedidos'],
    ['pecas', 'Peças'],
  ]
    .map(([id, nome]) => `<button data-area="${id}" aria-pressed="${id == aqui}">${nome}</button>`)
    .join('') +
  '</div>';

export const ligaMenuDoPainel = (corpo: HTMLElement) =>
  todos('[data-area]', corpo).forEach((b) => (b.onclick = () => vaiPara(b.dataset.area!, true)));
