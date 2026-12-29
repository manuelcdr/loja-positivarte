// Junta o servidor num arquivo só, dist-servidor/porta.js. O desenho dos relevos fica de fora: só as telas usam.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';

const semDesenhos = {
  name: 'sem-desenhos',
  setup(montagem) {
    montagem.onLoad({ filter: /relevos\.json$/ }, ({ path }) => {
      const relevos = Object.entries(JSON.parse(readFileSync(path, 'utf8')));
      const so = relevos.map(([id, { material, acabamentos }]) => [id, { material, acabamentos }]);
      return { contents: JSON.stringify(Object.fromEntries(so)), loader: 'json' };
    });
  },
};

await build({
  entryPoints: ['servidor/porta.ts'],
  outfile: 'dist-servidor/porta.js',
  bundle: true,
  minify: true,
  charset: 'utf8',
  format: 'esm',
  target: 'es2022',
  define: { 'import.meta.env': '{}' },
  plugins: [semDesenhos],
  logLevel: 'info',
});
