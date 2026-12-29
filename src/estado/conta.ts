import { guardaMemoria, leMemoria } from '../apoio/memoria';
import { SEM_DADOS } from '../dados/sem-dados';
import type { Entrega } from '../tipos';

let dados: Entrega = { ...SEM_DADOS, ...leMemoria<Partial<Entrega>>('conta', {}) };

/** Os dados de quem compra. Sem senha ainda: ficam só neste aparelho, até existir a conta de verdade. */
export const minhaConta = () => dados;
export const temConta = () => Object.values(dados).some((x) => x.trim());

export function trocaConta(novos: Entrega) {
  dados = novos;
  guardaMemoria('conta', novos);
}
