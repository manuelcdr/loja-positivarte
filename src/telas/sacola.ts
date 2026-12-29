import { $, escapa, tocado } from '../apoio/dom';
import { vaiPara } from '../apoio/endereco';
import { arteDe, imagemDa } from '../dados/artes';
import { kitDe } from '../dados/kits';
import { aoMudar, atual, loja, trocaSacola } from '../estado/loja';
import { aoMudarAjustes, emFalta, precos } from '../estado/ajustes';
import { aoMudarPedidos, enderecoDoPedido, meusPedidos } from '../estado/pedidos';
import { faltaNoItem } from '../regras/materiais';
import {
  avisoDeDesconto,
  descontoDa,
  nomeDoDesconto,
  precoCheio,
  reais,
  resumoDaSacola,
} from '../regras/preco';
import { escolhasDoItem, itemDaPeca, juntaItem, mudaQuantidade } from '../regras/sacola';
import { abrePeca, voltaParaGaleria } from './abrir';
import { mostraAviso } from './aviso';
import { soltaEstrelas, voaParaSacola } from './brilho';
import { vaiParaEtapa } from './etapas';
import type { Arte, ItemDaSacola } from '../tipos';

export const FALTA_MATERIAL =
  'O relevo de uma das placas está em falta. Na sacola, edite ou tire essa placa para continuar.';

export function ligaSacola() {
  aoMudar(() => {
    if (!$('sacola').hidden) mostraSacola();
  });
  aoMudarAjustes(() => {
    $('faixas').innerHTML = '';
    if (!$('sacola').hidden) mostraSacola();
  });
  aoMudarPedidos(() => {
    if (!$('sacola').hidden) mostraSacola();
  });
  $('continuar').onclick = () =>
    atual().etapa < 2 ? vaiParaEtapa(atual().etapa + 1) : poeNaSacola($('continuar'));
  $('adicionar-ja').onclick = () => poeNaSacola($('adicionar-ja'));
  $('itens').onclick = (e) => {
    const botao = tocado(e, 'button');
    if (!botao) return;
    const dados = botao.dataset;
    if ('x' in dados) return fechaSacola();
    if (dados.acompanha) {
      fechaSacola();
      return vaiPara(dados.acompanha);
    }
    const i = Number(dados.m ?? dados.d ?? dados.r ?? dados.e);
    const item = loja.sacola[i];
    if (dados.e) {
      fechaSacola();
      return abrePeca(item.id, null, { escolha: item, naSacola: i });
    }
    if (dados.m) trocaSacola(mudaQuantidade(loja.sacola, i, +1));
    else if (dados.d && item.quantidade > 1) trocaSacola(mudaQuantidade(loja.sacola, i, -1));
    else {
      trocaSacola(loja.sacola.filter((x) => x != item));
      mostraAviso('Placa tirada da sacola', 'Desfazer', () =>
        trocaSacola([...loja.sacola.slice(0, i), item, ...loja.sacola.slice(i)]),
      );
    }
  };
  $('pagar').onclick = () => {
    fechaSacola();
    vaiPara('comprar');
  };
  $('abrir-sacola').onclick = abreSacola;
  $('fechar-sacola').onclick = fechaSacola;
  $('sacola').onclick = (e) => {
    if (e.target == $('sacola')) fechaSacola();
  };
}

/** Põe a peça aberta na sacola e volta para a galeria. Se ela veio da sacola para ser editada, troca a antiga. */
function poeNaSacola(botao: HTMLElement) {
  const { id } = atual();
  const item = itemDaPeca(atual());
  if (loja.editando >= 0) {
    trocaSacola(loja.sacola.map((x, i) => (i == loja.editando ? { ...item, quantidade: x.quantidade } : x)));
    voltaParaGaleria();
    setTimeout(abreSacola, 60);
    return;
  }
  trocaSacola(juntaItem(loja.sacola, item));
  soltaEstrelas(botao);
  const de = $('placa').getBoundingClientRect();
  voltaParaGaleria();
  setTimeout(() => {
    voaParaSacola(de, imagemDa(arteDe(id)));
    const resumo = resumoDaSacola(loja.sacola, precos());
    mostraAviso((resumo.proximaFaixa && avisoDeDesconto(resumo)) || 'Na sacola!', 'Ver sacola', abreSacola);
  }, 90);
}

export function abreSacola() {
  $('aviso').hidden = true;
  $('sacola').hidden = false;
  document.body.style.overflow = 'hidden';
  mostraSacola();
  $('fechar-sacola').focus({ preventScroll: true });
}

export function fechaSacola() {
  $('sacola').hidden = true;
  if (!loja.peca) document.body.style.overflow = '';
  $('abrir-sacola').focus({ preventScroll: true });
}

