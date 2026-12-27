import { expect, test } from 'vitest';
import { larguraNitida } from '../../src/regras/nitidez';

test('sem zoom, a pintura comum basta', () => {
  expect(larguraNitida(446, 446, 1052)).toBe(0);
  expect(larguraNitida(470, 446, 1052)).toBe(0);
});

test('de perto, pinta com os pontos que a tela pede e uma sobra', () => {
  expect(larguraNitida(800, 446, 2000)).toBe(1000);
});

test('nunca passa do que a arte tem', () => {
  expect(larguraNitida(1215, 640, 1052)).toBe(1052);
  expect(larguraNitida(1215, 640, 640)).toBe(0);
});
