import type { Envio } from '../tipos';

/**
 * PROVISÓRIO: preços por região, até ligar o Melhor Envio. Em reais, para um pacote de até PESO_DA_FAIXA.
 * ceps = com que números o CEP da região começa.
 */
export const REGIOES: {
  nome: string;
  ceps: string;
  economico: number;
  rapido: number;
  dias: [string, string];
}[] = [
  { nome: 'São Paulo', ceps: '01', economico: 18, rapido: 32, dias: ['6 a 9', '2 a 4'] },
  { nome: 'Sudeste', ceps: '23', economico: 24, rapido: 41, dias: ['7 a 10', '3 a 5'] },
  { nome: 'Sul', ceps: '89', economico: 26, rapido: 45, dias: ['7 a 11', '3 a 5'] },
  { nome: 'Centro-Oeste e Tocantins', ceps: '7', economico: 30, rapido: 54, dias: ['8 a 12', '4 a 6'] },
  { nome: 'Nordeste e Norte', ceps: '456', economico: 36, rapido: 68, dias: ['10 a 16', '5 a 8'] },
];

/** PROVISÓRIO: em gramas, já com a parte de cada uma na embalagem. Pese as de verdade antes de abrir. */
export const PESO = { par: 260, cola: 110, caixa: 180, embalagem: 150 };
export const PESO_DA_FAIXA = 1000;
export const POR_FAIXA_A_MAIS = 6;
/** PROVISÓRIO: em cm, a embalagem de uma até três placas. Cada três placas a mais, mais uma altura. */
export const PACOTE = { largura: 20, altura: 6, comprimento: 26, placas: 3 };

/** PROVISÓRIO: em dias úteis, da confirmação do pagamento até postar. */
export const DIAS_DE_PRODUCAO = 5;

/** CEP de onde os pedidos saem. Só o Melhor Envio usa. */
export const CEP_DE_ORIGEM = '01001-000';

export const linkDeRastreio = (codigo: string) =>
  'https://rastreamento.correios.com.br/app/index.php?objetos=' + encodeURIComponent(codigo);

const ENVIO_ANTIGO: Record<string, Envio> = {
  economico: { id: 'economico', nome: 'Econômico', prazo: '6 a 9 dias úteis depois de postado', preco: 18 },
  rapido: { id: 'rapido', nome: 'Rápido', prazo: '2 a 4 dias úteis depois de postado', preco: 32 },
};

/** Os pedidos feitos no aparelho antes do frete por CEP guardavam só o nome do envio. */
export const envioGuardado = (envio: Envio | string): Envio =>
  typeof envio == 'string' ? (ENVIO_ANTIGO[envio] ?? ENVIO_ANTIGO.economico) : envio;
