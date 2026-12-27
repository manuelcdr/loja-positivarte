import type { Versao } from '../tipos';

interface Diferencial {
  titulo: string;
  texto: string;
}

type Par = [Diferencial, Diferencial];

/** As folhas de "Por dentro da placa", na ordem em que passam. */
export const FOLHAS = ['presenca', 'protecao', 'apoios', 'efeito3d'] as const;

export type Folha = (typeof FOLHAS)[number];

/**
 * Dois por folha, em até três linhas cada (uns 75 toques): trocar de versão não pode mudar a altura da tela.
 * A versão só colar ainda está por confirmar com a oficina: aqui é uma chapa só, com o mesmo vinil e a mesma resina.
 */
export const DIFERENCIAIS: Record<Folha, Record<Versao, Par>> = {
  presenca: {
    par: [
      {
        titulo: 'Mais presença',
        texto: 'Com 9 mm de espessura, a peça ganha corpo e se destaca na decoração.',
      },
      { titulo: 'Firme e forte', texto: 'Três camadas de MDF, uma reforçando a outra.' },
    ],
    cola: [
      { titulo: 'Leve e discreta', texto: 'Uma chapa só de MDF, fininha, que fica rente à parede.' },
      {
        titulo: 'Quer mais presença?',
        texto: 'A versão mesa e parede tem 9 mm e se destaca na decoração.',
      },
    ],
  },
  protecao: {
    par: [
      { titulo: 'Arte protegida', texto: 'Uma película de vinil cuida da imagem por mais tempo.' },
      { titulo: 'MDF resinado', texto: 'Bordas e verso ganham resina, que ajuda contra a umidade.' },
    ],
    cola: [
      { titulo: 'Arte protegida', texto: 'Uma película de vinil cuida da imagem por mais tempo.' },
      { titulo: 'MDF resinado', texto: 'Bordas e verso ganham resina, que ajuda contra a umidade.' },
    ],
  },
  apoios: {
    par: [
      { titulo: 'De pé na mesa', texto: 'O apoio encaixa por baixo e fica escondido atrás da placa.' },
      { titulo: 'Firme na parede', texto: 'O suporte entra no recorte do verso. De frente, só a arte.' },
    ],
    cola: [
      { titulo: 'Sem furar a parede', texto: 'Já vem com fita 3M no verso. É só limpar, colar e pronto.' },
      { titulo: 'Quer os apoios?', texto: 'Eles vêm na versão mesa e parede, junto com a placa.' },
    ],
  },
  efeito3d: {
    par: [
      { titulo: 'Salta da placa', texto: 'Um detalhe da arte é recortado à parte e fica à frente dela.' },
      { titulo: 'Veja na sua', texto: 'Ligue o Efeito 3D aqui em cima e gire a placa.' },
    ],
    cola: [
      { titulo: 'Salta da placa', texto: 'Um detalhe da arte é recortado à parte e fica à frente dela.' },
      { titulo: 'Veja na sua', texto: 'Ligue o Efeito 3D aqui em cima e gire a placa.' },
    ],
  },
};
