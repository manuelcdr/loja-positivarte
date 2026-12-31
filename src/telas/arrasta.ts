// Pegar um cartão de uma lista e levar para outra coluna. Com o mouse é só puxar. Com o dedo é preciso segurar um
// pouco antes, senão não daria mais para rolar a tela passando por cima dos cartões.
import { menosMovimento, tocado, vibra } from '../apoio/dom';

/** Em milésimos: menos que isso e quem só quer rolar pega o cartão sem querer. */
const SEGURA = 280;
/** Em pontos: menos que isso é um toque que tremeu. */
const FOLGA = 7;
/** Em pontos: perto assim da beira, as colunas andam sozinhas. */
const BEIRA = 60;
/** Em pontos por milésimo, com o dedo bem na beira. */
const PRESSA = 0.6;

export interface Arrasto {
  cartao: string;
  /** Este pode sair do lugar? É aqui que se explica por que não. */
  pode: (cartao: HTMLElement) => boolean;
  /** Em que coluna cai se soltar neste ponto. */
  coluna: (x: number, y: number) => string | null;
  /** Mudou a coluna embaixo do dedo. null = nenhuma, ou acabou. */
  passa: (coluna: string | null) => void;
  /** Soltou. É aqui que o cartão muda de lugar na página; o voo até lá é por conta daqui. */
  solta: (cartao: HTMLElement, coluna: string | null) => void;
}

let desiste: (() => void) | null = null;
/** Com um cartão no ar, a tela não pode ser redesenhada embaixo dele. */
export const arrastando = () => !!desiste;

let relogioDoEncaixe = 0;

/** Quanto o quadro precisa estar rolado para a coluna aparecer: no celular, encostada no começo. */
export function rolagemDa(quadro: HTMLElement, coluna: HTMLElement) {
  const fim = quadro.scrollWidth - quadro.clientWidth;
  const comeco = coluna.offsetLeft - (parseFloat(getComputedStyle(quadro).scrollPaddingLeft) || 0);
  const encaixa = getComputedStyle(coluna).scrollSnapAlign != 'none';
  const daParaVer =
    coluna.offsetLeft >= quadro.scrollLeft &&
    coluna.offsetLeft + coluna.offsetWidth <= quadro.scrollLeft + quadro.clientWidth;
  return daParaVer && !encaixa ? quadro.scrollLeft : Math.max(0, Math.min(fim, comeco));
}

/** Solta as colunas do encaixe até `ms` depois: rolando por aqui, ele daria um tranco. */
export function semEncaixe(quadro: HTMLElement, ms?: number) {
  clearTimeout(relogioDoEncaixe);
  quadro.classList.add('sem-encaixe');
  if (ms) relogioDoEncaixe = setTimeout(() => quadro.classList.remove('sem-encaixe'), ms);
}

export function ligaArrasto(quadro: HTMLElement, arrasto: Arrasto) {
  // tem de estar ligado antes de o dedo encostar: depois, o navegador já decidiu que vai rolar
  quadro.addEventListener('touchmove', (e) => desiste && e.cancelable && e.preventDefault(), {
    passive: false,
  });
  // segurar uma foto abriria o menu do navegador, e puxar levaria só a foto
  quadro.addEventListener('contextmenu', (e) => {
    if ((e as PointerEvent).pointerType != 'mouse' && tocado(e, arrasto.cartao)) e.preventDefault();
  });
  quadro.addEventListener('dragstart', (e) => e.preventDefault());
  quadro.addEventListener('pointerdown', (e) => {
    const cartao = tocado(e, arrasto.cartao);
    if (cartao && e.isPrimary && !e.button && !desiste) segura(quadro, arrasto, cartao, e);
  });
}

/** Soltar o cartão não é tocar nele. Já o próximo toque, por mais rápido que venha, é de verdade. */
function engoleOClique() {
  const passou = new AbortController();
  const ouvido = { capture: true, signal: passou.signal };
  addEventListener(
    'click',
    (e) => {
      e.stopPropagation();
      e.preventDefault();
    },
    ouvido,
  );
  addEventListener('pointerdown', () => passou.abort(), ouvido);
  setTimeout(() => passou.abort(), 80);
}

