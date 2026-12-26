import type { EtapaDoPedido } from '../tipos';

/** O que quem comprou vê. São menos passos que na oficina: esperar a caixa não é notícia para o cliente. */
export const PASSOS_DO_CLIENTE = [
  { nome: 'Pedido recebido', recado: 'Recebemos seu pedido. Logo ele entra em produção.' },
  { nome: 'Em produção', recado: 'Sua placa está sendo feita agora, uma a uma.' },
  { nome: 'Embalado', recado: 'Tudo pronto e embalado. Falta só postar.' },
  { nome: 'Em transporte', recado: 'Seu pedido está a caminho.' },
  { nome: 'Entregue', recado: 'Chegou! Esperamos que ela faça bem aos seus dias.' },
];

/** O caminho do pedido na oficina. passo = posição em PASSOS_DO_CLIENTE. acao = o botão que leva à etapa seguinte. */
export const ETAPAS: { id: EtapaDoPedido; nome: string; passo: number; acao: string; vazia: string }[] = [
  { id: 'novo', nome: 'Novo', passo: 0, acao: 'Começar a produzir', vazia: 'Nenhum pedido novo' },
  { id: 'producao', nome: 'Em produção', passo: 1, acao: 'Peças prontas', vazia: 'Nada em produção' },
  { id: 'embalar', nome: 'A embalar', passo: 1, acao: 'Já embalei', vazia: 'Nada para embalar' },
  { id: 'postar', nome: 'A postar', passo: 2, acao: 'Já postei', vazia: 'Nada para postar' },
  { id: 'enviado', nome: 'Enviado', passo: 3, acao: 'Foi entregue', vazia: 'Nada a caminho' },
  { id: 'entregue', nome: 'Entregue', passo: 4, acao: '', vazia: 'Nenhum entregue ainda' },
];
