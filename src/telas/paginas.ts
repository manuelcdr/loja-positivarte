import { $, escapa } from '../apoio/dom';
import { vaiPara } from '../apoio/endereco';
import { EMPRESA } from '../dados/empresa';
import { PAGINAS, type Pagina } from '../dados/paginas';

/** O que ainda falta preencher aparece marcado, para ninguém esquecer. */
const texto = (t: string) => escapa(t).replace(/\[[^\]]+\]/g, (falta) => `<mark>${falta}</mark>`);

/** As páginas de informação: contato, trocas, entrega e privacidade. */
export function mostraPagina(corpo: HTMLElement, pagina: Pagina) {
  corpo.innerHTML =
    `<div class="leitura">${pagina.partes
      .map(
        ({ titulo, textos }) =>
          `<section>${titulo ? `<h2>${titulo}</h2>` : ''}${textos.map((t) => `<p>${texto(t)}</p>`).join('')}</section>`,
      )
      .join('')}` +
    `<p class="nota">${texto(`${EMPRESA.razaoSocial}, CNPJ ${EMPRESA.cnpj}. ${EMPRESA.endereco}.`)}</p>` +
    '<div class="fila-conta">' +
    PAGINAS.filter((p) => p != pagina)
      .map((p) => `<button class="leve" data-pagina="${p.id}">${p.titulo}</button>`)
      .join('') +
    '</div></div>';
  corpo
    .querySelectorAll<HTMLElement>('[data-pagina]')
    .forEach((b) => (b.onclick = () => vaiPara(b.dataset.pagina!)));
}

/** O pé da galeria. */
export function ligaPe() {
  $('pe-paginas').innerHTML = PAGINAS.map((p) => `<button data-pagina="${p.id}">${p.titulo}</button>`).join(
    '',
  );
  $('pe-paginas').onclick = (e) => {
    const botao = (e.target as Element).closest<HTMLElement>('[data-pagina]');
    if (botao) vaiPara(botao.dataset.pagina!);
  };
  $('pe-empresa').innerHTML = texto(`${EMPRESA.razaoSocial}, CNPJ ${EMPRESA.cnpj}`);
}
