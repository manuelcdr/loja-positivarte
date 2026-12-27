import { $, menosMovimento, palco, tela, tocado, um, vibra } from '../apoio/dom';
import { CENTRO } from './camera';
import { posicionaKit } from './kit';
import { cuidaDaNitidez } from './nitidez';
import { mudaZoom } from './zoom';
import { arteDe } from '../dados/artes';
import { cena, cenarioAtual } from '../estado/cena';
import { atual, loja } from '../estado/loja';
import type { TelaPintada } from './tinta';

let vezDaTelaCheia = 0;

export function aplicaZoom() {
  cuidaDaNitidez();
  const estilo = $('zoom').style;
  if (!cena.cheia) {
    estilo.transform = `scale(${cena.zoom.toFixed(4)})`;
    return;
  }
  const escala = 1 + (cena.cheia.escala - 1) * cena.abertura;
  estilo.transform = `translate(${(-(1 - cena.abertura) * cena.cheia.dx).toFixed(1)}px,${(-(1 - cena.abertura) * cena.cheia.dy + cena.abertura * cena.cheia.topo + escala * cena.cheia.origem * (1 - cena.zoom)).toFixed(1)}px) scale(${(cena.zoom * escala).toFixed(4)})`;
  um('.lado', tela).style.transform = cena.cheia.larga
    ? `translateX(${(cena.abertura * (cena.cheia.largura - cena.cheia.larguraAntes + 20)).toFixed(1)}px)`
    : `translateY(${(cena.abertura * (cena.cheia.altura - cena.cheia.alturaAntes + 20)).toFixed(1)}px)`;
}

// tamanho e posição na tela cheia, sem deixar aparecer a borda do cenário
export function medeTelaCheia() {
  const vista = atual().vista;
  const { largura: W, altura: H } = cena.cheia!;
  const placa = $('placa');
  const larguraPlaca = placa.offsetWidth;
  const alturaPlaca = placa.offsetHeight;
  const noKit = vista == 'kit';
  const cenario = cenarioAtual();
  const deitada = arteDe(atual().id).deitada;
  cena.cheia!.origem = ((noKit ? 0.1 : cenario == 'parede' ? 0.3 : 0.57) - 0.5) * cena.cheia!.alturaAntes;
  let esquerda;
  let topo;
  let direita;
  let base;
  if (noKit) {
    const kitDeLonge = $<TelaPintada>('kit-longe');
    const fila = um('.fila', $('placas-juntas'));
    esquerda = kitDeLonge.offsetLeft - W / 2;
    topo = kitDeLonge.offsetTop - H / 2;
    direita = esquerda + kitDeLonge.offsetWidth;
    base = topo + kitDeLonge.offsetHeight;
    cena.cheia!.escala = Math.max(
      1,
      Math.min(1.35, (W - 24) / fila.offsetWidth, (H * 0.42) / fila.offsetHeight),
    );
    cena.cheia!.topo = -(cena.cheia!.larga ? 0.07 : 0.12) * H;
  } else {
    const naCaixa = cenario == 'caixa';
    const decimetro = larguraPlaca / (deitada ? 2.1 : 1.48);
    const lado = decimetro * (naCaixa ? 5.4 * 0.86 : 10.5);
    const centro = CENTRO[naCaixa ? cenario : cenario + (deitada ? '-h' : '-p')].map((n) =>
      naCaixa ? n : 0.5 + ((n - 0.5) * 5.4) / 10.5,
    );
    esquerda = -lado * centro[0];
    direita = esquerda + lado;
    topo = -lado * centro[1] + 5;
    base = topo + lado;
    cena.cheia!.escala = Math.max(1, Math.min(1.25, (W - 28) / larguraPlaca, (H - 150) / alturaPlaca));
    cena.cheia!.topo = -12;
  }
  const cobre = (zoom: number) => {
    const escala = zoom * cena.cheia!.escala;
    const y = H / 2 + cena.cheia!.topo + cena.cheia!.escala * cena.cheia!.origem * (1 - zoom);
    return (
      W / 2 + escala * esquerda <= 0 &&
      W / 2 + escala * direita >= W &&
      y + escala * topo <= 0 &&
      y + escala * base >= H
    );
  };
  while (!cobre(1) && cena.cheia!.escala < 2.2) cena.cheia!.escala += 0.02;
  while (cena.zoom < 1 && !cobre(cena.zoom)) cena.zoom = Math.min(1, cena.zoom + 0.01);
}

