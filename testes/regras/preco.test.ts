import { describe, expect, it } from 'vitest';
import { FAIXAS, PRECO } from '../../src/dados/precos';
import {
  avisoDeDesconto,
  descontoPor,
  precoCheio,
  precoComDesconto,
  quantasFrases,
  quantasPlacas,
  reais,
  resumoDaSacola,
} from '../../src/regras/preco';
import type { Escolha, ItemDaSacola } from '../../src/tipos';

const placa = (mudancas: Partial<Escolha> = {}): Escolha => ({
  id: 'coragem',
  versao: 'par',
  comFrase: true,
  frase: '',
  letra: 'mao',
  caixa: false,
  efeito3d: false,
  ...mudancas,
});
const naSacola = (quantidade: number, mudancas: Partial<Escolha> = {}): ItemDaSacola => ({
  ...placa(mudancas),
  quantidade,
});

describe('preço de uma placa', () => {
  it('segue a tabela: 20 só colar, 40 com suportes, 55 com frase, 80 com caixa', () => {
    expect(precoCheio(placa({ versao: 'cola' }))).toBe(20);
    expect(precoCheio(placa())).toBe(40);
    expect(precoCheio(placa({ frase: 'Com amor' }))).toBe(55);
    expect(precoCheio(placa({ frase: 'Com amor', caixa: true }))).toBe(80);
  });
  it('soma o efeito 3D', () => {
    expect(precoCheio(placa({ efeito3d: true }))).toBe(40 + PRECO.efeito3d);
  });
  it('não cobra frase vazia, nem frase na versão só colar', () => {
    expect(quantasFrases(placa({ frase: '   ' }))).toBe(0);
    expect(quantasFrases(placa({ frase: 'Oi', versao: 'cola' }))).toBe(0);
  });
});

describe('preço do kit', () => {
  const kit = placa({ id: 'el-sol', kit: 'elementos', frases: { 'el-sol': 'Oi', 'el-folha': ' ' } });
  it('cobra por placa e por frase escrita', () => {
    expect(quantasPlacas(kit)).toBe(4);
    expect(quantasFrases(kit)).toBe(1);
    expect(precoCheio(kit)).toBe(4 * 40 + 15);
  });
  it('já entra com o desconto da quantidade, que não vale sobre a caixa', () => {
    expect(precoComDesconto({ ...kit, frases: {} })).toBe(144);
    expect(precoComDesconto({ ...kit, frases: {}, caixa: true })).toBe(144 + PRECO.caixa);
  });
});

describe('desconto por quantidade', () => {
  it('muda exatamente em cada faixa', () => {
    for (const [placas, porcento] of FAIXAS) {
      expect(descontoPor(placas)).toBe(porcento);
      expect(descontoPor(placas - 1)).toBeLessThan(porcento);
    }
  });
  it('conta placas, não itens: um kit de 4 já ganha a primeira faixa', () => {
    const resumo = resumoDaSacola([naSacola(1, { kit: 'elementos', id: 'el-sol', frases: {} })]);
    expect(resumo).toMatchObject({ placas: 4, desconto: 10, valor: 16, total: 144 });
  });
  it('avisa quanto falta para a próxima faixa', () => {
    expect(avisoDeDesconto(resumoDaSacola([naSacola(2)]))).toBe('Mais 1 placa e o desconto é de 10%');
    expect(avisoDeDesconto(resumoDaSacola([naSacola(3)]))).toBe('Mais 3 placas e o desconto sobe para 15%');
    expect(avisoDeDesconto(resumoDaSacola([naSacola(12)]))).toBe('Você chegou no maior desconto');
  });
});

it('escreve o valor em reais, com centavos só quando há', () => {
  expect(reais(40)).toBe('R$\u00a040');
  expect(reais(49.5)).toBe('R$\u00a049,50');
});
