import { $, escreveEm, menosMovimento } from '../apoio/dom';
import { arteDe, imagemDa } from '../dados/artes';
import { DIFERENCIAIS, TAMBEM_TEM } from '../dados/diferenciais';
import { cena } from '../estado/cena';
import { atual, loja } from '../estado/loja';

/** Tempo da placa pousar: rolar durante o voo faria as duas coisas brigarem. */
const DEPOIS_DO_POUSO = 1700;

/** "Feita para durar", no painel: a placa aberta em camadas e o que cada uma faz. */
export function mostraDiferenciais() {
  const { versao } = atual();
  const arte = arteDe(atual().id);
  const camadas = $('camadas');
  camadas.classList.toggle('deitada', !!arte.deitada);
  camadas.classList.toggle('fina', versao == 'cola');
  const foto = $<HTMLImageElement>('camada-da-arte');
  if (foto.getAttribute('src') != imagemDa(arte)) foto.src = imagemDa(arte);
  DIFERENCIAIS[versao].forEach(({ titulo, texto }, i) => {
    escreveEm('diferencial-' + i, titulo);
    escreveEm(`diferencial-${i}-texto`, texto);
  });
  escreveEm('tambem-tem', TAMBEM_TEM[versao]);
}

/** Quem tocou num diferencial do mural vê a placa pousar e depois desce até a explicação. */
export function levaAosDiferenciais() {
  const { vez } = cena;
  const tela = $('tela');
  setTimeout(() => {
    // se a pessoa já mexeu ou saiu, a tela é dela
    if (vez != cena.vez || !loja.peca || tela.scrollTop > 0 || tela.classList.contains('cheia')) return;
    $('feita-para-durar').scrollIntoView({ block: 'center', behavior: menosMovimento ? 'auto' : 'smooth' });
  }, DEPOIS_DO_POUSO);
}
