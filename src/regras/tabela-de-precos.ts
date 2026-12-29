import { existeArte } from '../dados/artes';
import { existeKit, kitDe } from '../dados/kits';
import { PRECOS_DE_FABRICA } from '../dados/precos';
import type { Escolha, Faixa, PrecoProprio, Precos, TabelaDePrecos } from '../tipos';

type Peca = Pick<Escolha, 'id' | 'kit'>;

/** Onde a peça aberta fica na loja, e também o nome dela na tabela de preços. */
export const enderecoDa = (peca: Peca) => (peca.kit ? 'kit-' + peca.kit : 'placa-' + peca.id);

export function pecaDoEndereco(endereco: string): Peca | null {
  const [, tipo, id] = endereco.match(/^(placa|kit)-(.+)$/) ?? [];
  if (tipo == 'placa' && existeArte(id)) return { id };
  if (tipo == 'kit' && existeKit(id)) return { id: kitDe(id).artes[0], kit: id };
  return null;
}

export const PARTES = ['par', 'cola', 'efeito3d', 'frase', 'caixa'] as const satisfies (keyof Precos)[];
export const MAIS_FAIXAS = 4;
const MAIOR_PRECO = 9999;
const MAIOR_DESCONTO = 90;
const ERRO_NO_DESCONTO = `Escreva de 0 a ${MAIOR_DESCONTO}, sem vírgula`;

export const centavos = (valor: number) => Math.round(valor * 100) / 100;

/** Um número como a pessoa escreve: "39,90", "R$ 1.234,50". Vazio = undefined; o que não dá para entender = NaN. */
export function leNumero(texto: string) {
  const limpo = texto.replace(/r\$|%|\s/gi, '');
  if (!limpo) return undefined;
  const numero = limpo.includes(',') ? limpo.replaceAll('.', '').replace(',', '.') : limpo;
  return /^\d+(\.\d+)?$/.test(numero) ? Number(numero) : NaN;
}

type Erros = Record<string, string>;
const objeto = (x: unknown) => (typeof x == 'object' && x ? x : {}) as Record<string, unknown>;
const ehInteiro = (x: unknown, de: number, ate: number): x is number =>
  Number.isInteger(x) && (x as number) >= de && (x as number) <= ate;

/** A placa não pode sair de graça por um campo mal escrito; a frase, a caixa e o efeito podem ser um presente. */
function conferePartes(veio: Record<string, unknown>, erros: Erros) {
  const precos: Partial<Precos> = {};
  for (const parte of PARTES) {
    const valor = veio[parte];
    if (valor == null) continue;
    const minimo = parte == 'par' || parte == 'cola' ? 1 : 0;
    if (typeof valor == 'number' && valor >= minimo && valor <= MAIOR_PRECO) precos[parte] = centavos(valor);
    else erros[parte] = minimo ? 'Escreva um preço de R$ 1 ou mais' : 'Confira o preço';
  }
  return precos;
}

/** O preço padrão e os descontos da loja toda, como chegam do painel ou do banco. Erros pelo nome do campo. */
export function conferePadrao(veio: unknown) {
  const x = objeto(veio);
  const erros: Erros = {};
  const padrao = conferePartes(x, erros) as Precos;
  for (const parte of PARTES) if (x[parte] == null) erros[parte] = 'Escreva o preço';
  const faixas = (Array.isArray(x.faixas) ? [...x.faixas] : []) as Faixa[];
  const inteira = (f: unknown) =>
    Array.isArray(f) && f.length == 2 && ehInteiro(f[0], 1, 999) && ehInteiro(f[1], 1, MAIOR_DESCONTO);
  if (faixas.length > MAIS_FAIXAS || !faixas.every(inteira))
    erros.faixas = `Escreva a quantidade e o desconto de cada linha, de 1% a ${MAIOR_DESCONTO}%`;
  else {
    faixas.sort(([a], [b]) => a - b);
    if (faixas.some(([q, d], i) => i && (q == faixas[i - 1][0] || d <= faixas[i - 1][1])))
      erros.faixas = 'Quem leva mais placas precisa ter um desconto maior';
  }
  let pix = 0;
  if (ehInteiro(x.pix, 0, MAIOR_DESCONTO)) pix = x.pix;
  else if (x.pix != null) erros.pix = ERRO_NO_DESCONTO;
  return { padrao, faixas, pix, erros };
}

export function confereProprio(veio: unknown) {
  const x = objeto(veio);
  const erros: Erros = {};
  const proprio: PrecoProprio = conferePartes(x, erros);
  if (ehInteiro(x.desconto, 0, MAIOR_DESCONTO)) proprio.desconto = x.desconto;
  else if (x.desconto != null) erros.desconto = ERRO_NO_DESCONTO;
  return { proprio, erros };
}

/**
 * A tabela a partir do que está guardado. Peça que saiu do catálogo não conta. Preço que não dá para
 * entender é erro, nunca um palpite: ninguém pode comprar por um valor que a loja inventou.
 */
export function montaTabela(linhas: Record<string, unknown>): TabelaDePrecos {
  const { padrao: doPadrao, ...pecas } = linhas;
  const tabela: TabelaDePrecos = { ...PRECOS_DE_FABRICA, proprios: {} };
  if (doPadrao != null) {
    const { padrao, faixas, pix, erros } = conferePadrao(doPadrao);
    if (Object.keys(erros).length) throw new Error('preço padrão guardado com erro');
    Object.assign(tabela, { padrao, faixas, pix });
  }
  for (const [endereco, valor] of Object.entries(pecas)) {
    if (!pecaDoEndereco(endereco)) continue;
    const { proprio, erros } = confereProprio(valor);
    if (Object.keys(erros).length) throw new Error('preço guardado com erro: ' + endereco);
    if (Object.keys(proprio).length) tabela.proprios[endereco] = proprio;
  }
  return tabela;
}
