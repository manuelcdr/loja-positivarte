import catalogo from './catalogo.json';
import { montaCatalogo } from '../regras/catalogo';
import type { Arte, Catalogo } from '../tipos';

/**
 * As placas. A ordem na galeria é sorteada a cada visita (src/regras/mural.ts).
 * id = nome do arquivo em public/artes. real = arte da Positivarte (false = arte de teste). deitada = 21 x 14,8 cm.
 */
const DO_CODIGO: Arte[] = [
  { id: 'coragem', frase: 'Coragem é agir com o coração', sentimento: 'coragem', real: true, deitada: false },
  { id: 'lar', frase: 'Lar é onde a gente se abraça', sentimento: 'amor', real: false, deitada: false },
  { id: 'el-beijaflor', frase: 'Reino animal', sentimento: 'coragem', real: true, deitada: false },
  { id: 'somos', frase: 'Somos instantes', sentimento: 'calma', real: true, deitada: false },
  { id: 'h-devagar', frase: 'Devagar também chega', sentimento: 'calma', real: false, deitada: true },
  { id: 'florescer', frase: 'Floresça no seu tempo', sentimento: 'natureza', real: false, deitada: false },
  {
    id: 'caminhar',
    frase: 'Caminhar devagarinho com flores no caminho',
    sentimento: 'natureza',
    real: true,
    deitada: false,
  },
  { id: 'respira', frase: 'Respira. Vai dar tempo', sentimento: 'calma', real: false, deitada: false },
  { id: 'el-sol', frase: 'Reino espiritual', sentimento: 'fe', real: true, deitada: false },
  {
    id: 'sorrir',
    frase: 'Sorrir não gasta eletricidade e gera muito mais luz',
    sentimento: 'alegria',
    real: true,
    deitada: false,
  },
  { id: 'danca', frase: 'Dança na cozinha', sentimento: 'alegria', real: false, deitada: false },
  { id: 'h-mundo', frase: 'O mundo é grande. Vai ver', sentimento: 'coragem', real: false, deitada: true },
  {
    id: 'sonho',
    frase: 'Eu sonho alto pois a minha fé alcança',
    sentimento: 'fe',
    real: true,
    deitada: false,
  },
  { id: 'guia', frase: 'Deus me guia em cada passo', sentimento: 'fe', real: false, deitada: false },
  { id: 'el-folha', frase: 'Reino vegetal', sentimento: 'natureza', real: true, deitada: false },
  { id: 'alma', frase: 'Alma se desenvolve com calma', sentimento: 'calma', real: true, deitada: false },
  { id: 'medo', frase: 'Vai com medo mesmo', sentimento: 'coragem', real: false, deitada: false },
  {
    id: 'coisas',
    frase: 'Coisas boas acontecem o tempo todo',
    sentimento: 'alegria',
    real: true,
    deitada: false,
  },
  { id: 'h-casa', frase: 'Nesta casa mora amor', sentimento: 'amor', real: false, deitada: true },
  { id: 'el-gotas', frase: 'Reino mineral', sentimento: 'calma', real: true, deitada: false },
  { id: 'familia', frase: 'Família, meu lugar favorito', sentimento: 'amor', real: false, deitada: false },
  { id: 'preserve', frase: 'Preserve sua natureza', sentimento: 'natureza', real: true, deitada: false },
  { id: 'chuva', frase: 'Depois da chuva, flor', sentimento: 'natureza', real: false, deitada: false },
  { id: 'deus', frase: 'Deus é uma frequência. Sintonize', sentimento: 'fe', real: true, deitada: false },
  { id: 'silencio', frase: 'O silêncio também abraça', sentimento: 'calma', real: false, deitada: false },
  { id: 'h-alegria', frase: 'Hoje eu escolho a alegria', sentimento: 'alegria', real: false, deitada: true },
  { id: 'riso', frase: 'Rir junto é remédio', sentimento: 'alegria', real: false, deitada: false },
  { id: 'gratidao', frase: 'Gratidão por mais um dia', sentimento: 'fe', real: false, deitada: false },
  { id: 'comeca', frase: 'Começa pequeno, mas começa', sentimento: 'coragem', real: false, deitada: false },
  { id: 'juntos', frase: 'Juntos é melhor', sentimento: 'amor', real: false, deitada: false },
  { id: 'mato', frase: 'Cheiro de mato, alma em paz', sentimento: 'natureza', real: false, deitada: false },
  { id: 'mare', frase: 'Tudo tem sua maré', sentimento: 'calma', real: false, deitada: false },
  { id: 'h-noite', frase: 'Boa noite, preocupação', sentimento: 'calma', real: false, deitada: true },
  { id: 'festa', frase: 'Hoje é dia de ser feliz', sentimento: 'alegria', real: false, deitada: false },
  { id: 'semear', frase: 'Fé é semear sem ver a chuva', sentimento: 'fe', real: false, deitada: false },
  {
    id: 'forte',
    frase: 'Você já foi mais forte do que pensa',
    sentimento: 'coragem',
    real: false,
    deitada: false,
  },
  { id: 'amo', frase: 'Te amo daqui até a lua', sentimento: 'amor', real: false, deitada: false },
  { id: 'terra', frase: 'Pé na terra, olhos no céu', sentimento: 'natureza', real: false, deitada: false },
  { id: 'pausa', frase: 'Pausa também é caminho', sentimento: 'calma', real: false, deitada: false },
  {
    id: 'h-flor',
    frase: 'Flor não se compara, floresce',
    sentimento: 'natureza',
    real: false,
    deitada: true,
  },
  { id: 'sol', frase: 'Bom dia, sol!', sentimento: 'alegria', real: false, deitada: false },
  { id: 'luzfe', frase: 'Onde há fé há luz', sentimento: 'fe', real: false, deitada: false },
  { id: 'voa', frase: 'Abre as asas', sentimento: 'coragem', real: false, deitada: false },
  { id: 'mae', frase: 'Colo de mãe cura tudo', sentimento: 'amor', real: false, deitada: false },
  { id: 'onda', frase: 'Seja onda, seja mar', sentimento: 'natureza', real: false, deitada: false },
  { id: 'leve', frase: 'Leva a vida leve', sentimento: 'calma', real: false, deitada: false },
  { id: 'h-dia', frase: 'Obrigado, Deus, por este dia', sentimento: 'fe', real: false, deitada: true },
  { id: 'bobo', frase: 'Seja bobo. Seja feliz', sentimento: 'alegria', real: false, deitada: false },
  { id: 'amem', frase: 'Que assim seja. Amém', sentimento: 'fe', real: false, deitada: false },
  { id: 'raiz', frase: 'Raiz firme, sonho alto', sentimento: 'coragem', real: false, deitada: false },
  { id: 'entra', frase: 'Entra, a casa é sua', sentimento: 'amor', real: false, deitada: false },
  { id: 'cha', frase: 'Um chá, um respiro, um recomeço', sentimento: 'calma', real: false, deitada: false },
  { id: 'cor', frase: 'Põe cor no seu dia', sentimento: 'alegria', real: false, deitada: false },
  { id: 'h-mesa', frase: 'Sempre cabe mais um', sentimento: 'amor', real: false, deitada: true },
  { id: 'confia', frase: 'Confia e vai', sentimento: 'fe', real: false, deitada: false },
  { id: 'passo', frase: 'Um passo de cada vez', sentimento: 'coragem', real: false, deitada: false },
  { id: 'agora', frase: 'Mora no agora', sentimento: 'calma', real: false, deitada: false },
  { id: 'cuidado', frase: 'Sou cuidado por Deus', sentimento: 'fe', real: false, deitada: false },
  { id: 'tenta', frase: 'Tenta outra vez, do seu jeito', sentimento: 'coragem', real: false, deitada: false },
  { id: 'descansa', frase: 'Descansar faz parte', sentimento: 'calma', real: false, deitada: false },
  { id: 'promessa', frase: 'O melhor está a caminho', sentimento: 'fe', real: false, deitada: false },
  { id: 'luz', frase: 'Seja sua própria luz', sentimento: 'coragem', real: false, deitada: false },
];

