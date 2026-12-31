import { $, escapa, escreveEm, todos } from '../apoio/dom';
import { vaiPara, volta } from '../apoio/endereco';
import { Falha, recadoDe } from '../apoio/servidor';
import { PAGINAS } from '../dados/paginas';
import { COM_SERVIDOR } from '../dados/modo';
import {
  aoMudarEntrada,
  buscaNoPainel,
  buscaPainel,
  descobreQuemEntrou,
  ehDono,
  quemEntrou,
} from '../estado/equipe';
import {
  aoMudarPedidos,
  buscaMeusPedidos,
  buscaPedido,
  meusPedidos,
  pedidoDe,
  pedidoDoLink,
  todosOsPedidos,
} from '../estado/pedidos';
import { buscaAjustes } from '../estado/ajustes';
import { buscaCupons } from '../estado/cupons';
import { loja } from '../estado/loja';
import { mostraAcompanhar } from './acompanhar';
import { mostraComprar } from './comprar';
import { mostraConta, mostraMeusPedidos } from './conta';
import { mostraConvite, mostraEntrar } from './entrar';
import { mostraCupom, mostraCupons } from './cupons';
import { mostraEquipe } from './equipe';
import { mostraMateriais } from './materiais';
import { mostraNovaPeca } from './nova-peca';
import { mostraPagina } from './paginas';
import { mostraPedidoNoPainel } from './painel';
import { mostraEdicao, mostraPecas } from './pecas';
import { mostraPrecoDaPeca, mostraPrecos } from './precos';
import { mostraPainel } from './quadro';
import { mostraTeste } from './teste-de-relevo';
import type { Pedido } from '../tipos';

interface Folha {
  titulo: string;
  /** para onde o voltar leva quem chegou direto por um link */
  acima: string;
  mostra: (corpo: HTMLElement) => void;
  /** o que redesenhar quando um pedido muda. A de comprar não tem: apagaria o que a pessoa está escrevendo */
  renova?: (corpo: HTMLElement) => void;
  /** do que a tela fala. Se isto continua igual, não há o que redesenhar */
  assunto?: () => unknown;
  /** com servidor: pergunta de novo a cada tantos segundos, enquanto a tela está aberta */
  busca?: () => Promise<unknown>;
  cada?: number;
  /** já dá para mostrar, ou ainda precisa esperar a primeira resposta? */
  pronta?: boolean;
}

/** O pedido visto por quem comprou. Quem está pagando espera a confirmação de olho na tela: pergunta mais vezes. */
function folhaDoPedido(chave: string): Folha {
  const pedido = pedidoDoLink(chave);
  const mostra = (corpo: HTMLElement) => mostraAcompanhar(corpo, pedido);
  const folha: Folha = {
    titulo: pedido || !COM_SERVIDOR ? 'Pedido ' + (pedido?.numero ?? chave) : 'Seu pedido',
    acima: 'conta',
    mostra,
    renova: mostra,
    assunto: () => pedidoDoLink(chave),
  };
  if (!COM_SERVIDOR) return folha;
  const cada = pedido?.situacao == 'aguardando' ? 4 : 30;
  return { ...folha, busca: () => buscaPedido(chave), cada, pronta: !!pedido };
}

function folhaDoPedidoNoPainel(numero: number, pedido?: Pedido): Folha {
  const mostra = (corpo: HTMLElement) =>
    pedido ? mostraPedidoNoPainel(corpo, pedido) : mostraRecado(corpo, 'Não achamos esse pedido', '');
  const folha: Folha = {
    titulo: 'Pedido ' + numero,
    acima: 'painel',
    mostra,
    renova: mostra,
    assunto: () => pedidoDe(numero),
  };
  return COM_SERVIDOR ? { ...folha, busca: () => buscaNoPainel(numero), cada: 30, pronta: !!pedido } : folha;
}

const AREAS_DO_PAINEL = ['painel', 'pecas', 'precos', 'cupons', 'materiais', 'equipe'];

