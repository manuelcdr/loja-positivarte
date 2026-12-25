import { $, menosMovimento, palco, pausa } from '../apoio/dom';
import { GRAU, unitario } from '../apoio/vetores';
import { CENTRO } from './camera';
import { GIROS, buscaFoto, enderecosDasFotos, ordemDosAngulos } from './fotos';
import { fixaKit } from './kit';
import { pose } from './movimento';
import { criaTextura, montaVideo } from './video';
import { arteDe } from '../dados/artes';
import { cena } from '../estado/cena';
import { atual, loja } from '../estado/loja';
import type { Giro, QualGiro } from './fotos';
import type { TelaPintada } from './tinta';
import type { Vetor } from '../tipos';

const esperaCalma = () =>
  new Promise<void>((segue) => {
    const confere = () =>
      cena.quadro ||
      cena.pinca ||
      performance.now() - cena.mexeuEm < 650 ||
      palco.classList.contains('arrasta')
        ? setTimeout(confere, 80)
        : segue();
    confere();
  });

export function preparaGiro(qual: QualGiro) {
  const giro = GIROS[qual];
  if (giro.carregando || menosMovimento) return;
  cena.video ??= montaVideo();
  if (!cena.video) return;
  giro.carregando = true;
  const ordem = ordemDosAngulos(giro);
  const base = ordem.filter((angulo) => angulo % 8 == 0).length;
  const classes = palco.classList;
  const carrega = async () => {
    while (ordem.length && cena.video && giro.carregando) {
      const angulo = ordem.shift()!;
      try {
        const par = await Promise.all(enderecosDasFotos(giro, angulo).map(buscaFoto));
        await Promise.all(par.map((i) => i.decode()));
        if (classes.contains(giro.classe) || (!classes.contains('longe') && !cena.cheia))
          await Promise.race([esperaCalma(), pausa(classes.contains(giro.classe) ? 350 : 2500)]);
        if (!cena.video || !giro.carregando) return;
        const gl = cena.video.gl;
        giro.largura = par[0].naturalWidth;
        giro.altura = par[0].naturalHeight;
        giro.fotos[angulo] = [criaTextura(par[0], gl.RGBA), criaTextura(par[1], gl.LUMINANCE)];
        if (!classes.contains(giro.classe) && Object.keys(giro.fotos).length >= base) {
          classes.add(giro.classe);
          esperaCalma().then(() => {
            if (loja.peca && !cena.quadro && atual().vista == (qual == 'k' ? 'kit' : 'parede')) {
              cena.recorte = null;
              desenhaGiro(0, qual);
              cena.recorte = null;
              fixaKit();
            }
          });
        }
      } catch {}
    }
  };
  carrega();
  carrega();
  carrega();
}

// câmera em órbita da placa: posição, frente, direita e cima, em (lado, distância da parede, altura)
const cameraDoGiro = (visao: number, giro: Giro) => {
  const angulo = (giro.anguloBase + visao) * GRAU;
  const posicao = [-Math.sin(angulo), Math.cos(angulo), giro.elevacao].map((x) => x * giro.distancia);
  const frente = unitario(posicao.map((x) => -x) as Vetor);
  const direita = unitario([-frente[1], frente[0], 0]);
  const subida = frente[2];
  const cima = unitario([-frente[0] * subida, -frente[1] * subida, 1 - frente[2] * subida]);
  return [...posicao, ...frente, ...direita, ...cima];
};

// coloca a tela do giro no lugar exato: em volta da placa ou em volta da fileira do kit
function posicionaGiro(qual: QualGiro) {
  const giro = GIROS[qual];
  const tela3d = $<TelaPintada>('giro');
  const quadro = tela3d.parentElement!;
  const [x, y, largura, altura] = giro.area;
  const estilo = tela3d.style;
  let esquerda;
  let topo;
  let lado;
  if (qual == 'k') {
    const kitDeLonge = $<TelaPintada>('kit-longe');
    lado = kitDeLonge.offsetWidth;
    esquerda = kitDeLonge.offsetLeft - quadro.offsetLeft;
    topo = kitDeLonge.offsetTop - quadro.offsetTop;
  } else {
    const decimetro = $('placa').offsetWidth / (arteDe(atual().id).deitada ? 2.1 : 1.48);
    const [a, b] = CENTRO[arteDe(atual().id).deitada ? 'parede-h' : 'parede-p'].map(
      (n) => 0.5 + ((n - 0.5) * 5.4) / 10.5,
    );
    lado = decimetro * 10.5;
    esquerda = quadro.offsetWidth / 2 - lado * a;
    topo = quadro.offsetHeight / 2 - lado * b;
  }
  estilo.left = (esquerda + lado * x).toFixed(2) + 'px';
  estilo.top = (topo + lado * y).toFixed(2) + 'px';
  estilo.width = (lado * largura).toFixed(2) + 'px';
  estilo.height = (lado * altura).toFixed(2) + 'px';
  if (tela3d.width != giro.largura || tela3d.height != giro.altura) {
    tela3d.width = giro.largura;
    tela3d.height = giro.altura;
    cena.video!.gl.viewport(0, 0, giro.largura, giro.altura);
  }
}

