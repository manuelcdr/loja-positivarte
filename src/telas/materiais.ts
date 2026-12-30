// Tem ou não tem: sem conta de estoque. O que falta some das opções da loja, e volta com um toque.
import { escapa, tocado, um } from '../apoio/dom';
import { recadoDe } from '../apoio/servidor';
import { ARTES, arteDe } from '../dados/artes';
import { MATERIAIS } from '../dados/materiais';
import { ajustesDeAgora, emFalta } from '../estado/ajustes';
import { guardaAjuste } from '../estado/equipe';
import { linhaDoMaterial } from '../regras/ajustes';
import { aVenda } from '../regras/catalogo';
import { semOMaterial } from '../regras/materiais';
import { mostraAviso } from './aviso';
import { ligaMenuDoPainel, menuDoPainel } from './menu-do-painel';
import type { Material } from '../tipos';

const pecas = (n: number) => `${n} ${n == 1 ? 'peça' : 'peças'}`;

function linha({ id, nome, uso }: (typeof MATERIAIS)[number]) {
  const tem = !emFalta().includes(id);
  const { usam, semEfeito, semOpcao } = semOMaterial(
    id,
    ARTES.filter(aVenda).map((a) => a.id),
    ajustesDeAgora().relevos,
  );
  const efeito = [
    semEfeito.length ? `${pecas(semEfeito.length)} sem efeito 3D` : '',
    semOpcao.length ? `${pecas(semOpcao.length)} com uma opção a menos` : '',
  ]
    .filter(Boolean)
    .join(' e ');
  const texto = !usam.length
    ? 'Nenhuma peça no ar usa'
    : tem
      ? `Usado em ${pecas(usam.length)}`
      : `Na loja: ${efeito}`;
  return (
    `<li><button class="material" role="switch" aria-checked="${tem}" data-material="${id}"><span><b>${nome}</b><small>${uso}</small>` +
    `<small>${texto}</small></span><span class="tem">${tem ? 'Tenho' : 'Não tenho'}</span><i></i></button>` +
    (usam.length
      ? `<details><summary>Ver quais</summary><p>${usam.map((x) => escapa(arteDe(x).frase)).join(' · ')}</p></details>`
      : '') +
    '</li>'
  );
}

export function mostraMateriais(corpo: HTMLElement) {
  corpo.innerHTML =
    menuDoPainel('materiais') +
    '<div class="edicao"><h2>O que você tem hoje</h2>' +
    '<p class="nota">Acabou? Desligue. A loja para de oferecer o relevo com esse material, e a peça continua à venda sem ele. ' +
    'Os pedidos já feitos não mudam.</p>' +
    `<ul class="materiais">${MATERIAIS.map(linha).join('')}</ul></div>`;
  ligaMenuDoPainel(corpo);
  um('.materiais', corpo).onclick = (e) => {
    const botao = tocado(e, '[data-material]') as HTMLButtonElement | null;
    if (botao) void troca(botao, corpo);
  };
}

async function troca(botao: HTMLButtonElement, corpo: HTMLElement) {
  if (botao.disabled) return;
  const id = botao.dataset.material as Material;
  const tinha = !emFalta().includes(id);
  botao.disabled = true;
  try {
    await guardaAjuste(linhaDoMaterial(id), tinha ? {} : null);
  } catch (erro) {
    botao.disabled = false;
    return mostraAviso(recadoDe(erro));
  }
  if (!botao.isConnected) return;
  // só esta linha: as listas abertas nas outras ficam como estão
  const li = botao.closest('li')!;
  li.outerHTML = linha(MATERIAIS.find((m) => m.id == id)!);
  um(`[data-material="${id}"]`, corpo).focus({ preventScroll: true });
  mostraAviso(tinha ? 'A loja não oferece mais esse material' : 'De volta à loja');
}
