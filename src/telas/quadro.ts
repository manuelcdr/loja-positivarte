// O quadro dos pedidos: uma coluna por etapa, e o cartão arrastado de uma para a outra.
import { $, escapa, escreveEm, marca, menosMovimento, tocado, todos, um } from '../apoio/dom';
import { vaiPara } from '../apoio/endereco';
import { guardaMemoria, leMemoria } from '../apoio/memoria';
import { Falha, recadoDe } from '../apoio/servidor';
import { ETAPAS } from '../dados/etapas-do-pedido';
import { COM_SERVIDOR, EM_TESTE } from '../dados/modo';
import { ENTREGA_DE_EXEMPLO, PEDIDOS_DE_EXEMPLO } from '../dados/pedidos-de-exemplo';
import { precos } from '../estado/ajustes';
import {
  apagaTestes,
  buscaNoPainel,
  ehDono,
  mudaEtapaNoServidor,
  poeExemplosNoServidor,
} from '../estado/equipe';
import { pedidoDe, todosOsPedidos, trocaPedido, trocaPedidos } from '../estado/pedidos';
import { tabelaDeFrete } from '../regras/frete';
import {
  avancaPedido,
  caminhoAte,
  estaPago,
  etapaDoPedido,
  levaPedido,
  novoPedido,
  passaPeloCorreio,
  quemRecebe,
} from '../regras/pedidos';
import { quantasPlacas, reais } from '../regras/preco';
import { arrastando, ligaArrasto, rolagemDa, semEncaixe } from './arrasta';
import { mostraAviso } from './aviso';
import { confirmaNoBotao } from './equipe';
import { fotosDoPedido, pintaRelevos, quandoFoi } from './itens-do-pedido';
import { ligaMenuDoPainel, menuDoPainel } from './menu-do-painel';
import type { EtapaDoPedido, Pedido } from '../tipos';

/** No celular, a coluna que está encostada no começo da tela. null = a primeira que tiver pedido. */
let etapaVista: string | null = null;
/** Quem mexeu num pedido volta ao quadro na etapa em que ele ficou. */
export const lembraEtapa = (id: EtapaDoPedido) => (etapaVista = id);

/** Soltos numa etapa nova e ainda sem a resposta do servidor, ou esperando o código de rastreio. */
const viagens = new Map<number, EtapaDoPedido>();
const ondeEsta = (pedido: Pedido) => viagens.get(pedido.numero) ?? etapaDoPedido(pedido).id;

export const quantas = (n: number, uma: string, varias: string) => `${n} ${n == 1 ? uma : varias}`;
const placasDoPedido = (pedido: Pedido) =>
  pedido.itens.reduce((soma, item) => soma + quantasPlacas(item) * item.quantidade, 0);

const cartao = (pedido: Pedido) =>
  `<button class="pcard" data-pedido="${pedido.numero}"><span class="pfotos">${fotosDoPedido(pedido)}</span>` +
  `<span class="ptexto"><b>${pedido.numero}, ${escapa(quemRecebe(pedido.entrega))}</b>` +
  `<span>${quantas(placasDoPedido(pedido), 'placa', 'placas')}${ehDono() ? ', ' + reais(pedido.valores.total) : ''}</span>` +
  `<small>${quandoFoi(pedido.historico[0].em)}</small></span></button>`;

interface Grupo {
  id: string;
  nome: string;
  vazia: string;
  pedidos: Pedido[];
}

/** O dinheiro que chegou de um jeito inesperado: alguém precisa resolver na mão. */
const pedeAtencao = ({ cobranca, situacao }: Pedido) =>
  !!cobranca?.repetido ||
  (situacao != 'devolvido' && (cobranca?.estado == 'pago-depois' || cobranca?.estado == 'valor-errado'));

function gruposDoPainel(pedidos: Pedido[]): Grupo[] {
  // na oficina, quem chegou primeiro é feito primeiro
  const grupos: Grupo[] = ETAPAS.map(({ id, nome, vazia }) => ({
    id,
    nome,
    vazia,
    pedidos: pedidos.filter((p) => estaPago(p) && ondeEsta(p) == id),
  }));
  if (!COM_SERVIDOR || !ehDono()) return grupos;
  const parados = (...quais: (string | undefined)[]) => pedidos.filter((p) => quais.includes(p.situacao));
  return [
    { id: 'aguardando', nome: 'Esperando pagar', vazia: 'Nenhum esperando', pedidos: parados('aguardando') },
    ...grupos,
    {
      id: 'cancelado',
      nome: 'Cancelado',
      vazia: 'Nenhum cancelado',
      pedidos: parados('cancelado', 'devolvido'),
    },
  ];
}

