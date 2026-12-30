// Os preços e os descontos. Uma tabela só para a loja toda, e o que cada peça tiver de diferente por cima dela.
import { $, escapa, escreveEm, tocado, todos, um } from '../apoio/dom';
import { vaiPara } from '../apoio/endereco';
import { ARTES, arteDe } from '../dados/artes';
import { KITS, kitDe } from '../dados/kits';
import { COM_SERVIDOR } from '../dados/modo';
import { RELEVOS } from '../dados/relevos';
import { precos } from '../estado/ajustes';
import { doSite } from '../estado/catalogo';
import { guardaAjuste } from '../estado/equipe';
import { confereMudanca } from '../regras/ajustes';
import { precoCheio, precoComDesconto, precosDa, precosPadraoDa, reais } from '../regras/preco';
import {
  confereProprio,
  enderecoDa,
  leNumero,
  MAIS_FAIXAS,
  pecaDoEndereco,
} from '../regras/tabela-de-precos';
import { mostraAviso } from './aviso';
import { enquantoManda } from './entrar';
import { ligaMenuDoPainel, menuDoPainel } from './menu-do-painel';
import { miniatura, semAcento } from './pecas';
import { aprovado } from '../regras/materiais';
import type { Escolha, PrecoProprio, Precos, TabelaDePrecos } from '../tipos';

type Peca = Pick<Escolha, 'id' | 'kit'>;

const NOMES: Record<keyof Precos, string> = {
  par: 'Mesa e parede',
  cola: 'Só colar',
  efeito3d: 'Efeito 3D, a mais',
  frase: 'Frase no verso, a mais',
  caixa: 'Caixa, a mais',
};
const ORDEM = Object.keys(NOMES) as (keyof Precos)[];
const SALVO = COM_SERVIDOR ? 'Salvo. Já vale na loja' : 'Salvo neste aparelho';

/** Como se escreve num campo: 40 ou 39,90. */
const noCampo = (valor?: number) =>
  valor == null ? '' : String(Number.isInteger(valor) ? valor : valor.toFixed(2)).replace('.', ',');

const campo = (nome: string, rotulo: string, valor: string, vazio = '', nota = '') =>
  `<label class="campo meio"><span>${rotulo}</span>` +
  `<input name="${nome}" value="${valor}" placeholder="${escapa(vazio)}" inputmode="decimal" autocomplete="off" maxlength="12" aria-describedby="erro-${nome}">` +
  `${nota ? `<small class="nota">${nota}</small>` : ''}<small class="erro" id="erro-${nome}"></small></label>`;

/** O que está escrito, já em números. Os vazios ficam de fora. */
const escritos = (form: HTMLFormElement, nomes: string[]) =>
  Object.fromEntries(
    nomes.flatMap((nome) => {
      const numero = leNumero(form.querySelector<HTMLInputElement>(`[name="${nome}"]`)?.value ?? '');
      return numero === undefined ? [] : [[nome, numero]];
    }),
  );

/** Confere, mostra os erros embaixo dos campos e só então guarda. */
function salva(form: HTMLFormElement, nome: string, veio: object, depois: () => void) {
  const mudanca = confereMudanca(nome, veio);
  if (!mudanca) return escreveEm('erro-dos-precos', 'Essa peça saiu da loja.');
  todos('small.erro', form).forEach((x) => (x.textContent = ''));
  todos<HTMLInputElement>('input', form).forEach((x) => x.removeAttribute('aria-invalid'));
  const erros = Object.entries(mudanca.erros);
  for (const [onde, recado] of erros) {
    escreveEm('erro-' + onde, recado);
    form.querySelector(`[name="${onde}"]`)?.setAttribute('aria-invalid', 'true');
  }
  if (erros.length) {
    const primeiro =
      form.querySelector<HTMLElement>('[aria-invalid]') ?? form.querySelector<HTMLElement>('.faixa input');
    return primeiro?.focus();
  }
  void enquantoManda(form, 'erro-dos-precos', async () => {
    await guardaAjuste(nome, mudanca.valor);
    if (!form.isConnected) return;
    depois();
    mostraAviso(SALVO);
  });
}

/** O que estava na lista fica ao voltar de uma peça. */
const vista = { proprios: false, busca: '' };

const nomeDa = ({ id, kit }: Peca) => (kit ? 'Kit ' + kitDe(kit).nome : arteDe(id).frase);
const temProprio = (peca: Peca) => enderecoDa(peca) in precos().proprios;

/** O servidor ainda não conhece as peças que só existem neste aparelho. */
export const podeTerPreco = (id: string) => !COM_SERVIDOR || doSite(id);

