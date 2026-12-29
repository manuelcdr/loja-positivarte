import { todos } from '../apoio/dom';
import { vaiPara } from '../apoio/endereco';
import { recadoDe } from '../apoio/servidor';
import { ehDono, quemEntrou, saiDoPainel } from '../estado/equipe';
import { mostraAviso } from './aviso';

/** As áreas do painel. Troca no lugar, para o voltar sair do painel de uma vez. A oficina só tem os pedidos. */
export const menuDoPainel = (aqui: 'painel' | 'pecas' | 'equipe') => {
  const areas = [
    ['painel', 'Pedidos'],
    ...(ehDono() ? [['pecas', 'Peças']] : []),
    ...(ehDono() && quemEntrou() ? [['equipe', 'Equipe']] : []),
  ];
  const menu =
    areas.length > 1
      ? '<div class="pmenu" role="group" aria-label="Área do painel">' +
        areas
          .map(([id, nome]) => `<button data-area="${id}" aria-pressed="${id == aqui}">${nome}</button>`)
          .join('') +
        '</div>'
      : '';
  return `<div class="pcima">${menu}${quemEntrou() ? '<button class="leve" data-sair>Sair</button>' : ''}</div>`;
};

export function ligaMenuDoPainel(corpo: HTMLElement) {
  todos('[data-area]', corpo).forEach((b) => (b.onclick = () => vaiPara(b.dataset.area!, true)));
  todos('[data-sair]', corpo).forEach(
    (b) => (b.onclick = () => saiDoPainel().catch((erro) => mostraAviso(recadoDe(erro)))),
  );
}
