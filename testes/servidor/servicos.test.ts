import { createHmac } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import porta from '../../servidor/porta';
import { criaLoja, SITE } from './apoio';

// a loja aberta, com todas as chaves. Os serviços são imitados: isto confere o nosso lado, não o deles
vi.mock('../../src/dados/modo', () => ({ EM_TESTE: false, COM_SERVIDOR: true }));

const CHAVE = 'assinatura-de-teste';
let l: Awaited<ReturnType<typeof criaLoja>>;
/** Os pagamentos que o Mercado Pago conheceria. */
const pagamentos: Record<string, Record<string, unknown>> = {};

beforeAll(async () => {
  l = await criaLoja({
    MERCADOPAGO_TOKEN: 'mp',
    MERCADOPAGO_ASSINATURA: CHAVE,
    MELHORENVIO_TOKEN: 'me',
    RESEND_CHAVE: 're',
    EMAIL_DA_LOJA: 'Positivarte <oi@loja.teste>',
  });
  l.fora['api.mercadopago.com'] = async (pedido) => {
    const { pathname } = new URL(pedido.url);
    if (pathname == '/checkout/preferences')
      return Response.json({ init_point: 'https://mp.teste/pagar' }, { status: 201 });
    if (pathname.endsWith('/refunds')) return Response.json({ id: 1 }, { status: 201 });
    const p = pagamentos[pathname.split('/').pop()!];
    return p ? Response.json(p) : Response.json({}, { status: 404 });
  };
  l.fora['melhorenvio.com.br'] = () =>
    Response.json([
      { id: 1, name: 'PAC', price: '22.40', delivery_time: 8, company: { name: 'Correios' } },
      {
        id: 2,
        name: 'SEDEX',
        price: '39.90',
        custom_price: '38.00',
        delivery_time: 2,
        company: { name: 'Correios' },
      },
      { id: 3, name: '.Package', price: '30.00', delivery_time: 5, company: { name: 'Jadlog' } },
      { id: 4, name: 'Fora', error: 'Não atende' },
    ]);
  l.fora['api.resend.com'] = () => Response.json({ id: 'x' });
});
beforeEach(async () => {
  l.saidas.length = 0;
  await l.db.exec('delete from interno.tentativas');
});

const compra = () => l.compra({ envio: 'me1', total: 102.4 });

/** O aviso como o Mercado Pago manda. */
function avisa(id: string, chave = CHAVE) {
  const ts = '1704908010';
  const v1 = createHmac('sha256', chave).update(`id:${id};request-id:req-1;ts:${ts};`).digest('hex');
  return l.cliente.pede(
    `/api/avisos/mercadopago?data.id=${id}&type=payment`,
    { data: { id } },
    { 'x-signature': `ts=${ts},v1=${v1}`, 'x-request-id': 'req-1', origin: '' },
  );
}
const paga = (id: string, codigo: string, mudancas: object = {}) =>
  (pagamentos[id] = {
    status: 'approved',
    external_reference: codigo,
    transaction_amount: 102.4,
    currency_id: 'BRL',
    ...mudancas,
  });
const situacaoDe = async (codigo: string) => (await l.cliente.pede('/api/pedidos/' + codigo)).dados;

