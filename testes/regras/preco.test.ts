import { describe, expect, it } from 'vitest';
import { PRECOS_DE_FABRICA } from '../../src/dados/precos';
import {
  avisoDeDesconto,
  descontoPor,
  precoCheio,
  precoComDesconto,
  quantasFrases,
  quantasPlacas,
  reais,
  nomeDoDesconto,
  chamadaDoDesconto,
  resumoDaSacola,
} from '../../src/regras/preco';
import type { Escolha, ItemDaSacola, PrecoProprio, TabelaDePrecos } from '../../src/tipos';

const FABRICA = PRECOS_DE_FABRICA;
const { padrao: PRECO, faixas: FAIXAS } = FABRICA;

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
    expect(precoCheio(placa({ versao: 'cola' }), FABRICA)).toBe(20);
    expect(precoCheio(placa(), FABRICA)).toBe(40);
    expect(precoCheio(placa({ frase: 'Com amor' }), FABRICA)).toBe(55);
    expect(precoCheio(placa({ frase: 'Com amor', caixa: true }), FABRICA)).toBe(80);
  });
  it('soma o efeito 3D', () => {
    expect(precoCheio(placa({ efeito3d: true }), FABRICA)).toBe(40 + PRECO.efeito3d);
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
    expect(precoCheio(kit, FABRICA)).toBe(4 * 40 + 15);
  });
  it('já entra com o desconto da quantidade, que não vale sobre a caixa', () => {
    expect(precoComDesconto({ ...kit, frases: {} }, FABRICA)).toBe(144);
    expect(precoComDesconto({ ...kit, frases: {}, caixa: true }, FABRICA)).toBe(144 + PRECO.caixa);
  });
});

describe('desconto por quantidade', () => {
  it('muda exatamente em cada faixa', () => {
    for (const [placas, porcento] of FAIXAS) {
      expect(descontoPor(placas, FABRICA)).toBe(porcento);
      expect(descontoPor(placas - 1, FABRICA)).toBeLessThan(porcento);
    }
  });
  it('conta placas, não itens: um kit de 4 já ganha a primeira faixa', () => {
    const resumo = resumoDaSacola([naSacola(1, { kit: 'elementos', id: 'el-sol', frases: {} })], FABRICA);
    expect(resumo).toMatchObject({ placas: 4, desconto: 10, valor: 16, total: 144 });
  });
  it('avisa quanto falta para a próxima faixa', () => {
    expect(avisoDeDesconto(resumoDaSacola([naSacola(2)], FABRICA))).toBe(
      'Mais 1 placa e o desconto é de 10%',
    );
    expect(avisoDeDesconto(resumoDaSacola([naSacola(3)], FABRICA))).toBe(
      'Mais 3 placas e o desconto sobe para 15%',
    );
    expect(avisoDeDesconto(resumoDaSacola([naSacola(12)], FABRICA))).toBe('Você chegou no maior desconto');
  });
});

it('escreve o valor em reais, com centavos só quando há', () => {
  expect(reais(40)).toBe('R$\u00a040');
  expect(reais(49.5)).toBe('R$\u00a049,50');
});

describe('preço e desconto próprios', () => {
  const com = (proprios: Record<string, PrecoProprio>, faixas = FAIXAS): TabelaDePrecos => ({
    ...FABRICA,
    faixas,
    proprios,
  });
  it('só muda o que foi escrito, e só naquela peça', () => {
    const tabela = com({ 'placa-coragem': { par: 59.9 } });
    expect(precoCheio(placa(), tabela)).toBe(59.9);
    expect(precoCheio(placa({ versao: 'cola' }), tabela)).toBe(20);
    expect(precoCheio(placa({ id: 'sonho' }), tabela)).toBe(40);
  });
  it('de graça é um preço: não volta ao padrão', () => {
    expect(precoCheio(placa({ frase: 'Oi' }), com({ 'placa-coragem': { frase: 0 } }))).toBe(40);
  });
  it('o kit soma as placas dele, a não ser que tenha um preço só seu', () => {
    const kit = placa({ id: 'el-sol', kit: 'elementos', frases: {} });
    const placaCara = { 'placa-el-folha': { par: 60 } };
    expect(precoCheio(kit, com(placaCara))).toBe(3 * 40 + 60);
    expect(precoCheio(kit, com({ ...placaCara, 'kit-elementos': { par: 139.9 } }))).toBe(139.9);
  });
  it('vale o maior desconto, sem somar', () => {
    const tabela = com({ 'placa-coragem': { desconto: 12 } });
    expect(precoComDesconto(placa(), tabela)).toBe(35.2);
    expect(resumoDaSacola([naSacola(3)], tabela)).toMatchObject({ desconto: 12, valor: 14.4 });
    expect(resumoDaSacola([naSacola(6)], tabela)).toMatchObject({ desconto: 15, valor: 36 });
  });
  it('desconto 0 deixa a peça fora, mas ela conta para as outras', () => {
    const tabela = com({ 'placa-coragem': { desconto: 0 } });
    const resumo = resumoDaSacola([naSacola(2), naSacola(1, { id: 'sonho' })], tabela);
    expect(resumo).toMatchObject({ desconto: null, valor: 4, total: 116 });
    expect(nomeDoDesconto(resumo)).toBe('Descontos');
  });
  it('o nome do desconto diz de onde ele vem', () => {
    const tabela = com({ 'placa-coragem': { desconto: 30 } });
    expect(nomeDoDesconto(resumoDaSacola([naSacola(3)], tabela))).toBe('Desconto de 30%');
    expect(nomeDoDesconto(resumoDaSacola([naSacola(3)], FABRICA))).toBe('Desconto de 10% por 3 placas');
  });
  it('sem faixas, nada fala de desconto por quantidade', () => {
    const tabela = com({}, []);
    expect(resumoDaSacola([naSacola(20)], tabela)).toMatchObject({ valor: 0, total: 800 });
    expect(avisoDeDesconto(resumoDaSacola([naSacola(20)], tabela))).toBe('');
    expect(chamadaDoDesconto(tabela)).toBe('');
    expect(chamadaDoDesconto(com({}, [[1, 5]]))).toBe('5% de desconto');
  });
  it('centavos fecham: placas menos desconto dá o total', () => {
    const tabela = com({ 'placa-coragem': { par: 33.33, desconto: 7 } });
    for (let n = 1; n < 40; n++) {
      const { produtos, valor, total } = resumoDaSacola([naSacola(n)], tabela);
      expect(Math.round((produtos - valor) * 100)).toBe(Math.round(total * 100));
      expect(Number(total.toFixed(2))).toBe(total);
    }
  });
});
