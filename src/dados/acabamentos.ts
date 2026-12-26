import type { Acabamento, Relevo } from '../tipos';

/** Como o acrílico do efeito 3D pode vir. Todos pelo mesmo preço. Cada peça diz em relevos.json quais aceita. */
export const ACABAMENTOS: { id: Acabamento; nome: string }[] = [
  { id: 'transparente', nome: 'Transparente' },
  { id: 'prata', nome: 'Espelhado prata' },
  { id: 'dourado', nome: 'Espelhado dourado' },
];

/** Sacolas de antes desta escolha não têm acabamento: valem como o primeiro. */
export const acabamentoDe = (id?: Acabamento) => ACABAMENTOS.find((x) => x.id == id) ?? ACABAMENTOS[0];

/** O escolhido, se a peça aceita; se não, o primeiro dela. Relevo de MDF não tem acabamento. */
export const acabamentoNaPeca = (relevo?: Relevo, escolhido?: Acabamento) =>
  relevo?.acabamentos?.find((id) => id == escolhido) ?? relevo?.acabamentos?.[0];
