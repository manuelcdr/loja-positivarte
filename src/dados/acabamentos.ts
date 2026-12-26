import type { Acabamento, Relevo } from '../tipos';

/** Como o detalhe do efeito 3D pode vir. Todos pelo mesmo preço. Cada peça diz em relevos.json quais aceita. */
export const ACABAMENTOS: { id: Acabamento; nome: string }[] = [
  { id: 'mdf', nome: 'Relevo em MDF' },
  { id: 'transparente', nome: 'Transparente' },
  { id: 'prata', nome: 'Espelhado prata' },
  { id: 'dourado', nome: 'Espelhado dourado' },
];

export const acabamentoDe = (id: Acabamento) => ACABAMENTOS.find((x) => x.id == id)!;

/** O escolhido, se a peça aceita; se não, o primeiro dela. Relevo que só vem em MDF não tem acabamento. */
export const acabamentoNaPeca = (relevo?: Relevo, escolhido?: Acabamento) =>
  relevo?.acabamentos?.find((id) => id == escolhido) ?? relevo?.acabamentos?.[0];

/** Recorte em MDF com a própria arte por cima: todo relevo que não é de acrílico, e a opção dos que podem ser. */
export const aceitaMdf = (relevo: Relevo) =>
  relevo.material != 'acrilico' || relevo.acabamentos!.includes('mdf');
