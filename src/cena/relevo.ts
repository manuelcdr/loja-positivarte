import { $, pausa, todos, um } from '../apoio/dom';
import { GRAU, unitario } from '../apoio/vetores';
import { SOL } from './camera';
import { carregaSala, refleteNoEspelho } from './espelho';
import { alvo, aplicaPose, pose } from './movimento';
import { desenhaSombraDaDobra, htmlDaDobra, pintaDobra, sombraDeCadaAsa } from './dobra';
import { alturaDoRelevo, CONTATO_DA_DOBRA, pintaRelevoPlano } from './relevo-plano';
import { acabamentoNaPeca, aceitaMdf } from '../dados/acabamentos';
import { arquivoDaArte } from '../dados/artes';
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
  /** no relevo dobrado, que nunca é de acrílico, é o corpo (-c) */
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
    .then(() => (RELEVOS[id]?.material == 'acrilico' ? carregaSala() : undefined))
    .then(() =>
      Promise.all(
        [
          '-b',
          '-m',
          '-s',
          '-a',
          '',
          ...(RELEVOS[id]?.acabamentos?.includes('transparente') ? ['-e'] : []),
          ...(RELEVOS[id]?.dobra ? ['-c'] : []),
        ].map((folha) => {
          const img = new Image();
          img.alt = '';
          img.draggable = false;
          img.src = arquivoDaArte(id, folha);
          return img.decode().then(() => img);
        }),
      ),
    )
    .then((folhas) => (folhasProntas[id] = folhas as unknown as Folhas))
    .catch(() => {
      delete cargas[id];
    }));

/** A peça foi excluída: o mesmo id pode voltar com outras imagens. */
export function esqueceRelevo(id: string) {
  delete cargas[id];
  delete folhasProntas[id];
}

