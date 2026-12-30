import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { compraDeTeste, criaLoja, ITEM, SITE } from './apoio';

let l: Awaited<ReturnType<typeof criaLoja>>;
beforeAll(async () => {
  l = await criaLoja();
});
// cada teste é uma pessoa nova: o limite de tentativas não pode juntar um com o outro
beforeEach(() => l.db.exec('delete from interno.tentativas'));

describe('a compra', () => {
  it('cria o pedido com o preço daqui e devolve só o que o cliente pode ver', async () => {
    const { status, pedido } = await l.compra();
    expect(status).toBe(201);
    expect(pedido).toMatchObject({ numero: 1001, situacao: 'aguardando', valores: { total: 98, frete: 18 } });
    expect(pedido.codigo).toMatch(/^[0-9a-f]{64}$/);
    expect(pedido.itens[0].acabamento).toBe('prata');
    const visto = JSON.stringify((await l.cliente.pede('/api/pedidos/' + pedido.codigo)).dados);
    for (const segredo of ['Rua', 'exemplo.com', '111.444', '00000-000', 'Ana Exemplo'])
      expect(visto).not.toContain(segredo);
  });

  it('dois toques em finalizar fazem um pedido só', async () => {
    const corpo = compraDeTeste();
    const [a, b] = await Promise.all([
      l.cliente.pede('/api/pedidos', corpo),
      l.cliente.pede('/api/pedidos', corpo),
    ]);
    expect(a.dados.pedido.numero).toBe(b.dados.pedido.numero);
  });

  it('não aceita o preço que veio do navegador', async () => {
    const r = await l.compra({ total: 1 });
    expect(r.status).toBe(409);
    expect(r.dados).toMatchObject({ codigo: 'preco', envios: [{ preco: 18 }, { preco: 32 }] });
  });

  it('confere tudo o que chega', async () => {
    const ruim = async (mudancas: object) => (await l.compra(mudancas as never)).status;
    expect(await ruim({ itens: [] })).toBe(422);
    expect(await ruim({ itens: [{ ...ITEM, id: 'nao-existe' }] })).toBe(422);
    expect(await ruim({ itens: [{ ...ITEM, id: 'constructor' }] })).toBe(422);
    expect(await ruim({ itens: [{ ...ITEM, quantidade: 0.5 }] })).toBe(422);
    expect(await ruim({ itens: [{ ...ITEM, quantidade: -1 }] })).toBe(422);
    expect(await ruim({ itens: [{ ...ITEM, frase: 'a'.repeat(91) }] })).toBe(422);
    expect(await ruim({ itens: [{ ...ITEM, versao: 'gratis' }] })).toBe(422);
    expect(await ruim({ entrega: null })).toBe(422);
    expect(await ruim({ pagamento: 'fiado' })).toBe(400);
    expect(await ruim({ envio: 'teletransporte' })).toBe(409);
    expect(await ruim({ chave: '1' })).toBe(400);
  });

  it('o CPF precisa ser possível', async () => {
    const { entrega } = compraDeTeste();
    const r = await l.compra({ entrega: { ...entrega, cpf: '111.444.777-36' } });
    expect(r).toMatchObject({ status: 422, dados: { erros: { cpf: 'Confira o CPF' } } });
  });

  it('o frete muda com o CEP, e a sacola conta', async () => {
    const pede = async (cep: string, quantidade = 1) =>
      (await l.cliente.pede('/api/frete', { cep, itens: [{ ...ITEM, quantidade }] })).dados[0].preco;
    expect(await pede('01001-000')).toBe(18);
    expect(await pede('69900-000')).toBeGreaterThan(18);
    expect(await pede('01001-000', 10)).toBeGreaterThan(18);
  });

  it('acha o endereço do CEP, e segue sem ele se o serviço cair', async () => {
    l.fora['viacep.com.br'] = () =>
      Response.json({ logradouro: 'Rua A', bairro: 'B', localidade: 'C', uf: 'SP' });
    expect((await l.cliente.pede('/api/cep/01001000')).dados).toEqual({
      rua: 'Rua A',
      bairro: 'B',
      cidade: 'C',
      uf: 'SP',
    });
    l.fora['viacep.com.br'] = () => Response.json({ erro: 'true' });
    expect((await l.cliente.pede('/api/cep/99999999')).dados).toBe(null);
    delete l.fora['viacep.com.br'];
    expect(await l.cliente.pede('/api/cep/01001000')).toMatchObject({ status: 200, dados: null });
    expect((await l.cliente.pede('/api/cep/../segredo')).status).not.toBe(200);
  });

  it('outra página não consegue comprar em nome da pessoa', async () => {
    const r = await l.cliente.pede('/api/pedidos', compraDeTeste(), { origin: 'https://outro.site' });
    expect(r.status).toBe(403);
  });

  it('não deixa fazer pedidos sem parar', async () => {
    const robo = l.navegador('9.9.9.9');
    let status = 0;
    for (let i = 0; i < 21; i++) ({ status } = await robo.pede('/api/pedidos', compraDeTeste()));
    expect(status).toBe(429);
  });

  it('com o banco fora do ar, explica sem mostrar o erro', async () => {
    const certo = l.fora['banco.teste'];
    delete l.fora['banco.teste'];
    const r = await l.compra();
    l.fora['banco.teste'] = certo;
    expect(r).toMatchObject({ status: 503, dados: { codigo: 'fora-do-ar' } });
  });
});

