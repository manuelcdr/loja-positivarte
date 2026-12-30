import { expect, test } from '@playwright/test';
import { abreLoja, abrePlaca, corDoEspelho, quandoParar } from './apoio';

test('compra uma placa com frase e caixa, passando pelas três etapas', async ({ page }) => {
  await abreLoja(page);
  await abrePlaca(page, 'coragem');
  await expect(page.locator('#total')).toHaveText('R$\u00a040');
  await page.locator('#continuar').click();
  await page.locator('#ideia').click();
  await expect(page.locator('#total')).toHaveText('R$\u00a055');
  await page.locator('#continuar').click();
  await page.locator('#com-caixa').click();
  await expect(page.locator('#total')).toHaveText('R$\u00a080');
  await expect(page.locator('#continuar')).toHaveText('Adicionar');
  await page.locator('#continuar').click();
  await expect(page.locator('#tela')).toBeHidden();
  await expect(page.locator('#total-na-sacola')).toHaveText('1');
  await page.locator('#abrir-sacola').click();
  await expect(page.locator('#itens li')).toHaveCount(1);
  await expect(page.locator('#total-sacola')).toHaveText('R$\u00a080');
});

test('aumentar, tirar e desfazer na sacola', async ({ page }) => {
  await abreLoja(page);
  await abrePlaca(page, 'coragem');
  await page.locator('#adicionar-ja').click();
  await expect(page.locator('#tela')).toBeHidden();
  await page.locator('#abrir-sacola').click();
  await page.locator('[data-m="0"]').click();
  await page.locator('[data-m="0"]').click();
  await expect(page.locator('#nome-desconto')).toHaveText('Desconto de 10% por 3 placas');
  await expect(page.locator('#total-sacola')).toHaveText('R$\u00a0108');
  await page.locator('[data-r="0"]').click();
  await expect(page.locator('#itens')).toContainText('Sua sacola está vazia');
  await expect(page.locator('#total-na-sacola')).toBeHidden();
  await page.locator('#aviso-botao').click();
  await expect(page.locator('#itens li')).toHaveCount(1);
  await expect(page.locator('#total-na-sacola')).toHaveText('3');
});

test('a sacola continua lá ao recarregar', async ({ page }) => {
  await abreLoja(page);
  await abrePlaca(page, 'coragem');
  await page.locator('#adicionar-ja').click();
  await expect(page.locator('#total-na-sacola')).toHaveText('1');
  await page.reload();
  await expect(page.locator('#total-na-sacola')).toHaveText('1');
});

test('uma sacola guardada pela versão antiga da loja é aproveitada', async ({ page }) => {
  await page.addInitScript(() => {
    const antigo = { id: 'el-gotas', ver: 'par', on: true, msg: 'Oi', let: 'del', cx: true, d3: true, n: 2 };
    localStorage.setItem('pos-sac', JSON.stringify([antigo]));
  });
  await abreLoja(page);
  await expect(page.locator('#total-na-sacola')).toHaveText('2');
  await page.locator('#abrir-sacola').click();
  await expect(page.locator('#itens')).toContainText(
    'Mesa e parede, com efeito 3D em MDF, com caixa de presente',
  );
  await expect(page.locator('#itens')).toContainText('No verso: “Oi”');
  await expect(page.locator('#total-sacola')).toHaveText('R$\u00a0210');
});

test('o kit abre com o mesmo preço que aparece dentro da placa dele', async ({ page }) => {
  await page.goto('/#placa-el-gotas');
  const cartao = page.locator('#kit-da-placa [data-kit="elementos"]');
  const preco = await cartao.locator('.kitl > span:last-child').innerText();
  await cartao.click();
  await expect(page.locator('#titulo')).toHaveText('Quatro reinos');
  expect(preco.split('\n').at(-1)).toBe(await page.locator('#total').innerText());
});

const dourada = ([vermelho, , azul]: number[]) => vermelho > azul + 40;

