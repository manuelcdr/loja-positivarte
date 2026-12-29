// A foto que aparece quando alguém manda o link de uma placa (public/cartoes/<id>.jpg, 1200 x 630).
// É a própria cena da loja, com a placa na mesa. Uso: npm run cartoes, ou npm run cartoes -- --so sonho,elementos
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const RAIZ = resolve(import.meta.dirname, '../..');
const PASTA = resolve(RAIZ, 'public/cartoes');
const { values } = parseArgs({ options: { so: { type: 'string' } } });

const SO_A_CENA = `
  .palco > :is(.ic, .tit, .vistas), .lado, .aviso, #zoom + .ic { display: none !important }
  .corpo { display: block !important; max-width: none !important; margin: 0 !important; padding: 0 !important }
  .palco { width: 100vw !important; height: 100vh !important; border-radius: 0 !important; margin: 0 !important }
  .tela { padding: 0 !important; background: none !important }
  #marca { position: fixed; z-index: 99; left: 44px; top: 36px; width: 210px; height: 43px; fill: #281b59 }
`;

/** Abre a peça na cena, com o relevo ligado se ela tiver, e espera tudo pintar. */
async function fotografa(pagina, endereco, arquivo) {
  await pagina.goto(`${endereco}/#${arquivo.tela}`);
  await pagina.reload();
  await pagina.addStyleTag({ content: SO_A_CENA });
  await pagina.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<svg id="marca" viewBox="0 0 240 48.5"><use href="#logotipo"/></svg>');
    const relevo = document.getElementById('efeito-3d');
    if (relevo.offsetParent === null && !relevo.hidden) relevo.click();
    dispatchEvent(new Event('resize'));
  });
  await pagina.waitForTimeout(2600);
  const foto = await pagina.screenshot({ type: 'jpeg', quality: 82 });
  writeFileSync(resolve(PASTA, arquivo.id + '.jpg'), foto);
}

const vite = await createServer({ root: RAIZ, server: { port: 0, hmr: false }, logLevel: 'error' });
await vite.listen();
const endereco = `http://localhost:${vite.httpServer.address().port}`;
const navegador = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  mkdirSync(PASTA, { recursive: true });
  const primeira = await navegador.newPage();
  await primeira.goto(endereco);
  const todas = await primeira.evaluate(async () => {
    const { ARTES } = await import('/src/dados/artes.ts');
    const { KITS } = await import('/src/dados/kits.ts');
    return [
      ...KITS.map((k) => ({ id: k.id, tela: 'kit-' + k.id })),
      ...ARTES.map((a) => ({ id: a.id, tela: 'placa-' + a.id })),
      { id: 'loja', tela: 'placa-sonho' },
    ];
  });
  await primeira.close();
  const so = values.so?.split(',');
  const fila = todas.filter((x) => !so || so.includes(x.id));
  const quantas = fila.length;
  // três de cada vez: mais que isso, a cena demora a pintar e a foto sai pela metade
  await Promise.all(
    [1, 2, 3].map(async () => {
      const pagina = await navegador.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
      for (let x; (x = fila.shift()); ) await fotografa(pagina, endereco, x);
    }),
  );
  console.log(`${quantas} fotos em public/cartoes`);
} finally {
  await navegador.close();
  await vite.close();
}
