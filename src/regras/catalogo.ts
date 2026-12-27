import type { Arte, Catalogo, Relevo, Sentimento } from '../tipos';

/** O catálogo de base, mais as peças novas, com as edições por cima. Peça repetida vale a de base. */
export function montaCatalogo(base: readonly Arte[], { pecas, mudancas }: Catalogo): Arte[] {
  const ids = new Set(base.map((a) => a.id));
  return [...base, ...pecas.filter((a) => !ids.has(a.id))].map((arte) => {
    const { acabamentos: _, ...mudanca } = mudancas[arte.id] ?? {};
    return { ...arte, ...mudanca };
  });
}

/** Os acabamentos escolhidos na edição, só nas peças que já têm mais de um jeito de fazer. */
export function mudaAcabamentos(relevos: Record<string, Relevo>, { mudancas }: Catalogo) {
  for (const [id, { acabamentos }] of Object.entries(mudancas))
    if (acabamentos?.length && relevos[id]?.acabamentos) relevos[id] = { ...relevos[id], acabamentos };
  return relevos;
}

/** Todos os temas da peça, com o principal primeiro. */
export const temasDa = (arte: Pick<Arte, 'sentimento' | 'tambem'>): Sentimento[] => [
  arte.sentimento,
  ...(arte.tambem ?? []).filter((t) => t != arte.sentimento),
];

export const aVenda = (arte: Arte) => !arte.situacao || arte.situacao == 'no-ar';

/** Um id curto e sem acento a partir da frase, que não repita nenhum dos que já existem. */
export function idDaFrase(frase: string, usados: readonly string[]) {
  const base =
    frase
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .split(/[^a-z0-9]+/)
      .filter((p) => p.length > 2)
      .slice(0, 3)
      .join('-') || 'peca';
  let id = base;
  for (let n = 2; usados.includes(id); n++) id = `${base}-${n}`;
  return id;
}
