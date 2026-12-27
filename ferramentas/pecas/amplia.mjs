// Amplia uma arte com IA até o tamanho de impressão. Uso:
//   npm run amplia -- --peca coragem                              uma peça da loja, com o que já temos dela
//   npm run amplia -- --peca coragem --arte a.png --fundo b.png   a mesma peça, a partir dos originais (melhor)
//   npm run amplia -- arte.png fundo.png                          arquivos soltos, antes de cadastrar
// Na primeira vez instala o que falta (precisa de Python 3). Leva uns 5 minutos por imagem.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

const RAIZ = resolve(import.meta.dirname, '../..');
const ARTES = resolve(RAIZ, 'public/artes');
const CATALOGO = resolve(RAIZ, 'src/dados/catalogo.json');
const DO_CODIGO = resolve(RAIZ, 'src/dados/artes.ts');
const ONDE = resolve(tmpdir(), 'positivarte-amplia');
const PYTHON = resolve(ONDE, 've', process.platform == 'win32' ? 'Scripts/python.exe' : 'bin/python');

const { values: opcoes, positionals: soltos } = parseArgs({
  allowPositionals: true,
  options: { peca: { type: 'string' }, arte: { type: 'string' }, fundo: { type: 'string' } },
});

const para = (texto) => {
  console.error(texto);
  process.exit(1);
};

function roda(programa, argumentos) {
  const { status } = spawnSync(programa, argumentos, { stdio: 'inherit' });
  if (status) para('Parou aqui: ' + programa + ' ' + argumentos.join(' '));
}

function instala() {
  if (existsSync(resolve(ONDE, 'instalado'))) return;
  console.log('Instalando o que falta, só na primeira vez...');
  mkdirSync(ONDE, { recursive: true });
  roda(process.platform == 'win32' ? 'python' : 'python3', ['-m', 'venv', resolve(ONDE, 've')]);
  roda(PYTHON, ['-m', 'pip', 'install', '-q', 'numpy', 'opencv-python-headless', 'ncnn']);
  writeFileSync(resolve(ONDE, 'instalado'), '');
}

const amplia = (de, ate) => roda(PYTHON, [resolve(import.meta.dirname, 'amplia.py'), de, ate]);

/** Diz à loja que a peça tem a arte grande. As novas ficam no catálogo; as antigas, no código. */
function marcaAlta(id) {
  const catalogo = JSON.parse(readFileSync(CATALOGO, 'utf8'));
  const peca = catalogo.pecas.find((p) => p.id == id);
  if (peca) {
    peca.alta = true;
    writeFileSync(CATALOGO, JSON.stringify(catalogo, null, 2) + '\n');
  } else {
    const codigo = readFileSync(DO_CODIGO, 'utf8');
    const ficha = new RegExp(`(id: '${id}',[^}]*?deitada: (?:true|false))(?!,\\s*alta)`);
    if (ficha.test(codigo)) writeFileSync(DO_CODIGO, codigo.replace(ficha, '$1, alta: true'));
  }
  roda(process.execPath, [
    resolve(RAIZ, 'node_modules/prettier/bin/prettier.cjs'),
    '--write',
    '--log-level=warn',
    CATALOGO,
    DO_CODIGO,
  ]);
}

function ampliaPeca(id) {
  if (!/^[a-z0-9-]+$/.test(id) || !existsSync(resolve(ARTES, id + '.webp'))) para('Não achei a peça ' + id);
  const daLoja = (folha) => {
    const grande = resolve(ARTES, `${id}-alta${folha}.jpg`);
    return existsSync(grande) ? grande : resolve(ARTES, `${id}${folha}.webp`);
  };
  const comRelevo = existsSync(resolve(ARTES, id + '-b.webp'));
  // só um dos dois seria pior: o relevo ligado e desligado mostraria artes diferentes
  if (comRelevo && !!opcoes.arte != !!opcoes.fundo) para('Essa peça tem relevo: mande --arte e --fundo.');
  amplia(opcoes.arte ?? daLoja(''), resolve(ARTES, id + '-alta.jpg'));
  if (comRelevo) amplia(opcoes.fundo ?? daLoja('-b'), resolve(ARTES, id + '-alta-b.jpg'));
  marcaAlta(id);
}

if (!opcoes.peca && !soltos.length) para('Diga a peça (--peca id) ou os arquivos a ampliar.');
for (const arquivo of [opcoes.arte, opcoes.fundo, ...soltos])
  if (arquivo && !existsSync(arquivo)) para('Não achei ' + arquivo);
instala();
if (opcoes.peca) ampliaPeca(opcoes.peca);
for (const arquivo of soltos) amplia(arquivo, arquivo.replace(/\.\w+$/, '') + '-ampliada.png');
