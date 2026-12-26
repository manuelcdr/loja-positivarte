import { describe, expect, it } from 'vitest';
import { existeArte } from '../../src/dados/artes';
import { PLACA, PLACAS_COM_ARQUIVOS, RASGO } from '../../src/dados/moldes';
import { RELEVOS } from '../../src/dados/relevos';
import { criaDxf } from '../../src/producao/dxf';
import { quebraLinhas } from '../../src/producao/linhas';
import { contornoDaFrente, guiasNaA4, LUGAR_NA_A4, moldeComEncaixes } from '../../src/producao/moldes';
import { criaPdf } from '../../src/producao/pdf';
import { contorna, fechado, pontosDoCaminho, simplifica } from '../../src/producao/tracos';
import { crc32, criaZip } from '../../src/producao/zip';
import { compraDeNovo, itemDaPeca } from '../../src/regras/sacola';
import type { Ponto } from '../../src/tipos';

const medidas = (pontos: Ponto[]) => {
  const xs = pontos.map((p) => p[0]);
  const ys = pontos.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map((n) => +n.toFixed(2));
};
const area = (pontos: Ponto[]) =>
  Math.abs(
    pontos.reduce((soma, [x, y], i) => {
      const [x2, y2] = pontos[(i + 1) % pontos.length];
      return soma + x * y2 - x2 * y;
    }, 0),
  ) / 2;

describe('moldes', () => {
  it('a frente, o miolo e o verso têm o tamanho da placa', () => {
    const tamanho = [0, 0, PLACA.largura, PLACA.altura];
    expect(medidas(contornoDaFrente)).toEqual(tamanho);
    expect(medidas(moldeComEncaixes()[0].pontos)).toEqual(tamanho);
  });

  it('a janela fica dentro da placa e longe do rasgo', () => {
    const [x1, y1, x2, y2] = medidas(moldeComEncaixes()[1].pontos);
    expect(x1).toBeGreaterThan(5);
    expect(y1).toBeGreaterThan(5);
    expect(x2).toBeLessThan(PLACA.largura - 5);
    expect(y2).toBeLessThan(RASGO.topo - 20);
  });

  it('as guias não encostam na placa nem saem da folha', () => {
    for (const { pontos } of guiasNaA4()) {
      const [x1, y1, x2, y2] = medidas(pontos);
      expect(x1).toBeGreaterThan(5);
      expect(y1).toBeGreaterThan(5);
      expect(x2 < LUGAR_NA_A4.x - 3 || x1 > LUGAR_NA_A4.x + PLACA.largura + 3).toBe(true);
      expect(y2).toBeLessThan(292);
    }
  });

  it('toda placa com arquivos existe e, se tem relevo em acrílico, tem o corte dele', () => {
    for (const id of PLACAS_COM_ARQUIVOS) {
      expect(existeArte(id), id).toBe(true);
      if (RELEVOS[id])
        expect(pontosDoCaminho(RELEVOS[id].contorno!.pecas.join('')).length, id).toBeGreaterThan(0);
    }
  });
});

describe('contorno do que está pintado', () => {
  const folha = (w: number, h: number, dentro: (x: number, y: number) => boolean) =>
    Array.from({ length: w * h }, (_, i) => (dentro(i % w, Math.floor(i / w)) ? 255 : 0));

  it('acha a peça e o furo dela', () => {
    const contornos = contorna(
      folha(30, 30, (x, y) => {
        const d = Math.hypot(x - 14.5, y - 14.5);
        return d < 12 && d > 5;
      }),
      30,
      30,
    );
    expect(contornos).toHaveLength(2);
    const areas = contornos.map(area).sort((a, b) => b - a);
    expect(areas[0]).toBeCloseTo(Math.PI * 144, -1.5);
    expect(areas[1]).toBeCloseTo(Math.PI * 25, -1);
  });

  it('fecha o que encosta na borda da folha', () => {
    const [so] = contorna(
      folha(4, 4, () => true),
      4,
      4,
    );
    expect(medidas(so)).toEqual([0, 0, 4, 4]);
  });

  it('simplifica sem mudar a forma', () => {
    const quadrado: Ponto[] = [];
    for (let i = 0; i < 10; i++) quadrado.push([i, 0]);
    for (let i = 0; i < 10; i++) quadrado.push([10, i]);
    for (let i = 10; i > 0; i--) quadrado.push([i, 10]);
    for (let i = 10; i > 0; i--) quadrado.push([0, i]);
    const poucos = simplifica(quadrado, 0.01);
    expect(poucos).toHaveLength(4);
    expect(area(poucos)).toBe(100);
  });
});