describe('o pagamento de teste', () => {
  const paga = (codigo: string, estado: string) =>
    l.cliente.pede(`/api/pedidos/${codigo}/pagar-teste`, { estado });

  it('recusado deixa tentar de novo, com outro jeito de pagar', async () => {
    const { pedido } = await l.compra();
    expect((await paga(pedido.codigo!, 'recusado')).dados).toMatchObject({
      situacao: 'aguardando',
      cobranca: { estado: 'recusado' },
    });
    const outro = await l.cliente.pede(`/api/pedidos/${pedido.codigo}/pagar`, { pagamento: 'cartao' });
    expect(outro.dados).toMatchObject({ pagar: '', pedido: { pagamento: 'cartao' } });
    expect((await paga(pedido.codigo!, 'aprovado')).dados.situacao).toBe('pago');
    expect((await l.cliente.pede(`/api/pedidos/${pedido.codigo}/pagar`, { pagamento: 'pix' })).status).toBe(
      409,
    );
  });

  it('vencido cancela só aquele', async () => {
    const [a, b] = [await l.compra(), await l.compra()];
    expect((await paga(a.pedido.codigo!, 'vencido')).dados).toMatchObject({
      situacao: 'cancelado',
      cobranca: { estado: 'vencido' },
    });
    expect((await l.cliente.pede('/api/pedidos/' + b.pedido.codigo)).dados.situacao).toBe('aguardando');
  });
});

