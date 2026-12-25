import MALHA_DADOS from './malha.json';
import { pausa } from '../apoio/dom';
import { CAMERAS } from './camera';
import { arteDe } from '../dados/artes';
import { SENTIMENTOS } from '../dados/sentimentos';
import { cena } from '../estado/cena';
import { atual, kitAberto } from '../estado/loja';
import type { Categoria, Cor, Ponto } from '../tipos';

interface Imagem {
  img: HTMLImageElement;
  /** já chegou e pode ser pintada na hora */
  pronta: boolean;
  chegada: Promise<void>;
}

/** Tela de pintura que lembra o que já foi pintado nela (em data-k) e avisa quando ficou pronta. */
export interface TelaPintada extends HTMLCanvasElement {
  pintada?: Promise<unknown>;
  pronta?: boolean;
  /** quantas vezes foi pintada */
  vezes?: number;
}

export const imagens: Record<string, Imagem> = {};

export const carregaImagem = (endereco: string) =>
  imagens[endereco] ||
  (imagens[endereco] = (() => {
    const img = new Image();
    const imagem = { img, pronta: false } as Imagem;
    img.src = endereco;
    imagem.chegada = img
      .decode()
      .then(() => {
        imagem.pronta = true;
      })
      .catch(() => {
        delete imagens[endereco];
        throw 0;
      });
    return imagem;
  })());

/** Tela de rascunho, reaproveitada para não criar uma a cada pintura. */
export const rascunho = document.createElement('canvas');

let bordaPronta: HTMLCanvasElement | undefined;

/** Máscara que dissolve a borda na cena de longe (calculada uma vez só). */
export function bordaSuave(lado: number) {
  if (bordaPronta?.width == lado) return bordaPronta;
  bordaPronta = document.createElement('canvas');
  bordaPronta.width = bordaPronta.height = lado;
  const pincel = bordaPronta.getContext('2d')!;
  pincel.fillRect(0, 0, lado, lado);
  pincel.globalCompositeOperation = 'destination-in';
  for (const vertical of [0, 1]) {
    const degrade = pincel.createLinearGradient(0, 0, vertical ? 0 : lado, vertical ? lado : 0);
    for (let q = 0; q <= 5; q++) {
      const parte = q / 5;
      const cor = `rgba(0,0,0,${parte * parte * (3 - 2 * parte)})`;
      degrade.addColorStop(0.07 * parte, cor);
      degrade.addColorStop(1 - 0.07 * parte, cor);
    }
    pincel.fillStyle = degrade;
    pincel.fillRect(0, 0, lado, lado);
  }
  return bordaPronta;
}

export const corParede = () => corDaParede((kitAberto() ?? arteDe(atual().id)).sentimento);

export function corDaParede(categoria: Categoria): Cor {
  const cor = SENTIMENTOS[categoria][1];
  const creme = [243, 226, 200];
  return [1, 3, 5].map((k, i) =>
    Math.round(parseInt(cor.slice(k, k + 2), 16) * 0.62 + creme[i] * 0.38),
  ) as Cor;
}

/** Pinturas que podem esperar entram aqui, uma de cada vez, para não travar o movimento na tela. */
let filaDePintura: Promise<unknown> = Promise.resolve();
export const naFilaDePintura = (tarefa: () => unknown) => (filaDePintura = filaDePintura.then(tarefa));

/** O desenho pintado na parede: linhas [x1, z1, x2, z2] em dm, projetadas pela câmera de cada cenário. */
const MALHA_PINTADA = MALHA_DADOS as [number, number, number, number][];

const TONS = [1.07, 1.045, 1.03];

/** Leva um ponto da parede (em dm, a partir do centro da placa) para 0 a 1 dentro da imagem. */
type Projecao = (x: number, z: number) => Ponto;

export const projetaNaParede = (nome: string): Projecao => {
  const cenario = nome.split('-')[0];
  if (cenario == 'kit') return (x: number, z: number) => [0.5 + x / 18, 0.33 - z / 18];
  const escala = nome.includes('-l') ? 5.4 / 10.5 : 1;
  const naMesa = cenario == 'mesa';
  return (x: number, z: number) =>
    CAMERAS[cenario as 'mesa' | 'parede'](
      naMesa ? [x + DESLOCAMENTO_DA_MESA[0], 1.65, z + DESLOCAMENTO_DA_MESA[1]] : [x, 1.65, 4 + z],
    ).map((q) => 0.5 + (q / 900 - 0.5) * escala) as Ponto;
};