function segura(quadro: HTMLElement, arrasto: Arrasto, cartao: HTMLElement, inicio: PointerEvent) {
  const dedo = inicio.pointerType != 'mouse';
  const ouvidos = new AbortController();
  const ouve = <K extends keyof WindowEventMap>(tipo: K, faz: (e: WindowEventMap[K]) => void) =>
    addEventListener(tipo, faz, { signal: ouvidos.signal, capture: true });
  const relogio = dedo ? setTimeout(pega, SEGURA) : 0;
  let [x, y] = [inicio.clientX, inicio.clientY];
  let noAr: HTMLElement | null = null;
  let lugar = cartao.getBoundingClientRect();
  let coluna: string | null = null;
  let quadroDeAntes = 0;

  const andou = (folga: number) => Math.hypot(x - inicio.clientX, y - inicio.clientY) > folga;
  const onde = () => `translate(${x - inicio.clientX}px, ${y - inicio.clientY}px)`;
  /**
   * Manda o dedo. Mas quem pegou o cartão pela ponta vê ele quase todo na coluna ao lado com o dedo ainda na de
   * antes: aí vale onde está o meio do cartão.
   */
  const destino = () => {
    const doDedo = arrasto.coluna(x, y);
    const { top, bottom } = quadro.getBoundingClientRect();
    if (doDedo != cartao.closest<HTMLElement>('[data-coluna]')?.dataset.coluna || y < top || y > bottom)
      return doDedo;
    return arrasto.coluna(lugar.left + lugar.width / 2 + x - inicio.clientX, y);
  };
  const larga = () => {
    clearTimeout(relogio);
    ouvidos.abort();
    desiste = null;
  };

  function pega() {
    if (!cartao.isConnected || !arrasto.pode(cartao)) return larga();
    lugar = cartao.getBoundingClientRect();
    noAr = cartao.cloneNode(true) as HTMLElement;
    noAr.classList.add('no-ar');
    noAr.inert = true;
    for (const nome of Object.keys(noAr.dataset)) delete noAr.dataset[nome];
    Object.assign(noAr.style, {
      left: lugar.left + 'px',
      top: lugar.top + 'px',
      width: lugar.width + 'px',
      height: lugar.height + 'px',
      transform: onde(),
    });
    document.body.append(noAr);
    cartao.classList.add('saiu');
    quadro.classList.add('arrastando');
    semEncaixe(quadro);
    desiste = () => fim(null);
    if (dedo) vibra(12);
    quadroDeAntes = performance.now();
    requestAnimationFrame(anda);
  }

  function anda(agora: number) {
    if (!noAr || !desiste) return;
    const ms = Math.min(32, agora - quadroDeAntes);
    quadroDeAntes = agora;
    noAr.style.transform = onde();
    const { left, right, top, bottom } = quadro.getBoundingClientRect();
    // quem pega um cartão que já está na beira ainda não pediu para as colunas andarem
    if (y > top && y < bottom && Math.abs(x - inicio.clientX) > 2 * FOLGA) {
      const perto = Math.max(x - (right - BEIRA), 0) - Math.max(left + BEIRA - x, 0);
      if (perto) quadro.scrollLeft += Math.max(-1, Math.min(1, perto / BEIRA)) * PRESSA * ms;
    }
    const nova = destino();
    if (nova != coluna) arrasto.passa((coluna = nova));
    requestAnimationFrame(anda);
  }

  function fim(aqui: string | null) {
    const voador = noAr!;
    noAr = null;
    larga();
    arrasto.passa(null);
    quadro.classList.remove('arrastando');
    // a tela mudou com o cartão no ar: não há mais para onde voltar
    if (!quadro.isConnected) return voador.remove();
    arrasto.solta(cartao, aqui);
    pousa(voador);
  }

  /** O cartão já está no lugar novo: o que estava no dedo voa até ele e some. */
  function pousa(voador: HTMLElement) {
    const chegou = () => {
      voador.remove();
      cartao.classList.remove('saiu');
    };
    const casa = cartao.closest<HTMLElement>('[data-coluna]');
    if (!casa) return chegou();
    const lista = cartao.closest('ul')!;
    const [c, l] = [cartao.getBoundingClientRect(), lista.getBoundingClientRect()];
    lista.scrollTop += Math.max(0, c.bottom - l.bottom + 8) - Math.max(0, l.top - c.top + 8);
    const rolagem = rolagemDa(quadro, casa);
    const { left, top } = cartao.getBoundingClientRect();
    const ate = left - (rolagem - quadro.scrollLeft);
    semEncaixe(quadro, 600);
    quadro.scrollTo({ left: rolagem, behavior: menosMovimento ? 'auto' : 'smooth' });
    if (menosMovimento) return chegou();
    voador
      .animate(
        [
          { transform: voador.style.transform },
          { transform: `translate(${ate - lugar.left}px, ${top - lugar.top}px)` },
        ],
        { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' },
      )
      .finished.then(chegou, chegou);
  }

  ouve('pointermove', (e) => {
    if (e.pointerId != inicio.pointerId) return;
    [x, y] = [e.clientX, e.clientY];
    if (noAr || !andou(FOLGA)) return;
    // o dedo que anda antes da hora está rolando a tela
    if (dedo) larga();
    else pega();
  });
  ouve('pointerup', (e) => {
    if (e.pointerId != inicio.pointerId) return;
    if (!noAr) return larga();
    engoleOClique();
    [x, y] = [e.clientX, e.clientY];
    fim(destino());
  });
  ouve('pointercancel', (e) => {
    if (e.pointerId == inicio.pointerId) (noAr ? () => fim(null) : larga)();
  });
  ouve('keydown', (e) => {
    if (!noAr || e.key != 'Escape') return;
    e.stopImmediatePropagation();
    fim(null);
  });
  ouve('hashchange', () => (noAr ? fim(null) : larga()));
}
