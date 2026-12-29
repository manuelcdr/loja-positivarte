import { beforeAll, describe, expect, it } from 'vitest';
import { criaBanco, type Banco } from './apoio';

let b: Banco;
let dono: string;
let oficina: string;

const entrega = {
  nome: 'Ana Exemplo',
  email: 'ana@exemplo.com',
  cpf: '111.444.777-35',
  telefone: '',
  cep: '01000-000',
  rua: 'Rua',
  numero: '1',
  complemento: '',
  bairro: 'Centro',
  cidade: 'São Paulo',
  uf: 'SP',
};
const dados = (chave = crypto.randomUUID(), total = 98) => ({
  chave,
  itens: [{ id: 'sonho', quantidade: 1 }],
  entrega,
  envio: { id: 'economico', nome: 'Econômico', prazo: '6 dias', preco: 18 },
  pagamento: 'pix',
  valores: { produtos: total - 18, desconto: 0, frete: 18, total },
  teste: true,
});
const cria = (total?: number) => b.servidor('loja_cria_pedido', { dados: dados(undefined, total) });
const paga = (p: any, recibo = 'r1', valor = p.valores.total, estado = 'aprovado') =>
  b.servidor('loja_registra_pagamento', { codigo: p.codigo, recibo, estado, valor });
const criaPago = async () => paga(await cria());
const muda = (p: any, de: string, para: string, rastreio = '', quem = oficina) =>
  b.chama('painel_muda_etapa', { numero: p.numero, de, para, rastreio }, quem);

/** O primeiro dono entra na mão, como na loja de verdade; os outros, por convite dele. */
async function entra(nome: string, papel: string, quem?: string) {
  let codigo = 'primeiro-convite';
  if (quem) codigo = await b.chama('painel_convida', { nome, email: nome + '@exemplo.com', papel }, quem);
  else
    await b.db.query(
      `insert into interno.convites (resumo, email, nome, papel) values (interno.resumo($1), $2, $3, $4)`,
      [codigo, nome + '@exemplo.com', nome, papel],
    );
  await b.servidor('loja_aceita_convite', { codigo, senha: 'uma senha comprida' });
  const { rows } = await b.db.query<{ id: string }>('select id from auth.users where email = $1', [
    nome + '@exemplo.com',
  ]);
  return rows[0].id;
}

beforeAll(async () => {
  b = await criaBanco();
  dono = await entra('dono', 'dono');
  oficina = await entra('oficina', 'oficina', dono);
});

describe('quem alcança o quê', () => {
  it('sem o segredo, a internet não chama nada do servidor', async () => {
    await expect(b.chama('loja_cria_pedido', { segredo: 'chute', dados: dados() })).rejects.toThrow(
      'não autorizado',
    );
    await expect(b.chama('loja_pega_avisos', { segredo: '' })).rejects.toThrow('não autorizado');
    await expect(b.chama('loja_pega_avisos', { segredo: null })).rejects.toThrow('não autorizado');
  });

  it('quem não entrou não chama o painel, e quem entrou mas não é da equipe também não', async () => {
    await expect(b.chama('painel_pedidos')).rejects.toThrow('permission denied');
    const estranho = crypto.randomUUID();
    await b.db.query('insert into auth.users (id, email) values ($1, $2)', [
      estranho,
      'estranho@exemplo.com',
    ]);
    for (const f of ['painel_pedidos', 'painel_equipe', 'painel_apaga_testes'])
      await expect(b.chama(f, {}, estranho)).rejects.toThrow('não autorizado');
    expect(await b.chama('painel_eu', {}, estranho)).toBeNull();
  });

  it('as tabelas não abrem para ninguém, nem as funções de dentro', async () => {
    for (const papel of ['anon', 'authenticated'])
      for (const sql of [
        'select * from interno.pedidos',
        'select interno.papel()',
        'select * from interno.segredos',
      ])
        await expect(
          b.db.transaction(async (tx) => {
            await tx.exec(`set local role ${papel}`);
            await tx.query(sql);
          }),
        ).rejects.toThrow('permission denied');
  });

  it('toda função nova nasce fechada e toda função aberta confere quem chama', async () => {
    const { rows } = await b.db.query<{ nome: string; corpo: string; anon: boolean; entrou: boolean }>(
      `select p.proname as nome, p.prosrc as corpo, has_function_privilege('anon', p.oid, 'execute') as anon,
        has_function_privilege('authenticated', p.oid, 'execute') as entrou
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'`,
    );
    expect(rows.length).toBeGreaterThan(15);
    for (const f of rows) {
      expect([f.anon, f.entrou], f.nome).toEqual(f.nome.startsWith('loja_') ? [true, false] : [false, true]);
      expect(f.corpo, f.nome).toMatch(
        f.nome.startsWith('loja_') ? /confere_servidor\(segredo\)/ : /confere_equipe|auth\.uid/,
      );
    }
  });

  it('a oficina não vê valores, documento, contato nem o link do cliente, e não mexe no que é do dono', async () => {
    const p = await criaPago();
    const visto = await b.chama('painel_pedido', { numero: p.numero }, oficina);
    expect(visto.entrega.rua).toBe('Rua');
    expect(JSON.stringify(visto)).not.toMatch(/111\.444|ana@exemplo|valores|codigo/);
    expect((await b.chama('painel_pedido', { numero: p.numero }, dono)).entrega.cpf).toBe('111.444.777-35');
    const lista = await b.chama('painel_pedidos', {}, oficina);
    expect(JSON.stringify(lista)).not.toMatch(/111\.444|ana@exemplo|valores/);
    for (const [f, d] of Object.entries({
      painel_cancela: { numero: p.numero, devolvido: true },
      painel_guarda_nota: { numero: p.numero, nota: '1' },
      painel_apaga_testes: {},
      painel_equipe: {},
      painel_convida: { nome: 'x', email: 'x@x.com', papel: 'dono' },
      painel_tira_pessoa: { pessoa: dono },
      painel_desconvida: { email: 'x@x.com' },
      painel_guarda_ajuste: { nome: 'padrao', valor: {} },
    }))
      await expect(b.chama(f, d, oficina), f).rejects.toThrow('não autorizado');
  });
});