const DESLOCAMENTO_DA_MESA = [0.9, 2.5];

export const corDaTinta = (c: Cor) => c.map((v, i) => Math.min(255, v * TONS[i])) as Cor;

export const corDaLinha = (b: Cor) => b.map((v) => v + (255 - v) * 0.46) as Cor;

export function pintaMalha(pincel: CanvasRenderingContext2D, lado: number, projeta: Projecao, cor: Cor) {
  const origem = projeta(0, 0);
  const umDecimetro = projeta(1, 0);
  pincel.lineWidth = 0.2 * Math.hypot(umDecimetro[0] - origem[0], umDecimetro[1] - origem[1]) * lado;
  pincel.lineCap = 'round';
  pincel.strokeStyle = `rgb(${cor.map(Math.round)})`;
  pincel.beginPath();
  for (const [x, z, x2, z2] of MALHA_PINTADA) {
    const de = projeta(x, z);
    const ate = projeta(x2, z2);
    if (
      Math.max(de[0], ate[0]) < -0.1 ||
      Math.min(de[0], ate[0]) > 1.1 ||
      Math.max(de[1], ate[1]) < -0.1 ||
      Math.min(de[1], ate[1]) > 1.1
    )
      continue;
    pincel.moveTo(de[0] * lado, de[1] * lado);
    pincel.lineTo(ate[0] * lado, ate[1] * lado);
  }
  pincel.stroke();
}

/**
 * Cada cena vem com a parede neutra. Aqui ela recebe a cor da categoria e vira uma textura só, que o zoom não redesenha.
 * perto = dissolve a borda na cena de longe. agora = é a cena que está na tela; as outras entram na fila.
 */
export function pintaCena(
  destino: TelaPintada,
  nome: string,
  cor: Cor,
  perto = false,
  agora = false,
): Promise<unknown> {
  const chave = nome + cor;
  if (destino.dataset.k == chave) return destino.pintada!;
  destino.dataset.k = chave;
  const foto = carregaImagem(`cena/${nome}.webp`);
  const mascara =
    nome.endsWith('-v') || nome == 'caixa' ? 0 : carregaImagem(`cena/m-${nome.replace('-e', '')}.webp`);
  const pinta = () => {
    if (destino.dataset.k != chave) return;
    const lado = nome.endsWith('-e') ? 750 : foto.img.naturalWidth;
    destino.width = destino.height = lado;
    const pincel = destino.getContext('2d')!;
    pincel.drawImage(foto.img, 0, 0, lado, lado);
    if (nome != 'caixa') {
      rascunho.width = rascunho.height = lado;
      const pincelTinta = rascunho.getContext('2d')!;
      const base = corDaTinta(cor);
      pincelTinta.fillStyle = `rgb(${base})`;
      pincelTinta.fillRect(0, 0, lado, lado);
      pintaMalha(pincelTinta, lado, projetaNaParede(nome), corDaLinha(base));
      if (mascara) {
        pincelTinta.globalCompositeOperation = 'destination-in';
        pincelTinta.drawImage(mascara.img, 0, 0, lado, lado);
      }
      pincel.globalCompositeOperation = 'multiply';
      pincel.drawImage(rascunho, 0, 0);
    }
    if (perto) {
      pincel.globalCompositeOperation = 'destination-in';
      pincel.drawImage(bordaSuave(lado), 0, 0);
    }
  };
  if (agora && cena.voando)
    return (destino.pintada = pausa(70)
      .then(() => Promise.all([foto.chegada, mascara && mascara.chegada]))
      .then(pinta)
      .catch(() => {
        destino.dataset.k = '';
      }));
  if (agora && foto.pronta && (!mascara || mascara.pronta)) {
    pinta();
    return (destino.pintada = Promise.resolve());
  }
  const quandoChegar = () =>
    Promise.all([foto.chegada, mascara && mascara.chegada])
      .then(pinta)
      .catch(() => {
        destino.dataset.k = '';
      });
  if (agora) return (destino.pintada = quandoChegar());
  return (destino.pintada = naFilaDePintura(() =>
    destino.dataset.k == chave ? pausa(50).then(quandoChegar) : 0,
  ));
}
