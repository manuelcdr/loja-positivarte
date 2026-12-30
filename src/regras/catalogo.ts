import { jeitosDe, jeitosPossiveis } from './relevo';
import type { Arte, Catalogo, Relevo, Sentimento } from '../tipos';

/** O catálogo de base, mais as peças novas, com as edições por cima. Peça repetida vale a de base. */
export function montaCatalogo(base: readonly Arte[], { pecas, mudancas }: Catalogo): Arte[] {
  const ids = new Set(base.map((a) => a.id));
  return [...base, ...pecas.filter((a) => !ids.has(a.id))].map((arte) => {
    const { acabamentos: _, ...mudanca } = mudancas[arte.id] ?? {};
    return { ...arte, ...mudanca };
  });
}

/** Os acabamentos mudados no catálogo do site. O que os arquivos da peça não permitem fica de fora. */
export function mudaAcabamentos(relevos: Record<string, Relevo>, { mudancas }: Catalogo) {
  for (const [id, { acabamentos }] of Object.entries(mudancas)) {
    const relevo = relevos[id];
    if (!relevo || !acabamentos?.length) continue;
    const possiveis = jeitosPossiveis(relevo);
    if (acabamentos.every((a) => possiveis.includes(a)) && String(acabamentos) != String(jeitosDe(relevo)))
      relevos[id] = { ...relevo, acabamentos };
  }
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
