import { expect, test } from '@playwright/test';
import { abreLoja } from './apoio';

test('muda o preço padrão e o desconto, e a loja acompanha', async ({ page }) => {
  await abreLoja(page);
  await expect(page.locator('#contagem small')).toHaveText('3 ou mais: 10% de desconto');
  await page.goto('/#precos');
  await page.locator('[name=par]').fill('45,50');
  await page.locator('[name=placas-0]').fill('2');
  await page.locator('[name=porcento-1]').fill('5');
  await page.locator('#form-precos .cta').click();
  await expect(page.locator('#erro-faixas')).toHaveText(
    'Quem leva mais placas precisa ter um desconto maior',
  );
  await page.locator('[name=porcento-1]').fill('12');
  await page.locator('#form-precos .cta').click();
  await expect(page.locator('#aviso-texto')).toHaveText('Salvo neste aparelho');
  await page.goto('/#placa-coragem');
  await expect(page.locator('#preco-par')).toHaveText('R$\u00a045,50');
  await page.reload();
  await expect(page.locator('#total')).toHaveText('R$\u00a045,50');
  await expect(page.locator('#contagem small')).toHaveText('2 ou mais: 10% de desconto');
  await page.locator('#adicionar-ja').click();
  await page.locator('#abrir-sacola').click();
  await page.locator('[data-m="0"]').click();
  await expect(page.locator('#total-sacola')).toHaveText('R$\u00a081,90');
  await expect(page.locator('#faixas span').first()).toContainText('2 placas');
});

test('sem desconto por quantidade, a sacola não promete nenhum', async ({ page }) => {
  await abreLoja(page);
  await page.goto('/#precos');
  for (const campo of ['placas', 'porcento'])
    for (const i of [0, 1, 2]) await page.fill(`[name=${campo}-${i}]`, '');
  await page.locator('#form-precos .cta').click();
  await expect(page.locator('#aviso')).toBeVisible();
  await page.goto('/#placa-coragem');
  await page.locator('#adicionar-ja').click();
  await page.locator('#abrir-sacola').click();
  await expect(page.locator('#faixas')).toBeHidden();
  await expect(page.locator('#falta-para-desconto')).toHaveText('');
});

test('o desconto do Pix aparece na compra e some no cartão', async ({ page }) => {
  await abreLoja(page);
  await page.goto('/#precos');
  await page.locator('[name=pix]').fill('5');
  await page.locator('#form-precos .cta').click();
  await expect(page.locator('#aviso')).toBeVisible();
  await page.goto('/#placa-coragem');
  await page.locator('#adicionar-ja').click();
  await page.locator('#abrir-sacola').click();
  await expect(page.locator('#nota-pagamento')).toContainText('No Pix tem 5% de desconto');
  await page.locator('#pagar').click();
  await expect(page.locator('#nota-do-pix')).toHaveText('5% de desconto');
  await expect(page.locator('#contas .tot')).toContainText('R$\u00a038');
  await page.locator('[name=pagamento][value=cartao]').check();
  await expect(page.locator('#contas .tot')).toContainText('R$\u00a040');
  await expect(page.locator('#contas')).not.toContainText('Pix');
  await page.locator('[name=pagamento][value=pix]').check();
  await page.locator('#preencher').click();
  await page.locator('#finalizar').click();
  await expect(page.locator('#contas-do-pedido')).toContainText('Desconto no Pix');
});

test('uma peça ganha preço e desconto só dela, e volta ao padrão', async ({ page }) => {
  await abreLoja(page);
  await page.goto('/#pecas-editar-coragem');
  await page.locator('#ver-preco').click();
  await page.locator('[name=cola]').fill('30');
  await page.locator('[name=desconto]').fill('50');
  await expect(page.locator('#previa-do-preco')).toContainText('R$\u00a030 R$\u00a015');
  await page.locator('#form-precos .cta').click();
  await expect(page.locator('#volta-ao-padrao')).toBeVisible();
  await page.goto('/#placa-coragem');
  await expect(page.locator('#total')).toHaveText('R$\u00a020');
  await expect(page.locator('#nota s')).toHaveText('R$\u00a040');
  await page.goto('/#precos');
  await page.locator('[data-proprios="1"]').click();
  await expect(page.locator('#lista-precos li')).toHaveCount(1);
  await page.locator('[data-preco=placa-coragem]').click();
  await page.locator('#volta-ao-padrao').click();
  await expect(page.locator('#volta-ao-padrao')).toHaveCount(0);
  await page.goto('/#placa-coragem');
  await expect(page.locator('#total')).toHaveText('R$\u00a040');
});

test('material em falta desliga o efeito 3D sem mudar a altura do painel', async ({ page }) => {
  await abreLoja(page);
  await page.goto('/#placa-sorrir');
  await expect(page.locator('#efeito-3d')).toBeEnabled();
  const altura = () => page.locator('#paineis').evaluate((x: HTMLElement) => x.offsetHeight);
  // o painel ainda cresce enquanto a placa abre: mede só quando parou
  let antes = 0;
  await expect
    .poll(
      async () => {
        const agora = await altura();
        const parou = agora == antes;
        antes = agora;
        return parou;
      },
      { intervals: [400] },
    )
    .toBe(true);
  await page.goto('/#materiais');
  await page.locator('[data-material=dourado]').click();
  await expect(page.locator('[data-material=dourado]')).toContainText('Não tenho');
  await page.goto('/#placa-sorrir');
  await expect(page.locator('#efeito-3d')).toBeDisabled();
  await expect(page.locator('#efeito-3d-nome')).toHaveText('Em falta por enquanto');
  expect(await altura()).toBe(antes);
  await page.goto('/#placa-somos');
  await page.locator('#efeito-3d').click();
  await expect(page.locator('[data-acabamento=dourado]')).toBeHidden();
  await expect(page.locator('[data-acabamento=prata]')).toBeVisible();
  await page.goto('/#materiais');
  await page.locator('[data-material=dourado]').click();
  await page.goto('/#placa-sorrir');
  await expect(page.locator('#efeito-3d')).toBeEnabled();
});
