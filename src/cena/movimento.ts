import { $, menosMovimento, palco, todos, um } from '../apoio/dom';
import { GRAU } from '../apoio/vetores';
import { ANGULO_DA_CENA, CENTRO } from './camera';
import { cuidaDaNitidez } from './nitidez';
import { sombreiaRelevo } from './relevo';
import { cenaNaSombra, desenhaSombra, iluminaSuporte, telaDaSombra } from './sombra';
import { olhaDeLado } from './visao';
import { arteDe } from '../dados/artes';
import { RELEVOS } from '../dados/relevos';
import { cena, cenarioAtual } from '../estado/cena';
import { atual, loja } from '../estado/loja';
import type { Cenario, Pose } from '../tipos';

const EIXOS = ['giro', 'inclinacao', 'camera', 'parede', 'relevo', 'visao'] as const;

/** Onde a placa está agora. */
export const pose: Pose = { giro: 0, inclinacao: 0, camera: 0, parede: 0, relevo: 0, visao: 0 };

/** Para onde a placa vai. */
export let alvo: Pose = { ...pose };

export const velocidade = { ...pose };

let tempoAnterior = 0;

const sombrasFeitas: Partial<Record<Cenario, string>> = {};

/** Coloca na tela a pose atual: a placa, o cenário, a luz e as sombras. Roda a cada quadro do movimento. */
export function aplicaPose() {
  if (!loja.peca) return;
  const cenario = cenarioAtual();
  const placa = $('placa');
  const { deitada } = arteDe(atual().id);
  const largura = deitada ? 2.1 : 1.48;
  const decimetro = placa.offsetWidth / largura;
  const angulo = (pose.giro - (ANGULO_DA_CENA[cenario] || 0) - pose.visao) * GRAU;
  const inclinacao = pose.inclinacao * GRAU;
  const { afastada, deslocada } = foraDaParede(cenario, angulo, largura, deitada);
  if (cenario == 'parede')
    um('.supar.no').style.opacity = (limita((-Math.sin(angulo) - 0.25) / 0.4) * 0.8).toFixed(3);
  const lado = (deslocada * decimetro).toFixed(1);
  const frente = (afastada * decimetro).toFixed(1);
  placa.style.transform =
    `translate3d(${lado}px,0,${frente}px) rotateX(${pose.camera.toFixed(2)}deg) ` +
    `rotateY(${pose.giro.toFixed(2)}deg) rotateX(${pose.inclinacao.toFixed(2)}deg)`;
  olhaDeLado(cenario, decimetro);
  placa.classList.toggle('perfil', Math.abs(Math.cos(pose.giro * GRAU)) < 0.26);
  const escuro = iluminaPlaca(placa, cenario, angulo);
  if (RELEVOS[atual().id]) sombreiaRelevo(placa, cenario, angulo, inclinacao, largura, escuro);
  acompanhaSuporte(placa, cenario, angulo, inclinacao);
  if (cenario == 'mesa' || cenario == 'parede')
    atualizaSombra(cenario, deitada, angulo, inclinacao, afastada, deslocada);
}

const limita = (v: number) => Math.min(1, Math.max(0, v));

/** Ao sair da parede a placa vem para a frente e vai para o lado, como na mão, e deixa o suporte à vista. */
function foraDaParede(cenario: Cenario, angulo: number, largura: number, deitada: boolean) {
  if (cenario != 'parede') return { afastada: 0, deslocada: 0 };
  const naParede = limita(pose.parede);
  const seno = Math.sin(angulo);
  return {
    afastada: naParede * ((Math.abs(seno) * largura) / 2 + 0.14 * (1 - Math.cos(angulo))),
    deslocada:
      (naParede * (deitada ? 0.8 : 0.62) * Math.sign(seno) * Math.max(0, Math.abs(seno) - 0.13)) / 0.87,
  };
}