/** As telas de quem cuida da loja. Com servidor, só depois da senha. */
function folhaDaOficina(tela: string, resto: string[]): Folha {
  const [parte, ...id] = resto;
  if (COM_SERVIDOR && quemEntrou() === undefined)
    return { titulo: 'Painel', acima: '', mostra: () => {}, busca: descobreQuemEntrou, pronta: false };
  if (COM_SERVIDOR && !quemEntrou()) return { titulo: 'Painel', acima: '', mostra: mostraEntrar };
  const numero = Number(parte);
  if (tela == 'painel' && numero && (COM_SERVIDOR || pedidoDe(numero)))
    return folhaDoPedidoNoPainel(numero, pedidoDe(numero));
  if (tela == 'equipe' && COM_SERVIDOR && ehDono())
    return { titulo: 'Equipe', acima: 'painel', mostra: mostraEquipe };
  if ((tela == 'precos' || tela == 'materiais') && ehDono()) {
    // sempre os de agora: outra pessoa pode ter mudado desde que esta página abriu
    const deAgora = COM_SERVIDOR ? { busca: buscaAjustes, pronta: false } : {};
    if (tela == 'materiais')
      return { titulo: 'Materiais', acima: 'painel', mostra: mostraMateriais, ...deAgora };
    if (!parte) return { titulo: 'Preços', acima: 'painel', mostra: mostraPrecos, ...deAgora };
    const mostra = (corpo: HTMLElement) => mostraPrecoDaPeca(corpo, resto.join('-'));
    return { titulo: 'Preço da peça', acima: 'precos', mostra, ...deAgora };
  }
  if (tela == 'cupons' && ehDono()) {
    const deAgora = COM_SERVIDOR ? { busca: buscaCupons, pronta: false } : {};
    if (parte == 'novo')
      return { titulo: 'Novo cupom', acima: 'cupons', mostra: (corpo) => mostraCupom(corpo) };
    if (parte == 'editar')
      return { titulo: 'Cupom', acima: 'cupons', mostra: (corpo) => mostraCupom(corpo, id[0]), ...deAgora };
    return { titulo: 'Cupons', acima: 'painel', mostra: mostraCupons, ...deAgora };
  }
  if (tela == 'pecas' && ehDono()) {
    if (parte == 'nova') return { titulo: 'Nova peça', acima: 'pecas', mostra: mostraNovaPeca };
    if (parte == 'editar') {
      const mostra = (corpo: HTMLElement) => mostraEdicao(corpo, id.join('-'));
      return { titulo: 'Editar peça', acima: 'pecas', mostra };
    }
    if (parte == 'teste') {
      const mostra = (corpo: HTMLElement) => mostraTeste(corpo, id.join('-'));
      return { titulo: 'Teste de relevo', acima: 'pecas-editar-' + id.slice(0, -2).join('-'), mostra };
    }
    return { titulo: 'Peças', acima: '', mostra: mostraPecas };
  }
  const folha: Folha = {
    titulo: 'Pedidos',
    acima: '',
    mostra: mostraPainel,
    renova: mostraPainel,
    assunto: todosOsPedidos,
  };
  return COM_SERVIDOR
    ? { ...folha, busca: buscaPainel, cada: 30, pronta: todosOsPedidos().length > 0 }
    : folha;
}

/** As telas de página inteira que não são a loja: finalizar a compra, a conta, acompanhar o pedido e o painel. */
function folhaDoEndereco(): Folha | null {
  const [tela, ...resto] = location.hash.slice(1).split('-');
  if (tela == 'comprar') return { titulo: 'Finalizar compra', acima: '', mostra: mostraComprar };
  if (tela == 'conta') {
    const folha: Folha = {
      titulo: 'Minha conta',
      acima: '',
      mostra: mostraConta,
      renova: mostraMeusPedidos,
      assunto: meusPedidos,
    };
    return COM_SERVIDOR ? { ...folha, busca: buscaMeusPedidos, cada: 60, pronta: true } : folha;
  }
  if (tela == 'pedido') return folhaDoPedido(resto[0] ?? '');
  if (AREAS_DO_PAINEL.includes(tela)) return folhaDaOficina(tela, resto);
  if (tela == 'convite' && COM_SERVIDOR)
    return { titulo: 'Convite', acima: '', mostra: (corpo) => void mostraConvite(corpo, resto[0] ?? '') };
  const pagina = PAGINAS.find((p) => p.id == tela);
  if (pagina) return { titulo: pagina.titulo, acima: '', mostra: (corpo) => mostraPagina(corpo, pagina) };
  return null;
}

