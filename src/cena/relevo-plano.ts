import { GRAU } from '../apoio/vetores';
import { RELEVOS } from '../dados/relevos';
import { desenhaSombraDaDobra, pintaDobraPlana } from './dobra';
import { refleteNoEspelho } from './espelho';
import { deAcrilico, espelhado, feitoDe, impresso } from '../regras/relevo';
import type { Folhas } from './relevo';
import type { Acabamento, Caixa, Relevo } from '../tipos';

/** Tons da chapa de frente: a lateral que aparece embaixo, o contorno e o fio de luz. */
const METAIS = {
  prata: ['#59646b', '#566268', '#ffffffd9'],
  dourado: ['#6b3d0a', '#6e4a12', '#fffbe9d9'],
};
/** O mesmo no transparente, que não tem miolo para pintar: só os traços. */
const VIDRO = ['#5d7a7ecc', '#4f6b6fd9', '#ffffffe6'];

const novaFolha = (largura: number, altura: number) => {
  const folha = document.createElement('canvas');
  folha.width = largura;
  folha.height = altura;
  return [folha, folha.getContext('2d')!] as const;
};

/** Do fundo da placa ao meio do detalhe, em decímetros: é o que afasta a sombra. Os calços têm 6 mm. */
export const alturaDoRelevo = (acabamento: Acabamento) => (acabamento == 'acetato' ? 0.0625 : 0.075);

/** O escurinho de contato é pintado para o MDF. O acrílico quase não encarde a placa em volta. */
export const forcaDoContato = (relevo: Relevo, acabamento: Acabamento) =>
  relevo.material != 'acrilico' && deAcrilico(acabamento) ? 0.15 : 1;

/** Só o transparente deixa a luz passar: os outros usam a sombra cheia, quando a peça tem as duas. */
export const sombraDoSol = ([, , comum, , , cheia]: Folhas, relevo: Relevo, acabamento: Acabamento) =>
  acabamento != 'transparente' && !relevo.dobra && cheia ? cheia : comum;

/** O contorno do corte preenchido, para quem não pode usar o recorte: no gravado, ele é só a gravação. */
export function pintaForma(
  pincel: CanvasRenderingContext2D,
  relevo: Relevo,
  x = 0,
  y = 0,
  largura = pincel.canvas.width,
) {
  const [esquerda, topo, unidades] = relevo.contorno!.quadro.split(' ').map(Number);
  const escala = largura / unidades;
  pincel.setTransform(escala, 0, 0, escala, x - esquerda * escala, y - topo * escala);
  pincel.fill(new Path2D(relevo.contorno!.pecas.join('')), 'evenodd');
  pincel.resetTransform();
}

/** As asas dobradas ficam longe da placa: o escurinho em volta delas é mais fraco. */
export const CONTATO_DA_DOBRA = 0.45;

