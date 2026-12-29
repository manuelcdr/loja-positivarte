import { Falha, pede } from '../apoio/servidor';
import { COM_SERVIDOR } from '../dados/modo';
import { guardaNoAparelho, trocaAjustes } from './ajustes';
import { trocaPedido, trocaPedidos } from './pedidos';
import type { Ajustes, EtapaDoPedido, Pedido, Pessoa } from '../tipos';

/** Quem está no painel. undefined = ainda não perguntamos; null = ninguém entrou. */
let pessoa: Pessoa | null | undefined;
const ouvintes: (() => void)[] = [];

/** Sem servidor não há senha: quem tem o aparelho é o dono. */
export const quemEntrou = () => (COM_SERVIDOR ? pessoa : null);
export const ehDono = () => !COM_SERVIDOR || pessoa?.papel == 'dono';
export const aoMudarEntrada = (ouvinte: () => void) => ouvintes.push(ouvinte);

export function trocaEntrada(nova: Pessoa | null) {
  if (pessoa === nova) return;
  pessoa = nova;
  // no aparelho dividido, quem entra depois não pode ver o que o outro via
  if (!nova) trocaPedidos([]);
  ouvintes.forEach((f) => f());
}

/** Pede algo em nome de quem entrou. Se a entrada venceu, a tela de senha aparece sozinha. */
export async function noPainel<T>(caminho: string, corpo?: object) {
  try {
    return await pede<T>(caminho, corpo);
  } catch (erro) {
    if (erro instanceof Falha && (erro.status == 401 || (erro.codigo == 'sem-acesso' && caminho == 'eu')))
      trocaEntrada(null);
    throw erro;
  }
}

export const descobreQuemEntrou = async () => trocaEntrada(await noPainel<Pessoa>('eu'));
export const entraNoPainel = async (email: string, senha: string) =>
  trocaEntrada(await pede<Pessoa>('entrar', { email, senha }));
export const pedeSenhaNova = (email: string) => pede<{ recado: string }>('senha', { email });
export async function saiDoPainel() {
  await pede('sair', {});
  trocaEntrada(null);
}

export const buscaPainel = async () => trocaPedidos(await noPainel<Pedido[]>('painel/pedidos'));
const doPedido = async (numero: number, acao: string, corpo?: object) =>
  trocaPedido(await noPainel<Pedido>(`painel/pedidos/${numero}${acao}`, corpo));
export const buscaNoPainel = (numero: number) => doPedido(numero, '');
/** "de" protege do engano: se alguém já moveu o pedido, o servidor recusa e a tela se atualiza. */
export const mudaEtapaNoServidor = (numero: number, de: EtapaDoPedido, para: EtapaDoPedido, rastreio = '') =>
  doPedido(numero, '/etapa', { de, para, rastreio });
export const guardaNota = (numero: number, nota: string) => doPedido(numero, '/nota', { nota });
export const cancelaPedido = (numero: number) => doPedido(numero, '/cancelar', {});
export const buscaCarta = (numero: number, tipo: string) =>
  noPainel<{ assunto: string; html: string }>(`painel/pedidos/${numero}/carta/${tipo}`);
export const poeExemplosNoServidor = async () =>
  trocaPedidos(await noPainel<Pedido[]>('painel/exemplos', {}));
export async function apagaTestes() {
  await noPainel('painel/apagar-testes', {});
  await buscaPainel();
}

/** Preço ou material. nome e valor: src/regras/ajustes.ts */
export async function guardaAjuste(nome: string, valor: object | null) {
  if (!COM_SERVIDOR) return guardaNoAparelho(nome, valor);
  trocaAjustes(await noPainel<Ajustes>('painel/ajustes', { nome, valor }));
}

export interface Equipe {
  pessoas: (Pessoa & { id: string; eu: boolean })[];
  convites: (Pessoa & { vence: number })[];
}
export const buscaEquipe = () => noPainel<Equipe>('painel/equipe');
export const convida = (nova: Pessoa) => noPainel<{ link: string }>('painel/equipe', nova);
export const tiraPessoa = (id: string) => noPainel('painel/equipe/tirar', { pessoa: id });
export const desconvida = (email: string) => noPainel('painel/equipe/desconvidar', { email });
