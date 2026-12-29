import { $, escapa, escreveEm, tocado } from '../apoio/dom';
import { vaiPara } from '../apoio/endereco';
import { ENTREGA_DE_EXEMPLO } from '../dados/pedidos-de-exemplo';
import { COM_SERVIDOR, EM_TESTE } from '../dados/modo';
import { SEM_DADOS } from '../dados/sem-dados';
import { minhaConta, temConta, trocaConta } from '../estado/conta';
import { loja, trocaSacola } from '../estado/loja';
import { enderecoDoPedido, meusPedidos } from '../estado/pedidos';
import { confereEntrega, estaPago, etapaDoPedido, passosDoCliente } from '../regras/pedidos';
import { reais } from '../regras/preco';
import { compraDeNovo } from '../regras/sacola';
import { mostraAviso } from './aviso';
import { arrumaCampo, camposDaEntrega, mostraErro, mostraErros, preencheEntrega } from './campos-da-entrega';
import { esqueceRascunho } from './comprar';
import { mostraFavoritas } from './galeria';
import { fotosDoPedido, nomeDoItem, pintaRelevos, quandoFoi } from './itens-do-pedido';
import { abreSacola } from './sacola';
import type { Entrega, Pedido } from '../tipos';

export function mostraConta(corpo: HTMLElement) {
  corpo.innerHTML =
    '<h2 class="agora" id="ola"></h2><div class="duas"><section><h2>Meus pedidos</h2><div id="meus-pedidos"></div>' +
    '<h2 class="outra">Minhas favoritas</h2><div class="fila-conta"><p id="quantas-favoritas"></p>' +
    '<button class="leve" id="ver-minhas-favoritas">Ver favoritas</button></div>' +
    (EM_TESTE
      ? '<div class="recado outra"><p><b>Só no teste:</b> os pedidos e as peças do lado da oficina.</p>' +
        '<button class="leve" id="abrir-painel">Abrir o painel</button></div>'
      : '') +
    '</section>' +
    '<form id="form-conta" novalidate><h2>Meus dados</h2>' +
    '<p class="nota">Eles já aparecem preenchidos na próxima compra.</p>' +
    camposDaEntrega(minhaConta()) +
    '<div class="fila-conta"><button class="cta">Guardar meus dados</button>' +
    '<button type="button" class="leve" id="apagar-conta">Apagar</button></div>' +
    (EM_TESTE
      ? `<div class="recado"><p><b>${COM_SERVIDOR ? 'A loja está em teste.' : 'Isto é um protótipo.'}</b> ` +
        'Não precisa de senha: estes dados ficam só neste aparelho. Use dados inventados.</p>' +
        '<button type="button" class="leve" id="preencher">Preencher com dados inventados</button></div>'
      : '<p class="nota">Não precisa de senha: estes dados ficam só neste aparelho.</p>') +
    '</form></div>';
  mostraOla();
  mostraMeusPedidos();
  if (EM_TESTE) $('abrir-painel').onclick = () => vaiPara('painel');

  const quantas = loja.favoritas.length;
  escreveEm(
    'quantas-favoritas',
    quantas
      ? `${quantas} ${quantas == 1 ? 'placa guardada' : 'placas guardadas'}`
      : 'Toque no coração de uma placa.',
  );
  $('ver-minhas-favoritas').hidden = !quantas;
  $('ver-minhas-favoritas').onclick = () => {
    vaiPara('');
    mostraFavoritas(true);
  };

  const form = $<HTMLFormElement>('form-conta');
  form.oninput = (e) => mostraErro((e.target as HTMLInputElement).name, '');
  form.onchange = (e) => arrumaCampo(e.target as HTMLInputElement);
  form.onsubmit = (e) => {
    e.preventDefault();
    const escritos = Object.fromEntries(new FormData(form)) as unknown as Entrega;
    // aqui dá para guardar só uma parte: reclama do que foi escrito errado, não do que falta
    const erros = Object.fromEntries(
      Object.entries(confereEntrega(escritos)).filter(([campo]) => escritos[campo as keyof Entrega].trim()),
    );
    if (mostraErros(erros)) return;
    const antes = minhaConta();
    guarda(escritos);
    mostraAviso('Dados guardados', 'Desfazer', () => guarda(antes));
  };
  if (EM_TESTE) $('preencher').onclick = () => preencheEntrega(ENTREGA_DE_EXEMPLO);
  $('apagar-conta').onclick = () => {
    const antes = minhaConta();
    guarda(SEM_DADOS);
    mostraAviso('Dados apagados', 'Desfazer', () => guarda(antes));
  };
}

function guarda(entrega: Entrega) {
  trocaConta(entrega);
  esqueceRascunho();
  // o "Desfazer" pode ser tocado depois de sair desta tela
  if (!document.getElementById('form-conta')) return;
  preencheEntrega(entrega);
  mostraOla();
}

function mostraOla() {
  const nome = minhaConta().nome.trim().split(' ')[0];
  escreveEm('ola', nome ? `Oi, ${nome}!` : 'Que bom ter você aqui');
  $('apagar-conta').hidden = !temConta();
}

const SEM_ANDAR: Record<string, string> = {
  aguardando: 'Falta pagar',
  cancelado: 'Cancelado',
  devolvido: 'Cancelado',
};

const cartao = (pedido: Pedido) => {
  const passo = passosDoCliente(pedido).find((x) => x.agora)!;
  const outros = pedido.itens.length - 1;
  const nome = escapa(nomeDoItem(pedido.itens[0])) + (outros ? ` e mais ${outros}` : '');
  return (
    `<li><button class="pcard" data-ver="${enderecoDoPedido(pedido)}"><span class="pfotos">${fotosDoPedido(pedido)}</span>` +
    `<span class="ptexto"><span class="petapa">${estaPago(pedido) ? passo.nome : SEM_ANDAR[pedido.situacao!]}</span><b>${nome}</b>` +
    `<small>Pedido ${pedido.numero}, ${quandoFoi(pedido.historico[0].em)}, ${reais(pedido.valores.total)}</small></span></button>` +
    (etapaDoPedido(pedido).id == 'entregue'
      ? `<button class="leve" data-de-novo="${pedido.numero}">Comprar de novo</button>`
      : '') +
    '</li>'
  );
};

/** Só esta parte se redesenha quando um pedido anda: o formulário ao lado pode estar sendo escrito. */
export function mostraMeusPedidos() {
  const lista = $('meus-pedidos');
  // os que ainda estão a caminho primeiro, e em cada grupo o mais novo em cima
  const entregue = (p: Pedido) =>
    Number(etapaDoPedido(p).id == 'entregue' || p.situacao == 'cancelado' || p.situacao == 'devolvido');
  const pedidos = [...meusPedidos()].reverse().sort((a, b) => entregue(a) - entregue(b));
  lista.innerHTML = pedidos.length
    ? `<ul class="meus">${pedidos.map(cartao).join('')}</ul>`
    : '<p class="nota">Quando você comprar uma placa, ela aparece aqui e dá para acompanhar cada passo.</p>' +
      '<button class="leve" data-placas>Ver as placas</button>';
  lista.onclick = (e) => {
    const botao = tocado(e, 'button');
    if (!botao) return;
    const { ver, deNovo } = botao.dataset;
    if (ver) return vaiPara(ver);
    if (!deNovo) return vaiPara('');
    trocaSacola(compraDeNovo(loja.sacola, meusPedidos().find((p) => p.numero == Number(deNovo))!.itens));
    vaiPara('');
    abreSacola();
  };
  pintaRelevos(lista);
}
