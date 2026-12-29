import { expect, test, type Page } from '@playwright/test';
import { abreLoja } from './apoio';

async function cria(page: Page, codigo: string, campos: Record<string, string> = {}, marcas: string[] = []) {
  await page.goto('/#cupons');
  await page.locator('#novo-cupom').click();
  await page.locator('[name=codigo]').fill(codigo);
  const { tipo, ...outros } = campos;
  if (tipo) await page.locator('[name=tipo]').selectOption(tipo);
  for (const [nome, valor] of Object.entries(outros)) await page.locator(`[name=${nome}]`).fill(valor);
  for (const nome of marcas) await page.locator(`[name=${nome}]`).click();
  await page.locator('#form-cupom .cta').click();
}

async function vaiComprar(page: Page) {
  await page.goto('/#placa-coragem');
  await page.locator('#adicionar-ja').click();
  await page.goto('/#comprar');
  await page.locator('#preencher').click();
  await expect(page.locator('[name=envio]')).toHaveCount(2);
}

const total = (page: Page) => page.locator('#contas .tot');

test('cria o cupom, usa na compra e ele conta o uso', async ({ page }) => {
  await abreLoja(page);
  await cria(page, 'volta 10', { valor: '' });
  await expect(page.locator('#erro-valor')).toHaveText('Escreva de 1 a 90, sem vírgula');
  await page.locator('[name=valor]').fill('10');
  await page.locator('#form-cupom .cta').click();
  await expect(page.locator('[data-cupom=VOLTA10]')).toContainText('10% de desconto');
  await cria(page, 'VOLTA10', { valor: '5' });
  await expect(page.locator('#erro-codigo')).toHaveText('Já existe um cupom com esse código');

  await vaiComprar(page);
  await expect(total(page)).toContainText('R$\u00a058');
  const topo = () => page.locator('#contas').evaluate((x: HTMLElement) => x.offsetTop);
  const antes = await topo();
  await page.locator('#cupom').fill('nada');
  await page.locator('#usar-cupom').click();
  await expect(page.locator('#recado-do-cupom')).toContainText('Não achamos esse cupom');
  // o Enter usa o cupom, não finaliza a compra
  await page.locator('#cupom').fill('volta10');
  await page.locator('#cupom').press('Enter');
  await expect(page).toHaveURL(/#comprar$/);
  await expect(total(page)).toContainText('R$\u00a054');
  expect(await topo()).toBe(antes);
  await page.locator('#usar-cupom').click();
  await expect(total(page)).toContainText('R$\u00a058');
  // escreveu e esqueceu de usar: a compra avisa em vez de cobrar sem o desconto
  await page.locator('#cupom').fill('volta10');
  await page.locator('#finalizar').click();
  await expect(page.locator('#erro-da-compra')).toContainText('Toque em Usar');
  await page.locator('#usar-cupom').click();
  await page.locator('#finalizar').click();
  await expect(page.locator('#contas-do-pedido')).toContainText('Cupom VOLTA10');
  await expect(page.locator('#contas-do-pedido .tot')).toContainText('R$\u00a054');

  // uma vez por pessoa: na segunda, ele sai da conta e a compra segue sem ele
  await vaiComprar(page);
  await expect(page.locator('#cupom')).toHaveValue('');
  await page.locator('#cupom').fill('VOLTA10');
  await page.locator('#usar-cupom').click();
  await page.locator('#finalizar').click();
  await expect(page.locator('#erro-da-compra')).toContainText('uma vez por pessoa');
  await expect(total(page)).toContainText('R$\u00a058');
  await page.locator('#finalizar').click();
  await expect(page).toHaveURL(/#pedido-/);
  await page.goto('/#cupons');
  await expect(page.locator('[data-cupom=VOLTA10]')).toContainText('Usado 1 vez');
});

test('frete grátis, compra mínima, desligar e apagar', async ({ page }) => {
  await abreLoja(page);
  await cria(page, 'FRETE', { tipo: 'frete' });
  await expect(page.locator('[data-cupom=FRETE]')).toContainText('Frete grátis');
  await cria(page, 'GRANDE', { tipo: 'reais', valor: '20', minimo: '80', limite: '5' });
  await expect(page.locator('[data-cupom=GRANDE]')).toContainText('a partir de R$\u00a080');
  await vaiComprar(page);
  await page.locator('#cupom').fill('frete');
  await page.locator('#usar-cupom').click();
  await expect(total(page)).toContainText('R$\u00a040');
  await page.locator('[name=envio][value=rapido]').check();
  await expect(total(page)).toContainText('R$\u00a054');
  await page.locator('#usar-cupom').click();
  await page.locator('#cupom').fill('grande');
  await page.locator('#usar-cupom').click();
  await expect(page.locator('#recado-do-cupom')).toContainText('R$\u00a080 ou mais em placas');
  await expect(total(page)).toContainText('R$\u00a072');
  // com mais uma placa, o mesmo cupom passa a valer
  await page.goto('/#placa-sorrir');
  await page.locator('#adicionar-ja').click();
  await page.goto('/#comprar');
  await expect(page.locator('#cupom')).toHaveValue('GRANDE');
  await expect(page.locator('#contas')).toContainText('Cupom GRANDE');

  await page.goto('/#cupons');
  await page.locator('[data-liga=GRANDE]').click();
  await expect(page.locator('[data-liga=GRANDE]')).toHaveAttribute('aria-checked', 'false');
  await page.locator('[data-cupom=FRETE]').click();
  await page.locator('#apagar-cupom').click();
  await expect(page.locator('#apagar-cupom')).toHaveText('Toque de novo para confirmar');
  await page.locator('#apagar-cupom').click();
  await expect(page.locator('#lista-cupons li')).toHaveCount(1);
});
