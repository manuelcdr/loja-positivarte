import { describe, expect, it } from 'vitest';
import { A4, PLACA } from '../../src/dados/moldes';
import { pontosDoCaminho } from '../../src/producao/tracos';
import { corteDoRelevo, lugarDoRelevo, SOBRA_DO_RELEVO } from '../../src/producao/relevo-mdf';
import { aVenda, idDaFrase, montaCatalogo, mudaAcabamentos, temasDa } from '../../src/regras/catalogo';
import { RELEVOS } from '../../src/dados/relevos';
import { foraDoPadrao, jeitosPossiveis, oQueFalta } from '../../src/regras/relevo';
import { arquivosDoItem } from '../../src/regras/producao';
import {
  calcosDoRecorte,
  contornoDoRecorte,
  fatiasDoRecorte,
  gravacaoPertoDoCorte,
  limpaRecorte,
  luzNoTransparente,
  preencheFundo,
  type Mapa,
} from '../../src/regras/recorte';
import type { Acabamento, Arte, Escolha, Relevo } from '../../src/tipos';

const arte: Arte = { id: 'mar', frase: 'Mar', sentimento: 'calma', real: true, deitada: false };

describe('catálogo com mudanças', () => {
  it('junta as peças novas e aplica as edições por cima, sem mexer na base', () => {
    const base = [arte];
    const novo = { ...arte, id: 'sol', frase: 'Sol' };
    const tudo = montaCatalogo(base, {
      pecas: [novo, { ...arte, frase: 'Repetida' }],
      mudancas: { mar: { situacao: 'pausada', frase: 'Alto mar' }, sol: { real: false } },
    });
    expect(tudo.map((a) => [a.id, a.frase, a.real, aVenda(a)])).toEqual([
      ['mar', 'Alto mar', true, false],
      ['sol', 'Sol', false, true],
    ]);
    expect(base[0].frase).toBe('Mar');
  });
  const contorno = { quadro: '0 0 1 1', pecas: ['M0 0L1 0L1 1Z'] };
  const muda = (relevo: Partial<Relevo>, acabamentos: Acabamento[]) =>
    mudaAcabamentos({ a: relevo as Relevo }, { pecas: [], mudancas: { a: { acabamentos } } }).a;
  it('com o corte, o relevo pode vir em outros materiais; sem ele, só como foi cadastrado', () => {
    expect(muda({ contorno }, ['mdf', 'prata'])).toEqual({ contorno, acabamentos: ['mdf', 'prata'] });
    expect(muda({ contorno }, ['mdf'])).toEqual({ contorno });
    expect(muda({}, ['prata'])).toEqual({});
    expect(jeitosPossiveis({} as Relevo)).toEqual(['mdf']);
    expect(jeitosPossiveis({ contorno } as Relevo)).toEqual([
      'mdf',
      'acetato',
      'adesivado',
      'prata',
      'dourado',
    ]);
    expect(jeitosPossiveis({ contorno, material: 'fina' } as Relevo)).toContain('mdf');
  });
  it('o transparente precisa da gravação e da sombra dele', () => {
    expect(oQueFalta({ contorno } as Relevo, 'transparente')).toBe('gravacao');
    expect(oQueFalta({ contorno, gravado: true } as Relevo, 'transparente')).toBe('luz');
    expect(oQueFalta({ contorno, gravado: true, vidro: true } as Relevo, 'transparente')).toBeUndefined();
    expect(oQueFalta({} as Relevo, 'prata')).toBe('corte');
  });
  it('peça fora do padrão não troca de material', () => {
    const borboleta = RELEVOS['sentindo-que-encontra'];
    expect(foraDoPadrao(borboleta)).toBeTruthy();
    expect(jeitosPossiveis(borboleta)).toEqual(['acetato']);
    expect(foraDoPadrao(RELEVOS.coragem)).toBeFalsy();
  });
  it('o tema principal vem primeiro e não se repete', () => {
    expect(temasDa(arte)).toEqual(['calma']);
    expect(temasDa({ sentimento: 'calma', tambem: ['fe', 'calma'] })).toEqual(['calma', 'fe']);
  });
  it('faz um id curto, sem acento e sem repetir', () => {
    expect(idDaFrase('É tempo de florescer!', [])).toBe('tempo-florescer');
    expect(idDaFrase('Fé', [])).toBe('peca');
    expect(idDaFrase('Coragem', ['coragem', 'coragem-2'])).toBe('coragem-3');
  });
});

