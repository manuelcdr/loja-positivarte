import { describe, expect, it } from 'vitest';
import { PRECOS_DE_FABRICA } from '../../src/dados/precos';
import { RELEVOS } from '../../src/dados/relevos';
import { confereMudanca, montaAjustes } from '../../src/regras/ajustes';
import {
  ajustaAosMateriais,
  faltaNoItem,
  relevoDaLoja,
  relevoDisponivel,
  semOMaterial,
} from '../../src/regras/materiais';
import { sorteiaMural } from '../../src/regras/mural';
import { arquivosDoItem, placasDoItem } from '../../src/regras/producao';
import { itemDaPeca } from '../../src/regras/sacola';
import { leNumero } from '../../src/regras/tabela-de-precos';
import type { Ajustes, Arte, Escolha, Material } from '../../src/tipos';

const { padrao, faixas } = PRECOS_DE_FABRICA;
const errosDe = (nome: string, valor: unknown) => Object.keys(confereMudanca(nome, valor)!.erros);

it('lê o número como a pessoa escreve', () => {
  expect(['40', '39,90', 'R$ 1.234,50', '39.9', ' 10% '].map(leNumero)).toEqual([40, 39.9, 1234.5, 39.9, 10]);
  expect(leNumero('  ')).toBeUndefined();
  for (const ruim of ['abc', '1,2,3', '-5', '4e3']) expect(leNumero(ruim), ruim).toBeNaN();
});

describe('o que o painel pode guardar', () => {
  it('sem nada guardado, valem os preços de fábrica', () => {
    expect(montaAjustes({})).toEqual({ precos: PRECOS_DE_FABRICA, emFalta: [], relevos: {} });
  });
  it('o padrão precisa de todos os preços, e a placa não pode sair de graça', () => {
    expect(errosDe('padrao', { ...padrao, faixas })).toEqual([]);
    expect(errosDe('padrao', { ...padrao, par: undefined, cola: 0, caixa: 0, faixas })).toEqual([
      'cola',
      'par',
    ]);
    expect(errosDe('padrao', { ...padrao, frase: NaN, faixas })).toEqual(['frase']);
    expect(errosDe('padrao', null)).toHaveLength(5);
  });
  it('as faixas entram em ordem, e mais placas dão mais desconto', () => {
    const com = (f: unknown) => confereMudanca('padrao', { ...padrao, faixas: f })!;
    expect(
      com([
        [6, 15],
        [3, 10],
      ]).valor,
    ).toMatchObject({
      faixas: [
        [3, 10],
        [6, 15],
      ],
    });
    expect(com([]).erros).toEqual({});
    for (const ruim of [
      [
        [3, 10],
        [3, 15],
      ],
      [
        [3, 10],
        [6, 5],
      ],
      [[3, undefined]],
      [[0, 5]],
      [[3, 91]],
      [[2.5, 10]],
      Array(5).fill([1, 1]),
      [3],
    ])
      expect(com(ruim).erros, JSON.stringify(ruim)).toHaveProperty('faixas');
  });
  it('o desconto do Pix pode faltar, e aí não tem', () => {
    expect(confereMudanca('padrao', { ...padrao, faixas })!.valor).toMatchObject({ pix: 0 });
    expect(montaAjustes({ padrao: { ...padrao, faixas, pix: 5 } }).precos.pix).toBe(5);
    expect(errosDe('padrao', { ...padrao, faixas, pix: 5.5 })).toEqual(['pix']);
  });
  it('na peça, vazio volta ao padrão', () => {
    expect(confereMudanca('placa-sonho', {})).toEqual({ valor: null, erros: {} });
    expect(confereMudanca('placa-sonho', { par: 50, desconto: 0, outro: 1 })!.valor).toEqual({
      par: 50,
      desconto: 0,
    });
    expect(errosDe('placa-sonho', { desconto: 12.5 })).toEqual(['desconto']);
    expect(errosDe('kit-elementos', { par: 0 })).toEqual(['par']);
  });
  it('não guarda o que a loja não conhece', () => {
    for (const nome of ['placa-nao-existe', 'kit-x', 'falta-mdf', 'constructor', '__proto__', ''])
      expect(confereMudanca(nome, { par: 1 }), nome).toBeNull();
  });
  it('guardado com erro falha alto, em vez de vender por um palpite', () => {
    expect(() => montaAjustes({ padrao: { par: 'grátis' } })).toThrow();
    expect(() => montaAjustes({ 'placa-sonho': { par: -1 } })).toThrow();
    // peça que saiu do catálogo não trava a loja
    expect(montaAjustes({ 'placa-antiga': { par: 9 } }).precos.proprios).toEqual({});
  });
});