/** As de cima, mais as cadastradas depois (catalogo.json), com as edições. */
export const ARTES: Arte[] = montaCatalogo(DO_CODIGO, catalogo as Catalogo);

export const OUTRAS_PALAVRAS: Record<string, string> = {
  'el-sol': 'sol espiritual luz',
  'el-beijaflor': 'beija-flor beija flor pássaro',
  'el-folha': 'planta folha',
  'el-gotas': 'água gotas chuva',
}; // outras palavras que acham a placa na busca

/** Os testes de relevo deste aparelho. Ficam fora de ARTES para nunca aparecerem na loja: só abrem pelo endereço. */
export const TESTES: Arte[] = [];

export const existeArte = (id: string) => [...ARTES, ...TESTES].some((a) => a.id == id);

/** A arte com esse id. Para um id que veio de fora (endereço, memória), confira antes com existeArte. */
export const arteDe = (id: string) => (ARTES.find((a) => a.id == id) ?? TESTES.find((a) => a.id == id))!;

/** Endereços das imagens que não são arquivos do site: as peças cadastradas só neste aparelho. */
export const ENDERECOS: Record<string, string> = {};

/** A imagem da peça ou uma das folhas do relevo (-b, -m, -s, -a). */
export const arquivoDaArte = (id: string, folha = '') =>
  // a de impressão é grande e vai em JPG; o resto, em WebP
  ENDERECOS[id + folha] ?? `artes/${id}${folha}.${folha.startsWith('-alta') ? 'jpg' : 'webp'}`;

export const imagemDa = (a: Arte) => arquivoDaArte(a.id);
