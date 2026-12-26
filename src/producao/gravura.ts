import { um } from '../apoio/dom';
import { quebraLinhas } from './linhas';
import { contorna, fechado, simplifica, type Traco } from './tracos';
import type { Ponto } from '../tipos';

const PIXELS_POR_MM = 12;

/**
 * Transforma uma pintura em contornos de gravação: letras e desenhos viram linhas, e a oficina não precisa
 * ter a fonte instalada. pinta recebe o pincel já em milímetros.
 */
export function gravaPintura(
  largura: number,
  altura: number,
  pinta: (pincel: CanvasRenderingContext2D) => void,
  escala = PIXELS_POR_MM,
): Traco[] {
  const folha = document.createElement('canvas');
  folha.width = Math.ceil(largura * escala);
  folha.height = Math.ceil(altura * escala);
  const pincel = folha.getContext('2d', { willReadFrequently: true })!;
  pincel.scale(escala, escala);
  pinta(pincel);
  const { data, width, height } = pincel.getImageData(0, 0, folha.width, folha.height);
  const opaco = new Uint8Array(width * height);
  for (let i = 0; i < opaco.length; i++) opaco[i] = data[4 * i + 3];
  folha.width = 0;
  return contorna(opaco, width, height)
    .map((c) =>
      simplifica(
        c.map(([x, y]): Ponto => [x / escala, y / escala]),
        0.02,
      ),
    )
    .filter((c) => c.length > 2)
    .map((c) => fechado('gravacao', c));
}

/** Espera a fonte de verdade chegar. Sem ela o texto sairia gravado com outra letra, então é melhor parar. */
export async function carregaLetra(fonte: string, texto: string) {
  const prontas = await document.fonts.load(`700 40px ${fonte}`, texto);
  if (!prontas.length) throw new Error('A letra não carregou: ' + fonte);
}

const caminhoDe = (simbolo: string) => new Path2D(um(`#${simbolo} path`).getAttribute('d')!);

/** A estrela vai só no contorno, como na placa de hoje. lado = largura dela em mm. */
export function pintaEstrela(pincel: CanvasRenderingContext2D, x: number, y: number, lado: number) {
  pincel.save();
  pincel.translate(x, y);
  pincel.scale(lado / 130, lado / 130);
  pincel.lineWidth = 4;
  pincel.stroke(caminhoDe('estrela'));
  pincel.restore();
}

export function pintaNome(pincel: CanvasRenderingContext2D, x: number, y: number, largura: number) {
  pincel.save();
  pincel.translate(x, y);
  pincel.scale(largura / 240, largura / 240);
  pincel.fill(caminhoDe('logotipo'), 'evenodd');
  pincel.restore();
}

/** A frase do verso no maior tamanho que cabe na caixa, com as mesmas medidas da tela. */
export function pintaFrase(
  pincel: CanvasRenderingContext2D,
  frase: string,
  fonte: string,
  caixa: { x: number; y: number; largura: number; altura: number },
  maior: number,
) {
  pincel.textAlign = 'center';
  pincel.textBaseline = 'alphabetic';
  let linhas: string[] = [];
  let tamanho = maior;
  for (; tamanho > 2; tamanho *= 0.94) {
    pincel.font = `700 ${tamanho}px ${fonte}`;
    linhas = quebraLinhas(frase, caixa.largura, (t) => pincel.measureText(t).width);
    if (linhas.length * tamanho * 1.12 <= caixa.altura) break;
  }
  const topo = caixa.y + (caixa.altura - linhas.length * tamanho * 1.12) / 2;
  const { fontBoundingBoxAscent: sobe, fontBoundingBoxDescent: desce } = pincel.measureText('A');
  linhas.forEach((linha, i) => {
    const meio = topo + (i + 0.5) * tamanho * 1.12;
    pincel.fillText(linha, caixa.x + caixa.largura / 2, meio + (sobe - desce) / 2);
  });
}
