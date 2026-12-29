import { baseDoCupom, reais, resumoDaSacola } from './preco';
import { centavos } from './tabela-de-precos';
import type { Cupom, Entrega, ItemDaSacola, Pedido, TabelaDePrecos } from '../tipos';

export const NOVO_CUPOM: Cupom = {
  codigo: '',
  tipo: 'porcento',
  valor: 0,
  minimo: 0,
  ate: '',
  limite: 0,
  umPorPessoa: true,
  soma: false,
  ligado: true,
};

/** Quem recebeu "volta 10" pelo WhatsApp escreve de qualquer jeito, e tem que funcionar. */
export const arrumaCodigo = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f\s]/g, '')
    .toUpperCase();

export const codigoValido = (codigo: string) => /^[A-Z0-9]{3,20}$/.test(codigo);

const existeODia = (dia: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(dia) && new Date(dia + 'T00:00:00Z').toJSON()?.slice(0, 10) == dia;

/** Um cupom como chega do painel ou do banco. Erros pelo nome do campo. */
export function confereCupom(veio: unknown): { cupom: Cupom; erros: Record<string, string> } {
  const x = (typeof veio == 'object' && veio ? veio : {}) as Record<string, unknown>;
  const erros: Record<string, string> = {};
  const numero = (campo: string, de: number, ate: number, inteiro: boolean, recado: string) => {
    const n = x[campo] ?? 0;
    if (typeof n == 'number' && n >= de && n <= ate && (!inteiro || Number.isInteger(n))) return centavos(n);
    erros[campo] = recado;
    return 0;
  };
  const codigo = arrumaCodigo(String(x.codigo ?? ''));
  if (!codigoValido(codigo)) erros.codigo = 'Use de 3 a 20 letras e números';
  const tipo = x.tipo === 'reais' || x.tipo === 'frete' ? x.tipo : 'porcento';
  const ate = String(x.ate ?? '');
  if (ate && !existeODia(ate)) erros.ate = 'Confira o dia';
  const cupom: Cupom = {
    codigo,
    tipo,
    valor:
      tipo == 'frete'
        ? 0
        : tipo == 'reais'
          ? numero('valor', 1, 9999, false, 'Escreva um valor de R$ 1 ou mais')
          : numero('valor', 1, 90, true, 'Escreva de 1 a 90, sem vírgula'),
    minimo: numero('minimo', 0, 99999, false, 'Confira o valor'),
    ate,
    limite: numero('limite', 0, 99999, true, 'Escreva um número inteiro'),
    umPorPessoa: x.umPorPessoa === true,
    soma: x.soma === true,
    ligado: x.ligado !== false,
  };
  return { cupom, erros };
}

/** O dia de hoje no Brasil: o servidor vive em outro fuso, e o cupom vale até a meia-noite daqui. */
const diaEm = (em: number) => new Date(em).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

/** Por que não dá para usar agora. ok = dá. */
export function situacaoDoCupom({ ligado, ate, limite }: Cupom, usos: number, em: number) {
  if (!ligado) return 'desligado';
  if (ate && diaEm(em) > ate) return 'venceu';
  if (limite && usos >= limite) return 'esgotou';
  return 'ok';
}

export const RECADOS_DO_CUPOM = {
  // desligado e inexistente dizem o mesmo: ninguém precisa saber que ele existe
  desligado: 'Não achamos esse cupom. Confira se escreveu certo.',
  venceu: 'Este cupom já venceu.',
  esgotou: 'Este cupom já foi todo usado.',
  repetido: 'Este cupom vale uma vez por pessoa, e você já usou.',
};

/** Pedido cancelado devolve o uso. O que ainda espera o pagamento segura. */
export const pedidosComCupom = (pedidos: Pedido[], codigo: string) =>
  pedidos.filter(
    (p) => p.valores.cupom?.codigo == codigo && p.situacao != 'cancelado' && p.situacao != 'devolvido',
  );

export const jaUsou = (pedidos: Pedido[], { email, cpf }: Entrega) =>
  pedidos.some((p) => p.entrega.email == email || p.entrega.cpf == cpf);

/**
 * Quanto o cupom tira desta compra. Como os outros descontos, ele não vale sobre a caixa nem nas peças marcadas
 * para nunca ter desconto. menorFrete = a opção de envio mais barata: é ela que o frete grátis cobre.
 * desconto = o que sobra dos outros descontos. recado = por que ele não está valendo.
 */
export function contaDoCupom(
  cupom: Cupom,
  sacola: ItemDaSacola[],
  tabela: TabelaDePrecos,
  menorFrete?: number,
) {
  const { produtos, valor: outros } = resumoDaSacola(sacola, tabela);
  const naoVale = (recado = '') => ({ valor: 0, desconto: outros, recado });
  if (produtos < cupom.minimo)
    return naoVale(`Este cupom vale em compras com ${reais(cupom.minimo)} ou mais em placas.`);
  if (cupom.tipo == 'frete' && menorFrete == null) return naoVale();
  const base = baseDoCupom(sacola, tabela, cupom.soma);
  const valor =
    cupom.tipo == 'frete'
      ? menorFrete!
      : cupom.tipo == 'reais'
        ? Math.min(cupom.valor, base)
        : centavos((base * cupom.valor) / 100);
  if (!valor) return naoVale('Este cupom não vale para o que está na sua sacola.');
  if (!cupom.soma && valor <= outros)
    return naoVale('Sua compra já tem um desconto igual ou maior que o deste cupom.');
  return { valor, desconto: cupom.soma ? outros : 0, recado: '' };
}

export const oQueOCupomDa = ({ tipo, valor }: Cupom) =>
  tipo == 'frete' ? 'Frete grátis' : `${tipo == 'reais' ? reais(valor) : valor + '%'} de desconto`;

export const diaCurto = (dia: string) => dia.split('-').reverse().join('/');
