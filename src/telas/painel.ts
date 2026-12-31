import { $, escapa, escreveEm, marca, todos, um } from '../apoio/dom';
import { vaiPara } from '../apoio/endereco';
import { Falha, recadoDe } from '../apoio/servidor';
import { arteDe } from '../dados/artes';
import { ETAPAS } from '../dados/etapas-do-pedido';
import { COM_SERVIDOR, EM_TESTE } from '../dados/modo';
import {
  buscaCarta,
  buscaNoPainel,
  cancelaPedido,
  ehDono,
  guardaNota,
  mudaEtapaNoServidor,
} from '../estado/equipe';
import { enderecoDoPedido, pedidoDe, trocaPedido } from '../estado/pedidos';
import { dadosDaNota } from '../regras/nota';
import {
  avancaPedido,
  estaPago,
  etapaDoPedido,
  pedeRastreio,
  quemRecebe,
  recuaPedido,
} from '../regras/pedidos';
import { placasDoItem } from '../regras/producao';
import { escolhasDoItem } from '../regras/sacola';
import { ligaArquivos, listasDeArquivos } from './arquivos';
import { mostraAviso } from './aviso';
import { copia } from './compartilha';
import { contasDoPedido } from './comprar';
import { confirmaNoBotao } from './equipe';
import { fotosDoItem, nomeDoItem, pintaRelevos, quandoFoi } from './itens-do-pedido';
import { codigoDeTeste, comOBotao, lembraEtapa, quantas } from './quadro';
import type { Entrega, ItemDaSacola, Pedido } from '../tipos';

/** O que fazer com cada item: a foto, o que gravar no verso e os arquivos de cada placa. */
function itemParaProduzir(item: ItemDaSacola, posicao: number) {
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
  return (
    `<li class="pitem"><div class="pcabeca">${fotosDoItem(item)}<div>` +
    `<h3>${escapa(nomeDoItem(item))}</h3><p>${escolhasDoItem(item)}</p>` +
    `<p class="fazer">Fazer ${quantas(item.quantidade, 'unidade', 'unidades')}</p>${gravar}</div></div>` +
    `<h3>Arquivos para produzir</h3>${listasDeArquivos(item, posicao)}</li>`
  );
}

/** Como está o pagamento, em uma frase. Só quem é dono vê. */
function sobreOPagamento(pedido: Pedido) {
  const { estado, recibo, repetido } = pedido.cobranca ?? {};
  const meio = pedido.pagamento == 'pix' ? 'Pix' : 'cartão';
  const avisos = [
    estado == 'pago-depois' && pedido.situacao != 'devolvido'
      ? `O pagamento chegou depois de o pedido vencer (recibo ${escapa(recibo ?? '')}). Devolva, e peça para a pessoa comprar de novo.`
      : '',
    estado == 'valor-errado'
      ? 'O pagamento chegou com um valor diferente do pedido. Devolva, e peça para a pessoa comprar de novo.'
      : '',
    repetido
      ? `Chegou outro pagamento deste mesmo pedido (recibo ${escapa(repetido)}). Devolva pelo Mercado Pago.`
      : '',
  ].filter(Boolean);
  const titulo = {
    aguardando: `Esperando o pagamento, ${meio}`,
    pago: `Pago com ${meio}`,
    cancelado: 'Cancelado, nada foi cobrado',
    devolvido: 'Cancelado, valor devolvido',
  }[pedido.situacao ?? 'pago'];
  return (
    `<h2>${estado == 'pago-depois' && pedido.situacao == 'cancelado' ? 'Cancelado, mas pago depois' : titulo}</h2>` +
    avisos.map((x) => `<div class="recado atencao"><p>${x}</p></div>`).join('') +
    `<dl class="contas">${contasDoPedido(pedido.valores)}</dl>`
  );
}

