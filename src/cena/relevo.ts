import { $, pausa, todos, um } from '../apoio/dom';
import { GRAU, unitario } from '../apoio/vetores';
import { SOL } from './camera';
import { alvo, aplicaPose, pose } from './movimento';
import { acabamentoNaPeca } from '../dados/acabamentos';
import { RELEVOS } from '../dados/relevos';
import { cena } from '../estado/cena';
import { atual, loja } from '../estado/loja';
import type { Arte, Caixa, Cenario, Kit, Relevo } from '../tipos';

/**
 * Os cinco arquivos de uma arte com relevo, em public/artes:
 * base sem o detalhe (-b), recorte (-m), sombra do sol (-s), contorno de contato (-a) e a arte inteira.
 * O acrílico que pode ser transparente tem mais um: a sombra dele espelhado (-e), que não deixa a luz passar.
 */
export type Folhas = [
  base: HTMLImageElement,
  recorte: HTMLImageElement,
  sombraDoSol: HTMLImageElement,
  contato: HTMLImageElement,
  arte: HTMLImageElement,
  sombraDoEspelho?: HTMLImageElement,
];

/** Tela da sombra do detalhe. Guarda a última conta feita para não redesenhar igual. */
interface TelaDeSombra extends HTMLCanvasElement {
  conta?: string;
}

const cargas: Record<string, Promise<Folhas | void>> = {};

export const folhasProntas: Record<string, Folhas> = {};

/** Chegam depois da abertura, para não atrasar a placa. */
export const carregaRelevo = (id: string) =>
  cargas[id] ||
  (cargas[id] = pausa(cena.voando ? 1100 : 0)
    .then(() =>
      Promise.all(
        [
          '-b',
          '-m',
          '-s',
          '-a',
          '',
          ...(RELEVOS[id]?.acabamentos?.includes('transparente') ? ['-e'] : []),
        ].map((folha) => {
          const img = new Image();
          img.alt = '';
          img.draggable = false;
          img.src = `artes/${id}${folha}.webp`;
          return img.decode().then(() => img);
        }),
      ),
    )
    .then((folhas) => (folhasProntas[id] = folhas as unknown as Folhas))
    .catch(() => {
      delete cargas[id];
    }));

/** Troca a arte pela base sem o detalhe e solta o recorte. */
export function levantaRelevo(semAnimacao = false) {
  const id = atual().id;
  return carregaRelevo(id).then((folhas) => {
    if (!folhas || loja.peca?.id != id || !atual().efeito3d) return;
    const base = folhas[0];
    const arteAtual = um<HTMLImageElement>('.frente>img', $('placa'));
    if (arteAtual != base) {
      pintaRelevo(id, folhas);
      if (RELEVOS[id].material == 'acrilico') {
        // a arte inteira fica por cima e some enquanto a chapa sobe: a impressão vira gravação sem corte
        arteAtual.classList.add('impressa');
        arteAtual.before(base);
      } else {
        base.alt = arteAtual.alt;
        arteAtual.replaceWith(base);
      }
    }
    cena.folhasDoRelevo = folhas;
    cena.relevoPronto = id;
    if (semAnimacao) {
      pose.relevo = alvo.relevo = 1;
      aplicaPose();
    }
    return true;
  });
}

