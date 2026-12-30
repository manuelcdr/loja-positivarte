// Testar um relevo numa peça que já existe: escolhe na arte, vê em 3D com cada material e, se gostar, manda para a loja.
// O teste só existe neste aparelho e nunca aparece no mural.
import { baixa, preparaDownload } from '../apoio/baixa';
import { $, escapa, marca, tela, tocado, todos, um } from '../apoio/dom';
import { vaiPara, volta } from '../apoio/endereco';
import { esqueceRelevo } from '../cena/relevo';
import { ACABAMENTOS, acabamentoNaPeca } from '../dados/acabamentos';
import { arquivoDaArte, arteDe, existeArte } from '../dados/artes';
import { RELEVOS } from '../dados/relevos';
import {
  doSite,
  excluiTeste,
  guardaTeste,
  mudaTeste,
  testeDoAparelho,
  testesDa,
  usaTesteNaPeca,
} from '../estado/catalogo';
import { ehTeste } from '../estado/ajustes';
import { atual } from '../estado/loja';
import { leImagem } from '../pecas/deposito';
import { processaPeca } from '../pecas/processa';
import { folhaDoOriginal } from '../pecas/publica';
import { arquivosDoTeste, pacoteDe } from '../producao/pacote';
import { jeitosDe } from '../regras/relevo';
import { mostraAviso } from './aviso';
import { escolheRelevo, passaRascunho } from './escolher-relevo';
import { baixaPacote, confirma } from './pecas';
import {
  arteComCorte,
  figurasDaPeca,
  leQuadroDoRelevo,
  ligaQuadroDoRelevo,
  quadroDoRelevo,
  resumoDoRelevo,
} from './relevo-da-peca';
import type { Acabamento, Arte } from '../tipos';

const ORIGINAL_DO_RELEVO = folhaDoOriginal('relevo');

/** A arte de onde o relevo sai: a mesma que será usada para publicar. */
async function arteParaRecortar(arte: Arte) {
  const original = doSite(arte.id) ? undefined : await leImagem(arte.id + folhaDoOriginal('arte'));
  return original ?? (await fetch(arquivoDaArte(arte.id, arte.alta ? '-alta' : ''))).blob();
}

/** Escolhe na arte e monta o teste. Com `refaz`, muda o que já existe. Devolve se deu em alguma coisa. */
async function montaTeste(de: string, botao: HTMLButtonElement, refaz?: string) {
  const antes = botao.textContent;
  botao.disabled = true;
  try {
    const arte = await arteParaRecortar(arteDe(de));
    const anterior = refaz ? await leImagem(refaz + ORIGINAL_DO_RELEVO) : undefined;
    const png = await escolheRelevo(refaz ?? de, arte, anterior);
    if (!png) return false;
    botao.textContent = 'Montando o relevo…';
    // um respiro para o botão mudar antes das contas pesadas
    await new Promise((r) => setTimeout(r, 60));
    const { relevo, imagens, avisos } = await processaPeca({ arte, relevo: png });
    // a arte é a da peça: só se guarda o que é do relevo
    for (const folha of ['', '-alta']) delete imagens[folha];
    imagens[ORIGINAL_DO_RELEVO] = png;
    const id = await guardaTeste(de, { relevo: relevo!, avisos, imagens }, refaz);
    esqueceRelevo(id);
    passaRascunho(de, id);
    if (!refaz) vaiPara('pecas-teste-' + id);
    return true;
  } catch (erro) {
    mostraAviso((erro as Error).message, 'Ok', () => {});
    return false;
  } finally {
    botao.disabled = false;
    botao.textContent = antes;
  }
}

