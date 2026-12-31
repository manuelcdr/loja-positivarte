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

/** Um ponto da tela de seleção, em % da arte. */
async function lugarNaArte(page: Page, x: number, y: number) {
  const arte = (await page.locator('.arte-na-mesa').boundingBox())!;
  return [arte.x + (arte.width * x) / 100, arte.y + (arte.height * y) / 100] as const;
}

export async function tocaNaArte(page: Page, x: number, y: number) {
  await page.mouse.click(...(await lugarNaArte(page, x, y)));
}

export async function arrastaNaArte(page: Page, de: [number, number], ate: [number, number]) {
  await page.mouse.move(...(await lugarNaArte(page, ...de)));
  await page.mouse.down();
  await page.mouse.move(...(await lugarNaArte(page, (de[0] + ate[0]) / 2, (de[1] + ate[1]) / 2)));
  await page.mouse.move(...(await lugarNaArte(page, ...ate)));
  await page.mouse.up();
}

const meio = async (page: Page, seletor: string) => {
  const r = (await page.locator(seletor).boundingBox())!;
  return [r.x + r.width / 2, r.y + Math.min(60, r.height / 2)] as const;
};

/** Leva o cartão de um pedido até outro lugar, com o mouse. */
export async function arrastaPedido(page: Page, numero: number | string, ate: string, solta = true) {
  const cartao = `.pcolunas [data-pedido="${numero}"]`;
  await page.locator(cartao).scrollIntoViewIfNeeded();
  await page.mouse.move(...(await meio(page, cartao)));
  await page.mouse.down();
  await page.mouse.move(...(await meio(page, ate)), { steps: 6 });
  if (solta) await page.mouse.up();
}

/** Um dedo de verdade: o mouse de mentira do navegador não rola a tela nem precisa segurar. */
export async function dedo(page: Page) {
  const sessao = await page.context().newCDPSession(page);
  let [x, y] = [0, 0];
  const manda = (type: 'touchStart' | 'touchMove' | 'touchEnd') =>
    sessao.send('Input.dispatchTouchEvent', { type, touchPoints: type == 'touchEnd' ? [] : [{ x, y }] });
  return {
    async encosta(seletor: string) {
      [x, y] = await meio(page, seletor);
      await manda('touchStart');
    },
    async vai(ax: number, ay: number, passos = 8) {
      const [dx, dy] = [(ax - x) / passos, (ay - y) / passos];
      for (let i = 0; i < passos; i++) {
        [x, y] = [x + dx, y + dy];
        await manda('touchMove');
        await page.waitForTimeout(16);
      }
    },
    levanta: () => manda('touchEnd'),
  };
}
