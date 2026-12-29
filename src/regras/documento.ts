const soNumeros = (texto: string) => texto.replace(/\D/g, '');

/** Confere os dois últimos números do CPF, que são calculados a partir dos outros. */
export function cpfValido(cpf: string) {
  const n = [...soNumeros(cpf)].map(Number);
  if (n.length != 11 || n.every((x) => x == n[0])) return false;
  const digito = (ate: number) => {
    const soma = n.slice(0, ate).reduce((total, x, i) => total + x * (ate + 1 - i), 0);
    return ((soma * 10) % 11) % 10;
  };
  return digito(9) == n[9] && digito(10) == n[10];
}

export const arrumaCpf = (cpf: string) =>
  soNumeros(cpf).replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');

export const arrumaCep = (cep: string) => soNumeros(cep).replace(/^(\d{5})(\d{3})$/, '$1-$2');

export const arrumaTelefone = (telefone: string) =>
  soNumeros(telefone).replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3');
