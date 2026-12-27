import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

/** Uma arte e um recorte desenhados na hora: um sol redondo num fundo liso. */
async function desenhos(page: Page) {
  const [arte, relevo] = await page.evaluate(() =>
    [true, false].map((comFundo) => {
      const folha = document.createElement('canvas');
      folha.width = 1280;
      folha.height = 1816;
      const p = folha.getContext('2d')!;
      if (comFundo) {
        p.fillStyle = '#3d6b7d';
        p.fillRect(0, 0, 1280, 1816);
        p.fillStyle = '#fff';
        p.font = '150px serif';
        p.textAlign = 'center';
        p.fillText('Dia novo', 640, 500);
      }
      p.fillStyle = '#f2b632';
      p.beginPath();
      p.arc(640, 1150, 260, 0, 7);
      p.fill();
      return folha.toDataURL('image/png').split(',')[1];
    }),
  );
  const arquivo = (name: string, base64: string) => ({
    name,
    mimeType: 'image/png',
    buffer: Buffer.from(base64, 'base64'),
  });
  return { arte: arquivo('arte.png', arte), relevo: arquivo('relevo.png', relevo) };
}

async function cadastra(page: Page, frase: string) {
  await page.goto('/#pecas-nova');
  const { arte, relevo } = await desenhos(page);
  await page.locator('[name="arte"]').setInputFiles(arte);
  await page.locator('[name="frase"]').fill(frase);
  await page.locator('[name="relevo"]').setInputFiles(relevo);
  await page.locator('[name="nomeDoDetalhe"]').fill('Sol');
  await page.getByRole('button', { name: 'Montar prévia' }).click();
  await expect(page.locator('.figuras figure')).toHaveCount(2);
  await page.getByRole('button', { name: 'Salvar no ar' }).click();
  await expect(page.locator('#folha-titulo')).toHaveText('Editar peça');
}

const cartaoDe = (page: Page, frase: string) => page.locator(`#grade [aria-label^="${frase}"]`);

test('cadastra uma peça com relevo, vê na loja, pausa, arquiva e exclui', async ({ page }) => {
  const erros: string[] = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await cadastra(page, 'Dia novo');

  await page.getByRole('button', { name: 'Ver na loja' }).first().click();
  await expect(page.locator('#efeito-3d')).toBeVisible();
  await expect(page.locator('#placa .frente img')).toHaveAttribute('src', /^blob:/);

  // continua lá depois de recarregar
  await page.goto('/');
  await expect(cartaoDe(page, 'Dia novo')).toHaveCount(1);

  await page.goto('/#pecas');
  await page.getByRole('button', { name: 'Pausar: Dia novo' }).click();
  await expect(page.getByRole('button', { name: /^Pausadas 1/ })).toBeVisible();
  await page.goto('/#placa-dia-novo');
  await expect(page.locator('#tela')).toBeHidden();
  await expect(cartaoDe(page, 'Dia novo')).toHaveCount(0);

  await page.goto('/#pecas-editar-dia-novo');
  await page.locator('[name="frase"]').fill('Dia novo, de novo');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await page.getByRole('button', { name: 'Arquivar' }).click();
  await expect(page.locator('.edicao-acoes')).toContainText('Arquivada');

  const excluir = page.locator('#excluir');
  await excluir.click();
  await expect(excluir).toHaveText('Toque de novo para excluir');
  await excluir.click();
  await expect(page.locator('#folha-titulo')).toHaveText('Peças');
  await expect(page.locator('[data-situacao="todas"]')).toHaveText('Todas 63');
  await page.goto('/');
  await expect(cartaoDe(page, 'Dia novo')).toHaveCount(0);
  expect(erros).toEqual([]);
});

test('uma peça do site pode ser pausada, mas não excluída, e a sacola solta o que saiu', async ({ page }) => {
  await page.goto('/#placa-coragem');
  await page.locator('#continuar').click();
  await page.evaluate(() =>
    localStorage.setItem(
      'pos-sacola',
      JSON.stringify([{ id: 'coragem', versao: 'par', quantidade: 1, frase: '', comFrase: false }]),
    ),
  );
  await page.goto('/#pecas-editar-coragem');
  await page.reload();
  await expect(page.locator('#excluir')).toHaveCount(0);
  await page.getByRole('button', { name: 'Pausar' }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('pos-sacola'))).toBe('[]');
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.locator('.edicao-acoes')).toContainText('No ar');
});

test('da conta se chega à área de peças, sem precisar de pedido', async ({ page }) => {
  await page.goto('/');
  await page.locator('#abrir-conta').click();
  await page.getByRole('button', { name: 'Abrir o painel' }).click();
  await page.getByRole('button', { name: 'Peças', exact: true }).click();
  await expect(page.locator('#folha-titulo')).toHaveText('Peças');
  await page.locator('#folha-voltar').click();
  await expect(page.locator('#folha-titulo')).toHaveText('Minha conta');
});

test('a peça em dois temas e de chapa fina guarda as duas escolhas', async ({ page }) => {
  await page.goto('/#pecas-nova');
  const { arte, relevo } = await desenhos(page);
  await page.locator('[name="arte"]').setInputFiles(arte);
  await page.locator('[name="frase"]').fill('Dia novo');
  await page.locator('[name="relevo"]').setInputFiles(relevo);
  await page.getByText('Chapa fina').click();
  await page.locator('[name="tambem"][value="fe"]').check();
  await page.getByRole('button', { name: 'Montar prévia' }).click();
  await page.getByRole('button', { name: 'Salvar no ar' }).click();
  await expect(page.locator('.edicao-peca')).toContainText('Calma e Fé');
  await expect(page.locator('[name="tambem"][value="fe"]')).toBeChecked();
  const guardado = await page.evaluate(() => JSON.parse(localStorage.getItem('pos-catalogo')!));
  expect(guardado.pecas[0].relevo.material).toBe('fina');
  await page.goto('/');
  for (const tema of ['calma', 'fe', 'amor']) {
    await page.locator(`#sentimentos [data-s="${tema}"]`).click();
    await expect(cartaoDe(page, 'Dia novo')).toHaveCount(tema == 'amor' ? 0 : 1);
  }
});

test('o pacote para publicar leva os originais', async ({ page }) => {
  await cadastra(page, 'Dia novo');
  await page.goto('/#pecas');
  const [baixado] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Baixar para publicar' }).click(),
  ]);
  const zip = readFileSync((await baixado.path())!).toString('latin1');
  for (const nome of [
    'catalogo-do-painel.json',
    'originais/dia-novo-arte.png',
    'originais/dia-novo-relevo.png',
  ])
    expect(zip).toContain(nome);
});
