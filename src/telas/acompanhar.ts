import { $, escapa, escreveEm, marca, todos } from '../apoio/dom';
import { copia } from './compartilha';
import { vaiPara } from '../apoio/endereco';
import { pede, recadoDe } from '../apoio/servidor';
import { linkDeRastreio } from '../dados/envio';
import { COM_SERVIDOR, EM_TESTE } from '../dados/modo';
import { recebePedido } from '../estado/pedidos';
import { comPagamento, estaPago, passosDoCliente, rastreioDoCliente } from '../regras/pedidos';
import { escolhasDoItem } from '../regras/sacola';
import { contasDoPedido, PAGAMENTOS } from './comprar';
import { fotosDoItem, nomeDoItem, pintaRelevos, quandoFoi, versosDoItem } from './itens-do-pedido';
import type { Pagamento, Pedido } from '../tipos';

/** O que quem comprou vê pelo link. Quem tiver o link abre, então daqui não sai o endereço completo. */
export function mostraAcompanhar(corpo: HTMLElement, pedido?: Pedido) {
  if (!pedido) {
    corpo.innerHTML =
      '<div class="fvazia"><h2>Não achamos esse pedido</h2>' +
      (COM_SERVIDOR
        ? '<p>Confira se o link veio inteiro. Ele está no e-mail que você recebeu ao comprar.</p>'
        : '<p>No protótipo, cada pedido fica só no aparelho em que foi feito.</p>') +
      '<button class="cta" id="ver-placas">Ver as placas</button></div>';
    $('ver-placas').onclick = () => vaiPara('', true);
    return;
  }
  const { nome, cidade, uf } = pedido.entrega;
  const itens = pedido.itens
    .map(
      (item) =>
        `<li>${fotosDoItem(item)}<div><b>${escapa(nomeDoItem(item))}</b><p>${escolhasDoItem(item)}</p>` +
        `${versosDoItem(item)}${item.quantidade > 1 ? `<p>${item.quantidade} unidades</p>` : ''}</div></li>`,
    )
    .join('');
  corpo.innerHTML =
    `<div class="duas"><div><p class="ola">Oi, ${escapa(nome.split(' ')[0])}!</p>` +
    (estaPago(pedido) ? andamento(pedido) : antesDeFazer(pedido)) +
    (COM_SERVIDOR ? '<button class="leve solto" id="copiar-link">Copiar o link deste pedido</button>' : '') +
    `</div><div class="fresumo"><h2>O que você escolheu</h2><ul class="fitens">${itens}</ul>` +
    `<p class="nota">Vai para ${escapa(cidade)}, ${escapa(uf)}. Envio ${escapa(pedido.envio.nome.toLowerCase())}, ` +
    `${escapa(pedido.envio.prazo)}.</p><dl class="contas" id="contas-do-pedido">${contasDoPedido(pedido.valores)}</dl></div>` +
    (EM_TESTE
      ? '<div class="recado inteira"><p><b>Só no teste:</b> veja este pedido do lado da oficina.</p>' +
        '<button class="leve" id="ver-no-painel">Abrir no painel</button></div>'
      : '') +
    '</div>';
  if (EM_TESTE) $('ver-no-painel').onclick = () => vaiPara('painel-' + pedido.numero);
  if (COM_SERVIDOR)
    $('copiar-link').onclick = () => copia(location.href, 'Link copiado. Guarde num lugar seguro');
  if (document.getElementById('pagar-pedido')) ligaPagamento(pedido);
  pintaRelevos(corpo);
}

function andamento(pedido: Pedido) {
  const passos = passosDoCliente(pedido);
  const rastreio = rastreioDoCliente(pedido);
  const linha = passos
    .map(
      (x) =>
        `<li class="${x.em ? 'feito' : ''}"${x.agora ? ' aria-current="step"' : ''}>` +
        `<svg aria-hidden="true"><use href="#estrela"/></svg><div><b>${x.nome}</b>` +
        `${x.em ? `<small>${quandoFoi(x.em)}</small>` : ''}</div></li>`,
    )
    .join('');
  return (
    `<h2 class="agora">${passos.find((x) => x.agora)!.recado}</h2>` +
    (rastreio
      ? `<div class="recado"><p>Código de rastreio<br><b class="codigo">${escapa(rastreio)}</b></p>` +
        `<a class="leve" href="${escapa(linkDeRastreio(rastreio))}" target="_blank" rel="noopener">Rastrear</a></div>`
      : '') +
    `<ol class="linha">${linha}</ol>`
  );
}

