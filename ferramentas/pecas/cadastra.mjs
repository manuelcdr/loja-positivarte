// Cadastra peças no catálogo do site, com o mesmo processamento do painel (src/pecas/processa.ts),
// rodando num navegador sem tela. Uso em .claude/skills/cadastrar-peca/SKILL.md
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { inflateRawSync } from 'node:zlib';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const RAIZ = resolve(import.meta.dirname, '../..');
const ARTES = resolve(RAIZ, 'public/artes');
const CATALOGO = resolve(RAIZ, 'src/dados/catalogo.json');
const RELEVOS = resolve(RAIZ, 'src/dados/relevos.json');
const SENTIMENTOS = ['calma', 'fe', 'coragem', 'alegria', 'natureza', 'amor'];
const ORIGINAIS = ['arte', 'relevo', 'fundo', 'gravacao', 'aberta'];
const ID = /^[a-z0-9-]+$/;
const ACABAMENTOS = ['mdf', 'acetato', 'adesivado', 'transparente', 'prata', 'dourado'];
/** Tudo o que é do relevo. A arte, na loja e em alta, não é. */
const FOLHAS_DO_RELEVO = ['-alta-b', '-b', '-m', '-s', '-a', '-e', '-c'];

const { values: opcoes } = parseArgs({
  options: {
    arte: { type: 'string' },
    relevo: { type: 'string' },
    fundo: { type: 'string' },
    gravacao: { type: 'string' },
    aberta: { type: 'string' },
    frase: { type: 'string' },
    sentimento: { type: 'string' },
    detalhe: { type: 'string' },
    jeitos: { type: 'string' },
    esperando: { type: 'boolean' },
    teste: { type: 'boolean' },
    pausada: { type: 'boolean' },
    de: { type: 'string' },
    elemento: { type: 'string' },
    area: { type: 'string' },
    borda: { type: 'string' },
    pacote: { type: 'string' },
    remover: { type: 'string' },
    conferir: { type: 'string' },
  },
});

const para = (texto) => {
  console.error(texto);
  process.exit(1);
};

const leJson = (arquivo) => JSON.parse(readFileSync(arquivo, 'utf8'));
const gravaCatalogo = (catalogo) => writeFileSync(CATALOGO, JSON.stringify(catalogo, null, 2) + '\n');
const tipoDe = (nome) =>
  /\.jpe?g$/i.test(nome) ? 'image/jpeg' : /\.webp$/i.test(nome) ? 'image/webp' : 'image/png';
const nomeDaFolha = (id, folha) => `${id}${folha}.${folha.startsWith('-alta') ? 'jpg' : 'webp'}`;

/** Lê o ZIP que o painel baixa, pelo índice do fim do arquivo. */
function abreZip(bytes) {
  let fim = bytes.length - 22;
  while (fim >= 0 && bytes.readUInt32LE(fim) != 0x06054b50) fim--;
  if (fim < 0) para('Esse arquivo não é um ZIP.');
  const arquivos = new Map();
  let p = bytes.readUInt32LE(fim + 16);
  for (let i = 0; i < bytes.readUInt16LE(fim + 10); i++) {
    const metodo = bytes.readUInt16LE(p + 10);
    const tamanho = bytes.readUInt32LE(p + 20);
    const [nome, extra, comentario] = [28, 30, 32].map((o) => bytes.readUInt16LE(p + o));
    const local = bytes.readUInt32LE(p + 42);
    const comeco = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28);
    const dados = bytes.subarray(comeco, comeco + tamanho);
    arquivos.set(bytes.toString('utf8', p + 46, p + 46 + nome), metodo ? inflateRawSync(dados) : dados);
    p += 46 + nome + extra + comentario;
  }
  return arquivos;
}

/** "47,27;72,10" vira os pontos a tocar; com quatro números, as áreas a marcar. Tudo em % da arte. */
function marcas() {
  const le = (texto, quantos, nome) =>
    (texto?.split(';') ?? []).map((parte) => {
      const numeros = parte.split(',').map(Number);
      if (numeros.length != quantos || numeros.some((n) => !(n >= 0 && n <= 100)))
        para(`--${nome} pede ${quantos} números de 0 a 100, em % da arte: ${parte}`);
      return { [quantos == 2 ? 'ponto' : 'area']: numeros };
    });
  return [...le(opcoes.elemento, 2, 'elemento'), ...le(opcoes.area, 4, 'area')];
}

/**
 * O que foi pedido, sempre no mesmo formato: peças novas com os originais, relevos novos para peças do site e
 * mudanças nas que existem.
 */
