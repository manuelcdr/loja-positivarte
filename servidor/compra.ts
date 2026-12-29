import { banco, limita } from './banco';
import { ajustesDaLoja } from './ajustes';
import { json, Recado, type Ambiente } from './ambiente';
import { cupomDaCompra } from './cupons';
import { cotaFrete, enderecoDoCep } from './frete';
import { abreCobranca, HORAS_PARA_PAGAR, servicoDePagamento, trocaPagamento } from './pagamento';
import { EM_TESTE } from '../src/dados/modo';
import { SEM_DADOS } from '../src/dados/sem-dados';
import { confereItens, limpaEntrega } from '../src/regras/confere';
import { faltaNoItem } from '../src/regras/materiais';
import { arrumaEntrega, confereEntrega, rastreioDoCliente, valoresDoPedido } from '../src/regras/pedidos';
import type { ItemDaSacola, Pagamento, Pedido } from '../src/tipos';

type Corpo = Record<string, unknown>;

/** O que o link do pedido mostra. Quem tiver o link abre, então daqui não sai endereço, documento nem contato. */
export function paraOCliente(a: Ambiente, p: Pedido): Pedido {
  // a tela precisa saber se mostra o botão de pagar ou o pagamento de mentira
  const servico = a.MERCADOPAGO_TOKEN ? 'mercadopago' : 'teste';
  const { nome, cidade, uf } = p.entrega;
  return {
    numero: p.numero,
    codigo: p.codigo,
    itens: p.itens,
    entrega: { ...SEM_DADOS, nome: nome.split(' ')[0], cidade, uf },
    envio: p.envio,
    pagamento: p.pagamento,
    valores: p.valores,
    situacao: p.situacao,
    cobranca: { estado: p.cobranca?.estado, servico },
    historico: p.historico,
    rastreio: rastreioDoCliente(p),
    teste: p.teste,
  };
}

function itensDe(corpo: Corpo): ItemDaSacola[] {
  const itens = confereItens(corpo.itens);
  if (!itens) throw new Recado(422, 'Alguma placa da sacola saiu da loja. Confira a sacola.', 'itens');
  return itens;
}

const pagamentoDe = (corpo: Corpo): Pagamento => {
  const { pagamento } = corpo;
  if (pagamento === 'pix' || pagamento === 'cartao') return pagamento;
  throw new Recado(400, 'Escolha como quer pagar.', 'confira');
};

export async function frete(a: Ambiente, corpo: Corpo, quem: string) {
  // só o serviço de verdade tem limite de consultas
  if (a.MELHORENVIO_TOKEN) await limita(a, 'frete:' + quem, 60, 600);
  return json(await cotaFrete(a, String(corpo.cep ?? ''), itensDe(corpo)));
}

export async function cep(numero: string) {
  if (!/^\d{8}$/.test(numero)) throw new Recado(400, 'O CEP tem 8 números', 'confira');
  const endereco = await enderecoDoCep(numero);
  // o mesmo CEP dá sempre o mesmo endereço: o aparelho pode guardar. O "não achei" não, pode ter sido só uma falha
  return json(endereco, 200, endereco ? { 'cache-control': 'public, max-age=86400' } : {});
}