/** Na tela da peça: o botão que abre a arte e os testes já feitos. */
export function testesDaPeca(arte: Arte) {
  const linhas = testesDa(arte.id)
    .filter((t) => existeArte(t.id))
    .map(
      (t, i) =>
        `<li><button class="peca-linha" data-teste="${t.id}">` +
        `<span class="placa${arte.deitada ? ' h' : ''}">${arteComCorte(arte.deitada, (f) => arquivoDaArte(t.id, f), t.relevo)}</span>` +
        `<span class="ptexto"><b>${t.relevo.nome == 'Detalhe' ? 'Teste ' + (i + 1) : escapa(t.relevo.nome)}</b>` +
        `<small>${t.vai ? 'Escolhido para a loja' : 'Só neste aparelho'}</small></span></button></li>`,
    )
    .join('');
  return (
    `<div class="testes"><h2>${RELEVOS[arte.id] ? 'Testar outro relevo' : 'Testar um relevo'}</h2>` +
    '<p class="nota">Toque num elemento da arte e veja como ele fica em 3D. A loja não muda com isso.</p>' +
    `<button class="leve" id="testar-relevo">Escolher o relevo na arte</button>${linhas ? `<ul class="lista-pecas">${linhas}</ul>` : ''}</div>`
  );
}

export function ligaTestesDaPeca(corpo: HTMLElement, arte: Arte) {
  const testar = um<HTMLButtonElement>('#testar-relevo', corpo);
  testar.onclick = () => void montaTeste(arte.id, testar);
  todos('[data-teste]', corpo).forEach((b) => (b.onclick = () => vaiPara('pecas-teste-' + b.dataset.teste)));
}

/** A tela de um teste. */
export function mostraTeste(corpo: HTMLElement, id: string) {
  const teste = testeDoAparelho(id);
  if (!teste || !existeArte(id)) {
    corpo.innerHTML =
      '<div class="fvazia"><h2>Esse teste não está aqui</h2><p>Os testes ficam só no aparelho em que foram feitos.</p>' +
      '<button class="cta" id="ver-pecas">Ver as peças</button></div>';
    $('ver-pecas').onclick = () => vaiPara('pecas', true);
    return;
  }
  const arte = arteDe(teste.de);
  const noSite = doSite(teste.de);
  const { nome } = teste.relevo;
  corpo.innerHTML =
    `<div class="edicao"><p class="de-quem">“${escapa(arte.frase)}”</p>` +
    `<div class="figuras">${figurasDaPeca(arte.deitada, (f) => arquivoDaArte(id, f), teste.relevo)}</div>` +
    '<button class="cta" id="ver-em-3d">Ver em 3D</button>' +
    '<button class="leve" id="mudar-selecao">Mudar o que escolhi</button>' +
    (teste.avisos.length
      ? `<ul class="recado avisos">${teste.avisos.map((a) => `<li>${escapa(a)}</li>`).join('')}</ul>`
      : '') +
    (arte.deitada
      ? ''
      : '<div class="corte-de-teste"><label class="campo"><span>Cortar um teste na laser</span><select id="material-do-corte">' +
        ACABAMENTOS.filter((a) => jeitosDe(RELEVOS[id]).includes(a.id))
          .map((a) => `<option value="${a.id}">${a.oficina}</option>`)
          .join('') +
        '</select></label><button class="leve" id="baixar-corte">Baixar o corte</button></div>') +
    '<form id="form-teste" novalidate><h2>Gostou?</h2>' +
    `<label class="campo"><span>Nome do detalhe</span><input name="nome" maxlength="20" placeholder="Sol, Lua, Coração" value="${nome == 'Detalhe' ? '' : escapa(nome)}"></label>` +
    quadroDoRelevo(RELEVOS[id], { acabamentos: teste.acabamentos, aprovado: true }, { teste: true }) +
    `<button class="cta" type="submit">${teste.vai ? 'Salvar' : 'Quero este na loja'}</button></form>` +
    (teste.vai
      ? '<div class="recado"><p><b>Escolhido para a loja.</b> Para publicar, baixe o pacote e me mande na conversa.</p>' +
        '<button class="leve" id="baixar-teste">Baixar para publicar</button><button class="leve" id="nao-quero">Não quero mais</button></div>'
      : '<p class="nota">Antes de vender, faça um corte de teste na laser.</p>') +
    '<button class="leve" id="excluir-teste">Excluir este teste</button></div>';
  const redesenha = () => mostraTeste(corpo, id);
  $('ver-em-3d').onclick = () => vaiPara('placa-' + id);
  const mudar = $<HTMLButtonElement>('mudar-selecao');
  mudar.onclick = async () => (await montaTeste(teste.de, mudar, id)) && corpo.isConnected && redesenha();
  const corte = corpo.querySelector<HTMLButtonElement>('#baixar-corte');
  if (corte) {
    preparaDownload();
    corte.onclick = async () => {
      corte.disabled = true;
      const material = $<HTMLSelectElement>('material-do-corte').value as Acabamento;
      const pasta = `${id}-${material}`;
      const erro = await arquivosDoTeste(id, material)
        .then((arquivos) => baixa(pasta + '.zip', pacoteDe(arquivos, pasta)))
        .catch((e: Error) => e.message);
      corte.disabled = false;
      if (erro) mostraAviso(erro, 'Ok', () => {});
    };
  }
  const form = $<HTMLFormElement>('form-teste');
  ligaQuadroDoRelevo(form);
  form.onsubmit = async (e) => {
    e.preventDefault();
    const escolhido = leQuadroDoRelevo(form);
    if (!escolhido) return;
    const novo = String(new FormData(form).get('nome')).trim() || 'Detalhe';
    try {
      mudaTeste(id, { nome: novo, acabamentos: escolhido.acabamentos, ...(noSite ? { vai: true } : {}) });
      if (!noSite) {
        await usaTesteNaPeca(id);
        esqueceRelevo(teste.de);
        volta('pecas-editar-' + teste.de);
        return mostraAviso('Este agora é o relevo da peça', 'Ok', () => {});
      }
    } catch (erro) {
      return mostraAviso((erro as Error).message, 'Ok', () => {});
    }
    redesenha();
    mostraAviso(`Escolhido, em ${resumoDoRelevo({ ...teste.relevo, acabamentos: escolhido.acabamentos })}`);
  };
  if (teste.vai) {
    const baixar = $<HTMLButtonElement>('baixar-teste');
    baixar.onclick = () => baixaPacote(baixar);
    $('nao-quero').onclick = () => {
      mudaTeste(id, { vai: false });
      redesenha();
    };
  }
  const excluir = $<HTMLButtonElement>('excluir-teste');
  excluir.onclick = () =>
    confirma(excluir, 'Toque de novo para excluir', () => {
      esqueceRelevo(id);
      void excluiTeste(id);
      volta('pecas-editar-' + teste.de);
    });
}

