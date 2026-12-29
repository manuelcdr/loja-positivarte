import { escapa } from '../apoio/dom';
import { arteDe, imagemDa } from '../dados/artes';
import { precos } from '../estado/ajustes';
import { precoCheio, precoComDesconto, reais } from '../regras/preco';
import type { Arte, Escolha, Kit } from '../tipos';

/** No mural vão só as placas, como o resto. comPreco = dentro de uma placa aberta, onde nome e preço ajudam a decidir. */
export function cartaoDoKit(kit: Kit, comPreco = false) {
  const imagem = (id: string) =>
    `<span class="placa"><img src="${imagemDa(arteDe(id))}" alt="" loading="lazy" width="640" height="908"></span>`;
  const descricao = `com ${kit.artes.length} placas${kit.descricao ? ': ' + kit.descricao : ''}`;
  // sem nome à vista, quem ouve a tela ainda precisa dele
  const falado = comPreco ? '' : ` aria-label="${escapa(`Kit ${kit.nome}, ${descricao}`)}"`;
  return (
    `<button class="kitc" data-kit="${kit.id}"${falado}><span class="fila">${kit.artes.map(imagem).join('')}</span>` +
    `${comPreco ? legendaDoKit(kit, descricao) : ''}</button>`
  );
}

function legendaDoKit(kit: Kit, descricao: string) {
  // com os suportes, que é como o kit abre: o preço não pode mudar no toque
  const escolha = { id: kit.artes[0], kit: kit.id, versao: 'par' } as Escolha;
  const cheio = precoCheio(escolha, precos());
  const comDesconto = precoComDesconto(escolha, precos());
  return (
    `<span class="kitl"><span><b>${escapa(kit.nome)}</b><small>Kit ${descricao}</small></span>` +
    `<span>${comDesconto < cheio ? `<s>${reais(cheio)}</s><br>` : ''}${reais(comDesconto)}</span></span>`
  );
}

/** depois = a imagem só baixa quando a placa estiver perto de aparecer. */
export const cartaoDaPlaca = (arte: Arte, depois = false) =>
  `<button class="placa${arte.deitada ? ' h' : ''}" data-abre="${arte.id}" aria-label="${escapa(arte.frase)}">` +
  `<img src="${imagemDa(arte)}" alt="" ${depois ? 'loading="lazy"' : ''} draggable="false"></button>`;
