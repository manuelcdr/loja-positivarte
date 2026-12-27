import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ARTES, arquivoDaArte, existeArte, imagemDa } from '../../src/dados/artes';
import { KITS } from '../../src/dados/kits';
import { RELEVOS } from '../../src/dados/relevos';

// pega o erro mais comum ao cadastrar uma peça: esquecer um arquivo ou repetir um id
describe('catálogo', () => {
  it('não repete id', () => {
    expect(new Set(ARTES.map((a) => a.id)).size).toBe(ARTES.length);
  });
  it.each(ARTES.map((a) => [a.id, a] as const))('%s tem a imagem', (_, arte) => {
    expect(existsSync('public/' + imagemDa(arte))).toBe(true);
  });
  it.each(Object.keys(RELEVOS))('relevo de %s tem todas as folhas', (id) => {
    const doEspelho = RELEVOS[id].acabamentos?.includes('transparente') ? ['-e'] : [];
    const daDobra = RELEVOS[id].dobra ? ['-c'] : [];
    for (const folha of ['-b', '-m', '-s', '-a', ...doEspelho, ...daDobra])
      expect(existsSync(`public/artes/${id}${folha}.webp`)).toBe(true);
  });
  it('peça com arte grande tem os arquivos de impressão', () => {
    for (const { id } of ARTES.filter((a) => a.alta))
      for (const folha of RELEVOS[id] ? ['-alta', '-alta-b'] : ['-alta'])
        expect(existsSync('public/' + arquivoDaArte(id, folha)), id + folha).toBe(true);
  });
  it('acrílico tem o contorno do corte e ao menos um acabamento', () => {
    for (const relevo of Object.values(RELEVOS))
      if (relevo.material == 'acrilico') {
        expect(relevo.contorno?.pecas.length).toBeGreaterThan(0);
        for (const peca of relevo.contorno!.pecas) expect(peca).toMatch(/^M.+Z$/);
        expect(relevo.acabamentos?.length).toBeGreaterThan(0);
      }
  });
  it.each(KITS.map((k) => [k.nome, k] as const))('kit %s só tem artes que existem', (_, kit) => {
    expect(kit.artes.every(existeArte)).toBe(true);
  });
});
