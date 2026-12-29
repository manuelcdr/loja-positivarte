import { expect, type Page } from '@playwright/test';

/** Abre a loja e falha se a página der qualquer erro ou pedir um arquivo que não existe. */
export async function abreLoja(page: Page) {
  page.on('pageerror', (erro) => expect(erro, 'erro na página').toBeUndefined());
  page.on('response', (r) => {
    if (r.url().includes('127.0.0.1')) expect(r.status(), r.url()).toBeLessThan(400);
  });
  await page.goto('/');
  await expect(page.locator('#grade li').first()).toBeVisible();
}

export async function abrePlaca(page: Page, id: string) {
  await page.locator(`#grade [data-abre="${id}"]`).click();
  await expect(page.locator('#tela')).not.toHaveClass(/chega|forma/, { timeout: 15_000 });
  // o mural sorteia quem aparece em 3D, e quem aparece assim abre com o efeito: aqui a placa começa sempre sem ele
  if ((await page.locator('#efeito-3d').getAttribute('aria-checked')) == 'true')
    await page.locator('#efeito-3d > i').click();
}

/** Arrasta o dedo na cena, sem soltar. */
export const arrasta = (page: Page, de: number, ate: number) =>
  page.evaluate(
    ([de, ate]) => {
      const palco = document.getElementById('palco')!;
      const manda = (tipo: string, x: number) =>
        palco.dispatchEvent(
          new PointerEvent(tipo, { clientX: x, clientY: 200, pointerId: 1, bubbles: true }),
        );
      manda('pointerdown', de);
      manda('pointermove', de + Math.sign(ate - de) * 10);
      manda('pointermove', ate);
    },
    [de, ate],
  );

export const solta = (page: Page, x: number) =>
  page.evaluate((x) => {
    document
      .getElementById('palco')!
      .dispatchEvent(
        new PointerEvent('pointerup', { clientX: x, clientY: 200, pointerId: 1, bubbles: true }),
      );
  }, x);

/** Cor média do que o acrílico espelhado reflete agora. */
export const corDoEspelho = (page: Page) =>
  page.locator('#placa .espelho').evaluate((folha: HTMLCanvasElement) => {
    const { data } = folha.getContext('2d')!.getImageData(0, 0, folha.width, folha.height);
    const soma = [0, 0, 0, 0];
    for (let i = 0; i < data.length; i += 64)
      if (data[i + 3] > 250) ([0, 1, 2].forEach((k) => (soma[k] += data[i + k])), soma[3]++);
    return soma.slice(0, 3).map((x) => Math.round(x / (soma[3] || 1)));
  });

/** O painel ainda cresce enquanto a placa abre: espera parar antes de devolver a medida. */
export async function quandoParar(medida: () => Promise<number>) {
  let antes = NaN;
  await expect
    .poll(
      async () => {
        const agora = await medida();
        const parou = agora == antes;
        antes = agora;
        return parou;
      },
      { intervals: [400] },
    )
    .toBe(true);
  return antes;
}
