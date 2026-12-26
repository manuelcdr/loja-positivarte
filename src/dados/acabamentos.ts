import type { Acabamento } from '../tipos';

/** Como o acrílico do efeito 3D pode vir. Todos pelo mesmo preço. O primeiro é o que já vem escolhido. */
export const ACABAMENTOS: { id: Acabamento; nome: string }[] = [
  { id: 'transparente', nome: 'Transparente' },
  { id: 'prata', nome: 'Espelhado prata' },
  { id: 'dourado', nome: 'Espelhado dourado' },
];

/** Sacolas de antes desta escolha não têm acabamento: valem como o primeiro. */
export const acabamentoDe = (id?: Acabamento) => ACABAMENTOS.find((x) => x.id == id) ?? ACABAMENTOS[0];