/** Os cartões já feitos. Mudar de coluna leva o mesmo cartão, e a foto dele não pisca. */
const cartoes = new Map<number, { html: string; li: HTMLElement }>();

function cartaoPronto(pedido: Pedido) {
  const html = cartao(pedido);
  const feito = cartoes.get(pedido.numero);
  if (feito?.html == html) return feito.li;
  const li = document.createElement('li');
  li.innerHTML = html;
  cartoes.set(pedido.numero, { html, li });
  pintaRelevos(li);
  return li;
}

const pedidoDoCartao = (cartao: HTMLElement) => pedidoDe(Number(cartao.dataset.pedido));
const ehEtapa = (id: string | null): id is EtapaDoPedido => ETAPAS.some((x) => x.id == id);

export function mostraPainel(corpo: HTMLElement) {
  // quem está com um cartão no dedo não pode perder o chão: ao soltar, o quadro se atualiza
  if (arrastando() && corpo.querySelector('.pcolunas')) return;
  const pedidos = todosOsPedidos();
  if (!pedidos.length) {
    corpo.innerHTML =
      menuDoPainel('painel') +
      '<div class="fvazia"><h2>Nenhum pedido ainda</h2>' +
      (EM_TESTE && ehDono()
        ? '<p>Faça uma compra na loja e ela aparece aqui. Ou comece com alguns pedidos inventados.</p>' +
          '<button class="cta" id="por-exemplos">Pôr pedidos de exemplo</button>'
        : '<p>Quando chegar um para fazer, ele aparece aqui sozinho.</p>') +
      '</div>';
    ligaTestes();
    ligaMenuDoPainel(corpo);
    return;
  }
  const grupos = gruposDoPainel(pedidos);
  const ids = grupos.map((g) => g.id).join(' ');
  if (corpo.querySelector<HTMLElement>('.pcolunas')?.dataset.quais != ids) montaQuadro(corpo, grupos, ids);
  preencheQuadro(corpo, grupos, pedidos.filter(pedeAtencao));
}

/** O que não muda quando um pedido anda: assim a tela não perde a rolagem nem pisca. */
function montaQuadro(corpo: HTMLElement, grupos: Grupo[], ids: string) {
  corpo.innerHTML =
    menuDoPainel('painel') +
    '<div class="recado atencao" id="atencao" hidden></div>' +
    `<div class="pabas" role="group" aria-label="Etapa">${grupos
      .map((g) => `<button data-etapa="${g.id}" aria-pressed="false">${g.nome} <b></b></button>`)
      .join('')}</div>` +
    (leMemoria('sabe-arrastar', false)
      ? ''
      : `<p class="nota como-arrasta">${matchMedia('(pointer:coarse)').matches ? 'Segure um pedido e leve' : 'Arraste um pedido'} para outra etapa.</p>`) +
    `<div class="pcolunas" data-quais="${ids}">${grupos
      .map(
        (g) =>
          `<section data-coluna="${g.id}"${ehEtapa(g.id) ? '' : ' class="parada"'}>` +
          `<h2>${g.nome} <span></span></h2><p class="nota">${g.vazia}</p><ul></ul></section>`,
      )
      .join('')}</div>` +
    (EM_TESTE && ehDono()
      ? `<div class="recado"><p><b>Só no teste:</b> ${COM_SERVIDOR ? 'estes pedidos são de mentira e podem ser apagados.' : 'os pedidos ficam guardados neste aparelho.'}</p>` +
        '<button class="leve" id="por-exemplos">Pôr pedidos de exemplo</button>' +
        '<button class="leve" id="apagar-pedidos">Apagar todos</button></div>'
      : '');
  ligaTestes();
  ligaMenuDoPainel(corpo);
  const quadro = um('.pcolunas', corpo);
  um('.pabas', corpo).onclick = (e) => {
    const aba = tocado(e, '[data-etapa]');
    if (aba) mostraColuna(quadro, aba.dataset.etapa!, true);
  };
  quadro.onclick = $('atencao').onclick = (e) => {
    const pedido = tocado(e, '[data-pedido]');
    if (pedido) vaiPara('painel-' + pedido.dataset.pedido);
  };
  let parou = 0;
  quadro.onscroll = () => {
    clearTimeout(parou);
    if (!arrastando())
      parou = setTimeout(() => quadro.isConnected && marcaAba(quadro, maisPerto(quadro)), 90);
  };
  ligaArrasto(quadro, {
    cartao: '.pcard',
    pode: podeAndar,
    coluna: (x, y) => colunaEm(corpo, x, y),
    passa: (id) => acende(corpo, id),
    solta: (cartao, id) => soltaPedido(corpo, cartao, id),
  });
}

