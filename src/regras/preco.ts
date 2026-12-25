import { kitDe } from '../dados/kits';
import { FAIXAS, PRECO } from '../dados/precos';
import type { Escolha, ItemDaSacola } from '../tipos';

export const reais = (valor: number) => {
  const redondo = Math.abs(valor - Math.round(valor)) < 0.005;
  return 'R$\u00a0' + (redondo ? Math.round(valor) : valor.toFixed(2).replace('.', ','));
};

export const quantasPlacas = (escolha: Escolha) => (escolha.kit ? kitDe(escolha.kit).artes.length : 1);

/** Só contam as frases escritas. A versão só colar não tem verso para gravar. */
export function quantasFrases(escolha: Escolha) {
  if (escolha.versao != 'par' || !escolha.comFrase) return 0;
  const frases = escolha.kit ? Object.values(escolha.frases || {}) : [escolha.frase];
  return frases.filter((frase) => frase.trim()).length;
}

/** Sem desconto. A caixa é uma só, mesmo no kit. */
export const precoCheio = (escolha: Escolha) =>
  PRECO[escolha.versao] * quantasPlacas(escolha) +
  PRECO.frase * quantasFrases(escolha) +
  (escolha.efeito3d ? PRECO.efeito3d * quantasPlacas(escolha) : 0) +
  (escolha.caixa ? PRECO.caixa : 0);

/** Porcentagem de desconto para essa quantidade de placas. */
export const descontoPor = (placas: number) =>
  FAIXAS.reduce((desconto, [aPartirDe, porcento]) => (placas >= aPartirDe ? porcento : desconto), 0);

/** O desconto não vale sobre a caixa. */
export function precoComDesconto(escolha: Escolha) {
  const caixa = escolha.caixa ? PRECO.caixa : 0;
  return (precoCheio(escolha) - caixa) * (1 - descontoPor(quantasPlacas(escolha)) / 100) + caixa;
}

export function resumoDaSacola(sacola: ItemDaSacola[]) {
  const soma = (parte: (item: ItemDaSacola) => number) =>
    sacola.reduce((total, item) => total + parte(item) * item.quantidade, 0);
  const placas = soma(quantasPlacas);
  const cheio = soma(precoCheio);
  const caixas = soma((item) => (item.caixa ? PRECO.caixa : 0));
  const desconto = descontoPor(placas);
  const valor = ((cheio - caixas) * desconto) / 100;
  return {
    placas,
    /** em % */
    desconto,
    /** em reais */
    valor,
    total: cheio - valor,
    proximaFaixa: FAIXAS.find(([aPartirDe]) => aPartirDe > placas),
  };
}

export function avisoDeDesconto({ placas, proximaFaixa }: ReturnType<typeof resumoDaSacola>) {
  if (!proximaFaixa) return 'Você chegou no maior desconto';
  const [aPartirDe, porcento] = proximaFaixa;
  const faltam = aPartirDe - placas;
  const verbo = descontoPor(placas) ? 'sobe para' : 'é de';
  return `Mais ${faltam} ${faltam == 1 ? 'placa' : 'placas'} e o desconto ${verbo} ${porcento}%`;
}
