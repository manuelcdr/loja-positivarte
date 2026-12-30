import { guardaMemoria, leMemoria } from '../apoio/memoria';
import { pede } from '../apoio/servidor';
import './catalogo';
import { COM_SERVIDOR } from '../dados/modo';
import { TESTES } from '../dados/artes';
import { RELEVOS } from '../dados/relevos';
import { montaAjustes, type Linhas } from '../regras/ajustes';
import { faltaNoItem, relevoDaLoja } from '../regras/materiais';
import { feitoDe, relevoOferecido } from '../regras/relevo';
import type { Ajustes, Escolha, Relevo } from '../tipos';

// Os preços, os materiais em falta e as opções dos relevos, como o dono deixou no painel. Com servidor, já vêm escritos na página:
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
export const ajustesDeAgora = () => ajustes;
/** Um teste não está à venda: material em falta e aprovação não valem para ele. */
export const ehTeste = (id: string) => TESTES.some((a) => a.id == id);
/** O relevo como a loja pode oferecer agora. Para a oficina e os pedidos já feitos, use RELEVOS. */
export const relevoNaLoja = (id: string) => (ehTeste(id) ? RELEVOS[id] : relevoDaLoja(id, ajustes));
/** O mesmo, sem contar o material que falta hoje. */
export const relevoAprovado = (id: string) => relevoOferecido(RELEVOS[id], ajustes.relevos[id]);
export const itemEmFalta = (item: Escolha) => faltaNoItem(item, ajustes);
/** O relevo que a cena monta. No kit, cada um vai como foi cadastrado, e não como a loja mostra sozinho. */
export const relevoNaCena = (id: string, noKit: boolean): Relevo | undefined =>
  RELEVOS[id] &&
  (noKit ? { ...RELEVOS[id], acabamentos: [feitoDe(RELEVOS[id])] } : (relevoNaLoja(id) ?? RELEVOS[id]));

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
