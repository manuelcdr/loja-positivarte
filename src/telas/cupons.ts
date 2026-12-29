// Os cupons que o cliente escreve na compra. Só o dono vê a lista.
import { $, escapa, escreveEm, tocado, todos, um } from '../apoio/dom';
import { vaiPara } from '../apoio/endereco';
import { Falha, recadoDe } from '../apoio/servidor';
import { apagaCupom, cupons, guardaCupom } from '../estado/cupons';
import { confereCupom, diaCurto, NOVO_CUPOM, oQueOCupomDa, situacaoDoCupom } from '../regras/cupons';
import { reais } from '../regras/preco';
import { leNumero } from '../regras/tabela-de-precos';
import { mostraAviso } from './aviso';
import { enquantoManda } from './entrar';
import { confirmaNoBotao } from './equipe';
import { ligaMenuDoPainel, menuDoPainel } from './menu-do-painel';
import type { Cupom, CupomNoPainel } from '../tipos';

const SELOS = { ok: '', desligado: '', venceu: 'Venceu', esgotou: 'Esgotou' };

function regrasDo({ minimo, ate, umPorPessoa, soma }: Cupom) {
  const regras = [
    minimo ? `a partir de ${reais(minimo)}` : '',
    ate ? `até ${diaCurto(ate)}` : '',
    umPorPessoa ? 'um por pessoa' : '',
    soma ? 'soma com outros descontos' : '',
  ].filter(Boolean);
  return regras.join(', ') || 'em qualquer compra';
}

const usosDo = ({ usos, limite }: CupomNoPainel) =>
  limite
    ? `Usado ${usos} de ${limite}`
    : usos
      ? `Usado ${usos} ${usos == 1 ? 'vez' : 'vezes'}`
      : 'Ainda não usado';

function linha(cupom: CupomNoPainel) {
  const { codigo, ligado } = cupom;
  const selo = SELOS[situacaoDoCupom(cupom, cupom.usos, Date.now())];
  return (
    `<li><button class="cupom-linha" data-cupom="${codigo}"><b>${codigo}${selo ? ` <span class="selo">${selo}</span>` : ''}</b>` +
    `<span>${oQueOCupomDa(cupom)}</span><small>${regrasDo(cupom)}</small><small>${usosDo(cupom)}</small></button>` +
    `<button class="material" role="switch" aria-checked="${ligado}" data-liga="${codigo}" aria-label="Cupom ${codigo}">` +
    `<span class="tem">${ligado ? 'Ligado' : 'Desligado'}</span><i></i></button></li>`
  );
}

export function mostraCupons(corpo: HTMLElement) {
  const lista = cupons();
  corpo.innerHTML =
    menuDoPainel('cupons') +
    '<div class="edicao"><h2>Cupons de desconto</h2>' +
    '<p class="nota">O cliente escreve o código ao finalizar a compra. Cada compra aceita um cupom.</p>' +
    '<button class="cta" id="novo-cupom">Criar um cupom</button>' +
    (lista.length
      ? `<ul class="materiais" id="lista-cupons">${lista.map(linha).join('')}</ul>`
      : '<p class="nota">Nenhum cupom por enquanto.</p>') +
    '</div>';
  ligaMenuDoPainel(corpo);
  $('novo-cupom').onclick = () => vaiPara('cupons-novo');
  corpo.querySelector<HTMLElement>('#lista-cupons')?.addEventListener('click', (e) => {
    const abre = tocado(e, '[data-cupom]');
    if (abre) return vaiPara('cupons-editar-' + abre.dataset.cupom);
    const liga = tocado(e, '[data-liga]') as HTMLButtonElement | null;
    if (liga) void troca(liga, corpo);
  });
}

async function troca(botao: HTMLButtonElement, corpo: HTMLElement) {
  const codigo = botao.dataset.liga!;
  const { usos: _, ...cupom } = cupons().find((c) => c.codigo == codigo)!;
  botao.disabled = true;
  try {
    await guardaCupom({ ...cupom, ligado: !cupom.ligado }, false);
  } catch (erro) {
    botao.disabled = false;
    return mostraAviso(recadoDe(erro));
  }
  if (!botao.isConnected) return;
  mostraCupons(corpo);
  um(`[data-liga="${codigo}"]`, corpo).focus({ preventScroll: true });
  mostraAviso(cupom.ligado ? `${codigo} não vale mais` : `${codigo} já vale na loja`);
}

const campo = (nome: string, rotulo: string, valor: string, nota: string, extra: string) =>
  `<label class="campo" id="campo-${nome}"><span id="rotulo-${nome}">${rotulo}</span>` +
  `<input name="${nome}" value="${escapa(valor)}" autocomplete="off" aria-describedby="erro-${nome}" ${extra}>` +
  `${nota ? `<small class="nota">${nota}</small>` : ''}<small class="erro" id="erro-${nome}"></small></label>`;

const marcar = (nome: string, texto: string, marcado: boolean) =>
  `<label class="guardar"><input type="checkbox" name="${nome}"${marcado ? ' checked' : ''}>${texto}</label>`;

const noCampo = (n: number) => (n ? String(Number.isInteger(n) ? n : n.toFixed(2)).replace('.', ',') : '');

const TIPOS: [Cupom['tipo'], string][] = [
  ['porcento', 'Porcentagem'],
  ['reais', 'Valor em reais'],
  ['frete', 'Frete grátis'],
];

