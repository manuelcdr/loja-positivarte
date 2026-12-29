import { arteDe } from '../dados/artes';
import { kitDe } from '../dados/kits';
import { PRECOS_DE_FABRICA } from '../dados/precos';
import { precoCheio, reais } from './preco';
import { centavos } from './tabela-de-precos';
import { escolhasDoItem } from './sacola';
import type { Pedido } from '../tipos';

/** Como foi cobrado. Os pedidos de antes da área Preços não guardavam, e todos saíram com os preços de fábrica. */
const precoDoItem = ({ itens, valores }: Pedido, i: number) =>
  valores.cada?.[i] ?? precoCheio(itens[i], PRECOS_DE_FABRICA);

/** O que se digita no emissor de nota, na ordem em que ele costuma pedir. */
export function dadosDaNota(pedido: Pedido): { nome: string; valor: string }[] {
  const { entrega: e, valores: v } = pedido;
  const desconto = centavos(
    v.desconto + (v.descontoNoPix ?? 0) + (v.cupom?.noFrete ? 0 : (v.cupom?.valor ?? 0)),
  );
  const frete = centavos(v.frete - (v.cupom?.noFrete ? v.cupom.valor : 0));
  const itens = pedido.itens.map((item, i) => ({
    nome: pedido.itens.length > 1 ? `Produto ${i + 1}` : 'Produto',
    valor:
      `${item.kit ? 'Kit ' + kitDe(item.kit).nome : 'Placa decorativa em MDF, ' + arteDe(item.id).frase} ` +
      `(${escolhasDoItem(item)}). Quantidade ${item.quantidade}, ${reais(precoDoItem(pedido, i))} cada`,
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
    // a nota tem um campo só de desconto: o do Pix e o do cupom entram nele
    ...(desconto ? [{ nome: 'Desconto', valor: reais(desconto) }] : []),
    { nome: 'Frete', valor: reais(frete) },
    { nome: 'Total', valor: reais(v.total) },
  ];
}
