import { $, escapa } from '../apoio/dom';
import { vaiPara } from '../apoio/endereco';
import { envioDe } from '../dados/envio';
import { passosDoCliente, rastreioDoCliente } from '../regras/pedidos';
import { escolhasDoItem } from '../regras/sacola';
import { contasDoPedido } from './comprar';
import { fotosDoItem, nomeDoItem, pintaRelevos, quandoFoi, versosDoItem } from './itens-do-pedido';
import type { Pedido } from '../tipos';

/** O que quem comprou vê pelo link. Quem tiver o link abre, então daqui não sai o endereço completo. */
export function mostraAcompanhar(corpo: HTMLElement, pedido?: Pedido) {
  if (!pedido) {
    corpo.innerHTML =
      '<div class="fvazia"><h2>Não achamos esse pedido</h2>' +
      '<p>No protótipo, cada pedido fica só no aparelho em que foi feito.</p>' +
      '<button class="cta" id="ver-placas">Ver as placas</button></div>';
    $('ver-placas').onclick = () => vaiPara('', true);
    return;
  }
  const passos = passosDoCliente(pedido);
  const agora = passos.find((x) => x.agora)!;
  const rastreio = rastreioDoCliente(pedido);
  const { nome, cidade, uf } = pedido.entrega;
  const linha = passos
    .map(
      (x) =>
        `<li class="${x.em ? 'feito' : ''}"${x.agora ? ' aria-current="step"' : ''}>` +
        `<svg aria-hidden="true"><use href="#estrela"/></svg><div><b>${x.nome}</b>` +
        `${x.em ? `<small>${quandoFoi(x.em)}</small>` : ''}</div></li>`,
    )
    .join('');
  const itens = pedido.itens
    .map(
      (item) =>
        `<li>${fotosDoItem(item)}<div><b>${escapa(nomeDoItem(item))}</b><p>${escolhasDoItem(item)}</p>` +
        `${versosDoItem(item)}${item.quantidade > 1 ? `<p>${item.quantidade} unidades</p>` : ''}</div></li>`,
    )
    .join('');
  corpo.innerHTML =
    `<div class="duas"><div><p class="ola">Oi, ${escapa(nome.split(' ')[0])}!</p>` +
    `<h2 class="agora">${agora.recado}</h2>` +
    // o site é público: ninguém pode sair daqui achando que comprou de verdade
    '<div class="recado"><p><b>Pedido de teste.</b> Nada foi cobrado e nada será enviado.</p></div>' +
    (rastreio
      ? `<div class="recado"><p>Código de rastreio<br><b class="codigo">${escapa(rastreio)}</b></p></div>`
      : '') +
    `<ol class="linha">${linha}</ol></div>` +
    `<div class="fresumo"><h2>O que você escolheu</h2><ul class="fitens">${itens}</ul>` +
    `<p class="nota">Vai para ${escapa(cidade)}, ${escapa(uf)}. Envio ${envioDe(pedido.envio).nome.toLowerCase()}, ` +
    `${envioDe(pedido.envio).prazo}.</p><dl class="contas">${contasDoPedido(pedido.valores)}</dl></div>` +
    '<div class="recado inteira"><p><b>Só no protótipo:</b> veja este pedido do lado da oficina.</p>' +
    '<button class="leve" id="ver-no-painel">Abrir no painel</button></div></div>';
  $('ver-no-painel').onclick = () => vaiPara('painel-' + pedido.numero);
  pintaRelevos(corpo);
}