describe('preços e materiais', () => {
  const guarda = (nome: string, valor: object | null) =>
    b.chama('painel_guarda_ajuste', { nome, valor }, dono);
  it('guarda por assunto, troca e apaga, e o servidor lê o mesmo', async () => {
    expect(await b.servidor('loja_ajustes')).toEqual({});
    await guarda('placa-sonho', { par: 50 });
    await guarda('falta-dourado', {});
    expect(await guarda('placa-sonho', { par: 55.9 })).toEqual({
      'placa-sonho': { par: 55.9 },
      'falta-dourado': {},
    });
    await guarda('falta-dourado', null);
    expect(await b.servidor('loja_ajustes')).toEqual({ 'placa-sonho': { par: 55.9 } });
    expect(await guarda('placa-sonho', null)).toEqual({});
  });
  it('só entra objeto, e pequeno', async () => {
    await expect(guarda('x', [1])).rejects.toThrow('violates check');
    await expect(guarda('x', { a: 'a'.repeat(3000) })).rejects.toThrow('violates check');
  });
});

describe('cupons', () => {
  const regra = { tipo: 'porcento', valor: 10, limite: 0, umPorPessoa: false, ligado: true };
  const guarda = (codigo: string, mudancas: object = {}, novo = true) =>
    b.chama('painel_guarda_cupom', { codigo, regra: { ...regra, ...mudancas }, novo }, dono);
  const compra = (codigo: string, email = 'ana@exemplo.com', cpf = '1') => {
    const d = dados() as any;
    return {
      ...d,
      entrega: { ...d.entrega, email, cpf },
      valores: { ...d.valores, cupom: { codigo, valor: 1 } },
    };
  };
  const cria = (d: object) => b.servidor('loja_cria_pedido', { dados: d });
  const usos = async (codigo: string) => (await b.servidor('loja_cupom', { codigo }))?.usos;

  it('conta os usos, para no limite, e o pedido cancelado devolve o dele', async () => {
    expect(await guarda('DOIS', { limite: 2 })).toBe(true);
    expect(await guarda('DOIS')).toBe(false);
    const primeira = compra('DOIS');
    const p = await cria(primeira);
    await cria(compra('DOIS'));
    expect(await usos('DOIS')).toBe(2);
    await expect(cria(compra('DOIS'))).rejects.toMatchObject({ code: 'CUP02' });
    // a mesma compra enviada de novo, sem resposta da primeira vez, continua dando certo
    expect((await cria(primeira)).numero).toBe(p.numero);
    await b.servidor('loja_vence_pedidos', { horas: 0, codigo: p.codigo });
    expect(await usos('DOIS')).toBe(1);
    await cria(compra('DOIS'));
  });

  it('um por pessoa vale pelo e-mail e pelo CPF', async () => {
    await guarda('UMSO', { umPorPessoa: true });
    await cria(compra('UMSO', 'bia@exemplo.com', '2'));
    await expect(cria(compra('UMSO', 'bia@exemplo.com', '3'))).rejects.toMatchObject({ code: 'CUP03' });
    await expect(cria(compra('UMSO', 'outra@exemplo.com', '2'))).rejects.toMatchObject({ code: 'CUP03' });
    await cria(compra('UMSO', 'caio@exemplo.com', '4'));
  });

  it('desligado ou apagado não cria pedido, e o que foi vendido fica', async () => {
    await guarda('SOME');
    const p = await cria(compra('SOME'));
    await guarda('SOME', { ligado: false }, false);
    await expect(cria(compra('SOME'))).rejects.toMatchObject({ code: 'CUP01' });
    await b.chama('painel_apaga_cupom', { codigo: 'SOME' }, dono);
    await expect(cria(compra('SOME'))).rejects.toMatchObject({ code: 'CUP01' });
    await expect(guarda('SOME', {}, false)).rejects.toMatchObject({ code: 'CUP01' });
    expect((await b.servidor('loja_pedido', { codigo: p.codigo })).valores.cupom.codigo).toBe('SOME');
  });

  it('só o dono vê e muda', async () => {
    await expect(b.chama('painel_cupons', {}, oficina)).rejects.toMatchObject({ code: '42501' });
    await expect(b.chama('painel_cupons')).rejects.toMatchObject({ code: '42501' });
    await expect(b.chama('loja_cupom', { segredo: 'x', codigo: 'DOIS' })).rejects.toMatchObject({
      code: '42501',
    });
    expect((await b.chama('painel_cupons', {}, dono)).map((c: any) => c.codigo)).toContain('DOIS');
  });
});

