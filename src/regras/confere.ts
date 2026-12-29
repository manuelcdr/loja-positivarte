import { arteDe, existeArte } from '../dados/artes';
import { existeKit, kitDe } from '../dados/kits';
import { SEM_DADOS } from '../dados/sem-dados';
import { aVenda } from './catalogo';
import { itemDaPeca, MAIOR_FRASE } from './sacola';
import type { Entrega, Escolha, ItemDaSacola } from '../tipos';

export const MAIOR_QUANTIDADE = 99;

/**
 * O que chega ao servidor pode ter sido escrito por qualquer um, não só pela loja.
 * Devolve os itens refeitos do zero, só com o que a loja conhece, ou null se algo não faz sentido.
 */
export function confereItens(vieram: unknown): ItemDaSacola[] | null {
  if (!Array.isArray(vieram) || !vieram.length || vieram.length > 50) return null;
  const itens = vieram.map(confereItem);
  return itens.every((i) => i != null) ? itens : null;
}

const frase = (x: unknown) => (typeof x == 'string' ? limpa(x) : '');
// sem os caracteres invisíveis, que quebrariam o arquivo da gravação
const limpa = (texto: string) => texto.replace(/[\p{Cc}\p{Cf}]/gu, (c) => (c == '\n' ? c : '')).trim();

function confereItem(veio: unknown): ItemDaSacola | null {
  const x = veio as Partial<ItemDaSacola> | null;
  if (typeof x != 'object' || !x) return null;
  const kit = x.kit;
  if (kit != null && !(typeof kit == 'string' && existeKit(kit))) return null;
  if (!kit && !(typeof x.id == 'string' && existeArte(x.id))) return null;
  const artes = kit ? kitDe(kit).artes : [x.id!];
  if (!artes.every((id) => aVenda(arteDe(id)))) return null;
  if (x.versao != 'par' && x.versao != 'cola') return null;
  if (!Number.isInteger(x.quantidade) || x.quantidade! < 1 || x.quantidade! > MAIOR_QUANTIDADE) return null;
  const escolha: Escolha = {
    id: artes[0],
    versao: x.versao,
    comFrase: x.comFrase === true,
    frase: frase(x.frase),
    letra: x.letra == 'del' ? 'del' : 'mao',
    caixa: x.caixa === true,
    efeito3d: x.efeito3d === true,
    acabamento: x.acabamento,
  };
  if (kit) {
    escolha.kit = kit;
    escolha.frases = Object.fromEntries(artes.map((id) => [id, frase(x.frases?.[id])]));
  }
  const frases = [escolha.frase, ...Object.values(escolha.frases ?? {})];
  if (frases.some((f) => f.length > MAIOR_FRASE)) return null;
  return { ...itemDaPeca(escolha), quantidade: x.quantidade! };
}

/** Só os campos que existem, como texto e de tamanho razoável. */
export function limpaEntrega(veio: unknown): Entrega {
  const x = (typeof veio == 'object' && veio ? veio : {}) as Record<string, unknown>;
  const campos = Object.keys(SEM_DADOS).map((campo) => {
    const valor = x[campo];
    return [campo, typeof valor == 'string' ? limpa(valor).replace(/\s+/g, ' ').slice(0, 120) : ''];
  });
  return Object.fromEntries(campos) as Entrega;
}
