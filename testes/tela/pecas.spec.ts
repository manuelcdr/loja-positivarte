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
  await page.goto('/#pecas');
  const total = await page.locator('[data-situacao="todas"]').innerText();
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
  await page.getByRole('button', { name: 'Salvar a peça' }).click();
  await page.getByRole('button', { name: 'Arquivar' }).click();
  await expect(page.locator('.edicao-acoes')).toContainText('Arquivada');

  const excluir = page.locator('#excluir');
  await excluir.click();
  await expect(excluir).toHaveText('Toque de novo para excluir');
  await excluir.click();
  await expect(page.locator('#folha-titulo')).toHaveText('Peças');
  await expect(page.locator('[data-situacao="todas"]')).toHaveText(total);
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

test('a peça em dois temas e de acetato guarda as duas escolhas', async ({ page }) => {
  await page.goto('/#pecas-nova');
  const { arte, relevo } = await desenhos(page);
  await page.locator('[name="arte"]').setInputFiles(arte);
  await page.locator('[name="frase"]').fill('Dia novo');
  await page.locator('[name="relevo"]').setInputFiles(relevo);
  await page.locator('[name="tambem"][value="fe"]').check();
  await page.getByRole('button', { name: 'Montar prévia' }).click();
  // o corte já vem pronto, e as opções aparecem junto da prévia
  await expect(page.locator('#previa .arquivos-do-relevo')).toContainText('CorteTem');
  await page.locator('#previa [value=acetato]').check();
  await page.locator('#previa input[value=mdf]').uncheck();
  await page.getByRole('button', { name: 'Salvar no ar' }).click();
  await expect(page.locator('.edicao-peca')).toContainText('Calma e Fé');
  await expect(page.locator('[name="tambem"][value="fe"]')).toBeChecked();
  const guardado = await page.evaluate(() => JSON.parse(localStorage.getItem('pos-catalogo')!));
  expect(guardado.pecas[0].relevo.acabamentos).toEqual(['acetato']);
  await page.goto('/');
  for (const tema of ['calma', 'fe', 'amor']) {
    await page.locator(`#sentimentos [data-s="${tema}"]`).click();
    await expect(cartaoDe(page, 'Dia novo')).toHaveCount(tema == 'amor' ? 0 : 1);
  }
});

