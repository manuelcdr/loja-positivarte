import { escapa, tocado, todos, um } from '../apoio/dom';
import { baixa, preparaDownload } from '../apoio/baixa';
import { PLACAS_COM_ARQUIVOS, PROVISORIO } from '../dados/moldes';
import { arteDe } from '../dados/artes';
import { arquivosDoItem } from '../regras/producao';
import { mostraAviso } from './aviso';
import type { ArquivoPronto } from '../producao/pacote';
import { montaArquivos, pacoteDe } from '../producao/pacote';
import type { Prancha } from '../producao/tracos';
import type { ItemDaSacola, Pedido } from '../tipos';

const linha = (id: string, nome: string, detalhe: string, baixavel: boolean) =>
  baixavel
    ? `<li data-arquivo="${id}"><button class="ver" aria-expanded="false" aria-label="Ampliar: ${nome}" disabled></button>` +
      `<span><b>${nome}</b><small>${detalhe}</small></span>` +
      `<button class="leve" data-baixa="${id}" aria-label="Baixar: ${nome}" disabled>Baixar</button></li>`
    : `<li><b>${nome}</b><small>${detalhe}</small></li>`;

/** As listas de um item, uma por placa. Os desenhos entram depois, em ligaArquivos. */
export const listasDeArquivos = (item: ItemDaSacola, posicao: number) =>
  arquivosDoItem(item)
    .map(({ id, arquivos }) => {
      const pronta = PLACAS_COM_ARQUIVOS.includes(id);
      return (
        `<div${pronta ? ` data-placa="${id}" data-item="${posicao}"` : ''}>` +
        (item.kit ? `<h4>${escapa(arteDe(id).frase)}</h4>` : '') +
        (pronta
          ? `<p class="recado">${PROVISORIO ? '<span><b>Moldes de teste.</b> Confira as medidas antes de cortar.</span>' : ''}` +
            '<button class="leve" data-baixa="tudo" disabled>Baixar tudo</button></p>'
          : '') +
        `<ul class="arquivos">${pronta ? linha('ficha', 'Ficha', 'Para acompanhar a peça na bancada', true) : ''}` +
        arquivos.map((a) => linha(a.id, a.nome, a.detalhe, pronta)).join('') +
        `</ul>${pronta ? '' : '<p class="nota">Os arquivos desta placa ainda não foram montados.</p>'}</div>`
      );
    })
    .join('');

const CORES = { corte: '#000', gravacao: '#d3180c', guia: '#0a8f3c' };

/** O mesmo desenho do arquivo, para conferir sem abrir o RDWorks. */
function desenho({ largura, altura, tracos, imagens = [], textos = [] }: Prancha) {
  const caminho = (pontos: number[][]) => pontos.map((p) => p.map((n) => n.toFixed(2)).join(' ')).join('L');
  const camadas = (Object.keys(CORES) as (keyof typeof CORES)[]).map((camada) => {
    const d = tracos
      .filter((t) => t.camada == camada)
      .map((t) => `M${caminho(t.pontos)}${t.fechado ? 'Z' : ''}`)
      .join('');
    // a gravação aparece cheia, como a laser vai queimar
    return d
      ? `<path d="${d}" fill="${camada == 'gravacao' ? CORES[camada] : 'none'}" fill-rule="evenodd" ` +
          `stroke="${camada == 'gravacao' ? 'none' : CORES[camada]}" vector-effect="non-scaling-stroke"/>`
      : '';
  });
  return (
    `<svg viewBox="-1 -1 ${largura + 2} ${altura + 2}" aria-hidden="true">` +
    imagens
      .map(({ jpeg, lugar: [x, y, l, a] }) => {
        const endereco = URL.createObjectURL(new Blob([jpeg], { type: 'image/jpeg' }));
        return `<image href="${endereco}" x="${x}" y="${y}" width="${l}" height="${a}"/>`;
      })
      .join('') +
    camadas.join('') +
    textos
      .map(
        (t) =>
          `<text x="${t.x}" y="${t.y}" font-size="${t.tamanho}"${t.forte ? ' font-weight="700"' : ''}>${escapa(t.texto)}</text>`,
      )
      .join('') +
    '</svg>'
  );
}

/** O desenho pronto de cada arquivo: redesenhar o painel não monta nem pisca de novo. */
const desenhos = new WeakMap<ArquivoPronto, string>();
const desenhoDe = (arquivo: ArquivoPronto) => {
  if (!desenhos.has(arquivo)) desenhos.set(arquivo, desenho(arquivo.prancha));
  return desenhos.get(arquivo)!;
};

export function ligaArquivos(corpo: HTMLElement, pedido: Pedido) {
  const listas = todos('[data-placa]', corpo);
  if (!listas.length) return;
  preparaDownload();
  listas.forEach((lista) => ligaLista(lista, pedido));
}

async function ligaLista(lista: HTMLElement, pedido: Pedido) {
  const posicao = Number(lista.dataset.item);
  const placa = lista.dataset.placa!;
  let arquivos: ArquivoPronto[];
  try {
    arquivos = await montaArquivos(pedido, pedido.itens[posicao], placa);
  } catch {
    if (lista.isConnected)
      mostraAviso('Os arquivos não carregaram', 'Tentar de novo', () => ligaLista(lista, pedido));
    return;
  }
  for (const arquivo of arquivos)
    um(`[data-arquivo="${arquivo.id}"] .ver`, lista).innerHTML = desenhoDe(arquivo);
  todos<HTMLButtonElement>('button', lista).forEach((x) => (x.disabled = false));
  // um pedido pode ter a mesma placa duas vezes, com frases diferentes: a posição separa as pastas
  const pasta = [pedido.numero, posicao + 1, placa, ...(PROVISORIO ? ['TESTE'] : [])].join('-');
  lista.onclick = async (e) => {
    const botao = tocado(e, 'button') as HTMLButtonElement | null;
    if (!botao) return;
    if (botao.matches('.ver')) {
      const aberto = botao.parentElement!.classList.toggle('grande');
      return botao.setAttribute('aria-expanded', String(aberto));
    }
    const arquivo = arquivos.find((a) => a.id == botao.dataset.baixa);
    botao.disabled = true;
    const problema = arquivo
      ? await baixa(`${pasta}-${arquivo.nome}`, arquivo.dados)
      : await baixa(pasta + '.zip', pacoteDe(arquivos, pasta));
    botao.disabled = false;
    if (problema) mostraAviso(problema, 'Certo', () => {});
  };
}