/** A placa vista de frente com o relevo já levantado, numa pintura só. Para onde ela não gira: o mural e o kit. */
export function pintaRelevoPlano(id: string, folhas: Folhas, largura: number, escolhido?: Acabamento) {
  const relevo = RELEVOS[id];
  const acabamento = feitoDe(relevo, escolhido);
  const [base, detalhe, sombraComum, contato, arte] = folhas;
  const altura = Math.round((largura * arte.naturalHeight) / arte.naturalWidth);
  const decimetro = largura / (arte.naturalWidth > arte.naturalHeight ? 2.1 : 1.48);
  const emPixels = (lugar: Caixa) => lugar.map((n, i) => (n / 100) * (i % 2 ? altura : largura)) as Caixa;
  const [folha, pincel] = novaFolha(largura, altura);
  const sombra = emPixels(relevo.sombra);
  const lugar = emPixels(relevo.lugar);
  const alto = alturaDoRelevo(acabamento);
  pincel.drawImage(base, 0, 0, largura, altura);
  if (relevo.dobra) {
    pincel.globalAlpha = CONTATO_DA_DOBRA;
    pincel.drawImage(contato, ...sombra);
    pincel.globalAlpha = 1;
    const deitada = arte.naturalWidth > arte.naturalHeight;
    desenhaSombraDaDobra(pincel, sombraComum, relevo.dobra, deitada, [0.88, 0.707]);
    pintaDobraPlana(pincel, folhas, relevo.dobra, deitada, [0.58, 0.66, -0.47]);
    return folha;
  }
  pincel.globalAlpha = forcaDoContato(relevo, acabamento);
  pincel.drawImage(contato, ...sombra);
  pincel.globalAlpha = 1;
  pincel.drawImage(
    sombraDoSol(folhas, relevo, acabamento),
    sombra[0] + 0.88 * alto * decimetro,
    sombra[1] + 0.707 * alto * decimetro,
    sombra[2],
    sombra[3],
  );

  const [recorte, pincelRecorte] = novaFolha(largura, altura);
  if (relevo.gravado && impresso(acabamento)) pintaForma(pincelRecorte, relevo, lugar[0], lugar[1], lugar[2]);
  else pincelRecorte.drawImage(detalhe, ...lugar);
  pincelRecorte.globalCompositeOperation = 'source-in';
  const ponto = largura / 400;
  if (!deAcrilico(acabamento)) {
    const fina = acabamento == 'acetato';
    pincelRecorte.fillStyle = fina ? '#a59d8f' : '#3d2416';
    pincelRecorte.fillRect(0, 0, largura, altura);
    // o acetato quase não tem lateral: fica só um fio embaixo
    pincel.drawImage(recorte, (fina ? -0.3 : 0.8) * ponto, (fina ? -0.4 : 1) * ponto);
    pincelRecorte.globalCompositeOperation = 'source-atop';
    pincelRecorte.drawImage(arte, 0, 0, largura, altura);
    pincel.drawImage(recorte, -0.6 * ponto, -0.8 * ponto);
    return folha;
  }

  const { quadro, pecas } = relevo.contorno!;
  const [esquerda, topo, unidades] = quadro.split(' ').map(Number);
  const corte = new Path2D(pecas.join(''));
  const noLugar = (dx: number, dy: number, pinta: () => void) => {
    pincel.save();
    pincel.translate(lugar[0] + dx, lugar[1] + dy);
    pincel.scale(lugar[2] / unidades, lugar[2] / unidades);
    pincel.translate(-esquerda, -topo);
    pinta();
    pincel.restore();
  };
  const risca = (cor: string, milimetros: number) => {
    pincel.strokeStyle = cor;
    pincel.lineWidth = ((milimetros / 100) * decimetro * unidades) / lugar[2];
    pincel.lineJoin = 'round';
    pincel.stroke(corte);
  };
  if (!espelhado(acabamento))
    for (let i = 3; i > 0; i--) noLugar(0.6 * i * ponto, 0.6 * i * ponto, () => risca(VIDRO[0], 0.5));
  if (acabamento == 'adesivado') {
    const [adesivo, tinta] = novaFolha(largura, altura);
    pintaForma(tinta, relevo, lugar[0], lugar[1], lugar[2]);
    tinta.globalCompositeOperation = 'source-in';
    tinta.drawImage(arte, 0, 0, largura, altura);
    pincel.drawImage(adesivo, 0, 0);
    noLugar(-0.4 * ponto, -0.4 * ponto, () => risca(VIDRO[2], 0.22));
    return folha;
  }
  if (espelhado(acabamento)) {
    const [lateral, contorno, luz] = METAIS[acabamento as 'prata' | 'dourado'];
    for (let i = 3; i > 0; i--)
      noLugar(0.6 * i * ponto, 0.6 * i * ponto, () => {
        pincel.fillStyle = lateral;
        pincel.fill(corte, 'evenodd');
      });
    const [espelho] = novaFolha(Math.round(lugar[2]), Math.round(lugar[3]));
    refleteNoEspelho(espelho, relevo, acabamento, 6 * GRAU, 0, 0);
    pincel.drawImage(espelho, ...lugar);
    noLugar(0, 0, () => risca(contorno, 0.6));
    noLugar(-0.4 * ponto, -0.4 * ponto, () => risca(luz, 0.22));
  } else {
    noLugar(0, 0, () => {
      pincel.fillStyle = '#ffffff1f';
      pincel.fill(corte, 'evenodd');
      risca(VIDRO[1], 0.6);
    });
    noLugar(-0.4 * ponto, -0.4 * ponto, () => risca(VIDRO[2], 0.22));
  }
  if (relevo.gravado) {
    pincelRecorte.fillStyle = relevo.tintaDaGravacao ?? '#fff';
    pincelRecorte.fillRect(0, 0, largura, altura);
    pincel.shadowColor = relevo.tintaDaGravacao ? 'transparent' : '#101820b3';
    pincel.shadowBlur = 1.5 * ponto;
    pincel.shadowOffsetX = pincel.shadowOffsetY = 0.7 * ponto;
    pincel.drawImage(recorte, 0, 0);
  }
  return folha;
}
