import type { Categoria } from '../tipos';

export const SENTIMENTOS: Record<Categoria, [nome: string, cor: string]> = {
  todas: ['Todas', '#ebd3a8'],
  kits: ['Kits', '#e8c894'],
  calma: ['Calma', '#c3dadb'],
  fe: ['Fé', '#d9cdea'],
  coragem: ['Coragem', '#f3bfa5'],
  alegria: ['Alegria', '#ffd978'],
  natureza: ['Natureza', '#c6d6a8'],
  amor: ['Amor', '#f4c0c8'],
};
