// A IA que acha o elemento tocado na arte: MobileSAM, no próprio aparelho. Nada da arte sai daqui.
// São 27 MB, em public/ia (veja o LEIA-ME de lá): só baixa quem abre a seleção, e uma vez só.
import { LADO, type FolhaDeTrabalho, type Marca, type Resposta } from '../regras/selecao';

/** O que se usa do ONNX Runtime. Ele vem pronto de public/ia, fora do pacote da loja. */
interface Tensor {
  data: Float32Array;
  dims: readonly number[];
}
interface Sessao {
  run: (entradas: Record<string, Tensor>) => Promise<Record<string, Tensor>>;
}
interface Ort {
  env: { wasm: Record<string, unknown> };
  Tensor: new (tipo: 'float32', dados: Float32Array, forma: number[]) => Tensor;
  InferenceSession: { create: (modelo: Uint8Array) => Promise<Sessao> };
}

/** Trocou um arquivo de public/ia? Aumente: o que está guardado nos aparelhos deixa de valer. */
const VERSAO = 1;
const GAVETA = 'positivarte-ia-' + VERSAO;
const ARQUIVOS = { olho: 'olho.onnx', mao: 'mao.onnx', motor: 'ort.wasm.gz' };
/** Em bytes, para a porcentagem: nem todo servidor diz o tamanho. */
const TOTAL = 26_500_000;
/** A maior medida da imagem que a IA olha. */
const OLHAR = 1024;

const endereco = (nome: string) => new URL(`ia/${nome}?v=${VERSAO}`, document.baseURI).href;

type Andamento = (parte: number) => void;

async function busca(nome: string, chegou: (bytes: number) => void) {
  const url = endereco(nome);
  // aba anônima ou aparelho cheio: sem gaveta, baixa de novo na próxima vez
  const gaveta = await globalThis.caches?.open(GAVETA).catch(() => undefined);
  const guardado = await gaveta?.match(url);
  const resposta = guardado ?? (await fetch(url));
  if (!resposta.ok || !resposta.body) throw new Error('Não deu para baixar ' + nome);
  const partes: Uint8Array<ArrayBuffer>[] = [];
  const leitor = resposta.body.getReader();
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    partes.push(value as Uint8Array<ArrayBuffer>);
    chegou(value.length);
  }
  const inteiro = new Blob(partes);
  if (!guardado) await gaveta?.put(url, new Response(inteiro)).catch(() => {});
  return inteiro;
}

/** Alguns servidores já entregam o .gz aberto. */
async function descomprime(arquivo: Blob) {
  const [a, b] = new Uint8Array(await arquivo.slice(0, 2).arrayBuffer());
  if (a != 0x1f || b != 0x8b) return arquivo.arrayBuffer();
  return new Response(arquivo.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

interface Ia {
  ort: Ort;
  olho: Sessao;
  mao: Sessao;
}
let pronta: Promise<Ia> | undefined;

/** Baixa e abre a IA. A segunda chamada espera a mesma: pode sair e voltar sem começar de novo. */
function abreIa(anda: Andamento) {
  pronta ??= (async () => {
    let bytes = 0;
    const chegou = (n: number) => anda(Math.min(1, (bytes += n) / TOTAL));
    const [olho, mao, motor] = await Promise.all(Object.values(ARQUIVOS).map((nome) => busca(nome, chegou)));
    for (const nome of (await globalThis.caches?.keys().catch(() => [])) ?? [])
      if (nome.startsWith('positivarte-ia-') && nome != GAVETA) void caches.delete(nome);
    const ort = (await import(/* @vite-ignore */ endereco('ort.mjs'))) as Ort;
    Object.assign(ort.env.wasm, {
      wasmBinary: await descomprime(motor),
      wasmPaths: { mjs: endereco('ort-wasm-simd-threaded.mjs') },
      numThreads: 1,
      // as contas levam segundos: fora da tela, para ela não travar
      proxy: true,
    });
    const bytesDe = async (arquivo: Blob) => new Uint8Array(await arquivo.arrayBuffer());
    return {
      ort,
      olho: await ort.InferenceSession.create(await bytesDe(olho)),
      mao: await ort.InferenceSession.create(await bytesDe(mao)),
    };
  })();
  // sem internet na primeira vez: a próxima tentativa começa do zero
  pronta.catch(() => (pronta = undefined));
  return pronta;
}

/** Olha a arte uma vez e devolve quem responde a cada toque. A arte vem do tamanho da folha de trabalho. */
export async function olhaArte(arte: HTMLCanvasElement, folha: FolhaDeTrabalho, anda: Andamento = () => {}) {
  const { ort, olho, mao } = await abreIa(anda);
  const escala = OLHAR / Math.max(arte.width, arte.height);
  const [l, a] = [Math.round(arte.width * escala), Math.round(arte.height * escala)];
  const pequena = document.createElement('canvas');
  pequena.width = l;
  pequena.height = a;
  const pincel = pequena.getContext('2d', { willReadFrequently: true })!;
  pincel.imageSmoothingQuality = 'high';
  pincel.drawImage(arte, 0, 0, l, a);
  const { data } = pincel.getImageData(0, 0, l, a);
  const cores = new Float32Array(l * a * 3);
  for (let p = 0; p < l * a; p++) for (let c = 0; c < 3; c++) cores[p * 3 + c] = data[p * 4 + c];
  const visto = (await olho.run({ input_image: new ort.Tensor('float32', cores, [a, l, 3]) }))
    .image_embeddings;
  const numeros = (lista: number[], forma: number[]) =>
    new ort.Tensor('float32', Float32Array.from(lista), forma);
  const vezes = OLHAR / Math.max(folha.largura, folha.altura);

  return async (marca: Marca): Promise<Resposta> => {
    const pontos = 'ponto' in marca ? [...marca.ponto, 0, 0] : marca.area;
    // 1 = um ponto do elemento, -1 = nada; 2 e 3 = os cantos de uma área
    const tipos = 'ponto' in marca ? [1, -1] : [2, 3];
    const r = await mao.run({
      // uma cópia por pergunta: quem trabalha fora da tela fica com o que recebe
      image_embeddings: new ort.Tensor('float32', visto.data.slice(), [...visto.dims]),
      point_coords: numeros(
        pontos.map((n) => n * vezes),
        [1, 2, 2],
      ),
      point_labels: numeros(tipos, [1, 2]),
      mask_input: new ort.Tensor('float32', new Float32Array(LADO * LADO), [1, 1, LADO, LADO]),
      has_mask_input: numeros([0], [1]),
      // ele também devolve no tamanho pedido; aqui se usa o pequeno, então que gaste pouco
      orig_im_size: numeros([8, 8], [2]),
    });
    return { palpites: r.low_res_masks.data, notas: [...r.iou_predictions.data] };
  };
}