describe('pedido e pagamento', () => {
  it('troca o jeito de pagar e o total só enquanto ninguém pagou', async () => {
    const p = await cria();
    const troca = (total: number) =>
      b.servidor('loja_troca_pagamento', {
        codigo: p.codigo,
        pagamento: 'cartao',
        valores: { ...p.valores, total },
      });
    expect(await troca(105)).toMatchObject({ pagamento: 'cartao', valores: { total: 105 } });
    expect((await paga(p, 'r1', 105)).situacao).toBe('pago');
    expect(await troca(1)).toBeNull();
    expect((await b.servidor('loja_pedido', { codigo: p.codigo })).valores.total).toBe(105);
  });

  it('começa em 1001, com código comprido, e a mesma chave não faz dois', async () => {
    const d = dados();
    const p = await b.servidor('loja_cria_pedido', { dados: d });
    expect(p.numero).toBeGreaterThanOrEqual(1001);
    expect(p.codigo).toMatch(/^[0-9a-f]{64}$/);
    expect(p.situacao).toBe('aguardando');
    expect(p.historico).toEqual([{ etapa: 'novo', em: expect.any(Number) }]);
    const outra = await b.servidor('loja_cria_pedido', { dados: d });
    expect([outra.numero, outra.codigo]).toEqual([p.numero, p.codigo]);
    expect((await b.servidor('loja_pedido', { codigo: p.codigo })).numero).toBe(p.numero);
    expect(await b.servidor('loja_pedido', { codigo: 'nada' })).toBeNull();
  });

  it('não aceita total zerado nem pedido vazio', async () => {
    await expect(cria(0)).rejects.toThrow();
    await expect(b.servidor('loja_cria_pedido', { dados: { ...dados(), itens: [] } })).rejects.toThrow();
  });

  it('pagar com o valor errado não libera; com o certo, sim; e o aviso repetido não muda nada', async () => {
    const p = await cria();
    const errado = await paga(p, 'r1', 1);
    expect([errado.situacao, errado.cobranca.estado]).toEqual(['aguardando', 'valor-errado']);
    expect((await paga(p, 'r2')).situacao).toBe('pago');
    const repetido = await paga(p, 'r2');
    expect(repetido.avisos.filter((a: any) => a.tipo == 'pago')).toHaveLength(1);
    expect(repetido.cobranca.repetido).toBeUndefined();
    expect((await paga(p, 'r3')).cobranca.repetido).toBe('r3');
    expect((await paga(p, 'r2', null, 'recusado')).situacao).toBe('pago');
  });

  it('recusado deixa tentar de novo; só o recibo certo devolve', async () => {
    const p = await cria();
    expect((await paga(p, 'r1', null, 'recusado')).cobranca.estado).toBe('recusado');
    expect((await paga(p, 'r2')).situacao).toBe('pago');
    expect((await paga(p, 'outro', null, 'devolvido')).situacao).toBe('pago');
    expect((await paga(p, 'r2', null, 'devolvido')).situacao).toBe('devolvido');
  });

  it('sem pagar vence, e pagar depois não perde o rastro do dinheiro', async () => {
    const p = await cria();
    expect(await b.servidor('loja_vence_pedidos', { horas: 24 })).toBe(0);
    await b.db.query(`update interno.pedidos set criado = now() - interval '25 hours' where numero = $1`, [
      p.numero,
    ]);
    expect(await b.servidor('loja_vence_pedidos', { horas: 24 })).toBe(1);
    const tarde = await paga(p);
    expect([tarde.situacao, tarde.cobranca.estado]).toEqual(['cancelado', 'pago-depois']);
    expect((await paga(p, 'r1', null, 'devolvido')).situacao).toBe('devolvido');
  });
});