/** Esperando o pagamento, ou cancelado: ainda não há o que acompanhar. */
function antesDeFazer(pedido: Pedido) {
  const { estado, servico } = pedido.cobranca ?? {};
  const diz = (titulo: string, texto: string) => `<h2 class="agora">${titulo}</h2><p>${texto}</p>`;
  if (pedido.situacao == 'devolvido')
    return diz(
      'Seu pedido foi cancelado',
      'O valor foi devolvido. No Pix ele volta na hora. No cartão, pode aparecer só na próxima fatura.',
    );
  if (estado == 'pago-depois' || estado == 'valor-errado')
    return diz(
      'Vamos conferir seu pagamento',
      'Ele chegou diferente do esperado. Já estamos vendo e falamos com você por e-mail.',
    );
  if (pedido.situacao == 'cancelado')
    return diz('Este pedido foi cancelado', 'Nada foi cobrado. Se ainda quiser a placa, é só pedir de novo.');
  const recusado = estado == 'recusado';
  const noPix = pedido.valores.porcentoNoPix;
  return (
    diz(
      recusado ? 'O pagamento não passou' : 'Falta só o pagamento',
      recusado
        ? 'Nada foi cobrado. Tente de novo, ou pague de outro jeito.'
        : 'Guardamos seu pedido por 24 horas. Se você já pagou, a confirmação aparece aqui em instantes.',
    ) +
    '<div class="pagar" id="pagar-pedido"><div class="pmenu" role="group" aria-label="Como pagar">' +
    PAGAMENTOS.map(
      (x) =>
        `<button data-pagamento="${x.id}" aria-pressed="${x.id == pedido.pagamento}">${x.nome}${x.id == 'pix' && noPix ? `, ${noPix}% a menos` : ''}</button>`,
    ).join('') +
    '</div>' +
    (servico == 'teste'
      ? '<p><b>Pagamento de teste.</b> Nada é cobrado. Escolha o que aconteceu:</p><div class="fila-conta">' +
        '<button class="cta" data-teste="aprovado">Pagamento aprovado</button>' +
        '<button class="leve" data-teste="recusado">Recusado</button>' +
        '<button class="leve" data-teste="vencido">Deixou vencer</button></div>'
      : '<button class="cta" data-pagar>Pagar agora</button>') +
    '<p class="erro" id="erro-do-pagamento" role="alert"></p></div>'
  );
}

function ligaPagamento(pedido: Pedido) {
  const lugar = $('pagar-pedido');
  let pagamento = pedido.pagamento;
  const manda = async (acao: string, corpo: object) => {
    const botoes = todos<HTMLButtonElement>('button', lugar);
    if (botoes.some((b) => b.disabled)) return;
    botoes.forEach((b) => (b.disabled = true));
    escreveEm('erro-do-pagamento', '');
    try {
      return await pede<unknown>(`pedidos/${pedido.codigo}/${acao}`, corpo);
    } catch (erro) {
      if (lugar.isConnected) escreveEm('erro-do-pagamento', recadoDe(erro));
    } finally {
      botoes.forEach((b) => (b.disabled = false));
    }
  };
  lugar.onclick = async (e) => {
    const botao = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!botao) return;
    if (botao.dataset.pagamento) {
      pagamento = botao.dataset.pagamento as Pagamento;
      $('contas-do-pedido').innerHTML = contasDoPedido(comPagamento(pedido.valores, pagamento));
      return todos('[data-pagamento]', lugar).forEach((x) => marca(x, 'aria-pressed', x == botao));
    }
    if (botao.dataset.teste) {
      const novo = (await manda('pagar-teste', { estado: botao.dataset.teste, pagamento })) as
        Pedido | undefined;
      if (novo) recebePedido(novo);
      return;
    }
    const r = (await manda('pagar', { pagamento })) as { pedido: Pedido; pagar: string } | undefined;
    if (r?.pagar) location.href = r.pagar;
    else if (r) recebePedido(r.pedido);
  };
}
