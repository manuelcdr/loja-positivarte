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
