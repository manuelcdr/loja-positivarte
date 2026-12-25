/** Em reais. Somando: 20 só colar, 40 com os suportes, 55 com frase, 80 com frase e caixa. */
export const PRECO = {
  cola: 20,
  par: 40,
  frase: 15,
  /** uma por pedido, também no kit */
  caixa: 25,
  efeito3d: 25,
};

/** Desconto por quantidade (ainda de exemplo): a partir de tantas placas, tantos por cento. */
export const FAIXAS: [aPartirDe: number, porcento: number][] = [
  [3, 10],
  [6, 15],
  [10, 20],
];
