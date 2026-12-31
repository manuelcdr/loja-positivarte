import { devices, expect, test, type Page } from '@playwright/test';
import { arrastaPedido, dedo } from './apoio';

const na = (page: Page, etapa: string) => page.locator(`[data-coluna=${etapa}] .pcard`);
const etapaDo = (page: Page, numero: number) =>
  page.evaluate(
    (n) =>
      JSON.parse(localStorage.getItem('pos-pedidos')!)
        .find((p: { numero: number }) => p.numero == n)
        .historico.map((h: { etapa: string }) => h.etapa)
        .join(' '),
    numero,
  );

/** 1001 enviado, 1002 a postar, 1003 em produção e 1004 novo */
async function comExemplos(page: Page) {
  await page.goto('/#painel');
  await page.locator('#por-exemplos').click();
  await expect(page.locator('.pcolunas .pcard')).toHaveCount(4);
}

test.describe('com o mouse', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('leva o pedido para outra etapa, desfaz, e o toque simples continua abrindo', async ({ page }) => {
    await comExemplos(page);
    await arrastaPedido(page, 1004, '[data-coluna=postar]', false);
    await expect(page.locator('[data-coluna=postar]')).toHaveClass(/alvo/);
    await expect(page.locator('.no-ar')).toHaveCount(1);
    await page.mouse.up();
    await expect(na(page, 'postar')).toHaveCount(2);
    await expect(page.locator('[data-coluna=postar] h2')).toHaveText('A postar 2');
    await expect(page.locator('.no-ar, .saiu, .indo')).toHaveCount(0);
    // soltar não abre o pedido
    await expect(page).toHaveURL(/#painel$/);
    expect(await etapaDo(page, 1004)).toBe('novo producao embalar postar');
    await page.locator('#aviso-botao').click();
    await expect(na(page, 'novo')).toHaveCount(1);
    expect(await etapaDo(page, 1004)).toBe('novo');

    await arrastaPedido(page, 1003, '[data-coluna=novo]');
    await expect(na(page, 'novo')).toHaveCount(2);
    expect(await etapaDo(page, 1003)).toBe('novo');
    await page.reload();
    await expect(na(page, 'novo')).toHaveCount(2);
    await expect(page.locator('.como-arrasta')).toHaveCount(0);
    await page.locator('[data-pedido="1003"]').click();
    await expect(page.locator('#etapa-de-agora')).toHaveText('Novo');
  });

  test('para Enviado pede o código, e desistir devolve o cartão', async ({ page }) => {
    await comExemplos(page);
    await arrastaPedido(page, 1002, '[data-coluna=enviado]');
    const pergunta = page.locator('.pergunta');
    await expect(pergunta).toContainText('Já postou o pedido 1002?');
    await pergunta.locator('input').fill(' ');
    await pergunta.locator('.cta').click();
    await expect(page.locator('#erro-do-codigo')).toContainText('Escreva o código');
    await page.keyboard.press('Escape');
    await expect(pergunta).toHaveCount(0);
    await expect(na(page, 'postar')).toHaveCount(1);
    expect(await etapaDo(page, 1002)).toBe('novo producao embalar postar');

    // direto para Entregue ele também passa pelo correio
    await arrastaPedido(page, 1002, '[data-coluna=entregue]');
    await pergunta.locator('input').fill('br77');
    await pergunta.locator('.cta').click();
    await expect(na(page, 'entregue')).toHaveCount(1);
    await page.goto('/#pedido-1002');
    await expect(page.locator('#folha')).toContainText('BR77');
  });

  test('solto fora, com Esc, ou com o pedido mudando em outra aba, nada se perde', async ({
    page,
    context,
  }) => {
    await comExemplos(page);
    await arrastaPedido(page, 1004, '.pmenu');
    await expect(na(page, 'novo')).toHaveCount(1);
    await arrastaPedido(page, 1004, '[data-coluna=embalar]', false);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(page.locator('.no-ar, .saiu')).toHaveCount(0);
    await expect(na(page, 'embalar')).toHaveCount(0);

    // enquanto o cartão está no ar, outra pessoa anda com outro pedido
    const outra = await context.newPage();
    await outra.goto('/#painel-1003');
    await arrastaPedido(page, 1004, '[data-coluna=embalar]', false);
    await outra.locator('#avancar').click();
    await expect(outra.locator('#etapa-de-agora')).toHaveText('A embalar');
    await expect(page.locator('.no-ar')).toHaveCount(1);
    await page.mouse.up();
    await expect(na(page, 'embalar')).toHaveCount(2);
    await expect(na(page, 'producao')).toHaveCount(0);
  });
});