/** Kit parado na parede: cada placa ganha o relevo já pintado, com a sombra do mesmo sol. */
export function relevoNoKitPlano(kit: Kit) {
  todos('.placa', $('placas-juntas')).forEach((placa, posicao) =>
    carregaRelevo(kit.artes[posicao]).then((folhas) => {
      if (!folhas || !placa.isConnected || placa.querySelector<HTMLElement>('canvas')) return;
      const id = kit.artes[posicao];
      const relevo = RELEVOS[id];
      const folha = document.createElement('canvas');
      const largura = (folha.width = 400);
      const altura = (folha.height = 568);
      const pincel = folha.getContext('2d')!;
      const emPixels = (lugar: Caixa) => lugar.map((n, i) => (n / 100) * (i % 2 ? altura : largura)) as Caixa;
      const recorte = document.createElement('canvas');
      const [base, detalhe, sombraDoSol, contato, arte] = folhas;
      pincel.drawImage(base, 0, 0, largura, altura);
      const sombra = emPixels(relevo.sombra);
      const lugar = emPixels(relevo.lugar);
      const decimetro = largura / 1.48;
      pincel.drawImage(contato, ...sombra);
      pincel.drawImage(
        sombraDoSol,
        sombra[0] + 0.066 * decimetro,
        sombra[1] + 0.053 * decimetro,
        sombra[2],
        sombra[3],
      );
      recorte.width = largura;
      recorte.height = altura;
      const pincelRecorte = recorte.getContext('2d')!;
      pincelRecorte.drawImage(detalhe, ...lugar);
      pincelRecorte.globalCompositeOperation = 'source-in';
      const acrilico = relevo.material == 'acrilico';
      pincelRecorte.fillStyle = acrilico ? '#fff' : '#3d2416';
      pincelRecorte.fillRect(0, 0, largura, altura);
      pincel.drawImage(recorte, 0.8, 1);
      if (acrilico) {
        placa.append(folha);
        return;
      }
      pincelRecorte.globalCompositeOperation = 'source-atop';
      pincelRecorte.drawImage(arte, 0, 0, largura, altura);
      pincel.drawImage(recorte, -0.6, -0.8);
      placa.append(folha);
    }),
  );
}

/** Duas faixas de luz atravessadas, como a janela refletida na chapa. */
const REFLEXO =
  '<linearGradient id="reflexo-acrilico" x2="1" y2=".55">' +
  [
    [18, 0],
    [32, 0.42],
    [41, 0.42],
    [47, 0.05],
    [54, 0.24],
    [58, 0.24],
    [64, 0],
  ]
    .map(([onde, luz]) => `<stop offset="${onde}%" stop-color="#fff" stop-opacity="${luz}"/>`)
    .join('') +
  '</linearGradient>';

/** O que o espelho reflete: a sala clara em cima, uma sombra no meio e a mesa embaixo. */
const ESPELHOS = (
  [
    ['prata', ['#a3adb3', '#dfe5e8', '#b9c2c7', '#76828a', '#a9b3b9', '#7d8990']],
    ['dourado', ['#c08f2f', '#f2d482', '#d3a340', '#935f10', '#cf9d3a', '#9a6815']],
  ] as const
)
  .map(
    ([nome, cores]) =>
      `<linearGradient id="espelho-${nome}" x1=".2" x2=".8" y2="1">` +
      cores.map((cor, i) => `<stop offset="${[0, 26, 47, 50, 74, 100][i]}%" stop-color="${cor}"/>`).join('') +
      '</linearGradient>',
  )
  .join('');

