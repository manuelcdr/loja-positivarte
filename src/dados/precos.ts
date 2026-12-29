import type { TabelaDePrecos } from '../tipos';

/**
 * Os preços com que a loja nasce. Depois disso, quem manda é a área Preços do painel (#precos).
 * Não mude aqui: os pedidos feitos antes daquela área existir são lidos com estes valores.
 */
export const PRECOS_DE_FABRICA: TabelaDePrecos = {
  /** somando: 20 só colar, 40 com os suportes, 55 com frase, 80 com frase e caixa */
  padrao: { cola: 20, par: 40, frase: 15, caixa: 25, efeito3d: 25 },
  faixas: [
    [3, 10],
    [6, 15],
    [10, 20],
  ],
  pix: 0,
  proprios: {},
};