const pecas = (): Peca[] => [
  ...KITS.map((k) => ({ id: k.artes[0], kit: k.id })),
  ...[...ARTES]
    .reverse()
    .filter((a) => a.situacao != 'arquivada' && podeTerPreco(a.id))
    .map(({ id }) => ({ id })),
];

export function resumoDoPreco(peca: Peca) {
  const { par, cola } = precosDa(peca, precos());
  const desconto = precos().proprios[enderecoDa(peca)]?.desconto;
  return (
    `${reais(par)} mesa e parede, ${reais(cola)} só colar` +
    (desconto ? `, ${desconto}% de desconto` : desconto === 0 ? ', nunca com desconto' : '')
  );
}

function linhas() {
  const lista = pecas().filter(
    (p) => (!vista.proprios || temProprio(p)) && semAcento(nomeDa(p)).includes(semAcento(vista.busca.trim())),
  );
  if (!lista.length)
    return `<li class="nada nota">${vista.busca ? 'Nenhuma peça com essas palavras aqui.' : 'Nenhuma peça tem preço próprio. Todas seguem o padrão.'}</li>`;
  return lista
    .map(
      (p) =>
        `<li><button class="peca-linha" data-preco="${enderecoDa(p)}">${miniatura(arteDe(p.id))}` +
        `<span class="ptexto"><b>${escapa(nomeDa(p))}</b><small>${resumoDoPreco(p)}</small></span>` +
        `${temProprio(p) ? '<span class="selo">Próprio</span>' : ''}</button></li>`,
    )
    .join('');
}

const linhaDaFaixa = (i: number, [placas, porcento]: (number | undefined)[] = []) =>
  '<div class="faixa"><span>A partir de</span>' +
  `<input name="placas-${i}" value="${noCampo(placas)}" inputmode="numeric" autocomplete="off" maxlength="3" aria-label="Faixa ${i + 1}, quantas placas">` +
  '<span>placas,</span>' +
  `<input name="porcento-${i}" value="${noCampo(porcento)}" inputmode="numeric" autocomplete="off" maxlength="3" aria-label="Faixa ${i + 1}, desconto em %">` +
  '<span>%</span></div>';

export function mostraPrecos(corpo: HTMLElement) {
  const { padrao, faixas, pix } = precos();
  const proprios = pecas().filter(temProprio).length;
  corpo.innerHTML =
    menuDoPainel('precos') +
    '<div class="duas"><form id="form-precos" novalidate><h2>Preço padrão</h2>' +
    '<p class="nota">Em reais. Vale para todas as peças que não têm um preço próprio.</p>' +
    `<div class="campos">${ORDEM.map((parte) => campo(parte, NOMES[parte], noCampo(padrao[parte]))).join('')}</div>` +
    '<h2 class="outra">Desconto por quantidade</h2>' +
    '<p class="nota">Conta todas as placas da compra. Deixe em branco a linha que não quiser usar. Para dar desconto em tudo, comece por 1 placa.</p>' +
    Array.from({ length: MAIS_FAIXAS }, (_, i) => linhaDaFaixa(i, faixas[i])).join('') +
    '<small class="erro" id="erro-faixas"></small>' +
    '<h2 class="outra">Desconto no Pix</h2>' +
    '<p class="nota">Para quem paga com Pix. Vale sobre a compra toda, menos o frete, e soma com os outros descontos. Vazio, não tem.</p>' +
    `<div class="faixa"><input name="pix" value="${pix || ''}" inputmode="numeric" autocomplete="off" maxlength="3" aria-label="Desconto no Pix, em %" aria-describedby="erro-pix"><span>%</span></div>` +
    '<small class="erro" id="erro-pix"></small>' +
    '<p class="erro" id="erro-dos-precos" role="alert"></p><button class="cta">Salvar</button></form>' +
    '<section><h2>Preço de cada peça</h2>' +
    '<p class="nota">Só se você quiser: toque numa peça para dar a ela um preço ou um desconto diferente.</p>' +
    '<div class="pabas-pecas" role="group" aria-label="Quais peças">' +
    `<button data-proprios="" aria-pressed="${!vista.proprios}">Todas</button>` +
    `<button data-proprios="1" aria-pressed="${vista.proprios}">Com preço próprio <b>${proprios}</b></button></div>` +
    `<label class="campo"><span>Procurar pela frase</span><input type="search" id="busca-precos" value="${escapa(vista.busca)}"></label>` +
    `<ul class="lista-pecas uma" id="lista-precos">${linhas()}</ul></section></div>`;
  ligaMenuDoPainel(corpo);
  const lista = $('lista-precos');
  lista.onclick = (e) => {
    const peca = tocado(e, '[data-preco]');
    if (peca) vaiPara('precos-' + peca.dataset.preco);
  };
  $<HTMLInputElement>('busca-precos').oninput = (e) => {
    vista.busca = (e.target as HTMLInputElement).value;
    lista.innerHTML = linhas();
  };
  todos('[data-proprios]', corpo).forEach(
    (b) =>
      (b.onclick = () => {
        vista.proprios = !!b.dataset.proprios;
        todos('[data-proprios]', corpo).forEach((x) => x.setAttribute('aria-pressed', String(x == b)));
        // só a lista: o que está escrito nos preços ao lado fica
        lista.innerHTML = linhas();
      }),
  );
  const form = $<HTMLFormElement>('form-precos');
  form.onsubmit = (e) => {
    e.preventDefault();
    const daFaixa = Array.from({ length: MAIS_FAIXAS }, (_, i) => {
      const { [`placas-${i}`]: placas, [`porcento-${i}`]: porcento } = escritos(form, [
        `placas-${i}`,
        `porcento-${i}`,
      ]);
      return [placas, porcento];
    }).filter((f) => f.some((x) => x !== undefined));
    salva(form, 'padrao', { ...escritos(form, [...ORDEM, 'pix']), faixas: daFaixa }, () =>
      mostraPrecos(corpo),
    );
  };
}

