import { $, escreveEm } from '../apoio/dom';
import { volta } from '../apoio/endereco';
import { aoMudarPedidos, pedidoDe } from '../estado/pedidos';
import { loja } from '../estado/loja';
import { mostraAcompanhar } from './acompanhar';
import { mostraComprar } from './comprar';
import { mostraPainel, mostraPedidoNoPainel } from './painel';

interface Folha {
  titulo: string;
  /** para onde o voltar leva quem chegou direto por um link */
  acima: string;
  mostra: (corpo: HTMLElement) => void;
  /** redesenha quando um pedido muda. A de comprar não: apagaria o que a pessoa está escrevendo */
  viva: boolean;
}

/** As telas de página inteira que não são a loja: finalizar a compra, acompanhar o pedido e o painel. */
function folhaDoEndereco(): Folha | null {
  const [tela, numero] = location.hash.slice(1).split('-');
  const pedido = pedidoDe(Number(numero));
  if (tela == 'comprar') return { titulo: 'Finalizar compra', acima: '', mostra: mostraComprar, viva: false };
  if (tela == 'pedido')
    return {
      titulo: 'Pedido ' + (numero ?? ''),
      acima: '',
      mostra: (corpo) => mostraAcompanhar(corpo, pedido),
      viva: true,
    };
  if (tela == 'painel' && pedido)
    return {
      titulo: 'Pedido ' + numero,
      acima: 'painel',
      mostra: (corpo) => mostraPedidoNoPainel(corpo, pedido),
      viva: true,
    };
  if (tela == 'painel') return { titulo: 'Pedidos', acima: '', mostra: mostraPainel, viva: true };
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
    if (!aberta?.viva) return;
    aberta = folhaDoEndereco();
    aberta?.mostra($('folha-corpo'));
  });
  $('folha-voltar').onclick = () => aberta && volta(aberta.acima);
}
