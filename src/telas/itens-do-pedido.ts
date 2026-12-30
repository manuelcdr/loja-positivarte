import { escapa, todos } from '../apoio/dom';
import { carregaRelevo } from '../cena/relevo';
import { pintaRelevoPlano } from '../cena/relevo-plano';
import { arteDe, imagemDa } from '../dados/artes';
import { kitDe } from '../dados/kits';
import { placasDoItem } from '../regras/producao';
import type { Acabamento, ItemDaSacola, Pedido } from '../tipos';

export const nomeDoItem = (item: ItemDaSacola) =>
  item.kit ? 'Kit ' + kitDe(item.kit).nome : arteDe(item.id).frase;

export const quandoFoi = (em: number) =>
  new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    .format(em)
    .replace('.', '');

/** As placas do item como foram compradas. Chame pintaRelevos depois de pôr na página. */
export const fotosDoItem = (item: ItemDaSacola) =>
  '<span class="fotos">' +
  placasDoItem(item)
    .map(({ id, acabamento }) => {
      const arte = arteDe(id);
      const relevo = item.efeito3d ? ` data-relevo="${id}" data-acabamento="${acabamento ?? ''}"` : '';
      return `<span class="placa${arte.deitada ? ' h' : ''}"${relevo}><img src="${imagemDa(arte)}" alt=""></span>`;
    })
    .join('') +
  '</span>';

export const fotosDoPedido = (pedido: Pedido) => pedido.itens.map(fotosDoItem).join('');

export const versosDoItem = (item: ItemDaSacola) =>
  placasDoItem(item)
    .filter((x) => x.frase)
    .map((x) => `<p>No verso${item.kit ? `, ${escapa(arteDe(x.id).frase)}` : ''}: “${escapa(x.frase)}”</p>`)
    .join('');

const prontas = new Map<string, Promise<string | null>>();

async function pinta(id: string, acabamento?: Acabamento) {
  const folhas = await carregaRelevo(id, acabamento);
  if (!folhas) return null;
  const arquivo = await new Promise<Blob | null>((r) =>
    pintaRelevoPlano(id, folhas, folhas[4].naturalWidth, acabamento).toBlob(r, 'image/jpeg', 0.9),
  );
  return arquivo && URL.createObjectURL(arquivo);
}

/** O relevo entra por cima da arte lisa, já no material escolhido. */
export function pintaRelevos(dentro: HTMLElement) {
  todos('[data-relevo]', dentro).forEach(async (placa) => {
    const { relevo, acabamento } = placa.dataset;
    const chave = relevo + '/' + acabamento;
    if (!prontas.has(chave)) prontas.set(chave, pinta(relevo!, (acabamento || undefined) as Acabamento));
    const endereco = await prontas.get(chave);
    if (!endereco) return void prontas.delete(chave);
    const imagem = new Image();
    imagem.className = 'alto';
    imagem.alt = '';
    imagem.src = endereco;
    await imagem.decode().catch(() => {});
    placa.append(imagem);
  });
}
