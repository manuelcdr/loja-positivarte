/**
 * MOLDES PROVISÓRIOS, tirados das fotos do verso e dos suportes. Quando chegarem os da oficina, é só trocar aqui.
 * Tudo em milímetros, a partir do canto de cima à esquerda.
 */
export const PROVISORIO = true;

/** Só estas têm os arquivos prontos para baixar, porque foram conferidas uma a uma. */
export const PLACAS_COM_ARQUIVOS = ['sonho', 'coragem', 'el-beijaflor', 'el-sol', 'el-folha', 'el-gotas'];

export const A4 = { largura: 210, altura: 297 };

export const PLACA = { largura: 148, altura: 210, canto: 10 };

/** Quanto a imagem passa do corte, para não aparecer um fio branco se a folha entrar um pouco torta. */
export const SANGRIA = 3;

/** Cruzes fora da placa, iguais na folha impressa e no corte. longe = distância do canto da placa. */
export const GUIAS = { longe: 10, braco: 5 };

/** A janela onde entra o suporte de parede. Atravessa o verso e o miolo: os 6 mm do suporte. */
export const JANELA = { meio: 74, largura: 61, topo: 19.7, ombro: 47.4, base: 77, canto: 4, furo: 1.9 };

/** O rasgo do suporte de mesa, aberto no pé da placa. Também atravessa o verso e o miolo. */
export const RASGO = { meio: 74, largura: 7.6, topo: 195.9 };

/** De MDF de 6 mm. A ponta e o pé são os pontos do contorno. */
export const SUPORTE_DE_MESA: [number, number][] = [
  [0, 0],
  [2.5, 0],
  [41.7, 22.4],
  [42.1, 23.9],
  [0, 29],
];

/** De MDF de 6 mm. arco = quanto o topo sobe no meio; furo = o do parafuso. */
export const SUPORTE_DE_PAREDE = {
  largura: 34,
  altura: 53,
  arco: 4.2,
  canto: 2.8,
  furo: 4,
  alturaDoFuro: 34,
};
