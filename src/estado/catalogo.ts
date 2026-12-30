import { guardaMemoria, leMemoria } from '../apoio/memoria';
import { ARTES, arquivoDaArte, arteDe, ENDERECOS, existeArte, TESTES } from '../dados/artes';
import { RELEVOS } from '../dados/relevos';
import { apagaImagem, guardaImagem, leImagem } from '../pecas/deposito';
import { mudaAcabamentos, montaCatalogo } from '../regras/catalogo';
import { jeitosPossiveis } from '../regras/relevo';
import type { AjusteDoRelevo, Arte, MudancaNaPeca, Relevo, TesteDeRelevo } from '../tipos';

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
  testes?: TesteDeRelevo[];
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
  TESTES.length = 0;
  for (const { id, de, relevo } of testes()) {
    if (!ARTES.some((a) => a.id == de)) continue;
    // para experimentar, tudo o que os arquivos permitem
    RELEVOS[id] = { ...relevo, acabamentos: jeitosPossiveis(relevo) };
    TESTES.push({ ...arteDe(de), id, testeDe: de, situacao: undefined });
  }
}

const testes = () => guardado.testes ?? [];
export const testeDoAparelho = (id: string) => testes().find((t) => t.id == id);
export const testesDa = (id: string) => testes().filter((t) => t.de == id);
export const testesQueVao = () => testes().filter((t) => t.vai && existeArte(t.id));

const apagaFolhas = async (id: string, folhas: string[]) => {
  for (const folha of folhas) {
    delete ENDERECOS[id + folha];
    await apagaImagem(id + folha).catch(() => {});
  }
};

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
  // o relevo escolhido num teste já é o do site: o teste cumpriu o papel dele
  const chegou = (t: TesteDeRelevo) =>
    t.vai && RELEVOS_DO_SITE[t.de]?.lugar.every((n, i) => Math.abs(n - t.relevo.lugar[i]) < 0.3);
  const chegaram = testes().filter(chegou);
  if (chegaram.length) {
    guardado.testes = testes().filter((t) => !chegaram.includes(t));
    for (const { id, folhas } of chegaram) void apagaFolhas(id, folhas);
    mudou = true;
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
  for (const { id, de, folhas } of testes()) {
    if (!existeArte(id)) continue;
    for (const folha of folhas) {
      if (ENDERECOS[id + folha] || folha.startsWith('-original')) continue;
      const imagem = await leImagem(id + folha).catch(() => undefined);
      if (imagem) ENDERECOS[id + folha] = URL.createObjectURL(imagem);
    }
    usaArteDa(id, de);
  }
}

/** O teste não guarda a arte: é a mesma da peça. */
function usaArteDa(id: string, de: string) {
  for (const folha of ['', '-alta']) ENDERECOS[id + folha] = arquivoDaArte(de, folha);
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

/** Guarda um teste novo, ou refaz o que já existe com esse id. Devolve o id. */
export async function guardaTeste(
  de: string,
  { relevo, avisos, imagens }: { relevo: Relevo; avisos: string[]; imagens: Record<string, Blob> },
  refaz?: string,
) {
  const antes = refaz ? testeDoAparelho(refaz) : undefined;
  const ultimo = Math.max(0, ...testesDa(de).map((t) => Number(t.id.split('-').at(-1))));
  const id = antes?.id ?? `${de}-teste-${ultimo + 1}`;
  if (antes) await apagaFolhas(id, antes.folhas);
  for (const [folha, imagem] of Object.entries(imagens)) {
    await guardaImagem(id + folha, imagem);
    ENDERECOS[id + folha] = URL.createObjectURL(imagem);
  }
  usaArteDa(id, de);
  const novo: TesteDeRelevo = {
    id,
    de,
    relevo: { ...relevo, nome: antes?.relevo.nome ?? relevo.nome },
    folhas: Object.keys(imagens),
    avisos,
    acabamentos: antes?.acabamentos ?? ['mdf'],
    ...(antes?.vai ? { vai: true } : {}),
  };
  const outros = testes();
  guardado.testes = antes ? outros.map((t) => (t == antes ? novo : t)) : [...outros, novo];
  try {
    grava();
  } catch (erro) {
    guardado.testes = outros;
    throw erro;
  }
  return id;
}

/** O nome e os materiais do teste, e se é ele que vai para a loja. De cada peça só vai um. */
export function mudaTeste(id: string, { nome, ...muda }: Partial<TesteDeRelevo> & { nome?: string }) {
  const teste = testeDoAparelho(id)!;
  if (muda.vai) for (const outro of testesDa(teste.de)) delete outro.vai;
  Object.assign(teste, muda);
  if (nome) teste.relevo.nome = nome;
  grava();
}

export async function excluiTeste(id: string) {
  const teste = testeDoAparelho(id);
  if (!teste) return;
  guardado.testes = testes().filter((t) => t != teste);
  grava();
  await apagaFolhas(id, [...teste.folhas, '', '-alta']);
}

/** A peça ainda só existe aqui: o relevo do teste já fica sendo o dela. */
export async function usaTesteNaPeca(id: string) {
  const teste = testeDoAparelho(id)!;
  const peca = guardado.pecas.find((p) => p.arte.id == teste.de)!;
  const doRelevo = (folha: string) => !['', '-alta', '-original'].includes(folha);
  await apagaFolhas(peca.arte.id, peca.folhas.filter(doRelevo));
  for (const folha of teste.folhas) {
    const imagem = await leImagem(id + folha);
    if (!imagem) continue;
    await guardaImagem(peca.arte.id + folha, imagem);
    ENDERECOS[peca.arte.id + folha] = URL.createObjectURL(imagem);
  }
  peca.folhas = [...peca.folhas.filter((f) => !doRelevo(f)), ...teste.folhas];
  peca.relevo = { ...teste.relevo, acabamentos: teste.acabamentos };
  delete guardado.mudancas[teste.de]?.acabamentos;
  await excluiTeste(id);
}

export const temMudancas = () =>
  pecasDoAparelho().length > 0 || Object.keys(guardado.mudancas).length > 0 || testesQueVao().length > 0;

/** Volta o catálogo deste aparelho ao do site. */
export async function descartaTudo() {
  const some = [...guardado.pecas.map(({ arte, folhas }) => ({ id: arte.id, folhas })), ...testes()];
  guardado.pecas = [];
  guardado.mudancas = {};
  guardado.testes = [];
  grava();
  for (const { id, folhas } of some) await apagaFolhas(id, folhas);
}

/** Só as peças cadastradas neste aparelho podem sumir de vez. As do site se arquivam. */
export async function excluiPeca(id: string) {
  const peca = guardado.pecas.find((p) => p.arte.id == id);
  if (!peca || doSite(id)) return;
  const dela = testesDa(id);
  guardado.pecas = guardado.pecas.filter((p) => p != peca);
  guardado.testes = testes().filter((t) => t.de != id);
  delete guardado.mudancas[id];
  grava();
  for (const { id: qual, folhas } of [{ id, folhas: peca.folhas }, ...dela]) await apagaFolhas(qual, folhas);
}
