import { banco } from './banco';
import { buscaFora, Recado, type Ambiente } from './ambiente';
import { EM_TESTE } from '../src/dados/modo';
import { comPagamento } from '../src/regras/pedidos';
import type { Pagamento, Pedido } from '../src/tipos';

const MP = 'https://api.mercadopago.com';
/** Depois disso, o pedido que ninguém pagou é cancelado. */
export const HORAS_PARA_PAGAR = 24;

export const servicoDePagamento = (a: Ambiente) => {
  if (a.MERCADOPAGO_TOKEN) return 'mercadopago';
  // sem a chave, com a loja aberta, é melhor não vender do que entregar de graça
  if (!EM_TESTE) throw new Recado(503, 'O pagamento está fora do ar. Tente daqui a pouco.', 'pagamento');
  return 'teste';
};

const mercadoPago = (a: Ambiente, caminho: string, opcoes: RequestInit = {}) =>
  buscaFora(MP + caminho, {
    ...opcoes,
    headers: {
      authorization: 'Bearer ' + a.MERCADOPAGO_TOKEN,
      'content-type': 'application/json',
      ...(opcoes.headers as Record<string, string>),
    },
  }).catch(() => {
    throw new Recado(503, 'O pagamento não respondeu. Tente de novo em um minuto.', 'pagamento');
  });

/** Abre a cobrança e devolve o endereço da página de pagamento, ou vazio no modo de teste. */
export async function abreCobranca(a: Ambiente, site: string, pedido: Pedido, pagamento: Pagamento) {
  const servico = servicoDePagamento(a);
  if (servico == 'teste') return '';
  const { codigo, numero, valores, entrega } = pedido;
  const vence = new Date((pedido.historico[0]?.em ?? Date.now()) + HORAS_PARA_PAGAR * 3600_000);
  // quem escolheu Pix não precisa ver cartão, e o contrário. Boleto demora demais para o nosso prazo
  const fora = [
    'ticket',
    'atm',
    ...(pagamento == 'pix' ? ['credit_card', 'debit_card', 'prepaid_card'] : ['bank_transfer']),
  ];
  const volta = `${site}/pago/${codigo}`;
  const resposta = await mercadoPago(a, '/checkout/preferences', {
    method: 'POST',
    body: JSON.stringify({
      // uma linha só, com o total: é o valor que conferimos quando o pagamento chega
      items: [
        {
          id: String(numero),
          title: `Pedido ${numero}, Positivarte`,
          quantity: 1,
          currency_id: 'BRL',
          unit_price: valores.total,
        },
      ],
      payer: { email: entrega.email },
      external_reference: codigo,
      notification_url: `${site}/api/avisos/mercadopago`,
      back_urls: { success: volta, pending: volta, failure: volta },
      auto_return: 'approved',
      statement_descriptor: 'POSITIVARTE',
      payment_methods: { excluded_payment_types: fora.map((id) => ({ id })) },
      expires: true,
      expiration_date_to: vence.toISOString(),
    }),
  });
  if (!resposta.ok) {
    console.error('mercadopago', resposta.status, (await resposta.text()).slice(0, 300));
    throw new Recado(502, 'Não deu para abrir o pagamento. Tente de novo em um minuto.', 'pagamento');
  }
  const { init_point } = (await resposta.json()) as { init_point: string };
  await banco(a, 'guarda_cobranca', { codigo, cobranca: { servico } });
  return init_point;
}

/** Muda o jeito de pagar e o total junto. null = o pedido já não espera pagamento. */
export const trocaPagamento = async (a: Ambiente, pedido: Pedido, pagamento: Pagamento) =>
  pagamento == pedido.pagamento
    ? pedido
    : banco<Pedido | null>(a, 'troca_pagamento', {
        codigo: pedido.codigo,
        pagamento,
        valores: comPagamento(pedido.valores, pagamento),
      });