describe('o painel', () => {
  it('sem entrar, não mostra nada', async () => {
    for (const caminho of ['/api/eu', '/api/painel/pedidos', '/api/painel/equipe'])
      expect((await l.cliente.pede(caminho)).status, caminho).toBe(401);
  });

  it('o convite vale uma vez, e a senha entra e sai', async () => {
    const codigo = await l.convida('nova@exemplo.com');
    const x = l.navegador('3.3.3.3');
    expect((await x.pede('/api/convite', { codigo })).dados.email).toBe('nova@exemplo.com');
    expect((await x.pede('/api/convite/aceitar', { codigo, senha: 'curta' })).status).toBe(400);
    expect((await x.pede('/api/convite/aceitar', { codigo, senha: 'uma senha boa' })).dados.papel).toBe(
      'dono',
    );
    expect((await x.pede('/api/convite/aceitar', { codigo, senha: 'outra senha boa' })).status).toBe(404);
    const y = l.navegador('3.3.3.4');
    expect(await y.pede('/api/entrar', { email: 'nova@exemplo.com', senha: 'errada errada' })).toMatchObject({
      status: 401,
      dados: { recado: 'E-mail ou senha não conferem.' },
    });
    const entrou = await y.pede('/api/entrar', { email: ' Nova@exemplo.com ', senha: 'uma senha boa' });
    expect(entrou.status).toBe(200);
    expect(entrou.cabecalhos.get('set-cookie')).toMatch(/HttpOnly; Secure; SameSite=Strict/);
    expect(entrou.texto).not.toContain('access');
    await y.pede('/api/sair', {});
    expect((await y.pede('/api/eu')).status).toBe(401);
  });

  it('a entrada se renova sozinha quando vence', async () => {
    l.relogio.validade = -10;
    const dono = await l.entra('dono').catch((e) => e);
    // a primeira chave já nasce vencida: entrar falha, mas ninguém fica de fora por isso depois
    l.relogio.validade = 3600;
    expect(dono).toBeInstanceOf(Error);
    const x = l.navegador('3.3.3.5');
    l.relogio.validade = 30;
    await x.pede('/api/entrar', { email: 'dono@exemplo.com', senha: 'senha bem comprida' });
    l.relogio.validade = 3600;
    const antes = x.cookie();
    expect((await x.pede('/api/eu')).status).toBe(200);
    expect(x.cookie()).not.toBe(antes);
  });

  it('o dono leva o pedido até o fim, e a oficina só vê o que precisa', async () => {
    const dono = await l.entra('dono');
    const oficina = await l.entra('oficina');
    const { pedido } = await l.compra();
    const { numero, codigo } = pedido;
    const muda = (de: string, para: string, rastreio?: string) =>
      oficina.pede(`/api/painel/pedidos/${numero}/etapa`, { de, para, rastreio });
    expect((await muda('novo', 'producao')).status).toBe(409);
    await l.cliente.pede(`/api/pedidos/${codigo}/pagar-teste`, { estado: 'aprovado' });
    const { dados: lista, texto } = await oficina.pede('/api/painel/pedidos');
    expect(lista.map((p: { numero: number }) => p.numero)).toContain(numero);
    for (const segredo of ['111.444', 'exemplo.com', '"valores"', codigo!])
      expect(texto).not.toContain(segredo);
    expect((await muda('novo', 'producao')).dados.historico).toHaveLength(2);
    expect((await muda('novo', 'producao')).dados).toMatchObject({ codigo: 'mudou' });
    await muda('producao', 'embalar');
    await muda('embalar', 'postar');
    expect((await muda('postar', 'enviado', ' ')).status).toBe(400);
    expect((await muda('postar', 'enviado', 'br1')).dados.rastreio).toBe('BR1');
    expect((await oficina.pede(`/api/painel/pedidos/${numero}/nota`, { nota: '1' })).status).toBe(403);
    expect((await oficina.pede(`/api/painel/pedidos/${numero}/cancelar`, {})).status).toBe(403);
    expect((await oficina.pede(`/api/painel/pedidos/${numero}/carta/pago`)).status).toBe(403);
    expect((await oficina.pede('/api/painel/equipe')).status).toBe(403);
    expect((await dono.pede(`/api/painel/pedidos/${numero}/nota`, { nota: ' 55 ' })).dados.nota).toBe('55');
    const carta = await dono.pede(`/api/painel/pedidos/${numero}/carta/enviado`);
    expect(carta.dados.html).toContain('BR1');
    expect((await dono.pede(`/api/painel/pedidos/${numero}/cancelar`, {})).dados.situacao).toBe('devolvido');
  });

  it('convida, troca a senha e tira alguém da equipe', async () => {
    const dono = await l.entra('dono');
    const { dados } = await dono.pede('/api/painel/equipe', {
      nome: 'Bia',
      email: 'bia@exemplo.com',
      papel: 'oficina',
    });
    expect(dados.link).toMatch(/^https:\/\/loja\.teste\/#convite-[0-9a-f]{64}$/);
    expect((await dono.pede('/api/painel/equipe')).dados.convites[0]).toMatchObject({
      nome: 'Bia',
      papel: 'oficina',
    });
    const bia = l.navegador('4.4.4.4');
    await bia.pede('/api/convite/aceitar', {
      codigo: dados.link.split('convite-')[1],
      senha: 'senha da bia',
    });
    expect((await bia.pede('/api/eu')).dados).toMatchObject({ nome: 'Bia', papel: 'oficina' });
    const { pessoas } = (await dono.pede('/api/painel/equipe')).dados;
    await dono.pede('/api/painel/equipe/tirar', {
      pessoa: pessoas.find((p: { nome: string }) => p.nome == 'Bia').id,
    });
    expect((await bia.pede('/api/painel/pedidos')).status).toBe(403);
  });

  it('põe os exemplos em cada etapa e apaga os testes', async () => {
    const dono = await l.entra('dono');
    await dono.pede('/api/painel/apagar-testes', {});
    const { dados } = await dono.pede('/api/painel/exemplos', {});
    expect(dados).toHaveLength(4);
    expect(new Set(dados.map((p: { historico: unknown[] }) => p.historico.length)).size).toBeGreaterThan(2);
  });
});

describe('preços e materiais do painel', () => {
  let dono: Awaited<ReturnType<typeof l.entra>>;
  const guarda = (nome: string, valor: unknown) => dono.pede('/api/painel/ajustes', { nome, valor });
  const doDono = async () => (dono ??= await l.entra('dono'));
  beforeEach(async () => {
    await doDono();
    await l.db.exec('delete from interno.ajustes');
  });
  afterAll(() => l.db.exec('delete from interno.ajustes'));

  it('o preço novo vale na hora, e o pedido antigo fica como foi cobrado', async () => {
    const antes = (await l.compra()).pedido;
    const { status, dados } = await guarda('placa-sonho', { par: 59.9, desconto: 10 });
    expect(status).toBe(200);
    expect(dados.precos.proprios).toEqual({ 'placa-sonho': { par: 59.9, desconto: 10 } });
    // quem estava com o preço velho na tela é avisado, e recebe a tabela nova
    const velho = await l.compra();
    expect(velho).toMatchObject({ status: 409, dados: { codigo: 'preco', ajustes: dados } });
    const { pedido } = await l.compra({ total: 107.91 });
    expect(pedido.valores).toEqual({
      produtos: 99.9,
      desconto: 9.99,
      frete: 18,
      total: 107.91,
      cada: [99.9],
    });
    expect((await l.cliente.pede('/api/pedidos/' + antes.codigo)).dados.valores).toEqual(antes.valores);
  });

  it('a página já nasce com os preços e mostra o menor ao Google', async () => {
    await guarda('placa-sonho', { cola: 30, desconto: 50 });
    const { texto } = await l.cliente.pede('/placa/sonho');
    expect(texto).toContain('"lowPrice":15,');
    const escrito = texto.match(/id="ajustes-da-loja">(.*?)<\/script>/)![1];
    expect(JSON.parse(escrito)).toEqual((await l.cliente.pede('/api/ajustes')).dados);
  });

  it('sem o banco, a página abre e a compra não', async () => {
    const antes = l.fora['banco.teste'];
    l.fora['banco.teste'] = () => new Response('', { status: 503 });
    const pagina = await l.cliente.pede('/placa/sonho');
    const compra = await l.compra();
    l.fora['banco.teste'] = antes;
    expect(pagina.status).toBe(200);
    expect(pagina.texto).not.toContain('id="ajustes-da-loja"');
    expect(compra.status).toBeGreaterThanOrEqual(500);
  });

  it('material em falta não se vende, e volta a vender quando volta', async () => {
    const { dados } = await guarda('falta-prata', {});
    expect(dados.emFalta).toEqual(['prata']);
    expect(await l.compra()).toMatchObject({ status: 409, dados: { codigo: 'material', ajustes: dados } });
    // a mesma placa, sem o relevo, continua à venda
    const lisa = await l.compra({ itens: [{ ...ITEM, efeito3d: false }], total: 73 });
    expect(lisa.status).toBe(201);
    await guarda('falta-prata', null);
    expect((await l.compra()).status).toBe(201);
  });

  it('a opção de relevo marcada no painel passa a valer na compra, e só ela', async () => {
    const dourada = { itens: [{ ...ITEM, acabamento: 'dourado' }] };
    expect(await l.compra(dourada)).toMatchObject({ status: 409, dados: { codigo: 'material' } });
    const { dados } = await guarda('relevo-sonho', { acabamentos: ['prata', 'dourado'] });
    expect(dados.relevos).toEqual({ sonho: { acabamentos: ['prata', 'dourado'] } });
    const feita = await l.compra(dourada);
    expect(feita.status).toBe(201);
    expect(feita.dados.pedido.itens[0].acabamento).toBe('dourado');
    await guarda('relevo-sonho', null);
    expect((await l.compra(dourada)).status).toBe(409);
    // relevo que o dono ainda não aprovou não se vende nem por fora da tela
    const alma = await l.compra({ itens: [{ ...ITEM, id: 'alma', acabamento: 'mdf' }] });
    expect(alma).toMatchObject({ status: 409, dados: { codigo: 'material' } });
    expect((await guarda('relevo-alma', { aprovado: true })).status).toBe(422);
  });

  it('só o dono muda, e só o que faz sentido', async () => {
    const oficina = await l.entra('oficina');
    const corpo = { nome: 'placa-sonho', valor: { par: 1 } };
    expect((await oficina.pede('/api/painel/ajustes', corpo)).status).toBe(403);
    expect((await l.navegador().pede('/api/painel/ajustes', corpo)).status).toBe(401);
    expect(await guarda('placa-sonho', { par: 0 })).toMatchObject({
      status: 422,
      dados: { erros: { par: expect.any(String) } },
    });
    expect((await guarda('placa-nada', { par: 9 })).status).toBe(404);
    expect((await l.cliente.pede('/api/ajustes')).dados.precos.proprios).toEqual({});
  });
});

describe('cupons', () => {
  let dono: Awaited<ReturnType<typeof l.entra>>;
  const base = {
    tipo: 'porcento',
    valor: 10,
    minimo: 0,
    ate: '',
    limite: 0,
    umPorPessoa: false,
    soma: false,
    ligado: true,
  };
  const guarda = (codigo: string, mudancas: object = {}, novo = true) =>
    dono.pede('/api/painel/cupons', { cupom: { ...base, codigo, ...mudancas }, novo });
  const procura = (codigo: string) => l.cliente.pede('/api/cupom', { codigo });
  beforeEach(async () => {
    dono ??= await l.entra('dono');
    await l.db.exec('delete from interno.cupons');
  });

  it('o servidor refaz a conta do cupom, e trocar de pagamento não perde ele', async () => {
    expect((await guarda('volta 10')).dados).toMatchObject([{ codigo: 'VOLTA10', usos: 0 }]);
    expect((await procura(' volta10 ')).dados).toMatchObject({ codigo: 'VOLTA10', valor: 10 });
    // 80 em placas, 8 de cupom, 18 de frete
    expect(await l.compra({ cupom: 'VOLTA10' })).toMatchObject({
      status: 409,
      dados: { codigo: 'preco', cupom: { codigo: 'VOLTA10' } },
    });
    const { pedido } = await l.compra({ cupom: 'VOLTA10', total: 90 });
    expect(pedido.valores).toMatchObject({ total: 90, desconto: 0, cupom: { codigo: 'VOLTA10', valor: 8 } });
    const troca = await l.cliente.pede(`/api/pedidos/${pedido.codigo}/pagar`, { pagamento: 'cartao' });
    expect(troca.dados.pedido.valores).toMatchObject({ total: 90, cupom: { valor: 8 } });
    expect((await dono.pede('/api/painel/cupons')).dados[0].usos).toBe(1);
  });

  it('o frete grátis cobre só o envio mais barato', async () => {
    await guarda('FRETE', { tipo: 'frete' });
    expect((await l.compra({ cupom: 'FRETE', total: 80 })).pedido.valores.cupom).toEqual({
      codigo: 'FRETE',
      valor: 18,
      noFrete: true,
    });
    expect((await l.compra({ cupom: 'FRETE', envio: 'rapido', total: 94 })).status).toBe(201);
  });

  it('não existe, desligado, vencido e usado: cada um com o seu recado, e sem pedido', async () => {
    await guarda('OFF', { ligado: false });
    await guarda('VELHO', { ate: '2020-01-01' });
    await guarda('UMA', { limite: 1 });
    expect((await l.compra({ cupom: 'UMA', total: 90 })).status).toBe(201);
    const nada = (await procura('NADA')).dados.recado;
    expect((await procura('OFF')).dados.recado).toBe(nada);
    expect((await procura('VELHO')).dados.recado).toContain('venceu');
    expect((await procura('UMA')).dados.recado).toContain('todo usado');
    for (const cupom of ['NADA', 'OFF', 'VELHO', 'UMA', '<b>', { a: 1 }])
      expect((await l.compra({ cupom, total: 90 })).dados.codigo).toBe('cupom');
  });

  it('só o dono mexe, com valores que façam sentido, e o cupom não aparece na página', async () => {
    await guarda('SEGREDO');
    expect((await guarda('SEGREDO')).dados.erros.codigo).toContain('Já existe');
    expect((await guarda('X', { valor: 95, ate: '2027-02-31' })).dados.erros).toMatchObject({
      codigo: expect.any(String),
      valor: expect.any(String),
      ate: expect.any(String),
    });
    const oficina = await l.entra('oficina');
    expect((await oficina.pede('/api/painel/cupons')).status).toBe(403);
    expect((await oficina.pede('/api/painel/cupons/apagar', { codigo: 'SEGREDO' })).status).toBe(403);
    expect((await l.cliente.pede('/')).texto).not.toContain('SEGREDO');
    expect((await l.cliente.pede('/api/ajustes')).texto).not.toContain('SEGREDO');
    expect((await dono.pede('/api/painel/cupons/apagar', { codigo: 'SEGREDO' })).dados).toEqual([]);
  });

  it('ninguém fica chutando códigos', async () => {
    const curioso = l.navegador('9.9.9.9');
    let status = 0;
    for (let i = 0; i < 31; i++) status = (await curioso.pede('/api/cupom', { codigo: 'CHUTE' + i })).status;
    expect(status).toBe(429);
  });
});

describe('esqueci minha senha, sem e-mail ligado', () => {
  it('avisa para pedir a quem cuida da loja, e não cria link nenhum', async () => {
    const r = await l.navegador('5.5.5.5').pede('/api/senha', { email: 'dono@exemplo.com' });
    expect(r.dados.recado).toContain('ainda não está ligado');
    expect((await l.navegador('5.5.5.5').pede('/api/senha', { email: 'x' })).status).toBe(400);
  });
});

describe('as páginas', () => {
  it('o link da placa leva o nome e a foto dela', async () => {
    const { texto, cabecalhos } = await l.cliente.pede('/placa/sonho');
    expect(texto).toContain('<title>Eu sonho alto pois a minha fé alcança | Positivarte</title>');
    expect(texto).toContain(`<meta property="og:image" content="${SITE}/cartoes/sonho.jpg">`);
    expect(texto).toContain('/#placa-sonho');
    expect(texto).toContain('<base href="/">');
    expect(cabecalhos.get('x-robots-tag')).toBe('noindex');
    expect(cabecalhos.get('content-security-policy')).toContain("frame-ancestors 'none'");
  });

  it('o do kit também, e o que não existe volta para a loja', async () => {
    expect((await l.cliente.pede('/kit/elementos')).texto).toContain('og:title" content="Kit ');
    for (const caminho of ['/placa/nada', '/placa/', '/kit/sonho', '/placa/sonho/x', '/placa/%3Cscript%3E'])
      expect((await l.cliente.pede(caminho)).status, caminho).toBe(302);
  });

  it('o mapa do site só tem as peças de verdade', async () => {
    const { texto } = await l.cliente.pede('/sitemap.xml');
    expect(texto).toContain('/placa/sonho<');
    expect(texto).not.toContain('/placa/promessa<');
  });
});
