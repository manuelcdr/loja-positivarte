import type { Material } from '../tipos';

/** O que pode faltar na oficina sem parar a loja. O MDF não entra: sem ele não há placa nenhuma. */
export const MATERIAIS: { id: Material; nome: string; uso: string }[] = [
  { id: 'dourado', nome: 'Acrílico espelhado dourado', uso: 'Relevo espelhado' },
  { id: 'prata', nome: 'Acrílico espelhado prata', uso: 'Relevo espelhado' },
  { id: 'transparente', nome: 'Acrílico transparente', uso: 'Relevo gravado ou com a arte adesivada' },
  { id: 'acetato', nome: 'Acetato', uso: 'Relevo fininho: aves, flores e asas' },
];