/** Um item da sacola: a arte (ou as artes do kit), o que foi escolhido, o preço e os botões. */
function linhaDaSacola(item: ItemDaSacola, i: number, resumo: ReturnType<typeof resumoDaSacola>) {
  const arte = arteDe(item.id);
  const kit = item.kit ? kitDe(item.kit) : null;
  const imagem = (a: Arte) => `<img src="${imagemDa(a)}" alt="">`;
  const foto = kit
    ? `<div class="mini">${kit.artes.map((id) => imagem(arteDe(id))).join('')}</div>`
    : `<div class="placa${arte.deitada ? ' h' : ''}">${imagem(arte)}</div>`;
  const frasesDoKit = Object.entries(item.frases ?? {})
    .map(([id, frase]) => `<p>Verso, ${escapa(arteDe(id).frase)}: “${escapa(frase)}”</p>`)
    .join('');
  const verso = !item.comFrase ? '' : kit ? frasesDoKit : `<p>No verso: “${escapa(item.frase)}”</p>`;
  const botoes =
    `<button class="m" data-d="${i}" aria-label="Diminuir">−</button><span>${item.quantidade}</span>` +
    `<button class="m" data-m="${i}" aria-label="Aumentar">+</button>` +
    `<button class="tx" data-e="${i}">Editar</button><button class="tx" data-r="${i}">Tirar</button>`;
  // só quando as peças têm descontos diferentes: aí a linha do total não explica sozinha
  const desconto = descontoDa(item, resumo.placas, precos());
  const doItem =
    (resumo.desconto == null && desconto ? `<p>${desconto}% de desconto nesta</p>` : '') +
    (faltaNoItem(item, emFalta())
      ? '<p class="erro">Este relevo está em falta. Edite para escolher outro ou seguir sem ele.</p>'
      : '');
  return (
    `<li>${foto}<div><b>${kit ? 'Kit ' + escapa(kit.nome) : escapa(arte.frase)}</b><p>${escolhasDoItem(item)}</p>${verso}` +
    `<b style="margin-top:4px">${reais(precoCheio(item, precos()) * item.quantidade)}</b>${doItem}` +
    `<div class="qt">${botoes}</div></div></li>`
  );
}

const SACOLA_VAZIA =
  '<li style="display:block;border:0;text-align:center;padding-top:60px">' +
  '<b style="font:700 24px Bellota">Sua sacola está vazia</b>' +
  '<p style="margin:8px 0 20px">Tem uma placa esperando por você na parede.</p>' +
  '<button class="cta" data-x>Ver as placas</button></li>';

/** O caminho de volta para o último pedido feito neste aparelho. */
function linhaDoPedido() {
  const pedido = meusPedidos().at(-1);
  if (!pedido) return '';
  return (
    '<li style="display:block;border:0;text-align:center">' +
    `<button class="leve" data-acompanha="${enderecoDoPedido(pedido)}">Acompanhar o pedido ${pedido.numero}</button></li>`
  );
}

function mostraSacola() {
  const resumo = resumoDaSacola(loja.sacola, precos());
  const falta = loja.sacola.some((item) => faltaNoItem(item, emFalta()));
  $<HTMLButtonElement>('pagar').disabled = falta;
  $('nota-pagamento').textContent = falta
    ? 'Edite ou tire a placa com o relevo em falta para finalizar.'
    : (resumo.valor && loja.sacola.some((item) => item.caixa) ? 'O desconto não vale sobre a caixa. ' : '') +
      (precos().pix ? `No Pix tem ${precos().pix}% de desconto. ` : '') +
      'Frete, cupom e pagamento entram na próxima etapa.';
  $('fechamento').hidden = !loja.sacola.length;
  $('itens').innerHTML =
    (loja.sacola.map((item, i) => linhaDaSacola(item, i, resumo)).join('') || SACOLA_VAZIA) + linhaDoPedido();
  const { faixas } = precos();
  const maiorFaixa = faixas.at(-1)?.[0] ?? 1;
  $('faixas').hidden = !faixas.length;
  $('total-sacola').textContent = reais(resumo.total);
  $('falta-para-desconto').textContent = avisoDeDesconto(resumo);
  $('linha-desconto').hidden = !resumo.valor;
  $('nome-desconto').textContent = nomeDoDesconto(resumo);
  $('valor-desconto').textContent = '− ' + reais(resumo.valor);
  if (!$('faixas').firstChild)
    $('faixas').innerHTML =
      '<i></i><i style="width:0"></i>' +
      faixas
        .map(
          ([q, x]) =>
            `<span style="left:${(q / maiorFaixa) * 100}%"><svg><use href="#estrela"/></svg>${q} ${q == 1 ? 'placa' : 'placas'}<br>${x}%</span>`,
        )
        .join('');
  requestAnimationFrame(() => {
    ($('faixas').children[1] as HTMLElement).style.width =
      Math.min(resumo.placas / maiorFaixa, 1) * 100 + '%';
  });
  faixas.forEach(([q], i) => $('faixas').children[i + 2].classList.toggle('ok', resumo.placas >= q));
}
