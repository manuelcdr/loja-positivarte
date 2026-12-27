import './catalogo';
import { guardaMemoria, leMemoria } from '../apoio/memoria';
import { existeArte } from '../dados/artes';
import { existeKit } from '../dados/kits';
import type { Pedido } from '../tipos';

/** Ficam só neste aparelho: é um protótipo. No lugar deste arquivo entra o banco de dados. */
const lePedidos = () =>
  leMemoria<Pedido[]>('pedidos', []).filter((p) =>
    p.itens.every((i) => existeArte(i.id) && (!i.kit || existeKit(i.kit))),
  );

let pedidos = lePedidos();
const ouvintes: (() => void)[] = [];

export const todosOsPedidos = () => pedidos;
/** Os que foram comprados neste aparelho. Com contas de verdade, vira "os desta pessoa". */
export const meusPedidos = () => pedidos.filter((p) => !p.exemplo);
export const pedidoDe = (numero: number) => pedidos.find((p) => p.numero == numero);
export const aoMudarPedidos = (ouvinte: () => void) => ouvintes.push(ouvinte);

/** Único jeito de mudar os pedidos: guarda no aparelho e avisa as telas. */
export function trocaPedidos(novos: Pedido[]) {
  pedidos = novos;
  guardaMemoria('pedidos', novos);
  ouvintes.forEach((f) => f());
}

export const trocaPedido = (novo: Pedido) =>
  trocaPedidos(pedidos.map((p) => (p.numero == novo.numero ? novo : p)));

// o painel numa aba e o pedido na outra: o que muda em uma aparece na outra
addEventListener('storage', (e) => {
  if (e.key != 'pos-pedidos') return;
  pedidos = lePedidos();
  ouvintes.forEach((f) => f());
});