/** Como a pessoa pagou de fato. O saldo do Mercado Pago não entra: ele aparece nos dois jeitos. */
const JEITOS: Record<string, Pagamento> = {
  bank_transfer: 'pix',
  credit_card: 'cartao',
  debit_card: 'cartao',
  prepaid_card: 'cartao',
};

const ESTADOS: Record<string, string> = {
  approved: 'aprovado',
  rejected: 'recusado',
  cancelled: 'recusado',
  refunded: 'devolvido',
  charged_back: 'devolvido',
};

/** Pergunta ao Mercado Pago como está o pagamento: o aviso em si pode ser falso, a resposta dele não. */
export async function confirmaPagamento(a: Ambiente, recibo: string, doPedido?: string) {
  if (!a.MERCADOPAGO_TOKEN || !/^\d{1,30}$/.test(recibo)) return;
  const resposta = await mercadoPago(a, '/v1/payments/' + recibo);
  if (resposta.status == 404) return;
  if (!resposta.ok) throw new Recado(502, 'O pagamento não respondeu.', 'pagamento');
  const p = (await resposta.json()) as Record<string, unknown>;
  const estado = ESTADOS[String(p.status)];
  const codigo = String(p.external_reference ?? '');
  if (!estado || !codigo || (doPedido && doPedido != codigo)) return;
  // o valor só conta se for em reais
  const valor = p.currency_id == 'BRL' ? Number(p.transaction_amount) : null;
  // a pessoa abriu a página do Pix, pediu a do cartão e voltou para a primeira: vale o jeito que ela pagou
  const jeito = JEITOS[String(p.payment_type_id)];
  if (estado == 'aprovado' && jeito) {
    const pedido = await banco<Pedido | null>(a, 'pedido', { codigo });
    if (pedido?.situacao == 'aguardando') await trocaPagamento(a, pedido, jeito);
  }
  await banco(a, 'registra_pagamento', { codigo, recibo, estado, valor });
}

/** A assinatura do aviso: prova que ele veio do Mercado Pago. */
export async function assinaturaConfere(a: Ambiente, pedido: Request) {
  const url = new URL(pedido.url);
  const partes = Object.fromEntries(
    (pedido.headers.get('x-signature') ?? '').split(',').map((p) => p.trim().split('=') as [string, string]),
  );
  const id = (url.searchParams.get('data.id') ?? '').toLowerCase();
  const pedidoDeles = pedido.headers.get('x-request-id') ?? '';
  if (!a.MERCADOPAGO_ASSINATURA || !partes.ts || !/^[0-9a-f]{64}$/.test(partes.v1 ?? '')) return false;
  const texto =
    (id ? `id:${id};` : '') + (pedidoDeles ? `request-id:${pedidoDeles};` : '') + `ts:${partes.ts};`;
  const bytes = new TextEncoder();
  const chave = await crypto.subtle.importKey(
    'raw',
    bytes.encode(a.MERCADOPAGO_ASSINATURA),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  const v1 = Uint8Array.from(partes.v1.match(/../g)!, (h) => parseInt(h, 16));
  return crypto.subtle.verify('HMAC', chave, v1, bytes.encode(texto));
}

/** Devolve o dinheiro todo. A chave faz dois toques valerem um. */
export async function devolve(a: Ambiente, pedido: Pedido) {
  const { servico, recibo } = pedido.cobranca ?? {};
  if (servico != 'mercadopago') return;
  const resposta = await mercadoPago(a, `/v1/payments/${recibo}/refunds`, {
    method: 'POST',
    headers: { 'x-idempotency-key': `devolve-${pedido.numero}-${recibo}` },
    body: '{}',
  });
  if (!resposta.ok) {
    console.error('mercadopago devolver', resposta.status, (await resposta.text()).slice(0, 300));
    throw new Recado(
      502,
      'O Mercado Pago não aceitou a devolução. O pedido continua como estava.',
      'pagamento',
    );
  }
}
