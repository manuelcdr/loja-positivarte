import { relevoNaCena } from '../estado/ajustes';
import { feitoDe } from '../regras/relevo';
import { $, palco, todos, um } from '../apoio/dom';
import { desenhaGiro } from './giro';
import { pose } from './movimento';
import { pintaParedeLisa } from './parede-lisa';
import { desenhaSombraDoRelevo, folhasProntas, htmlDoRelevo, pintaRelevo } from './relevo';
import { alturaDoRelevo } from './relevo-plano';
import { olhaKitDeLado } from './visao';
import { preparaGiroSeguinte } from './zoom';
import { arteDe, imagemDa, arquivoDaArte } from '../dados/artes';
import { cena, cenarioAtual } from '../estado/cena';
import { atual, kitAberto, loja } from '../estado/loja';
import type { TelaPintada } from './tinta';

// no kit, quando tudo está pronto, a cena do giro fica valendo também parada: soltar o dedo não troca nada
export function fixaKit() {
  const classes = palco.classList;
  if (loja.peca?.vista != 'kit') {
    classes.remove('fixo');
    return;
  }
  const paredeLisa = document.querySelector<TelaPintada>('.lisok');
  const tudoPronto =
    !!paredeLisa?.pronta &&
    paredeLisa.dataset.k?.startsWith($<TelaPintada>('kit-parede').dataset.k + '') &&
    $('placas-juntas').classList.contains('k3d') &&
    (!classes.contains('longe') || classes.contains('temgirok'));
  if (tudoPronto && cena.quadro && !classes.contains('fixo')) {
    clearTimeout(cena.preparo);
    cena.preparo = setTimeout(preparaGiroSeguinte, 200);
    return;
  }
  if (tudoPronto && classes.contains('longe') && !cena.quadro) {
    cena.recorte = null;
    desenhaGiro(pose.visao, 'k');
  }
  classes.toggle('fixo', tudoPronto);
}

// kit em 3D: só é montado quando a pessoa começa a girar. Cada placa ganha corpo, sombra na parede e, se ligado, o relevo
export function montaKit3D() {
  const kit = kitAberto()!;
  const junta = $('placas-juntas');
  if (!junta.querySelector<HTMLElement>('.lisok'))
    junta.insertAdjacentHTML('afterbegin', '<canvas class="lisok" width="2" height="2"></canvas>');
  pintaParedeLisa();
  todos('.placa', junta).forEach((placa, j) => {
    const arte = arteDe(kit.artes[j]);
    const relevo = relevoNaCena(arte.id, true);
    const folhas = atual().efeito3d && relevo && folhasProntas[arte.id];
    const milimetro = 1 / 148;
    const meiaEspessura = ((atual().versao == 'par' ? 9 : 3) * milimetro) / 2;
    const camadas = atual().versao == 'par' ? 8 : 3;
    const versaoMontada = (folhas ? 'r' : '') + atual().versao;
    let corpo = placa.querySelector<HTMLElement>('.mini');
    if (corpo?.dataset.ch == versaoMontada) return;
    corpo?.remove();
    corpo = document.createElement('div');
    corpo.className = 'obj mini';
    corpo.dataset.ch = versaoMontada;
    corpo.style.cssText = `--w:${placa.offsetWidth}px;--e:${meiaEspessura};--mm:${milimetro};--re:${folhas ? 1 : 0}`;
    let html = '<i class="spar"></i>';
    for (let i = 0; i <= camadas; i++)
      html += `<div class="cam" style="--z:${(-meiaEspessura + (2 * meiaEspessura * i) / camadas) * 0.97}${camadas > 3 && i % 3 == 0 ? ';background:#2c180d' : ''}"></div>`;
    corpo.innerHTML =
      html +
      `<div class="frente"><img src="${folhas ? arquivoDaArte(arte.id, '-b') : imagemDa(arte)}" alt="" draggable="false"><i class="perola"></i></div>` +
      (folhas ? htmlDoRelevo(arte, relevo, milimetro).replace(/<i class="mi[^>]*><\/i>/g, '') : '');
    placa.append(corpo);
    if (folhas) {
      pintaRelevo(arte.id, folhas, corpo);
      const sombra = um<HTMLCanvasElement>('.cs', corpo);
      const alto = alturaDoRelevo(feitoDe(relevo!));
      desenhaSombraDoRelevo(sombra, folhas, relevo!, 0.861 * alto, 0.693 * alto, 1, 1, 1.48);
    }
  });
  if (!cena.quadro) olhaKitDeLado(cenarioAtual());
  fixaKit();
}

export function posicionaKit() {
  const junta = $('placas-juntas');
  const fila = junta.querySelector<HTMLElement>('.fila');
  const primeira = fila?.querySelector<HTMLElement>('.placa');
  if (!primeira) return;
  const decimetro = primeira.offsetWidth / 1.48;
  const lado = decimetro * 17.9325;
  const estilo = $<TelaPintada>('kit-longe').style;
  $('zoom').style.setProperty('--ku', decimetro + 'px');
  $('zoom').style.setProperty('--py', junta.offsetTop + fila!.offsetTop + fila!.offsetHeight / 2 + 'px');
  cena.recorte = null;
  estilo.width = estilo.height = lado + 'px';
  estilo.left = junta.offsetLeft + fila!.offsetLeft + fila!.offsetWidth / 2 - lado / 2 + 'px';
  estilo.top = junta.offsetTop + fila!.offsetTop + fila!.offsetHeight / 2 - lado * 0.33 + 'px';
  for (const medida of ['width', 'height', 'left', 'top'] as const)
    $<TelaPintada>('kit-parede').style[medida] = estilo[medida];
  if (palco.classList.contains('fixo')) desenhaGiro(pose.visao, 'k');
}
