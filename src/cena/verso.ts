import { $, escapa } from '../apoio/dom';
import { arteDe } from '../dados/artes';
import { cena } from '../estado/cena';
import { atual, loja } from '../estado/loja';

const MARCA_GRAVADA =
  '<div class="marca"><svg><use href="#estrela"/></svg><svg><use href="#logotipo"/></svg></div>';

function fotoDoVerso(comSuporte: boolean, deitada: boolean, comFrase: boolean) {
  if (!comSuporte) return deitada ? 'verso-cola-h.webp' : 'verso-cola.webp';
  if (deitada) return 'verso-h.webp';
  return comFrase ? 'verso-frase.webp' : 'verso.webp';
}

/** O verso da placa: as fitas na versão só colar, ou a madeira com a marca e a frase gravada. */
export function desenhaVerso() {
  const tras = $('tras');
  if (!tras) return;
  const comSuporte = atual().versao == 'par';
  const mostraFrase = comSuporte && (!!atual().frase.trim() || atual().etapa == 1);
  const deitada = arteDe(atual().id).deitada;
  tras.style.backgroundImage = `url(${fotoDoVerso(comSuporte, deitada, mostraFrase)})`;
  if (!comSuporte) {
    tras.innerHTML = '<div class="fita" style="top:14%"></div><div class="fita" style="top:80%"></div>';
    return;
  }
  if (!mostraFrase) {
    tras.innerHTML = deitada ? MARCA_GRAVADA : '';
    cena.fraseAnterior = '';
    return;
  }
  const frase = atual().frase || '';
  const vazia = !frase.trim();
  const texto = vazia ? 'Sua frase aqui' : frase;
  let iguais = 0;
  while (iguais < cena.fraseAnterior.length && cena.fraseAnterior[iguais] == texto[iguais]) iguais++;
  const novas =
    !vazia && texto.length > cena.fraseAnterior.length ? texto.length - cena.fraseAnterior.length : 0;
  // cada letra nova entra com o efeito de queima; ao colar um texto, uma depois da outra
  const atraso = (i: number) => (novas > 2 ? (i - iguais) * 28 : 0);
  const letras = [...texto].map((letra, i) =>
    i >= iguais && i < iguais + novas
      ? `<i class="novo" style="animation-delay:${atraso(i)}ms">${escapa(letra)}</i>`
      : escapa(letra),
  );
  const fonte = atual().letra == 'mao' ? 'Caveat' : 'Bellota';
  tras.innerHTML =
    MARCA_GRAVADA +
    `<div class="msg${vazia ? ' vaz' : ''}" style="font-family:${fonte},cursive"><p>${letras.join('')}</p></div>`;
  cena.fraseAnterior = vazia ? '' : texto;
  ajustaLetra();
}

/** Diminui a letra até a frase caber no espaço dela. */
export function ajustaLetra() {
  const campo = document.querySelector<HTMLElement>('.msg');
  if (!campo || !loja.peca) return;
  const linha = campo.firstElementChild as HTMLElement;
  const larguraPlaca = $('placa').offsetWidth;
  let tamanho = larguraPlaca * (arteDe(atual().id).deitada ? 0.1 : 0.17);
  do {
    linha.style.fontSize = tamanho + 'px';
    tamanho *= 0.94;
  } while (
    tamanho > 7 &&
    (linha.offsetHeight > campo.offsetHeight || linha.scrollWidth > campo.offsetWidth + 1)
  );
}
