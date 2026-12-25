import { $, campoDaFrase, escreveEm, menosMovimento, tocado, todos } from '../apoio/dom';
import { desenhaVerso } from '../cena/verso';
import { aproximaVerso, mostraVista, vistaBase } from '../cena/vistas';
import { atual, loja } from '../estado/loja';

// etapas: toque na aba, arraste o painel ou use Continuar
let etapaDestino: number | null = null;

let relogioDestino = 0;

export function marcaEtapa() {
  todos('[data-et]').forEach((b, i) => {
    const v = '' + (i == atual().etapa);
    if (b.getAttribute('aria-selected') != v) b.setAttribute('aria-selected', v);
    b.classList.toggle('foi', i < atual().etapa);
  });
  escreveEm('continuar', atual().etapa < 2 ? 'Continuar' : loja.editando >= 0 ? 'Salvar' : 'Adicionar');
  $('adicionar-ja').hidden = atual().etapa == 2;
  $('adicionar-ja').setAttribute(
    'aria-label',
    loja.editando >= 0 ? 'Salvar agora' : 'Adicionar agora, sem ver as outras etapas',
  );
}

export function vaiParaEtapa(etapa: number, desliza: boolean | 'ja' = true) {
  if (document.activeElement == campoDaFrase && etapa != 1) campoDaFrase.blur();
  atual().etapa = etapa;
  marcaEtapa();
  desenhaVerso();
  etapa == 1 && atual().versao == 'par'
    ? aproximaVerso()
    : mostraVista(etapa == 2 && atual().caixa ? 'caixa' : vistaBase());
  if (desliza) {
    etapaDestino = etapa;
    clearTimeout(relogioDestino);
    relogioDestino = setTimeout(() => (etapaDestino = null), 700);
    $('paineis').scrollTo({
      left: etapa * $('paineis').clientWidth,
      behavior: menosMovimento || desliza == 'ja' ? 'instant' : 'smooth',
    });
  }
}

export function ligaEtapas() {
  $('paineis').addEventListener(
    'scroll',
    () => {
      if (!loja.peca) return;
      const etapa = Math.round($('paineis').scrollLeft / $('paineis').clientWidth);
      if (etapaDestino !== null) {
        if (etapa == etapaDestino && Math.abs($('paineis').scrollLeft - etapa * $('paineis').clientWidth) < 2)
          etapaDestino = null;
        return;
      }
      if (etapa != atual().etapa) vaiParaEtapa(etapa, false);
    },
    { passive: true },
  );
  $('etapas').onclick = (e) => {
    const botao = tocado(e, '[data-et]');
    if (botao) vaiParaEtapa(+botao.dataset.et!);
  };
}
