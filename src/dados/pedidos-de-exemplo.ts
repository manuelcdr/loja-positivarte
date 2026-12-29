import type { Entrega, Escolha, EtapaDoPedido, ItemDaSacola, Pagamento } from '../tipos';

/** Pessoas e endereços inventados. */
export const ENTREGA_DE_EXEMPLO: Entrega = {
  nome: 'Ana Exemplo',
  email: 'ana@exemplo.com',
  recebe: '',
  // inventado, só passa na conta dos números
  cpf: '111.444.777-35',
  telefone: '',
  cep: '00000-000',
  rua: 'Rua das Placas',
  numero: '10',
  complemento: '',
  bairro: 'Centro',
  cidade: 'Cidade Exemplo',
  uf: 'SP',
};

const item = (id: string, mudancas: Partial<Escolha> = {}, quantidade = 1): ItemDaSacola => ({
  id,
  versao: 'par',
  comFrase: !!mudancas.frase,
  frase: '',
  letra: 'mao',
  caixa: false,
  efeito3d: false,
  ...mudancas,
  quantidade,
});

interface Exemplo {
  nome: string;
  itens: ItemDaSacola[];
  envio: string;
  pagamento: Pagamento;
  /** até onde já andou */
  etapa: EtapaDoPedido;
  horasAtras: number;
}

export const PEDIDOS_DE_EXEMPLO: Exemplo[] = [
  {
    nome: 'Caio Exemplo',
    itens: [item('coragem', { caixa: true, frase: 'Vai com medo mesmo' })],
    envio: 'economico',
    pagamento: 'cartao',
    etapa: 'enviado',
    horasAtras: 120,
  },
  {
    nome: 'Bia Exemplo',
    itens: [item('amo', { efeito3d: true, acabamento: 'dourado', frase: 'Para o meu amor', letra: 'del' })],
    envio: 'rapido',
    pagamento: 'pix',
    etapa: 'postar',
    horasAtras: 50,
  },
  {
    nome: 'Davi Exemplo',
    itens: [item('somos', { efeito3d: true, acabamento: 'mdf' }, 2), item('leve', { versao: 'cola' })],
    envio: 'economico',
    pagamento: 'pix',
    etapa: 'producao',
    horasAtras: 26,
  },
  {
    nome: 'Ana Exemplo',
    itens: [item('sonho', { efeito3d: true, acabamento: 'prata', frase: 'Nunca pare de sonhar' })],
    envio: 'rapido',
    pagamento: 'pix',
    etapa: 'novo',
    horasAtras: 1,
  },
];
