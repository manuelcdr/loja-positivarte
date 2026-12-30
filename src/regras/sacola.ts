import { acabamentoDe } from '../dados/acabamentos';
import { kitDe } from '../dados/kits';
import { RELEVOS } from '../dados/relevos';
import { quantasFrases } from './preco';
import { acabamentoDoPedido } from './relevo';
import type { Escolha, ItemDaSacola } from '../tipos';

/** Mais que isso não cabe no verso. É o mesmo limite do campo, no index.html. */
export const MAIOR_FRASE = 90;

/**
 * O que vai para a sacola: só o que vale para o pedido, sem frase vazia nem efeito 3D em placa que não tem.
 * Se a loja oferece este relevo hoje, quem diz é faltaNoItem, com os ajustes do painel.
 */
export function itemDaPeca(escolha: Escolha): Escolha {
  const artes = escolha.kit ? kitDe(escolha.kit).artes : [escolha.id];
  const comFrase = quantasFrases(escolha) > 0;
  const item: Escolha = {
    id: artes[0],
    versao: escolha.versao,
    comFrase: comFrase,
    frase: comFrase && !escolha.kit ? escolha.frase.trim() : '',
    letra: escolha.letra,
    caixa: escolha.caixa,
    efeito3d: escolha.efeito3d && artes.every((id) => !!RELEVOS[id]),
  };
  if (!escolha.kit) {
    // sempre por escrito: o que a loja mostra primeiro pode mudar, e o pedido não
    if (item.efeito3d) item.acabamento = acabamentoDoPedido(RELEVOS[item.id], escolha.acabamento);
    return item;
  }
  // na ordem das placas do kit, não na ordem em que a pessoa escreveu
  const escritas = artes.flatMap((id) => {
    const frase = escolha.frases?.[id]?.trim();
    return frase ? [[id, frase]] : [];
  });
  return { ...item, kit: escolha.kit, frases: comFrase ? Object.fromEntries(escritas) : {} };
}

/** O que foi escolhido, numa frase: na sacola, no pedido e no painel. */
export function escolhasDoItem(item: Escolha) {
  const material =
    item.acabamento == 'mdf'
      ? ' em MDF'
      : item.acabamento == 'acetato'
        ? ' em acetato'
        : item.acabamento
          ? ' em acrílico ' + acabamentoDe(item.acabamento).nome.toLowerCase()
          : '';
  return (
    (item.kit ? kitDe(item.kit).artes.length + ' placas. ' : '') +
    (item.versao == 'par' ? 'Mesa e parede' : 'Só colar') +
    (item.efeito3d ? ', com efeito 3D' : '') +
    material +
    (item.caixa ? ', com caixa de presente' : '')
  );
}

/** Sacolas de antes desta escolha não têm acabamento: valem como a peça foi cadastrada. */
const acabamentoDoItem = (item: Escolha) =>
  item.efeito3d && RELEVOS[item.id] ? acabamentoDoPedido(RELEVOS[item.id], item.acabamento) : undefined;

/** Dois itens iguais em tudo, menos na quantidade. Sacolas antigas podem não ter o campo do efeito 3D. */
function mesmoItem(a: Escolha, b: Escolha) {
  const campos = ['kit', 'id', 'versao', 'comFrase', 'frase', 'letra', 'caixa', 'frases'] as const;
  return (
    !!a.efeito3d == !!b.efeito3d &&
    acabamentoDoItem(a) == acabamentoDoItem(b) &&
    campos.every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]))
  );
}

/** Soma na quantidade se já houver um igual; se não, entra no começo da lista. */
export function juntaItem(sacola: ItemDaSacola[], item: Escolha): ItemDaSacola[] {
  const i = sacola.findIndex((x) => mesmoItem(x, item));
  return i >= 0 ? mudaQuantidade(sacola, i, +1) : [{ ...item, quantidade: 1 }, ...sacola];
}

/** Põe os itens de um pedido antigo na sacola de agora, somando aos que já estiverem nela. */
export const compraDeNovo = (sacola: ItemDaSacola[], itens: ItemDaSacola[]) =>
  itens.reduceRight(
    (soma, { quantidade, ...item }) =>
      Array.from({ length: quantidade }).reduce<ItemDaSacola[]>((s) => juntaItem(s, item), soma),
    sacola,
  );

export const mudaQuantidade = (sacola: ItemDaSacola[], i: number, soma: number) =>
  sacola.map((item, j) => (j == i ? { ...item, quantidade: item.quantidade + soma } : item));
