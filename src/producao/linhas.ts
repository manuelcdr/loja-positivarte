/** Quebra o texto como a tela faz: nas palavras, e no meio de uma só se ela não couber sozinha. */
export function quebraLinhas(texto: string, largura: number, mede: (t: string) => number) {
  const linhas: string[] = [];
  for (const paragrafo of texto.split('\n')) {
    let linha = '';
    for (const palavra of paragrafo.split(/\s+/)) {
      const junto = linha ? linha + ' ' + palavra : palavra;
      if (mede(junto) <= largura) {
        linha = junto;
        continue;
      }
      if (linha) linhas.push(linha);
      linha = '';
      for (const letra of palavra) {
        if (linha && mede(linha + letra) > largura) {
          linhas.push(linha);
          linha = '';
        }
        linha += letra;
      }
    }
    linhas.push(linha);
  }
  return linhas;
}
