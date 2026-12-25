import type { Ponto, Vetor } from '../tipos';

// ---------- giro com mola e sombra calculada a cada quadro (unidades em dm, mesma câmera e mesmo sol do cenário)
export const unitario = (v: Vetor): Vetor => {
  const tamanho = Math.hypot(...v);
  return v.map((a) => a / tamanho) as Vetor;
};

export const escalar = (a: Vetor, b: Vetor) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export const vetorial = (a: Vetor, b: Vetor): Vetor => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

export const GRAU = Math.PI / 180;

export const contorno = (pontos: Ponto[]) => {
  pontos = pontos.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const metade = (lista: Ponto[]) => {
    const casco: Ponto[] = [];
    for (const ponto of lista) {
      while (casco.length > 1) {
        const [a, b] = casco.slice(-2);
        if ((b[0] - a[0]) * (ponto[1] - a[1]) - (b[1] - a[1]) * (ponto[0] - a[0]) <= 0) casco.pop();
        else break;
      }
      casco.push(ponto);
    }
    casco.pop();
    return casco;
  };
  return [...metade(pontos), ...metade(pontos.reverse())];
};

// ângulo de visão na parede: a cena inteira gira presa à placa. A foto da parede é levada para o plano dela (homografia),
// os objetos somem e fica só a parede lisa
export const inversa = (m: number[]) => {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h;
  const B = f * g - d * i;
  const C = d * h - e * g;
  const D = a * A + b * B + c * C;
  return [
    A,
    c * h - b * i,
    b * f - c * e,
    B,
    a * i - c * g,
    c * d - a * f,
    C,
    b * g - a * h,
    a * e - b * d,
  ].map((x) => x / D);
};