function preencheQuadro(corpo: HTMLElement, grupos: Grupo[], atencao: Pedido[]) {
  const aviso = $('atencao');
  aviso.hidden = !atencao.length;
  if (atencao.length)
    aviso.innerHTML =
      `<p><b>Confira o pagamento</b> ${atencao.length == 1 ? 'deste pedido' : 'destes pedidos'}:</p>` +
      atencao.map((p) => `<button class="leve" data-pedido="${p.numero}">${p.numero}</button>`).join('');
  for (const { id, pedidos } of grupos) {
    const coluna = um(`[data-coluna="${id}"]`, corpo);
    const lista = um('ul', coluna);
    const prontos = pedidos.map(cartaoPronto);
    pedidos.forEach((p, i) => prontos[i].classList.toggle('indo', viagens.has(p.numero)));
    if (prontos.length != lista.children.length || prontos.some((li, i) => li != lista.children[i])) {
      const rolado = lista.scrollTop;
      lista.replaceChildren(...prontos);
      lista.scrollTop = rolado;
    }
    um('.nota', coluna).hidden = pedidos.length > 0;
    um('h2 span', coluna).textContent = um(`[data-etapa="${id}"] b`, corpo).textContent = String(
      pedidos.length,
    );
  }
  const vivos = new Set(grupos.flatMap((g) => g.pedidos.map((p) => p.numero)));
  for (const numero of cartoes.keys()) if (!vivos.has(numero)) cartoes.delete(numero);
  const quadro = um('.pcolunas', corpo);
  if (quadro.dataset.vista) return;
  // abre no que há para fazer, e não nos cancelados
  const comPedido = grupos.filter((g) => g.pedidos.length);
  etapaVista ??= (comPedido.find((g) => ehEtapa(g.id)) ?? comPedido[0]).id;
  mostraColuna(quadro, grupos.some((g) => g.id == etapaVista) ? etapaVista : grupos[0].id);
}

const colunas = (quadro: HTMLElement) => todos('[data-coluna]', quadro);

/** A coluna que o dedo deixou no começo da tela. */
const maisPerto = (quadro: HTMLElement) =>
  colunas(quadro)
    .map((c) => ({ id: c.dataset.coluna!, falta: Math.abs(rolagemDa(quadro, c) - quadro.scrollLeft) }))
    .reduce((a, b) => (b.falta < a.falta ? b : a)).id;

function marcaAba(quadro: HTMLElement, id: string) {
  if (quadro.dataset.vista == id) return;
  quadro.dataset.vista = etapaVista = id;
  const abas = um('.pabas', quadro.parentElement!);
  todos('[data-etapa]', abas).forEach((x) => {
    marca(x, 'aria-pressed', x.dataset.etapa == id);
    if (x.dataset.etapa == id)
      abas.scrollTo({
        left: x.offsetLeft - (abas.clientWidth - x.clientWidth) / 2,
        behavior: comMovimento(),
      });
  });
}

const comMovimento = () => (menosMovimento ? 'auto' : 'smooth');

function mostraColuna(quadro: HTMLElement, id: string, devagar = false) {
  semEncaixe(quadro, devagar ? 600 : 60);
  quadro.scrollTo({
    left: rolagemDa(quadro, um(`[data-coluna="${id}"]`, quadro)),
    behavior: devagar ? comMovimento() : 'auto',
  });
  marcaAba(quadro, id);
}

/** Só o que já foi pago anda pela oficina. */
function podeAndar(cartao: HTMLElement) {
  const pedido = pedidoDoCartao(cartao);
  if (!pedido || viagens.has(pedido.numero)) return false;
  if (estaPago(pedido)) return true;
  mostraAviso(
    pedido.situacao == 'aguardando'
      ? 'Este pedido anda sozinho quando o pagamento chegar'
      : 'Pedido cancelado não muda de etapa',
  );
  return false;
}

