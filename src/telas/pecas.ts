// O painel das peças: a lista e a edição de cada uma. Sem banco de dados, tudo vale só neste aparelho.
import { baixa, preparaDownload } from '../apoio/baixa';
import { $, escapa, tocado, todos, um } from '../apoio/dom';
import { vaiPara, volta } from '../apoio/endereco';
import { ARTES, arteDe, existeArte, imagemDa } from '../dados/artes';
import { KITS } from '../dados/kits';
import { RELEVOS } from '../dados/relevos';
import { SENTIMENTOS } from '../dados/sentimentos';
import { esqueceRelevo } from '../cena/relevo';
import { descartaTudo, doSite, excluiPeca, mudaPeca, mudaRelevo, temMudancas } from '../estado/catalogo';
import { ajustesDeAgora, relevoAprovado, relevoNaLoja } from '../estado/ajustes';
import { guardaAjuste } from '../estado/equipe';
import { COM_SERVIDOR } from '../dados/modo';
import { recadoDe } from '../apoio/servidor';
import { linhaDoRelevo } from '../regras/ajustes';
import { confereRelevo, foraDoPadrao } from '../regras/relevo';
import { todosOsPedidos } from '../estado/pedidos';
import { pacoteParaPublicar } from '../pecas/publica';
import { aVenda, temasDa } from '../regras/catalogo';
import { mostraAviso } from './aviso';
import { ligaMenuDoPainel, menuDoPainel } from './menu-do-painel';
import { podeTerPreco, resumoDoPreco } from './precos';
import { ligaTestesDaPeca, testesDaPeca } from './teste-de-relevo';
import {
  escolhidoDe,
  leQuadroDoRelevo,
  ligaQuadroDoRelevo,
  quadroDoRelevo,
  resumoDoRelevo,
} from './relevo-da-peca';
import type { Arte, Sentimento, Situacao } from '../tipos';

const SITUACOES: [Situacao | 'todas', string][] = [
  ['no-ar', 'No ar'],
  ['pausada', 'Pausadas'],
  ['arquivada', 'Arquivadas'],
  ['todas', 'Todas'],
];

/** O que estava na tela fica ao voltar da edição. */
const vista = { situacao: 'no-ar' as Situacao | 'todas', busca: '' };

const situacaoDe = (a: Arte) => a.situacao ?? 'no-ar';
export const semAcento = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export const miniatura = (a: Arte) =>
  `<span class="placa${a.deitada ? ' h' : ''}"><img src="${imagemDa(a)}" alt="" loading="lazy"></span>`;

function sobre(a: Arte) {
  const relevo = RELEVOS[a.id];
  return [
    temasDa(a)
      .map((t) => SENTIMENTOS[t][0])
      .join(' e '),
    !relevo
      ? ''
      : !relevoAprovado(a.id)
        ? 'relevo esperando aprovação'
        : relevoNaLoja(a.id)
          ? 'relevo em ' + resumoDoRelevo(relevoNaLoja(a.id)!)
          : 'relevo em falta',
    relevo && foraDoPadrao(relevo) ? 'fora do padrão' : '',
    a.deitada ? 'deitada' : '',
    a.real ? '' : 'arte de teste',
    doSite(a.id) ? '' : 'só neste aparelho',
  ]
    .filter(Boolean)
    .join(', ');
}

const doFiltro = () =>
  // as novas primeiro: são as que a pessoa acabou de fazer
  [...ARTES]
    .reverse()
    .filter(
      (a) =>
        (vista.situacao == 'todas' || situacaoDe(a) == vista.situacao) &&
        semAcento(a.frase).includes(semAcento(vista.busca.trim())),
    );

function linhas() {
  const lista = doFiltro();
  if (!lista.length)
    return `<li class="nada nota">${vista.busca ? 'Nenhuma peça com essas palavras aqui.' : 'Nenhuma peça aqui.'}</li>`;
  return lista
    .map(
      (a) =>
        `<li><button class="peca-linha" data-editar="${a.id}">${miniatura(a)}<span class="ptexto"><b>${escapa(a.frase)}</b>` +
        `<small>${sobre(a)}</small></span></button>` +
        `<button class="leve" data-alterna="${a.id}" aria-label="${aVenda(a) ? 'Pausar' : 'Pôr no ar'}: ${escapa(a.frase)}">${aVenda(a) ? 'Pausar' : 'Pôr no ar'}</button></li>`,
    )
    .join('');
}