const oferta = (emFalta: Material[] = [], relevos: Ajustes['relevos'] = {}) => ({ emFalta, relevos });
const peca = (id: string, mudancas: Partial<Escolha> = {}) =>
  ({
    id,
    versao: 'par',
    comFrase: false,
    frase: '',
    letra: 'mao',
    caixa: false,
    efeito3d: true,
    ...mudancas,
  }) as Escolha;

describe('material em falta', () => {
  it('some só a opção daquele material', () => {
    expect(relevoDisponivel(RELEVOS.somos, ['prata'])!.acabamentos).toEqual(['mdf', 'dourado']);
    expect(relevoDisponivel(RELEVOS.sorrir, ['prata'])).toBe(RELEVOS.sorrir);
    expect(relevoDisponivel(RELEVOS.sorrir, ['dourado'])).toBeUndefined();
  });
  it('o acrílico adesivado também é transparente, e o acetato tem o dele', () => {
    const adesivada = Object.values(RELEVOS).find((r) => r.acabamentos?.includes('adesivado'))!;
    expect(relevoDisponivel(adesivada, ['transparente'])?.acabamentos ?? []).not.toContain('adesivado');
    const fina = Object.values(RELEVOS).find((r) => r.material == 'fina')!;
    expect(relevoDisponivel(fina, ['acetato'])).toBeUndefined();
    expect(relevoDisponivel(fina, ['transparente'])).toBe(fina);
  });
  it('relevo em MDF nunca falta', () => {
    expect(relevoDisponivel(RELEVOS.coragem, ['dourado', 'prata', 'transparente', 'acetato'])).toBe(
      RELEVOS.coragem,
    );
  });
  it('relevo esperando aprovação não é oferecido, e o pedido antigo continua certo', () => {
    for (const id of ['alma', 'coisas', 'preserve']) {
      expect(relevoDaLoja(id, oferta()), id).toBeUndefined();
      expect(ajustaAosMateriais(peca(id), oferta()).efeito3d).toBe(false);
      // o servidor confere por aqui: pedir por fora da tela também não passa
      expect(faltaNoItem(itemDaPeca(peca(id)), oferta())).toBe(true);
      expect(arquivosDoItem(peca(id))[0].arquivos[0].detalhe).toContain('relevo');
    }
    expect(faltaNoItem(itemDaPeca(peca('coragem')), oferta())).toBe(false);
  });
  it('a placa abre com o que tem', () => {
    expect(ajustaAosMateriais(peca('somos', { acabamento: 'dourado' }), oferta(['dourado']))).toMatchObject({
      efeito3d: true,
      acabamento: 'mdf',
    });
    expect(ajustaAosMateriais(peca('sorrir'), oferta(['dourado'])).efeito3d).toBe(false);
    expect(ajustaAosMateriais(peca('sorrir'), oferta(['prata'])).efeito3d).toBe(true);
  });
  it('a sacola percebe, e o pedido já feito continua no material dele', () => {
    const luz = peca('sorrir', { acabamento: 'dourado' });
    expect(faltaNoItem(luz, oferta(['dourado']))).toBe(true);
    expect(faltaNoItem({ ...luz, efeito3d: false }, oferta(['dourado']))).toBe(false);
    expect(placasDoItem(luz)[0].acabamento).toBe('dourado');
  });
  it('o mural não mostra o que não dá para comprar', () => {
    const artes = Object.keys(RELEVOS).map((id) => ({ id })) as Arte[];
    const relevos = Object.fromEntries(
      artes.map(({ id }) => [id, relevoDisponivel(RELEVOS[id], ['dourado'])]),
    );
    for (let i = 0; i < 20; i++)
      expect([...sorteiaMural(artes, relevos).com3d.values()]).not.toContain('dourado');
  });
  it('conta quem fica sem efeito e quem só perde uma opção', () => {
    const { semEfeito, semOpcao } = semOMaterial('dourado', Object.keys(RELEVOS), {});
    expect(semEfeito).toContain('sorrir');
    expect(semOpcao).toContain('somos');
  });
});

