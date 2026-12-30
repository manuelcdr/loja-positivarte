import { guardaMemoria, leMemoria } from '../apoio/memoria';
import { ARTES, ENDERECOS } from '../dados/artes';
import { RELEVOS } from '../dados/relevos';
import { apagaImagem, guardaImagem, leImagem } from '../pecas/deposito';
import { mudaAcabamentos, montaCatalogo } from '../regras/catalogo';
import type { AjusteDoRelevo, Arte, MudancaNaPeca, Relevo } from '../tipos';

// O que foi cadastrado e editado neste aparelho, por cima do catálogo do site. No lugar disto entra o
// banco de dados. As fichas ficam no localStorage, para já valerem quando a sacola e os pedidos são lidos;
// as imagens, no IndexedDB.

export interface PecaDoAparelho {
  arte: Arte;
  relevo?: Relevo;
  /** quais imagens ela tem: '' é a da loja, -alta a de impressão, -b, -m, -s e -a as do relevo */
  folhas: string[];
}

interface Guardado {
  pecas: PecaDoAparelho[];
  mudancas: Record<string, MudancaNaPeca>;
}

const DO_SITE = ARTES.map((a) => ({ ...a }));
const RELEVOS_DO_SITE = { ...RELEVOS };

const guardado = leMemoria<Guardado>('catalogo', { pecas: [], mudancas: {} });

export const mudancasDoAparelho = () => guardado.mudancas;
export const pecasDoAparelho = () => guardado.pecas.filter((p) => !doSite(p.arte.id));
export const doSite = (id: string) => DO_SITE.some((a) => a.id == id);

/** Refaz o catálogo no mesmo lugar: quem já importou ARTES e RELEVOS enxerga o resultado. */
function aplica() {
  const catalogo = { pecas: guardado.pecas.map((p) => p.arte), mudancas: guardado.mudancas };
  ARTES.splice(0, ARTES.length, ...montaCatalogo(DO_SITE, catalogo));
  for (const id of Object.keys(RELEVOS)) delete RELEVOS[id];
  Object.assign(RELEVOS, RELEVOS_DO_SITE);
  for (const { arte, relevo } of pecasDoAparelho()) if (relevo) RELEVOS[arte.id] = relevo;
  mudaAcabamentos(RELEVOS, catalogo);
}

/** Depois que uma peça entra no site, a cópia deste aparelho sobra: sai ela e sai a mudança que já vale. */
function soltaPublicadas() {
  const publicadas = guardado.pecas.filter((p) => doSite(p.arte.id));
  let mudou = publicadas.length > 0;
  for (const { arte, folhas } of publicadas)
    for (const folha of folhas) void apagaImagem(arte.id + folha).catch(() => {});
  guardado.pecas = pecasDoAparelho();
  for (const [id, mudanca] of Object.entries(guardado.mudancas)) {
    const noSite = DO_SITE.find((a) => a.id == id);
    if (!noSite) continue;
    // nas peças do site, as opções do relevo agora são um ajuste da loja, e não deste aparelho
    if (mudanca.acabamentos) {
      delete mudanca.acabamentos;
      mudou = true;
    }
    const igual = Object.entries(mudanca).every(([campo, valor]) => {
      const la = noSite[campo as keyof Arte] ?? { situacao: 'no-ar', tambem: [] }[campo];
      return JSON.stringify(valor) == JSON.stringify(la);
    });
    if (igual) {
      delete guardado.mudancas[id];
      mudou = true;
    }
  }
  if (mudou) guardaMemoria('catalogo', guardado);
}

soltaPublicadas();
aplica();

/** Antes de desenhar a galeria: os endereços das imagens guardadas. */
export async function carregaImagensDoAparelho() {
  for (const { arte, folhas } of pecasDoAparelho())
    for (const folha of folhas) {
      const chave = arte.id + folha;
      // os originais só servem para publicar: não precisam de endereço
      if (ENDERECOS[chave] || folha.startsWith('-original')) continue;
      const imagem = await leImagem(chave).catch(() => undefined);
      if (imagem) ENDERECOS[chave] = URL.createObjectURL(imagem);
    }
}

const ouvintes: (() => void)[] = [];
export const aoMudarCatalogo = (ouvinte: () => void) => ouvintes.push(ouvinte);

function grava() {
  guardaMemoria('catalogo', guardado);
  // o aparelho pode recusar (cheio ou aba anônima) sem avisar: melhor dizer do que perder depois
  if (JSON.stringify(leMemoria('catalogo', null)) != JSON.stringify(guardado))
    throw new Error('Este aparelho não deixou guardar. Libere espaço ou saia da aba anônima.');
  aplica();
  ouvintes.forEach((f) => f());
}

export async function guardaPeca(arte: Arte, relevo: Relevo | undefined, imagens: Record<string, Blob>) {
  for (const [folha, imagem] of Object.entries(imagens)) {
    await guardaImagem(arte.id + folha, imagem);
    ENDERECOS[arte.id + folha] = URL.createObjectURL(imagem);
  }
  guardado.pecas.push({ arte, relevo, folhas: Object.keys(imagens) });
  try {
    grava();
  } catch (erro) {
    guardado.pecas.pop();
    throw erro;
  }
}

/** As opções do relevo de uma peça que ainda só existe aqui. Nas do site, elas são um ajuste da loja. */
export function mudaRelevo(id: string, { acabamentos, aprovado }: AjusteDoRelevo) {
  const peca = guardado.pecas.find((p) => p.arte.id == id);
  if (!peca?.relevo) return;
  const { emEspera: _, ...relevo } = peca.relevo;
  peca.relevo = {
    ...relevo,
    ...(acabamentos ? { acabamentos } : {}),
    ...(aprovado ? {} : { emEspera: true }),
  };
  delete guardado.mudancas[id]?.acabamentos;
  grava();
}

/** Junta a mudança com as anteriores da peça. */
export function mudaPeca(id: string, mudanca: MudancaNaPeca) {
  guardado.mudancas[id] = { ...guardado.mudancas[id], ...mudanca };
  grava();
}

export const temMudancas = () => pecasDoAparelho().length > 0 || Object.keys(guardado.mudancas).length > 0;

/** Volta o catálogo deste aparelho ao do site. */
export async function descartaTudo() {
  const pecas = guardado.pecas;
  guardado.pecas = [];
  guardado.mudancas = {};
  grava();
  for (const { arte, folhas } of pecas)
    for (const folha of folhas) {
      delete ENDERECOS[arte.id + folha];
      await apagaImagem(arte.id + folha).catch(() => {});
    }
}

/** Só as peças cadastradas neste aparelho podem sumir de vez. As do site se arquivam. */
export async function excluiPeca(id: string) {
  const peca = guardado.pecas.find((p) => p.arte.id == id);
  if (!peca || doSite(id)) return;
  guardado.pecas = guardado.pecas.filter((p) => p != peca);
  delete guardado.mudancas[id];
  grava();
  for (const folha of peca.folhas) {
    delete ENDERECOS[id + folha];
    await apagaImagem(id + folha).catch(() => {});
  }
}
