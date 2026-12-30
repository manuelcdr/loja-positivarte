// O pacote que leva ao site o que foi feito no painel: as imagens originais e o que mudou. Quem abre é a
// skill (ferramentas/pecas/cadastra.mjs), que monta tudo de novo com o mesmo processa.ts.
import { mudancasDoAparelho, pecasDoAparelho, testesQueVao } from '../estado/catalogo';
import { arteDe } from '../dados/artes';
import { criaZip } from '../producao/zip';
import { leImagem } from './deposito';

export const ORIGINAIS = ['arte', 'relevo', 'fundo', 'gravacao', 'aberta'] as const;
export type Original = (typeof ORIGINAIS)[number];

export const folhaDoOriginal = (nome: Original) => (nome == 'arte' ? '-original' : '-original-' + nome);

const extensao = (tipo: string) => ({ 'image/jpeg': 'jpg', 'image/webp': 'webp' })[tipo] ?? 'png';

export async function pacoteParaPublicar() {
  const arquivos: { nome: string; dados: Uint8Array | string }[] = [];
  const pecas = [];
  const mudancas = { ...mudancasDoAparelho() };
  for (const { arte, relevo, folhas } of pecasDoAparelho()) {
    const originais: Partial<Record<Original, string>> = {};
    for (const nome of ORIGINAIS) {
      if (!folhas.includes(folhaDoOriginal(nome))) continue;
      const imagem = await leImagem(arte.id + folhaDoOriginal(nome));
      if (!imagem) throw new Error(`A imagem de “${arte.frase}” não está mais neste aparelho.`);
      originais[nome] = `originais/${arte.id}-${nome}.${extensao(imagem.type)}`;
      arquivos.push({ nome: originais[nome]!, dados: new Uint8Array(await imagem.arrayBuffer()) });
    }
    // as edições feitas depois do cadastro entram junto na peça
    pecas.push({
      ...arte,
      ...mudancas[arte.id],
      nomeDoDetalhe: relevo?.nome,
      acabamentos: mudancas[arte.id]?.acabamentos ?? relevo?.acabamentos,
      emEspera: relevo?.emEspera,
      originais,
    });
    delete mudancas[arte.id];
  }
  // o relevo novo de uma peça que já está no site: a arte é a de lá, só vai o recorte
  const relevos = [];
  for (const { id, de, relevo, acabamentos } of testesQueVao()) {
    const imagem = await leImagem(id + folhaDoOriginal('relevo'));
    if (!imagem)
      throw new Error(`O relevo escolhido para “${arteDe(de).frase}” não está mais neste aparelho.`);
    const original = `originais/${de}-relevo-novo.png`;
    arquivos.push({ nome: original, dados: new Uint8Array(await imagem.arrayBuffer()) });
    relevos.push({ id: de, nomeDoDetalhe: relevo.nome, acabamentos, original });
  }
  arquivos.unshift({
    nome: 'catalogo-do-painel.json',
    dados: JSON.stringify({ pecas, mudancas, relevos }, null, 2),
  });
  return criaZip(arquivos);
}