function entraNaTelaCheia() {
  if (cena.cheia) return;
  tela.scrollTop = innerWidth < 900 ? 0 : tela.scrollTop;
  const larguraAntes = palco.offsetWidth;
  const alturaAntes = palco.offsetHeight;
  tela.style.setProperty('--jw', $('placas-juntas').offsetWidth + 'px');
  tela.classList.add('seco', 'cheia');
  const largura = palco.offsetWidth;
  const altura = palco.offsetHeight;
  cena.cheia = {
    largura,
    altura,
    larguraAntes,
    alturaAntes,
    dx: (largura - larguraAntes) / 2,
    dy: (altura - alturaAntes) / 2,
    larga: innerWidth >= 900,
    escala: 1,
    topo: 0,
    origem: 0,
  };
  cena.abertura = 0;
  if (atual().vista == 'kit') posicionaKit();
  const zoomAntes = cena.zoom;
  medeTelaCheia();
  cena.zoom = zoomAntes;
  aplicaZoom();
  palco.offsetWidth;
  tela.classList.remove('seco');
}

export function saiDaTelaCheia() {
  vezDaTelaCheia++;
  if (!cena.cheia) return;
  cena.cheia = null;
  cena.abertura = 0;
  tela.classList.add('seco');
  tela.classList.remove('cheia', 'toda', 'mao');
  const painel = um('.lado', tela);
  painel.style.transform = '';
  painel.inert = false;
  $('expandir').setAttribute('aria-label', 'Ver em tela cheia');
  aplicaZoom();
  if (loja.peca?.vista == 'kit') posicionaKit();
  palco.offsetWidth;
  tela.classList.remove('seco');
}

/** Abre ou recolhe a tela cheia. O painel desce e a cena cresce, só com movimento e escala. */
export function telaCheia(abre: boolean) {
  if (!loja.peca) return;
  if (abre) entraNaTelaCheia();
  if (!cena.cheia) return;
  const vez = ++vezDaTelaCheia;
  tela.classList.remove('mao', 'toda');
  palco.offsetWidth;
  cena.abertura = abre ? 1 : 0;
  mudaZoom(cena.zoom);
  um('.lado', tela).inert = abre;
  $('expandir').setAttribute('aria-label', abre ? 'Sair da tela cheia' : 'Ver em tela cheia');
  setTimeout(
    () => {
      if (vez != vezDaTelaCheia) return;
      if (abre) tela.classList.add('toda');
      else {
        saiDaTelaCheia();
        mudaZoom(cena.zoom);
      }
    },
    menosMovimento ? 20 : 510,
  );
}

interface Arrasto {
  x: number;
  y: number;
  valendo: boolean;
  /** começou com a página no topo */
  noTopo: boolean;
  /** já estava em tela cheia quando o dedo desceu */
  jaCheia: boolean;
  /** velocidade do dedo, em px por ms */
  velocidade: number;
  ultimoY: number;
  ultimoTempo: number;
}