test('o acabamento do acrílico vai para a sacola e volta ao editar', async ({ page }) => {
  await page.goto('/#placa-deus');
  const dourado = page.locator('[data-acabamento="dourado"]');
  await expect(dourado).toBeHidden();
  const altura = await quandoParar(() => page.locator('#paineis').evaluate((x) => x.scrollHeight));
  await page.locator('#efeito-3d').click();
  await dourado.click();
  await expect(page.locator('#efeito-3d-nome')).toHaveText('Espelhado dourado');
  await expect.poll(async () => dourada(await corDoEspelho(page))).toBe(true);
  await page.locator('[data-acabamento="prata"]').click();
  await expect.poll(async () => dourada(await corDoEspelho(page))).toBe(false);
  await dourado.click();
  expect(await page.locator('#paineis').evaluate((x) => x.scrollHeight)).toBe(altura);
  await expect(page.locator('#total')).toHaveText('R$\u00a065');
  await page.locator('#adicionar-ja').click();
  await expect(page.locator('#tela')).toBeHidden();
  await page.locator('#abrir-sacola').click();
  await expect(page.locator('#itens')).toContainText('com efeito 3D em acrílico espelhado dourado');
  await page.locator('[data-e="0"]').click();
  await expect(dourado).toHaveAttribute('aria-checked', 'true');
});

test('o infinito troca de MDF para espelhado', async ({ page }) => {
  await page.goto('/#placa-somos');
  await page.locator('#efeito-3d').click();
  await expect(page.locator('#efeito-3d-nome')).toHaveText('Relevo em MDF');
  await expect(page.locator('#acabamentos button:visible')).toHaveCount(3);
  await expect(page.locator('#placa .fo').first()).toBeVisible();
  await expect(page.locator('#placa .espelho')).toBeHidden();
  await page.locator('[data-acabamento="dourado"]').click();
  await expect(page.locator('#placa .espelho')).toBeVisible();
  await expect(page.locator('#placa .fo').first()).toBeHidden();
  await expect.poll(async () => dourada(await corDoEspelho(page))).toBe(true);
  await expect(page.locator('#total')).toHaveText('R$\u00a065');
  await page.locator('#adicionar-ja').click();
  await page.locator('#abrir-sacola').click();
  await expect(page.locator('#itens')).toContainText('com efeito 3D em acrílico espelhado dourado');
});

test('a lua amarela só vem espelhada dourada, e a do sonho só prata gravada', async ({ page }) => {
  for (const [id, nome, gravadas] of [
    ['amo', 'Espelhado dourado', 0],
    ['sonho', 'Espelhado prata', 1],
  ] as const) {
    await page.goto('about:blank');
    await page.goto('/#placa-' + id);
    await expect(page.locator('#efeito-3d-nome')).toHaveText(nome);
    await page.locator('#efeito-3d').click();
    await expect(page.locator('#placa .espelho')).toBeVisible();
    await expect(page.locator('#acabamentos')).toBeHidden();
    await expect(page.locator('#placa .gravada')).toHaveCount(gravadas);
    await expect.poll(async () => dourada(await corDoEspelho(page))).toBe(id == 'amo');
  }
});

test('um diferencial do mural abre uma placa e leva até a explicação', async ({ page }) => {
  await abreLoja(page);
  await page.locator('[data-ir="camadas"]').click();
  const explica = page.locator('#feita-para-durar');
  await expect(explica).toBeInViewport({ ratio: 1, timeout: 8000 });
  await expect(explica).toContainText('três chapas de MDF');
  // trocar de versão muda o texto, nunca a altura
  const altura = (await explica.boundingBox())!.height;
  await page.locator('#versao-cola').click();
  await expect(explica).toContainText('Uma chapa só');
  expect((await explica.boundingBox())!.height).toBe(altura);
});

