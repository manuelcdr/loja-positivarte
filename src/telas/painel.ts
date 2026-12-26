import { $, escapa, escreveEm, marca, tocado, todos, um } from '../apoio/dom';
import { vaiPara } from '../apoio/endereco';
import { arteDe } from '../dados/artes';
import { envioDe } from '../dados/envio';
import { ETAPAS } from '../dados/etapas-do-pedido';
import { ENTREGA_DE_EXEMPLO, PEDIDOS_DE_EXEMPLO } from '../dados/pedidos-de-exemplo';
import { pedidoDe, todosOsPedidos, trocaPedido, trocaPedidos } from '../estado/pedidos';
import { avancaPedido, etapaDoPedido, novoPedido, pedeRastreio, recuaPedido } from '../regras/pedidos';
import { quantasPlacas, reais } from '../regras/preco';
import { arquivosDoItem, placasDoItem } from '../regras/producao';
import { escolhasDoItem } from '../regras/sacola';
import { mostraAviso } from './aviso';
import { contasDoPedido } from './comprar';
import { fotosDoItem, fotosDoPedido, nomeDoItem, pintaRelevos, quandoFoi } from './itens-do-pedido';
import type { EtapaDoPedido, ItemDaSacola, Pedido } from '../tipos';

/** No celular aparece uma etapa por vez. null = a primeira que tiver pedido. */
let etapaVista: EtapaDoPedido | null = null;

const quantas = (n: number, uma: string, varias: string) => `${n} ${n == 1 ? uma : varias}`;
const placasDoPedido = (pedido: Pedido) =>
  pedido.itens.reduce((soma, item) => soma + quantasPlacas(item) * item.quantidade, 0);

const cartao = (pedido: Pedido) =>
  `<li><button class="pcard" data-pedido="${pedido.numero}"><span class="pfotos">${fotosDoPedido(pedido)}</span>` +
  `<span class="ptexto"><b>${pedido.numero}, ${escapa(pedido.entrega.nome)}</b>` +
  `<span>${quantas(placasDoPedido(pedido), 'placa', 'placas')}, ${reais(pedido.valores.total)}</span>` +
  `<small>${quandoFoi(pedido.historico[0].em)}</small></span></button></li>`;

export function mostraPainel(corpo: HTMLElement) {
  const pedidos = todosOsPedidos();
  if (!pedidos.length) {
    corpo.innerHTML =
      '<div class="fvazia"><h2>Nenhum pedido ainda</h2>' +
      '<p>Faça uma compra na loja e ela aparece aqui. Ou comece com alguns pedidos inventados.</p>' +
      '<button class="cta" id="por-exemplos">Pôr pedidos de exemplo</button></div>';
    $('por-exemplos').onclick = poeExemplos;
    return;
  }
  // na oficina, quem chegou primeiro é feito primeiro
  const grupos = ETAPAS.map((etapa) => ({
    etapa,
    pedidos: pedidos.filter((p) => etapaDoPedido(p).id == etapa.id),
  }));
  const vista = etapaVista ?? grupos.find((g) => g.pedidos.length)!.etapa.id;
  corpo.innerHTML =
    `<div class="pabas" role="group" aria-label="Etapa">${grupos
      .map(
        (g) =>
          `<button data-etapa="${g.etapa.id}" aria-pressed="${g.etapa.id == vista}">${g.etapa.nome} <b>${g.pedidos.length}</b></button>`,
      )
      .join('')}</div>` +
    `<div class="pcolunas">${grupos
      .map(
        (g) =>
          `<section data-coluna="${g.etapa.id}" class="${g.etapa.id == vista ? 'vista' : ''}">` +
          `<h2>${g.etapa.nome} <span>${g.pedidos.length}</span></h2>` +
          (g.pedidos.length
            ? `<ul>${g.pedidos.map(cartao).join('')}</ul>`
            : `<p class="nota">${g.etapa.vazia}</p>`) +
          '</section>',
      )
      .join('')}</div>` +
    '<div class="recado"><p><b>Só no protótipo:</b> os pedidos ficam guardados neste aparelho.</p>' +
    '<button class="leve" id="por-exemplos">Pôr pedidos de exemplo</button>' +
    '<button class="leve" id="apagar-pedidos">Apagar todos</button></div>';
  $('por-exemplos').onclick = poeExemplos;
  $('apagar-pedidos').onclick = () => {
    trocaPedidos([]);
    mostraAviso('Pedidos apagados', 'Desfazer', () => trocaPedidos([...pedidos, ...todosOsPedidos()]));
  };
  um('.pabas', corpo).onclick = (e) => {
    const aba = tocado(e, '[data-etapa]');
    if (!aba) return;
    etapaVista = aba.dataset.etapa as EtapaDoPedido;
    todos('[data-etapa]', corpo).forEach((x) => marca(x, 'aria-pressed', x == aba));
    todos('[data-coluna]', corpo).forEach((x) => x.classList.toggle('vista', x.dataset.coluna == etapaVista));
  };
  um('.pcolunas', corpo).onclick = (e) => {
    const pedido = tocado(e, '[data-pedido]');
    if (pedido) vaiPara('painel-' + pedido.dataset.pedido);
  };
  pintaRelevos(corpo);
}