/** Pausa, põe no ar ou arquiva, com volta. */
function poeEm(id: string, situacao: Situacao, redesenha: () => void) {
  const antes = situacaoDe(arteDe(id));
  const muda = (s: Situacao) => {
    mudaPeca(id, { situacao: s });
    redesenha();
  };
  muda(situacao);
  const feito = { 'no-ar': 'Peça no ar', pausada: 'Peça pausada', arquivada: 'Peça arquivada' }[situacao];
  mostraAviso(feito, 'Desfazer', () => muda(antes));
}

export function mostraPecas(corpo: HTMLElement) {
  preparaDownload();
  const quantas = (s: Situacao | 'todas') => ARTES.filter((a) => s == 'todas' || situacaoDe(a) == s).length;
  corpo.innerHTML =
    menuDoPainel('pecas') +
    '<div class="pecas-topo"><button class="cta" id="nova-peca">Nova peça</button>' +
    `<label class="campo"><span>Procurar pela frase</span><input type="search" id="busca-pecas" value="${escapa(vista.busca)}"></label></div>` +
    `<div class="pabas-pecas" role="group" aria-label="Situação">${SITUACOES.map(
      ([id, nome]) =>
        `<button data-situacao="${id}" aria-pressed="${id == vista.situacao}">${nome} <b>${quantas(id)}</b></button>`,
    ).join('')}</div>` +
    `<ul class="lista-pecas">${linhas()}</ul>` +
    `<div class="recado"><p><b>Só neste aparelho:</b> peça nova, relevo escolhido num teste, frase, tema e situação ainda não aparecem para os clientes. ` +
    `Para publicar, baixe o pacote e me mande na conversa.${COM_SERVIDOR ? ' As opções do relevo valem na hora.' : ''}</p>` +
    (temMudancas()
      ? '<button class="leve" id="publicar">Baixar para publicar</button><button class="leve" id="descartar">Descartar tudo</button>'
      : '<small class="nota">Nada mudou ainda.</small>') +
    '</div>';
  ligaMenuDoPainel(corpo);
  const redesenha = () => mostraPecas(corpo);
  $('nova-peca').onclick = () => vaiPara('pecas-nova');
  $<HTMLInputElement>('busca-pecas').oninput = (e) => {
    vista.busca = (e.target as HTMLInputElement).value;
    um('.lista-pecas', corpo).innerHTML = linhas();
  };
  todos('[data-situacao]', corpo).forEach(
    (b) =>
      (b.onclick = () => {
        vista.situacao = b.dataset.situacao as Situacao | 'todas';
        redesenha();
      }),
  );
  um('.lista-pecas', corpo).onclick = (e) => {
    const editar = tocado(e, '[data-editar]');
    if (editar) return vaiPara('pecas-editar-' + editar.dataset.editar);
    const alterna = tocado(e, '[data-alterna]');
    if (!alterna) return;
    const id = alterna.dataset.alterna!;
    poeEm(id, aVenda(arteDe(id)) ? 'pausada' : 'no-ar', redesenha);
  };
  const publicar = corpo.querySelector<HTMLButtonElement>('#publicar');
  if (publicar) publicar.onclick = () => baixaPacote(publicar);
  const descartar = corpo.querySelector<HTMLButtonElement>('#descartar');
  if (descartar)
    descartar.onclick = () =>
      confirma(descartar, 'Apagar as peças e mudanças daqui?', async () => {
        await descartaTudo();
        redesenha();
      });
}

export async function baixaPacote(botao: HTMLButtonElement) {
  const antes = botao.textContent;
  botao.disabled = true;
  botao.textContent = 'Juntando…';
  let erro = '';
  try {
    erro = await baixa('pecas-para-publicar.zip', await pacoteParaPublicar());
  } catch (e) {
    erro = (e as Error).message;
  }
  botao.disabled = false;
  botao.textContent = antes;
  if (erro) mostraAviso(erro, 'Ok', () => {});
}

