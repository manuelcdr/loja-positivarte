import { $, palco } from '../apoio/dom';
import { CENTRO } from './camera';
import { fixaKit } from './kit';
import {
  bordaSuave,
  carregaImagem,
  corDaLinha,
  corDaTinta,
  corParede,
  pintaCena,
  pintaMalha,
  projetaNaParede,
  rascunho,
} from './tinta';
import { arteDe } from '../dados/artes';
import { atual, loja } from '../estado/loja';
import type { TelaPintada } from './tinta';
import type { Cor, Ponto } from '../tipos';

// parede lisa, na cor da categoria e no tom da cena. dm = quanto de parede cabe no canvas
/** Parede sem nada, já na cor da categoria e com a luz da janela. */
let paredeVazia: TelaPintada | null = null;

export function pintaParedeLisa() {
  if (!loja.peca) return;
  const noKit = atual().vista == 'kit';
  const lisa = document.querySelector<TelaPintada>(noKit ? '.lisok' : '.liso');
  const foto = noKit
    ? $<TelaPintada>('kit-parede')
    : paredeVazia || (paredeVazia = document.createElement('canvas') as TelaPintada);
  if (!noKit) pintaCena(paredeVazia!, 'parede-l-v', corParede(), false, true);
  if (!lisa || !foto.pintada) return;
  const lado = noKit ? 28 : palco.classList.contains('longe') ? 26 : 14;
  const sufixo = arteDe(atual().id).deitada ? '-h' : '-p';
  const chave = foto.dataset.k! + lado + (noKit ? '' : sufixo);
  if (lisa.dataset.k == chave) {
    fixaKit();
    return;
  }
  const muro = carregaImagem('cena/muro.webp');
  const fotoAntes = foto.dataset.k;
  const cor = corParede();
  Promise.all([foto.pintada, muro.chegada])
    .then(() => {
      if (!loja.peca || foto.dataset.k != fotoAntes || lisa.dataset.k == chave || foto.width < 400) return;
      lisa.dataset.k = chave;
      // cor média da cena pronta e da tinta no mesmo pedaço: a divisão dá a luz, sem contar as linhas duas vezes
      const amostra = document.createElement('canvas');
      amostra.width = amostra.height = 300;
      const pincelAmostra = amostra.getContext('2d', { willReadFrequently: true })!;
      const tintaBase = corDaTinta(cor);
      const tintaLinha = corDaLinha(tintaBase);
      const corMedia = () => {
        const pontos = pincelAmostra.getImageData(60, 36, 180, 150).data;
        const q = [0, 0, 0];
        for (let i = 0; i < pontos.length; i += 4) for (let e = 0; e < 3; e++) q[e] += pontos[i + e];
        return q.map((x) => (x * 4) / pontos.length);
      };
      pincelAmostra.drawImage(foto, 0, 0, 300, 300);
      const corDaFoto = corMedia();
      pincelAmostra.fillStyle = `rgb(${tintaBase})`;
      pincelAmostra.fillRect(0, 0, 300, 300);
      pintaMalha(pincelAmostra, 300, projetaNaParede(noKit ? 'kit' : 'parede-l'), tintaLinha);
      const corDaAmostra = corMedia();
      const luz = corDaFoto.map((v, i) => v / corDaAmostra[i]);
      const ajuste = [1.036, 1.042, 1.052];
      const naLuz = (c: Cor) => c.map((v, i) => Math.min(255, Math.round(v * luz[i] * ajuste[i]))) as Cor;
      const pixels = noKit ? 2340 : lado > 20 ? 2300 : 1800;
      lisa.width = lisa.height = pixels;
      const pincel = lisa.getContext('2d')!;
      const q = (4.4 * pixels) / lado;
      const projetaPerto = projetaNaParede('parede');
      const [cx, cy] = CENTRO['parede' + sufixo];
      for (let x = 0; x < pixels; x += q)
        for (let y = 0; y < pixels; y += q) pincel.drawImage(muro.img, x, y, q, q);
      rascunho.width = rascunho.height = pixels;
      const pincelTinta = rascunho.getContext('2d')!;
      pincelTinta.fillStyle = `rgb(${naLuz(tintaBase)})`;
      pincelTinta.fillRect(0, 0, pixels, pixels);
      pintaMalha(
        pincelTinta,
        pixels,
        noKit
          ? (x: number, z: number): Ponto => [0.5 + x / lado, 0.5 - z / lado]
          : (x: number, z: number): Ponto => {
              const p = projetaPerto(x, z);
              return [0.5 + ((p[0] - cx) * 5.4) / lado, 0.5 + ((p[1] - cy) * 5.4) / lado];
            },
        naLuz(tintaLinha),
      );
      pincel.globalCompositeOperation = 'multiply';
      pincel.drawImage(rascunho, 0, 0);
      // por cima, a própria foto da parede vazia, no lugar exato; nas pontas ela se dissolve na parede pintada
      {
        const tamanho = ((noKit ? 18 : 10.5) / lado) * pixels;
        const fx = noKit ? 0.5 : 0.5 + ((cx - 0.5) * 5.4) / 10.5;
        const fy = noKit ? 0.33 : 0.5 + ((cy - 0.5) * 5.4) / 10.5;
        rascunho.width = rascunho.height = 1200;
        const pincelFoto = rascunho.getContext('2d')!;
        pincelFoto.drawImage(foto, 0, 0, 1200, 1200);
        pincelFoto.globalCompositeOperation = 'destination-in';
        pincelFoto.drawImage(bordaSuave(1200), 0, 0);
        pincel.globalCompositeOperation = 'source-over';
        pincel.drawImage(rascunho, pixels / 2 - tamanho * fx, pixels / 2 - tamanho * fy, tamanho, tamanho);
      }
      pincel.globalCompositeOperation = 'destination-in';
      pincel.drawImage(bordaSuave(1200), 0, 0, pixels, pixels);
      if (!noKit) lisa.style.setProperty('--ld', String(lado));
      palco.style.background = `rgb(${tintaBase.map((v, i) => Math.round(v * luz[i]))})`;
      lisa.pronta = true;
      fixaKit();
    })
    .catch(() => {});
}