describe('esqueci minha senha', () => {
  it('manda o link só para quem é da equipe, responde igual para todos, e ele troca a senha', async () => {
    await l.entra('dono');
    const pede = (email: string) => l.navegador('5.5.5.5').pede('/api/senha', { email });
    const cartas = () => l.saidas.filter((s) => s.url.includes('resend') && /senha/i.test(s.corpo.subject));
    const estranho = await pede('ninguem@exemplo.com');
    expect(cartas()).toHaveLength(0);
    const dono = await pede(' Dono@exemplo.com ');
    expect(dono.dados).toEqual(estranho.dados);
    expect(cartas()).toHaveLength(1);
    expect(cartas()[0].corpo.to).toEqual(['dono@exemplo.com']);
    const codigo = cartas()[0].corpo.text.match(/#convite-([0-9a-f]{64})/)[1];
    expect(dono.texto).not.toContain(codigo);
    const novo = l.navegador('6.6.6.6');
    await novo.pede('/api/convite/aceitar', { codigo, senha: 'outra senha comprida' });
    expect((await novo.pede('/api/eu')).dados).toMatchObject({ papel: 'dono' });
    // no máximo três por hora para o mesmo endereço
    for (let i = 0; i < 4; i++) await pede('dono@exemplo.com');
    expect(cartas()).toHaveLength(3);
  });
});

describe('Mercado Pago', () => {
  it('abre a cobrança com o total e só o jeito de pagar escolhido', async () => {
    const { dados, pedido } = await compra();
    expect(dados.pagar).toBe('https://mp.teste/pagar');
    const { corpo } = l.saidas.find((s) => s.url.endsWith('/preferences'))!;
    expect(corpo.items).toMatchObject([{ unit_price: 102.4, quantity: 1 }]);
    expect(corpo.external_reference).toBe(pedido.codigo);
    expect(corpo.back_urls.success).toBe(`${SITE}/pago/${pedido.codigo}`);
    expect(JSON.stringify(corpo.payment_methods)).toContain('credit_card');
  });

  it('o aviso assinado confirma o pedido, mesmo repetido', async () => {
    const { codigo } = (await compra()).pedido;
    paga('11', codigo!);
    expect((await avisa('11')).status).toBe(200);
    expect((await avisa('11')).status).toBe(200);
    expect((await situacaoDe(codigo!)).situacao).toBe('pago');
  });

  it('aviso com assinatura falsa não vale nada', async () => {
    const { codigo } = (await compra()).pedido;
    paga('12', codigo!);
    expect((await avisa('12', 'outra')).status).toBe(401);
    expect((await l.cliente.pede('/api/avisos/mercadopago?data.id=12&type=payment', {})).status).toBe(401);
    expect((await situacaoDe(codigo!)).situacao).toBe('aguardando');
  });

  it('valor diferente ou em outra moeda não libera o pedido', async () => {
    const { codigo } = (await compra()).pedido;
    paga('13', codigo!, { transaction_amount: 1 });
    await avisa('13');
    expect(await situacaoDe(codigo!)).toMatchObject({
      situacao: 'aguardando',
      cobranca: { estado: 'valor-errado' },
    });
    paga('14', codigo!, { currency_id: 'ARS' });
    await avisa('14');
    expect((await situacaoDe(codigo!)).situacao).toBe('aguardando');
  });

  it('com desconto no Pix, cada jeito de pagar cobra o seu valor, e vale o que a pessoa usou', async () => {
    const guarda = (pix: number) =>
      l.db.query(
        `insert into interno.ajustes values ('padrao', $1) on conflict (nome) do update set valor = excluded.valor`,
        [{ par: 40, cola: 20, frase: 15, caixa: 25, efeito3d: 25, faixas: [], pix }],
      );
    await guarda(10);
    const { pedido } = await l.compra({ envio: 'me1', total: 94.4 });
    const { codigo } = pedido;
    // o dono tira o desconto depois: este pedido continua com o do dia da compra
    await guarda(0);
    const cobrado = () =>
      l.saidas.filter((s) => s.url.endsWith('/preferences')).at(-1)!.corpo.items[0].unit_price;
    expect(cobrado()).toBe(94.4);
    const troca = await l.cliente.pede(`/api/pedidos/${codigo}/pagar`, { pagamento: 'cartao' });
    expect(troca.dados.pedido).toMatchObject({ pagamento: 'cartao', valores: { total: 102.4 } });
    expect(cobrado()).toBe(102.4);
    // voltou à página do Pix, que tinha ficado aberta, e pagou por lá
    paga('16', codigo!, { transaction_amount: 94.4, payment_type_id: 'bank_transfer' });
    await avisa('16');
    expect(await situacaoDe(codigo!)).toMatchObject({
      situacao: 'pago',
      pagamento: 'pix',
      valores: { total: 94.4 },
    });
    // no cartão, o preço do Pix não serve
    const outro = (await l.compra({ envio: 'me1', total: 102.4 })).pedido.codigo!;
    paga('17', outro, { transaction_amount: 94.4, payment_type_id: 'credit_card' });
    await avisa('17');
    expect(await situacaoDe(outro)).toMatchObject({
      situacao: 'aguardando',
      cobranca: { estado: 'valor-errado' },
    });
    await l.db.exec('delete from interno.ajustes');
  });

  it('a volta da página de pagamento já confirma, e não aceita o pagamento de outro pedido', async () => {
    const [a, b] = [(await compra()).pedido.codigo!, (await compra()).pedido.codigo!];
    paga('15', a);
    const volta = await l.cliente.pede(`/pago/${b}?payment_id=15`);
    expect(volta.cabecalhos.get('location')).toBe('/#pedido-' + b);
    expect((await situacaoDe(b)).situacao).toBe('aguardando');
    await l.cliente.pede(`/pago/${a}?payment_id=15`);
    expect((await situacaoDe(a)).situacao).toBe('pago');
  });

  it('cancelar devolve o dinheiro antes, e se a devolução falhar nada muda', async () => {
    const dono = await l.entra('dono');
    const { codigo, numero } = (await compra()).pedido;
    paga('16', codigo!);
    await avisa('16');
    const certo = l.fora['api.mercadopago.com'];
    l.fora['api.mercadopago.com'] = () => Response.json({}, { status: 400 });
    expect((await dono.pede(`/api/painel/pedidos/${numero}/cancelar`, {})).status).toBe(502);
    expect((await situacaoDe(codigo!)).situacao).toBe('pago');
    l.fora['api.mercadopago.com'] = certo;
    expect((await dono.pede(`/api/painel/pedidos/${numero}/cancelar`, {})).dados.situacao).toBe('devolvido');
    const devolucao = l.saidas.filter((s) => s.url.endsWith('/v1/payments/16/refunds')).at(-1)!;
    expect(devolucao.cabecalhos.get('x-idempotency-key')).toBe(`devolve-${numero}-16`);
  });

  it('quem pagou depois de vencer aparece para o dono, que devolve', async () => {
    const dono = await l.entra('dono');
    const { codigo, numero } = (await compra()).pedido;
    await l.servidor('loja_vence_pedidos', { horas: 0 });
    paga('17', codigo!);
    await avisa('17');
    expect(await situacaoDe(codigo!)).toMatchObject({
      situacao: 'cancelado',
      cobranca: { estado: 'pago-depois' },
    });
    expect((await dono.pede(`/api/painel/pedidos/${numero}/cancelar`, {})).dados.situacao).toBe('devolvido');
  });

  it('quem pagou outro valor não vence nem perde o dinheiro: o dono devolve', async () => {
    const dono = await l.entra('dono');
    const { codigo, numero } = (await compra()).pedido;
    paga('18', codigo!, { transaction_amount: 1 });
    await avisa('18');
    await l.servidor('loja_vence_pedidos', { horas: 0 });
    paga('19', codigo!, { status: 'rejected' });
    await avisa('19');
    expect(await situacaoDe(codigo!)).toMatchObject({
      situacao: 'aguardando',
      cobranca: { estado: 'valor-errado' },
    });
    expect((await dono.pede(`/api/painel/pedidos/${numero}/cancelar`, {})).dados.situacao).toBe('devolvido');
    expect(l.saidas.some((s) => s.url.endsWith('/v1/payments/18/refunds'))).toBe(true);
  });

  it('com a loja aberta, o pagamento de mentira não existe', async () => {
    const { codigo } = (await compra()).pedido;
    expect((await l.cliente.pede(`/api/pedidos/${codigo}/pagar-teste`, { estado: 'aprovado' })).status).toBe(
      404,
    );
    const token = l.ambiente.MERCADOPAGO_TOKEN;
    delete l.ambiente.MERCADOPAGO_TOKEN;
    expect((await l.cliente.pede(`/api/pedidos/${codigo}/pagar-teste`, { estado: 'aprovado' })).status).toBe(
      503,
    );
    expect((await compra()).status).toBe(503);
    l.ambiente.MERCADOPAGO_TOKEN = token;
  });
});

describe('Melhor Envio', () => {
  it('mostra a opção mais barata e a mais rápida', async () => {
    const { dados } = await l.cliente.pede('/api/frete', {
      cep: '01001-000',
      itens: [{ id: 'sonho', versao: 'par', quantidade: 1 }],
    });
    expect(dados).toEqual([
      { id: 'me1', nome: 'Correios PAC', prazo: 'até 8 dias úteis depois de postado', preco: 22.4 },
      { id: 'me2', nome: 'Correios SEDEX', prazo: 'até 2 dias úteis depois de postado', preco: 38 },
    ]);
  });
});

describe('os e-mails', () => {
  const cartas = () => l.saidas.filter((s) => s.url.includes('resend'));

  it('avisam que o pedido chegou e que foi pago, uma vez cada', async () => {
    const { codigo } = (await compra()).pedido;
    paga('21', codigo!);
    await avisa('21');
    await avisa('21');
    expect(cartas().map((c) => c.corpo.subject.split(',')[0].replace(/ \d+$/, ''))).toEqual([
      'Recebemos seu pedido',
      'Pagamento confirmado',
    ]);
    expect(cartas()[0].corpo.to).toEqual(['ana@exemplo.com']);
    expect(cartas()[0].corpo.html).toContain(codigo);
    expect(cartas()[0].corpo.html).not.toContain('[');
  });

  it('o que o cliente escreve não vira código no e-mail', async () => {
    const { entrega } = (await import('./apoio')).compraDeTeste();
    await l.compra({ envio: 'me1', total: 102.4, entrega: { ...entrega, nome: '<img/src=x> Ana' } });
    expect(cartas()[0].corpo.html).not.toContain('<img');
  });

  it('se o serviço cair, o aviso fica na fila e sai depois', async () => {
    const certo = l.fora['api.resend.com'];
    l.fora['api.resend.com'] = () => Response.json({}, { status: 500 });
    await compra();
    l.fora['api.resend.com'] = certo;
    l.saidas.length = 0;
    await l.db.exec('update interno.avisos set mandar = now() where mandado is null');
    const tarefas: Promise<unknown>[] = [];
    await porta.scheduled(null, { ...l.ambiente, SITE }, { waitUntil: (t) => tarefas.push(t) });
    await Promise.all(tarefas);
    expect(cartas()).toHaveLength(1);
  });
});

it('com a loja aberta, o Google pode mostrar', async () => {
  const { cabecalhos } = await l.cliente.pede('/');
  expect(cabecalhos.get('x-robots-tag')).toBe(null);
  expect((await l.cliente.pede('/robots.txt')).texto).toContain('sitemap.xml');
});
