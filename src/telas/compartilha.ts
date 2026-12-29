import { mostraAviso } from './aviso';

/** Copia e avisa. Onde o navegador não deixa copiar, mostra o texto para a pessoa copiar com o dedo. */
export async function copia(texto: string, avisoDepois = 'Copiado') {
  try {
    await navigator.clipboard.writeText(texto);
    mostraAviso(avisoDepois);
  } catch {
    prompt('Copie daqui:', texto);
  }
}

/** A folha de compartilhar do celular; no computador, copia o link. */
export async function manda(titulo: string, url: string) {
  if (navigator.share && matchMedia('(pointer:coarse)').matches) {
    try {
      return await navigator.share({ title: titulo, url });
    } catch (erro) {
      // a pessoa desistiu de mandar
      if ((erro as Error).name == 'AbortError') return;
    }
  }
  await copia(url, 'Link copiado');
}
