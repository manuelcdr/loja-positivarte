import { expect, test, type Page } from '@playwright/test';
import { abreLoja, abrePlaca, arrasta, solta, corDoEspelho } from './apoio';

const vista = (page: Page) => page.locator('#palco').getAttribute('data-v');

test('na parede, girar pouco muda o ângulo e volta; puxar até o fim solta a placa e mostra o verso', async ({
  page,
}) => {
  await abreLoja(page);
  await abrePlaca(page, 'el-gotas');
  await page.locator('[data-v="parede"]').click();
  await page.waitForTimeout(1500);
  await arrasta(page, 180, 240);
  await page.waitForTimeout(800);
  await solta(page, 240);
  expect(await vista(page)).toBe('parede');
  await page.waitForTimeout(800);
  await arrasta(page, 100, 260);
  await page.waitForTimeout(1800);
  await arrastaMais(page, 262);
  await page.waitForTimeout(600);
  await solta(page, 262);
  expect(await vista(page)).toBe('verso');
});

const arrastaMais = (page: Page, x: number) =>
  page.evaluate((x) => {
    document
      .getElementById('palco')!
      .dispatchEvent(
        new PointerEvent('pointermove', { clientX: x, clientY: 200, pointerId: 1, bubbles: true }),
      );
  }, x);

test('voltar do celular fecha a peça e continua na galeria', async ({ page }) => {
  await abreLoja(page);
  await abrePlaca(page, 'el-gotas');
  await page.goBack();
  await expect(page.locator('#tela')).toBeHidden();
  await expect(page.locator('#grade li').first()).toBeVisible();
});

test('abrir um kit pelo endereço', async ({ page }) => {
  await page.goto('/#kit-elementos');
  await expect(page.locator('#titulo')).toHaveText('Quatro reinos');
  await expect(page.locator('#placas-juntas .placa')).toHaveCount(4);
});

// Regra contra piscas: nada pode mudar de altura nem ser escrito de novo sem ter mudado
for (const [nome, seletor] of [
  ['placa', '[data-abre="el-gotas"]'],
  ['kit', '[data-kit="elementos"]'],
] as const)
  test(`o menu de etapas não sai do lugar ao trocar de etapa (${nome})`, async ({ page }) => {
    await abreLoja(page);
    await page.locator(`#grade ${seletor}`).click();
    await expect(page.locator('#tela')).not.toHaveClass(/chega|forma/, { timeout: 15_000 });
    const mudancas = await page.evaluate(async () => {
      const menu = document.getElementById('etapas')!;
      const alturas = new Set<number>();
      let ligado = true;
      const olha = () => {
        alturas.add(menu.getBoundingClientRect().top);
        if (ligado) requestAnimationFrame(olha);
      };
      olha();
      let repetidas = 0;
      const espia = new MutationObserver((lista) => {
        for (const m of lista)
          if (m.oldValue === (m.target as Element).getAttribute(m.attributeName!)) repetidas++;
      });
      espia.observe(menu, {
        subtree: true,
        attributes: true,
        attributeOldValue: true,
        attributeFilter: ['aria-selected'],
      });
      for (const etapa of [1, 2, 1, 0, 2, 0]) {
        menu.querySelector<HTMLElement>(`[data-et="${etapa}"]`)!.click();
        await new Promise((r) => setTimeout(r, 900));
      }
      ligado = false;
      return { alturas: alturas.size, repetidas };
    });
    expect(mudancas).toEqual({ alturas: 1, repetidas: 0 });
  });

test('o acrílico gravado troca a impressão pela chapa e volta', async ({ page }) => {
  await page.goto('/#placa-deus');
  const chapa = page.locator('#placa .reflexo');
  await expect(chapa).toBeHidden();
  await page.locator('#efeito-3d').click();
  await expect(chapa).toBeVisible();
  await expect(page.locator('#placa .impressa')).toHaveCSS('opacity', '0');
  // pela chave: com o efeito ligado, o meio do cartão é das amostras de acabamento
  await page.locator('#efeito-3d > i').click();
  await expect(chapa).toBeHidden();
  await expect(page.locator('#placa .impressa')).toHaveCSS('opacity', '1');
});

