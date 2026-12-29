/**
 * true = a loja ainda não abriu: aceita dados inventados, avisa isso nas telas e pede para o Google não mostrar.
 * No dia da abertura, mude para false. O passo a passo completo está em docs/abrir-a-loja.md
 */
export const EM_TESTE: boolean = true;

/** Se esta versão da loja fala com o servidor. Sem ele, tudo fica só no aparelho, como no protótipo. */
export const COM_SERVIDOR: boolean = import.meta.env?.VITE_SERVIDOR == '1';
