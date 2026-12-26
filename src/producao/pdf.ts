import type { Camada, Prancha } from './tracos';

const CORES: Record<Camada, string> = { corte: '0 0 0', gravacao: '1 0 0', guia: '0 0.6 0.2' };
const PONTOS_POR_MM = 72 / 25.4;

/** As letras do português cabem na tabela do Windows; as aspas curvas ficam em outro lugar dela. */
const paraWinAnsi = (texto: string) =>
  [...texto].map((c) => {
    const especial = { '“': 0x93, '”': 0x94, '’': 0x92, '…': 0x85 }[c];
    const codigo = especial ?? c.codePointAt(0)!;
    return codigo > 255 ? 63 : codigo;
  });

const emHexa = (texto: string) =>
  '<' +
  paraWinAnsi(texto)
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('') +
  '>';

/** Um PDF de uma página no tamanho real. Imprima em 100%, sem "ajustar à página". */
export function criaPdf({ largura, altura, tracos, imagens = [], textos = [] }: Prancha) {
  const partes: Uint8Array[] = [];
  const posicoes: number[] = [];
  let tamanho = 0;
  const poe = (parte: string | Uint8Array) => {
    const bytes = typeof parte == 'string' ? new TextEncoder().encode(parte) : parte;
    partes.push(bytes);
    tamanho += bytes.length;
  };
  const objeto = (cabeca: string, dados?: Uint8Array) => {
    posicoes.push(tamanho);
    poe(`${posicoes.length} 0 obj\n`);
    if (dados) {
      poe(`<<${cabeca}/Length ${dados.length}>>\nstream\n`);
      poe(dados);
      poe('\nendstream');
    } else poe(`<<${cabeca}>>`);
    poe('\nendobj\n');
  };
  const n = (x: number) => (x * PONTOS_POR_MM).toFixed(3);
  // no PDF a altura cresce para cima
  const y = (valor: number) => n(altura - valor);

  const desenho = [
    ...imagens.map(
      ({ lugar: [ix, iy, il, ia] }, i) => `q ${n(il)} 0 0 ${n(ia)} ${n(ix)} ${y(iy + ia)} cm /I${i} Do Q`,
    ),
    '0.3 w 1 j',
    ...tracos.map(
      ({ camada, pontos, fechado }) =>
        `${CORES[camada]} RG ` +
        pontos.map((p, i) => `${n(p[0])} ${y(p[1])} ${i ? 'l' : 'm'}`).join(' ') +
        (fechado ? ' s' : ' S'),
    ),
    ...textos.map(
      (t) =>
        `BT /${t.forte ? 'F2' : 'F1'} ${n(t.tamanho)} Tf ${n(t.x)} ${y(t.y)} Td ${emHexa(t.texto)} Tj ET`,
    ),
  ].join('\n');

  poe('%PDF-1.4\n');
  poe(new Uint8Array([37, 226, 227, 207, 211, 10]));
  const fonte = (nome: string) => `<</Type/Font/Subtype/Type1/BaseFont/${nome}/Encoding/WinAnsiEncoding>>`;
  objeto('/Type/Catalog/Pages 2 0 R');
  objeto('/Type/Pages/Kids[3 0 R]/Count 1');
  objeto(
    `/Type/Page/Parent 2 0 R/MediaBox[0 0 ${n(largura)} ${n(altura)}]/Contents 4 0 R/Resources<<` +
      `/Font<</F1 ${fonte('Helvetica')}/F2 ${fonte('Helvetica-Bold')}>>` +
      `/XObject<<${imagens.map((_, i) => `/I${i} ${5 + i} 0 R`).join('')}>>>>`,
  );
  objeto('', new TextEncoder().encode(desenho));
  for (const { jpeg, pixels } of imagens)
    objeto(
      `/Type/XObject/Subtype/Image/Width ${pixels[0]}/Height ${pixels[1]}` +
        '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode',
      jpeg,
    );
  const inicioDaTabela = tamanho;
  poe(`xref\n0 ${posicoes.length + 1}\n0000000000 65535 f \n`);
  for (const posicao of posicoes) poe(String(posicao).padStart(10, '0') + ' 00000 n \n');
  poe(`trailer\n<</Size ${posicoes.length + 1}/Root 1 0 R>>\nstartxref\n${inicioDaTabela}\n%%EOF\n`);
  return junta(partes);
}

export function junta(partes: Uint8Array[]) {
  const tudo = new Uint8Array(partes.reduce((soma, p) => soma + p.length, 0));
  let onde = 0;
  for (const parte of partes) {
    tudo.set(parte, onde);
    onde += parte.length;
  }
  return tudo;
}