describe('arquivos', () => {
  const prancha = {
    largura: 20,
    altura: 10,
    tracos: [
      fechado('corte', [[1, 2], [3, 2], [3, 4]]),
      fechado('gravacao', [[1, 2], [3, 2], [3, 4]]),
      { camada: 'guia' as const, fechado: false, pontos: [[0, 0], [5, 0]] as Ponto[] },
    ],
  }; // prettier-ignore

  it('o DXF corta em preto, grava em vermelho e guia em verde, com a altura para cima', () => {
    const linhas = criaDxf(prancha).split('\r\n');
    const pares = linhas.flatMap((x, i) => (i % 2 ? [] : [`${x} ${linhas[i + 1]}`]));
    const cores = pares.flatMap((x, i) =>
      x == '0 POLYLINE' ? [pares[i + 1].slice(2) + pares[i + 2].slice(2) + ' ' + pares[i + 7].slice(3)] : [],
    );
    expect(cores).toEqual(['CORTE 7 1', 'GRAVACAO 1 1', 'GUIA 3 0']);
    const primeiro = pares.indexOf('0 VERTEX');
    expect(pares.slice(primeiro + 2, primeiro + 4)).toEqual(['10 1.0000', '20 8.0000']);
    expect(pares.at(-2)).toBe('0 EOF');
  });

  it('a tabela do PDF aponta para cada objeto, e a página tem o tamanho real', () => {
    const pdf = criaPdf({ ...prancha, textos: [{ x: 1, y: 1, tamanho: 3, texto: '“São” 1' }] });
    const texto = new TextDecoder('latin1').decode(pdf);
    const inicio = Number(texto.match(/startxref\n(\d+)/)![1]);
    expect(texto.slice(inicio, inicio + 4)).toBe('xref');
    [...texto.slice(inicio).matchAll(/^(\d{10}) 00000 n/gm)].forEach(([, onde], i) =>
      expect(texto.slice(Number(onde))).toMatch(new RegExp(`^${i + 1} 0 obj`)),
    );
    expect(texto).toContain('MediaBox[0 0 56.693 28.346]');
    expect(texto).toContain('<9353e36f942031>');
  });

  it('o zip traz a soma certa de cada arquivo', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    const zip = criaZip([{ nome: 'a/é.txt', dados: 'oi' }]);
    const v = new DataView(zip.buffer);
    expect(v.getUint32(0, true)).toBe(0x04034b50);
    const fim = zip.length - 22;
    expect(v.getUint32(fim, true)).toBe(0x06054b50);
    expect(v.getUint32(v.getUint32(fim + 16, true), true)).toBe(0x02014b50);
  });
});

it('a frase quebra nas palavras, e no meio só se a palavra não couber', () => {
  const mede = (t: string) => t.length;
  expect(quebraLinhas('nunca pare de sonhar', 10, mede)).toEqual(['nunca pare', 'de sonhar']);
  expect(quebraLinhas('um\nabcdefghijkl', 5, mede)).toEqual(['um', 'abcde', 'fghij', 'kl']);
});

it('comprar de novo soma ao que já está na sacola', () => {
  const escolha = {
    id: 'sonho',
    versao: 'par',
    comFrase: false,
    frase: '',
    letra: 'mao',
    caixa: false,
    efeito3d: true,
  };
  const item = { ...itemDaPeca(escolha as Parameters<typeof itemDaPeca>[0]), quantidade: 2 };
  expect(compraDeNovo([], [item])).toEqual([item]);
  expect(compraDeNovo([item], [item, { ...item, caixa: true }]).map((x) => [x.caixa, x.quantidade])).toEqual([
    [true, 2],
    [false, 4],
  ]);
});
