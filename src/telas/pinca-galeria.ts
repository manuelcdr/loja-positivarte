import { $, menosMovimento, todos, vibra } from '../apoio/dom';
import { loja } from '../estado/loja';
import { mostraGaleria } from './galeria';

export function ligaPincaDaGaleria() {
  $('ver-uma').onclick = () => mudaTamanho(true);
  $('ver-varias').onclick = () => mudaTamanho(false);

  const mural = $('mural');
  const grade = $('grade');
  let gesto: { d: number; x: number; y: number; ok?: boolean } | null = null;
  const distancia = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  mural.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length == 2 && !loja.peca) {
        const t = e.touches;
        const b = grade.getBoundingClientRect();
        const x = (t[0].clientX + t[1].clientX) / 2;
        const y = (t[0].clientY + t[1].clientY) / 2;
        gesto = { d: distancia(t), x, y };
        grade.style.transformOrigin = `${x - b.left}px ${y - b.top}px`;
        grade.classList.add('pinca');
      }
    },
    { passive: true },
  );
  mural.addEventListener(
    'touchmove',
    (e) => {
      if (!gesto || gesto.ok || e.touches.length != 2) return;
      const abriu = distancia(e.touches) / gesto.d;
      fimDaPinca = Date.now();
      if ((!loja.filtro.umaPorVez && abriu > 1.32) || (loja.filtro.umaPorVez && abriu < 0.76)) {
        gesto.ok = true;
        grade.style.transform = '';
        grade.classList.remove('pinca');
        vibra();
        return mudaTamanho(!loja.filtro.umaPorVez, gesto.x, gesto.y);
      }
      if (!menosMovimento)
        grade.style.transform = `scale(${1 + Math.max(-0.12, Math.min(0.14, (abriu - 1) * (abriu > 1 == !loja.filtro.umaPorVez ? 0.42 : 0.14)))})`;
    },
    { passive: true },
  );
  const termina = (e: TouchEvent) => {
    if (!gesto || e.touches.length > 1) return;
    if (!gesto.ok) {
      const parou = grade.style.transform;
      grade.style.transform = '';
      if (parou)
        grade.animate([{ transform: parou }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
    }
    grade.classList.remove('pinca');
    gesto = null;
    fimDaPinca = Date.now();
  };
  mural.addEventListener('touchend', termina);
  mural.addEventListener('touchcancel', termina);
  mural.addEventListener(
    'click',
    (e) => {
      if (Date.now() - fimDaPinca < 350) {
        e.stopPropagation();
        e.preventDefault();
      }
    },
    true,
  );
}

// pinça na galeria: abrir os dedos mostra uma placa por vez, fechar volta para várias. A placa sob os dedos continua no lugar
function mudaTamanho(uma: boolean, x?: number, y?: number) {
  if (loja.filtro.umaPorVez == uma) return;
  const grade = $('grade');
  const seletorDe = (t: HTMLElement) =>
    t.dataset.abre ? `[data-abre="${t.dataset.abre}"]` : `[data-kit="${t.dataset.kit}"]`;
  let alvoDaVista = '';
  if (x !== undefined && y !== undefined) {
    let menor = 1e9;
    for (const cartao of todos('li>[data-abre],li>[data-kit]', grade)) {
      const lugar = cartao.getBoundingClientRect();
      const d = Math.hypot(
        Math.max(lugar.left - x!, 0, x! - lugar.right),
        Math.max(lugar.top - y, 0, y - lugar.bottom),
      );
      if (d < menor) {
        menor = d;
        alvoDaVista = seletorDe(cartao);
      }
    }
  }
  loja.filtro.umaPorVez = uma;
  mostraGaleria();
  grade.classList.add('sem');
  const cartao = alvoDaVista ? grade.querySelector(alvoDaVista) : null;
  if (cartao) {
    const lugar = cartao.getBoundingClientRect();
    const naoCabe = lugar.height > innerHeight - 90;
    scrollTo({
      top:
        scrollY +
        (naoCabe
          ? lugar.top - 76
          : lugar.top +
            lugar.height / 2 -
            Math.min(Math.max(y!, 60 + lugar.height / 2), innerHeight - 20 - lugar.height / 2)),
      behavior: 'instant',
    });
  }
  if (!menosMovimento) {
    const area = grade.getBoundingClientRect();
    const centro = `${x === undefined ? '50%' : x - area.left + 'px'} ${y === undefined ? '0px' : y - area.top + 'px'}`;
    grade.animate(
      [
        { transform: `scale(${uma ? 0.72 : 1.22})`, transformOrigin: centro, opacity: 0.25 },
        { transform: 'none', transformOrigin: centro, opacity: 1 },
      ],
      { duration: 380, easing: 'cubic-bezier(.2,1,.3,1)' },
    );
  }
}

let fimDaPinca = 0;
