import { $, menosMovimento, palco, pausa, todos, um } from '../apoio/dom';
import { CAMERAS, CENTRO } from './camera';
import { aplicaPose } from './movimento';
import { cenaNaSombra } from './sombra';
import { carregaImagem, corParede, imagens, naFilaDePintura, pintaCena } from './tinta';
import { cena } from '../estado/cena';
import { atual, loja } from '../estado/loja';
import type { TelaPintada } from './tinta';
import type { Cenario } from '../tipos';

/** O suporte de parede fica no lugar exato da foto, um pouco abaixo do topo da placa. */
function posicionaSuporteDeParede(deitada: boolean) {
  const [x, y] = CENTRO[deitada ? 'parede-h' : 'parede-p'];
  const [px, py] = CAMERAS.parede([0, 1.62, 4 + (deitada ? 0.74 : 1.05) - 0.2 - 0.265]);
  for (const suporte of todos('.supar')) {
    suporte.hidden = atual().versao != 'par';
    suporte.style.setProperty('--sx', ((px / 900 - x) * 5.4).toFixed(3));
    suporte.style.setProperty('--sy', ((py / 900 - y) * 5.4).toFixed(3));
  }
}

/** Pinta os cenários na cor da categoria. O que está à vista vem primeiro; os outros esperam a vez. */
export function montaCenario(deitada: boolean) {
  posicionaSuporteDeParede(deitada);
  const espera = cena.voando ? 1150 : 350;
  const cor = corParede();
  const primeiro = atual().kit ? 'kit' : atual().versao == 'par' ? 'mesa' : 'parede';
  const sufixo = deitada ? '-h' : '-p';
  const poe = (seletor: string, imagem: string, x: number, y: number, perto = false) => {
    const destino = um<TelaPintada>(seletor, palco);
    pintaCena(destino, imagem, cor, perto, imagem == primeiro);
    destino.style.setProperty('--fx', String(x));
    destino.style.setProperty('--fy', String(y));
  };
  if (atual().kit) {
    pintaCena($<TelaPintada>('kit-parede'), 'kit-v', cor, false, true);
  }
  naFilaDePintura(() => pausa(espera));
  if (atual().kit) pintaCena($<TelaPintada>('kit-longe'), 'kit', cor);
  for (const qual of primeiro == 'parede'
    ? (['parede', 'mesa', 'caixa'] as const)
    : (['mesa', 'parede', 'caixa'] as const)) {
    const [x, y] = CENTRO[qual + (qual == 'caixa' ? '' : sufixo)];
    poe(`.im[data-c=${qual}]:not(.l)`, qual, x, y, qual != 'caixa');
    if (qual == 'caixa') continue;
    poe(`.im.l[data-c=${qual}]`, qual + '-l', 0.5 + ((x - 0.5) * 5.4) / 10.5, 0.5 + ((y - 0.5) * 5.4) / 10.5);
    const sombreada =
      cenaNaSombra[qual] || (cenaNaSombra[qual] = document.createElement('canvas') as TelaPintada);
    pintaCena(sombreada, qual + '-e', cor, false, qual == primeiro).then(() => {
      sombreada.vezes = (sombreada.vezes || 0) + 1;
      if (loja.peca) aplicaPose();
    });
  }
  palco.style.background = `rgb(${cor})`;
  pintaTampa(`cena/tampa${sufixo}.webp`);
}

function pintaTampa(imagem: string) {
  const tampa = um<HTMLCanvasElement>('.tampa', palco);
  if (tampa.dataset.k == imagem) return;
  tampa.dataset.k = imagem;
  carregaImagem(imagem)
    .chegada.then(() => {
      if (tampa.dataset.k == imagem) {
        const pincel = tampa.getContext('2d')!;
        pincel.globalCompositeOperation = 'copy';
        pincel.drawImage(imagens[imagem].img, 0, 0, 900, 900);
      }
    })
    .catch(() => {
      tampa.dataset.k = '';
    });
}

// pilha de cenários: o último é o que se vê; o kit fica sempre no fundo, atrás de todos
let pilhaDeCenarios: Cenario[] = [];

let vezDaTroca = 0;

let relogioDaTroca = 0;

export const cenarioDe = (c: Cenario) => um(`.amb[data-a=${c}]`);

function assentaCenario(c: Cenario) {
  clearTimeout(relogioDaTroca);
  pilhaDeCenarios = [c];
  todos('.amb').forEach((cenario) => {
    cenario.classList.remove('troca');
    cenario.style.opacity = cenario.dataset.a == c ? '1' : '0';
    cenario.style.zIndex = '0';
  });
}

export function mudaCenario(novo: Cenario, semTransicao = false) {
  const vez = ++vezDaTroca;
  if (semTransicao || menosMovimento || !pilhaDeCenarios.length) return assentaCenario(novo);
  if (pilhaDeCenarios.at(-1) == novo && pilhaDeCenarios.length == 1) return;
  const entra = cenarioDe(novo);
  const comeca = () => {
    if (vez != vezDaTroca) return;
    clearTimeout(relogioDaTroca);
    const deCima = cenarioDe(pilhaDeCenarios.at(-1)!);
    if (pilhaDeCenarios.at(-1) == novo) {
      entra.classList.add('troca');
      entra.style.opacity = '1';
    } else if (novo == 'kit' || pilhaDeCenarios.at(-2) == novo) {
      if (novo == 'kit')
        pilhaDeCenarios.slice(0, -1).forEach((x) => {
          const a = cenarioDe(x);
          if (a) {
            a.classList.remove('troca');
            a.style.opacity = '0';
          }
        });
      deCima.classList.add('troca');
      deCima.style.opacity = '0';
    } else {
      pilhaDeCenarios = pilhaDeCenarios.filter((x) => x != novo);
      entra.classList.remove('troca');
      entra.style.opacity = '0';
      pilhaDeCenarios.push(novo);
      pilhaDeCenarios.forEach((x, i) => {
        const a = cenarioDe(x);
        if (a) a.style.zIndex = String(i);
      });
      entra.offsetWidth;
      entra.classList.add('troca');
      entra.style.opacity = '1';
    }
    relogioDaTroca = setTimeout(() => assentaCenario(novo), 520);
  };
  // só começa com as imagens prontas, para nunca mostrar um quadro vazio
  entra
    ? Promise.race([Promise.all(todos<TelaPintada>('.im', entra).map((i) => i.pintada)), pausa(1200)]).then(
        comeca,
      )
    : comeca();
}