export function ligaTelaCheia() {
  $('expandir').onclick = () => telaCheia(!tela.classList.contains('toda'));
  // arrastar a cena para baixo abre, para cima recolhe
  let arrasto: Arrasto | null = null;
  let terminou = 0;
  palco.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length > 1) {
        if (arrasto?.valendo) telaCheia(arrasto.jaCheia);
        arrasto = null;
        return;
      }
      const botao = tocado(e, 'button');
      if (!loja.peca || tela.classList.contains('digita') || (botao && !botao.matches('.placa'))) return;
      const dedo = e.touches[0];
      arrasto = {
        x: dedo.clientX,
        y: dedo.clientY,
        valendo: false,
        noTopo: tela.scrollTop <= 0,
        jaCheia: !!cena.cheia && cena.abertura == 1,
        velocidade: 0,
        ultimoY: dedo.clientY,
        ultimoTempo: e.timeStamp,
      };
    },
    { passive: true },
  );
  palco.addEventListener(
    'touchmove',
    (e) => {
      if (!arrasto || e.touches.length > 1) return;
      const dedo = e.touches[0];
      const dx = dedo.clientX - arrasto.x;
      const dy = dedo.clientY - arrasto.y;
      if (!arrasto.valendo) {
        if (palco.classList.contains('arrasta') || (Math.abs(dx) >= Math.abs(dy) && Math.abs(dx) > 6)) {
          arrasto = null;
          return;
        }
        const vale = arrasto.jaCheia ? dy < 0 : dy > 0 && arrasto.noTopo;
        if (!vale) return;
        if (Math.abs(dy) > Math.abs(dx) && e.cancelable) e.preventDefault();
        if (Math.abs(dy) < 9 || Math.abs(dy) < Math.abs(dx) * 1.2) return;
        cena.soltaGiro();
        arrasto.valendo = true;
        arrasto.y = dedo.clientY;
        vezDaTelaCheia++;
        entraNaTelaCheia();
        tela.classList.remove('toda');
        tela.classList.add('mao');
        mudaZoom(cena.zoom);
        return;
      }
      if (e.cancelable) e.preventDefault();
      const tempo = e.timeStamp - arrasto.ultimoTempo;
      if (tempo > 0) {
        arrasto.velocidade = arrasto.velocidade * 0.4 + ((dedo.clientY - arrasto.ultimoY) / tempo) * 0.6;
        arrasto.ultimoY = dedo.clientY;
        arrasto.ultimoTempo = e.timeStamp;
      }
      const quanto =
        (arrasto.jaCheia ? 1 : 0) +
        (dedo.clientY - arrasto.y) /
          (cena.cheia!.larga ? cena.cheia!.altura * 0.5 : cena.cheia!.altura - cena.cheia!.alturaAntes);
      cena.abertura = Math.max(0, Math.min(1, quanto));
      aplicaZoom();
    },
    { passive: false },
  );
  const larga = (e: TouchEvent) => {
    if (!arrasto) return;
    const feito = arrasto;
    arrasto = null;
    if (!feito.valendo) return;
    terminou = Date.now();
    const abre =
      e.type == 'touchcancel'
        ? feito.jaCheia
        : Math.abs(feito.velocidade) > 0.35 && e.timeStamp - feito.ultimoTempo < 90
          ? feito.velocidade > 0
          : feito.jaCheia
            ? cena.abertura > 0.75
            : cena.abertura > 0.25;
    if (abre != feito.jaCheia) vibra();
    telaCheia(abre);
  };
  palco.addEventListener('touchend', larga);
  palco.addEventListener('touchcancel', larga);
  palco.addEventListener(
    'click',
    (e) => {
      if (Date.now() - terminou < 300) {
        e.stopPropagation();
        e.preventDefault();
      }
    },
    true,
  );
  addEventListener('resize', () => {
    if (cena.cheia && loja.peca) {
      const zoomAntes = cena.zoom;
      const abre = cena.abertura == 1;
      saiDaTelaCheia();
      if (abre) {
        entraNaTelaCheia();
        tela.classList.add('seco');
        cena.abertura = 1;
        mudaZoom(zoomAntes);
        tela.classList.add('toda');
        um('.lado', tela).inert = true;
        $('expandir').setAttribute('aria-label', 'Sair da tela cheia');
        palco.offsetWidth;
        tela.classList.remove('seco');
      }
    }
  });
}