describe('oficina', () => {
  it('sem pagar não anda e a oficina nem vê', async () => {
    const p = await cria();
    await expect(muda(p, 'novo', 'producao')).rejects.toThrow('pedido parado');
    expect(await b.chama('painel_pedido', { numero: p.numero }, oficina)).toBeNull();
    expect((await b.chama('painel_pedidos', {}, dono)).some((x: any) => x.numero == p.numero)).toBe(true);
  });

  it('anda uma etapa por vez, pede rastreio e não deixa duas pessoas se atropelarem', async () => {
    const p = await criaPago();
    await expect(muda(p, 'novo', 'embalar')).rejects.toThrow('uma etapa por vez');
    await muda(p, 'novo', 'producao');
    await expect(muda(p, 'novo', 'producao')).rejects.toThrow('mudou antes');
    await muda(p, 'producao', 'embalar');
    await muda(p, 'embalar', 'postar');
    await expect(muda(p, 'postar', 'enviado', '  ')).rejects.toThrow('falta o rastreio');
    const enviado = await muda(p, 'postar', 'enviado', ' br123 ');
    expect(enviado.rastreio).toBe('BR123');
    // desfez antes de o e-mail sair: ele não sai
    const volta = await muda(p, 'enviado', 'postar');
    expect(volta.historico.map((h: any) => h.etapa)).toEqual(['novo', 'producao', 'embalar', 'postar']);
    const visto = await b.chama('painel_pedido', { numero: p.numero }, dono);
    expect(visto.avisos.some((a: any) => a.tipo == 'enviado')).toBe(false);
    await muda(p, 'postar', 'enviado', 'BR456');
    const fim = await muda(p, 'enviado', 'entregue');
    expect(fim.historico.at(-1).etapa).toBe('entregue');
    await expect(muda(p, 'entregue', 'novo')).rejects.toThrow('uma etapa por vez');
    const { rows } = await b.db.query<{ n: number }>(
      'select count(*)::int as n from interno.passos where numero = $1 and desfeito is not null and quem = $2',
      [p.numero, oficina],
    );
    expect(rows[0].n).toBe(1);
  });

  it('cancelar: o que não foi pago cancela; o pago só sai como devolvido', async () => {
    const p = await cria();
    expect((await b.chama('painel_cancela', { numero: p.numero }, dono)).situacao).toBe('cancelado');
    const pago = await criaPago();
    await expect(b.chama('painel_cancela', { numero: pago.numero }, dono)).rejects.toThrow('pedido parado');
    const devolvido = await b.chama('painel_cancela', { numero: pago.numero, devolvido: true }, dono);
    expect(devolvido.situacao).toBe('devolvido');
    expect(devolvido.avisos.map((a: any) => a.tipo)).toEqual(['cancelado']);
  });

  it('guarda a nota, e apagar os testes não toca nos pedidos de verdade', async () => {
    const p = await criaPago();
    expect((await b.chama('painel_guarda_nota', { numero: p.numero, nota: ' 123 ' }, dono)).nota).toBe('123');
    const real = await b.servidor('loja_cria_pedido', { dados: { ...dados(), teste: false } });
    expect(await b.chama('painel_apaga_testes', {}, dono)).toBeGreaterThan(0);
    expect((await b.chama('painel_pedidos', {}, dono)).map((x: any) => x.numero)).toEqual([real.numero]);
  });
});