function pedido() {
  if (opcoes.pacote) {
    const zip = abreZip(readFileSync(opcoes.pacote));
    const indice = zip.get('catalogo-do-painel.json');
    if (!indice) para('Falta o catalogo-do-painel.json no pacote.');
    const { pecas, mudancas, relevos = [] } = JSON.parse(indice.toString('utf8'));
    const doPacote = (caminho) => ({
      dados: zip.get(caminho) ?? para('Falta no pacote: ' + caminho),
      tipo: tipoDe(caminho),
    });
    return {
      mudancas,
      relevos: relevos.map((r) => ({ ...r, arquivos: { relevo: doPacote(r.original) } })),
      pecas: pecas.map((peca) => ({
        ...peca,
        arquivos: Object.fromEntries(
          Object.entries(peca.originais).map(([nome, caminho]) => [nome, doPacote(caminho)]),
        ),
      })),
    };
  }
  const lidos = (nomes) => {
    const arquivos = {};
    for (const nome of nomes)
      if (opcoes[nome]) {
        if (!existsSync(opcoes[nome])) para('Não achei ' + opcoes[nome]);
        arquivos[nome] = { dados: readFileSync(opcoes[nome]), tipo: tipoDe(opcoes[nome]) };
      }
    return arquivos;
  };
  const escolha = { marcas: marcas(), borda: Number(opcoes.borda ?? 0) };
  const acabamentos = opcoes.jeitos?.split(',').map((a) => a.trim());
  if (opcoes.de) {
    if (!opcoes.relevo && !escolha.marcas.length)
      para('Para o relevo de uma peça do site: --de <id> com --relevo, --elemento ou --area.');
    return {
      pecas: [],
      mudancas: {},
      relevos: [
        {
          id: opcoes.de,
          nomeDoDetalhe: opcoes.detalhe,
          acabamentos,
          emEspera: opcoes.esperando,
          escolha,
          arquivos: lidos(['relevo', 'fundo', 'gravacao']),
        },
      ],
    };
  }
  const [sentimento, ...tambem] = (opcoes.sentimento ?? '').split(',').map((s) => s.trim());
  if (!opcoes.arte || !opcoes.frase || !opcoes.sentimento)
    para('Para uma peça nova: --arte, --frase e --sentimento (' + SENTIMENTOS.join(', ') + ').');
  if (opcoes.jeitos && opcoes.aberta) para('A peça dobrada só sai em acetato: tire --jeitos.');
  return {
    mudancas: {},
    relevos: [],
    pecas: [
      {
        frase: opcoes.frase.trim(),
        sentimento,
        tambem,
        emEspera: opcoes.esperando,
        real: !opcoes.teste,
        situacao: opcoes.pausada ? 'pausada' : undefined,
        nomeDoDetalhe: opcoes.detalhe,
        acabamentos,
        escolha,
        arquivos: lidos(ORIGINAIS),
      },
    ],
  };
}

function remove(id) {
  const catalogo = leJson(CATALOGO);
  if (!catalogo.pecas.some((p) => p.id == id))
    para('Só dá para remover o que está em catalogo.json. As do código se arquivam ou se tiram à mão.');
  catalogo.pecas = catalogo.pecas.filter((p) => p.id != id);
  delete catalogo.mudancas[id];
  gravaCatalogo(catalogo);
  const relevos = leJson(RELEVOS);
  delete relevos[id];
  writeFileSync(RELEVOS, JSON.stringify(relevos) + '\n');
  for (const folha of ['', '-alta', ...FOLHAS_DO_RELEVO])
    rmSync(resolve(ARTES, nomeDaFolha(id, folha)), { force: true });
  rmSync(resolve(RAIZ, `public/cartoes/${id}.jpg`), { force: true });
  console.log('Removida: ' + id);
}

/** Põe o relevo novo no lugar do antigo. A arte da peça não é tocada. */
function trocaRelevo({ id, imagens, relevo }, catalogo) {
  // as folhas que o relevo antigo tinha e o novo não tem ficariam sobrando
  for (const folha of FOLHAS_DO_RELEVO) rmSync(resolve(ARTES, nomeDaFolha(id, folha)), { force: true });
  for (const folha of FOLHAS_DO_RELEVO)
    if (imagens[folha])
      writeFileSync(resolve(ARTES, nomeDaFolha(id, folha)), Buffer.from(imagens[folha], 'base64'));
  writeFileSync(RELEVOS, JSON.stringify({ ...leJson(RELEVOS), [id]: relevo }) + '\n');
  delete catalogo.mudancas[id]?.acabamentos;
  console.log('  relevo trocado. Confira os arquivos da oficina e, se for uma peça antiga, ponha o id em');
  console.log('  PLACAS_COM_ARQUIVOS (src/dados/moldes.ts).');
}

