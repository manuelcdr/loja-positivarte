import type { Versao } from '../tipos';

interface Diferencial {
  titulo: string;
  texto: string;
}

const PROTEGIDA: Diferencial = {
  titulo: 'Arte protegida',
  texto: 'Uma película de vinil cuida da imagem por mais tempo.',
};

const RESINADA: Diferencial = {
  titulo: 'Resinada',
  texto: 'Bordas e verso resistem melhor à umidade.',
};

/** Sempre três por versão: trocar de uma para a outra não pode mudar a altura da tela. */
export const DIFERENCIAIS: Record<Versao, Diferencial[]> = {
  par: [
    PROTEGIDA,
    { titulo: 'Firme de verdade', texto: 'São três chapas de MDF, uma dando força à outra.' },
    RESINADA,
  ],
  // ainda por confirmar com a oficina: uma chapa só, com o mesmo vinil e a mesma resina
  cola: [
    PROTEGIDA,
    { titulo: 'Leve e fininha', texto: 'Uma chapa só de MDF, fácil de colar onde quiser.' },
    RESINADA,
  ],
};

export const TAMBEM_TEM: Record<Versao, string> = {
  par: 'Também tem apoios discretos de mesa e parede, e lugar para uma frase sua no verso.',
  cola: 'Também vem com a fita 3M, pronta para ir para a parede sem furar nada.',
};
