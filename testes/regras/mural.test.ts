import { describe, expect, it } from 'vitest';
import { ARTES } from '../../src/dados/artes';
import { RELEVOS } from '../../src/dados/relevos';
import { sorteiaMural } from '../../src/regras/mural';

/** Sorteio que se repete igual a cada semente. */
const semente = (n: number) => () => {
  n = (n * 16807) % 2147483647;
  return n / 2147483647;
};
const murais = Array.from({ length: 200 }, (_, i) => sorteiaMural(ARTES, RELEVOS, semente(i + 1)));

describe('mural sorteado', () => {
  it('tem todas as placas, uma vez cada', () => {
    const todas = ARTES.map((a) => a.id).sort();
    for (const m of murais) expect([...m.ordem].sort()).toEqual(todas);
  });
  it('muda a ordem e as placas em 3D de uma visita para outra', () => {
    expect(new Set(murais.map((m) => m.ordem.join())).size).toBe(murais.length);
    expect(new Set(murais.map((m) => [...m.com3d.keys()].sort().join())).size).toBe(murais.length);
  });
  it('mistura: sempre há com e sem efeito nas 5 primeiras, e nunca mais de 4 seguidas com ele', () => {
    for (const { ordem, com3d } of murais) {
      const tem = ordem.map((id) => com3d.has(id));
      expect(tem.slice(0, 5)).toContain(true);
      expect(tem.slice(0, 5)).toContain(false);
      expect(tem.map((x) => (x ? 'x' : '-')).join('')).not.toContain('xxxxx');
    }
  });
  it('só mostra em 3D placa que tem relevo, com um acabamento que ela aceita', () => {
    for (const { com3d } of murais)
      for (const [id, acabamento] of com3d) {
        expect(RELEVOS[id]).toBeTruthy();
        if (RELEVOS[id].acabamentos) expect(RELEVOS[id].acabamentos).toContain(acabamento);
        else expect(acabamento).toBeUndefined();
      }
  });
  it('não encosta uma horizontal na outra', () => {
    const deitada = new Set(ARTES.filter((a) => a.deitada).map((a) => a.id));
    for (const { ordem } of murais)
      ordem.forEach((id, i) => expect(deitada.has(id) && deitada.has(ordem[i + 1])).toBe(false));
  });
});
