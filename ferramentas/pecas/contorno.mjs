// Desenha o corte (`contorno`) das peças antigas de MDF, que só tinham o recorte da tela (`-m`).
// node ferramentas/pecas/contorno.mjs <id>[=alisa] ... [--conferir pasta]
// alisa = quanto a borda é alisada, em mm. O comum é 0,15, só o serrilhado da imagem. Recorte tirado de aquarela
// tem ondas que a laser copiaria: 0,8 resolve em forma simples (sol, coração), mas come pontas finas.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { format } from 'prettier';
import { createServer } from 'vite';

const RAIZ = resolve(import.meta.dirname, '../..');
const ARQUIVO = resolve(RAIZ, 'src/dados/relevos.json');
const { values: opcoes, positionals: pedidas } = parseArgs({
  allowPositionals: true,
  options: { conferir: { type: 'string' } },
});
const relevos = JSON.parse(readFileSync(ARQUIVO, 'utf8'));

/** Roda no navegador, com as mesmas contas do cadastro. Devolve o corte e a arte ampliada com ele por cima. */
async function noNavegador({ id, alisa }) {
  const { RELEVOS } = await import('/src/dados/relevos.ts');
  const { arteDe } = await import('/src/dados/artes.ts');
  const { borra, contornoDoRecorte } = await import('/src/regras/recorte.ts');
  const abre = async (folha) => createImageBitmap(await (await fetch(`/artes/${id}${folha}.webp`)).blob());
  const [recorte, arte] = await Promise.all([abre('-m'), abre('')]);
  const { lugar } = RELEVOS[id];
  const larguraMm = (lugar[2] / 100) * (arteDe(id).deitada ? 210 : 148);
  const { width: largura, height: altura } = recorte;
  const folha = new OffscreenCanvas(largura, altura);
  const pincel = folha.getContext('2d');
  pincel.drawImage(recorte, 0, 0);
  const { data } = pincel.getImageData(0, 0, largura, altura);
  const v = new Float32Array(largura * altura);
  for (let p = 0; p < v.length; p++) v[p] = data[p * 4 + 3] / 255;
  const pecas = contornoDoRecorte(borra({ largura, altura, v }, (alisa * largura) / larguraMm));

  const margem = 40;
  const vista = document.createElement('canvas');
  vista.width = largura + 2 * margem;
  vista.height = altura + 2 * margem;
  const p = vista.getContext('2d');
  const inteira = (100 / lugar[2]) * largura;
  const alta = (100 / lugar[3]) * altura;
  p.translate(margem, margem);
  p.drawImage(arte, (-lugar[0] / 100) * inteira, (-lugar[1] / 100) * alta, inteira, alta);
  p.strokeStyle = '#ff00a0';
  p.lineWidth = 2;
  p.stroke(new Path2D(pecas.join('')));
  return {
    contorno: { quadro: `0 0 ${largura} ${altura}`, pecas },
    vista: vista.toDataURL('image/png').split(',')[1],
  };
}

const servidor = await createServer({ root: RAIZ, server: { port: 0 }, logLevel: 'error' });
await servidor.listen();
const navegador = await chromium.launch({ executablePath: process.env.CHROME });
try {
  const pagina = await navegador.newPage();
  await pagina.goto(servidor.resolvedUrls.local[0] + 'manifest.webmanifest').catch(() => {});
  for (const pedida of pedidas) {
    const [id, alisa = '0.15'] = pedida.split('=');
    const relevo = relevos[id];
    // o das outras vem do cadastro, e o da gravada e o da dobrada não são o recorte da tela
    if (!relevo || relevo.material) throw new Error(id + ' não é um relevo só de MDF');
    const { contorno, vista } = await pagina.evaluate(noNavegador, { id, alisa: +alisa });
    relevo.contorno = contorno;
    console.log(id, contorno.pecas.length, 'peça(s),', contorno.pecas.join('').split('L').length, 'pontos');
    if (opcoes.conferir) {
      mkdirSync(opcoes.conferir, { recursive: true });
      writeFileSync(resolve(opcoes.conferir, id + '.png'), Buffer.from(vista, 'base64'));
    }
  }
  if (!opcoes.conferir)
    writeFileSync(ARQUIVO, await format(JSON.stringify(relevos), { parser: 'json', printWidth: 110 }));
} finally {
  await navegador.close();
  await servidor.close();
}