/** As camadas do detalhe: calços de acrílico, miolo, borda e frente. Alturas (--z) em mm a partir da base. */
export function htmlDoRelevo(arte: Arte, relevo: Relevo, milimetro: number) {
  const posicao = (b: Caixa) => `left:${b[0]}%;top:${b[1]}%;width:${b[2]}%;height:${b[3]}%`;
  let html = `<canvas class="rl cs" width="${arte.deitada ? 454 : 320}" height="${arte.deitada ? 320 : 454}"></canvas>`;
  const proporcao = arte.deitada ? 210 / 148 : 148 / 210;
  for (const [kx, ky, d] of relevo.calcos) {
    for (let i = 0; i < 4; i++)
      html += `<i class="rl bd calco" style="left:${kx - d / 2}%;top:${ky - (d * proporcao) / 2}%;width:${d}%;aspect-ratio:1;--z:${(1 + i * 1.5) * milimetro}"></i>`;
    html += `<i class="mi r ac" style="--g:${6 * milimetro};--z:${3 * milimetro};left:${kx}%;top:${ky - (d * proporcao) / 2}%;height:${d * proporcao}%"></i>`;
  }
  const acrilico = relevo.material == 'acrilico';
  for (const [fx, fy, fh] of relevo.fatias)
    html += `<i class="mi r${acrilico ? ' ac' : ''}" style="--g:${2.95 * milimetro};--z:${7.45 * milimetro};left:${fx}%;top:${fy}%;height:${fh}%"></i>`;
  if (acrilico) {
    const { quadro, linha } = relevo.contorno!;
    const chapa = (classe: string, altura: number, dentro = '') =>
      `<svg class="rl bd ${classe}" viewBox="${quadro}" style="${posicao(relevo.lugar)};--z:${altura * milimetro}">` +
      `${dentro}<path d="${linha}"/></svg>`;
    for (let i = 0; i <= 4; i++) html += chapa('borda', 6 + i * 0.7);
    const gravacao =
      `<canvas class="rl rf gravada" style="${posicao(relevo.lugar)};--z:${9 * milimetro}"></canvas>` +
      `<canvas class="rl bd rf es" style="${posicao(relevo.lugar)};--z:${9.03 * milimetro};opacity:0"></canvas>`;
    return (
      html +
      `<svg class="rl bd espelho" viewBox="${quadro}" style="${posicao(relevo.lugar)};--z:${8.9 * milimetro}">` +
      `${ESPELHOS}<path class="prata" fill="url(#espelho-prata)" d="${linha}"/><path class="dourado" fill="url(#espelho-dourado)" d="${linha}"/></svg>` +
      (relevo.gravado ? gravacao : '') +
      chapa('reflexo', 9.06, REFLEXO)
    );
  }
  for (let i = 0; i <= 6; i++)
    html += `<canvas class="rl bd fo" style="${posicao(relevo.lugar)};--z:${(6 + i * 0.48) * milimetro}"></canvas>`;
  return (
    html +
    `<canvas class="rl rf" style="${posicao(relevo.lugar)};--z:${9 * milimetro}"></canvas><canvas class="rl rf es" style="${posicao(relevo.lugar)};--z:${9.03 * milimetro};opacity:0"></canvas>`
  );
}

const PEROLADO = new Image();

PEROLADO.src = 'cena/perola.webp';

/** Pinta as folhas do relevo uma vez só: borda, frente (a arte com o perolado) e escurinho. */
export function pintaRelevo(id: string, folhas: Folhas, corpo = $('placa')) {
  const sombra = corpo.querySelector<TelaDeSombra>('.cs');
  if (sombra) sombra.conta = ''; // base nova: a sombra precisa ser redesenhada
  const relevo = RELEVOS[id];
  const [, recorte, , , arte] = folhas;
  const pintaDe = (folha: HTMLCanvasElement, largura: number, tinta: string) => {
    folha.width = largura;
    folha.height = Math.round((largura * recorte.naturalHeight) / recorte.naturalWidth);
    const pincel = folha.getContext('2d')!;
    pincel.drawImage(recorte, 0, 0, folha.width, folha.height);
    pincel.globalCompositeOperation = 'source-in';
    pincel.fillStyle = tinta;
    pincel.fillRect(0, 0, folha.width, folha.height);
    return pincel;
  };
  const largura = recorte.naturalWidth;
  const larguraPequena = Math.min(
    largura,
    Math.round((largura * 460) / Math.max(largura, recorte.naturalHeight)),
  );
  corpo
    .querySelectorAll<HTMLCanvasElement>('.fo')
    .forEach((x, i) => pintaDe(x, larguraPequena, i % 3 == 1 ? '#24140b' : '#4a2c1b'));
  const [frente, escura] = corpo.querySelectorAll<HTMLCanvasElement>('.rf');
  if (!frente) return;
  const pincel = pintaDe(frente, largura, '#fff');
  if (relevo.material == 'acrilico') {
    pintaDe(escura, larguraPequena, '#1d1206');
    return;
  }
  const [x, y, w, h] = relevo.lugar.map(
    (n, i) => (n / 100) * (i % 2 ? arte.naturalHeight : arte.naturalWidth),
  );
  pincel.globalCompositeOperation = 'source-atop';
  pincel.drawImage(arte, x, y, w, h, 0, 0, frente.width, frente.height);
  if (PEROLADO.complete && PEROLADO.naturalWidth) {
    const escala =
      ((frente.width / ((corpo.offsetWidth * relevo.lugar[2]) / 100)) * 200) / PEROLADO.naturalWidth;
    const padrao = pincel.createPattern(PEROLADO, 'repeat');
    padrao!.setTransform(new DOMMatrix([escala, 0, 0, escala, 0, 0]));
    pincel.globalAlpha = 0.55;
    pincel.fillStyle = padrao!;
    pincel.fillRect(0, 0, frente.width, frente.height);
    pincel.globalAlpha = 1;
  }
  pintaDe(escura, larguraPequena, '#1d1206');
}