test('o Luz é de acrílico dourado, sem gravação e sem escolha, e o reflexo muda com o ângulo', async ({
  page,
}) => {
  await page.goto('/#placa-sorrir');
  await page.locator('#efeito-3d').click();
  await expect(page.locator('#placa .espelho')).toBeVisible();
  await expect(page.locator('#placa .gravada')).toHaveCount(0);
  await expect(page.locator('#acabamentos')).toBeHidden();
  await expect(page.locator('#efeito-3d-nome')).toHaveText('Espelhado dourado');
  await page.waitForTimeout(2500); // a viradinha de quando liga
  const antes = await corDoEspelho(page);
  expect(antes[0]).toBeGreaterThan(antes[2] + 40); // dourado: mais vermelho que azul
  await page.locator('#palco').evaluate((palco) => {
    const dedo = (tipo: string, x: number) =>
      palco.dispatchEvent(new PointerEvent(tipo, { clientX: x, clientY: 200, pointerId: 1, bubbles: true }));
    dedo('pointerdown', 200);
    dedo('pointermove', 190);
    dedo('pointermove', 140);
  });
  await expect.poll(async () => (await corDoEspelho(page)).join()).not.toBe(antes.join());
});

test('a placa com relevo no mural abre com o efeito, e o sorteio não muda ao filtrar nem ao voltar', async ({
  page,
}) => {
  await abreLoja(page);
  const ordem = () =>
    page.locator('#grade [data-abre]').evaluateAll((l) => l.map((x) => x.getAttribute('data-abre')));
  const antes = await ordem();
  const cartao = page.locator('#grade [data-abre]:has(.alto)').first();
  await expect(cartao).toBeVisible();
  await expect(cartao).toHaveAttribute('aria-label', /, com efeito 3D$/);
  await cartao.click();
  await expect(page.locator('#efeito-3d')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#total')).toHaveText('R$\u00a065');
  await page.goBack();
  await expect(page.locator('#tela')).toBeHidden();
  await page.locator('[data-s="calma"]').click();
  await page.locator('[data-s="todas"]').click();
  expect(await ordem()).toEqual(antes);
  await expect(page.locator('#grade .alto').first()).toBeVisible();
  // sem relevo no mural, abre sem o efeito
  await page.locator('#grade [data-abre]:not(:has(.alto))').first().click();
  await expect(page.locator('#total')).toHaveText('R$\u00a040');
});

test('na tela larga as placas do kit têm o tamanho das outras do mural; no celular o kit cabe inteiro', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await abreLoja(page);
  const largura = (seletor: string) =>
    page
      .locator(seletor)
      .first()
      .evaluate((x) => (x as HTMLElement).offsetWidth);
  const kit = '#grade [data-kit="elementos"]';
  const placa = '#grade [data-abre]:not(.h)';
  expect(Math.abs((await largura(kit + ' .placa')) - (await largura(placa)))).toBeLessThanOrEqual(1);
  await expect(page.locator(kit)).toHaveText('');
  await expect(page.locator(kit)).toHaveAttribute('aria-label', /^Kit Quatro reinos, com 4 placas/);
  await page.setViewportSize({ width: 360, height: 740 });
  // as duas na mesma volta: logo depois de encolher a tela, o mural ainda está se arrumando
  await expect.poll(async () => (await largura(kit + ' .placa')) - (await largura(placa))).toBeLessThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('de perto a placa ganha pontos, e de longe volta à pintura comum', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const grandes: string[] = [];
  page.on('request', (r) => r.url().includes('-alta') && grandes.push(r.url().split('/').pop()!));
  await abreLoja(page);
  expect(grandes, 'a galeria não baixa a arte grande').toHaveLength(0);
  await abrePlaca(page, 'sentindo-que-encontra');
  // baixa ao abrir, antes de qualquer zoom
  await expect.poll(() => grandes.length).toBeGreaterThan(0);
  await page.locator('#efeito-3d > i').click();
  await expect(page.locator('#efeito-3d')).toHaveAttribute('aria-checked', 'true');
  // dentro da .frente ela perderia os pontos a mais: o navegador desenha a moldura no tamanho sem zoom
  const folha = page.locator('#placa > .nitida');
  await expect(folha).not.toHaveClass(/da-base/);
  const meio = (await page.locator('#palco').boundingBox())!;
  await page.mouse.move(meio.x + meio.width / 2, meio.y + meio.height / 2);
  await page.mouse.wheel(0, -900);
  await expect(folha).toHaveClass(/da-base/);
  await expect(folha).toHaveCSS('opacity', '1');
  expect(await folha.evaluate((f: HTMLCanvasElement) => f.width)).toBeGreaterThan(900);
  // a asa acompanha
  const asa = page.locator('#placa .asa.cor-da-asa').first();
  const dePerto = await asa.evaluate((f: HTMLCanvasElement) => f.width);
  await page.mouse.wheel(0, 900);
  await expect(folha).not.toHaveClass(/da-base/);
  expect(await asa.evaluate((f: HTMLCanvasElement) => f.width)).toBeLessThan(dePerto);
  expect(new Set(grandes).size, 'cada arquivo uma vez só').toBe(grandes.length);
  await page.close();
});
