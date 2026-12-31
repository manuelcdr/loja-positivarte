import { expect, test, type Page } from '@playwright/test';
import { abreLoja, abrePlaca } from './apoio';

async function compraSonho(page: Page) {
  await abreLoja(page);
  await abrePlaca(page, 'sonho');
  await page.locator('#efeito-3d > i').click();
  await page.locator('#continuar').click();
  await page.locator('#ideia').click();
  await page.locator('#adicionar-ja').click();
  await expect(page.locator('#tela')).toBeHidden();
  await page.locator('#abrir-sacola').click();
  await page.locator('#pagar').click();
}

test('da sacola ao pedido entregue, com o cliente acompanhando em outra aba', async ({ page, context }) => {
  await compraSonho(page);
  await expect(page.locator('#folha-titulo')).toHaveText('Finalizar compra');
  await page.locator('#finalizar').click();
  await expect(page.locator('#entrega-nome')).toBeFocused();
  await expect(page.locator('#erro-cep')).toHaveText('Escreva o CEP');
  await page.locator('#preencher').click();
  await expect(page.locator('#erro-cep')).toBeEmpty();
  await expect(page.locator('#contas')).toContainText('R$\u00a098');
  await page.locator('[name=envio][value=rapido]').check();
  await expect(page.locator('#contas')).toContainText('R$\u00a0112');
  await page.locator('#finalizar').click();

  await expect(page).toHaveURL(/#pedido-1001$/);
  await expect(page.locator('[aria-current=step]')).toContainText('Pedido recebido');
  await expect(page.locator('#folha .alto')).toHaveCount(1);
  await expect(page.locator('#total-na-sacola')).toBeHidden();

  const painel = await context.newPage();
  await painel.goto('/#painel');
  await painel.locator('[data-pedido="1001"]').click();
  await expect(painel.locator('.arquivos').first()).toContainText('Espelhado prata, corte e gravação');
  const baixou = painel.waitForEvent('download');
  await painel.locator('[data-baixa=tudo]').click();
  expect((await baixou).suggestedFilename()).toBe('1001-1-sonho-TESTE.zip');
  await painel.locator('[data-arquivo=verso] .ver').click();
  await expect(painel.locator('[data-arquivo=verso] .ver')).toHaveAttribute('aria-expanded', 'true');
  await painel.locator('#avancar').click();
  await expect(painel.locator('#etapa-de-agora')).toHaveText('Em produção');
  await expect(page.locator('[aria-current=step]')).toContainText('Em produção');
  await painel.locator('#avancar').click();
  await expect(painel.locator('#etapa-de-agora')).toHaveText('A embalar');
  await painel.locator('#aviso-botao').click();
  await expect(painel.locator('#etapa-de-agora')).toHaveText('Em produção');
  await painel.locator('#avancar').click();
  await painel.locator('#avancar').click();
  await painel.locator('#codigo').fill('');
  await painel.locator('#avancar').click();
  await expect(painel.locator('#erro-codigo')).toContainText('Escreva o código');
  await painel.locator('#codigo').fill('br123');
  await painel.locator('#avancar').click();
  await expect(page.locator('.codigo')).toHaveText('BR123');
  await painel.locator('#avancar').click();
  await expect(page.locator('[aria-current=step]')).toContainText('Entregue');
  await expect(painel.locator('#avancar')).toHaveCount(0);
});

test('o voltar do celular sai das telas do pedido sem refazer a compra', async ({ page }) => {
  await compraSonho(page);
  await page.locator('#entrega-nome').fill('Ana');
  await page.goBack();
  await expect(page.locator('#folha')).toBeHidden();
  await page.locator('#abrir-sacola').click();
  await page.locator('#pagar').click();
  await expect(page.locator('#entrega-nome')).toHaveValue('Ana');
  await page.locator('#preencher').click();
  await page.locator('#finalizar').click();
  await expect(page.locator('#folha-titulo')).toHaveText('Pedido 1001');
  await page.locator('#ver-no-painel').click();
  await expect(page.locator('#etapa-de-agora')).toHaveText('Novo');
  await page.locator('#folha-voltar').click();
  await expect(page).toHaveURL(/#pedido-1001$/);
  await page.locator('#folha-voltar').click();
  await expect(page.locator('#folha')).toBeHidden();
  await page.locator('#abrir-sacola').click();
  await page.locator('[data-acompanha]').click();
  await expect(page.locator('#folha-titulo')).toHaveText('Pedido 1001');
  await page.locator('#folha-voltar').click();
  await expect(page.locator('#folha')).toBeHidden();
  await abrePlaca(page, 'coragem');
  await page.locator('#voltar').click();
  await expect(page.locator('#tela')).toBeHidden();
});

test('painel vazio, com exemplos, apagar e desfazer; e link de pedido que não existe', async ({ page }) => {
  await page.goto('/#pedido-9999');
  await expect(page.locator('#folha')).toContainText('Não achamos esse pedido');
  await page.goto('/#painel');
  await expect(page.locator('#folha')).toContainText('Nenhum pedido ainda');
  await page.locator('#por-exemplos').click();
  await expect(page.locator('.pcard')).toHaveCount(4);
  await page.locator('[data-etapa=enviado]').click();
  await expect(page.locator('[data-coluna=enviado]')).toBeInViewport({ ratio: 0.9 });
  await expect(page.locator('[data-coluna=enviado] .pcard')).toHaveCount(1);
  await page.locator('#apagar-pedidos').click();
  await expect(page.locator('#folha')).toContainText('Nenhum pedido ainda');
  await page.locator('#aviso-botao').click();
  await expect(page.locator('.pcard')).toHaveCount(4);
  await page.reload();
  await expect(page.locator('.pcard')).toHaveCount(4);
});

test('a conta preenche a compra, mostra só os pedidos da pessoa e deixa comprar de novo', async ({
  page,
}) => {
  await abreLoja(page);
  await page.locator('#abrir-conta').click();
  await expect(page.locator('#meus-pedidos')).toContainText('ela aparece aqui');
  await page.locator('#entrega-cep').fill('123');
  await page.locator('#form-conta .cta').click();
  await expect(page.locator('#erro-cep')).toHaveText('O CEP tem 8 números');
  await expect(page.locator('#erro-rua')).toBeEmpty();
  await page.locator('#preencher').click();
  await page.locator('#entrega-nome').fill('Rita Exemplo');
  await page.locator('#form-conta .cta').click();
  await expect(page.locator('#ola')).toHaveText('Oi, Rita!');
  await page.locator('#folha-voltar').click();

  await compraSonho(page);
  await expect(page.locator('#entrega-nome')).toHaveValue('Rita Exemplo');
  await page.locator('#finalizar').click();
  await expect(page.locator('#folha-titulo')).toHaveText('Pedido 1001');

  await page.goto('/#painel');
  await page.locator('#por-exemplos').click();
  await page.locator('[data-pedido="1001"]').click();
  for (let i = 0; i < 5; i++) await page.locator('#avancar').click();
  await expect(page.locator('#etapa-de-agora')).toHaveText('Entregue');
  await page.goto('/#conta');
  await expect(page.locator('[data-ver]')).toHaveCount(1);
  await expect(page.locator('#meus-pedidos')).toContainText('Entregue');
  await page.locator('[data-de-novo]').click();
  await expect(page.locator('#itens')).toContainText('Eu sonho alto');
  await expect(page.locator('#total-na-sacola')).toHaveText('1');
});

test('apagar os dados da conta e desfazer', async ({ page }) => {
  await page.goto('/#conta');
  await expect(page.locator('#apagar-conta')).toBeHidden();
  await page.locator('#preencher').click();
  await page.locator('#form-conta .cta').click();
  await page.locator('#apagar-conta').click();
  await expect(page.locator('#entrega-nome')).toHaveValue('');
  await page.locator('#aviso-botao').click();
  await page.reload();
  await expect(page.locator('#entrega-nome')).toHaveValue('Ana Exemplo');
});
