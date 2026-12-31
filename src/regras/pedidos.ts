import { ETAPAS, PASSOS_DO_CLIENTE } from '../dados/etapas-do-pedido';
import { precoCheio, resumoDaSacola } from './preco';
import { contaDoCupom } from './cupons';
import { centavos } from './tabela-de-precos';
import { arrumaCep, arrumaCpf, arrumaTelefone, cpfValido } from './documento';
import type {
  Cupom,
  Entrega,
  Envio,
  EtapaDoPedido,
  ItemDaSacola,
  Pagamento,
  Pedido,
  TabelaDePrecos,
  ValoresDoPedido,
} from '../tipos';

const UFS = 'AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO'.split(' ');

const PRIMEIRO_NUMERO = 1001;

/**
 * Os valores com o jeito de pagar escolhido. O desconto do Pix só existe no Pix, então trocar para cartão
 * muda o total. A porcentagem é a do dia da compra, guardada no pedido.
 */
export function comPagamento(valores: ValoresDoPedido, pagamento: Pagamento): ValoresDoPedido {
  const { descontoNoPix: _, ...resto } = valores;
  const { produtos, desconto, frete, cupom, porcentoNoPix = 0 } = valores;
  const doCupom = cupom?.valor ?? 0;
  const placas = produtos - desconto - (cupom?.noFrete ? 0 : doCupom);
  const noPix = pagamento == 'pix' ? centavos((placas * porcentoNoPix) / 100) : 0;
  return {
    ...resto,
    total: centavos(produtos - desconto - doCupom - noPix + frete),
    ...(noPix ? { descontoNoPix: noPix } : {}),
  };
}

export interface ComCupom {
  cupom?: Cupom | null;
  menorFrete?: number;
}

/** Guarda também o preço de cada item: a nota fiscal de um pedido não pode mudar quando a loja muda o preço. */
export function valoresDoPedido(
  itens: ItemDaSacola[],
  envio: Envio,
  tabela: TabelaDePrecos,
  pagamento: Pagamento,
  /** menorFrete = a opção de envio mais barata, para o frete grátis */
  { cupom, menorFrete }: ComCupom = {},
): ValoresDoPedido {
  const { produtos, valor } = resumoDaSacola(itens, tabela);
  const conta = cupom && contaDoCupom(cupom, itens, tabela, menorFrete);
  const valores = {
    produtos,
    desconto: conta ? conta.desconto : valor,
    frete: envio.preco,
    total: 0,
    cada: itens.map((item) => precoCheio(item, tabela)),
    ...(conta?.valor
      ? {
          cupom: {
            codigo: cupom!.codigo,
            valor: conta.valor,
            ...(cupom!.tipo == 'frete' ? { noFrete: true as const } : {}),
          },
        }
      : {}),
    ...(tabela.pix ? { porcentoNoPix: tabela.pix } : {}),
  };
  return comPagamento(valores, pagamento);
}

/** O que falta ou está errado, por campo. Vazio = pode finalizar. */
export function confereEntrega(entrega: Entrega) {
  const erros: Partial<Record<keyof Entrega, string>> = {};
  const obrigatorios: [keyof Entrega, string][] = [
    ['nome', 'Escreva o seu nome'],
    ['email', 'Escreva um e-mail'],
    ['cpf', 'Escreva o CPF'],
    ['cep', 'Escreva o CEP'],
    ['rua', 'Escreva a rua'],
    ['numero', 'Escreva o número'],
    ['bairro', 'Escreva o bairro'],
    ['cidade', 'Escreva a cidade'],
    ['uf', 'Escreva o estado'],
  ];
  for (const [campo, recado] of obrigatorios) if (!entrega[campo].trim()) erros[campo] = recado;
  if (!erros.email && !/^\S+@\S+\.\S+$/.test(entrega.email.trim())) erros.email = 'Confira o e-mail';
  if (!erros.cpf && !cpfValido(entrega.cpf)) erros.cpf = 'Confira o CPF';
  if (entrega.telefone.trim() && !/^\d{10,11}$/.test(entrega.telefone.replace(/\D/g, '')))
    erros.telefone = 'Escreva com o DDD';
  if (!erros.cep && entrega.cep.replace(/\D/g, '').length != 8) erros.cep = 'O CEP tem 8 números';
  if (!erros.uf && !UFS.includes(entrega.uf.trim().toUpperCase())) erros.uf = 'Use a sigla, como SP';
  return erros;
}