/** Roda dentro do navegador: processa uma peça, ou só o relevo novo dela, e devolve as imagens em base64. */
async function noNavegador({ peca, usados, soRelevo }) {
  const { processaPeca } = await import('/src/pecas/processa.ts');
  const { idDaFrase } = await import('/src/regras/catalogo.ts');
  const { ARTES, arquivoDaArte } = await import('/src/dados/artes.ts');
  const blobs = {};
  for (const [nome, { base64, tipo }] of Object.entries(peca.arquivos))
    blobs[nome] = await (await fetch(`data:${tipo};base64,${base64}`)).blob();
  if (soRelevo) {
    const arte = ARTES.find((a) => a.id == peca.id);
    if (!arte) return { falta: true };
    // a mesma arte de onde o painel recortou
    blobs.arte = await (await fetch('/' + arquivoDaArte(arte.id, arte.alta ? '-alta' : ''))).blob();
    peca.frase = arte.frase;
  }
  if (peca.escolha?.marcas.length) {
    const { escolheNaArte } = await import('/src/pecas/escolhe.ts');
    blobs.relevo = await escolheNaArte(blobs.arte, peca.escolha.marcas, peca.escolha.borda);
  }
  const pronta = await processaPeca({
    ...blobs,
    nomeDoDetalhe: peca.nomeDoDetalhe,
    // pacote de antes das opções por peça: o acetato vinha à parte
    acabamentos: peca.acabamentos ?? (peca.chapaFina && !blobs.aberta ? ['acetato'] : undefined),
  });
  if (peca.emEspera && pronta.relevo) pronta.relevo.emEspera = true;
  const emTexto = (blob) =>
    new Promise((certo) => {
      const leitor = new FileReader();
      leitor.onload = () => certo(leitor.result.split(',')[1]);
      leitor.readAsDataURL(blob);
    });
  const imagens = {};
  for (const [folha, blob] of Object.entries(pronta.imagens)) imagens[folha] = await emTexto(blob);

  // uma folha para conferir: a arte com o corte em rosa e, ao lado, a base sem o detalhe
  const loja = await createImageBitmap(pronta.imagens['']);
  const folha = document.createElement('canvas');
  const dobra = pronta.relevo?.dobra;
  folha.width = loja.width * (dobra ? 3 : pronta.relevo ? 2 : 1) + (dobra ? 48 : pronta.relevo ? 24 : 0);
  folha.height = loja.height;
  const pincel = folha.getContext('2d');
  pincel.fillStyle = '#fff';
  pincel.fillRect(0, 0, folha.width, folha.height);
  pincel.drawImage(loja, 0, 0);
  if (pronta.relevo) {
    const [, , w, h] = pronta.relevo.contorno.quadro.split(' ').map(Number);
    const naArte = pronta.relevo.lugar.map((n, i) => (n / 100) * (i % 2 ? loja.height : loja.width));
    // a peça que se dobra é cortada aberta: vai grande, num terceiro quadro
    const [x, y, l, a] = dobra ? [2 * loja.width + 48, 40, loja.width, (loja.width * h) / w] : naArte;
    if (dobra)
      for (const parte of ['-m', '-c'])
        pincel.drawImage(await createImageBitmap(pronta.imagens[parte]), x, y, l, a);
    pincel.save();
    pincel.translate(x, y);
    pincel.scale(l / w, a / h);
    pincel.strokeStyle = '#e0007a';
    pincel.lineWidth = (2 * w) / l;
    pincel.stroke(new Path2D(pronta.relevo.contorno.pecas.join('')));
    pincel.restore();
    pincel.drawImage(await createImageBitmap(pronta.imagens['-b']), loja.width + 24, 0);
  }
  const jaTem = ARTES.find((a) => a.frase.trim().toLowerCase() == peca.frase.trim().toLowerCase());
  return {
    id: peca.id ?? idDaFrase(peca.frase, [...ARTES.map((a) => a.id), ...usados]),
    repetida: jaTem?.id,
    deitada: pronta.deitada,
    alta: pronta.alta,
    relevo: pronta.relevo,
    avisos: pronta.avisos,
    frase: peca.frase,
    imagens,
    conferencia: folha.toDataURL('image/png').split(',')[1],
  };
}