export async function criaPedido(a: Ambiente, corpo: Corpo, quem: string, site: string) {
  const chave = String(corpo.chave ?? '');
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(chave))
    throw new Recado(400, 'Recarregue a página e tente de novo.');
  const itens = itensDe(corpo);
  const pagamento = pagamentoDe(corpo);
  const escrita = limpaEntrega(corpo.entrega);
  const erros = confereEntrega(escrita);
  if (Object.keys(erros).length)
    return json({ recado: 'Confira os dados da entrega.', codigo: 'entrega', erros }, 422);
  servicoDePagamento(a);
  await limita(a, 'pedido:' + quem, 20, 3600);

  const entrega = arrumaEntrega(escrita);
  const [envios, ajustes, cupom] = await Promise.all([
    cotaFrete(a, entrega.cep, itens),
    ajustesDaLoja(a),
    corpo.cupom ? cupomDaCompra(a, corpo.cupom) : null,
  ]);
  if (itens.some((item) => faltaNoItem(item, ajustes.emFalta)))
    return json(
      {
        recado: 'O relevo de uma das placas acabou de ficar em falta. Edite ou tire essa placa na sacola.',
        codigo: 'material',
        ajustes,
      },
      409,
    );
  const envio = envios.find((e) => e.id == corpo.envio);
  // o preço é sempre o daqui. Se a pessoa viu outro, ela precisa saber antes de pagar
  const menorFrete = Math.min(...envios.map((e) => e.preco));
  const valores = envio && valoresDoPedido(itens, envio, ajustes.precos, pagamento, { cupom, menorFrete });
  if (!valores || Math.abs(valores.total - Number(corpo.total)) > 0.004)
    return json(
      {
        recado: 'O valor mudou enquanto você comprava. Confira o novo total e finalize de novo.',
        codigo: 'preco',
        envios,
        ajustes,
        cupom,
      },
      409,
    );
  const pedido = await banco<Pedido>(a, 'cria_pedido', {
    dados: { chave, itens, entrega, envio, pagamento, valores, teste: EM_TESTE },
  });
  // se a cobrança não abrir, o pedido já existe: a tela dele deixa tentar pagar de novo
  const pagar = await abreCobranca(a, site, pedido, pagamento).catch((erro) => {
    console.error('cobrança', pedido.numero, String(erro));
    return '';
  });
  return json({ pedido: paraOCliente(a, pedido), pagar }, 201);
}

async function pedidoDoLink(a: Ambiente, codigo: string) {
  const pedido = /^[0-9a-f]{64}$/.test(codigo) ? await banco<Pedido | null>(a, 'pedido', { codigo }) : null;
  if (!pedido) throw new Recado(404, 'Não achamos esse pedido.', 'sem-pedido');
  return pedido;
}

export const verPedido = async (a: Ambiente, codigo: string) =>
  json(paraOCliente(a, await pedidoDoLink(a, codigo)));

/** Pagar de novo, ou de outro jeito, um pedido que ainda espera. */
export async function pagaPedido(a: Ambiente, codigo: string, corpo: Corpo, site: string) {
  const pagamento = pagamentoDe(corpo);
  const pedido = await pedidoDoLink(a, codigo);
  if (pedido.situacao != 'aguardando')
    throw new Recado(409, 'Este pedido não espera mais pagamento.', 'parado');
  // primeiro o valor: com desconto no Pix, a cobrança do cartão é outra
  const mudado = await trocaPagamento(a, pedido, pagamento);
  if (!mudado) throw new Recado(409, 'Este pedido não espera mais pagamento.', 'parado');
  const pagar = await abreCobranca(a, site, mudado, pagamento);
  return json({ pedido: paraOCliente(a, mudado), pagar });
}

/** O pagamento de mentira. Some sozinho quando a chave do serviço de verdade entrar. */
export async function pagaDeMentira(a: Ambiente, codigo: string, corpo: Corpo) {
  if (servicoDePagamento(a) != 'teste') throw new Recado(404, 'Não existe.');
  const pedido = await pedidoDoLink(a, codigo);
  const { estado } = corpo;
  const valendo = corpo.pagamento ? await trocaPagamento(a, pedido, pagamentoDe(corpo)) : pedido;
  if (!valendo) throw new Recado(409, 'Este pedido não espera mais pagamento.', 'parado');
  if (estado == 'vencido') await banco(a, 'vence_pedidos', { horas: 0, codigo });
  else if (estado == 'aprovado' || estado == 'recusado') {
    await banco(a, 'guarda_cobranca', { codigo, cobranca: { servico: 'teste' } });
    const recibo = 'teste-' + crypto.randomUUID();
    await banco(a, 'registra_pagamento', { codigo, recibo, estado, valor: valendo.valores.total });
  } else throw new Recado(400, 'Escolha um resultado.');
  return verPedido(a, codigo);
}

export const vencePedidos = (a: Ambiente) =>
  banco<number>(a, 'vence_pedidos', { horas: HORAS_PARA_PAGAR + 1 });
