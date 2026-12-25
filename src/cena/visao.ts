import { $, palco, um } from '../apoio/dom';
import { GRAU, inversa } from '../apoio/vetores';
import { desenhaGiro } from './giro';
import { alvo, pose } from './movimento';
import { cena } from '../estado/cena';
import { atual, loja } from '../estado/loja';
import type { Cenario } from '../tipos';

let deLado = false;

// em tela larga a parede pintada acabaria antes
export const giroMaximoDoKit = () => (innerWidth < 900 ? 64 : 48);

let kitDeLado = false;

let relogioDoKit = 0;

// depois de montadas, as placas do kit ficam em 3D o tempo todo: parar o giro não troca nada na tela
export function olhaKitDeLado(cenario: Cenario) {
  const junta = $('placas-juntas');
  const noKit = cenario == 'kit';
  const visao = noKit ? pose.visao : 0;
  const deLadoAgora = Math.abs(visao) > 0.05 || (noKit && Math.abs(alvo.visao) > 0.05);
  if (deLadoAgora && !kitDeLado) cena.recorte = null;
  kitDeLado = deLadoAgora;
  if (noKit) {
    clearTimeout(relogioDoKit);
    relogioDoKit = 0;
    if (junta.querySelector<HTMLElement>('.mini')) {
      if (!junta.classList.contains('k3d')) {
        const placas = junta.querySelectorAll<HTMLElement>('.mini');
        const comDedo = palco.classList.contains('arrasta');
        junta.classList.add('k3d');
        if (!comDedo) {
          placas.forEach((x) => x.classList.add('nova'));
          setTimeout(() => placas.forEach((x) => x.classList.remove('nova')), 520);
        }
      }
      junta.style.transform = `rotateX(-.575deg) rotateY(${visao.toFixed(2)}deg)`;
    }
  } else if (!relogioDoKit && junta.classList.contains('k3d'))
    relogioDoKit = setTimeout(() => {
      relogioDoKit = 0;
      if (loja.peca?.vista != 'kit') {
        junta.classList.remove('k3d');
        junta.style.transform = '';
      }
    }, 380);
  if (deLadoAgora) desenhaGiro(visao, 'k');
}

export function olhaDeLado(cenario: Cenario, decimetro: number) {
  olhaKitDeLado(cenario);
  const chao = um('.chao').style;
  const fotosDaCena = um('.fotos');
  const visao = cenario == 'parede' ? pose.visao : 0;
  const classes = palco.classList;
  const agora = Math.abs(cenario == 'kit' ? pose.visao : visao);
  const destino = cenario == 'parede' || cenario == 'kit' ? Math.abs(alvo.visao) : 0;
  // começa em 0,8 grau e só termina abaixo de 0,12: a folga evita ligar e desligar no fim do movimento
  const minimo = classes.contains('olhando') ? 0.12 : 0.8;
  classes.toggle('olhando', agora > minimo || destino > minimo);
  if (Math.abs(visao) < 0.05) {
    if (deLado) {
      deLado = false;
      chao.transform = chao.transition = fotosDaCena.style.transform = fotosDaCena.style.transition = '';
    }
    return;
  }
  if (!deLado) {
    cena.recorte = cena.medida = null;
    deLado = true;
    chao.transition = fotosDaCena.style.transition = 'none';
  }
  chao.transform = fotosDaCena.style.transform = levaParaOPlano(
    fotosDaCena,
    decimetro,
    0,
    visao,
    -(atual().versao == 'par' ? 0.065 : 0.035),
  );
  desenhaGiro(visao, 'p');
}

/**
 * Matriz que leva a foto da parede para o plano da parede vista de outro ângulo (homografia).
 * visaoDaFoto e visaoNova em graus; recuo = distância da placa até a parede, em dm.
 */
function levaParaOPlano(
  el: HTMLElement,
  decimetro: number,
  visaoDaFoto: number,
  visaoNova: number,
  recuo: number,
) {
  if (!cena.medida) {
    const zoom = $('zoom');
    cena.medida = [
      zoom.offsetWidth / 2 - (el.offsetLeft + el.offsetWidth / 2),
      zoom.offsetHeight / 2 - (el.offsetTop + el.offsetHeight / 2),
    ];
  }
  const distancia = decimetro * 8.6;
  const [ox, oy] = cena.medida;
  const d = recuo * decimetro;
  const cx = pose.camera * GRAU;
  const X = [Math.cos(cx), Math.sin(cx)];
  // linhas de Rx(cx)·Ry(ry)·Tz(d), sem a coluna z
  const pos = (ry: number) => {
    const c = Math.cos(ry);
    const s = Math.sin(ry);
    return [c, 0, 0, s * d, X[1] * s, X[0], 0, -X[1] * c * d, -X[0] * s, X[1], 0, X[0] * c * d];
  };
  const a = pos((6.6 + visaoDaFoto) * GRAU);
  const K = (r: number, q: number) =>
    r == 0
      ? distancia * a[q] - ox * a[8 + q]
      : r == 1
        ? distancia * a[4 + q] - oy * a[8 + q]
        : (q == 3 ? distancia : 0) - a[8 + q];
  const h = inversa([K(0, 0), K(0, 1), K(0, 3), K(1, 0), K(1, 1), K(1, 3), K(2, 0), K(2, 1), K(2, 3)]);
  const b = pos((6.6 + visaoNova) * GRAU);
  const M: number[] = [];
  for (let q = 0; q < 3; q++)
    for (let r = 0; r < 4; r++)
      M.push(r < 3 ? b[r * 4] * h[q] + b[r * 4 + 1] * h[3 + q] + b[r * 4 + 3] * h[6 + q] : h[6 + q]);
  const s = M[11];
  const col = (i: number) => M.slice(i * 4, i * 4 + 4).map((x) => x / s);
  return `matrix3d(${[...col(0), ...col(1), 0, 0, 1, 0, ...col(2)].map((x) => +x.toFixed(9)).join(',')})`;
}
