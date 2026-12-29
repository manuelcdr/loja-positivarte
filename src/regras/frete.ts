import { PACOTE, PESO, PESO_DA_FAIXA, POR_FAIXA_A_MAIS, REGIOES } from '../dados/envio';
import { quantasPlacas } from './preco';
import type { Envio, ItemDaSacola } from '../tipos';

/** O pacote com tudo dentro: gramas e centímetros. */
export function pacoteDoPedido(itens: ItemDaSacola[]) {
  let peso = PESO.embalagem;
  let placas = 0;
  for (const item of itens) {
    const quantas = quantasPlacas(item) * item.quantidade;
    placas += quantas;
    peso += quantas * PESO[item.versao] + (item.caixa ? PESO.caixa * item.quantidade : 0);
  }
  const { largura, altura, comprimento } = PACOTE;
  return { peso, largura, comprimento, altura: altura * Math.max(1, Math.ceil(placas / PACOTE.placas)) };
}

/** As opções de envio pela tabela. Sem o CEP ainda, mostra a região mais barata como ponto de partida. */
export function tabelaDeFrete(cep: string, itens: ItemDaSacola[]): Envio[] {
  const numeros = cep.replace(/\D/g, '');
  const regiao = REGIOES.find((r) => r.ceps.includes(numeros[0])) ?? REGIOES[0];
  const faixas = Math.ceil(pacoteDoPedido(itens).peso / PESO_DA_FAIXA) - 1;
  const preco = (base: number) => base + faixas * POR_FAIXA_A_MAIS;
  const prazo = (dias: string) => `${dias} dias úteis depois de postado`;
  return [
    { id: 'economico', nome: 'Econômico', prazo: prazo(regiao.dias[0]), preco: preco(regiao.economico) },
    { id: 'rapido', nome: 'Rápido', prazo: prazo(regiao.dias[1]), preco: preco(regiao.rapido) },
  ];
}
