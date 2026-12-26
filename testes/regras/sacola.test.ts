import { describe, expect, it } from 'vitest';
import { itemDaPeca, juntaItem, mudaQuantidade } from '../../src/regras/sacola';
import type { Escolha } from '../../src/tipos';

const placa: Escolha = {
  id: 'el-gotas',
  versao: 'par',
  comFrase: true,
  frase: '',
  letra: 'mao',
  caixa: false,
  efeito3d: false,
};

describe('o que vai para a sacola', () => {
  it('tira espaços da frase e marca se ela vale', () => {
    expect(itemDaPeca({ ...placa, frase: '  Com amor ' })).toMatchObject({
      frase: 'Com amor',
      comFrase: true,
    });
    expect(itemDaPeca({ ...placa, frase: '  ' })).toMatchObject({ frase: '', comFrase: false });
    expect(itemDaPeca({ ...placa, frase: 'Oi', versao: 'cola' })).toMatchObject({
      frase: '',
      comFrase: false,
    });
  });
  it('só leva o efeito 3D se a arte tiver relevo', () => {
    expect(itemDaPeca({ ...placa, efeito3d: true }).efeito3d).toBe(true);
    expect(itemDaPeca({ ...placa, id: 'nao-existe', efeito3d: true }).efeito3d).toBe(false);
  });
  it('no kit, guarda só as frases escritas', () => {
    const kit = { ...placa, kit: 'elementos', frases: { 'el-sol': 'Oi', 'el-folha': ' ' } };
    expect(itemDaPeca(kit)).toMatchObject({
      kit: 'elementos',
      id: 'el-sol',
      frase: '',
      frases: { 'el-sol': 'Oi' },
    });
  });
});

describe('itens iguais', () => {
  it('somam na quantidade em vez de repetir', () => {
    const duas = juntaItem(juntaItem([], itemDaPeca(placa)), itemDaPeca(placa));
    expect(duas).toHaveLength(1);
    expect(duas[0].quantidade).toBe(2);
  });
  it('somam também quando as frases do kit foram escritas em outra ordem', () => {
    const kit = { ...placa, kit: 'elementos' };
    const um = itemDaPeca({ ...kit, frases: { 'el-sol': 'Oi', 'el-folha': 'Olá' } });
    const outro = itemDaPeca({ ...kit, frases: { 'el-folha': 'Olá', 'el-sol': 'Oi' } });
    expect(juntaItem(juntaItem([], um), outro)).toHaveLength(1);
  });
  it('ficam separados se mudar o acabamento do acrílico', () => {
    const acrilico = { ...placa, id: 'deus', efeito3d: true };
    const prata = itemDaPeca({ ...acrilico, acabamento: 'prata' });
    const sacola = juntaItem(juntaItem([], itemDaPeca(acrilico)), prata);
    expect(sacola.map((x) => x.acabamento)).toEqual(['prata', 'transparente']);
    expect(juntaItem(sacola, prata)).toHaveLength(2);
    // guardado antes de existir a escolha
    expect(juntaItem([{ ...acrilico, comFrase: false, quantidade: 1 }], itemDaPeca(acrilico))).toHaveLength(
      1,
    );
  });
  it('peça de um acabamento só vai sempre com ele', () => {
    const luz = { ...placa, id: 'sorrir', efeito3d: true };
    expect(itemDaPeca(luz).acabamento).toBe('dourado');
    expect(itemDaPeca({ ...luz, acabamento: 'prata' }).acabamento).toBe('dourado');
  });
  it('a lua pode ser de MDF, prata ou dourado, e a sacola antiga vale como MDF', () => {
    const lua = { ...placa, id: 'amo', efeito3d: true };
    expect(itemDaPeca(lua).acabamento).toBe('mdf');
    const sacola = [{ ...lua, comFrase: false, quantidade: 1 }];
    expect(juntaItem(sacola, itemDaPeca(lua))).toHaveLength(1);
    expect(juntaItem(sacola, itemDaPeca({ ...lua, acabamento: 'prata' }))).toHaveLength(2);
    expect(itemDaPeca({ ...lua, id: 'somos', acabamento: 'dourado' }).acabamento).toBe('mdf');
  });
  it('só leva o acabamento quem tem o que escolher', () => {
    const prata = { ...placa, acabamento: 'prata' as const };
    expect(itemDaPeca({ ...prata, id: 'deus' })).not.toHaveProperty('acabamento');
    expect(itemDaPeca({ ...prata, efeito3d: true })).not.toHaveProperty('acabamento');
  });
  it('ficam separados se mudar a frase, a versão ou o efeito 3D', () => {
    let sacola = juntaItem([], itemDaPeca(placa));
    for (const outra of [{ frase: 'Oi' }, { versao: 'cola' as const }, { efeito3d: true }])
      sacola = juntaItem(sacola, itemDaPeca({ ...placa, ...outra }));
    expect(sacola).toHaveLength(4);
  });
  it('não alteram a sacola original', () => {
    const antes = juntaItem([], itemDaPeca(placa));
    mudaQuantidade(antes, 0, +1);
    expect(antes[0].quantidade).toBe(1);
  });
});
