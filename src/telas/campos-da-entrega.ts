import { $, escapa, escreveEm, todos, um } from '../apoio/dom';
import { COM_SERVIDOR, EM_TESTE } from '../dados/modo';
import { arrumaCep, arrumaCpf, arrumaTelefone } from '../regras/documento';
import type { Entrega } from '../tipos';

interface Campo {
  id: keyof Entrega;
  nome: string;
  tamanho?: string;
  extra?: string;
  /** como o navegador chama esse dado, para preencher sozinho */
  auto?: string;
  arruma?: (texto: string) => string;
}

const CAMPOS: Campo[] = [
  { id: 'nome', nome: 'Seu nome', auto: 'name' },
  { id: 'email', nome: 'E-mail', extra: 'type="email" inputmode="email"', auto: 'email' },
  {
    id: 'cpf',
    nome: 'CPF, para a nota',
    tamanho: 'meio',
    extra: 'inputmode="numeric" maxlength="14"',
    arruma: arrumaCpf,
  },
  {
    id: 'telefone',
    nome: 'Celular, se quiser',
    tamanho: 'meio',
    extra: 'type="tel" maxlength="16"',
    auto: 'tel-national',
    arruma: arrumaTelefone,
  },
  {
    id: 'cep',
    nome: 'CEP',
    tamanho: 'meio',
    extra: 'inputmode="numeric" maxlength="9"',
    auto: 'postal-code',
    arruma: arrumaCep,
  },
  { id: 'rua', nome: 'Rua', auto: 'address-line1' },
  { id: 'numero', nome: 'Número', tamanho: 'meio' },
  { id: 'complemento', nome: 'Complemento', tamanho: 'meio' },
  { id: 'bairro', nome: 'Bairro', auto: 'address-level3' },
  { id: 'cidade', nome: 'Cidade', tamanho: 'maior', auto: 'address-level2' },
  {
    id: 'uf',
    nome: 'Estado',
    tamanho: 'menor',
    extra: 'maxlength="2" autocapitalize="characters"',
    auto: 'address-level1',
  },
  { id: 'recebe', nome: 'Quem recebe, se for outra pessoa' },
];

// em teste, desligado de propósito: não queremos o endereço de verdade de ninguém
const autocompleta = (auto = 'off') => (COM_SERVIDOR && !EM_TESTE ? auto : 'off');

const campo = ({ id, nome, tamanho, extra, auto }: Campo, valor: string) =>
  `<label class="campo ${tamanho ?? ''}"><span>${nome}</span>` +
  `<input id="entrega-${id}" name="${id}" value="${escapa(valor)}" autocomplete="${autocompleta(auto)}" ` +
  `aria-describedby="erro-${id}" ${extra ?? ''}><small id="erro-${id}" class="erro"></small></label>`;

/** Os mesmos campos na compra e na conta. Só uma das duas telas fica aberta por vez, então os ids não se repetem. */
export const camposDaEntrega = (entrega: Entrega) =>
  `<div class="campos">${CAMPOS.map((c) => campo(c, entrega[c.id])).join('')}</div>`;

/** Ao sair do campo, põe os pontos e traços no lugar. Devolve como ficou. */
export function arrumaCampo(campo: HTMLInputElement) {
  const arruma = CAMPOS.find((c) => c.id == campo.name)?.arruma;
  if (arruma) campo.value = arruma(campo.value);
  return campo.value;
}

export function preencheEntrega(entrega: Entrega) {
  todos<HTMLInputElement>('.campos input').forEach((x) => (x.value = entrega[x.name as keyof Entrega]));
  mostraErros({});
}

export function mostraErro(nome: string, recado: string) {
  escreveEm('erro-' + nome, recado);
  $('entrega-' + nome).toggleAttribute('aria-invalid', !!recado);
}

/** Mostra os erros e leva ao primeiro. Devolve se havia algum. */
export function mostraErros(erros: Partial<Record<keyof Entrega, string>>) {
  CAMPOS.forEach((c) => mostraErro(c.id, erros[c.id] ?? ''));
  if (!Object.keys(erros).length) return false;
  um<HTMLInputElement>('.campos [aria-invalid]').focus();
  return true;
}
