import { guardaMemoria, leMemoria } from '../apoio/memoria';
import './catalogo';
import { arteDe, existeArte } from '../dados/artes';
import { aVenda } from '../regras/catalogo';
import { relevoAprovado } from './ajustes';
import { RELEVOS } from '../dados/relevos';
import { acabamentoDoPedido } from '../regras/relevo';
import { existeKit, kitDe } from '../dados/kits';
import { leSacolaAntiga } from './sacola-antiga';
import type { Filtro, ItemDaSacola, PecaAberta } from '../tipos';

/** Sem os itens e os relevos que saíram da loja. */
function leSacola() {
  const guardada = leMemoria<ItemDaSacola[] | null>('sacola', null) ?? leSacolaAntiga();
  return guardada
    .filter(
      (i) =>
        existeArte(i.id) &&
        (!i.kit || existeKit(i.kit)) &&
        (i.kit ? kitDe(i.kit).artes : [i.id]).every((id) => aVenda(arteDe(id))),
    )
    .map((i) => {
      if (!i.efeito3d) return i;
      // o relevo que deixou de ser oferecido sai do item
      if (!(i.kit ? kitDe(i.kit).artes : [i.id]).every(relevoAprovado)) return { ...i, efeito3d: false };
      return i.kit ? i : { ...i, acabamento: acabamentoDoPedido(RELEVOS[i.id], i.acabamento) };
    });
}

/** O estado da loja. Tudo o que o cliente escolheu está aqui, e as telas são desenhadas a partir disto. */
export const loja = {
  favoritas: leMemoria<string[]>('fav', []),
  sacola: leSacola(),
  filtro: { categoria: 'todas', busca: '', soReais: false, soFavoritas: false, umaPorVez: false } as Filtro,
  /** a peça aberta na tela; null na galeria */
  peca: null as PecaAberta | null,
  /** posição na sacola do item que está sendo editado; -1 = peça nova */
  editando: -1,
};

const ouvintes: (() => void)[] = [];

/** Avisa quando a sacola ou as favoritas mudam. Quem mostra esses dados se registra aqui e se redesenha sozinho. */
export const aoMudar = (ouvinte: () => void) => ouvintes.push(ouvinte);

/** Único jeito de mudar a sacola: guarda no aparelho e avisa as telas. */
export function trocaSacola(sacola: ItemDaSacola[]) {
  loja.sacola = sacola;
  guardaMemoria('sacola', sacola);
  ouvintes.forEach((f) => f());
}

export function trocaFavoritas(favoritas: string[]) {
  loja.favoritas = favoritas;
  guardaMemoria('fav', favoritas);
  ouvintes.forEach((f) => f());
}

/** O kit da peça aberta, ou null se for uma placa só. */
export const kitAberto = () => (loja.peca?.kit ? kitDe(loja.peca.kit) : null);

/** A peça aberta. Use só onde já se sabe que há uma aberta; para perguntar se há, use loja.peca. */
export function atual(): PecaAberta {
  if (!loja.peca) throw new Error('Nenhuma peça aberta');
  return loja.peca;
}
