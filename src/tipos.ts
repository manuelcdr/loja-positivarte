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
  /** é só um teste de relevo da peça com este id: existe neste aparelho, e fora do mural, da busca e da sacola */
  testeDe?: string;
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

/** Uma ideia de relevo para uma peça que já existe, escolhida na arte dela. Só deste aparelho. */
export interface TesteDeRelevo {
  id: string;
  /** a peça */
  de: string;
  relevo: Relevo;
  folhas: string[];
  avisos: string[];
  /** de que ele vai ser, se for para a loja */
  acabamentos: Acabamento[];
  /** o escolhido: vai no próximo pacote */
  vai?: boolean;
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
/** de que é feito o detalhe do efeito 3D */
export type Acabamento = 'mdf' | 'acetato' | 'adesivado' | 'transparente' | 'prata' | 'dourado';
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
  /** de que é o relevo. Itens antigos podem não ter: valem como a peça foi cadastrada */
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

/** Quanto custa cada parte, em reais. Num kit, par, cola e efeito3d são das placas todas; a frase é cada uma. */
export interface Precos {
  par: number;
  cola: number;
  frase: number;
  /** uma por item, também no kit. Nunca tem desconto */
  caixa: number;
  efeito3d: number;
}
/** Desconto por quantidade: a partir de tantas placas, tantos por cento. */
export type Faixa = [aPartirDe: number, porcento: number];
/** Só o que foge do padrão. desconto em %: vale o maior entre ele e o da quantidade; 0 = nunca tem desconto. */
export type PrecoProprio = Partial<Precos> & { desconto?: number };

export interface TabelaDePrecos {
  padrao: Precos;
  /** da menor para a maior. Vazia = sem desconto por quantidade */
  faixas: Faixa[];
  /** desconto para quem paga com Pix, em %. Vem depois dos outros, sobre tudo menos o frete. 0 = não tem */
  pix: number;
  /** pelo endereço da peça: placa-sonho, kit-elementos */
  proprios: Record<string, PrecoProprio>;
}

/** O que a oficina pode não ter. O MDF não entra: sem ele não há placa. */
export type Material = 'dourado' | 'prata' | 'transparente' | 'acetato';

/** O que o dono escolheu para o relevo de uma peça. O que falta vale como no cadastro. */
export interface AjusteDoRelevo {
  /** o primeiro é o que a loja mostra */
  acabamentos?: Acabamento[];
  aprovado?: boolean;
}

/** O que o dono muda no painel, sem mexer no código. */
export interface Ajustes {
  precos: TabelaDePrecos;
  emFalta: Material[];
  /** pelo id da peça */
  relevos: Record<string, AjusteDoRelevo>;
}

export interface Cupom {
  /** o que a pessoa escreve na compra, em letras maiúsculas: VOLTA10 */
  codigo: string;
  tipo: 'porcento' | 'reais' | 'frete';
  /** em % ou em reais. No frete grátis, 0 */
  valor: number;
  /** quanto precisa ter em placas, em reais, sem os descontos. 0 = qualquer compra */
  minimo: number;
  /** o último dia em que vale, como 2027-01-31. Vazio = não vence */
  ate: string;
  /** quantos pedidos podem usar. 0 = sem limite */
  limite: number;
  umPorPessoa: boolean;
  /** true = soma com o desconto da peça ou da quantidade; false = vale o maior */
  soma: boolean;
  ligado: boolean;
}
export type CupomNoPainel = Cupom & { usos: number };

/** Por onde o pedido passa na oficina, em ordem. */
export type EtapaDoPedido = 'novo' | 'producao' | 'embalar' | 'postar' | 'enviado' | 'entregue';
export type Pagamento = 'pix' | 'cartao';

export interface Entrega {
  nome: string;
  email: string;
  /** quem recebe, se não for quem comprou. A nota sai sempre no nome de quem comprou */
  recebe: string;
  /** a nota fiscal pede */
  cpf: string;
  telefone: string;
  cep: string;
  rua: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
}

/** Uma opção de envio, como foi mostrada na compra. */
export interface Envio {
  id: string;
  nome: string;
  prazo: string;
  /** em reais */
  preco: number;
}

export type SituacaoDoPagamento = 'aguardando' | 'pago' | 'cancelado' | 'devolvido';
export type TipoDeAviso = 'recebido' | 'pago' | 'enviado' | 'cancelado';

export interface ValoresDoPedido {
  /** sem o desconto */
  produtos: number;
  desconto: number;
  frete: number;
  total: number;
  /** quanto ele tirou, em reais. noFrete = tirou do frete, não das placas */
  cupom?: { codigo: string; valor: number; noFrete?: true };
  /** quanto custou um de cada item, na ordem deles. Os pedidos antigos não têm */
  cada?: number[];
  /** o desconto do Pix no dia da compra, em %: quem troca o jeito de pagar depois continua com ele */
  porcentoNoPix?: number;
  /** em reais, só quando o pagamento é no Pix */
  descontoNoPix?: number;
}

export interface Pedido {
  numero: number;
  /** o que vai no link de quem comprou. Só os pedidos do servidor têm: no aparelho basta o número */
  codigo?: string;
  itens: ItemDaSacola[];
  entrega: Entrega;
  envio: Envio;
  pagamento: Pagamento;
  /** em reais, como foi cobrado: mudar o preço da loja depois não muda o pedido */
  valores: ValoresDoPedido;
  /** a última é a etapa de agora. em = quando entrou nela, em milissegundos */
  historico: { etapa: EtapaDoPedido; em: number }[];
  rastreio: string;
  /** sem ela, vale como pago: é o protótipo, onde ninguém cobra */
  situacao?: SituacaoDoPagamento;
  cobranca?: Cobranca;
  /** o número da nota fiscal, anotado no painel */
  nota?: string;
  /** os e-mails do pedido. em = quando saiu; null = ainda na fila */
  avisos?: { tipo: TipoDeAviso; em: number | null; como: string }[];
  /** comprado antes de a loja abrir */
  teste?: boolean;
  /** posto pelo botão de exemplos do painel: não é compra de quem usa este aparelho */
  exemplo?: true;
}

/** O que se sabe do pagamento, contado pelo serviço que cobra. */
export interface Cobranca {
  servico?: 'teste' | 'mercadopago';
  estado?:
    | 'recusado'
    | 'aprovado'
    | 'vencido'
    | 'cancelado'
    | 'devolvido'
    /** pagou outro valor, ou pagou depois de o pedido vencer: alguém precisa olhar */
    | 'valor-errado'
    | 'pago-depois';
  recibo?: string;
  /** outro pagamento aprovado para o mesmo pedido: é preciso devolver */
  repetido?: string;
}

/** Alguém da equipe. A oficina vê só o que precisa para fazer e postar. */
export interface Pessoa {
  nome: string;
  email: string;
  papel: 'dono' | 'oficina';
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
  /** o dono ainda não aprovou: a loja não oferece, mas os pedidos já feitos com ele continuam certos */
  emEspera?: boolean;
  /** sem material = recorte em MDF de 3 mm. fina = adesivado em acetato, de menos de 1 mm, com os mesmos calços. A receita de cada um: docs/materiais.md */
  material?: 'acrilico' | 'fina';
  /** como o detalhe vem, de cadastro. O primeiro é o que a loja mostra. Sem eles, vem só no material. O painel muda por cima */
  acabamentos?: Acabamento[];
  /** acrílico gravado: o recorte é a gravação a laser, e não a forma da chapa */
  gravado?: boolean;
  /** cor da gravação. Sem ela, é branca e fosca; escura = o laser tirou o espelho do fundo, e aparece a sombra de trás */
  tintaDaGravacao?: string;
  /** gravado e com a sombra do transparente (-s) separada da cheia (-e): pode vir transparente */
  vidro?: boolean;
  /** o que ela tem de especial, quando foge da receita. As opções ficam travadas */
  foraDoPadrao?: string;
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