test('a busca fica junto dos temas, e as favoritas só aparecem para quem tem alguma', async ({ page }) => {
  await abreLoja(page);
  await expect(page.locator('.sent #ver-favoritas')).toBeHidden();
  const lupa = (await page.locator('.sent #abrir-busca').boundingBox())!;
  await page.locator('.sent #abrir-busca').click();
  // o campo nasce onde a pessoa tocou, não no topo da loja
  const campo = (await page.locator('.busca label').boundingBox())!;
  expect(Math.abs(campo.y + campo.height / 2 - (lupa.y + lupa.height / 2))).toBeLessThan(2);
  expect(Math.abs(campo.x - lupa.x)).toBeLessThan(2);
  await page.locator('#busca').fill('sonho');
  await expect(page.locator('#grade [data-abre="sonho"]')).toBeVisible();
  await expect(page.locator('#busca')).toBeInViewport();
  await page.locator('#fechar-busca').click();
  await abrePlaca(page, 'coragem');
  await page.locator('#favoritar').click();
  await page.locator('#voltar').click();
  await expect(page.locator('#tela')).toBeHidden();
  await page.locator('#ver-favoritas').click();
  await expect(page.locator('#grade [data-abre]')).toHaveCount(1);
  // tirou a última: o botão espera a pessoa sair da lista
  await page.locator('#grade [data-abre="coragem"]').click();
  await page.locator('#favoritar').click();
  await page.locator('#voltar').click();
  await expect(page.locator('#tela')).toBeHidden();
  await expect(page.locator('#total-favoritas')).toBeHidden();
  await page.locator('#ver-favoritas').click();
  await expect(page.locator('#ver-favoritas')).toBeHidden();
  expect(await page.locator('#grade [data-abre]').count()).toBeGreaterThan(20);
});

test('os temas usam a largura toda do celular', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await abreLoja(page);
  const fila = (await page.locator('#temas .sent').boundingBox())!;
  expect(fila.x + fila.width).toBeGreaterThanOrEqual(374);
});

test('de frente, o espelhado reflete a janela e não fica apagado', async ({ page }) => {
  /** De 0 a 255: a média do que o espelho mostra. */
  const claridade = () =>
    page.locator('#placa .espelho').evaluate((folha: HTMLCanvasElement) => {
      const { data } = folha.getContext('2d')!.getImageData(0, 0, folha.width, folha.height);
      let soma = 0;
      let pontos = 0;
      for (let i = 0; i < data.length; i += 4)
        if (data[i + 3] > 200) {
          soma += (data[i] + data[i + 1] + data[i + 2]) / 3;
          pontos++;
        }
      return pontos ? soma / pontos : 0;
    });
  for (const id of ['sonho', 'deus']) {
    await page.goto('about:blank');
    await page.goto('/#placa-' + id);
    await page.locator('#efeito-3d').click();
    if (id == 'deus') await page.locator('[data-acabamento="prata"]').click();
    await page.locator('button[data-v="parede"]').click();
    await expect.poll(claridade, { message: id }).toBeGreaterThan(185);
  }
});

test('a borda do acrílico tem meio milímetro em qualquer peça e acabamento', async ({ page }) => {
  for (const [id, acabamentos] of [
    ['deus', ['transparente', 'prata', 'dourado']],
    ['intencao-pura-cura', ['adesivado', 'transparente', 'prata', 'dourado']],
  ] as const) {
    await page.goto('about:blank');
    await page.goto('/#placa-' + id);
    await page.locator('#efeito-3d').click();
    for (const acabamento of acabamentos) {
      await page.locator(`[data-acabamento="${acabamento}"]`).click();
      const bordas = await page.locator('#placa .borda').evaluateAll((folhas) =>
        folhas.map((x) => {
          const estilo = getComputedStyle(x);
          const mm = parseFloat(estilo.strokeWidth.replace('calc(', '')) / +estilo.getPropertyValue('--u');
          return estilo.visibility == 'visible' ? +mm.toFixed(2) : 0;
        }),
      );
      expect(bordas, `${id} ${acabamento}`).toEqual(Array(9).fill(0.5));
    }
  }
});
