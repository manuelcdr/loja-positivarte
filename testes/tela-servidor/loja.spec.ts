import { expect, test, type Browser, type Page } from '@playwright/test';
import { abreLoja, abrePlaca, arrastaNaArte, arrastaPedido } from '../tela/apoio';

async function vaiComprar(page: Page) {
  await abreLoja(page);
  await abrePlaca(page, 'sonho');
  await page.locator('#adicionar-ja').click();
  await expect(page.locator('#tela')).toBeHidden();
  await page.locator('#abrir-sacola').click();
  await page.locator('#pagar').click();
  await page.locator('#preencher').click();
  await expect(page.locator('[name=envio]')).toHaveCount(2);
}

async function compra(page: Page) {
  await vaiComprar(page);
  await page.locator('#finalizar').click();
  await expect(page).toHaveURL(/#pedido-[0-9a-f]{64}$/);
  await expect(page.locator('#folha-titulo')).toHaveText(/^Pedido \d+$/);
  return (await page.locator('#folha-titulo').textContent())!.replace(/\D/g, '');
}

/** Um navegador só da equipe, que cria a senha pelo convite. */
async function entra(browser: Browser, papel: 'dono' | 'oficina') {
  const codigo = await (await fetch('http://127.0.0.1:4175/convida/' + papel)).text();
  const page = await (await browser.newContext()).newPage();
  await page.goto('/#convite-' + codigo);
  await expect(page.locator('#form-convite h2')).toContainText('Crie a sua senha');
  await page.locator('#senha').fill('curta');
  await page.locator('#form-convite .cta').click();
  await expect(page.locator('#erro-do-convite')).toContainText('Faltam 5 letras');
  await page.locator('#senha').fill('uma senha bem boa');
  await page.locator('#form-convite .cta').click();
  await expect(page).toHaveURL(/#painel$/);
  await expect(page.locator('#folha-titulo')).toHaveText('Pedidos');
  return page;
}

test('compra, paga, a oficina faz e o cliente acompanha', async ({ page, browser }) => {
  test.setTimeout(90_000);
  const numero = await compra(page);
  await expect(page.locator('.agora')).toHaveText('Falta só o pagamento');
  await page.locator('[data-teste=recusado]').click();
  await expect(page.locator('.agora')).toHaveText('O pagamento não passou');
  await page.locator('[data-teste=aprovado]').click();
  await expect(page.locator('[aria-current=step]')).toContainText('Pedido recebido');

  const oficina = await entra(browser, 'oficina');
  await expect(oficina.locator('.pmenu')).toHaveCount(0);
  await expect(oficina.locator('#folha')).not.toContainText('R$');
  await oficina.locator(`[data-pedido="${numero}"]`).click();
  await expect(oficina.locator('#endereco')).toContainText('CEP');
  await expect(oficina.locator('#folha')).not.toContainText('111.444');
  await expect(oficina.locator('#cancelar')).toHaveCount(0);
  for (const etapa of ['Em produção', 'A embalar', 'A postar']) {
    await oficina.locator('#avancar').click();
    await expect(oficina.locator('#etapa-de-agora')).toHaveText(etapa);
  }
  await oficina.locator('#aviso-botao').click();
  await expect(oficina.locator('#etapa-de-agora')).toHaveText('A embalar');
  await oficina.locator('#avancar').click();
  await expect(oficina.locator('#codigo')).toBeVisible();
  await oficina.locator('#codigo').fill('br999');
  await oficina.locator('#avancar').click();
  await expect(oficina.locator('#etapa-de-agora')).toHaveText('Enviado');

  await page.reload();
  await expect(page.locator('.codigo')).toHaveText('BR999');
  await expect(page.locator('.recado a')).toHaveAttribute('href', /objetos=BR999$/);
});

test('o dono vê o dinheiro, a nota, os e-mails, e cancela', async ({ page, browser }) => {
  const numero = await compra(page);
  const dono = await entra(browser, 'dono');
  await dono.locator('[data-etapa=aguardando]').click();
  await expect(dono.locator(`[data-pedido="${numero}"]`)).toBeVisible();
  await page.locator('[data-teste=aprovado]').click();
  await expect(page.locator('[aria-current=step]')).toBeVisible();
  await dono.locator(`[data-pedido="${numero}"]`).click();
  await expect(dono.locator('#folha')).toContainText('Pago com Pix');
  await expect(dono.locator('.nota-fiscal')).toContainText('111.444.777-35');
  await dono.locator('#numero-da-nota').fill('123');
  await dono.locator('#form-nota .leve').click();
  await expect(dono.locator('#folha')).toContainText('Nota 123 feita');
  await dono.locator('[data-carta=pago]').click();
  await expect(dono.frameLocator('.carta').locator('h1')).toHaveText('Tudo certo, Ana!');
  await dono.locator('#cancelar').click();
  await expect(dono.locator('#cancelar')).toHaveText('Toque de novo para confirmar');
  await dono.locator('#cancelar').click();
  await expect(dono.locator('#etapa-de-agora')).toHaveText('Cancelado');
  await expect(dono.locator('#avancar')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.agora')).toHaveText('Seu pedido foi cancelado');
});

test('senha errada, equipe, convite copiado e sair', async ({ page, browser }) => {
  const dono = await entra(browser, 'dono');
  await dono.locator('[data-area=equipe]').click();
  await expect(dono.locator('#pessoas')).toContainText('Dona Exemplo, você');
  await dono.locator('[name=nome]').fill('Rui');
  await dono.locator('[name=email]').fill('rui@exemplo.com');
  await dono.locator('#form-equipe > .cta').click();
  await expect(dono.locator('#convite-pronto')).toContainText('Convite de Rui pronto');
  await expect(dono.locator('#convites')).toContainText('rui@exemplo.com');
  await dono.locator('[data-desconvidar="rui@exemplo.com"]').click();
  await expect(dono.locator('#convites')).not.toContainText('rui@exemplo.com');
  await dono.locator('[data-sair]').click();
  await expect(dono.locator('#form-entrar')).toBeVisible();

  await page.goto('/#painel');
  await page.locator('#email').fill('dono@exemplo.com');
  await page.locator('#senha').fill('nao sei a senha');
  await page.locator('#form-entrar .cta').click();
  await expect(page.locator('#erro-de-entrar')).toHaveText('E-mail ou senha não conferem.');
  await page.locator('#senha').fill('uma senha bem boa');
  await page.locator('#form-entrar .cta').click();
  await expect(page.locator('#folha-titulo')).toHaveText('Pedidos');
  await page.reload();
  await expect(page.locator('[data-sair]')).toBeVisible();
});

test('o dono muda o preço e o material, e quem está comprando fica sabendo antes de pagar', async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  await abreLoja(page);
  await page.goto('/#placa-somos');
  await page.locator('#efeito-3d').click();
  await page.locator('[data-acabamento=dourado]').click();
  await page.locator('#adicionar-ja').click();
  await page.locator('#abrir-sacola').click();
  await page.locator('#pagar').click();
  await page.locator('#preencher').click();
  await expect(page.locator('#contas .tot')).toContainText('R$\u00a083');

  const dono = await entra(browser, 'dono');
  await dono.locator('[data-area=precos]').click();
  await dono.locator('#busca-precos').fill('somos');
  await dono.locator('[data-preco=placa-somos]').click();
  await dono.locator('[name=par]').fill('0');
  await dono.locator('#form-precos .cta').click();
  await expect(dono.locator('#erro-par')).toHaveText('Escreva um preço de R$ 1 ou mais');
  await dono.locator('[name=par]').fill('49,90');
  await dono.locator('#form-precos .cta').click();
  await expect(dono.locator('#aviso-texto')).toHaveText('Salvo. Já vale na loja');

  await page.locator('#finalizar').click();
  await expect(page.locator('#erro-da-compra')).toContainText('O valor mudou');
  await expect(page.locator('#contas .tot')).toContainText('R$\u00a092,90');
  await expect(page.locator('.preco-do-item')).toHaveText('R$\u00a074,90');

  await dono.goto('/#materiais');
  await dono.locator('[data-material=dourado]').click();
  await expect(dono.locator('[data-material=dourado]')).toHaveAttribute('aria-checked', 'false');
  await page.locator('#finalizar').click();
  await expect(page.locator('#erro-da-compra')).toContainText('em falta');

  // a página nova já nasce com tudo isso
  await page.goto('/');
  await page.reload();
  await page.locator('#abrir-sacola').click();
  await expect(page.locator('#pagar')).toBeDisabled();
  await page.locator('#itens [data-e="0"]').click();
  await expect(page.locator('[data-acabamento=dourado]')).toBeHidden();
  await expect(page.locator('#preco-par')).toHaveText('R$\u00a049,90');
  await page.locator('#adicionar-ja').click();
  await expect(page.locator('#pagar')).toBeEnabled();

  await dono.locator('[data-material=dourado]').click();
  await expect(dono.locator('[data-material=dourado]')).toHaveAttribute('aria-checked', 'true');
  await dono.goto('/#precos-placa-somos');
  await dono.locator('#volta-ao-padrao').click();
  await expect(dono.locator('#volta-ao-padrao')).toHaveCount(0);
});

test('trocar de Pix para cartão no pedido muda o total antes de pagar', async ({ page, browser }) => {
  const dono = await entra(browser, 'dono');
  const guardaPix = async (valor: string) => {
    await dono.goto('/#precos');
    await dono.locator('[name=pix]').fill(valor);
    await dono.locator('#form-precos .cta').click();
    await expect(dono.locator('#aviso-texto')).toHaveText('Salvo. Já vale na loja');
  };
  await guardaPix('10');
  await compra(page);
  const total = page.locator('#contas-do-pedido .tot');
  await expect(total).toContainText('R$\u00a054');
  await page.locator('[data-pagamento=cartao]').click();
  await expect(total).toContainText('R$\u00a058');
  await page.locator('[data-teste=aprovado]').click();
  await expect(page.locator('[aria-current=step]')).toBeVisible();
  await page.reload();
  await expect(total).toContainText('R$\u00a058');
  await guardaPix('');
});

test('o cupom criado no painel vale na compra, e desligado no meio dela sai da conta', async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  const dono = await entra(browser, 'dono');
  await dono.locator('[data-area=cupons]').click();
  await dono.locator('#novo-cupom').click();
  await dono.locator('[name=codigo]').fill('amigo');
  await dono.locator('[name=tipo]').selectOption('reais');
  await dono.locator('[name=valor]').fill('12,50');
  await dono.locator('#form-cupom .cta').click();
  await expect(dono.locator('[data-cupom=AMIGO]')).toContainText('R$\u00a012,50 de desconto');
  await vaiComprar(page);
  await page.locator('#cupom').fill('amigo');
  await page.locator('#usar-cupom').click();
  await expect(page.locator('#contas .tot')).toContainText('R$\u00a045,50');
  await dono.locator('[data-liga=AMIGO]').click();
  await expect(dono.locator('[data-liga=AMIGO]')).toHaveAttribute('aria-checked', 'false');
  await page.locator('#finalizar').click();
  await expect(page.locator('#erro-da-compra')).toContainText('Tiramos ele da compra');
  await expect(page.locator('#contas .tot')).toContainText('R$\u00a058');
  await dono.locator('[data-liga=AMIGO]').click();
  await expect(dono.locator('[data-liga=AMIGO]')).toHaveAttribute('aria-checked', 'true');
  await page.locator('#cupom').fill('AMIGO');
  await page.locator('#usar-cupom').click();
  await page.locator('#finalizar').click();
  await expect(page.locator('#contas-do-pedido .tot')).toContainText('R$\u00a045,50');
  await dono.reload();
  await expect(dono.locator('[data-cupom=AMIGO]')).toContainText('Usado 1 vez');
});

test('o dono reenvia convite e manda senha nova, e a tela de entrada tem o Esqueci', async ({ browser }) => {
  test.setTimeout(90_000);
  const oficina = await entra(browser, 'oficina');
  const dono = await entra(browser, 'dono');
  await dono.locator('[data-area=equipe]').click();
  await dono.locator('[name=nome]').fill('Lia Exemplo');
  await dono.locator('[name=email]').fill('lia@exemplo.com');
  await dono.locator('#form-equipe .cta').click();
  await expect(dono.locator('#convite-pronto')).toContainText('Convite de Lia Exemplo');
  await dono.locator('[data-reenviar="lia@exemplo.com"]').click();
  await expect(dono.locator('#aviso-texto')).toContainText('Link novo pronto');
  await expect(dono.locator('[data-desconvidar="lia@exemplo.com"]')).toHaveCount(1);
  await dono.locator('[data-senha="oficina@exemplo.com"]').click();
  await expect(dono.locator('#convite-pronto')).toContainText('Link de senha nova de Oficina Exemplo');

  await oficina.locator('[data-sair]').click();
  await oficina.locator('#esqueci').click();
  await expect(oficina.locator('#erro-de-entrar')).toContainText('Escreva o seu e-mail');
  await oficina.locator('#email').fill('oficina@exemplo.com');
  await oficina.locator('#esqueci').click();
  await expect(oficina.locator('#recado-da-senha')).toContainText('ainda não está ligado');
});

test('sem internet, a compra explica e deixa tentar de novo sem fazer dois pedidos', async ({
  page,
  context,
}) => {
  await vaiComprar(page);
  await context.setOffline(true);
  await page.locator('#finalizar').click();
  await expect(page.locator('#erro-da-compra')).toContainText('Sem conexão');
  await context.setOffline(false);
  await page.locator('#finalizar').click();
  await expect(page.locator('.agora')).toHaveText('Falta só o pagamento');
  await page.goto('/#conta');
  await expect(page.locator('[data-ver]')).toHaveCount(1);
  await expect(page.locator('#meus-pedidos')).toContainText('Falta pagar');
});

test('o link da placa abre a placa, e o de um pedido que não existe explica', async ({ page }) => {
  const erros: string[] = [];
  page.on('console', (m) => m.type() == 'error' && erros.push(m.text()));
  await page.goto('/placa/sonho');
  await expect(page.locator('#tela')).toBeVisible();
  await expect(page).toHaveTitle('Eu sonho alto pois a minha fé alcança | Positivarte');
  await expect(page).toHaveURL(/\/#placa-sonho$/);
  expect(erros.filter((e) => /Content Security/.test(e))).toEqual([]);
  await page.goto('/#pedido-' + 'a'.repeat(64));
  await expect(page.locator('#folha')).toContainText('Não achamos esse pedido');
  await page.goto('/#trocas');
  await expect(page.locator('#folha-titulo')).toHaveText('Trocas e devoluções');
});

test('o dono marca outra opção de relevo, e o cliente já pode comprar assim', async ({ page, browser }) => {
  const dono = await entra(browser, 'dono');
  await dono.goto('/#pecas-editar-coragem');
  await dono.locator('#form-relevo input[value=dourado]').check();
  await dono.getByRole('button', { name: 'Salvar o relevo' }).click();
  await expect(dono.locator('#aviso-texto')).toHaveText('Salvo. Já vale na loja');

  await abreLoja(page);
  await page.goto('/#placa-coragem');
  await page.locator('#efeito-3d').click();
  await page.locator('[data-acabamento=dourado]').click();
  await page.locator('#adicionar-ja').click();
  await page.locator('#abrir-sacola').click();
  await page.locator('#pagar').click();
  await page.locator('#preencher').click();
  await page.locator('#finalizar').click();
  await expect(page.locator('#folha-corpo')).toContainText('acrílico espelhado dourado');
  await expect(page).toHaveURL(/#pedido/);

  await dono.locator('#form-relevo input[value=dourado]').uncheck();
  await dono.getByRole('button', { name: 'Salvar o relevo' }).click();
  await page.goto('/#placa-coragem');
  await page.reload();
  await expect(page.locator('#acabamentos')).toBeHidden();
});

test('com as proteções do servidor, o dono escolhe um relevo na arte e vê em 3D', async ({ browser }) => {
  test.setTimeout(90_000);
  const dono = await entra(browser, 'dono');
  const recusas: string[] = [];
  dono.on('console', (m) => m.type() == 'error' && recusas.push(m.text()));
  await dono.goto('/#pecas-editar-alma');
  await dono.locator('#testar-relevo').click();
  await arrastaNaArte(dono, [61, 66], [90, 89]);
  await expect(dono.locator('.fala p')).toContainText('menos de 1 mm', { timeout: 40_000 });
  await dono.getByRole('button', { name: 'Mais borda' }).click();
  await dono.getByRole('button', { name: 'Usar', exact: true }).click();
  await dono.getByRole('button', { name: 'Ver em 3D' }).click();
  await expect(dono.locator('#placa .so-mdf.impresso').first()).toBeVisible();
  expect(recusas).toEqual([]);
});

test('arrastar no quadro muda o pedido no servidor, e o que não pode volta para o lugar', async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  const numero = await compra(page);
  const dono = await entra(browser, 'dono');
  await dono.setViewportSize({ width: 1400, height: 800 });
  const na = (tela: Page, etapa: string) => tela.locator(`[data-coluna=${etapa}] [data-pedido="${numero}"]`);

  // sem pagar, não anda
  await expect(na(dono, 'aguardando')).toHaveCount(1);
  await arrastaPedido(dono, numero, '[data-coluna=producao]');
  await expect(dono.locator('#aviso-texto')).toContainText('quando o pagamento chegar');
  await expect(na(dono, 'aguardando')).toHaveCount(1);
  await page.locator('[data-teste=aprovado]').click();
  await expect(page.locator('[aria-current=step]')).toBeVisible();
  await dono.reload();

  // cancelar devolve dinheiro: não acontece arrastando
  await arrastaPedido(dono, numero, '[data-coluna=cancelado]');
  await expect(dono.locator('#aviso-texto')).toHaveText('Para cancelar, abra o pedido');
  await expect(na(dono, 'novo')).toHaveCount(1);

  // três etapas de uma vez, e o código no caminho
  await arrastaPedido(dono, numero, '[data-coluna=enviado]');
  await dono.locator('.pergunta input').fill('br555');
  await dono.locator('.pergunta .cta').click();
  await expect(dono.locator('#aviso-texto')).toHaveText(`${numero}: enviado`);
  await expect(dono.locator('.indo')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.codigo')).toHaveText('BR555');
  await dono.locator('#aviso-botao').click();
  await expect(na(dono, 'novo')).toHaveCount(1);
  await expect(dono.locator('.indo')).toHaveCount(0);

  // a oficina mexeu antes, e a tela do dono ainda não sabia: vale o que a oficina fez
  const oficina = await entra(browser, 'oficina');
  await oficina.setViewportSize({ width: 1400, height: 800 });
  await dono.route('**/api/painel/pedidos', (rota) => rota.abort());
  await expect(oficina.locator('[data-coluna]')).toHaveCount(6);
  await arrastaPedido(oficina, numero, '[data-coluna=producao]');
  await expect(oficina.locator('#aviso-texto')).toHaveText(`${numero}: em produção`);
  await arrastaPedido(dono, numero, '[data-coluna=embalar]');
  await expect(na(dono, 'producao')).toHaveCount(1);
  await expect(dono.locator('#aviso-texto')).not.toContainText(`${numero}:`);

  // sem internet no meio, o cartão volta
  await dono.route('**/api/painel/**', (rota) => rota.abort());
  await arrastaPedido(dono, numero, '[data-coluna=postar]');
  await expect(na(dono, 'producao')).toHaveCount(1);
  await expect(dono.locator('.indo, .saiu, .no-ar')).toHaveCount(0);
});