/** A etapa embaixo do dedo: a aba, se ele foi até lá em cima, ou a coluna. */
function colunaEm(corpo: HTMLElement, x: number, y: number) {
  const dentro = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  };
  const aba = todos('[data-etapa]', corpo).find(dentro);
  if (aba) return aba.dataset.etapa!;
  const quadro = um('.pcolunas', corpo);
  const { top, bottom } = quadro.getBoundingClientRect();
  if (y < top || y > bottom + 40) return null;
  // no vão entre duas colunas, vale a mais perto
  return colunas(quadro)
    .map((c) => ({ id: c.dataset.coluna!, r: c.getBoundingClientRect() }))
    .map(({ id, r }) => ({ id, longe: Math.max(r.left - x, x - r.right, 0) }))
    .reduce((a, b) => (b.longe < a.longe ? b : a)).id;
}

function acende(corpo: HTMLElement, id: string | null) {
  // a coluna de onde o cartão saiu não acende: soltar nela é deixar como estava
  const deOnde = corpo.querySelector('.saiu')?.closest<HTMLElement>('[data-coluna]')?.dataset.coluna;
  const qual = ehEtapa(id) && id != deOnde ? id : null;
  todos('[data-etapa]', corpo).forEach((x) => x.classList.toggle('alvo', x.dataset.etapa == qual));
  const quadro = um('.pcolunas', corpo);
  for (const coluna of colunas(quadro)) {
    const aqui = coluna.dataset.coluna == qual;
    coluna.classList.toggle('alvo', aqui);
    // apontou para uma aba: a coluna dela aparece embaixo
    const [c, q] = [coluna.getBoundingClientRect(), quadro.getBoundingClientRect()];
    if (aqui && (c.right < q.left + 20 || c.left > q.right - 20))
      quadro.scrollTo({ left: rolagemDa(quadro, coluna), behavior: comMovimento() });
  }
}

function soltaPedido(corpo: HTMLElement, cartao: HTMLElement, id: string | null) {
  const pedido = pedidoDoCartao(cartao);
  if (pedido && estaPago(pedido) && ehEtapa(id) && id != etapaDoPedido(pedido).id) {
    guardaMemoria('sabe-arrastar', true);
    viagens.set(pedido.numero, id);
    void leva(pedido, id);
  } else if (id == 'cancelado') mostraAviso('Para cancelar, abra o pedido');
  // mesmo sem mudar nada: alguma coisa pode ter chegado enquanto o cartão estava no ar
  mostraPainel(corpo);
  const agora = cartao.closest<HTMLElement>('[data-coluna]');
  if (agora) marcaAba(um('.pcolunas', corpo), agora.dataset.coluna!);
}

/** O quadro, se ainda é ele que está na tela. */
function atualizaQuadro(coluna?: string) {
  const corpo = $('folha-corpo');
  const quadro = corpo.querySelector<HTMLElement>('.pcolunas');
  if (!quadro) return;
  mostraPainel(corpo);
  if (coluna && !arrastando()) mostraColuna(quadro, coluna, true);
}

/**
 * Leva o pedido até a etapa em que foi solto. O cartão já está lá: se não der certo, ele volta e a tela conta por quê.
 * `codigo` é só para desfazer, quando o rastreio já é conhecido.
 */
async function leva(pedido: Pedido, para: EtapaDoPedido, codigo?: string) {
  const { numero } = pedido;
  const de = etapaDoPedido(pedido).id;
  let chegou = false;
  try {
    let rastreio = codigo ?? '';
    if (!rastreio && passaPeloCorreio(pedido, para)) rastreio = await pedeCodigo(pedido);
    if (!rastreio && passaPeloCorreio(pedido, para)) return;
    if (COM_SERVIDOR) {
      let agora = de;
      // o banco aceita uma etapa por vez, e recusa se outra pessoa mexeu no meio
      for (const passo of caminhoAte(de, para)) {
        await mudaEtapaNoServidor(numero, agora, passo, rastreio);
        agora = passo;
      }
    } else trocaPedido(levaPedido(pedidoDe(numero) ?? pedido, para, Date.now(), rastreio));
    chegou = true;
  } catch (erro) {
    mostraAviso(recadoDe(erro));
    if (erro instanceof Falha && erro.status == 409) await buscaNoPainel(numero).catch(() => {});
  } finally {
    viagens.delete(numero);
    atualizaQuadro(chegou ? undefined : de);
  }
  if (!chegou || codigo != null) return;
  mostraAviso(`${numero}: ${etapaDoPedido(pedidoDe(numero)!).nome.toLowerCase()}`, 'Desfazer', () => {
    const este = pedidoDe(numero);
    // só desfaz se ninguém mexeu nele depois
    if (!este || viagens.has(numero) || etapaDoPedido(este).id != para) return;
    if (COM_SERVIDOR) {
      viagens.set(numero, de);
      void leva(este, de, este.rastreio);
    } else trocaPedido(pedido);
    atualizaQuadro(de);
  });
}

