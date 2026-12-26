/**
 * Leva a outra tela pelo endereço, para o voltar do celular funcionar.
 * Vazio = galeria. troca = no lugar da tela atual, para o voltar não passar de novo por ela.
 */
export function vaiPara(endereco: string, troca = false) {
  const url = endereco ? '#' + endereco : location.pathname + location.search;
  try {
    if (troca) history.replaceState(history.state, '', url);
    else history.pushState({ deDentro: true }, '', url);
  } catch {
    // dentro de outra página o navegador pode recusar: o endereço simples já avisa as telas
    location.hash = endereco;
    return;
  }
  dispatchEvent(new HashChangeEvent('hashchange'));
}

/** Volta para a tela anterior. Quem chegou direto por um link vai para a tela acima desta. */
export function volta(acima: string) {
  if (history.state?.deDentro) history.back();
  else vaiPara(acima, true);
}
