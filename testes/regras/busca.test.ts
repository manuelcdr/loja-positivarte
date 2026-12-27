import { describe, expect, it } from 'vitest';
import { artesVisiveis, kitsVisiveis } from '../../src/regras/busca';
import { temasDa } from '../../src/regras/catalogo';
import type { Filtro } from '../../src/tipos';

const filtro = (mudancas: Partial<Filtro> = {}): Filtro => ({
  categoria: 'todas',
  busca: '',
  soReais: false,
  soFavoritas: false,
  umaPorVez: false,
  ...mudancas,
});
const ids = (f: Filtro, favoritas: string[] = []) => artesVisiveis(f, favoritas).map((a) => a.id);

describe('busca', () => {
  it('ignora acentos e maiúsculas', () => {
    expect(ids(filtro({ busca: 'CORACAO' }))).toContain('coragem');
  });
  it('acha por outras palavras que não estão na placa', () => {
    expect(ids(filtro({ busca: 'pássaro' }))).toContain('el-beijaflor');
  });
  it('acha o kit pelo nome e pelas placas dele', () => {
    expect(kitsVisiveis(filtro({ busca: 'quatro reinos' })).map((k) => k.id)).toEqual(['elementos']);
    expect(kitsVisiveis(filtro({ busca: 'reino mineral' })).map((k) => k.id)).toEqual(['elementos']);
  });
});

describe('filtros', () => {
  it('mostra só a categoria escolhida', () => {
    const daCalma = artesVisiveis(filtro({ categoria: 'calma' }), []);
    expect(daCalma.length).toBeGreaterThan(0);
    expect(daCalma.every((a) => temasDa(a).includes('calma'))).toBe(true);
  });
  it('a peça de mais de um tema aparece em cada um deles, e só neles', () => {
    expect(ids(filtro({ categoria: 'calma' }))).toContain('vida-vem-ondas');
    expect(ids(filtro({ categoria: 'fe' }))).toContain('vida-vem-ondas');
    expect(ids(filtro({ categoria: 'amor' }))).not.toContain('vida-vem-ondas');
    expect(ids(filtro()).filter((id) => id == 'vida-vem-ondas')).toHaveLength(1);
  });
  it('em Kits não aparece placa solta', () => {
    expect(ids(filtro({ categoria: 'kits' }))).toEqual([]);
    expect(kitsVisiveis(filtro({ categoria: 'kits' }))).toHaveLength(3);
  });
  it('em Favoritas aparecem só elas, sem kits', () => {
    expect(ids(filtro({ soFavoritas: true }), ['el-sol'])).toEqual(['el-sol']);
    expect(kitsVisiveis(filtro({ soFavoritas: true }))).toEqual([]);
  });
});
