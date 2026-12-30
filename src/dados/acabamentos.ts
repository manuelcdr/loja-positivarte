import { jeitosDe } from '../regras/relevo';
import type { Acabamento, Relevo } from '../tipos';

/** De que o detalhe do efeito 3D pode ser. Todos pelo mesmo preço. oficina = o nome completo, no painel. */
export const ACABAMENTOS: { id: Acabamento; nome: string; curto?: string; oficina: string }[] = [
  { id: 'mdf', nome: 'Relevo em MDF', oficina: 'MDF adesivado' },
  { id: 'acetato', nome: 'Relevo em acetato', curto: 'Acetato', oficina: 'Acetato adesivado' },
  // acrílico com a arte impressa por cima, sem gravação
  { id: 'adesivado', nome: 'Adesivado', oficina: 'Acrílico adesivado' },
  { id: 'transparente', nome: 'Transparente', oficina: 'Acrílico transparente' },
  { id: 'prata', nome: 'Espelhado prata', curto: 'Prata', oficina: 'Acrílico espelhado prata' },
  { id: 'dourado', nome: 'Espelhado dourado', curto: 'Dourado', oficina: 'Acrílico espelhado dourado' },
];

/** O nome no painel. Com quatro amostras do lado, o inteiro não cabe no celular. */
export const nomeNoPainel = (id: Acabamento, opcoes: number) => {
  const { nome, curto } = acabamentoDe(id);
  return opcoes > 3 ? (curto ?? nome) : nome;
};

export const acabamentoDe = (id: Acabamento) => ACABAMENTOS.find((x) => x.id == id)!;

/** O escolhido, se a loja oferece; se não, o primeiro da peça. */
export const acabamentoNaPeca = (relevo: Relevo, escolhido?: Acabamento) => {
  const jeitos = jeitosDe(relevo);
  return jeitos.find((id) => id == escolhido) ?? jeitos[0];
};