function poeExemplos() {
  const HORA = 3600_000;
  const pedidos = [...todosOsPedidos()];
  for (const exemplo of PEDIDOS_DE_EXEMPLO) {
    let em = Date.now() - exemplo.horasAtras * HORA;
    let pedido = novoPedido(
      pedidos,
      { ...exemplo, entrega: { ...ENTREGA_DE_EXEMPLO, nome: exemplo.nome } },
      em,
    );
    const passos = ETAPAS.findIndex((x) => x.id == exemplo.etapa);
    for (let i = 0; i < passos; i++)
      pedido = avancaPedido(
        pedido,
        (em += (exemplo.horasAtras * HORA) / (passos + 1)),
        codigoDeTeste(pedido),
      );
    pedidos.push(pedido);
  }
  trocaPedidos(pedidos);
}

const codigoDeTeste = (pedido: Pedido) => `TESTE${pedido.numero}BR`;

/** O que fazer com cada item: a foto, o que gravar no verso e os arquivos de cada placa. */
function itemParaProduzir(item: ItemDaSacola) {
  const placas = placasDoItem(item);
  const letra = item.letra == 'mao' ? 'Caveat' : 'Bellota';
  const gravar = placas
    .filter((x) => x.frase)
    .map(
      (x) =>
        `<p>${item.kit ? escapa(arteDe(x.id).frase) + '. ' : ''}Gravar no verso, letra ${letra}:</p>` +
        `<p class="gravar" style="font-family:${letra}">${escapa(x.frase)}</p>`,
    )
    .join('');
  const arquivos = arquivosDoItem(item)
    .map(
      ({ id, arquivos }) =>
        `${item.kit ? `<h4>${escapa(arteDe(id).frase)}</h4>` : ''}<ul class="arquivos">` +
        arquivos.map((x) => `<li><b>${x.nome}</b><small>${x.detalhe}</small></li>`).join('') +
        '</ul>',
    )
    .join('');
  return (
    `<li class="pitem"><div class="pcabeca">${fotosDoItem(item)}<div>` +
    `<h3>${escapa(nomeDoItem(item))}</h3><p>${escolhasDoItem(item)}</p>` +
    `<p class="fazer">Fazer ${quantas(item.quantidade, 'unidade', 'unidades')}</p>${gravar}</div></div>` +
    `<h3>Arquivos para produzir</h3>${arquivos}</li>`
  );
}