/** Troca a arte pela base sem o detalhe e solta o recorte. */
export function levantaRelevo(semAnimacao = false) {
  const id = atual().id;
  return carregaRelevo(id).then((folhas) => {
    if (!folhas || loja.peca?.id != id || !atual().efeito3d) return;
    const base = folhas[0];
    const arteAtual = um<HTMLImageElement>('.frente>img', $('placa'));
    if (arteAtual != base) {
      pintaRelevo(id, folhas);
      if (RELEVOS[id].material == 'acrilico' || RELEVOS[id].dobra) {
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
      const folha = pintaRelevoPlano(kit.artes[posicao], folhas, 400);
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

/** A lateral do acrílico: a luz entra pela borda e sai em faixas claras e escuras. O transparente é em tons de vidro. */
const BORDAS = (
  [
    ['prata', ['#59646b', '#c9d2d6', '#f7fafb', '#8d999f', '#454f55', '#d7dfe2', '#7a868c']],
    ['dourado', ['#6b3d0a', '#d79f33', '#f7e29a', '#b17a20', '#562f07', '#e6bd58', '#94601a']],
    ['vidro', ['#5d7a7e', '#c3d8da', '#ffffff', '#93afb2', '#4c686c', '#dbe9ea', '#7d999d']],
  ] as const
)
  .map(
    ([nome, cores]) =>
      `<linearGradient id="borda-${nome}" x2=".3" y2=".34" spreadMethod="reflect">` +
      cores
        .map((cor, i) => `<stop offset="${[0, 14, 30, 48, 62, 80, 100][i]}%" stop-color="${cor}"/>`)
        .join('') +
      '</linearGradient>',
  )
  .join('');

/** Em pixels. Sobra para o zoom no celular sem pesar no giro. */
const LARGURA_DO_ESPELHO = 820;

/** Em mm. Provisória: a oficina ainda vai dizer a medida certa, sempre abaixo de 1. */
const CHAPA_FINA = 0.5;

const posicao = (b: Caixa) => `left:${b[0]}%;top:${b[1]}%;width:${b[2]}%;height:${b[3]}%`;
/** Para as folhas `.dupla`, que o CSS encolhe pela metade: de perto, guardam mais pontos. */
const noDobro = ([x, y, w, h]: Caixa): Caixa => [x, y, 2 * w, 2 * h];

/** As camadas do detalhe: calços de acrílico, miolo, borda e frente. Alturas (--z) em mm a partir da base. */
export function htmlDoRelevo(arte: Arte, relevo: Relevo, milimetro: number) {
  let html = `<canvas class="rl cs" width="${arte.deitada ? 454 : 320}" height="${arte.deitada ? 320 : 454}"></canvas>`;
  const proporcao = arte.deitada ? 210 / 148 : 148 / 210;
  for (const [kx, ky, d] of relevo.calcos) {
    for (let i = 0; i < 4; i++)
      html += `<i class="rl bd calco" style="left:${kx - d / 2}%;top:${ky - (d * proporcao) / 2}%;width:${d}%;aspect-ratio:1;--z:${(1 + i * 1.5) * milimetro}"></i>`;
    html += `<i class="mi r ac" style="--g:${6 * milimetro};--z:${3 * milimetro};left:${kx}%;top:${ky - (d * proporcao) / 2}%;height:${d * proporcao}%"></i>`;
  }
  if (relevo.dobra) return html + htmlDaDobra(arte, relevo.dobra, milimetro);
  // quem pode ser dos dois leva as duas pilhas: trocar de acabamento só mostra uma e esconde a outra
  const acrilico = relevo.material == 'acrilico';
  const mdf = aceitaMdf(relevo);
  const fina = relevo.material == 'fina';
  const grossura = fina ? CHAPA_FINA : 3;
  const fatias = (classe: string) =>
    relevo.fatias
      .map(
        ([fx, fy, fh]) =>
          `<i class="mi r ${classe}" style="--g:${(grossura - 0.05) * milimetro};--z:${(5.95 + grossura / 2) * milimetro};left:${fx}%;top:${fy}%;height:${fh}%"></i>`,
      )
      .join('');
  if (acrilico)
    html += fatias('ac so-acrilico') + chapaDeAcrilico(arte, relevo, milimetro, posicao(relevo.lugar));
  if (!mdf) return html;
  html += fatias(fina ? 'chapa-fina' : 'so-mdf');
  const folhas = fina ? 1 : 6;
  for (let i = 0; i <= folhas; i++)
    html += `<canvas class="rl bd fo so-mdf" style="${posicao(relevo.lugar)};--z:${(6 + (i * 0.96 * grossura) / 6) * milimetro}"></canvas>`;
  return (
    html +
    `<canvas class="rl rf so-mdf dupla" style="${posicao(noDobro(relevo.lugar))};--z:${(6 + grossura) * milimetro}"></canvas>` +
    `<canvas class="rl rf es so-mdf" style="${posicao(relevo.lugar)};--z:${(6.03 + grossura) * milimetro};opacity:0"></canvas>`
  );
}

function chapaDeAcrilico(arte: Arte, relevo: Relevo, milimetro: number, lugar: string) {
  const { quadro, pecas } = relevo.contorno!;
  const [, , unidades, alto] = quadro.split(' ').map(Number);
  // --u: quantas unidades do desenho cabem em 1 mm, para a borda ter a mesma grossura em qualquer peça
  const porMm = unidades / ((relevo.lugar[2] / 100) * (arte.deitada ? 210 : 148));
  const chapa = (classe: string, altura: number, dentro = '') =>
    `<svg class="rl bd so-acrilico ${classe}" viewBox="${quadro}" style="${lugar};--z:${altura * milimetro};--u:${porMm.toFixed(2)}">` +
    `${dentro}<path d="${pecas.join('')}"/></svg>`;
  const largura = Math.round(LARGURA_DO_ESPELHO * Math.min(1, Math.max(0.6, relevo.lugar[2] / 60)));
  // o espelho fica no fundo da chapa, com 3 mm transparentes por cima: é isso que dá a profundidade na borda
  let html = `<canvas class="rl bd espelho so-acrilico" width="${largura}" height="${Math.round((largura * alto) / unidades)}" style="${lugar};--z:${6.1 * milimetro}"></canvas>`;
  // juntas o bastante para não abrir fresta até uns 60 graus
  for (let i = 0; i <= 8; i++) html += chapa(i ? 'borda' : 'borda fundo', 6 + i * 0.35, i ? '' : BORDAS);
  if (relevo.gravado)
    html +=
      `<canvas class="rl rf gravada dupla" style="${posicao(noDobro(relevo.lugar))};--z:${9 * milimetro}"></canvas>` +
      `<canvas class="rl bd rf es" style="${lugar};--z:${9.03 * milimetro};opacity:0"></canvas>`;
  // o adesivo é a arte inteira, então não divide a folha com a gravação
  if (relevo.acabamentos!.includes('adesivado'))
    html +=
      `<canvas class="rl adesivo so-adesivo dupla" style="${posicao(noDobro(relevo.lugar))};--z:${9 * milimetro}"></canvas>` +
      `<canvas class="rl bd adesivo es so-adesivo" style="${lugar};--z:${9.03 * milimetro};opacity:0"></canvas>`;
  return html + chapa('quina', 8.98) + chapa('reflexo', 9.06, REFLEXO);
}

const PEROLADO = new Image();

PEROLADO.src = 'cena/perola.webp';

/** O brilho do papel, igual ao `.perola` do CSS. largura = a que a folha ocupa na tela, em px. */
export function pintaPerolado(pincel: CanvasRenderingContext2D, largura: number) {
  if (!PEROLADO.complete || !PEROLADO.naturalWidth) return;
  const folha = pincel.canvas;
  const escala = ((folha.width / largura) * 200) / PEROLADO.naturalWidth;
  const padrao = pincel.createPattern(PEROLADO, 'repeat')!;
  padrao.setTransform(new DOMMatrix([escala, 0, 0, escala, 0, 0]));
  pincel.globalAlpha = 0.55;
  pincel.fillStyle = padrao;
  pincel.fillRect(0, 0, folha.width, folha.height);
  pincel.globalAlpha = 1;
}

/** Para ver de perto: a arte com mais pontos, se houver, e a largura da placa em pontos. */
interface MaisPontos {
  arte: HTMLImageElement | null;
  largura: number;
}

/** Pinta as folhas do relevo: borda, frente (a arte com o perolado) e escurinho. De novo, só no zoom de perto. */
export function pintaRelevo(id: string, folhas: Folhas, corpo = $('placa'), dePerto?: MaisPontos) {
  const sombra = corpo.querySelector<TelaDeSombra>('.cs');
  if (sombra) sombra.conta = ''; // base nova: a sombra precisa ser redesenhada
  const relevo = RELEVOS[id];
  if (relevo.dobra) return pintaDobra(folhas, corpo, relevo.dobra, dePerto?.largura);
  const [, recorte] = folhas;
  const arte = dePerto?.arte ?? folhas[4];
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
  const bordas = relevo.material == 'fina' ? ['#e4ddd0', '#c9c1b2'] : ['#4a2c1b', '#24140b'];
  corpo
    .querySelectorAll<HTMLCanvasElement>('.fo')
    .forEach((x, i) => pintaDe(x, larguraPequena, bordas[+(i % 3 == 1)]));
  const pintaArte = (pincel: CanvasRenderingContext2D) => {
    const folha = pincel.canvas;
    const [x, y, w, h] = relevo.lugar.map(
      (n, i) => (n / 100) * (i % 2 ? arte.naturalHeight : arte.naturalWidth),
    );
    pincel.globalCompositeOperation = 'source-atop';
    pincel.drawImage(arte, x, y, w, h, 0, 0, folha.width, folha.height);
    pintaPerolado(pincel, (corpo.offsetWidth * relevo.lugar[2]) / 100);
  };
  corpo.querySelectorAll<HTMLCanvasElement>('.adesivo').forEach((folha) => {
    // o recorte pode ser só a gravação: a forma do adesivo vem do corte
    const [esquerda, topo, unidades, alto] = relevo.contorno!.quadro.split(' ').map(Number);
    const daFrente = !folha.classList.contains('es');
    folha.width = daFrente ? largura : larguraPequena;
    folha.height = Math.round((folha.width * alto) / unidades);
    const pincel = folha.getContext('2d')!;
    const escala = folha.width / unidades;
    pincel.setTransform(escala, 0, 0, escala, -esquerda * escala, -topo * escala);
    pincel.fillStyle = '#1d1206';
    pincel.fill(new Path2D(relevo.contorno!.pecas.join('')), 'evenodd');
    pincel.resetTransform();
    if (daFrente) pintaArte(pincel);
  });
  const [frente, escura] = corpo.querySelectorAll<HTMLCanvasElement>('.rf');
  if (!frente) return;
  const pincel = pintaDe(frente, largura, relevo.tintaDaGravacao ?? '#fff');
  if (relevo.gravado) {
    if (!relevo.tintaDaGravacao) {
      // um fio de sombra em volta: a gravação continua legível quando o espelho reflete a janela
      const risco = document.createElement('canvas');
      risco.width = frente.width;
      risco.height = frente.height;
      risco.getContext('2d')!.drawImage(frente, 0, 0);
      pincel.globalCompositeOperation = 'source-over';
      pincel.shadowColor = '#101820b3';
      pincel.shadowBlur = largura / 220;
      pincel.shadowOffsetX = pincel.shadowOffsetY = largura / 500;
      pincel.drawImage(risco, 0, 0);
      pincel.shadowColor = 'transparent';
    }
    pintaDe(escura, larguraPequena, '#1d1206');
    return;
  }
  pintaArte(pincel);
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
  const t = (alturaDoRelevo(RELEVOS[atual().id]) * subiu) / q;
  const estilo = placa.style;
  let dx = a * t;
  let dy = -z * t;
  // a ponta da asa dobrada está quase quatro vezes mais alta: a sombra dela não pode sair da placa
  const limite = Math.min(1, (RELEVOS[atual().id].dobra ? 0.09 : 0.26) / Math.hypot(dx, dy));
  if (estilo.getPropertyValue('--re') != subiu.toFixed(3)) estilo.setProperty('--re', subiu.toFixed(3));
  placa.classList.toggle('plana', subiu < 0.03);
  const { dobra } = RELEVOS[atual().id];
  if (dobra) {
    const daAsa = sombraDeCadaAsa(dobra, [a, y, z]);
    placa.querySelectorAll<HTMLElement>('.es').forEach((folha, i) => {
      folha.style.opacity = Math.min(0.85, +escuro + daAsa[i]).toFixed(3);
    });
  } else {
    placa.querySelectorAll<HTMLElement>('.es').forEach((folha) => (folha.style.opacity = escuro));
  }
  // o acrílico brilha quando a chapa passa de frente para a janela
  const reflexo = placa.querySelector<HTMLElement>('.reflexo');
  if (reflexo) reflexo.style.opacity = (0.3 + 0.7 * Math.exp(-(((angulo / GRAU + 24) / 16) ** 2))).toFixed(3);
  const acabamento = acabamentoNaPeca(RELEVOS[atual().id], atual().acabamento);
  const espelho = placa.querySelector<HTMLCanvasElement>('.espelho');
  if (espelho && acabamento && subiu > 0.02)
    refleteNoEspelho(espelho, RELEVOS[atual().id], acabamento, angulo, pose.giro * GRAU, inclinacao);
  const folha = placa.querySelector<TelaDeSombra>('.cs');
  if (!folha || subiu < 0.03 || !cena.folhasDoRelevo || cena.relevoPronto != atual().id) return;
  const espelhado = acabamento != 'transparente';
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
  if (relevo.dobra) {
    const alto = alturaDoRelevo(relevo);
    pincel.globalAlpha = forcaDoContato * CONTATO_DA_DOBRA;
    pincel.drawImage(contato, x, y, larguraSombra, alturaSombra);
    pincel.globalAlpha = forcaDoSol;
    desenhaSombraDaDobra(pincel, sombraComum, relevo.dobra, largura > altura, [dx / alto, dy / alto]);
    pincel.globalAlpha = 1;
    return;
  }
  pincel.globalAlpha = forcaDoContato;
  pincel.drawImage(contato, x, y, larguraSombra, alturaSombra);
  pincel.globalAlpha = forcaDoSol;
  pincel.drawImage(sombraDoSol, x + dx * decimetro, y + dy * decimetro, larguraSombra, alturaSombra);
  pincel.globalAlpha = 1;
}
