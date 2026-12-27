import { $, escreveEm } from '../apoio/dom';
import { vaiPara, volta } from '../apoio/endereco';
import { aoMudarPedidos, pedidoDe } from '../estado/pedidos';
import { loja } from '../estado/loja';
import { mostraAcompanhar } from './acompanhar';
import { mostraComprar } from './comprar';
import { mostraConta, mostraMeusPedidos } from './conta';
import { mostraNovaPeca } from './nova-peca';
import { mostraPainel, mostraPedidoNoPainel } from './painel';
import { mostraEdicao, mostraPecas } from './pecas';

interface Folha {
  titulo: string;
  /** para onde o voltar leva quem chegou direto por um link */
  acima: string;
  mostra: (corpo: HTMLElement) => void;
  /** o que redesenhar quando um pedido muda. A de comprar não tem: apagaria o que a pessoa está escrevendo */
  renova?: (corpo: HTMLElement) => void;
}

/** As telas de página inteira que não são a loja: finalizar a compra, a conta, acompanhar o pedido e o painel. */
function folhaDoEndereco(): Folha | null {
  const [tela, numero, ...resto] = location.hash.slice(1).split('-');
  const pedido = pedidoDe(Number(numero));
  if (tela == 'comprar') return { titulo: 'Finalizar compra', acima: '', mostra: mostraComprar };
  if (tela == 'conta')
    return { titulo: 'Minha conta', acima: '', mostra: mostraConta, renova: mostraMeusPedidos };
  if (tela == 'pedido') {
    const mostra = (corpo: HTMLElement) => mostraAcompanhar(corpo, pedido);
    return { titulo: 'Pedido ' + (numero ?? ''), acima: 'conta', mostra, renova: mostra };
  }
  if (tela == 'painel' && pedido) {
    const mostra = (corpo: HTMLElement) => mostraPedidoNoPainel(corpo, pedido);
    return { titulo: 'Pedido ' + numero, acima: 'painel', mostra, renova: mostra };
  }
  if (tela == 'painel') return { titulo: 'Pedidos', acima: '', mostra: mostraPainel, renova: mostraPainel };
  if (tela == 'pecas' && numero == 'nova')
    return { titulo: 'Nova peça', acima: 'pecas', mostra: mostraNovaPeca };
  if (tela == 'pecas' && numero == 'editar') {
    const mostra = (corpo: HTMLElement) => mostraEdicao(corpo, resto.join('-'));
    return { titulo: 'Editar peça', acima: 'pecas', mostra };
  }
  if (tela == 'pecas') return { titulo: 'Peças', acima: '', mostra: mostraPecas };
  return null;
}

let aberta: Folha | null = null;

export function mostraFolha() {
  aberta = folhaDoEndereco();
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
  aberta.mostra($('folha-corpo'));
  folha.scrollTop = 0;
  $('folha-titulo').focus({ preventScroll: true });
}

export function ligaFolha() {
  addEventListener('hashchange', mostraFolha);
  aoMudarPedidos(() => {
    if (!aberta?.renova) return;
    aberta = folhaDoEndereco();
    aberta?.renova?.($('folha-corpo'));
  });
  $('abrir-conta').onclick = () => vaiPara('conta');
  $('folha-voltar').onclick = () => aberta && volta(aberta.acima);
}
