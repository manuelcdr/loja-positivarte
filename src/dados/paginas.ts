import { EMPRESA } from './empresa';
import { DIAS_DE_PRODUCAO } from './envio';

export interface Pagina {
  /** o que vem depois do # no endereço */
  id: string;
  titulo: string;
  partes: { titulo?: string; textos: string[] }[];
}

/**
 * RASCUNHOS. Seguem o que a lei pede para loja na internet (Código de Defesa do Consumidor, decreto do comércio
 * eletrônico e LGPD), mas quem responde por eles é a loja: leia, ajuste e, se puder, mostre a um advogado antes de abrir.
 */
export const PAGINAS: Pagina[] = [
  {
    id: 'contato',
    titulo: 'Contato',
    partes: [
      {
        textos: [
          'Dúvida sobre uma placa, um pedido ou um presente? Fale com a gente.',
          `E-mail: ${EMPRESA.email}`,
          `WhatsApp: ${EMPRESA.whatsapp}`,
          `Atendimento: ${EMPRESA.horario}`,
          'Se for sobre um pedido, conte o número dele. Está no e-mail da compra e em Minha conta.',
        ],
      },
    ],
  },
  {
    id: 'entrega',
    titulo: 'Entrega',
    partes: [
      {
        titulo: 'Feita para você',
        textos: [
          `Cada placa é feita depois da compra. Ela fica pronta e é postada em até ${DIAS_DE_PRODUCAO} dias úteis depois que o pagamento é confirmado.`,
          'O prazo da entrega aparece ao finalizar a compra e conta a partir da postagem.',
        ],
      },
      {
        titulo: 'Acompanhe',
        textos: [
          'Você recebe um link para ver cada passo do pedido. Quando ele é postado, o código de rastreio aparece ali.',
          'Se ninguém estiver em casa, a transportadora costuma tentar de novo. Se a placa voltar para nós, entramos em contato para combinar outro envio.',
        ],
      },
    ],
  },
  {
    id: 'trocas',
    titulo: 'Trocas e devoluções',
    partes: [
      {
        titulo: 'Mudou de ideia',
        textos: [
          'Você pode desistir da compra em até 7 dias depois de receber, sem precisar explicar. Escreva para nós e mandamos como devolver, sem custo.',
          'Devolvemos tudo o que você pagou, com o frete, pelo mesmo meio de pagamento.',
          'Guarde a placa como chegou, sem colar na parede. A fita 3M não sai sem marcar.',
        ],
      },
      {
        titulo: 'Chegou com defeito ou quebrada',
        textos: [
          'Mande uma foto assim que puder, em até 90 dias depois de receber. Fazemos outra placa ou devolvemos o valor, como você preferir, sem custo.',
        ],
      },
      {
        titulo: 'A frase no verso',
        textos: [
          'Ela é gravada do jeito que você escreveu. Confira antes de finalizar. Se o erro for nosso, fazemos outra placa.',
          'Percebeu um engano logo depois de comprar? Escreva rápido: se a placa ainda não entrou em produção, dá para corrigir.',
        ],
      },
    ],
  },
  {
    id: 'privacidade',
    titulo: 'Privacidade',
    partes: [
      {
        titulo: 'O que pedimos e por quê',
        textos: [
          'Nome, endereço e contato, para fazer a placa chegar e avisar como está o pedido. CPF, porque a nota fiscal pede. O celular é opcional.',
          'A frase do verso é usada só para gravar a sua placa.',
          'Os dados do cartão são digitados na página do Mercado Pago. Eles não passam por nós.',
        ],
      },
      {
        titulo: 'Com quem dividimos',
        textos: [
          'Só com quem participa do pedido: o Mercado Pago para receber, a transportadora para entregar, o serviço que envia os e-mails, os servidores onde a loja funciona e a Receita, na nota fiscal. Alguns desses serviços guardam dados fora do Brasil.',
          'Não vendemos seus dados e não mandamos propaganda sem você pedir.',
        ],
      },
      {
        titulo: 'O que fica no seu aparelho',
        textos: [
          'A sacola, as favoritas, os links dos seus pedidos e, se você marcar, os dados da entrega. Não usamos cookies de propaganda. Em Minha conta dá para apagar.',
        ],
      },
      {
        titulo: 'Por quanto tempo',
        textos: [
          'Guardamos os dados do pedido pelo tempo que a lei pede para notas fiscais, 5 anos. Depois, apagamos.',
          `Você pode pedir para ver, corrigir ou apagar o que temos sobre você. Escreva para ${EMPRESA.email}.`,
        ],
      },
    ],
  },
];
