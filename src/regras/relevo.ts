import type { Acabamento, AjusteDoRelevo, Relevo } from '../tipos';

// De que cada relevo pode ser feito. Os arquivos da peça dizem o que é possível; o painel escolhe, entre o que é
// possível, o que a loja oferece. O cadastro nunca muda com isso: é por ele que os pedidos já feitos são lidos.

/** De que ele é feito. Sem escolha, como foi cadastrado: é assim que ele vai no kit. */
export const feitoDe = (relevo: Relevo, escolhido?: Acabamento): Acabamento =>
  escolhido ?? relevo.acabamentos?.[0] ?? (relevo.material == 'fina' ? 'acetato' : 'mdf');

/** Os jeitos em que ele vem, com o que a loja mostra primeiro na frente. */
export const jeitosDe = (relevo: Relevo): Acabamento[] => relevo.acabamentos ?? [feitoDe(relevo)];

/** A arte vai impressa e colada por cima. Nos outros, é só corte e gravação. */
export const impresso = (acabamento: Acabamento) => ['mdf', 'acetato', 'adesivado'].includes(acabamento);
export const espelhado = (acabamento: Acabamento) => acabamento == 'prata' || acabamento == 'dourado';
export const deAcrilico = (acabamento: Acabamento) => acabamento != 'mdf' && acabamento != 'acetato';

/** Peça que foge da receita: as opções dela ficam travadas, porque cada uma é combinada à parte. */
export const foraDoPadrao = (relevo: Relevo) =>
  relevo.foraDoPadrao ?? (relevo.dobra && 'É impressa aberta, no acetato, e dobrada à mão.');

const TODOS: Acabamento[] = ['mdf', 'acetato', 'adesivado', 'transparente', 'prata', 'dourado'];

/** O que falta para o relevo poder vir assim. undefined = pode. */
export function oQueFalta(relevo: Relevo, acabamento: Acabamento): 'corte' | 'gravacao' | 'luz' | undefined {
  if (jeitosDe(relevo).includes(acabamento)) return undefined;
  if (!relevo.contorno) return 'corte';
  if (acabamento != 'transparente') return undefined;
  // sem gravação ele quase some na placa; e a sombra dele só o cadastro sabe fazer
  return !relevo.gravado ? 'gravacao' : relevo.vidro ? undefined : 'luz';
}

export const jeitosPossiveis = (relevo: Relevo): Acabamento[] =>
  foraDoPadrao(relevo) ? jeitosDe(relevo) : TODOS.filter((a) => !oQueFalta(relevo, a));

/** O material de um item, pelo que a peça permite e não pelo que a loja oferece hoje: um pedido não muda depois. */
export const acabamentoDoPedido = (relevo: Relevo, escolhido?: Acabamento): Acabamento =>
  escolhido && jeitosPossiveis(relevo).includes(escolhido) ? escolhido : feitoDe(relevo);

/** Mais que isso, as amostras não cabem ao lado do botão no celular. */
export const MAIS_JEITOS = 4;

/** O relevo como o dono deixou no painel. undefined = a loja não oferece. */
export function relevoOferecido(relevo?: Relevo, { acabamentos, aprovado }: AjusteDoRelevo = {}) {
  if (!relevo || !(aprovado ?? !relevo.emEspera)) return undefined;
  const possiveis = jeitosPossiveis(relevo);
  const escolhidos = acabamentos?.filter((a) => possiveis.includes(a));
  if (!escolhidos?.length || String(escolhidos) == String(jeitosDe(relevo))) return relevo;
  return { ...relevo, acabamentos: escolhidos };
}

export interface RelevoConferido {
  valor: AjusteDoRelevo | null;
  erros: Record<string, string>;
}

/** Confere o que veio do painel. valor null = igual ao cadastro, não precisa guardar. */
export function confereRelevo(relevo: Relevo, veio: unknown): RelevoConferido {
  const v = (veio ?? {}) as Record<string, unknown>;
  const valor: AjusteDoRelevo = {};
  const erros: Record<string, string> = {};
  if (v.acabamentos !== undefined) {
    const possiveis = jeitosPossiveis(relevo);
    const pedidos = Array.isArray(v.acabamentos) ? (v.acabamentos as Acabamento[]) : [];
    if (!pedidos.length) erros.acabamentos = 'Deixe ao menos uma opção.';
    else if (pedidos.length > MAIS_JEITOS)
      erros.acabamentos = `Escolha até ${MAIS_JEITOS}: mais que isso não cabe na tela do celular.`;
    else if (new Set(pedidos).size < pedidos.length || pedidos.some((a) => !possiveis.includes(a)))
      erros.acabamentos = 'Esta peça não pode vir assim.';
    else if (String(pedidos) != String(jeitosDe(relevo))) valor.acabamentos = pedidos;
  }
  if (typeof v.aprovado == 'boolean' && v.aprovado != !relevo.emEspera) {
    if (v.aprovado && !relevo.contorno) erros.aprovado = 'Falta o corte deste relevo.';
    else valor.aprovado = v.aprovado;
  }
  return { valor: Object.keys(valor).length ? valor : null, erros };
}
