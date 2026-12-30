import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ARTES, arquivoDaArte, existeArte, imagemDa } from '../../src/dados/artes';
import { ACABAMENTOS } from '../../src/dados/acabamentos';
import { KITS } from '../../src/dados/kits';
import { RELEVOS } from '../../src/dados/relevos';
import { oQueFalta } from '../../src/regras/relevo';

// pega o erro mais comum ao cadastrar uma peça: esquecer um arquivo ou repetir um id
describe('catálogo', () => {
  it('não repete id', () => {
    expect(new Set(ARTES.map((a) => a.id)).size).toBe(ARTES.length);
  });
  it.each(ARTES.map((a) => [a.id, a] as const))('%s tem a imagem', (_, arte) => {
    expect(existsSync('public/' + imagemDa(arte))).toBe(true);
    // a foto do link, para o WhatsApp e o Google. Falta? npm run cartoes -- --so <id>
    expect(existsSync(`public/cartoes/${arte.id}.jpg`), 'cartão de ' + arte.id).toBe(true);
  });
  it.each(Object.keys(RELEVOS))('relevo de %s tem todas as folhas', (id) => {
    const doEspelho = RELEVOS[id].vidro ? ['-e'] : [];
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
  it('cada relevo segue o padrão do material dele', () => {
    for (const [id, relevo] of Object.entries(RELEVOS)) {
      const { material, acabamentos, gravado, dobra, contorno } = relevo;
      const deAcrilico = material == 'acrilico';
      for (const a of acabamentos ?? []) {
        expect(
          ACABAMENTOS.map((x) => x.id),
          id,
        ).toContain(a);
        expect(oQueFalta({ ...relevo, acabamentos: undefined }, a), id).toBeUndefined();
      }
      if (deAcrilico)
        expect(
          acabamentos!.some((a) => a != 'mdf'),
          id,
        ).toBe(true);
      if (gravado) expect(contorno, id).toBeTruthy();
      if (dobra) expect(material, id).toBe('fina');
      if (material) expect(contorno, id).toBeTruthy();
    }
  });
  it('o guia dos materiais fala de todos e aponta peças que existem', () => {
    const guia = readFileSync('docs/materiais.md', 'utf8');
    const tabela = guia.slice(guia.indexOf('## Escolha'), guia.indexOf('## O que vale'));
    for (const { id } of ACABAMENTOS) expect(tabela.toLowerCase()).toContain(id);
    const modelos = tabela
      .split('\n')
      .filter((linha) => linha.startsWith('|'))
      .slice(2)
      .flatMap((linha) => [...linha.split('|')[4].matchAll(/`(.+?)`/g)].map((m) => m[1]));
    expect(modelos.length).toBeGreaterThan(6);
    for (const id of modelos) expect(RELEVOS[id], id).toBeTruthy();
  });
  it.each(KITS.map((k) => [k.nome, k] as const))('kit %s só tem artes que existem', (_, kit) => {
    expect(kit.artes.every(existeArte)).toBe(true);
  });
});
