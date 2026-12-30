import { MATERIAIS } from '../dados/materiais';
import { RELEVOS } from '../dados/relevos';
import { confereRelevo } from './relevo';
import { conferePadrao, confereProprio, montaTabela, pecaDoEndereco } from './tabela-de-precos';
import type { Ajustes } from '../tipos';

/**
 * O que o dono muda no painel, como fica guardado: uma linha por assunto, para duas mudanças ao mesmo tempo
 * não apagarem uma à outra. "padrao" são os preços da loja; "placa-sonho" ou "kit-elementos", o preço próprio
 * da peça; "falta-dourado", o material que acabou; "relevo-sonho", como o relevo da peça pode vir.
 */
export type Linhas = Record<string, unknown>;

const FALTA = 'falta-';
export const linhaDoMaterial = (id: string) => FALTA + id;
const RELEVO = 'relevo-';
export const linhaDoRelevo = (id: string) => RELEVO + id;

export function montaAjustes(linhas: Linhas): Ajustes {
  return {
    precos: montaTabela(linhas),
    emFalta: MATERIAIS.map((m) => m.id).filter((id) => linhas[FALTA + id] != null),
    relevos: Object.fromEntries(
      Object.keys(RELEVOS).flatMap((id) => {
        const guardado = linhas[RELEVO + id];
        const valor = guardado && confereRelevo(RELEVOS[id], guardado).valor;
        return valor ? [[id, valor]] : [];
      }),
    ),
  };
}

export interface Mudanca {
  /** o que guardar. null = apagar a linha, e volta o de sempre */
  valor: object | null;
  /** pelo nome do campo. Vazio = pode guardar */
  erros: Record<string, string>;
}

/** Confere uma mudança vinda do painel. null = não existe esse ajuste. */
export function confereMudanca(nome: string, veio: unknown): Mudanca | null {
  if (nome == 'padrao') {
    const { padrao, faixas, pix, erros } = conferePadrao(veio);
    return { valor: { ...padrao, faixas, pix }, erros };
  }
  if (MATERIAIS.some((m) => FALTA + m.id == nome)) return { valor: veio == null ? null : {}, erros: {} };
  if (nome.startsWith(RELEVO)) {
    const id = nome.slice(RELEVO.length);
    return Object.hasOwn(RELEVOS, id) ? confereRelevo(RELEVOS[id], veio) : null;
  }
  if (!pecaDoEndereco(nome)) return null;
  const { proprio, erros } = confereProprio(veio);
  return { valor: Object.keys(proprio).length ? proprio : null, erros };
}