/** Pergunta o código de rastreio. Vazio = desistiu. */
function pedeCodigo(pedido: Pedido) {
  const caixa = document.createElement('dialog');
  caixa.className = 'pergunta';
  caixa.setAttribute('aria-labelledby', 'pergunta-do-codigo');
  caixa.innerHTML =
    `<form novalidate><h2 id="pergunta-do-codigo">Já postou o pedido ${pedido.numero}?</h2>` +
    '<label class="campo"><span>Código de rastreio</span>' +
    `<input value="${escapa(pedido.rastreio || (EM_TESTE ? codigoDeTeste(pedido) : ''))}" autocomplete="off" ` +
    'autocapitalize="characters" maxlength="40" aria-describedby="erro-do-codigo"><small id="erro-do-codigo" class="erro"></small></label>' +
    '<div><button type="button" class="leve">Ainda não</button><button class="cta">Já postei</button></div></form>';
  $('folha').append(caixa);
  caixa.showModal();
  const campo = um<HTMLInputElement>('input', caixa);
  return new Promise<string>((responde) => {
    const fecha = () => caixa.close();
    um('.leve', caixa).onclick = fecha;
    // o voltar do celular e o Esc fecham só a pergunta
    caixa.onkeydown = (e) => e.stopPropagation();
    addEventListener('hashchange', fecha);
    caixa.onsubmit = (e) => {
      e.preventDefault();
      const codigo = campo.value.trim();
      if (codigo) return caixa.close(codigo);
      escreveEm('erro-do-codigo', 'Escreva o código: é por ele que o cliente acompanha');
      marca(campo, 'aria-invalid', true);
      campo.focus();
    };
    caixa.onclose = () => {
      removeEventListener('hashchange', fecha);
      caixa.remove();
      responde(caixa.returnValue);
    };
  });
}

/** Roda uma ação que depende do servidor com o botão travado, e conta se não deu. */
export async function comOBotao(botao: HTMLButtonElement, acao: () => Promise<unknown>) {
  if (botao.disabled) return false;
  botao.disabled = true;
  try {
    await acao();
    return true;
  } catch (erro) {
    mostraAviso(recadoDe(erro));
    return false;
  } finally {
    botao.disabled = false;
  }
}

function ligaTestes() {
  const [por, apagar] = ['por-exemplos', 'apagar-pedidos'].map(
    (id) => document.getElementById(id) as HTMLButtonElement | null,
  );
  if (por) por.onclick = () => (COM_SERVIDOR ? comOBotao(por, poeExemplosNoServidor) : poeExemplos());
  if (!apagar) return;
  apagar.onclick = async () => {
    if (COM_SERVIDOR) {
      if (confirmaNoBotao(apagar) && (await comOBotao(apagar, apagaTestes)))
        mostraAviso('Pedidos de teste apagados');
      return;
    }
    const pedidos = todosOsPedidos();
    trocaPedidos([]);
    mostraAviso('Pedidos apagados', 'Desfazer', () => trocaPedidos([...pedidos, ...todosOsPedidos()]));
  };
}

function poeExemplos() {
  const HORA = 3600_000;
  const pedidos = [...todosOsPedidos()];
  for (const exemplo of PEDIDOS_DE_EXEMPLO) {
    let em = Date.now() - exemplo.horasAtras * HORA;
    const entrega = { ...ENTREGA_DE_EXEMPLO, nome: exemplo.nome };
    const envios = tabelaDeFrete(entrega.cep, exemplo.itens);
    const envio = envios.find((x) => x.id == exemplo.envio) ?? envios[0];
    let pedido = novoPedido(
      pedidos,
      { itens: exemplo.itens, pagamento: exemplo.pagamento, entrega, envio },
      precos(),
      em,
    );
    const passos = ETAPAS.findIndex((x) => x.id == exemplo.etapa);
    for (let i = 0; i < passos; i++)
      pedido = avancaPedido(
        pedido,
        (em += (exemplo.horasAtras * HORA) / (passos + 1)),
        codigoDeTeste(pedido),
      );
    pedidos.push({ ...pedido, exemplo: true });
  }
  trocaPedidos(pedidos);
}

export const codigoDeTeste = (pedido: Pedido) => `TESTE${pedido.numero}BR`;
