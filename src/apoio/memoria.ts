/** Guarda no aparelho da pessoa. Pode falhar (aba anônima, por exemplo): aí a loja segue sem memória. */
export const leMemoria = <T>(chave: string, padrao: T): T => {
  try {
    return JSON.parse(localStorage.getItem('pos-' + chave)!) ?? padrao;
  } catch {
    return padrao;
  }
};

export const guardaMemoria = (chave: string, valor: unknown) => {
  try {
    localStorage.setItem('pos-' + chave, JSON.stringify(valor));
  } catch {}
};
