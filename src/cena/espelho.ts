import { GRAU } from '../apoio/vetores';
import type { Acabamento, Relevo } from '../tipos';

/**
 * O acrílico espelhado reflete uma sala de mentira, em 360 graus e fora de foco (cena/reflexo.webp).
 * A cada ângulo a chapa mostra o pedaço da sala que um espelho mostraria ali: girou um pouco, o reflexo anda o dobro.
 */
const SALA = new Image();

/** Só baixa a sala quando alguém liga o efeito numa peça de acrílico. */
export function carregaSala() {
  if (!SALA.src) SALA.src = 'cena/reflexo.webp';
  return SALA.decode().catch(() => {});
}

/** Do escuro ao claro. O dourado não chega ao branco: é a cor do metal que reflete. */
const TINTAS = {
  prata: ['#1c2328', '#525e65', '#8b979e', '#b4bfc5', '#dde5e8'],
  dourado: ['#2f1a04', '#7c4d0f', '#c08d2e', '#e2bd66', '#fff0bf'],
};

type Espelhado = keyof typeof TINTAS;

/** Quantos graus da sala cabem na largura da placa. Mais que na vida real, para ter o que ver em peças pequenas. */
const ABERTURA = 62;

/**
 * Para onde a placa olha quando está de frente, em graus da sala: o começo da janela clara. Virada para a quina
 * escura ao lado dela, a peça de frente parecia apagada. Daqui até a pose da mesa, a janela sempre aparece.
 */
const DE_FRENTE = 20;

const salas: Partial<Record<Espelhado, HTMLCanvasElement>> = {};

/** A sala já na cor do metal, uma vez só. O começo se repete no fim para dar a volta sem emenda. */
function salaDe(cor: Espelhado) {
  if (salas[cor]) return salas[cor];
  const { naturalWidth: largura, naturalHeight: altura } = SALA;
  const folha = document.createElement('canvas');
  folha.width = largura * 1.5;
  folha.height = altura;
  const pincel = folha.getContext('2d', { willReadFrequently: true })!;
  const degrade = pincel.createLinearGradient(0, 0, 256, 0);
  TINTAS[cor].forEach((tom, i, tons) => degrade.addColorStop(i / (tons.length - 1), tom));
  pincel.fillStyle = degrade;
  pincel.fillRect(0, 0, 256, 1);
  const tons = pincel.getImageData(0, 0, 256, 1).data;
  pincel.drawImage(SALA, 0, 0);
  const pontos = pincel.getImageData(0, 0, largura, altura);
  for (let i = 0; i < pontos.data.length; i += 4) {
    const tom = pontos.data[i] * 4;
    for (let k = 0; k < 3; k++) pontos.data[i + k] = tons[tom + k];
  }
  pincel.putImageData(pontos, 0, 0);
  // cópia sem leitura: fica na placa de vídeo e desenha mais rápido
  const pronta = document.createElement('canvas');
  pronta.width = folha.width;
  pronta.height = altura;
  const outro = pronta.getContext('2d')!;
  outro.drawImage(folha, 0, 0, largura, altura, 0, 0, largura, altura);
  outro.drawImage(folha, 0, 0, largura / 2, altura, largura, 0, largura / 2, altura);
  return (salas[cor] = pronta);
}

/** Guarda a última conta, para não pintar o mesmo reflexo de novo, e o corte de cada peça. */
interface TelaDoEspelho extends HTMLCanvasElement {
  conta?: string;
  cortes?: Path2D[];
}

/** Ângulos em radianos: o da placa na sala, o da placa para quem olha e a inclinação. */
export function refleteNoEspelho(
  folha: TelaDoEspelho,
  relevo: Relevo,
  acabamento: Acabamento,
  naSala: number,
  paraQuemOlha: number,
  inclinacao: number,
) {
  if ((acabamento != 'prata' && acabamento != 'dourado') || !SALA.naturalWidth) return;
  const lado = DE_FRENTE + (naSala + paraQuemOlha) / GRAU;
  const cima = (inclinacao * 2) / GRAU;
  const conta = [acabamento, lado.toFixed(1), cima.toFixed(1)].join();
  if (folha.conta == conta) return;
  folha.conta = conta;
  const sala = salaDe(acabamento);
  const [esquerda, topo, largura, altura] = relevo.contorno!.quadro.split(' ').map(Number);
  const cortes = (folha.cortes ??= relevo.contorno!.pecas.map((linha) => new Path2D(linha)));
  const pincel = folha.getContext('2d')!;
  const escala = folha.width / largura;
  const volta = SALA.naturalWidth;
  const grau = volta / 360;
  const larguraVista = ((ABERTURA * relevo.lugar[2]) / 100) * grau;
  const alturaVista = (larguraVista * altura) / largura;
  const y = Math.min(
    Math.max((SALA.naturalHeight - alturaVista) * 0.42 - cima * grau, 0),
    SALA.naturalHeight - alturaVista,
  );
  pincel.setTransform(escala, 0, 0, escala, -esquerda * escala, -topo * escala);
  pincel.clearRect(esquerda, topo, largura, altura);
  cortes.forEach((corte, i) => {
    // cada letra é colada à mão e fica um tiquinho torta: o reflexo dela não continua certinho o da vizinha
    const torta = i % 2 ? 4 : i ? -3 : 0;
    const x = ((((lado + torta) * grau - larguraVista / 2) % volta) + volta) % volta;
    pincel.save();
    pincel.clip(corte, 'evenodd');
    pincel.drawImage(sala, x, y, larguraVista, alturaVista, esquerda, topo, largura, altura);
    pincel.restore();
  });
}