async function cadastra({ pecas, mudancas, relevos }) {
  for (const peca of pecas) {
    for (const s of [peca.sentimento, ...(peca.tambem ?? [])])
      if (!SENTIMENTOS.includes(s)) para('Sentimento desconhecido: ' + s);
    if (peca.id && !ID.test(peca.id)) para('Id estranho no pacote: ' + peca.id);
    if (!peca.arquivos.arte) para('Falta a arte de “' + peca.frase + '”.');
  }
  for (const { id } of relevos) if (!ID.test(id)) para('Id estranho no pacote: ' + id);
  for (const { acabamentos } of [...pecas, ...relevos])
    for (const a of acabamentos ?? []) if (!ACABAMENTOS.includes(a)) para('Acabamento desconhecido: ' + a);
  const prontas = [];
  if (pecas.length || relevos.length) {
    const servidor = await createServer({ root: RAIZ, logLevel: 'error', server: { port: 0 } });
    await servidor.listen();
    const navegador = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
    try {
      const pagina = await navegador.newPage();
      await pagina.goto(servidor.resolvedUrls.local[0]);
      for (const peca of [...pecas, ...relevos]) {
        const soRelevo = relevos.includes(peca);
        const arquivos = Object.fromEntries(
          Object.entries(peca.arquivos).map(([nome, { dados, tipo }]) => [
            nome,
            { base64: dados.toString('base64'), tipo },
          ]),
        );
        const usados = prontas.map((p) => p.pronta.id);
        const pronta = await pagina.evaluate(noNavegador, { peca: { ...peca, arquivos }, usados, soRelevo });
        if (pronta.falta) para(`Não há peça “${peca.id}” no site.`);
        prontas.push({ peca, pronta, soRelevo });
      }
    } finally {
      await navegador.close();
      await servidor.close();
    }
  }

  const catalogo = leJson(CATALOGO);
  for (const { peca, pronta, soRelevo } of prontas) {
    console.log(
      `\n${pronta.id}: “${pronta.frase}” (${soRelevo ? 'relevo novo' : pronta.deitada ? 'deitada' : 'em pé'})`,
    );
    for (const aviso of pronta.avisos) console.log('  atenção: ' + aviso);
    if (pronta.repetida && !soRelevo)
      console.log('  atenção: já existe essa frase na peça ' + pronta.repetida);
    if (opcoes.conferir) {
      mkdirSync(opcoes.conferir, { recursive: true });
      const onde = resolve(opcoes.conferir, pronta.id + '.png');
      writeFileSync(onde, Buffer.from(pronta.conferencia, 'base64'));
      console.log('  para conferir: ' + onde);
      continue;
    }
    if (soRelevo) {
      trocaRelevo(pronta, catalogo);
      continue;
    }
    if (existsSync(resolve(ARTES, pronta.id + '.webp')))
      para(`Já existe artes/${pronta.id}.webp. Nada foi trocado.`);
    for (const [folha, base64] of Object.entries(pronta.imagens))
      writeFileSync(resolve(ARTES, nomeDaFolha(pronta.id, folha)), Buffer.from(base64, 'base64'));
    if (pronta.relevo) {
      const atual = readFileSync(RELEVOS, 'utf8').trimEnd();
      writeFileSync(
        RELEVOS,
        `${atual.slice(0, -1)},${JSON.stringify(pronta.id)}:${JSON.stringify(pronta.relevo)}}\n`,
      );
    }
    catalogo.pecas.push({
      id: pronta.id,
      frase: peca.frase,
      sentimento: peca.sentimento,
      ...(peca.tambem?.length ? { tambem: peca.tambem } : {}),
      real: !!peca.real,
      deitada: pronta.deitada,
      cadastrada: true,
      ...(pronta.alta ? { alta: true } : {}),
      ...(peca.situacao && peca.situacao != 'no-ar' ? { situacao: peca.situacao } : {}),
    });
  }
  if (opcoes.conferir) {
    if (Object.keys(mudancas).length)
      console.log('\nMudanças no pacote: ' + JSON.stringify(mudancas, null, 2));
    console.log('\nNada foi gravado no site.');
    return;
  }
  for (const [id, mudanca] of Object.entries(mudancas)) {
    if (!ID.test(id)) para('Id estranho no pacote: ' + id);
    catalogo.mudancas[id] = { ...catalogo.mudancas[id], ...mudanca };
    console.log(`mudou ${id}: ${JSON.stringify(mudanca)}`);
  }
  gravaCatalogo(catalogo);
  // a foto do link sai da própria cena, então só dá para tirar com a peça já no catálogo
  if (prontas.length)
    execFileSync(
      process.execPath,
      [resolve(import.meta.dirname, 'cartoes.mjs'), '--so', prontas.map((p) => p.pronta.id).join(',')],
      { stdio: 'inherit' },
    );
  console.log('\nGravado. Agora rode npm test e npm run build.');
}

if (opcoes.remover) remove(opcoes.remover);
else await cadastra(pedido());
