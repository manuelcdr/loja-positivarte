// A loja com servidor, inteira neste computador: o motor da Cloudflare e um banco de mentira na memória.
// Abra http://localhost:4174. Tudo some quando este programa fecha.
import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const BANCO = 4175;
const raiz = resolve(import.meta.dirname, '../..');
const pronto = resolve(raiz, 'testes/banco/.supabase.mjs');
await build({
  entryPoints: [resolve(raiz, 'testes/banco/supabase.ts')],
  outfile: pronto,
  bundle: true,
  packages: 'external',
  format: 'esm',
  platform: 'node',
  logLevel: 'error',
});
const { criaSupabase } = await import(pathToFileURL(pronto).href);
const supabase = await criaSupabase();

createServer(async (pedido, resposta) => {
  const partes = [];
  for await (const parte of pedido) partes.push(parte);
  const { url, method, headers } = pedido;
  // só daqui: um convite novo para os testes de tela
  if (url.startsWith('/convida/')) {
    const [, , papel] = url.split('/');
    return resposta.end(
      await supabase.convida(
        `${papel}@exemplo.com`,
        papel,
        papel == 'dono' ? 'Dona Exemplo' : 'Oficina Exemplo',
      ),
    );
  }
  const r = await supabase.atende(
    new Request('http://banco' + url, {
      method,
      headers,
      body: method == 'POST' ? Buffer.concat(partes) : undefined,
    }),
  );
  resposta.writeHead(r.status, { 'content-type': 'application/json' });
  resposta.end(Buffer.from(await r.arrayBuffer()));
}).listen(BANCO, '127.0.0.1');

const vars = {
  SUPABASE_URL: `http://127.0.0.1:${BANCO}`,
  SUPABASE_CHAVE: 'local',
  SEGREDO_DO_SERVIDOR: 'segredo-de-teste',
};
const loja = spawn(
  process.execPath,
  [
    resolve(raiz, 'node_modules/wrangler/bin/wrangler.js'),
    'dev',
    '--port=4174',
    '--ip=127.0.0.1',
    '--show-interactive-dev-session=false',
    ...Object.entries(vars).flatMap(([nome, valor]) => ['--var', `${nome}:${valor}`]),
  ],
  { cwd: raiz, stdio: 'inherit', env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' } },
);
loja.on('exit', (codigo) => process.exit(codigo ?? 0));
for (const sinal of ['SIGINT', 'SIGTERM']) process.on(sinal, () => loja.kill(sinal));
console.log(
  'Convite de dono: http://localhost:4174/#convite-' +
    (await supabase.convida('dono@exemplo.com', 'dono', 'Dona Exemplo')),
);
