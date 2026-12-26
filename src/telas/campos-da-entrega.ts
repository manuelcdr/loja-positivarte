import { $, escapa, escreveEm, todos, um } from '../apoio/dom';
import type { Entrega } from '../tipos';

const CAMPOS: { id: keyof Entrega; nome: string; tamanho?: string; extra?: string }[] = [
  { id: 'nome', nome: 'Nome de quem recebe' },
  { id: 'email', nome: 'E-mail', extra: 'type="email" inputmode="email"' },
  { id: 'cep', nome: 'CEP', tamanho: 'meio', extra: 'inputmode="numeric" maxlength="9"' },
  { id: 'rua', nome: 'Rua' },
  { id: 'numero', nome: 'Número', tamanho: 'meio' },
  { id: 'complemento', nome: 'Complemento', tamanho: 'meio' },
  { id: 'bairro', nome: 'Bairro' },
  { id: 'cidade', nome: 'Cidade', tamanho: 'maior' },
  { id: 'uf', nome: 'Estado', tamanho: 'menor', extra: 'maxlength="2" autocapitalize="characters"' },
];

// autocomplete desligado de propósito: no protótipo não queremos o endereço de verdade de ninguém
const campo = ({ id, nome, tamanho, extra }: (typeof CAMPOS)[number], valor: string) =>
  `<label class="campo ${tamanho ?? ''}"><span>${nome}</span>` +
  `<input id="entrega-${id}" name="${id}" value="${escapa(valor)}" autocomplete="off" ` +
  `aria-describedby="erro-${id}" ${extra ?? ''}><small id="erro-${id}" class="erro"></small></label>`;

/** Os mesmos campos na compra e na conta. Só uma das duas telas fica aberta por vez, então os ids não se repetem. */
export const camposDaEntrega = (entrega: Entrega) =>
  `<div class="campos">${CAMPOS.map((c) => campo(c, entrega[c.id])).join('')}</div>`;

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
