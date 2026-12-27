import { ARTES, OUTRAS_PALAVRAS, arteDe } from '../dados/artes';
import { KITS } from '../dados/kits';
import { aVenda, temasDa } from './catalogo';
import type { Filtro, Sentimento } from '../tipos';

const semAcento = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export const artesVisiveis = (filtro: Filtro, favoritas: string[]) =>
  ARTES.filter(
    (arte) =>
      aVenda(arte) &&
      (!filtro.soReais || arte.real) &&
      (!filtro.soFavoritas || favoritas.includes(arte.id)) &&
      (filtro.categoria == 'todas' || temasDa(arte).includes(filtro.categoria as Sentimento)) &&
      semAcento(arte.frase + ' ' + (OUTRAS_PALAVRAS[arte.id] || '')).includes(semAcento(filtro.busca.trim())),
  );

export const kitsVisiveis = (filtro: Filtro) =>
  filtro.soFavoritas
    ? []
    : KITS.filter(
        (kit) =>
          kit.artes.every((i) => aVenda(arteDe(i))) &&
          (!filtro.soReais || kit.real) &&
          (['todas', 'kits'].includes(filtro.categoria) || kit.sentimento == filtro.categoria) &&
          semAcento(
            kit.nome +
              ' kit ' +
              kit.artes.map((i) => arteDe(i).frase + ' ' + (OUTRAS_PALAVRAS[i] || '')).join(' '),
          ).includes(semAcento(filtro.busca.trim())),
      );