/** Um mapa com retângulos cheios: [x, y, largura, altura]. */
function mapa(largura: number, altura: number, ...cheios: number[][]): Mapa {
  const v = new Float32Array(largura * altura);
  for (const [x, y, l, a] of cheios)
    for (let j = y; j < y + a; j++) v.fill(1, j * largura + x, j * largura + x + l);
  return { largura, altura, v };
}

describe('acrílico gravado', () => {
  const chapa = mapa(100, 100, [10, 10, 80, 80]);
  it('a sombra do transparente é da borda e da gravação, com o miolo limpo', () => {
    const { v } = luzNoTransparente(chapa, 4, mapa(100, 100, [40, 40, 20, 4]));
    const em = (x: number, y: number) => v[y * 100 + x];
    expect(em(5, 50)).toBe(0);
    expect(em(11, 50)).toBeGreaterThan(0.2);
    expect(em(50, 42)).toBeGreaterThan(0.45);
    expect(em(50, 70)).toBeLessThan(0.03);
  });
  it('avisa quando a gravação chega perto do corte, ou passa dele', () => {
    const perto = (x: number) => gravacaoPertoDoCorte(chapa, mapa(100, 100, [x, 50, 10, 2]), 8);
    expect([30, 12, 4].map(perto)).toEqual([false, true, true]);
  });
});

describe('recorte', () => {
  it('tira o respingo e fica com o desenho', () => {
    const limpo = limpaRecorte(mapa(100, 100, [10, 10, 40, 40], [90, 90, 3, 3]));
    expect(limpo.v[20 * 100 + 20]).toBe(1);
    expect(limpo.v[91 * 100 + 91]).toBe(0);
  });
  it('contorna a peça junto com o furo dela, e separa as peças soltas', () => {
    const m = mapa(100, 100, [10, 10, 40, 40], [60, 60, 20, 20]);
    for (let y = 20; y < 40; y++) m.v.fill(0, y * 100 + 20, y * 100 + 40);
    const pecas = contornoDoRecorte(m);
    expect(pecas).toHaveLength(2);
    expect(pecas.map((p) => pontosDoCaminho(p).length).sort()).toEqual([1, 2]);
    for (const p of pecas) expect(p).toMatch(/^M.+Z$/);
  });
  it('as fatias cobrem a altura toda e os calços ficam dentro do desenho', () => {
    // 640 x 908 pontos = uma placa em pé, com um quadrado de 200 no meio
    const m = mapa(640, 908, [220, 350, 200, 200]);
    const fatias = fatiasDoRecorte(m, 1, PLACA.largura);
    expect(fatias.length).toBeGreaterThan(5);
    expect(fatias.length).toBeLessThanOrEqual(30);
    for (const [x, topo, alto] of fatias) {
      expect(x).toBeGreaterThanOrEqual(34);
      expect(x).toBeLessThanOrEqual(66);
      expect([topo, alto]).toEqual([38.5, 22]);
    }
    const calcos = calcosDoRecorte(m, 1, PLACA.largura);
    expect(calcos).toHaveLength(1);
    expect(calcos[0][0]).toBeCloseTo(50, -1);
    expect(calcos[0][1]).toBeCloseTo(50, -1);
  });
  it('preenche o buraco com a cor de volta', () => {
    const rgba = new Uint8ClampedArray(16 * 16 * 4);
    const buraco = new Uint8Array(16 * 16);
    for (let p = 0; p < 256; p++) rgba.set([40, 90, 130, 255], p * 4);
    for (let y = 4; y < 12; y++)
      for (let x = 4; x < 12; x++) {
        buraco[y * 16 + x] = 1;
        rgba.set([255, 0, 0, 255], (y * 16 + x) * 4);
      }
    preencheFundo(rgba, buraco, 16, 16);
    expect([...rgba.slice((8 * 16 + 8) * 4, (8 * 16 + 8) * 4 + 3)]).toEqual([40, 90, 130]);
  });
});

