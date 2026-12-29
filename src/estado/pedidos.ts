import './catalogo';
import { guardaMemoria, leMemoria } from '../apoio/memoria';
import { Falha, pede } from '../apoio/servidor';
import { existeArte } from '../dados/artes';
import { envioGuardado } from '../dados/envio';
import { existeKit } from '../dados/kits';
import { COM_SERVIDOR } from '../dados/modo';
import { SEM_DADOS } from '../dados/sem-dados';
import type { Pedido } from '../tipos';

/** Sem servidor, os pedidos ficam só neste aparelho. */
const lePedidos = () =>
  leMemoria<Pedido[]>('pedidos', [])
    .filter((p) => p.itens.every((i) => existeArte(i.id) && (!i.kit || existeKit(i.kit))))
    .map((p) => ({ ...p, envio: envioGuardado(p.envio), entrega: { ...SEM_DADOS, ...p.entrega } }));

/** Sem servidor, todos. Com ele, os que o painel mostra a quem entrou. */
let pedidos: Pedido[] = COM_SERVIDOR ? [] : lePedidos();
/** Só com servidor: os abertos pelo link, do jeito que o cliente vê. */
let doLink: Pedido[] = [];
/** Só com servidor: os links dos pedidos feitos neste aparelho. */
let codigos: string[] = COM_SERVIDOR ? leMemoria<string[]>('meus-pedidos', []) : [];
const ouvintes: (() => void)[] = [];
const avisa = () => ouvintes.forEach((f) => f());

export const todosOsPedidos = () => pedidos;
/** Os que foram comprados neste aparelho. */
export const meusPedidos = () =>
  COM_SERVIDOR ? doLink.filter((p) => codigos.includes(p.codigo!)) : pedidos.filter((p) => !p.exemplo);
export const temPedidos = () => (COM_SERVIDOR ? codigos.length > 0 : meusPedidos().length > 0);
export const pedidoDe = (numero: number) => pedidos.find((p) => p.numero == numero);
/** O que vem depois de #pedido- no endereço: o código sorteado ou, sem servidor, o número. */
export const pedidoDoLink = (chave: string) =>
  COM_SERVIDOR ? doLink.find((p) => p.codigo == chave) : pedidoDe(Number(chave));
export const enderecoDoPedido = (p: Pedido) => 'pedido-' + (COM_SERVIDOR ? p.codigo : p.numero);
export const aoMudarPedidos = (ouvinte: () => void) => ouvintes.push(ouvinte);

const iguais = (a: unknown, b: unknown) => JSON.stringify(a) == JSON.stringify(b);
const comEste = (lista: Pedido[], novo: Pedido) =>
  [...lista.filter((p) => p.numero != novo.numero), novo].sort((a, b) => a.numero - b.numero);

/** Único jeito de mudar os pedidos: guarda no aparelho, se for lá que eles ficam, e avisa as telas. */
export function trocaPedidos(novos: Pedido[]) {
  // o servidor é perguntado o tempo todo e quase sempre responde o mesmo: aí nada se redesenha
  if (COM_SERVIDOR && iguais(novos, pedidos)) return;
  pedidos = novos;
  if (!COM_SERVIDOR) guardaMemoria('pedidos', novos);
  avisa();
}

export const trocaPedido = (novo: Pedido) => trocaPedidos(comEste(pedidos, novo));

/** Um pedido como o cliente vê, vindo do servidor. meu = foi feito neste aparelho. */
export function recebePedido(novo: Pedido, meu = false) {
  if (meu && !codigos.includes(novo.codigo!))
    guardaMemoria('meus-pedidos', (codigos = [...codigos, novo.codigo!]));
  const lista = comEste(doLink, novo);
  if (iguais(lista, doLink)) return;
  doLink = lista;
  avisa();
}

export const buscaPedido = async (codigo: string) => recebePedido(await pede<Pedido>('pedidos/' + codigo));

/** Os últimos bastam. O que não existe mais no servidor (um pedido de teste apagado) sai da lista. */
export async function buscaMeusPedidos() {
  const respostas = await Promise.allSettled(codigos.slice(-12).map(buscaPedido));
  const sumiram = codigos
    .slice(-12)
    .filter((_, i) => (respostas[i] as PromiseRejectedResult).reason?.status == 404);
  if (sumiram.length) {
    guardaMemoria('meus-pedidos', (codigos = codigos.filter((c) => !sumiram.includes(c))));
    avisa();
  }
  const falhou = respostas.find((r) => r.status == 'rejected' && (r.reason as Falha).status != 404);
  if (falhou) throw (falhou as PromiseRejectedResult).reason;
}

// o painel numa aba e o pedido na outra: o que muda em uma aparece na outra
addEventListener('storage', (e) => {
  if (e.key == 'pos-meus-pedidos' && COM_SERVIDOR) {
    codigos = leMemoria<string[]>('meus-pedidos', []);
    void buscaMeusPedidos().catch(() => {});
  }
  if (e.key != 'pos-pedidos' || COM_SERVIDOR) return;
  pedidos = lePedidos();
  avisa();
});
