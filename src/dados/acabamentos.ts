import type { Acabamento, Relevo } from '../tipos';

/** Como o detalhe do efeito 3D pode vir. Todos pelo mesmo preço. Cada peça diz em relevos.json quais aceita. */
export const ACABAMENTOS: { id: Acabamento; nome: string; curto?: string }[] = [
  { id: 'mdf', nome: 'Relevo em MDF' },
  // acrílico com a arte impressa por cima, sem gravação
  { id: 'adesivado', nome: 'Adesivado' },
  { id: 'transparente', nome: 'Transparente' },
  { id: 'prata', nome: 'Espelhado prata', curto: 'Prata' },
  { id: 'dourado', nome: 'Espelhado dourado', curto: 'Dourado' },
];

/** O nome no painel. Com quatro amostras do lado, o inteiro não cabe no celular. */
export const nomeNoPainel = (id: Acabamento, opcoes: number) => {
  const { nome, curto } = acabamentoDe(id);
  return opcoes > 3 ? (curto ?? nome) : nome;
};

export const acabamentoDe = (id: Acabamento) => ACABAMENTOS.find((x) => x.id == id)!;

/** O escolhido, se a peça aceita; se não, o primeiro dela. Relevo que só vem em MDF não tem acabamento. */
export const acabamentoNaPeca = (relevo?: Relevo, escolhido?: Acabamento) =>
  relevo?.acabamentos?.find((id) => id == escolhido) ?? relevo?.acabamentos?.[0];

/** Recorte em MDF com a própria arte por cima: todo relevo que não é de acrílico, e a opção dos que podem ser. */
export const aceitaMdf = (relevo: Relevo) =>
  relevo.material != 'acrilico' || relevo.acabamentos!.includes('mdf');
