import { palco } from '../apoio/dom';
import type { Folhas } from '../cena/relevo';
import type { Cenario } from '../tipos';

/** Medidas da cena antes de abrir em tela cheia e do lugar para onde ela vai. */
interface MedidasDaTelaCheia {
  largura: number;
  altura: number;
  larguraAntes: number;
  alturaAntes: number;
  dx: number;
  dy: number;
  /** tela larga: o painel sai pelo lado, não por baixo */
  larga: boolean;
  escala: number;
  topo: number;
  origem: number;
}

/** O cenário que está à vista. */
export const cenarioAtual = () => palco.dataset.c as Cenario;

/** O estado da cena 3D, dividido entre os arquivos da pasta cena. */
export const cena = {
  /** ângulo de descanso da placa: múltiplos de 180, ímpar = verso */
  angulo: 0,
  zoom: 1,
  /** dois dedos na tela: distância e zoom de quando começou */
  pinca: null as { distancia: number; zoom: number } | null,
  /** quadro de animação pedido ao navegador; 0 = parado */
  quadro: 0,
  /** momento da última mudança de zoom */
  mexeuEm: 0,
  /** número da abertura: cada abrir ou fechar cancela a animação anterior */
  vez: 0,
  /** a placa está saindo da galeria e vindo para a frente */
  voando: false,
  /** a peça acabou de abrir: a primeira pose entra sem animação */
  nascendo: true,
  cheia: null as MedidasDaTelaCheia | null,
  /** 0 a 1: quanto a tela cheia já abriu */
  abertura: 0,
  /** relógio que prepara o próximo giro quando tudo fica parado */
  preparo: 0,
  /** distância entre o centro da placa e o centro do cenário; null = medir de novo */
  medida: null as [number, number] | null,
  /** pedaço da tela do giro que aparece; null = medir de novo */
  recorte: null as [number, number, number, number] | null,
  video: null as { gl: WebGLRenderingContext; uniformes: Record<string, WebGLUniformLocation | null> } | null,
  /** id da placa que já está com o relevo montado */
  relevoPronto: '',
  folhasDoRelevo: null as Folhas | null,
  fraseAnterior: '',
  /** chamado a cada quadro do giro */
  aoAndar: () => {},
  /** solta a placa se o dedo passar a fazer outra coisa (zoom ou tela cheia) */
  soltaGiro: () => {},
};