export function mostraPedidoNoPainel(corpo: HTMLElement, pedido: Pedido) {
  const etapa = etapaDoPedido(pedido);
  const { entrega } = pedido;
  const historico = pedido.historico
    .map(
      (h) => `<li><b>${ETAPAS.find((x) => x.id == h.etapa)?.nome}</b><small>${quandoFoi(h.em)}</small></li>`,
    )
    .join('');
  corpo.innerHTML =
    `<div class="duas ppedido"><div><p class="petapa" id="etapa-de-agora">${etapa.nome}</p>` +
    `<ul class="pitens">${pedido.itens.map(itemParaProduzir).join('')}</ul>` +
    '<p class="nota">Os arquivos para baixar entram na próxima parte do protótipo.</p></div>' +
    '<div class="fresumo"><h2>Entregar para</h2>' +
    `<address>${escapa(entrega.nome)}<br>${escapa(entrega.rua)}, ${escapa(entrega.numero)}` +
    `${entrega.complemento ? ', ' + escapa(entrega.complemento) : ''}<br>${escapa(entrega.bairro)}<br>` +
    `${escapa(entrega.cidade)}, ${escapa(entrega.uf)}<br>CEP ${escapa(entrega.cep)}<br>${escapa(entrega.email)}</address>` +
    `<p class="nota">Envio ${envioDe(pedido.envio).nome.toLowerCase()}${pedido.rastreio ? `, código ${escapa(pedido.rastreio)}` : ''}</p>` +
    `<h2>Pago com ${pedido.pagamento == 'pix' ? 'Pix' : 'cartão'}</h2>` +
    `<dl class="contas">${contasDoPedido(pedido.valores)}</dl>` +
    `<h2>Caminho</h2><ul class="arquivos">${historico}</ul>` +
    '<button class="leve" id="ver-como-cliente">Ver como o cliente vê</button></div></div>' +
    barraDaEtapa(pedido);
  $('ver-como-cliente').onclick = () => vaiPara('pedido-' + pedido.numero);
  pintaRelevos(corpo);
  ligaBarra(pedido);
}

/** Fica no pé da tela: é o que se vem fazer aqui. */
function barraDaEtapa(pedido: Pedido) {
  const { acao } = etapaDoPedido(pedido);
  const recua =
    pedido.historico.length > 1
      ? '<button type="button" class="leve" id="recuar">Voltar uma etapa</button>'
      : '';
  if (!acao && !recua) return '';
  const codigo = pedeRastreio(pedido)
    ? '<label class="campo"><span>Código de rastreio</span>' +
      `<input id="codigo" value="${escapa(pedido.rastreio || codigoDeTeste(pedido))}" autocomplete="off" ` +
      'autocapitalize="characters" aria-describedby="erro-codigo"><small id="erro-codigo" class="erro"></small></label>'
    : '';
  return (
    `<form class="pbarra" id="barra-da-etapa" novalidate>${codigo}<div>${recua}` +
    `${acao ? `<button class="cta" id="avancar">${acao}</button>` : ''}</div></form>`
  );
}

function ligaBarra(pedido: Pedido) {
  const barra = document.getElementById('barra-da-etapa') as HTMLFormElement | null;
  if (!barra) return;
  barra.onsubmit = (e) => {
    e.preventDefault();
    const codigo = document.getElementById('codigo') as HTMLInputElement | null;
    const avancado = avancaPedido(pedido, Date.now(), codigo?.value);
    if (avancado == pedido) {
      escreveEm('erro-codigo', 'Escreva o código: é por ele que o cliente acompanha');
      codigo!.setAttribute('aria-invalid', 'true');
      return codigo!.focus();
    }
    mudaEtapa(avancado);
    mostraAviso(`${pedido.numero}: ${etapaDoPedido(avancado).nome.toLowerCase()}`, 'Desfazer', () => {
      // só desfaz se ninguém mexeu nele depois
      if (pedidoDe(pedido.numero) == avancado) mudaEtapa(recuaPedido(avancado));
    });
  };
  const recuar = document.getElementById('recuar');
  if (recuar) recuar.onclick = () => mudaEtapa(recuaPedido(pedido));
}

function mudaEtapa(pedido: Pedido) {
  trocaPedido(pedido);
  // no celular, o painel reabre na etapa em que o pedido ficou
  etapaVista = etapaDoPedido(pedido).id;
  // a tela foi redesenhada, e o botão tocado não existe mais
  const botao = document.getElementById('avancar') ?? document.getElementById('recuar');
  botao?.focus({ preventScroll: true });
}
