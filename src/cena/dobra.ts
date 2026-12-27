// O relevo dobrado na tela: três folhas (asa, corpo e asa) presas na linha da dobra.
import { GRAU } from '../apoio/vetores';
import { calcosDaDobra, FOLGA_DA_SOMBRA, matrizDaAsa, MEIO_DO_CORPO } from '../regras/dobra';
import type { Folhas } from './relevo';
import type { Arte, Dobra, Relevo, Vetor } from '../tipos';

const LADOS = [-1, 0, 1] as const;
/** Altura dos calços, em mm. */
const CALCO = 6;
/** O verso da chapa, branco, um tico atrás da impressão. */
const VERSO = 0.3;

const placaEmMm = (deitada: boolean) => (deitada ? ([210, 148] as const) : ([148, 210] as const));

/** Cada folha gira em volta da linha dela. As contas de lugar são em mm e viram % da placa. */
export function htmlDaDobra(arte: Arte, dobra: Dobra, milimetro: number) {
  const [larguraDaPlaca, alturaDaPlaca] = placaEmMm(arte.deitada);
  const faixa = MEIO_DO_CORPO * dobra.largura;
  const g = dobra.giro * GRAU;
  const folha = (lado: -1 | 0 | 1, classe: string, z: number, mais = '') => {
    const linhaX = (dobra.centro[0] / 100) * larguraDaPlaca + lado * faixa * Math.cos(g);
    const linhaY = (dobra.centro[1] / 100) * alturaDaPlaca + lado * faixa * Math.sin(g);
    const largura = lado ? dobra.largura / 2 - faixa : dobra.largura;
    const esquerda = linhaX - (lado < 0 ? largura : lado ? 0 : largura / 2);
    // a frente é montada no dobro e encolhida (.dupla): cresce para longe da linha da dobra, que fica no lugar
    const [l, a] = classe == 'cor-da-asa' ? [largura, dobra.altura] : [0, 0];
    const x = esquerda - (lado < 0 ? l : lado ? 0 : l / 2);
    const y = linhaY - dobra.altura / 2 - a / 2;
    return (
      `<canvas class="rl asa ${classe}${l ? ' dupla' : ''}" data-lado="${lado}" style="left:${(x / larguraDaPlaca) * 100}%;` +
      `top:${(y / alturaDaPlaca) * 100}%;width:${((largura + l) / larguraDaPlaca) * 100}%;` +
      `height:${((dobra.altura + a) / alturaDaPlaca) * 100}%;transform-origin:${lado < 0 ? 100 : lado ? 0 : 50}% 50%;` +
      `--gi:${dobra.giro}deg;--an:${-lado * dobra.angulo}deg;--z:${z * milimetro}${mais}"></canvas>`
    );
  };
  return (
    LADOS.map((lado) => folha(lado, 'verso-da-asa', CALCO)).join('') +
    LADOS.map((lado) => folha(lado, 'cor-da-asa', CALCO + VERSO)).join('') +
    LADOS.map((lado) => folha(lado, 'es', CALCO + VERSO + 0.1, ';opacity:0')).join('')
  );
}

/** [começo, largura] do pedaço da imagem que cada folha mostra. */
const pedaco = (lado: number, largura: number) => {
  const faixa = MEIO_DO_CORPO * largura;
  const daAsa = largura / 2 - faixa;
  return lado ? [lado < 0 ? 0 : largura / 2 + faixa, daAsa] : [0, largura];
};

/** larguraDaPlaca = em pontos. Sem ela, a da arte da loja. */
export function pintaDobra(folhas: Folhas, corpo: HTMLElement, dobra: Dobra, larguraDaPlaca?: number) {
  const [, asas, , , arte, doCorpo] = folhas;
  // no tamanho em que a placa está pintada: imagem grande demais serrilha quando a cena encolhe
  const porMm = (larguraDaPlaca ?? arte.naturalWidth) / placaEmMm(arte.naturalWidth > arte.naturalHeight)[0];
  corpo.querySelectorAll<HTMLCanvasElement>('.asa').forEach((folha) => {
    const lado = +folha.dataset.lado!;
    const imagem = lado ? asas : doCorpo!;
    const [de, largura] = pedaco(lado, imagem.naturalWidth);
    folha.width = Math.round((largura / imagem.naturalWidth) * dobra.largura * porMm);
    folha.height = Math.round(dobra.altura * porMm);
    const pincel = folha.getContext('2d')!;
    pincel.imageSmoothingQuality = 'high';
    const pinta = () =>
      pincel.drawImage(imagem, de, 0, largura, imagem.naturalHeight, 0, 0, folha.width, folha.height);
    pinta();
    // o corpo e as antenas são finos: com o verso branco, ficariam com um fio claro em volta
    if (folha.classList.contains('cor-da-asa') || (!lado && !folha.classList.contains('es'))) return;
    pincel.globalCompositeOperation = 'source-in';
    pincel.fillStyle = folha.classList.contains('es') ? '#1d1206' : '#ded7ca';
    pincel.fillRect(0, 0, folha.width, folha.height);
    if (!lado || folha.classList.contains('es')) return;
    // junto da dobra o verso leva a cor da asa: branco ali apareceria como um fio entre a asa e o corpo
    const junto = 1.2 * porMm;
    pincel.globalCompositeOperation = 'source-atop';
    pincel.beginPath();
    pincel.rect(lado < 0 ? folha.width - junto : 0, 0, junto, folha.height);
    pincel.clip();
    pinta();
  });
}

