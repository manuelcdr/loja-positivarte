/** Elemento da página pelo id. Todos os ids usados aqui existem no index.html. */
export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** Primeiro elemento que combina com o seletor, quando se sabe que ele existe. */
export const um = <T extends Element = HTMLElement>(seletor: string, dentro: ParentNode = document) =>
  dentro.querySelector(seletor) as T;

export const todos = <T extends Element = HTMLElement>(seletor: string, dentro: ParentNode = document) => [
  ...dentro.querySelectorAll<T>(seletor),
];

/** A área de cima da tela da peça, onde a cena acontece. */
export const palco = $('palco');

/** A tela da peça inteira: a cena e o painel com as etapas. */
export const tela = $('tela');

export const campoDaFrase = $<HTMLTextAreaElement>('campo-frase');

export const campoDaBusca = $<HTMLInputElement>('busca');

export const escapa = (texto: string) => texto.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const menosMovimento = matchMedia('(prefers-reduced-motion:reduce)').matches;

export const pausa = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export const escreveEm = (id: string, texto: string) => {
  const el = $(id);
  if (el.textContent !== texto) el.textContent = texto;
};

export const telaDeToque = () => matchMedia('(pointer:coarse)').matches && innerWidth < 900;

/** Liga ou desliga um atributo como aria-pressed e aria-checked. */
export const marca = (el: Element, atributo: string, ligado: boolean) =>
  el.setAttribute(atributo, String(ligado));

/** O elemento que foi tocado, ou o pai dele que combina com o seletor. */
export const tocado = (e: Event, seletor: string) => (e.target as Element).closest<HTMLElement>(seletor);

/** Vibração curta, onde o celular permite. */
export const vibra = (ms = 8) => navigator.vibrate?.(ms);