/** Sem espaços sobrando e com os números no formato de sempre. */
export function arrumaEntrega(entrega: Entrega): Entrega {
  const limpa = Object.fromEntries(Object.entries(entrega).map(([k, v]) => [k, v.trim()]));
  const { cpf, telefone, cep, uf, email, ...resto } = limpa as unknown as Entrega;
  return {
    ...resto,
    email: email.toLowerCase(),
    cpf: arrumaCpf(cpf),
    telefone: arrumaTelefone(telefone),
    cep: arrumaCep(cep),
    uf: uf.toUpperCase(),
  };
}

export const quemRecebe = (entrega: Entrega) => entrega.recebe || entrega.nome;

/** Copia a sacola e os valores: o pedido não muda se a loja mudar. */
export function novoPedido(
  pedidos: Pedido[],
  dados: { itens: ItemDaSacola[]; entrega: Entrega; envio: Envio; pagamento: Pagamento },
  tabela: TabelaDePrecos,
  em: number,
  comCupom?: ComCupom,
): Pedido {
  return {
    ...dados,
    numero: Math.max(PRIMEIRO_NUMERO - 1, ...pedidos.map((p) => p.numero)) + 1,
    itens: structuredClone(dados.itens),
    entrega: arrumaEntrega(dados.entrega),
    valores: valoresDoPedido(dados.itens, dados.envio, tabela, dados.pagamento, comCupom),
    historico: [{ etapa: 'novo', em }],
    rastreio: '',
  };
}

/** Pode ser feito? No protótipo ninguém cobra, então todo pedido vale como pago. */
export const estaPago = (pedido: Pedido) => (pedido.situacao ?? 'pago') == 'pago';

export const etapaDoPedido = (pedido: Pedido) =>
  ETAPAS.find((x) => x.id == pedido.historico.at(-1)!.etapa) ?? ETAPAS[0];

/** Para marcar como enviado é preciso o código: é ele que o cliente usa para acompanhar. */
export const pedeRastreio = (pedido: Pedido) => etapaDoPedido(pedido).id == 'postar';

/** Leva à etapa seguinte. Sem o código de rastreio, ou já entregue, fica onde está. */
export function avancaPedido(pedido: Pedido, em: number, rastreio = ''): Pedido {
  const seguinte = ETAPAS[ETAPAS.indexOf(etapaDoPedido(pedido)) + 1];
  const codigo = rastreio.trim().toUpperCase();
  if (!seguinte || (pedeRastreio(pedido) && !codigo)) return pedido;
  return {
    ...pedido,
    rastreio: codigo || pedido.rastreio,
    historico: [...pedido.historico, { etapa: seguinte.id, em }],
  };
}

export const recuaPedido = (pedido: Pedido): Pedido =>
  pedido.historico.length > 1 ? { ...pedido, historico: pedido.historico.slice(0, -1) } : pedido;

const ORDEM = ETAPAS.map((x) => x.id);

/** As etapas por onde o pedido passa, uma a uma, indo de uma até outra, para a frente ou para trás. */
export function caminhoAte(de: EtapaDoPedido, para: EtapaDoPedido): EtapaDoPedido[] {
  const [a, b] = [ORDEM.indexOf(de), ORDEM.indexOf(para)];
  return b >= a ? ORDEM.slice(a + 1, b + 1) : ORDEM.slice(b, a).reverse();
}

/** Indo até lá ele é postado? Então falta o código, que é por onde o cliente acompanha. */
export const passaPeloCorreio = (pedido: Pedido, para: EtapaDoPedido) =>
  ORDEM.indexOf(etapaDoPedido(pedido).id) < ORDEM.indexOf(para) &&
  caminhoAte(etapaDoPedido(pedido).id, para).includes('enviado');

/** Leva a qualquer etapa, passando pelas do meio. Se não dá para chegar lá, fica onde está. */
export function levaPedido(pedido: Pedido, para: EtapaDoPedido, em: number, rastreio = ''): Pedido {
  const de = etapaDoPedido(pedido).id;
  const adiante = ORDEM.indexOf(para) > ORDEM.indexOf(de);
  const levado = caminhoAte(de, para).reduce(
    (p) => (adiante ? avancaPedido(p, em, rastreio) : recuaPedido(p)),
    pedido,
  );
  return etapaDoPedido(levado).id == para ? levado : pedido;
}

/** A linha do tempo de quem comprou. em = quando chegou ao passo; sem ele, ainda não chegou. */
export function passosDoCliente(pedido: Pedido) {
  const agora = etapaDoPedido(pedido).passo;
  return PASSOS_DO_CLIENTE.map((passo, i) => ({
    ...passo,
    em: pedido.historico.find((h) => ETAPAS.find((e) => e.id == h.etapa)?.passo == i)?.em,
    agora: i == agora,
  }));
}

/** O código só aparece para o cliente depois de postado. */
export const rastreioDoCliente = (pedido: Pedido) =>
  etapaDoPedido(pedido).passo >= 3 ? pedido.rastreio : '';
