import { expect, it } from 'vitest';
import { EMPRESA } from '../../src/dados/empresa';
import { EM_TESTE } from '../../src/dados/modo';
import { arrumaCpf, arrumaTelefone, cpfValido } from '../../src/regras/documento';
import { pacoteDoPedido, tabelaDeFrete } from '../../src/regras/frete';
import type { ItemDaSacola } from '../../src/tipos';

const item = (mudancas: Partial<ItemDaSacola> = {}) =>
  ({ id: 'sonho', versao: 'par', quantidade: 1, caixa: false, ...mudancas }) as ItemDaSacola;

it('reconhece um CPF errado', () => {
  expect(cpfValido('111.444.777-35')).toBe(true);
  expect(cpfValido('11144477735')).toBe(true);
  for (const errado of ['111.444.777-36', '111.111.111-11', '123', '', '1114447773500'])
    expect(cpfValido(errado), errado).toBe(false);
});

it('escreve CPF e telefone do jeito de sempre', () => {
  expect(arrumaCpf('11144477735')).toBe('111.444.777-35');
  expect(arrumaTelefone('11987654321')).toBe('(11) 98765-4321');
  expect(arrumaTelefone('1132654321')).toBe('(11) 3265-4321');
});

it('toda região do Brasil tem frete, e pacote maior nunca sai mais barato', () => {
  for (let n = 0; n <= 9; n++) {
    const uma = tabelaDeFrete(n + '0000-000', [item()]);
    const muitas = tabelaDeFrete(n + '0000-000', [item({ quantidade: 12 })]);
    expect(uma).toHaveLength(2);
    expect(uma[0].preco).toBeLessThan(uma[1].preco);
    expect(muitas[0].preco).toBeGreaterThan(uma[0].preco);
  }
});

it('o kit pesa por todas as placas dele', () => {
  expect(pacoteDoPedido([item({ kit: 'elementos' })]).peso).toBeGreaterThan(
    pacoteDoPedido([item()]).peso * 2,
  );
});

it('não abre a loja faltando dados da empresa', () => {
  const faltam = Object.entries(EMPRESA).filter(([, valor]) => valor.startsWith('['));
  if (!EM_TESTE) expect(faltam.map(([campo]) => campo)).toEqual([]);
});
