import { expect, it } from 'vitest';
import { SEM_DADOS } from '../../src/dados/sem-dados';
import { tabelaDeFrete } from '../../src/regras/frete';
import { dadosDaNota } from '../../src/regras/nota';
import { valoresDoPedido } from '../../src/regras/pedidos';
import type { ItemDaSacola, Pedido } from '../../src/tipos';

const placa = { id: 'sonho', versao: 'par', quantidade: 3, caixa: false, frase: '' } as ItemDaSacola;
const pedidoCom = (itens: ItemDaSacola[]) => {
  const [envio] = tabelaDeFrete('01001-000', itens);
  return {
    itens,
    envio,
    entrega: { ...SEM_DADOS, nome: 'Ana' },
    valores: valoresDoPedido(itens, envio),
  } as Pedido;
};
const numeroDe = (texto: string) => Number(texto.replace(/[^\d,]/g, '').replace(',', '.'));

it('os números da nota fecham: produtos menos desconto mais frete dá o total', () => {
  const dados = dadosDaNota(pedidoCom([placa, { ...placa, quantidade: 1, caixa: true }]));
  const de = (nome: string) => numeroDe(dados.find((d) => d.nome == nome)?.valor ?? '0');
  const produtos = dados
    .filter((d) => d.nome.startsWith('Produto'))
    .map((d) => d.valor.match(/Quantidade (\d+), (.+) cada/)!)
    .reduce((soma, [, quantos, preco]) => soma + Number(quantos) * numeroDe(preco), 0);
  expect(de('Desconto')).toBeGreaterThan(0);
  expect(produtos - de('Desconto') + de('Frete')).toBeCloseTo(de('Total'), 2);
});

it('sem desconto, a linha dele não aparece', () => {
  expect(dadosDaNota(pedidoCom([{ ...placa, quantidade: 1 }])).map((d) => d.nome)).not.toContain('Desconto');
});
