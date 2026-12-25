import { GRAU, escalar, unitario, vetorial } from '../apoio/vetores';
import type { Cenario, Ponto, Vetor } from '../tipos';

// centro da placa dentro de cada imagem (calculado pela câmera 3D)
export const CENTRO: Record<string, Ponto> = {
  'mesa-p': [0.5049, 0.4644],
  'mesa-h': [0.5049, 0.5214],
  'parede-p': [0.5019, 0.5006],
  'parede-h': [0.5019, 0.5006],
  caixa: [0.5, 0.5],
};

export const SOL = unitario([0.62, 0.72, -0.5]);

const SOL_LADO = unitario(vetorial(SOL, [0, 0, 1]));

const SOL_ALTO = vetorial(SOL_LADO, SOL);

export const RAIOS = [...Array(26)].map((_, i) => {
  const r = Math.sqrt((i + 0.5) / 26) * 0.05;
  const t = i * 2.4;
  return SOL.map((d, k) => d + (SOL_LADO[k] * Math.cos(t) + SOL_ALTO[k] * Math.sin(t)) * r) as Vetor;
});

/** Leva um ponto do cenário (em dm) para o lugar dele na imagem de 900 x 900. */
type Camera = (q: Vetor) => Ponto;

const criaCamera = (posicao: Vetor, mira: Vetor): Camera => {
  const frente = unitario(mira.map((t, i) => t - posicao[i]) as Vetor);
  const direita = unitario(vetorial(frente, [0, 0, 1]));
  const cima = vetorial(direita, frente);
  return (q: Vetor) => {
    const relativo = q.map((a, i) => a - posicao[i]) as Vetor;
    const fundo = (escalar(relativo, frente) * 5.4) / 8.6;
    return [900 * (0.5 + escalar(relativo, direita) / fundo), 900 * (0.5 - escalar(relativo, cima) / fundo)];
  };
};

export const CAMERAS: Record<'mesa' | 'parede', Camera> = {
  mesa: criaCamera(
    [0, -0.3 - 8.6 * Math.cos(8.8 * GRAU), 0.86 + 8.6 * Math.sin(8.8 * GRAU)],
    [0, -0.3, 0.86],
  ),
  parede: criaCamera(
    [-8.6 * Math.sin(6.6 * GRAU), 1.625 - 8.6 * Math.cos(6.6 * GRAU), 4 + 8.6 * Math.sin(2 * GRAU)],
    [0, 1.625, 4],
  ),
};

export const LINHA_DO_CHAO = CAMERAS.mesa([0, 1.65, 0])[1];

export const ANGULO_DA_CENA: Partial<Record<Cenario, number>> = { mesa: 0, parede: 6.6 };

export const bordaDaPlaca = (largura: number, altura: number, folga = 0) => {
  const raio = 0.105 + folga;
  const pontos: Ponto[] = [];
  for (const [x, z, inicio] of [
    [largura / 2 - 0.105, altura / 2 - 0.105, 0],
    [-largura / 2 + 0.105, altura / 2 - 0.105, 90],
    [-largura / 2 + 0.105, -altura / 2 + 0.105, 180],
    [largura / 2 - 0.105, -altura / 2 + 0.105, 270],
  ])
    for (let i = 0; i <= 3; i++) {
      const angulo = (inicio + i * 30) * GRAU;
      pontos.push([x + raio * Math.cos(angulo), z + raio * Math.sin(angulo)]);
    }
  return pontos;
};
