import { guardaMemoria, leMemoria } from '../apoio/memoria';
import { pede } from '../apoio/servidor';
import './catalogo';
import { COM_SERVIDOR } from '../dados/modo';
import { RELEVOS } from '../dados/relevos';
import { montaAjustes, type Linhas } from '../regras/ajustes';
import { relevoDisponivel } from '../regras/materiais';
import type { Ajustes } from '../tipos';

// Os preços e os materiais em falta, como o dono deixou no painel. Com servidor, já vêm escritos na página:
// a loja nunca mostra um preço e troca por outro. Na compra, quem manda é o banco. No protótipo, só este aparelho.

const daPagina = () => {
  const texto = document.getElementById('ajustes-da-loja')?.textContent;
  return texto ? (JSON.parse(texto) as Ajustes) : null;
};

let linhas = leMemoria<Linhas>('ajustes', {});

function doAparelho() {
  try {
    return montaAjustes(linhas);
  } catch {
    linhas = {};
    return montaAjustes(linhas);
  }
}

const inicial = COM_SERVIDOR ? daPagina() : doAparelho();
let ajustes = inicial ?? montaAjustes({});

export const precos = () => ajustes.precos;
export const emFalta = () => ajustes.emFalta;
/** O relevo como a loja pode oferecer agora. Para a oficina e os pedidos já feitos, use RELEVOS. */
export const relevoNaLoja = (id: string) => relevoDisponivel(RELEVOS[id], ajustes.emFalta);

const ouvintes: (() => void)[] = [];
export const aoMudarAjustes = (ouvinte: () => void) => ouvintes.push(ouvinte);

/** Único jeito de mudar os ajustes da tela. Não guarda: quem guarda é guardaAjuste, em equipe.ts. */
export function trocaAjustes(novos: Ajustes) {
  if (JSON.stringify(novos) == JSON.stringify(ajustes)) return;
  ajustes = novos;
  ouvintes.forEach((f) => f());
}

export const buscaAjustes = async () => trocaAjustes(await pede<Ajustes>('ajustes'));

/** A página veio sem eles: o banco não respondeu a tempo. */
if (COM_SERVIDOR && !inicial) void buscaAjustes().catch(() => {});

export function guardaNoAparelho(nome: string, valor: object | null) {
  const { [nome]: _, ...outras } = linhas;
  linhas = valor ? { ...outras, [nome]: valor } : outras;
  guardaMemoria('ajustes', linhas);
  trocaAjustes(montaAjustes(linhas));
}
