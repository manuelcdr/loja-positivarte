import { $, todos, um } from '../apoio/dom';
import { loja } from '../estado/loja';
import { DETALHES, ENFEITES } from './enfeites';

// encaixe: cada peça ocupa a altura que tem e a próxima sobe. No celular, um detalhe no começo de uma coluna
// e outro no fim da coluna ao lado desencontram as placas e deixam as duas alinhadas antes de cada kit ou horizontal.
const LADOS = ['dir', 'esq', ''];

const PLACAS_POR_GRUPO = 6;

const PARES_DE_DETALHES = 7;

/** Placas seguidas até uma peça que ocupa a largura toda (kit ou horizontal). */
interface Trecho {
  placas: HTMLElement[];
  larga?: HTMLElement;
}

export function encaixaGrade() {
  const grade = $('grade');
  todos('.det,.lat', grade).forEach((x) => x.remove());
  const itens = [...grade.children] as HTMLElement[];
  const comDetalhes =
    !loja.filtro.umaPorVez &&
    !loja.filtro.busca &&
    !loja.filtro.soFavoritas &&
    loja.filtro.categoria != 'kits';
  // solta tudo antes de contar: um kit largo da medida anterior criaria colunas que não cabem mais
  itens.forEach((item) => (item.style.gridColumn = item.style.gridRow = ''));
  const colunas = getComputedStyle(grade).gridTemplateColumns.split(' ').length;
  let horizontais = 0;
  let altos = 0;
  let detalhes = 0;
  itens.forEach((item) => {
    if (item.matches('.kit')) {
      const placas = todos('.placa', item).length;
      const cabe = colunas > 2 && placas <= colunas;
      item.classList.toggle('igual', cabe);
      if (cabe) item.style.gridColumn = 'span ' + placas;
    }
    if (item.matches('.h')) {
      item.className = 'h ' + LADOS[horizontais++ % 3];
      if (comDetalhes && item.className != 'h ' && altos < 12)
        item.insertAdjacentHTML(
          'beforeend',
          `<div class="lat" data-bal>${ENFEITES.alta[altos++ % ENFEITES.alta.length]()}</div>`,
        );
    }
  });
  const novo = () => {
    const e = document.createElement('li');
    e.className = 'det';
    e.innerHTML = DETALHES[detalhes++]();
    return e;
  };
  if (comDetalhes && colunas > 2)
    itens
      .filter((item) => !item.matches('.kit,.h'))
      .forEach((item, i) => {
        if (i > 4 && i % 5 == 1 && detalhes < DETALHES.length) item.after(novo());
      });
  const espaco = loja.filtro.umaPorVez ? 36 : colunas == 2 ? 22 : 30;
  const linhasDe = (item: HTMLElement) => {
    // no kit do tamanho das outras, o que conta é a placa: o fundo ocupa o vão
    const peca = item.matches('.igual') ? um('.placa', item) : (item.firstElementChild as HTMLElement);
    return Math.ceil((peca.offsetHeight + espaco) / 2);
  };
  if (colunas != 2 || loja.filtro.umaPorVez) {
    const alturas = ([...grade.children] as HTMLElement[]).map((item) => [item, linhasDe(item)] as const);
    alturas.forEach(([item, n]) => (item.style.gridRow = 'auto / span ' + n));
    return;
  }
  const linhas = new Map(itens.map((item) => [item, linhasDe(item)] as const));
  const primeira = itens.find((item) => !item.matches('.kit,.h'));
  const linhasDoDetalhe = primeira ? Math.ceil(((primeira.clientWidth * 105) / 148 + espaco) / 2) : 0;
  const trechos: Trecho[] = [{ placas: [] }];
  itens.forEach((item) => {
    if (item.matches('.kit,.h')) {
      trechos.at(-1)!.larga = item;
      trechos.push({ placas: [] });
    } else trechos.at(-1)!.placas.push(item);
  });
  trechos.forEach((trecho, i) => {
    if (trecho.larga && trecho.placas.length % 2) {
      const proximo = trechos.slice(i + 1).find((x) => x.placas.length);
      if (proximo) trecho.placas.push(proximo.placas.shift()!);
    }
  });
  const topo = [1, 1];
  let coluna = 1;
  const coloca = (item: HTMLElement, c: number, n: number) => {
    item.style.gridColumn = String(c + 1);
    item.style.gridRow = `${topo[c]} / span ${n}`;
    topo[c] += n;
  };
  const colocaDetalhe = (c: number) => {
    const e = novo();
    grade.append(e);
    coloca(e, c, linhasDoDetalhe);
  };
  trechos.forEach((trecho, i) => {
    let faltam = trecho.placas;
    if (i == 0) {
      faltam.slice(0, 4).forEach((item) => coloca(item, topo[0] <= topo[1] ? 0 : 1, linhas.get(item)!));
      faltam = faltam.slice(4);
    }
    while (faltam.length) {
      const resto = faltam.length - PLACAS_POR_GRUPO;
      const grupo = faltam.slice(0, resto < 4 && resto > 0 ? faltam.length : PLACAS_POR_GRUPO);
      faltam = faltam.slice(grupo.length);
      const comPar =
        comDetalhes && grupo.length >= 4 && grupo.length % 2 == 0 && detalhes / 2 < PARES_DE_DETALHES;
      if (comPar) colocaDetalhe(coluna);
      grupo.forEach((item) => coloca(item, topo[0] <= topo[1] ? 0 : 1, linhas.get(item)!));
      if (comPar) colocaDetalhe(1 - coluna);
    }
    coluna = 1 - coluna;
    if (trecho.larga) {
      const t = Math.max(...topo);
      const n = linhas.get(trecho.larga)!;
      trecho.larga.style.gridColumn = '1 / -1';
      trecho.larga.style.gridRow = `${t} / span ${n}`;
      topo[0] = topo[1] = t + n;
    }
  });
}