/** Sem código, é um cupom novo. */
export function mostraCupom(corpo: HTMLElement, codigo = '') {
  const antes = codigo ? cupons().find((c) => c.codigo == codigo) : NOVO_CUPOM;
  if (!antes) {
    corpo.innerHTML =
      '<div class="fvazia"><h2>Esse cupom não está aqui</h2><p>Ele pode ter sido apagado.</p>' +
      '<button class="cta" id="ver-cupons">Ver os cupons</button></div>';
    $('ver-cupons').onclick = () => vaiPara('cupons', true);
    return;
  }
  const numeros = 'inputmode="decimal" maxlength="12"';
  corpo.innerHTML =
    `<div class="edicao"><form id="form-cupom" novalidate>` +
    (codigo
      ? `<h2>${codigo}</h2><p class="nota">${usosDo(antes as CupomNoPainel)}. O que você mudar vale para as próximas compras.</p>`
      : campo(
          'codigo',
          'Código',
          '',
          'O que o cliente vai escrever, como VOLTA10. Letras e números, sem espaço.',
          'maxlength="30" autocapitalize="characters" spellcheck="false"',
        )) +
    `<label class="campo"><span>O que ele dá</span><select name="tipo">${TIPOS.map(
      ([id, nome]) => `<option value="${id}"${id == antes.tipo ? ' selected' : ''}>${nome}</option>`,
    ).join('')}</select><small class="nota" id="nota-do-tipo"></small></label>` +
    campo('valor', '', noCampo(antes.valor), '', numeros) +
    campo(
      'minimo',
      'Compra mínima em placas, em reais',
      noCampo(antes.minimo),
      'Vazio, vale em qualquer compra.',
      numeros,
    ) +
    campo('ate', 'Último dia em que vale', antes.ate, 'Vazio, não vence.', 'type="date"') +
    campo('limite', 'Quantas compras podem usar', noCampo(antes.limite), 'Vazio, sem limite.', numeros) +
    '<div>' +
    marcar('umPorPessoa', 'Uma vez por pessoa', antes.umPorPessoa) +
    marcar('soma', 'Soma com o desconto da peça ou da quantidade', antes.soma) +
    '<p class="nota">Sem marcar, os descontos não somam: vale o maior. O do Pix soma sempre.</p></div>' +
    '<p class="erro" id="erro-do-cupom" role="alert"></p>' +
    `<button class="cta">${codigo ? 'Salvar' : 'Criar cupom'}</button>` +
    (codigo ? '<button type="button" class="leve" id="apagar-cupom">Apagar</button>' : '') +
    '</form></div>';
  const form = $<HTMLFormElement>('form-cupom');
  const dado = (nome: string) => form.querySelector<HTMLInputElement>(`[name="${nome}"]`)!;
  const conformeOTipo = () => {
    const tipo = dado('tipo').value as Cupom['tipo'];
    $('campo-valor').hidden = tipo == 'frete';
    escreveEm('rotulo-valor', tipo == 'reais' ? 'Desconto, em reais' : 'Desconto, em %');
    escreveEm(
      'nota-do-tipo',
      tipo == 'frete'
        ? 'Cobre o envio mais barato. Quem escolher o mais rápido paga só a diferença.'
        : 'Vale sobre as placas. Não vale sobre a caixa, o frete e as peças que você marcou com desconto 0.',
    );
  };
  conformeOTipo();
  dado('tipo').onchange = conformeOTipo;
  form.onsubmit = (e) => {
    e.preventDefault();
    const { cupom, erros } = confereCupom({
      codigo: codigo || dado('codigo').value,
      tipo: dado('tipo').value,
      valor: leNumero(dado('valor').value),
      minimo: leNumero(dado('minimo').value),
      ate: dado('ate').value,
      limite: leNumero(dado('limite').value),
      umPorPessoa: dado('umPorPessoa').checked,
      soma: dado('soma').checked,
      ligado: antes.ligado,
    });
    // um dia pela metade chega vazio, e o cupom ficaria sem data sem ninguém perceber
    if (dado('ate').validity.badInput) erros.ate = 'Complete o dia';
    if (mostraErros(form, erros)) return;
    void enquantoManda(form, 'erro-do-cupom', async () => {
      try {
        await guardaCupom(cupom, !codigo);
      } catch (erro) {
        const doServidor = erro instanceof Falha && (erro.dados.erros as Record<string, string> | undefined);
        if (doServidor && form.isConnected && mostraErros(form, doServidor)) return;
        throw erro;
      }
      if (!form.isConnected) return;
      vaiPara('cupons', true);
      mostraAviso(codigo ? 'Cupom salvo' : `${cupom.codigo} já vale na loja`);
    });
  };
  const apagar = document.getElementById('apagar-cupom') as HTMLButtonElement | null;
  if (apagar)
    apagar.onclick = async () => {
      if (apagar.disabled || !confirmaNoBotao(apagar)) return;
      apagar.disabled = true;
      try {
        await apagaCupom(codigo);
      } catch (erro) {
        apagar.disabled = false;
        return mostraAviso(recadoDe(erro));
      }
      if (!form.isConnected) return;
      vaiPara('cupons', true);
      mostraAviso('Cupom apagado. Os pedidos que usaram não mudam');
    };
}

function mostraErros(form: HTMLFormElement, erros: Record<string, string>) {
  todos('small.erro', form).forEach((x) => (x.textContent = ''));
  todos('[aria-invalid]', form).forEach((x) => x.removeAttribute('aria-invalid'));
  for (const [onde, recado] of Object.entries(erros)) {
    escreveEm('erro-' + onde, recado);
    form.querySelector(`[name="${onde}"]`)?.setAttribute('aria-invalid', 'true');
  }
  form.querySelector<HTMLElement>('[aria-invalid]')?.focus();
  return Object.keys(erros).length > 0;
}
