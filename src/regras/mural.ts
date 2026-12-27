import type { Acabamento, Arte, Relevo } from '../tipos';

/** De cada 5 placas seguidas, 2 aparecem com o efeito 3D. Quais delas, é o sorteio que diz. */
const PLACAS_POR_RODADA = 5;
const COM_EFEITO_POR_RODADA = 2;

export interface Mural {
  /** ids, na ordem em que as placas aparecem */
  ordem: string[];
  /** as que aparecem com o efeito 3D. O acabamento só existe nas de acrílico */
  com3d: Map<string, Acabamento | undefined>;
}

export function embaralha<T>(lista: readonly T[], sorteio = Math.random): T[] {
  const nova = [...lista];
  for (let i = nova.length - 1; i > 0; i--) {
    const j = Math.floor(sorteio() * (i + 1));
    [nova[i], nova[j]] = [nova[j], nova[i]];
  }
  return nova;
}

/**
 * O que vai entre as placas: um diferencial da loja, um convite ou enfeite, e assim por diante.
 * Alternar é o que impede dois avisos sobre o produto de aparecerem juntos e virarem propaganda.
 */
export function alternaDetalhes<T>(
  diferenciais: readonly T[],
  convites: readonly T[],
  enfeites: readonly T[],
  sorteio = Math.random,
): T[] {
  const avisos = embaralha(diferenciais, sorteio);
  const respiros = embaralha(
    [...convites, ...embaralha(enfeites, sorteio).slice(0, Math.max(0, avisos.length - convites.length))],
    sorteio,
  );
  return respiros.flatMap((r, i) => (avisos[i] ? [r, avisos[i]] : [r]));
}

/**
 * Sorteia a ordem das placas e quais mostram o efeito 3D.
 * É um acaso com medida: sorteio puro junta as horizontais e deixa telas inteiras sem nenhum relevo.
 */
export function sorteiaMural(
  artes: Arte[],
  relevos: Record<string, Relevo | undefined>,
  sorteio = Math.random,
): Mural {
  const deitadas = embaralha(
    artes.filter((a) => a.deitada),
    sorteio,
  );
  const ordem = embaralha(
    artes.filter((a) => !a.deitada),
    sorteio,
  ).map((a) => a.id);
  // cada horizontal cai num pedaço só dela, e nunca antes de 3 em pé
  const pedaco = ordem.length / deitadas.length;
  deitadas
    .map((a, i) => ({ id: a.id, onde: Math.floor(i * pedaco + 3 + sorteio() * Math.max(0, pedaco - 3)) }))
    .reverse()
    .forEach(({ id, onde }) => ordem.splice(onde, 0, id));

  const com3d: Mural['com3d'] = new Map();
  for (let i = 0; i < ordem.length; i += PLACAS_POR_RODADA) {
    const podem = ordem.slice(i, i + PLACAS_POR_RODADA).filter((id) => relevos[id]);
    for (const id of embaralha(podem, sorteio).slice(0, COM_EFEITO_POR_RODADA))
      com3d.set(id, embaralha(relevos[id]!.acabamentos ?? [], sorteio)[0]);
  }
  return { ordem, com3d };
}