/** Quanto cada asa escurece. luz = para onde ela vai, na placa: direita, para dentro, para cima. */
export function sombraDeCadaAsa(dobra: Dobra, [direita, dentro, cima]: Vetor) {
  const [g, a] = [dobra.giro * GRAU, dobra.angulo * GRAU];
  return LADOS.map((lado) => {
    if (!lado) return 0;
    const bate = lado * Math.sin(a) * (direita * Math.cos(g) - cima * Math.sin(g)) + dentro * Math.cos(a);
    return Math.min(0.4, Math.max(0, (dentro - bate) * 0.5));
  });
}

/** A sombra na placa: cada asa cai mais longe quanto mais alta. vento = mm andados para cada mm de altura. */
export function desenhaSombraDaDobra(
  pincel: CanvasRenderingContext2D,
  sombra: HTMLImageElement,
  dobra: Dobra,
  deitada: boolean,
  vento: readonly [number, number],
) {
  const placa = placaEmMm(deitada);
  const porMm = pincel.canvas.width / placa[0];
  const folga = FOLGA_DA_SOMBRA * dobra.largura;
  const [largura, altura] = [dobra.largura + 2 * folga, dobra.altura + 2 * folga];
  const metade = sombra.naturalWidth / 2;
  for (const lado of [-1, 1] as const) {
    pincel.save();
    pincel.scale(porMm, porMm);
    pincel.transform(...matrizDaAsa(dobra, lado, placa, CALCO, vento));
    pincel.drawImage(
      sombra,
      lado < 0 ? 0 : metade,
      0,
      metade,
      sombra.naturalHeight,
      lado < 0 ? -largura / 2 : 0,
      -altura / 2,
      largura / 2,
      altura,
    );
    pincel.restore();
  }
}

/** A peça já dobrada, vista de frente, numa pintura só. */
export function pintaDobraPlana(
  pincel: CanvasRenderingContext2D,
  folhas: Folhas,
  dobra: Dobra,
  deitada: boolean,
  luz: Vetor,
) {
  const placa = placaEmMm(deitada);
  const porMm = pincel.canvas.width / placa[0];
  const [, asas, , , , doCorpo] = folhas;
  const escuro = sombraDeCadaAsa(dobra, luz);
  LADOS.forEach((lado, i) => {
    const imagem = lado ? asas : doCorpo!;
    const [de, parte] = pedaco(lado, imagem.naturalWidth);
    const folha = document.createElement('canvas');
    folha.width = Math.round(parte);
    folha.height = imagem.naturalHeight;
    const tinta = folha.getContext('2d')!;
    tinta.drawImage(imagem, de, 0, parte, folha.height, 0, 0, folha.width, folha.height);
    tinta.globalCompositeOperation = 'source-atop';
    tinta.fillStyle = `rgba(29,18,6,${escuro[i]})`;
    tinta.fillRect(0, 0, folha.width, folha.height);
    const mm = dobra.largura / imagem.naturalWidth;
    pincel.save();
    pincel.scale(porMm, porMm);
    pincel.transform(...matrizDaAsa(dobra, lado, placa));
    pincel.imageSmoothingQuality = 'high';
    pincel.drawImage(folha, de * mm - dobra.largura / 2, -dobra.altura / 2, parte * mm, dobra.altura);
    pincel.restore();
  });
}

/** Onde colar os calços, no formato de Relevo. */
export function calcosEmPorCento(dobra: Dobra, deitada: boolean): Relevo['calcos'] {
  const [largura, altura] = placaEmMm(deitada);
  return calcosDaDobra(dobra).map(([x, y]) => [
    +(dobra.centro[0] + (x / largura) * 100).toFixed(2),
    +(dobra.centro[1] + (y / altura) * 100).toFixed(2),
    +((3.5 / largura) * 100).toFixed(2),
  ]);
}
