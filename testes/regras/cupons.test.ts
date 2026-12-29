import { describe, expect, it } from 'vitest';
import { PRECOS_DE_FABRICA } from '../../src/dados/precos';
import {
  arrumaCodigo,
  confereCupom,
  contaDoCupom,
  jaUsou,
  NOVO_CUPOM,
  situacaoDoCupom,
} from '../../src/regras/cupons';
import { comPagamento, valoresDoPedido } from '../../src/regras/pedidos';
import type { Cupom, ItemDaSacola, Pedido, TabelaDePrecos } from '../../src/tipos';

const cupom = (mudancas: Partial<Cupom> = {}): Cupom => ({
  ...NOVO_CUPOM,
  codigo: 'TESTE',
  valor: 10,
  ...mudancas,
});
const placas = (quantidade: number, mudancas: Partial<ItemDaSacola> = {}): ItemDaSacola => ({
  id: 'sonho',
  versao: 'par',
  comFrase: false,
  frase: '',
  letra: 'mao',
  caixa: false,
  efeito3d: false,
  quantidade,
  ...mudancas,
});
const conta = (c: Partial<Cupom>, sacola: ItemDaSacola[], tabela: TabelaDePrecos = PRECOS_DE_FABRICA) =>
  contaDoCupom(cupom(c), sacola, tabela, 18);
const nunca: TabelaDePrecos = { ...PRECOS_DE_FABRICA, proprios: { 'placa-sonho': { desconto: 0 } } };

describe('quanto o cupom tira', () => {
  it('porcentagem e reais, sem contar a caixa', () => {
    expect(conta({}, [placas(1, { caixa: true })]).valor).toBe(4);
    expect(conta({ tipo: 'reais', valor: 15 }, [placas(1)]).valor).toBe(15);
    // vale mais que a placa: ela sai de graça, e a caixa continua
    expect(conta({ tipo: 'reais', valor: 500 }, [placas(1, { caixa: true })]).valor).toBe(40);
  });

  it('sem somar, vale o maior, e o outro sai da conta', () => {
    // 3 placas já têm 10%
    expect(conta({ valor: 10 }, [placas(3)])).toMatchObject({ valor: 0, desconto: 12 });
    expect(conta({ valor: 10 }, [placas(3)]).recado).toContain('igual ou maior');
    expect(conta({ valor: 20 }, [placas(3)])).toEqual({ valor: 24, desconto: 0, recado: '' });
  });

  it('somando, conta sobre o que sobrou', () => {
    expect(conta({ soma: true }, [placas(3)])).toEqual({ valor: 10.8, desconto: 12, recado: '' });
  });

  it('respeita o mínimo e a peça que nunca tem desconto', () => {
    expect(conta({ minimo: 80 }, [placas(1)]).recado).toContain('80');
    expect(conta({ minimo: 80 }, [placas(2)]).valor).toBe(8);
    expect(conta({}, [placas(1)], nunca)).toMatchObject({
      valor: 0,
      recado: expect.stringContaining('não vale'),
    });
    expect(conta({ tipo: 'frete' }, [placas(1)], nunca).valor).toBe(18);
  });

  it('o frete grátis espera o CEP, sem reclamar', () => {
    expect(contaDoCupom(cupom({ tipo: 'frete' }), [placas(1)], PRECOS_DE_FABRICA)).toEqual({
      valor: 0,
      desconto: 0,
      recado: '',
    });
  });

  it('no pedido, o Pix vem depois do cupom e a conta fecha nos dois jeitos de pagar', () => {
    const tabela = { ...PRECOS_DE_FABRICA, pix: 5 };
    const envio = { id: 'rapido', nome: '', prazo: '', preco: 32 };
    const extra = { cupom: cupom(), menorFrete: 18 };
    const pix = valoresDoPedido([placas(1)], envio, tabela, 'pix', extra);
    expect(pix).toMatchObject({ cupom: { valor: 4 }, descontoNoPix: 1.8, total: 66.2 });
    const cartao = valoresDoPedido([placas(1)], envio, tabela, 'cartao', extra);
    expect(cartao.total).toBe(68);
    expect(comPagamento(pix, 'cartao')).toEqual(cartao);
    const frete = { cupom: cupom({ tipo: 'frete' }), menorFrete: 18 };
    // o Pix não vale sobre o frete, então o frete grátis não muda o desconto dele
    expect(valoresDoPedido([placas(1)], envio, tabela, 'pix', frete)).toMatchObject({
      descontoNoPix: 2,
      total: 52,
    });
  });

  it('o que não vale não fica no pedido', () => {
    const envio = { id: 'economico', nome: '', prazo: '', preco: 18 };
    const extra = { cupom: cupom({ minimo: 999 }), menorFrete: 18 };
    expect(valoresDoPedido([placas(1)], envio, PRECOS_DE_FABRICA, 'pix', extra)).not.toHaveProperty('cupom');
  });
});

describe('quando ele vale', () => {
  it('vale o último dia inteiro, no horário do Brasil', () => {
    const c = cupom({ ate: '2027-01-31' });
    expect(situacaoDoCupom(c, 0, Date.parse('2027-02-01T02:59:00Z'))).toBe('ok');
    expect(situacaoDoCupom(c, 0, Date.parse('2027-02-01T03:00:00Z'))).toBe('venceu');
  });
  it('para no limite e quando é desligado', () => {
    expect(situacaoDoCupom(cupom({ limite: 2 }), 1, 0)).toBe('ok');
    expect(situacaoDoCupom(cupom({ limite: 2 }), 2, 0)).toBe('esgotou');
    expect(situacaoDoCupom(cupom({ ligado: false }), 0, 0)).toBe('desligado');
  });
  it('reconhece a pessoa pelo e-mail ou pelo CPF', () => {
    const antes = [{ entrega: { email: 'a@a.co', cpf: '1' } }] as Pedido[];
    expect(jaUsou(antes, { email: 'a@a.co', cpf: '2' } as Pedido['entrega'])).toBe(true);
    expect(jaUsou(antes, { email: 'b@a.co', cpf: '1' } as Pedido['entrega'])).toBe(true);
    expect(jaUsou(antes, { email: 'b@a.co', cpf: '2' } as Pedido['entrega'])).toBe(false);
  });
});

describe('o que o dono escreve', () => {
  it('arruma o código', () => expect(arrumaCodigo(' Verão 10 ')).toBe('VERAO10'));
  it('avisa por campo', () => {
    const erros = (x: object) => Object.keys(confereCupom({ ...cupom(), ...x }).erros);
    expect(erros({})).toEqual([]);
    expect(erros({ codigo: 'A-1' })).toEqual(['codigo']);
    expect(erros({ valor: 10.5 })).toEqual(['valor']);
    expect(erros({ valor: 0 })).toEqual(['valor']);
    expect(erros({ tipo: 'reais', valor: 10.5 })).toEqual([]);
    expect(erros({ tipo: 'frete', valor: 0 })).toEqual([]);
    expect(erros({ minimo: NaN, limite: 1.5, ate: '2027-13-01' }).sort()).toEqual([
      'ate',
      'limite',
      'minimo',
    ]);
  });
});