/** Na cena, um teste não tem compra: no lugar dela ficam os materiais, para comparar. */
export function mostraMateriaisDoTeste(escolhe: (id: Acabamento) => void) {
  const { id, acabamento } = atual();
  const teste = ehTeste(id);
  tela.classList.toggle('teste', teste);
  $('do-teste').hidden = !teste;
  if (!teste) return;
  const lista = $('materiais-do-teste');
  const jeitos = jeitosDe(RELEVOS[id]);
  if (lista.dataset.de != id) {
    lista.dataset.de = id;
    lista.innerHTML = ACABAMENTOS.filter((a) => jeitos.includes(a.id))
      .map(
        (a) =>
          `<button role="radio" data-acabamento="${a.id}" aria-label="${a.oficina}"><i></i>${NOME_CURTO[a.id]}</button>`,
      )
      .join('');
    lista.onclick = (e) => {
      const b = tocado(e, '[data-acabamento]');
      if (b) escolhe(b.dataset.acabamento as Acabamento);
    };
    $('voltar-ao-teste').onclick = () => $('voltar').click();
  }
  const agora = acabamentoNaPeca(RELEVOS[id], acabamento);
  todos('button', lista).forEach((b) => marca(b, 'aria-checked', b.dataset.acabamento == agora));
}

/** Cinco lado a lado no celular: só uma palavra em cada. */
const NOME_CURTO: Record<Acabamento, string> = {
  mdf: 'MDF',
  acetato: 'Acetato',
  adesivado: 'Acrílico',
  transparente: 'Transparente',
  prata: 'Prata',
  dourado: 'Dourado',
};