describe('relevo em MDF na folha', () => {
  const relevo = (l: number, a: number) =>
    ({
      lugar: [30, 40, l, a],
      contorno: {
        quadro: `0 0 ${l * 148} ${a * 210}`,
        pecas: [`M0 0L${l * 148} 0L${l * 148} ${a * 210}L0 ${a * 210}Z`],
      },
    }) as unknown as Relevo;
  const caixa = (voltas: number[][][]) => {
    const xs = voltas.flat().map((p) => p[0]);
    const ys = voltas.flat().map((p) => p[1]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  };

  it.each([
    ['cabe embaixo da placa', 40, 20, true, false],
    ['cabe girado', 20, 40, true, true],
    ['grande demais vai em outra folha', 60, 50, false, false],
  ])('%s', (_, l, a, junto, girado) => {
    const onde = lugarDoRelevo(relevo(l, a));
    expect([onde.junto, onde.girado]).toEqual([junto, girado]);
    const [x0, y0, x1, y1] = caixa(corteDoRelevo(relevo(l, a), onde));
    const [largura, altura] = [(l / 100) * PLACA.largura, (a / 100) * PLACA.altura];
    expect(x1 - x0).toBeCloseTo(girado ? altura : largura);
    expect(y1 - y0).toBeCloseTo(girado ? largura : altura);
    expect(x0).toBeCloseTo(onde.x);
    expect(y0).toBeCloseTo(onde.y);
    expect(y1 + SOBRA_DO_RELEVO).toBeLessThan(A4.altura);
    // junto, o detalhe não pode encostar na placa, que sobe para o alto da folha
    if (junto) expect(y0 - SOBRA_DO_RELEVO).toBeGreaterThan(19 + PLACA.altura + 3);
  });
  it('no acetato, vai sempre numa folha só dele, mesmo quando caberia', () => {
    const fina = { ...relevo(40, 20), material: 'fina' } as Relevo;
    expect(lugarDoRelevo(fina)).toMatchObject({ junto: false, girado: false });
    const escolha: Escolha = {
      id: 'vida-vem-ondas',
      versao: 'par',
      comFrase: false,
      frase: '',
      letra: 'mao',
      caixa: false,
      efeito3d: true,
    };
    const arquivos = arquivosDoItem(escolha)[0].arquivos;
    const de = (id: string) => arquivos.find((a) => a.id == id)?.detalhe;
    expect(de('relevoImpresso')).toContain('adesivar no acetato');
    expect(de('relevoCorte')).toContain('Acetato');
    expect(de('frente')).not.toContain('relevo');
  });

  it('acrílico adesivado tem folha e corte só dele; os gravados da mesma peça, um arquivo só', () => {
    expect(lugarDoRelevo(relevo(40, 20), 'adesivado').junto).toBe(false);
    const de = (acabamento: Acabamento) =>
      new Map(
        arquivosDoItem({
          id: 'intencao-pura-cura',
          versao: 'par',
          comFrase: false,
          frase: '',
          letra: 'mao',
          caixa: false,
          efeito3d: true,
          acabamento,
        })[0].arquivos.map((a) => [a.id, a.detalhe]),
      );
    const adesivado = de('adesivado');
    expect(adesivado.get('relevoImpresso')).toContain('adesivar no acrílico');
    expect(adesivado.get('relevoCorte')).toContain('Acrílico transparente');
    expect(adesivado.has('relevo')).toBe(false);
    for (const gravado of ['transparente', 'prata', 'dourado'] as const) {
      expect(de(gravado).get('relevo')).toContain('gravação');
      expect(de(gravado).has('relevoImpresso')).toBe(false);
    }
  });
});
