export type Sentimento = 'calma' | 'fe' | 'coragem' | 'alegria' | 'natureza' | 'amor';
/** O que se escolhe no alto da galeria: um sentimento, tudo ou só os kits. */
export type Categoria = Sentimento | 'todas' | 'kits';

export interface Arte {
  id: string;
  frase: string;
  /** o principal: dá a cor da parede */
  sentimento: Sentimento;
  /** os outros temas em que ela também aparece */
  tambem?: Sentimento[];
  /** true = arte da Positivarte; false = arte de teste */
  real: boolean;
  deitada: boolean;
  /** sem situação = no ar. Pausada e arquivada saem da loja, mas os pedidos antigos continuam achando a peça */
  situacao?: Situacao;
  /** cadastrada pelo painel ou pela skill: já nasce com os arquivos de produção */
  cadastrada?: boolean;
  /** tem a arte grande guardada para imprimir */
  alta?: boolean;
}

export type Situacao = 'no-ar' | 'pausada' | 'arquivada';

/** O que se edita numa peça que já existe. */
export interface MudancaNaPeca {
  frase?: string;
  sentimento?: Sentimento;
  tambem?: Sentimento[];
  real?: boolean;
  situacao?: Situacao;
  acabamentos?: Acabamento[];
}

export interface Catalogo {
  pecas: Arte[];
  mudancas: Record<string, MudancaNaPeca>;
}

export interface Kit {
  id: string;
  nome: string;
  descricao?: string;
  sentimento: Sentimento;
  real: boolean;
  artes: string[];
}

/** par = com os suportes, fica na mesa e na parede. cola = fininha, só com fita. */
export type Versao = 'par' | 'cola';
/** de que é feito o detalhe do efeito 3D, nas peças em que ele pode ser de acrílico */
export type Acabamento = 'mdf' | 'adesivado' | 'transparente' | 'prata' | 'dourado';
export type Letra = 'mao' | 'del';
export type Vista = 'kit' | 'mesa' | 'parede' | 'verso' | 'caixa';
/** Cenários em que a placa pode estar. O verso não é um cenário: ele acontece na mesa ou na parede. */
export type Cenario = Exclude<Vista, 'verso'>;

/** Tudo o que o cliente decide sobre uma placa ou um kit. */
export interface Escolha {
  id: string;
  versao: Versao;
  /** false = a frase não vai (a versão só colar não tem verso para gravar) */
  comFrase: boolean;
  frase: string;
  letra: Letra;
  caixa: boolean;
  efeito3d: boolean;
  /** só nas peças em que o efeito 3D pode ser de acrílico */
  acabamento?: Acabamento;
  kit?: string;
  /** frases do kit, uma por placa */
  frases?: Record<string, string>;
}

/** A peça aberta na tela: a escolha e mais onde a pessoa está nela. */
export interface PecaAberta extends Escolha {
  frases: Record<string, string>;
  etapa: number;
  vista: Vista;
}

export interface ItemDaSacola extends Escolha {
  quantidade: number;
}

/** Por onde o pedido passa na oficina, em ordem. */
export type EtapaDoPedido = 'novo' | 'producao' | 'embalar' | 'postar' | 'enviado' | 'entregue';
export type Pagamento = 'pix' | 'cartao';

export interface Entrega {
  nome: string;
  email: string;
  cep: string;
  rua: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
}

export interface Pedido {
  numero: number;
  itens: ItemDaSacola[];
  entrega: Entrega;
  /** id em src/dados/envio.ts */
  envio: string;
  pagamento: Pagamento;
  /** em reais, como foi cobrado: mudar o preço da loja depois não muda o pedido */
  valores: { produtos: number; desconto: number; frete: number; total: number };
  /** a última é a etapa de agora. em = quando entrou nela, em milissegundos */
  historico: { etapa: EtapaDoPedido; em: number }[];
  rastreio: string;
  /** posto pelo botão de exemplos do painel: não é compra de quem usa este aparelho */
  exemplo?: true;
}

export interface Filtro {
  categoria: Categoria;
  busca: string;
  /** só as artes reais, sem as de teste */
  soReais: boolean;
  soFavoritas: boolean;
  /** uma placa por vez, grande */
  umaPorVez: boolean;
}

/** x, y, largura e altura, em % da placa */
export type Caixa = [number, number, number, number];

/** Peça impressa aberta e dobrada à mão: as asas sobem a partir do corpo, que fica reto. */
export interface Dobra {
  /** o meio da peça aberta, em % da placa */
  centro: [number, number];
  /** a peça aberta, em mm: é o tamanho do corte */
  largura: number;
  altura: number;
  /** em graus: quanto ela está girada na placa e quanto cada asa levanta */
  giro: number;
  angulo: number;
}

/** Detalhe recortado que flutua à frente da placa. Medidas em % da placa. */
export interface Relevo {
  nome: string;
  /** sem material = recorte em MDF de 3 mm. fina = adesivado em acetato, de menos de 1 mm, com os mesmos calços. A receita de cada um: docs/materiais.md */
  material?: 'acrilico' | 'fina';
  /** como o detalhe pode vir nesta peça, com o acrílico e às vezes o MDF. O primeiro é o de fábrica; com um só, não há o que escolher */
  acabamentos?: Acabamento[];
  /** acrílico gravado: o recorte é a gravação a laser, e não a forma da chapa */
  gravado?: boolean;
  /** cor da gravação. Sem ela, é branca e fosca; escura = o laser tirou o espelho do fundo, e aparece a sombra de trás */
  tintaDaGravacao?: string;
  /** só no acetato. O contorno passa a ser o da peça aberta; -m são as asas e -c o corpo */
  dobra?: Dobra;
  /** o corte: viewBox e um path por peça solta, com os furos dela */
  contorno?: { quadro: string; pecas: string[] };
  lugar: Caixa;
  sombra: Caixa;
  /** fatias do recorte [x, topo, altura], para a lateral ficar maciça de perfil */
  fatias: [number, number, number][];
  /** calços de acrílico [x, y, diâmetro] */
  calcos: [number, number, number][];
}

export type Ponto = [number, number];
export type Vetor = [number, number, number];
export type Cor = [number, number, number];

/** Posição da placa. O movimento leva a pose atual até a pose alvo, como uma mola. Ângulos em graus. */
export interface Pose {
  giro: number;
  inclinacao: number;
  camera: number;
  /** 0 a 1: quanto a placa está na parede */
  parede: number;
  /** 0 a 1: quanto o detalhe em relevo já subiu */
  relevo: number;
  /** ângulo de visão da cena, com a placa presa na parede */
  visao: number;
}