/** O preço que o cliente veria com o que está escrito agora. */
function previa(peca: Peca, proprio: PrecoProprio) {
  const tabela: TabelaDePrecos = {
    ...precos(),
    proprios: { ...precos().proprios, [enderecoDa(peca)]: proprio },
  };
  return (['par', 'cola'] as const)
    .map((versao) => {
      const escolha = { ...peca, versao } as Escolha;
      const [cheio, sai] = [precoCheio(escolha, tabela), precoComDesconto(escolha, tabela)];
      return `<div><dt>${NOMES[versao]}</dt><dd>${sai < cheio ? `<s>${reais(cheio)}</s> ` : ''}${reais(sai)}</dd></div>`;
    })
    .join('');
}

export function mostraPrecoDaPeca(corpo: HTMLElement, endereco: string) {
  const peca = pecaDoEndereco(endereco);
  if (!peca) {
    corpo.innerHTML =
      '<div class="fvazia"><h2>Essa peça não está aqui</h2><p>Ela pode ter saído da loja.</p>' +
      '<button class="cta" id="ver-precos">Ver os preços</button></div>';
    $('ver-precos').onclick = () => vaiPara('precos', true);
    return;
  }
  const kit = peca.kit ? kitDe(peca.kit) : null;
  const artes = kit?.artes ?? [peca.id];
  const proprio = precos().proprios[endereco] ?? {};
  const padrao = precosPadraoDa(peca, precos());
  const partes = ORDEM.filter((parte) => parte != 'efeito3d' || artes.every((id) => aprovado(RELEVOS[id])));
  corpo.innerHTML =
    `<div class="edicao"><div class="edicao-peca">${miniatura(arteDe(peca.id))}<h2>${escapa(nomeDa(peca))}</h2></div>` +
    '<form id="form-precos" novalidate>' +
    `<p class="nota">${
      kit
        ? `Preços do kit inteiro, com as ${artes.length} placas. Vazio, ele custa a soma delas.`
        : 'Escreva só o que for diferente. O que ficar vazio segue o preço padrão, mesmo quando ele mudar.'
    }</p><div class="campos">` +
    partes
      .map((parte) =>
        campo(parte, NOMES[parte], noCampo(proprio[parte]), 'Padrão: ' + noCampo(padrao[parte])),
      )
      .join('') +
    campo('desconto', 'Desconto, em %', noCampo(proprio.desconto), 'Padrão') +
    '</div><p class="nota">O desconto da peça e o da quantidade não somam: vale o maior. Escreva 0 para ela nunca ter desconto.</p>' +
    `<div class="recado"><p><b>O cliente vai ver</b></p><dl class="contas" id="previa-do-preco">${previa(peca, proprio)}</dl></div>` +
    '<p class="erro" id="erro-dos-precos" role="alert"></p><button class="cta">Salvar</button>' +
    (temProprio(peca)
      ? '<button type="button" class="leve" id="volta-ao-padrao">Voltar ao padrão</button>'
      : '') +
    '</form></div>';
  const form = $<HTMLFormElement>('form-precos');
  const redesenha = () => mostraPrecoDaPeca(corpo, endereco);
  const escrito = () => escritos(form, [...partes, 'desconto']);
  form.oninput = () => {
    um('#previa-do-preco', form).innerHTML = previa(peca, confereProprio(escrito()).proprio);
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    salva(form, endereco, escrito(), redesenha);
  };
  const volta = document.getElementById('volta-ao-padrao');
  if (volta) volta.onclick = () => salva(form, endereco, {}, redesenha);
}
