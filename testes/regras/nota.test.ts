import { expect, it } from 'vitest';
import { PRECOS_DE_FABRICA } from '../../src/dados/precos';
import { SEM_DADOS } from '../../src/dados/sem-dados';
import { NOVO_CUPOM } from '../../src/regras/cupons';
import { tabelaDeFrete } from '../../src/regras/frete';
import { dadosDaNota } from '../../src/regras/nota';
import { valoresDoPedido } from '../../src/regras/pedidos';
import type { ItemDaSacola, Pedido } from '../../src/tipos';

const placa = { id: 'sonho', versao: 'par', quantidade: 3, caixa: false, frase: '' } as ItemDaSacola;
const pedidoCom = (itens: ItemDaSacola[], tabela = PRECOS_DE_FABRICA) => {
  const [envio] = tabelaDeFrete('01001-000', itens);
  return {
    itens,
    envio,
    entrega: { ...SEM_DADOS, nome: 'Ana' },
    valores: valoresDoPedido(itens, envio, tabela, 'pix'),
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

it('o preço da nota é o da compra, mesmo que a loja mude depois', () => {
  const caro = { ...PRECOS_DE_FABRICA, padrao: { ...PRECOS_DE_FABRICA.padrao, par: 59.9 } };
  const pedido = pedidoCom([{ ...placa, quantidade: 1 }], caro);
  const produto = () => dadosDaNota(pedido).find((d) => d.nome == 'Produto')!.valor;
  expect(produto()).toContain('R$\u00a059,90 cada');
  // os pedidos de antes não guardavam o preço de cada item: todos saíram com os de fábrica
  delete pedido.valores.cada;
  expect(produto()).toContain('R$\u00a040 cada');
});

it.each(['porcento', 'frete'] as const)('com cupom de %s, a conta da nota continua fechando', (tipo) => {
  const envio = { id: 'rapido', nome: '', prazo: '', preco: 32 };
  const cupom = { ...NOVO_CUPOM, codigo: 'NOTA', tipo, valor: tipo == 'frete' ? 0 : 15 };
  const valores = valoresDoPedido(
    [{ ...placa, quantidade: 2 }],
    envio,
    { ...PRECOS_DE_FABRICA, pix: 5 },
    'pix',
    {
      cupom,
      menorFrete: 18,
    },
  );
  const dados = dadosDaNota({ ...pedidoCom([{ ...placa, quantidade: 2 }]), envio, valores });
  const linha = (nome: string) => numeroDe(dados.find((d) => d.nome == nome)!.valor);
  expect(valores.cupom!.valor).toBeGreaterThan(0);
  expect(valores.produtos - linha('Desconto') + linha('Frete')).toBeCloseTo(valores.total, 2);
});

it('com desconto no Pix, a conta da nota continua fechando', () => {
  const pedido = pedidoCom([{ ...placa, caixa: true }], { ...PRECOS_DE_FABRICA, pix: 7 });
  const { produtos, desconto, descontoNoPix, frete, total } = pedido.valores;
  expect(descontoNoPix).toBeGreaterThan(0);
  const daNota = numeroDe(dadosDaNota(pedido).find((d) => d.nome == 'Desconto')!.valor);
  expect(daNota).toBeCloseTo(desconto + descontoNoPix!, 2);
  expect(produtos - daNota + frete).toBeCloseTo(total, 2);
});
