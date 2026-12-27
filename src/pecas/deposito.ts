// As imagens das peças cadastradas neste aparelho não cabem no localStorage: vão para o IndexedDB.

const abre = () =>
  new Promise<IDBDatabase>((certo, errado) => {
    const pedido = indexedDB.open('positivarte', 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore('imagens');
    pedido.onsuccess = () => certo(pedido.result);
    pedido.onerror = () => errado(pedido.error);
  });

async function faz<T>(modo: IDBTransactionMode, acao: (loja: IDBObjectStore) => IDBRequest<T>) {
  const banco = await abre();
  return new Promise<T>((certo, errado) => {
    const transacao = banco.transaction('imagens', modo);
    const pedido = acao(transacao.objectStore('imagens'));
    transacao.oncomplete = () => (banco.close(), certo(pedido.result));
    transacao.onerror = transacao.onabort = () => (banco.close(), errado(transacao.error));
  });
}

export const guardaImagem = (chave: string, imagem: Blob) => faz('readwrite', (x) => x.put(imagem, chave));
export const leImagem = (chave: string) => faz<Blob | undefined>('readonly', (x) => x.get(chave));
export const apagaImagem = (chave: string) => faz('readwrite', (x) => x.delete(chave));
