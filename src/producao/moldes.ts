import { A4, GUIAS, JANELA, PLACA, RASGO, SUPORTE_DE_MESA, SUPORTE_DE_PAREDE } from '../dados/moldes';
import { arco, circulo, fechado, move, type Traco } from './tracos';
import type { Ponto } from '../tipos';

/** Onde a placa fica na folha A4. Vale para a impressão e para o corte: é o que faz os dois combinarem. */
export const LUGAR_NA_A4 = { x: (A4.largura - PLACA.largura) / 2, y: (A4.altura - PLACA.altura) / 2 };

const { largura: L, altura: H, canto: R } = PLACA;
const cantoDeCima = [...arco(R, R, R, R, 180, 270), ...arco(L - R, R, R, R, 270, 360)];
const cantoDireitoDeBaixo = arco(L - R, H - R, R, R, 0, 90);
const cantoEsquerdoDeBaixo = arco(R, H - R, R, R, 90, 180);

export const contornoDaFrente: Ponto[] = [...cantoDeCima, ...cantoDireitoDeBaixo, ...cantoEsquerdoDeBaixo];

/** O miolo e o verso são iguais por fora: a placa com o rasgo do suporte de mesa aberto no pé. */
function contornoComRasgo(): Ponto[] {
  const meio = RASGO.largura / 2;
  const topo = arco(RASGO.meio, RASGO.topo + meio, meio, meio, 360, 180);
  return [
    ...cantoDeCima,
    ...cantoDireitoDeBaixo,
    [RASGO.meio + meio, H],
    ...topo,
    [RASGO.meio - meio, H],
    ...cantoEsquerdoDeBaixo,
  ];
}

/** A janela em arco, com o furinho no alto que encaixa o suporte de parede. */
function janela(): Ponto[] {
  const { meio, largura, topo, ombro, base, canto, furo } = JANELA;
  const metade = largura / 2;
  // onde o arco encontra a borda do furinho
  const abertura = (Math.asin(furo / metade) * 180) / Math.PI;
  return [
    ...arco(meio, ombro, metade, ombro - topo, 180, 270 - abertura),
    ...arco(meio, topo, furo, furo, 180, 360),
    ...arco(meio, ombro, metade, ombro - topo, 270 + abertura, 360),
    ...arco(meio + metade - canto, base - canto, canto, canto, 0, 90),
    ...arco(meio - metade + canto, base - canto, canto, canto, 90, 180),
  ];
}

export const moldeComEncaixes = (): Traco[] => [
  fechado('corte', contornoComRasgo()),
  fechado('corte', janela()),
];

/** Uma cruz perto de cada canto da placa, na folha A4. */
export function guiasNaA4(): Traco[] {
  const { longe, braco } = GUIAS;
  const { x, y } = LUGAR_NA_A4;
  const cruz = (cx: number, cy: number): Traco[] => [
    { camada: 'guia', fechado: false, pontos: [[cx - braco, cy], [cx + braco, cy]] }, // prettier-ignore
    { camada: 'guia', fechado: false, pontos: [[cx, cy - braco], [cx, cy + braco]] }, // prettier-ignore
  ];
  return [x - longe, x + L + longe].flatMap((cx) => [y - longe, y + H + longe].flatMap((cy) => cruz(cx, cy)));
}

/** O suporte de mesa à esquerda e o de parede à direita. */
export const FOLGA_DOS_SUPORTES = 5;
export const LUGAR_DO_SUPORTE_DE_PAREDE = { x: 42.1 + 3 * FOLGA_DOS_SUPORTES, y: FOLGA_DOS_SUPORTES + 4.2 };

export function moldesDosSuportes(): Traco[] {
  const { largura, altura, arco: sobe, canto, furo, alturaDoFuro } = SUPORTE_DE_PAREDE;
  const { x, y } = LUGAR_DO_SUPORTE_DE_PAREDE;
  // o topo é um pedaço de círculo que sobe `sobe` no meio
  const raio = (largura ** 2 / 4 + sobe ** 2) / (2 * sobe);
  const abre = (Math.asin(largura / 2 / raio) * 180) / Math.PI;
  const parede = [
    ...arco(largura / 2, raio - sobe, raio, raio, 270 - abre, 270 + abre),
    ...arco(largura - canto, altura - sobe - canto, canto, canto, 0, 90),
    ...arco(canto, altura - sobe - canto, canto, canto, 90, 180),
  ];
  return [
    fechado('corte', move(SUPORTE_DE_MESA, FOLGA_DOS_SUPORTES, FOLGA_DOS_SUPORTES)),
    fechado('corte', move(parede, x, y)),
    fechado('corte', move(circulo(largura / 2, alturaDoFuro - sobe, furo), x, y)),
  ];
}