/** Clareia ou escurece a placa conforme o lado que está virado para o sol. Devolve o escuro da frente. */
function iluminaPlaca(placa: HTMLElement, cenario: Cenario, angulo: number) {
  const comSol = cenario == 'mesa' || cenario == 'parede';
  const desvio = Math.abs(((((angulo / GRAU - (cenario == 'mesa' ? 17 : 0)) % 360) + 540) % 360) - 180);
  const naLuz = Math.cos(angulo) * 0.67 - Math.sin(angulo) * 0.577;
  const escurece = (luz: number) => (comSol ? (0.42 * (1 - limita(luz / 0.45))).toFixed(3) : '0');
  const brilho = comSol ? Math.max(0, 1 - desvio / 30).toFixed(3) : '1';
  todos('.luz', placa).forEach((folha) => folha.style.setProperty('--lf', brilho));
  const frente = placa.querySelector<HTMLElement>('.esc-f');
  const tras = placa.querySelector<HTMLElement>('.esc-t');
  if (frente) frente.style.opacity = escurece(naLuz);
  if (tras) tras.style.opacity = escurece(-naLuz);
  return escurece(naLuz);
}

/** O suporte de mesa gira junto com a placa, numa folha separada para aparecer atrás ou na frente dela. */
function acompanhaSuporte(placa: HTMLElement, cenario: Cenario, angulo: number, inclinacao: number) {
  const suporte = $('suporte');
  suporte.style.transform = placa.style.transform;
  const classes = $('suporte-lugar').classList;
  classes.toggle('naf', Math.cos(angulo) < 0);
  classes.toggle('oculto', cenario != 'mesa' || atual().versao != 'par' || Math.cos(angulo) > 0.72);
  if (suporte.classList.contains('comsup')) iluminaSuporte(suporte, angulo, inclinacao);
}

/** A sombra só é redesenhada quando muda: girando com a peça presa na parede ela fica igual. */
function atualizaSombra(
  cenario: 'mesa' | 'parede',
  deitada: boolean,
  angulo: number,
  inclinacao: number,
  afastada: number,
  deslocada: number,
) {
  const conta = [
    deitada,
    atual().versao,
    Math.round(angulo * 1500),
    Math.round(pose.inclinacao * 20),
    afastada.toFixed(3),
    deslocada.toFixed(3),
    cenaNaSombra[cenario]?.vezes,
    $('suporte').classList.contains('comsup'),
  ].join();
  if (sombrasFeitas[cenario] == conta) return;
  sombrasFeitas[cenario] = conta;
  const [x, y] = CENTRO[cenario + (deitada ? '-h' : '-p')];
  const estilo = telaDaSombra(cenario).style;
  estilo.setProperty('--fx', String(x));
  estilo.setProperty('--fy', String(y));
  desenhaSombra(cenario, angulo, inclinacao, afastada, deslocada);
}

/** Um quadro do movimento. Com o dedo na tela a mola é firme (a peça acompanha o dedo); solta, é mais macia. */
function andaQuadro(agora: number) {
  const passou = Math.min(0.032, (agora - tempoAnterior) / 1000 || 0.016);
  const comDedo = palco.classList.contains('arrasta');
  const rigidez = comDedo ? 200 : 95;
  const freio = comDedo ? 25 : 15;
  tempoAnterior = agora;
  let mexendo = false;
  cena.aoAndar();
  for (const eixo of EIXOS) {
    const forca = (alvo[eixo] - pose[eixo]) * rigidez - velocidade[eixo] * freio;
    velocidade[eixo] += forca * passou;
    pose[eixo] += velocidade[eixo] * passou;
    const perto = eixo == 'relevo' ? 0.004 : 0.04;
    if (Math.abs(alvo[eixo] - pose[eixo]) > perto || Math.abs(velocidade[eixo]) > perto * 10) mexendo = true;
    else {
      pose[eixo] = alvo[eixo];
      velocidade[eixo] = 0;
    }
  }
  aplicaPose();
  cena.quadro = mexendo && loja.peca ? requestAnimationFrame(andaQuadro) : 0;
  if (!mexendo) cuidaDaNitidez();
}

/** Leva a placa até uma nova pose, com mola. semMola = vai direto. */
export function vaiParaPose(giro: number, inclinacao: number, camera: number, semMola = false, visao = 0) {
  const relevo = atual().efeito3d && cena.relevoPronto == atual().id && RELEVOS[atual().id] ? 1 : 0;
  const parede = cenarioAtual() == 'parede' ? 1 : 0;
  alvo = { giro, inclinacao, camera, visao, relevo, parede };
  if (semMola || menosMovimento) {
    Object.assign(pose, alvo);
    for (const eixo of EIXOS) velocidade[eixo] = 0;
    aplicaPose();
    cuidaDaNitidez();
  } else if (!cena.quadro) {
    tempoAnterior = performance.now();
    cena.quadro = requestAnimationFrame(andaQuadro);
  }
}