/** Apagar pede um segundo toque no mesmo botão. */
export function confirma(botao: HTMLButtonElement, pergunta: string, faz: () => void) {
  if (botao.dataset.certeza) return faz();
  botao.dataset.certeza = '1';
  const antes = botao.textContent;
  botao.textContent = pergunta;
  botao.classList.add('perigo');
  setTimeout(() => {
    delete botao.dataset.certeza;
    botao.textContent = antes;
    botao.classList.remove('perigo');
  }, 4000);
}

const temPedido = (id: string) =>
  todosOsPedidos().some((p) =>
    p.itens.some((i) => (i.kit ? KITS.find((k) => k.id == i.kit)?.artes.includes(id) : i.id == id)),
  );

export function mostraEdicao(corpo: HTMLElement, id: string) {
  if (!existeArte(id)) {
    corpo.innerHTML =
      '<div class="fvazia"><h2>Essa peça não está aqui</h2><p>Ela pode ter sido cadastrada em outro aparelho.</p>' +
      '<button class="cta" id="ver-pecas">Ver as peças</button></div>';
    $('ver-pecas').onclick = () => vaiPara('pecas', true);
    return;
  }
  const arte = arteDe(id);
  const relevo = RELEVOS[id];
  const situacao = situacaoDe(arte);
  const kits = KITS.filter((k) => k.artes.includes(id)).map((k) => k.nome);
  const pedida = temPedido(id);
  corpo.innerHTML =
    `<div class="edicao"><div class="edicao-peca">${miniatura(arte)}<p class="nota">${sobre(arte)}</p>` +
    (aVenda(arte) ? '<button class="leve" id="ver-na-loja">Ver na loja</button>' : '') +
    '</div><form id="form-peca" novalidate>' +
    `<label class="campo"><span>Frase da arte</span><input name="frase" value="${escapa(arte.frase)}" maxlength="80"><small class="erro" hidden>Escreva a frase da peça.</small></label>` +
    camposDeTema(arte) +
    `<label class="guardar"><input type="checkbox" name="real" ${arte.real ? 'checked' : ''}>É arte final da Positivarte</label>` +
    '<button class="cta" type="submit">Salvar a peça</button></form>' +
    (relevo
      ? `<form id="form-relevo" novalidate>${quadroDoRelevo(relevo, escolhidoDe(relevo, ajustesDeAgora().relevos[id]), { noKit: !!kits.length })}` +
        '<button class="cta" type="submit">Salvar o relevo</button></form>'
      : '') +
    testesDaPeca(arte) +
    '<div class="edicao-acoes">' +
    (podeTerPreco(id)
      ? `<h2>Preço</h2><p>${resumoDoPreco({ id })}.</p><button class="leve" id="ver-preco">Mudar o preço desta peça</button>`
      : '') +
    '<h2 class="outra">Situação</h2>' +
    `<p>${{ 'no-ar': 'No ar: aparece na loja.', pausada: 'Pausada: não aparece na loja por enquanto.', arquivada: 'Arquivada: guardada fora da loja.' }[situacao]}</p>` +
    (kits.length
      ? `<p class="nota">Está no kit ${escapa(kits.join(' e '))}: fora do ar, o kit também sai da loja.</p>`
      : '') +
    '<div class="fila-conta">' +
    (situacao == 'no-ar'
      ? '<button class="leve" data-poe="pausada">Pausar</button>'
      : '<button class="leve" data-poe="no-ar">Pôr no ar</button>') +
    (situacao != 'arquivada' ? '<button class="leve" data-poe="arquivada">Arquivar</button>' : '') +
    (!doSite(id) && !pedida ? '<button class="leve" id="excluir">Excluir</button>' : '') +
    '</div>' +
    (doSite(id)
      ? '<p class="nota">Esta peça já está no site: aqui ela pode ser arquivada. Para apagar de vez, me peça na conversa.</p>'
      : pedida
        ? '<p class="nota">Já existe pedido com esta peça, então ela não pode ser excluída. Arquive.</p>'
        : '') +
    '</div></div>';
  const redesenha = () => mostraEdicao(corpo, id);
  ligaTestesDaPeca(corpo, arte);
  todos('[data-poe]', corpo).forEach(
    (b) => (b.onclick = () => poeEm(id, b.dataset.poe as Situacao, redesenha)),
  );
  const verNaLoja = corpo.querySelector<HTMLElement>('#ver-na-loja');
  if (verNaLoja) verNaLoja.onclick = () => vaiPara('placa-' + id);
  const verPreco = corpo.querySelector<HTMLElement>('#ver-preco');
  if (verPreco) verPreco.onclick = () => vaiPara('precos-placa-' + id);
  const excluir = corpo.querySelector<HTMLButtonElement>('#excluir');
  if (excluir)
    excluir.onclick = () =>
      confirma(excluir, 'Toque de novo para excluir', () => {
        esqueceRelevo(id);
        // a ficha sai na hora; só as imagens demoram. A lista precisa abrir já sem ela
        const apagando = excluiPeca(id);
        volta('pecas');
        void apagando.then(() => mostraAviso('Peça excluída', 'Ok', () => {}));
      });
  const form = $<HTMLFormElement>('form-peca');
  form.onsubmit = (e) => {
    e.preventDefault();
    const dados = new FormData(form);
    const frase = String(dados.get('frase')).trim();
    um('.campo .erro', form).hidden = !!frase;
    if (!frase) return;
    try {
      mudaPeca(id, {
        frase,
        ...temasEscolhidos(dados),
        real: dados.has('real'),
      });
    } catch (erro) {
      return mostraAviso((erro as Error).message, 'Ok', () => {});
    }
    redesenha();
    mostraAviso('Salvo neste aparelho', 'Ok', () => {});
  };
  const doRelevo = corpo.querySelector<HTMLFormElement>('#form-relevo');
  if (!doRelevo) return;
  ligaQuadroDoRelevo(doRelevo);
  doRelevo.onsubmit = async (e) => {
    e.preventDefault();
    const escolhido = leQuadroDoRelevo(doRelevo);
    if (!escolhido) return;
    const botao = um<HTMLButtonElement>('.cta', doRelevo);
    botao.disabled = true;
    try {
      // a peça que só existe aqui guarda na ficha dela. Nas do site é um ajuste da loja, como o preço
      if (doSite(id)) await guardaAjuste(linhaDoRelevo(id), confereRelevo(relevo, escolhido).valor);
      else mudaRelevo(id, escolhido);
    } catch (erro) {
      botao.disabled = false;
      return mostraAviso(recadoDe(erro));
    }
    if (!doRelevo.isConnected) return;
    botao.disabled = false;
    um('.edicao-peca .nota', corpo).textContent = sobre(arte);
    mostraAviso(COM_SERVIDOR && doSite(id) ? 'Salvo. Já vale na loja' : 'Salvo neste aparelho');
  };
}

const TEMAS = Object.entries(SENTIMENTOS).filter(([id]) => id != 'todas' && id != 'kits');

/** O tema principal, que dá a cor da parede, e os outros em que a peça também aparece. */
export const camposDeTema = ({ sentimento, tambem = [] }: Pick<Arte, 'sentimento' | 'tambem'>) =>
  '<label class="campo"><span>Tema principal</span><select name="sentimento">' +
  TEMAS.map(
    ([id, [nome]]) => `<option value="${id}" ${id == sentimento ? 'selected' : ''}>${nome}</option>`,
  ).join('') +
  '</select><small class="nota">Dá a cor da parede.</small></label>' +
  '<fieldset class="tambem-em"><legend>Também aparece em</legend>' +
  TEMAS.map(
    ([id, [nome]]) =>
      `<label class="guardar"><input type="checkbox" name="tambem" value="${id}" ${tambem.includes(id as Sentimento) ? 'checked' : ''}>${nome}</label>`,
  ).join('') +
  '</fieldset>';

export function temasEscolhidos(dados: FormData) {
  const sentimento = dados.get('sentimento') as Sentimento;
  return { sentimento, tambem: (dados.getAll('tambem') as Sentimento[]).filter((t) => t != sentimento) };
}