/** A sombra do detalhe cai na base conforme o sol e o ângulo da placa. */
export function sombreiaRelevo(
  placa: HTMLElement,
  cenario: Cenario,
  angulo: number,
  inclinacao: number,
  larguraDaPlaca: number,
  escuro: string,
) {
  const subiu = Math.max(0, pose.relevo);
  const luz = cenario == 'caixa' ? unitario([0.3, 0.75, -0.3]) : SOL;
  const cs = Math.cos(angulo);
  const sn = Math.sin(angulo);
  const cl = Math.cos(inclinacao);
  const sl = Math.sin(inclinacao);
  const a = luz[0] * cs + luz[1] * sn;
  const y1 = luz[1] * cs - luz[0] * sn;
  const y = y1 * cl - luz[2] * sl;
  const z = y1 * sl + luz[2] * cl;
  const q = Math.max(0.16, y);
  const t = (0.075 * subiu) / q;
  const estilo = placa.style;
  let dx = a * t;
  let dy = -z * t;
  const limite = Math.min(1, 0.26 / Math.hypot(dx, dy));
  if (estilo.getPropertyValue('--re') != subiu.toFixed(3)) estilo.setProperty('--re', subiu.toFixed(3));
  placa.classList.toggle('plana', subiu < 0.03);
  const folhaEscura = placa.querySelector<HTMLElement>('.es');
  if (folhaEscura) folhaEscura.style.opacity = escuro;
  // o acrílico brilha quando a chapa passa de frente para a janela
  const reflexo = placa.querySelector<HTMLElement>('.reflexo');
  if (reflexo) reflexo.style.opacity = (0.3 + 0.7 * Math.exp(-(((angulo / GRAU + 24) / 16) ** 2))).toFixed(3);
  const folha = placa.querySelector<TelaDeSombra>('.cs');
  if (!folha || subiu < 0.03 || !cena.folhasDoRelevo || cena.relevoPronto != atual().id) return;
  const espelhado = acabamentoNaPeca(RELEVOS[atual().id], atual().acabamento) != 'transparente';
  const conta = [atual().id, espelhado ? 'espelho' : '', folha.width, dx * limite, dy * limite, subiu, y]
    .map((n) => (+n ? (+n).toFixed(3) : n))
    .join();
  if (folha.conta == conta) return;
  folha.conta = conta;
  desenhaSombraDoRelevo(
    folha,
    cena.folhasDoRelevo,
    RELEVOS[atual().id],
    dx * limite,
    dy * limite,
    Math.min(1, subiu * 1.1),
    Math.min(1, subiu * 1.3) * Math.min(1, Math.max(0, y - 0.04) / 0.28),
    larguraDaPlaca,
    espelhado,
  );
}

export function desenhaSombraDoRelevo(
  folha: HTMLCanvasElement,
  folhas: Folhas,
  relevo: Relevo,
  dx: number,
  dy: number,
  forcaDoContato: number,
  forcaDoSol: number,
  larguraDaPlaca: number,
  espelhado = false,
) {
  const [, , sombraComum, contato, , sombraDoEspelho] = folhas;
  const sombraDoSol = (espelhado && sombraDoEspelho) || sombraComum;
  const pincel = folha.getContext('2d')!;
  const largura = folha.width;
  const altura = folha.height;
  const [x, y, larguraSombra, alturaSombra] = relevo.sombra.map(
    (n, i) => (n / 100) * (i % 2 ? altura : largura),
  );
  const decimetro = largura / larguraDaPlaca;
  pincel.clearRect(0, 0, largura, altura);
  pincel.globalAlpha = forcaDoContato;
  pincel.drawImage(contato, x, y, larguraSombra, alturaSombra);
  pincel.globalAlpha = forcaDoSol;
  pincel.drawImage(sombraDoSol, x + dx * decimetro, y + dy * decimetro, larguraSombra, alturaSombra);
  pincel.globalAlpha = 1;
}
