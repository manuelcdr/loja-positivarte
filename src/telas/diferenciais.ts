import { $, escreveEm, marca, menosMovimento, tela, tocado, todos } from '../apoio/dom';
import { carregaRelevo } from '../cena/relevo';
import { pintaRelevoPlano } from '../cena/relevo-plano';
import { naFilaDePintura } from '../cena/tinta';
import { acabamentoNaPeca } from '../dados/acabamentos';
import { arteDe, imagemDa } from '../dados/artes';
import { DIFERENCIAIS, FOLHAS, type Folha } from '../dados/diferenciais';
import { RELEVOS } from '../dados/relevos';
import { cena } from '../estado/cena';
import { atual, kitAberto, loja } from '../estado/loja';
import type { Caixa } from '../tipos';

// "Por dentro da placa": folhas que passam de lado, no fim do painel.

/** Tempo da placa pousar: rolar durante o voo faria as duas coisas brigarem. */
const DEPOIS_DO_POUSO = 1700;

const temRelevo = () => (kitAberto()?.artes ?? [atual().id]).every((id) => RELEVOS[id]);

export function mostraDiferenciais() {
  const { versao, id } = atual();
  const arte = arteDe(id);
  todos('.camadas').forEach((x) => {
    x.classList.toggle('deitada', !!arte.deitada);
    x.classList.toggle('fina', versao == 'cola');
  });
  todos<HTMLImageElement>('.camadas img').forEach((foto) => {
    if (foto.getAttribute('src') != imagemDa(arte)) foto.src = imagemDa(arte);
  });
  $('foto-dos-apoios').classList.toggle('fina', versao == 'cola');
  FOLHAS.forEach((folha) =>
    DIFERENCIAIS[folha][versao].forEach(({ titulo, texto }, i) => {
      escreveEm(`dentro-${folha}-${i}`, titulo);
      escreveEm(`dentro-${folha}-${i}-texto`, texto);
    }),
  );
  $('dentro-efeito3d').hidden = $('ponto-efeito3d').hidden = !temRelevo();
  if (aVista) pintaDetalhe();
}

/** Mostra o relevo de perto. Só pinta quando a pessoa chega aqui: a cena lá em cima tem a vez. */
let aVista = false;
let pintado = '';

function pintaDetalhe() {
  if (!temRelevo()) return;
  const { id } = atual();
  const acabamento = acabamentoNaPeca(RELEVOS[id], atual().acabamento);
  const pedido = id + (acabamento ?? '');
  if (pedido == pintado) return;
  pintado = pedido;
  naFilaDePintura(async () => {
    const folhas = await carregaRelevo(id);
    // sem a imagem agora, tenta de novo na próxima vez
    if (!folhas) return void (pintado == pedido && (pintado = ''));
    if (pintado != pedido) return;
    const placa = pintaRelevoPlano(id, folhas, folhas[4].naturalWidth, acabamento);
    const quadro = $<HTMLCanvasElement>('detalhe-em-relevo');
    const [x, y, largura, altura] = emVolta(RELEVOS[id].lugar, placa, quadro.width / quadro.height);
    quadro.getContext('2d')!.drawImage(placa, x, y, largura, altura, 0, 0, quadro.width, quadro.height);
    placa.width = 0;
  });
}

/** O pedaço da placa que mostra o relevo com folga em volta, sem passar da borda. */
function emVolta(lugar: Caixa, placa: HTMLCanvasElement, proporcao: number): Caixa {
  const FOLGA = 1.45;
  const l = (lugar[2] / 100) * placa.width;
  const a = (lugar[3] / 100) * placa.height;
  const largura = Math.min(Math.max(l, a * proporcao) * FOLGA, placa.width, placa.height * proporcao);
  const altura = largura / proporcao;
  const centraliza = (inicio: number, tamanho: number, janela: number, limite: number) =>
    Math.min(Math.max(inicio + tamanho / 2 - janela / 2, 0), limite - janela);
  return [
    centraliza((lugar[0] / 100) * placa.width, l, largura, placa.width),
    centraliza((lugar[1] / 100) * placa.height, a, altura, placa.height),
    largura,
    altura,
  ];
}

function vaiParaFolha(i: number, desliza = true) {
  const folhas = $('folhas-de-dentro');
  folhas.scrollTo({
    left: i * folhas.clientWidth,
    behavior: desliza && !menosMovimento ? 'smooth' : 'instant',
  });
}

function marcaPonto() {
  const folhas = $('folhas-de-dentro');
  const i = Math.round(folhas.scrollLeft / folhas.clientWidth);
  todos('button', $('pontos-de-dentro')).forEach((b, j) => {
    if ((b.getAttribute('aria-current') == 'true') != (i == j)) marca(b, 'aria-current', i == j);
  });
}

/** Cada placa que abre começa da primeira folha. */
export const voltaAPrimeiraFolha = () => vaiParaFolha(0, false);

/** Quem tocou num diferencial do mural vê a placa pousar e depois desce até a folha que o explica. */
export function levaAosDiferenciais(folha: Folha) {
  const { vez } = cena;
  vaiParaFolha(FOLHAS.indexOf(folha), false);
  setTimeout(() => {
    // se a pessoa já mexeu ou saiu, a tela é dela
    if (vez != cena.vez || !loja.peca || tela.scrollTop > 0 || tela.classList.contains('cheia')) return;
    $('por-dentro').scrollIntoView({ block: 'center', behavior: menosMovimento ? 'auto' : 'smooth' });
  }, DEPOIS_DO_POUSO);
}

export function ligaDiferenciais() {
  $('folhas-de-dentro').addEventListener('scroll', marcaPonto, { passive: true });
  $('pontos-de-dentro').onclick = (e) => {
    const ponto = tocado(e, 'button');
    if (ponto) vaiParaFolha(todos('button', $('pontos-de-dentro')).indexOf(ponto));
  };
  new IntersectionObserver(
    ([visto]) => {
      aVista = visto.isIntersecting;
      if (aVista && loja.peca) pintaDetalhe();
    },
    { root: tela },
  ).observe($('por-dentro'));
}
