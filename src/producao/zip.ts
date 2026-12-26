import { junta } from './pdf';

const TABELA = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});

export const crc32 = (bytes: Uint8Array) => {
  let c = 0xffffffff;
  for (const b of bytes) c = TABELA[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

/** Cada campo é [valor, quantos bytes], do menor para o maior. */
const campos = (...lista: [number, number][]) =>
  new Uint8Array(
    lista.flatMap(([valor, n]) => Array.from({ length: n }, (_, i) => (valor >>> (8 * i)) & 255)),
  );

/** Junta os arquivos sem comprimir: são pequenos, e assim não é preciso trazer uma biblioteca. */
export function criaZip(arquivos: { nome: string; dados: Uint8Array | string }[], quando = new Date()) {
  const hora = (quando.getHours() << 11) | (quando.getMinutes() << 5) | (quando.getSeconds() >> 1);
  const dia = ((quando.getFullYear() - 1980) << 9) | ((quando.getMonth() + 1) << 5) | quando.getDate();
  const corpo: Uint8Array[] = [];
  const indice: Uint8Array[] = [];
  let posicao = 0;
  for (const arquivo of arquivos) {
    const nome = new TextEncoder().encode(arquivo.nome);
    const dados = typeof arquivo.dados == 'string' ? new TextEncoder().encode(arquivo.dados) : arquivo.dados;
    const comum: [number, number][] = [
      [20, 2],
      [0x800, 2], // nomes em UTF-8
      [0, 2],
      [hora, 2],
      [dia, 2],
      [crc32(dados), 4],
      [dados.length, 4],
      [dados.length, 4],
      [nome.length, 2],
      [0, 2],
    ];
    const cabeca = campos([0x04034b50, 4], ...comum);
    corpo.push(cabeca, nome, dados);
    indice.push(
      campos([0x02014b50, 4], [20, 2], ...comum, [0, 2], [0, 2], [0, 2], [0, 4], [posicao, 4]),
      nome,
    );
    posicao += cabeca.length + nome.length + dados.length;
  }
  const tamanhoDoIndice = indice.reduce((soma, p) => soma + p.length, 0);
  const fim = campos(
    [0x06054b50, 4],
    [0, 2],
    [0, 2],
    [arquivos.length, 2],
    [arquivos.length, 2],
    [tamanhoDoIndice, 4],
    [posicao, 4],
    [0, 2],
  );
  return junta([...corpo, ...indice, fim]);
}
