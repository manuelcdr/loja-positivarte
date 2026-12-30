import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { arrastaNaArte, tocaNaArte } from './apoio';

const fala = (page: Page) => page.locator('.fala p');
/** A primeira vez baixa e abre a IA. */
const DEVAGAR = { timeout: 30_000 };

/** Uma arte com um sol e uma lua, em papel liso. */
async function arteDesenhada(page: Page, name = 'arte.png') {
  const base64 = await page.evaluate(() => {
    const folha = document.createElement('canvas');
    folha.width = 1280;
    folha.height = 1816;
    const p = folha.getContext('2d')!;
    p.fillStyle = '#f4ecdc';
    p.fillRect(0, 0, 1280, 1816);
    for (const [x, y, raio, cor] of [
      [640, 1150, 260, '#d9812f'],
      [300, 400, 120, '#3d5a80'],
    ] as const) {
      p.fillStyle = cor;
      p.beginPath();
      p.arc(x, y, raio, 0, 7);
      p.fill();
    }
    return folha.toDataURL('image/png').split(',')[1];
  });
  return { name, mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') };
}

test('na peça nova, um toque escolhe o relevo, e o formulário segue com ele', async ({ page }) => {
  await page.goto('/#pecas-nova');
  const escolher = page.locator('#escolher-na-arte');
  await expect(escolher).toBeDisabled();
  await page.locator('[name=arte]').setInputFiles(await arteDesenhada(page));
  await page.locator('[name=frase]').fill('Dia novo');
  await escolher.click();
  await expect(page.getByRole('button', { name: 'Usar', exact: true })).toBeDisabled();

  await tocaNaArte(page, 50, 63);
  await expect(fala(page)).toContainText('1 pedaço, 60 x 60 mm', DEVAGAR);
  await tocaNaArte(page, 23, 22);
  await expect(fala(page)).toContainText('2 pedaços');
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(fala(page)).toContainText('1 pedaço');
  await page.getByRole('button', { name: 'Mais borda' }).click();
  await expect(page.locator('.a-borda output')).toHaveText('Borda 0,5 mm');

  // o voltar do celular fecha só a seleção, e ela continua de onde estava
  await page.goBack();
  await expect(page.locator('.escolher')).toHaveCount(0);
  await expect(page.locator('[name=frase]')).toHaveValue('Dia novo');
  await escolher.click();
  await expect(page.locator('.a-borda output')).toHaveText('Borda 0,5 mm');
  await page.getByRole('button', { name: 'Usar', exact: true }).click();
  await expect(page.locator('.escolher')).toHaveCount(0);
  await expect(escolher).toHaveText('Mudar o que escolhi');
  await expect(page.locator('#do-relevo')).toBeVisible();

  await page.getByRole('button', { name: 'Montar prévia' }).click();
  await expect(page.locator('.figuras figure')).toHaveCount(2);
  await expect(page.locator('.arquivos-do-relevo')).toContainText('CorteTem');

  // outra arte: o recorte da anterior não serve mais
  await page.locator('[name=arte]').setInputFiles(await arteDesenhada(page, 'outra.png'));
  await expect(escolher).toHaveText('Escolher o relevo na arte');
  await expect(page.locator('#do-relevo')).toBeHidden();
});

test('testa um relevo numa peça do site, compara os materiais e escolhe para a loja', async ({ page }) => {
  test.setTimeout(90_000);
  const erros: string[] = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await page.goto('/#pecas-editar-alma');
  await page.locator('#testar-relevo').click();
  // um raminho: a área pega ele inteiro, e o cabo é fino demais para cortar
  await arrastaNaArte(page, [5, 13], [28, 41]);
  await expect(fala(page)).toContainText('menos de 1 mm', DEVAGAR);
  await page.getByRole('button', { name: 'Engrossar' }).click();
  await expect(fala(page)).toContainText('1 pedaço');
  await page.getByRole('button', { name: 'Usar', exact: true }).click();

  await expect(page.locator('#folha-titulo')).toHaveText('Teste de relevo');
  await expect(page.locator('.figuras figure')).toHaveCount(2);
  // engrossado: o aviso de fino demais não vem junto
  await expect(page.locator('.avisos')).not.toContainText('menos de 1 mm');
  await page.getByRole('button', { name: 'Ver em 3D' }).click();
  await expect(page.locator('#placa .so-mdf.impresso').first()).toBeVisible();
  await expect(page.locator('#continuar')).toBeHidden();
  await expect(page.locator('#favoritar')).toBeHidden();
  await page.getByRole('radio', { name: 'Acrílico espelhado dourado' }).click();
  await expect(page.locator('#placa .espelho')).toBeVisible();
  await page.getByRole('button', { name: 'Voltar ao teste' }).click();
  await expect(page.locator('#folha-titulo')).toHaveText('Teste de relevo');

  await page.locator('#material-do-corte').selectOption('acetato');
  const [corte] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Baixar o corte' }).click(),
  ]);
  const dxf = execFileSync('unzip', ['-p', (await corte.path())!, '*relevo*.dxf'], { encoding: 'latin1' });
  expect(dxf.match(/SEQEND/g)!.length).toBeGreaterThan(1);

  await page.locator('[name=nome]').fill('Ramo');
  await page.locator('#form-teste input[value=acetato]').check();
  await page.locator('#form-teste input[value=mdf]').uncheck();
  await page.getByRole('button', { name: 'Quero este na loja' }).click();
  const [baixado] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Baixar para publicar' }).click(),
  ]);
  const zip = execFileSync('unzip', ['-p', (await baixado.path())!, 'catalogo-do-painel.json'], {
    encoding: 'utf8',
  });
  expect(JSON.parse(zip).relevos).toEqual([
    {
      id: 'alma',
      nomeDoDetalhe: 'Ramo',
      acabamentos: ['acetato'],
      original: 'originais/alma-relevo-novo.png',
    },
  ]);

  // a loja não mudou, e o teste continua aqui depois de recarregar
  await page.goto('/');
  await page.reload();
  await expect(page.locator('#grade [data-abre="alma"]')).toHaveCount(1);
  await expect(page.locator('#grade [data-abre*="teste"]')).toHaveCount(0);
  await page.goto('/#placa-alma');
  await expect(page.locator('#continuar')).toBeVisible();
  await expect(page.locator('#efeito-3d')).toBeHidden();
  await page.goto('/#pecas-editar-alma');
  await page.getByRole('button', { name: /^Ramo/ }).click();
  await page.locator('#excluir-teste').click();
  await page.locator('#excluir-teste').click();
  await expect(page.locator('#folha-titulo')).toHaveText('Editar peça');
  await expect(page.locator('[data-teste]')).toHaveCount(0);
  expect(erros).toEqual([]);
});

test('só quem usa a seleção baixa a IA, e sem internet o pincel resolve', async ({ page }) => {
  let baixadas = 0;
  await page.route('**/ia/**', (rota) => {
    baixadas++;
    return rota.abort();
  });
  await page.goto('/#placa-sonho');
  await expect(page.locator('#continuar')).toBeVisible();
  await page.goto('/#pecas-nova');
  await page.locator('[name=arte]').setInputFiles(await arteDesenhada(page));
  expect(baixadas).toBe(0);
  await page.locator('#escolher-na-arte').click();
  await expect(fala(page)).toContainText('use o pincel');
  expect(baixadas).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Pincel' }).click();
  await arrastaNaArte(page, [30, 50], [70, 50]);
  await expect(fala(page)).toContainText('1 pedaço, 65 x 6 mm');
  await page.getByRole('button', { name: 'Tirar' }).click();
  await arrastaNaArte(page, [50, 45], [50, 55]);
  await expect(fala(page)).toContainText('2 pedaços');
  await page.getByRole('button', { name: 'Limpar' }).click();
  await expect(page.getByRole('button', { name: 'Usar', exact: true })).toBeDisabled();
});