describe('avisos e limites', () => {
  it('cada aviso sai uma vez, e o que não foi confirmado volta para a fila', async () => {
    await b.db.exec('delete from interno.avisos');
    const p = await cria();
    const [aviso] = await b.servidor('loja_pega_avisos');
    expect([aviso.tipo, aviso.pedido.numero]).toEqual(['recebido', p.numero]);
    expect(await b.servidor('loja_pega_avisos')).toEqual([]);
    await b.db.exec(`update interno.avisos set mandar = now()`);
    const [deNovo] = await b.servidor('loja_pega_avisos');
    await b.servidor('loja_aviso_feito', { id: deNovo.id, como: 'teste' });
    await b.db.exec(`update interno.avisos set mandar = now()`);
    expect(await b.servidor('loja_pega_avisos')).toEqual([]);
    expect((await b.servidor('loja_pedido', { codigo: p.codigo })).avisos[0]).toMatchObject({
      tipo: 'recebido',
      como: 'teste',
    });
  });

  it('o limite conta por chave', async () => {
    const tenta = (chave: string) => b.servidor('loja_limite', { chave, maximo: 2, segundos: 86400 });
    expect([await tenta('a'), await tenta('a'), await tenta('a'), await tenta('b')]).toEqual([
      true,
      true,
      false,
      true,
    ]);
  });
});

describe('equipe', () => {
  it('o convite vale uma vez, só com senha boa, e troca a senha de quem já entra', async () => {
    const codigo = await b.chama(
      'painel_convida',
      { nome: 'Bia', email: ' BIA@exemplo.com ', papel: 'oficina' },
      dono,
    );
    expect(await b.servidor('loja_convite', { codigo })).toEqual({ nome: 'Bia', email: 'bia@exemplo.com' });
    await expect(b.servidor('loja_aceita_convite', { codigo, senha: 'curta' })).rejects.toThrow('senha');
    await expect(b.servidor('loja_aceita_convite', { codigo, senha: null })).rejects.toThrow('senha');
    expect(await b.servidor('loja_aceita_convite', { codigo, senha: 'primeira senha' })).toBe(
      'bia@exemplo.com',
    );
    expect(await b.servidor('loja_aceita_convite', { codigo, senha: 'outra senha qualquer' })).toBeNull();
    const confere = async (senha: string) =>
      (
        await b.db.query<{ ok: boolean }>(
          `select encrypted_password = extensions.crypt($1, encrypted_password) as ok from auth.users where email = 'bia@exemplo.com'`,
          [senha],
        )
      ).rows[0].ok;
    expect(await confere('primeira senha')).toBe(true);
    const velho = await b.chama(
      'painel_convida',
      { nome: 'Bia', email: 'bia@exemplo.com', papel: 'oficina' },
      dono,
    );
    const novo = await b.chama(
      'painel_convida',
      { nome: 'Bia', email: 'bia@exemplo.com', papel: 'oficina' },
      dono,
    );
    expect(await b.servidor('loja_aceita_convite', { codigo: velho, senha: 'segunda senha' })).toBeNull();
    await b.servidor('loja_aceita_convite', { codigo: novo, senha: 'segunda senha' });
    expect(await confere('segunda senha')).toBe(true);
  });

  it('tirar alguém tira a entrada dela na hora, e o dono não tira a si mesmo', async () => {
    const { pessoas } = await b.chama('painel_equipe', {}, dono);
    const bia = pessoas.find((x: any) => x.nome == 'Bia');
    expect(pessoas.find((x: any) => x.eu).nome).toBe('dono');
    await b.chama('painel_tira_pessoa', { pessoa: bia.id }, dono);
    await expect(b.chama('painel_pedidos', {}, bia.id)).rejects.toThrow('não autorizado');
    await expect(b.chama('painel_tira_pessoa', { pessoa: dono }, dono)).rejects.toThrow(
      'não dá para tirar você',
    );
  });
});