function recortaVisivel(gl: WebGLRenderingContext, tudo: boolean) {
  const tela3d = $<TelaPintada>('giro');
  if (!cena.recorte) {
    cena.recorte = [0, 0, tela3d.width, tela3d.height];
    if (!tudo && performance.now() - cena.mexeuEm > 800) {
      const area = tela3d.getBoundingClientRect();
      const areaVisivel = palco.getBoundingClientRect();
      const escala = tela3d.width / area.width;
      const x0 = Math.max(0, Math.floor((areaVisivel.left - area.left) * escala) - 8);
      const x1 = Math.min(tela3d.width, Math.ceil((areaVisivel.right - area.left) * escala) + 8);
      const y0 = Math.max(0, Math.floor((area.bottom - areaVisivel.bottom) * escala) - 8);
      const y1 = Math.min(tela3d.height, Math.ceil((area.bottom - areaVisivel.top) * escala) + 8);
      if (x1 > x0 && y1 > y0) cena.recorte = [x0, y0, x1 - x0, y1 - y0];
      else cena.recorte = [0, 0, 1, 1];
    }
  }
  gl.disable(gl.SCISSOR_TEST);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(...cena.recorte);
}

export function desenhaGiro(visao: number, qual: QualGiro) {
  const giro = GIROS[qual];
  const classes = palco.classList;
  if (!cena.video || !classes.contains(giro.classe) || (qual == 'k' && !classes.contains('longe'))) return;
  let antes = -1e3;
  let depois = 1e3;
  for (const chave in giro.fotos) {
    const angulo = +chave;
    if (angulo <= visao && angulo > antes) antes = angulo;
    if (angulo >= visao && angulo < depois) depois = angulo;
  }
  if (antes < -900) antes = depois;
  if (depois > 900) depois = antes;
  const { gl, uniformes } = cena.video;
  if (!cena.recorte) posicionaGiro(qual);
  [giro.fotos[antes][0], giro.fotos[depois][0], giro.fotos[antes][1], giro.fotos[depois][1]].forEach(
    (t, chave) => {
      gl.activeTexture(gl.TEXTURE0 + chave);
      gl.bindTexture(gl.TEXTURE_2D, t);
    },
  );
  gl.uniform1f(uniformes.distancia, giro.distancia);
  gl.uniform1f(uniformes.enquadramento, giro.enquadramento);
  gl.uniform1f(uniformes.centro, giro.centro);
  gl.uniform1f(uniformes.planoDaPlaca, giro.planoDaPlaca);
  gl.uniform4f(uniformes.area, ...giro.area);
  gl.uniform2f(uniformes.pixel, 1 / giro.largura, 1 / giro.altura);
  gl.uniform3fv(uniformes.camNova, cameraDoGiro(visao, giro));
  gl.uniform3fv(uniformes.cam0, cameraDoGiro(antes, giro));
  gl.uniform3fv(uniformes.cam1, cameraDoGiro(depois, giro));
  recortaVisivel(gl, qual == 'k');
  gl.uniform1f(uniformes.mistura, antes == depois ? 0 : (visao - antes) / (depois - antes));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

export function ligaVoltaDaAba() {
  for (const e of ['visibilitychange', 'pageshow'])
    addEventListener(
      e,
      () => {
        if (!document.hidden && loja.peca)
          requestAnimationFrame(() => {
            cena.recorte = null;
            if (loja.peca?.vista == 'kit') desenhaGiro(pose.visao, 'k');
          });
      },
      true,
    );
}