export function mostraPedidoNoPainel(corpo: HTMLElement, pedido: Pedido) {
  const etapa = etapaDoPedido(pedido);
  const { entrega } = pedido;
  const dono = ehDono();
  const historico = pedido.historico
    .map(
      (h) => `<li><b>${ETAPAS.find((x) => x.id == h.etapa)?.nome}</b><small>${quandoFoi(h.em)}</small></li>`,
    )
    .join('');
  const contato = [entrega.email, entrega.telefone].filter(Boolean).map(escapa).join('<br>');
  const parado = {
    aguardando: 'Esperando o pagamento',
    cancelado: 'Cancelado',
    devolvido: 'Cancelado',
    pago: '',
  };
  corpo.innerHTML =
    `<div class="duas ppedido"><div><p class="petapa" id="etapa-de-agora">${parado[pedido.situacao ?? 'pago'] || etapa.nome}</p>` +
    `<ul class="pitens">${pedido.itens.map(itemParaProduzir).join('')}</ul></div>` +
    '<div class="fresumo"><h2>Entregar para</h2>' +
    `<address id="endereco">${linhasDoEndereco(entrega).map(escapa).join('<br>')}</address>` +
    '<button class="leve" id="copiar-endereco">Copiar o endereço</button>' +
    `<p class="nota depois">Envio ${escapa(pedido.envio.nome.toLowerCase())}${pedido.rastreio ? `, código ${escapa(pedido.rastreio)}` : ''}</p>` +
    (dono
      ? `<h2>Quem comprou</h2><address>${escapa(entrega.nome)}<br>${contato}</address>` +
        sobreOPagamento(pedido) +
        (estaPago(pedido) || pedido.nota ? blocoDaNota(pedido) : '')
      : '') +
    `<h2>Caminho</h2><ul class="arquivos">${historico}</ul>` +
    (dono ? blocoDosAvisos(pedido) : '') +
    '<div class="fila-conta">' +
    (dono && (pedido.codigo || !COM_SERVIDOR)
      ? '<button class="leve" id="ver-como-cliente">Ver como o cliente vê</button>'
      : '') +
    (podeCancelar(pedido)
      ? `<button class="leve perigo" id="cancelar">${pedido.situacao == 'aguardando' && pedido.cobranca?.estado != 'valor-errado' ? 'Cancelar o pedido' : 'Cancelar e devolver o valor'}</button>`
      : '') +
    '</div></div></div>' +
    (estaPago(pedido) ? barraDaEtapa(pedido) : '');
  $('copiar-endereco').onclick = () => copia(linhasDoEndereco(entrega).join('\n'), 'Endereço copiado');
  const ver = document.getElementById('ver-como-cliente');
  if (ver) ver.onclick = () => vaiPara(enderecoDoPedido(pedido));
  if (dono) ligaNota(pedido);
  if (dono) ligaAvisos(corpo, pedido);
  ligaCancelar(pedido);
  pintaRelevos(corpo);
  ligaArquivos(corpo, pedido);
  if (estaPago(pedido)) ligaBarra(pedido);
}

const linhasDoEndereco = (e: Entrega) => [
  quemRecebe(e),
  `${e.rua}, ${e.numero}${e.complemento ? ', ' + e.complemento : ''}`,
  e.bairro,
  `${e.cidade}, ${e.uf}`,
  'CEP ' + e.cep,
];

/** Enquanto a nota é feita fora daqui, o painel deixa cada dado pronto para copiar, na ordem do emissor. */
const blocoDaNota = (pedido: Pedido) =>
  '<h2>Nota fiscal</h2>' +
  (pedido.nota ? `<p>Nota ${escapa(pedido.nota)} feita.</p>` : '') +
  `<details class="nota-fiscal"${pedido.nota ? '' : ' open'}><summary>Dados para copiar</summary><ul class="arquivos">${dadosDaNota(
    pedido,
  )
    .map(
      (x, i) =>
        `<li><span><small>${x.nome}</small><br>${escapa(x.valor)}</span><button class="leve" data-copia="${i}" aria-label="Copiar ${x.nome}">Copiar</button></li>`,
    )
    .join('')}</ul></details>` +
  (COM_SERVIDOR
    ? '<form id="form-nota" class="fila-conta"><label class="campo"><span>Número da nota</span>' +
      `<input id="numero-da-nota" value="${escapa(pedido.nota ?? '')}" maxlength="60" autocomplete="off"></label>` +
      '<button class="leve">Guardar</button></form>'
    : '');

function ligaNota(pedido: Pedido) {
  const dados = dadosDaNota(pedido);
  todos('[data-copia]').forEach((b) => {
    const { nome, valor } = dados[Number(b.dataset.copia)];
    b.onclick = () => copia(valor, `${nome}: copiado`);
  });
  const form = document.getElementById('form-nota') as HTMLFormElement | null;
  if (!form) return;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const nota = $<HTMLInputElement>('numero-da-nota').value;
    if (await comOBotao(um('.leve', form), () => guardaNota(pedido.numero, nota)))
      mostraAviso('Número da nota guardado');
  };
}

const CARTAS = {
  recebido: 'Pedido recebido',
  pago: 'Pagamento confirmado',
  enviado: 'Pedido enviado',
  cancelado: 'Pedido cancelado',
};