describe('as opções do relevo, no painel', () => {
  const guarda = (id: string, valor: unknown) => confereMudanca('relevo-' + id, valor)!;
  const ligada = (id: string, valor: object) => montaAjustes({ ['relevo-' + id]: valor });
  it('igual ao cadastro não guarda nada', () => {
    expect(guarda('coragem', { acabamentos: ['mdf'], aprovado: true })).toEqual({ valor: null, erros: {} });
    expect(guarda('coragem', null)).toEqual({ valor: null, erros: {} });
  });
  it('só aceita o que os arquivos da peça permitem, e até 4', () => {
    expect(guarda('coragem', { acabamentos: ['dourado', 'mdf'] }).valor).toEqual({
      acabamentos: ['dourado', 'mdf'],
    });
    for (const ruim of [
      [],
      ['ouro'],
      ['transparente'],
      ['mdf', 'mdf'],
      ['mdf', 'acetato', 'adesivado', 'prata', 'dourado'],
      'mdf',
    ])
      expect(guarda('coragem', { acabamentos: ruim }).erros, String(ruim)).toHaveProperty('acabamentos');
    expect(guarda('sentindo-que-encontra', { acabamentos: ['mdf'] }).erros).toHaveProperty('acabamentos');
    expect(confereMudanca('relevo-nada', { aprovado: true })).toBeNull();
    expect(confereMudanca('relevo-constructor', { aprovado: true })).toBeNull();
  });
  it('sem o corte não se aprova, porque a oficina não faria', () => {
    expect(guarda('alma', { aprovado: true }).erros).toHaveProperty('aprovado');
    expect(relevoDaLoja('alma', ligada('alma', { aprovado: true }))).toBeUndefined();
  });
  it('a loja passa a oferecer, na ordem escolhida', () => {
    const ajustes = ligada('coragem', { acabamentos: ['dourado', 'mdf'] });
    expect(relevoDaLoja('coragem', ajustes)!.acabamentos).toEqual(['dourado', 'mdf']);
    expect(ajustaAosMateriais(peca('coragem'), ajustes).acabamento).toBe('dourado');
    expect(faltaNoItem(peca('coragem', { acabamento: 'dourado' }), ajustes)).toBe(false);
    expect(faltaNoItem(peca('coragem', { acabamento: 'dourado' }), oferta())).toBe(true);
    expect(faltaNoItem(peca('coragem', { acabamento: 'prata' }), ajustes)).toBe(true);
  });
  it('desaprovar tira o efeito, também do kit', () => {
    const ajustes = ligada('el-sol', { aprovado: false });
    const kit = peca('el-sol', { kit: 'elementos', frases: {} });
    expect(faltaNoItem(peca('el-sol'), ajustes)).toBe(true);
    expect(faltaNoItem(kit, ajustes)).toBe(true);
    expect(faltaNoItem(kit, oferta())).toBe(false);
  });
  it('mudar o painel não muda o pedido que já foi feito, nem o do kit', () => {
    // comprado em dourado, e depois a opção saiu
    expect(placasDoItem(peca('coragem', { acabamento: 'dourado' }))[0].acabamento).toBe('dourado');
    // de antes de existir a escolha
    expect(placasDoItem(peca('coragem'))[0].acabamento).toBe('mdf');
    expect(placasDoItem(peca('el-sol', { kit: 'elementos', frases: {} }))[0].acabamento).toBe('mdf');
  });
  it('cada material pede os arquivos certos da oficina', () => {
    const nomes = (acabamento: Escolha['acabamento']) =>
      arquivosDoItem(peca('coragem', { acabamento, versao: 'cola' }))[0].arquivos.map((x) => x.nome);
    expect(nomes('mdf')).toEqual(['Impressão A4', 'Corte da frente']);
    expect(nomes('acetato')).toEqual([
      'Impressão A4',
      'Impressão do relevo',
      'Corte da frente',
      'Corte do relevo',
    ]);
    expect(nomes('dourado')).toEqual(['Impressão A4', 'Corte da frente', 'Relevo em acrílico']);
  });
});