let aberta: Folha | null = null;
let desenhado = '';
/** Muda a cada tela aberta: uma resposta que chega atrasada não mexe na tela seguinte. */
let vez = 0;
let relogio = 0;

const assuntoDe = (folha: Folha) => JSON.stringify(folha.assunto?.()) ?? '';

function mostraRecado(corpo: HTMLElement, titulo: string, texto: string, botao = '', acao = () => {}) {
  corpo.innerHTML =
    `<div class="fvazia"><h2>${titulo}</h2><p>${escapa(texto)}</p>` +
    `${botao ? `<button class="cta" id="recado-botao">${botao}</button>` : ''}</div>`;
  if (botao) $('recado-botao').onclick = acao;
}

export function mostraFolha() {
  aberta = folhaDoEndereco();
  vez++;
  clearTimeout(relogio);
  const folha = $('folha');
  if (!aberta) {
    if (folha.hidden) return;
    folha.hidden = true;
    $('folha-corpo').innerHTML = '';
    if (!loja.peca) document.body.style.overflow = '';
    return;
  }
  // um "Desfazer" da tela anterior não pode sobrar nesta
  $('aviso').hidden = true;
  folha.hidden = false;
  document.body.style.overflow = 'hidden';
  escreveEm('folha-titulo', aberta.titulo);
  if (aberta.pronta === false)
    $('folha-corpo').innerHTML = '<div class="fvazia" id="buscando"><p>Buscando...</p></div>';
  else desenha(aberta.mostra);
  folha.scrollTop = 0;
  $('folha-titulo').focus({ preventScroll: true });
  void pergunta();
}

function desenha(como: (corpo: HTMLElement) => void) {
  desenhado = assuntoDe(aberta!);
  como($('folha-corpo'));
}

/** Pergunta ao servidor como está e marca a próxima vez. */
async function pergunta() {
  clearTimeout(relogio);
  if (!aberta?.busca || document.hidden) return;
  const desta = vez;
  let falha: unknown;
  try {
    await aberta.busca();
  } catch (erro) {
    falha = erro;
  }
  if (desta != vez || !aberta) return;
  // era a primeira resposta, e nada mudou para a tela se desenhar sozinha: um painel vazio, por exemplo
  if (document.getElementById('buscando')) {
    if (falha && !(falha instanceof Falha && falha.status == 404))
      mostraRecado(
        $('folha-corpo'),
        'Não deu para abrir agora',
        recadoDe(falha),
        'Tentar de novo',
        mostraFolha,
      );
    else {
      escreveEm('folha-titulo', aberta.titulo);
      desenha(aberta.mostra);
    }
  }
  if (aberta.cada) relogio = setTimeout(pergunta, aberta.cada * 1000);
}

/** Redesenha sem apagar o que a pessoa está escrevendo. */
function redesenha() {
  if (!aberta?.renova) return;
  const nova = folhaDoEndereco();
  if (!nova?.renova) return;
  aberta = nova;
  // no meio da primeira busca de um pedido: espera o dado desta tela, não o de outra
  if (nova.pronta === false || assuntoDe(nova) == desenhado) return;
  const escritos = todos<HTMLInputElement>('#folha-corpo input[id]').filter((x) => x.value != x.defaultValue);
  const foco = document.activeElement?.id;
  escreveEm('folha-titulo', nova.titulo);
  desenha(nova.renova);
  for (const { id, value } of escritos) {
    const campo = document.getElementById(id) as HTMLInputElement | null;
    if (campo) campo.value = value;
  }
  if (foco && document.activeElement?.id != foco)
    document.getElementById(foco)?.focus({ preventScroll: true });
}

export function ligaFolha() {
  addEventListener('hashchange', mostraFolha);
  aoMudarPedidos(redesenha);
  aoMudarEntrada(() => {
    if (AREAS_DO_PAINEL.includes(location.hash.slice(1).split('-')[0])) mostraFolha();
  });
  document.addEventListener('visibilitychange', () => void pergunta());
  $('abrir-conta').onclick = () => vaiPara('conta');
  $('folha-voltar').onclick = () => aberta && volta(aberta.acima);
}
