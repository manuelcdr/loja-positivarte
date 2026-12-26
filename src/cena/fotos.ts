import MEDIDAS_GIRO from './giro.json';
import { menosMovimento } from '../apoio/dom';
import { GRAU } from '../apoio/vetores';
import type { Caixa } from '../tipos';

// livros, vaso e planta em vários ângulos. Cada foto tem um mapa de profundidade: a placa de vídeo leva as duas fotos
// vizinhas para o ângulo exato, ponto por ponto, e mistura as duas. Assim não existe troca de foto, o giro é contínuo
const MEDIDAS = MEDIDAS_GIRO;

/** p = uma placa na parede, k = a fileira de placas do kit */
export type QualGiro = 'p' | 'k';

export interface Giro {
  pasta: string;
  /** classe que o palco ganha quando as fotos estão prontas */
  classe: string;
  max: number;
  area: Caixa;
  distancia: number;
  enquadramento: number;
  centro: number;
  planoDaPlaca: number;
  anguloBase: number;
  elevacao: number;
  fotos: Record<string, [WebGLTexture | null, WebGLTexture | null]>;
  carregando?: boolean;
  largura: number;
  altura: number;
}

export const GIROS: Record<QualGiro, Giro> = {
  p: {
    pasta: 'giro',
    classe: 'temgiro',
    max: MEDIDAS.p.max,
    area: [0, MEDIDAS.p.y, 1, MEDIDAS.p.h],
    distancia: 8.6,
    enquadramento: 10.5,
    centro: 0.5,
    planoDaPlaca: 0.025,
    anguloBase: 6.6,
    elevacao: Math.sin(2 * GRAU),
    fotos: {},
    largura: 0,
    altura: 0,
  },
  k: {
    pasta: 'girok',
    classe: 'temgirok',
    max: MEDIDAS.k.max,
    area: MEDIDAS.k.c as Caixa,
    distancia: 19.925,
    enquadramento: 17.9325,
    centro: 0.33,
    planoDaPlaca: 0.075,
    anguloBase: 0,
    elevacao: 0.2 / 19.925,
    fotos: {},
    largura: 0,
    altura: 0,
  },
};

// ordem de chegada: primeiro os ângulos principais (de 16 em 16 graus), depois os do meio
export const fotos: Record<string, Promise<HTMLImageElement>> = {};

export const buscaFoto = (endereco: string) =>
  fotos[endereco] ||
  (fotos[endereco] = new Promise((pronta, falhou) => {
    const img = new Image();
    img.onload = () => pronta(img);
    img.onerror = () => {
      delete fotos[endereco];
      falhou();
    };
    img.src = endereco;
  }));

export const ordemDosAngulos = (giro: Giro) => {
  const ordem = [0];
  for (const passo of [8, 4, 2])
    for (let angulo = passo == 2 ? 42 : 0; angulo <= giro.max; angulo += passo)
      for (const lado of [angulo, -angulo]) if (!ordem.includes(lado)) ordem.push(lado);
  return ordem;
};

export const enderecosDasFotos = (giro: Giro, angulo: number) => {
  const nome = (angulo < 0 ? 'e' : 'd') + Math.abs(angulo);
  return [`${giro.pasta}/${nome}.webp`, `${giro.pasta}/p-${nome}.webp`];
};

/** Quem está com internet fraca, em economia de dados ou com menos movimento não baixa nada adiantado. */
export function internetFraca() {
  const rede = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } })
    .connection;
  return !!rede?.saveData || /2g/.test(rede?.effectiveType || '');
}

/** Sem giro não há por que baixar as fotos dele. */
export const poupaInternet = () => menosMovimento || internetFraca();

let filaDeFotos: Promise<unknown> = Promise.resolve();
export const naFilaDeFotos = (tarefa: () => Promise<unknown>) => (filaDeFotos = filaDeFotos.then(tarefa));

// baixa em silêncio, um de cada vez: na galeria só os principais; ao abrir uma placa ou um kit, o resto
export function adiantaFotos(qual: QualGiro, soPrincipais = false) {
  if (poupaInternet()) return;
  naFilaDeFotos(async () => {
    const giro = GIROS[qual];
    for (const angulo of ordemDosAngulos(giro))
      if (!soPrincipais || angulo % 8 == 0)
        await Promise.all(enderecosDasFotos(giro, angulo).map(buscaFoto)).catch(() => {});
  });
}