const blocoDosAvisos = (pedido: Pedido) =>
  pedido.avisos?.length
    ? `<h2>E-mails para o cliente</h2><ul class="arquivos">${pedido.avisos
        .map(
          (a) =>
            `<li><span><b>${CARTAS[a.tipo]}</b><br><small>${
              !a.em ? 'Na fila' : a.como == 'teste' ? 'Não saiu, a loja está em teste' : quandoFoi(a.em)
            }</small></span><button class="leve" data-carta="${a.tipo}" aria-expanded="false">Ver</button></li>`,
        )
        .join('')}</ul><div id="carta"></div>`
    : '';

function ligaAvisos(corpo: HTMLElement, pedido: Pedido) {
  const botoes = todos<HTMLButtonElement>('[data-carta]', corpo);
  botoes.forEach((botao) => {
    botao.onclick = async () => {
      const aberta = botao.getAttribute('aria-expanded') == 'true';
      botoes.forEach((b) => marca(b, 'aria-expanded', false));
      $('carta').innerHTML = '';
      if (aberta) return;
      await comOBotao(botao, async () => {
        const { assunto, html } = await buscaCarta(pedido.numero, botao.dataset.carta!);
        if (!botao.isConnected) return;
        marca(botao, 'aria-expanded', true);
        // sandbox: é só para ver, nada de dentro do e-mail roda nem navega aqui
        $('carta').innerHTML =
          `<p class="nota">Assunto: ${escapa(assunto)}</p><iframe class="carta" sandbox="" title="E-mail"></iframe>`;
        um<HTMLIFrameElement>('#carta iframe').srcdoc = html;
      });
    };
  });
}

const podeCancelar = ({ situacao, cobranca }: Pedido) =>
  COM_SERVIDOR &&
  ehDono() &&
  (situacao == 'aguardando' ||
    situacao == 'pago' ||
    (situacao == 'cancelado' && cobranca?.estado == 'pago-depois'));

function ligaCancelar(pedido: Pedido) {
  const botao = document.getElementById('cancelar') as HTMLButtonElement | null;
  if (!botao) return;
  botao.onclick = async () => {
    if (!confirmaNoBotao(botao)) return;
    if (await comOBotao(botao, () => cancelaPedido(pedido.numero))) mostraAviso('Pedido cancelado');
  };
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
      `<input id="codigo" value="${escapa(pedido.rastreio || (EM_TESTE ? codigoDeTeste(pedido) : ''))}" autocomplete="off" ` +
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
  barra.onsubmit = async (e) => {
    e.preventDefault();
    const codigo = document.getElementById('codigo') as HTMLInputElement | null;
    const avancado = avancaPedido(pedido, Date.now(), codigo?.value);
    if (avancado == pedido) {
      escreveEm('erro-codigo', 'Escreva o código: é por ele que o cliente acompanha');
      codigo!.setAttribute('aria-invalid', 'true');
      return codigo!.focus();
    }
    if (!(await mudaEtapa(pedido, avancado))) return;
    const agora = etapaDoPedido(avancado).id;
    mostraAviso(`${pedido.numero}: ${etapaDoPedido(avancado).nome.toLowerCase()}`, 'Desfazer', () => {
      // só desfaz se ninguém mexeu nele depois
      const este = pedidoDe(pedido.numero);
      if (este && etapaDoPedido(este).id == agora) void mudaEtapa(este, recuaPedido(este));
    });
  };
  const recuar = document.getElementById('recuar');
  if (recuar) recuar.onclick = () => void mudaEtapa(pedido, recuaPedido(pedido));
}

/** Devolve se deu certo. Com servidor, quem decide é ele: a tela só muda depois da resposta. */
async function mudaEtapa(de: Pedido, para: Pedido) {
  const nova = etapaDoPedido(para).id;
  if (COM_SERVIDOR) {
    const barra = document.getElementById('barra-da-etapa');
    if (barra?.dataset.indo) return false;
    if (barra) barra.dataset.indo = '1';
    try {
      await mudaEtapaNoServidor(de.numero, etapaDoPedido(de).id, nova, para.rastreio);
    } catch (erro) {
      if (barra) delete barra.dataset.indo;
      mostraAviso(recadoDe(erro));
      // alguém moveu antes: mostra como ele está agora
      if (erro instanceof Falha && erro.status == 409) await buscaNoPainel(de.numero).catch(() => {});
      return false;
    }
  } else trocaPedido(para);
  lembraEtapa(nova);
  // a tela foi redesenhada, e o botão tocado não existe mais
  const botao = document.getElementById('avancar') ?? document.getElementById('recuar');
  botao?.focus({ preventScroll: true });
  return true;
}
