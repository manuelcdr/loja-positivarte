import { kitDe } from '../dados/kits';
import { centavos, enderecoDa } from './tabela-de-precos';
import type { Escolha, ItemDaSacola, PrecoProprio, Precos, TabelaDePrecos } from '../tipos';

// A tabela vai sempre por argumento: o servidor atende várias pessoas ao mesmo tempo e refaz a conta com a do banco.

export const reais = (valor: number) => {
  const redondo = Math.abs(valor - Math.round(valor)) < 0.005;
  return 'R$\u00a0' + (redondo ? Math.round(valor) : valor.toFixed(2).replace('.', ','));
};

export const quantasPlacas = (escolha: Pick<Escolha, 'kit'>) =>
  escolha.kit ? kitDe(escolha.kit).artes.length : 1;

export const placasNaSacola = (sacola: ItemDaSacola[]) =>
  sacola.reduce((soma, item) => soma + quantasPlacas(item) * item.quantidade, 0);

/** Só contam as frases escritas. A versão só colar não tem verso para gravar. */
export function quantasFrases(escolha: Escolha) {
  if (escolha.versao != 'par' || !escolha.comFrase) return 0;
  const frases = escolha.kit ? Object.values(escolha.frases || {}) : [escolha.frase];
  return frases.filter((frase) => frase.trim()).length;
}

/** O padrão desta peça, sem o preço próprio dela. O do kit é a soma das placas, cada uma com o seu preço. */
export function precosPadraoDa(peca: Pick<Escolha, 'id' | 'kit'>, tabela: TabelaDePrecos): Precos {
  if (!peca.kit) return tabela.padrao;
  const placas = kitDe(peca.kit).artes.map((id) => precosDa({ id }, tabela));
  const soma = (parte: keyof Precos) => centavos(placas.reduce((total, p) => total + p[parte], 0));
  return { ...tabela.padrao, par: soma('par'), cola: soma('cola'), efeito3d: soma('efeito3d') };
}

const proprioDa = (peca: Pick<Escolha, 'id' | 'kit'>, tabela: TabelaDePrecos): PrecoProprio =>
  tabela.proprios[enderecoDa(peca)] ?? {};

/** Quanto custa cada parte desta peça: o preço dela, se tiver, ou o padrão. */
export function precosDa(peca: Pick<Escolha, 'id' | 'kit'>, tabela: TabelaDePrecos): Precos {
  const { desconto: _, ...precos } = proprioDa(peca, tabela);
  return { ...precosPadraoDa(peca, tabela), ...precos };
}

/** Sem desconto. A caixa é uma só, mesmo no kit. */
export function precoCheio(escolha: Escolha, tabela: TabelaDePrecos) {
  const precos = precosDa(escolha, tabela);
  return centavos(
    precos[escolha.versao] +
      precos.frase * quantasFrases(escolha) +
      (escolha.efeito3d ? precos.efeito3d : 0) +
      (escolha.caixa ? precos.caixa : 0),
  );
}

/** Porcentagem de desconto para essa quantidade de placas. */
export const descontoPor = (placas: number, { faixas }: TabelaDePrecos) =>
  faixas.reduce((desconto, [aPartirDe, porcento]) => (placas >= aPartirDe ? porcento : desconto), 0);

/** O desconto desta peça numa compra de tantas placas. O dela e o da quantidade não somam: vale o maior. */
export function descontoDa(peca: Pick<Escolha, 'id' | 'kit'>, placas: number, tabela: TabelaDePrecos) {
  const { desconto } = proprioDa(peca, tabela);
  return desconto === 0 ? 0 : Math.max(desconto ?? 0, descontoPor(placas, tabela));
}

/** Quanto sai um item, em reais, com tantas placas na compra. O desconto não vale sobre a caixa. */
function valorDoDesconto(escolha: Escolha, placas: number, tabela: TabelaDePrecos) {
  const caixa = escolha.caixa ? precosDa(escolha, tabela).caixa : 0;
  return ((precoCheio(escolha, tabela) - caixa) * descontoDa(escolha, placas, tabela)) / 100;
}

/** Sobre quanto um cupom vale. comOutros = já sem os outros descontos, porque ele soma com eles. */
export function baseDoCupom(sacola: ItemDaSacola[], tabela: TabelaDePrecos, comOutros: boolean) {
  const placas = placasNaSacola(sacola);
  return centavos(
    sacola.reduce((total, item) => {
      if (proprioDa(item, tabela).desconto === 0) return total;
      const caixa = item.caixa ? precosDa(item, tabela).caixa : 0;
      const outros = comOutros ? valorDoDesconto(item, placas, tabela) : 0;
      return total + (precoCheio(item, tabela) - caixa - outros) * item.quantidade;
    }, 0),
  );
}

/** Como se fosse a única peça da compra. */
export const precoComDesconto = (escolha: Escolha, tabela: TabelaDePrecos) =>
  centavos(precoCheio(escolha, tabela) - valorDoDesconto(escolha, quantasPlacas(escolha), tabela));

export function resumoDaSacola(sacola: ItemDaSacola[], tabela: TabelaDePrecos) {
  const placas = placasNaSacola(sacola);
  const soma = (parte: (item: ItemDaSacola) => number) =>
    centavos(sacola.reduce((total, item) => total + parte(item) * item.quantidade, 0));
  const produtos = soma((item) => precoCheio(item, tabela));
  const valor = soma((item) => valorDoDesconto(item, placas, tabela));
  const descontos = new Set(sacola.map((item) => descontoDa(item, placas, tabela)));
  return {
    placas,
    /** em reais, sem o desconto */
    produtos,
    /** em % se for o mesmo em tudo; null = cada peça tem o seu */
    desconto: descontos.size > 1 ? null : ([...descontos][0] ?? 0),
    /** quanto a quantidade dá, em % */
    porQuantidade: descontoPor(placas, tabela),
    /** em reais */
    valor,
    total: centavos(produtos - valor),
    proximaFaixa: tabela.faixas.find(([aPartirDe]) => aPartirDe > placas),
  };
}

type Resumo = ReturnType<typeof resumoDaSacola>;

/** Vazio quando a loja não tem desconto por quantidade. */
export function avisoDeDesconto({ placas, proximaFaixa, porQuantidade }: Resumo) {
  if (!proximaFaixa) return porQuantidade ? 'Você chegou no maior desconto' : '';
  const [aPartirDe, porcento] = proximaFaixa;
  const faltam = aPartirDe - placas;
  const verbo = porQuantidade ? 'sobe para' : 'é de';
  return `Mais ${faltam} ${faltam == 1 ? 'placa' : 'placas'} e o desconto ${verbo} ${porcento}%`;
}

export function nomeDoDesconto({ desconto, porQuantidade, placas }: Resumo) {
  if (desconto == null) return 'Descontos';
  return (
    `Desconto de ${desconto}%` + (desconto == porQuantidade && placas > 1 ? ` por ${placas} placas` : '')
  );
}

/** A primeira faixa, no alto da galeria. Vazio quando não há desconto por quantidade. */
export function chamadaDoDesconto({ faixas: [primeira] }: TabelaDePrecos) {
  if (!primeira) return '';
  const [placas, porcento] = primeira;
  return placas == 1 ? `${porcento}% de desconto` : `${placas} ou mais: ${porcento}% de desconto`;
}
