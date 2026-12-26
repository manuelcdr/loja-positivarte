import { guardaMemoria, leMemoria } from '../apoio/memoria';
import type { Entrega } from '../tipos';

export const SEM_DADOS: Entrega = {
  nome: '',
  email: '',
  cep: '',
  rua: '',
  numero: '',
  complemento: '',
  bairro: '',
  cidade: '',
  uf: '',
};

let dados: Entrega = { ...SEM_DADOS, ...leMemoria<Partial<Entrega>>('conta', {}) };

/** Os dados de quem compra. Sem senha ainda: ficam só neste aparelho, até existir a conta de verdade. */
export const minhaConta = () => dados;
export const temConta = () => Object.values(dados).some((x) => x.trim());

export function trocaConta(novos: Entrega) {
  dados = novos;
  guardaMemoria('conta', novos);
}
