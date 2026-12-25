import { $, um } from '../apoio/dom';
import { contorno } from '../apoio/vetores';
import { CAMERAS, LINHA_DO_CHAO, RAIOS, SOL, bordaDaPlaca } from './camera';
import { arteDe } from '../dados/artes';
import { atual } from '../estado/loja';
import type { TelaPintada } from './tinta';
import type { Cenario, Ponto, Vetor } from '../tipos';

export const cenaNaSombra: Partial<Record<Cenario, TelaPintada>> = {}; // o mesmo cenário com o sol tapado: a sombra ao vivo "revela" esta versão

export const telaDaSombra = (c: Cenario) => um<HTMLCanvasElement>(`.amb[data-a=${c}] .somb`);

export function desenhaSombra(
  cenario: 'mesa' | 'parede',
  angulo: number,
  inclinacao: number,
  afastada: number,
  deslocada = 0,
) {
  const pincel = telaDaSombra(cenario).getContext('2d')!;
  const deitada = arteDe(atual().id).deitada;
  const largura = deitada ? 2.1 : 1.48;
  const altura = deitada ? 1.48 : 2.1;
  const espessura = atual().versao == 'par' ? 0.09 : 0.03;
  const camera = CAMERAS[cenario];
  const cs = Math.cos(angulo);
  const sn = Math.sin(angulo);
  const cl = Math.cos(inclinacao);
  const sl = Math.sin(inclinacao);
  pincel.globalCompositeOperation = 'source-over';
  pincel.clearRect(0, 0, 900, 900);
  const cenaEscura = cenaNaSombra[cenario];
  if (!cenaEscura?.pintada) return;
  const origem =
    cenario == 'mesa'
      ? [0, -0.3, (altura / 2) * cl + 0.012]
      : [deslocada, 1.65 - espessura / 2 - 0.02 - afastada, 4];
  const eixo = cenario == 'mesa' ? 0 : espessura / 2; // ponto da placa no mundo: inclina, gira e posiciona
  const noMundo = (x: number, y: number, z: number): Vetor => {
    y += eixo;
    const y1 = y * cl + z * sl;
    const z1 = z * cl - y * sl;
    return [origem[0] + x * cs - y1 * sn, origem[1] + x * sn + y1 * cs, origem[2] + z1];
  };
  const borda = bordaDaPlaca(largura, altura);
  const placa = [
    ...borda.map(([x, z]) => noMundo(x, 0, z)),
    ...borda.map(([x, z]) => noMundo(x, -espessura, z)),
  ];
  const solidos = [placa];
  if (cenario == 'mesa' && $('suporte').classList.contains('comsup'))
    solidos.push(
      PERFIL_DO_SUPORTE.flatMap(([b, a]) => [
        noMundo(-0.03, b, a - altura / 2),
        noMundo(0.03, b, a - altura / 2),
      ]),
    );
  const pintaForma = (pontos: Ponto[]) => {
    pincel.beginPath();
    contorno(pontos).forEach(([x, y], i) => (i ? pincel.lineTo(x, y) : pincel.moveTo(x, y)));
    pincel.closePath();
    pincel.fill();
  };
  pincel.globalCompositeOperation = 'lighter';
  pincel.fillStyle = `rgba(0,0,0,${10.001 / 255})`;
  for (const placa of solidos)
    for (const d of RAIOS) {
      const naParede = placa.map((q) => {
        const t = (1.65 - q[1]) / d[1];
        return camera([q[0] + d[0] * t, 1.65, q[2] + d[2] * t]);
      });
      if (cenario == 'parede') {
        pintaForma(naParede);
        continue;
      }
      pincel.save();
      pincel.beginPath();
      pincel.rect(0, 0, 900, LINHA_DO_CHAO);
      pincel.clip();
      pintaForma(naParede);
      pincel.restore();
      pincel.save();
      pincel.beginPath();
      pincel.rect(0, LINHA_DO_CHAO, 900, 900 - LINHA_DO_CHAO);
      pincel.clip();
      pintaForma(
        placa.map((q) => {
          const t = -q[2] / d[2];
          return camera([q[0] + d[0] * t, q[1] + d[1] * t, 0]);
        }),
      );
      pincel.restore();
    }
  pincel.globalCompositeOperation = 'source-in';
  pincel.drawImage(cenaEscura, 0, 0, 900, 900);
  // escurinho de contato: embaixo da placa na mesa, ou em volta dela quando encosta na parede
  pincel.globalCompositeOperation = 'source-over';
  for (let k = 1; k < 11; k++) {
    const folga = 0.011 * k;
    if (cenario == 'mesa') {
      pincel.fillStyle = 'rgba(38,18,6,.07)';
      pintaForma(
        [
          [-largura / 2 + 0.08 - folga, folga],
          [largura / 2 - 0.08 + folga, folga],
          [largura / 2 - 0.08 + folga, -espessura - folga],
          [-largura / 2 + 0.08 - folga, -espessura - folga],
        ].map(([x, y]) => {
          const q = noMundo(x, y, -altura / 2);
          return camera([q[0], q[1], 0]);
        }),
      );
    } else {
      const a = 0.017 * Math.max(0, 1 - afastada / 0.3);
      if (a <= 0) break;
      pincel.fillStyle = `rgba(52,30,12,${a})`;
      pintaForma(bordaDaPlaca(largura, altura, folga * 0.8).map(([x, z]) => camera([x * cs, 1.65, 4 + z])));
    }
  }
}

// suporte de mesa: 6 mm de espessura, 29 mm de altura, 42 mm para trás. Luz nas laterais e sombra dele no verso
const PERFIL_DO_SUPORTE = [
  [0, 0],
  [0, 0.29],
  [0.025, 0.29],
  [0.417, 0.066],
  [0.421, 0.051],
];

export function iluminaSuporte(suporte: HTMLElement, angulo: number, inclinacao: number) {
  const cs = Math.cos(angulo);
  const sn = Math.sin(angulo);
  const cl = Math.cos(inclinacao);
  const sl = Math.sin(inclinacao);
  const a = SOL[0] * cs + SOL[1] * sn;
  const y1 = SOL[1] * cs - SOL[0] * sn;
  const y = y1 * cl - SOL[2] * sl;
  const z = y1 * sl + SOL[2] * cl;
  const atras = Math.min(1, Math.max(0, -y - 0.02) / 0.25);
  const e = (x: number) => (0.12 + 0.46 * (1 - Math.min(1, Math.max(0, x) / 0.5) * atras)).toFixed(3);
  suporte.querySelector<HTMLElement>('.fa')?.style.setProperty('--ep', e(-a));
  suporte.querySelector<HTMLElement>('.fb')?.style.setProperty('--ep', e(a));
  const t = 0.42 / Math.max(0.12, -y);
  const hs = 0.051 + z * t;
  const x0 = hs < 0.27 ? (a * t * 0.29) / (0.29 - hs) : 0;
  suporte.style.setProperty('--ss', Math.max(-3, Math.min(3, x0 / 0.29)).toFixed(3));
  suporte.style.setProperty('--so', (0.42 * atras).toFixed(3));
}
