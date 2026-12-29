import { arteDe } from '../dados/artes';
import { kitDe } from '../dados/kits';
import { precoCheio, reais } from './preco';
import { escolhasDoItem } from './sacola';
import type { Pedido } from '../tipos';

/** O que se digita no emissor de nota, na ordem em que ele costuma pedir. */
export function dadosDaNota(pedido: Pedido): { nome: string; valor: string }[] {
  const { entrega: e, valores: v } = pedido;
  const itens = pedido.itens.map((item, i) => ({
    nome: pedido.itens.length > 1 ? `Produto ${i + 1}` : 'Produto',
    valor:
      `${item.kit ? 'Kit ' + kitDe(item.kit).nome : 'Placa decorativa em MDF, ' + arteDe(item.id).frase} ` +
      `(${escolhasDoItem(item)}). Quantidade ${item.quantidade}, ${reais(precoCheio(item))} cada`,
  }));
  return [
    { nome: 'Nome', valor: e.nome },
    { nome: 'CPF', valor: e.cpf },
    { nome: 'E-mail', valor: e.email },
    {
      nome: 'Endereço',
      valor: `${e.rua}, ${e.numero}${e.complemento ? ', ' + e.complemento : ''}, ${e.bairro}, ${e.cidade}, ${e.uf}, CEP ${e.cep}`,
    },
    ...itens,
    ...(v.desconto ? [{ nome: 'Desconto', valor: reais(v.desconto) }] : []),
    { nome: 'Frete', valor: reais(v.frete) },
    { nome: 'Total', valor: reais(v.total) },
  ];
}
