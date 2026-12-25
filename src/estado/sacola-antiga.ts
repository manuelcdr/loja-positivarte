import { leMemoria } from '../apoio/memoria';
import type { ItemDaSacola, Letra, Versao } from '../tipos';

/** Como a sacola era guardada até dezembro de 2026. */
interface ItemAntigo {
  id: string;
  kit?: string;
  ver: Versao;
  on: boolean;
  msg: string;
  let: Letra;
  cx: boolean;
  d3?: boolean;
  msgs?: Record<string, string>;
  n: number;
}

/** Quem já tinha uma sacola no aparelho não perde nada. Pode sair quando a loja for lançada. */
export const leSacolaAntiga = (): ItemDaSacola[] =>
  leMemoria<ItemAntigo[]>('sac', []).map((i) => ({
    id: i.id,
    versao: i.ver,
    comFrase: i.on,
    frase: i.msg,
    letra: i.let,
    caixa: i.cx,
    efeito3d: !!i.d3,
    quantidade: i.n,
    ...(i.kit ? { kit: i.kit, frases: i.msgs ?? {} } : {}),
  }));
