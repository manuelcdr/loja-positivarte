import type { Kit } from '../tipos';

export const KITS: Kit[] = [
  {
    id: 'elementos',
    nome: 'Quatro reinos',
    descricao: 'mineral, vegetal, animal e espiritual',
    sentimento: 'natureza',
    real: true,
    artes: ['el-sol', 'el-beijaflor', 'el-folha', 'el-gotas'],
  },
  { id: 'casa', nome: 'Casa cheia', sentimento: 'amor', real: false, artes: ['lar', 'familia', 'entra'] },
  { id: 'manha', nome: 'Manhã boa', sentimento: 'alegria', real: false, artes: ['sol', 'danca', 'festa'] },
];

export const existeKit = (id: string) => KITS.some((k) => k.id == id);

export const kitDe = (id: string) => KITS.find((k) => k.id == id)!;
