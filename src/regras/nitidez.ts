/** Abaixo disso a diferença não se vê, e não vale outra pintura. */
const GANHO = 1.12;
/** Pontos a mais do que a tela mostra, para mexer um pouco no zoom sem pintar de novo. */
const SOBRA = 1.25;

/**
 * Com quantos pontos de largura pintar a placa de perto. 0 = o que já está na tela basta.
 * naTela = pontos que a placa ocupa agora; jaTem = os da pintura comum; daArte = os da imagem maior que existe.
 */
export function larguraNitida(naTela: number, jaTem: number, daArte: number) {
  if (naTela < jaTem * GANHO || daArte < jaTem * GANHO) return 0;
  // imagem muito maior que a tela serrilha ao encolher
  return Math.min(daArte, Math.round(naTela * SOBRA));
}