test('a borboleta aberta vira uma peça dobrada, com as asas levantadas', async ({ page }) => {
  await page.goto('/#pecas-nova');
  const [arte, relevo, aberta] = await page.evaluate(() =>
    ['arte', 'relevo', 'aberta'].map((qual) => {
      const folha = document.createElement('canvas');
      [folha.width, folha.height] = qual == 'aberta' ? [900, 600] : [1280, 1816];
      const p = folha.getContext('2d')!;
      if (qual == 'arte') {
        p.fillStyle = '#dfe9d8';
        p.fillRect(0, 0, 1280, 1816);
      }
      // na arte ela está girada e com as asas mais estreitas, como quem já dobrou
      if (qual == 'aberta') p.translate(450, 300);
      else {
        p.translate(640, 1100);
        p.rotate(-0.3);
        p.scale(0.6, 0.6);
      }
      const estreita = qual == 'aberta' ? 1 : Math.cos(0.6);
      p.fillStyle = '#e07a1f';
      for (const lado of [-1, 1])
        for (const [x, y, raio, alto] of [
          [215, -70, 205, 130],
          [140, 110, 135, 120],
        ]) {
          p.beginPath();
          p.ellipse(lado * x * estreita, y, raio * estreita, alto, 0, 0, 7);
          p.fill();
        }
      p.fillStyle = '#2b1a10';
      p.fillRect(-12, -200, 24, 420);
      return folha.toDataURL('image/png').split(',')[1];
    }),
  );
  const arquivo = (name: string, base64: string) => ({
    name,
    mimeType: 'image/png',
    buffer: Buffer.from(base64, 'base64'),
  });
  await page.locator('[name="arte"]').setInputFiles(arquivo('arte.png', arte));
  await page.locator('[name="frase"]').fill('Voa');
  await page.locator('[name="relevo"]').setInputFiles(arquivo('relevo.png', relevo));
  await expect(page.locator('[name="aberta"]')).toBeHidden();
  await page.getByText('Mais arquivos, se precisar').click();
  await page.locator('[name="aberta"]').setInputFiles(arquivo('aberta.png', aberta));
  await page.getByRole('button', { name: 'Montar prévia' }).click();
  await expect(page.locator('.figuras figure')).toHaveCount(3);
  await expect(page.locator('#previa .padrao')).toContainText('Fora do padrão');
  await expect(page.locator('#previa [name=acabamento]')).toBeDisabled();
  await page.getByRole('button', { name: 'Salvar no ar' }).click();
  await expect(page.locator('#folha-titulo')).toHaveText('Editar peça');
  const guardado = await page.evaluate(() => JSON.parse(localStorage.getItem('pos-catalogo')!));
  const { dobra } = guardado.pecas[0].relevo;
  expect(Math.abs(dobra.giro + 17)).toBeLessThan(3);
  expect(Math.abs(dobra.angulo - 34)).toBeLessThan(6);

  await page.getByRole('button', { name: 'Ver na loja' }).first().click();
  await page.locator('#efeito-3d > i').click();
  await expect(page.locator('#placa .cor-da-asa')).toHaveCount(3);
  await expect(page.locator('#placa .impressa')).toHaveCSS('opacity', '0');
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

test('o relevo ganha outras opções no painel, e a loja passa a oferecer', async ({ page }) => {
  await page.goto('/#pecas-editar-coragem');
  const jeito = (id: string) => page.locator(`#form-relevo input[value=${id}]`);
  const salva = page.getByRole('button', { name: 'Salvar o relevo' });
  await expect(page.locator('.padrao')).toHaveText('Padrão');
  await expect(jeito('mdf')).toBeChecked();
  await expect(jeito('transparente')).toBeDisabled();
  await expect(page.locator('[name=primeiro]')).toBeHidden();
  for (const id of ['acetato', 'adesivado', 'prata', 'dourado']) await jeito(id).check();
  await salva.click();
  await expect(page.locator('#erro-relevo')).toContainText('até 4');
  await jeito('adesivado').uncheck();
  await page.locator('[name=primeiro]').selectOption('dourado');
  await salva.click();
  await expect(page.locator('#aviso-texto')).toContainText('Salvo');

  await page.goto('/#placa-coragem');
  await page.locator('#efeito-3d').click();
  await expect(page.locator('#efeito-3d-nome')).toHaveText('Dourado');
  await expect(page.locator('#placa .espelho')).toBeVisible();
  await page.locator('[data-acabamento=acetato]').click();
  await expect(page.locator('#placa .so-acetato.impresso').first()).toBeVisible();
  await expect(page.locator('#placa .espelho')).toBeHidden();
  await expect(page.locator('#placa .so-mdf').first()).toBeHidden();
  await page.locator('#adicionar-ja').click();
  await page.locator('#abrir-sacola').click();
  await expect(page.locator('#itens')).toContainText('com efeito 3D em acetato');

  // a opção saiu: quem já estava com ela na sacola fica sabendo
  await page.goto('/#pecas-editar-coragem');
  await page.reload();
  for (const id of ['acetato', 'prata', 'dourado']) await jeito(id).uncheck();
  await salva.click();
  await page.goto('/#placa-coragem');
  await expect(page.locator('#acabamentos')).toBeHidden();
  await page.goto('/');
  await page.locator('#abrir-sacola').click();
  await expect(page.locator('#itens')).toContainText('em falta');
});

test('sem aprovação a loja não oferece, e sem o corte não dá para aprovar', async ({ page }) => {
  await page.goto('/#pecas-editar-alma');
  await expect(page.locator('#form-relevo [name=aprovado]')).toBeDisabled();
  await expect(page.locator('.arquivos-do-relevo')).toContainText('CorteFalta');
  await page.goto('/#pecas-editar-sorrir');
  await page.locator('#form-relevo [name=aprovado]').uncheck();
  await page.getByRole('button', { name: 'Salvar o relevo' }).click();
  await expect(page.locator('.edicao-peca')).toContainText('esperando aprovação');
  await page.goto('/#placa-sorrir');
  await expect(page.locator('#placa .frente img')).toBeVisible();
  await expect(page.locator('#efeito-3d')).toBeHidden();
});
