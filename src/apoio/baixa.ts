import { criaZip } from '../producao/zip';

/** Dentro do Claude (a prévia) a página não baixa sozinha: pede para ele, que mostra uma confirmação. */
interface Claude {
  use?: (nome: 'downloads') => Promise<{
    save: (arquivo: { filename: string; data: Blob }) => Promise<unknown>;
  } | null>;
}

let naPrevia: ReturnType<NonNullable<Claude['use']>> | undefined;

/** Chame ao abrir a tela que tem downloads: a permissão pode demorar, e o toque não deve esperar. */
export const preparaDownload = () =>
  (naPrevia ??= (window as Window & { claude?: Claude }).claude?.use?.('downloads'));

/** Devolve o que dizer à pessoa se não deu certo, ou vazio. */
export async function baixa(nome: string, dados: string | Uint8Array<ArrayBuffer>): Promise<string> {
  const previa = preparaDownload();
  if (previa) {
    const claude = await previa;
    if (!claude) return 'Aqui não dá para baixar. Tente no computador.';
    try {
      // a prévia não aceita DXF solto, então ele vai dentro de um zip
      const [filename, data] = /\.(pdf|zip)$/.test(nome)
        ? [nome, dados]
        : [nome.replace(/\.\w+$/, '.zip'), criaZip([{ nome, dados }])];
      await claude.save({ filename, data: new Blob([data]) });
      return '';
    } catch (erro) {
      return (erro as { code?: string }).code == 'declined' ? '' : 'Não deu para baixar. Tente de novo.';
    }
  }
  const endereco = URL.createObjectURL(new Blob([dados]));
  const link = document.createElement('a');
  link.href = endereco;
  link.download = nome;
  link.click();
  setTimeout(() => URL.revokeObjectURL(endereco), 60_000);
  return '';
}