test.describe('com o dedo', () => {
  const { defaultBrowserType: _, ...celular } = devices['Pixel 7'];
  test.use(celular);

  test('segurando, o cartão vai com o dedo, e as colunas andam sozinhas na beira', async ({ page }) => {
    await comExemplos(page);
    const { width } = page.viewportSize()!;
    const d = await dedo(page);
    await d.encosta('[data-pedido="1004"]');
    await expect(page.locator('.no-ar')).toHaveCount(1);
    await d.vai(width - 6, 420);
    await expect(page.locator('[data-coluna=embalar]')).toHaveClass(/alvo/);
    await d.levanta();
    await expect(na(page, 'embalar')).toHaveCount(1);
    await expect(page.locator('#aviso-texto')).toHaveText('1004: a embalar');
    // a coluna em que ele caiu fica à vista
    await expect(page.locator('[data-coluna=embalar]')).toBeInViewport({ ratio: 0.9 });
    await expect(page.locator('[data-etapa=embalar]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL(/#painel$/);
  });

  test('pego pela ponta, vale onde o cartão está, e não só o dedo', async ({ page }) => {
    await comExemplos(page);
    const cartao = (await page.locator('[data-pedido="1004"]').boundingBox())!;
    const novo = (await page.locator('[data-coluna=novo]').boundingBox())!;
    const d = await dedo(page);
    await d.encosta('[data-pedido="1004"] .fotos');
    await expect(page.locator('.no-ar')).toHaveCount(1);
    // o dedo ainda está em Novo, e o meio do cartão já passou para o lado
    await d.vai(novo.x + novo.width - 8, cartao.y + 90);
    await expect(page.locator('[data-coluna=producao]')).toHaveClass(/alvo/);
    await d.levanta();
    await expect(na(page, 'producao')).toHaveCount(2);
  });

  test('soltar em cima do nome da etapa também vale', async ({ page }) => {
    await comExemplos(page);
    const aba = (await page.locator('[data-etapa=producao]').boundingBox())!;
    const d = await dedo(page);
    await d.encosta('[data-pedido="1004"]');
    await expect(page.locator('.no-ar')).toHaveCount(1);
    await d.vai(aba.x + 40, aba.y + 20);
    await expect(page.locator('[data-etapa=producao]')).toHaveClass(/alvo/);
    await d.levanta();
    await expect(na(page, 'producao')).toHaveCount(2);
  });

  test('passar o dedo rola as colunas sem pegar o cartão', async ({ page }) => {
    await comExemplos(page);
    const d = await dedo(page);
    await d.encosta('[data-pedido="1004"]');
    await d.vai(20, 330, 12);
    await expect(page.locator('.no-ar')).toHaveCount(0);
    expect(await page.locator('.pcolunas').evaluate((q) => q.scrollLeft)).toBeGreaterThan(60);
    await d.levanta();
    await page.locator('[data-etapa=producao]').tap();
    await expect(page.locator('[data-coluna=producao]')).toBeInViewport({ ratio: 0.9 });
    await expect(page.locator('[data-etapa=producao]')).toHaveAttribute('aria-pressed', 'true');
    expect(await etapaDo(page, 1004)).toBe('novo');
    await page.locator('[data-pedido="1003"]').tap();
    await expect(page.locator('#etapa-de-agora')).toHaveText('Em produção');
  });
});
