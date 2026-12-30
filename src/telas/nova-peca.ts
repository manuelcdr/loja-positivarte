// Cadastrar uma peça: escolher os arquivos, montar a prévia e salvar.
import { $, escapa, escreveEm, todos, um } from '../apoio/dom';
import { vaiPara } from '../apoio/endereco';
import { ARTES } from '../dados/artes';
import { guardaPeca } from '../estado/catalogo';
import { processaPeca, type Entrada, type PecaPronta } from '../pecas/processa';
import { folhaDoOriginal, ORIGINAIS } from '../pecas/publica';
import { idDaFrase } from '../regras/catalogo';
import { jeitosDe } from '../regras/relevo';
import { mostraAviso } from './aviso';
import { escolheRelevo } from './escolher-relevo';
import { camposDeTema, temasEscolhidos } from './pecas';
import {
  escolhidoDe,
  figurasDaPeca,
  leQuadroDoRelevo,
  ligaQuadroDoRelevo,
  quadroDoRelevo,
} from './relevo-da-peca';
import type { Arte, Relevo } from '../tipos';

const campoDeArquivo = (nome: string, titulo: string, dica: string) =>
  `<label class="campo arquivo"><span>${titulo}</span><input type="file" name="${nome}" accept="image/png,image/jpeg,image/webp"><small class="nota">${dica}</small></label>`;

/** O relevo com o que foi marcado no quadro. Nesta hora ainda é o cadastro: vale também para o kit e a oficina. */
const comEscolhas = (relevo: Relevo, { acabamentos, aprovado }: ReturnType<typeof escolhidoDe>): Relevo => ({
  ...relevo,
  ...(String(acabamentos) == String(jeitosDe(relevo)) ? {} : { acabamentos }),
  ...(aprovado ? {} : { emEspera: true }),
});

export function mostraNovaPeca(corpo: HTMLElement) {
  corpo.innerHTML =
    '<form id="form-nova" class="nova" novalidate>' +
    campoDeArquivo('arte', 'Arte da placa', 'A arte inteira, no formato A5. O ideal é 1800 x 2550.') +
    '<label class="campo"><span>Frase da arte</span><input name="frase" maxlength="80" autocomplete="off"></label>' +
    camposDeTema({ sentimento: 'calma' }) +
    '<label class="guardar"><input type="checkbox" name="real" checked>É arte final da Positivarte</label>' +
    campoDeArquivo(
      'relevo',
      'Relevo (se tiver)',
      'PNG com fundo transparente, do mesmo tamanho da arte, só com o detalhe no lugar dele.',
    ) +
    '<div class="ou-escolher"><button type="button" class="leve" id="escolher-na-arte" disabled>Escolher o relevo na arte</button>' +
    '<small class="nota" id="sobre-a-escolha"></small></div>' +
    '<div id="do-relevo" hidden>' +
    '<label class="campo"><span>Nome do detalhe</span><input name="nomeDoDetalhe" maxlength="20" placeholder="Sol, Lua, Coração"></label>' +
    campoDeArquivo(
      'gravacao',
      'Gravação (se tiver)',
      'PNG com fundo transparente, do mesmo tamanho, só com os traços que o laser grava no acrílico.',
    ) +
    '<details class="mais-arquivos"><summary>Mais arquivos, se precisar</summary>' +
    campoDeArquivo(
      'fundo',
      'Arte sem o detalhe',
      'Sem ela, o site preenche o lugar. Fica bom em fundo liso; em aquarela, mande.',
    ) +
    campoDeArquivo(
      'aberta',
      'Relevo aberto, para dobrar',
      'Só para peça fora do padrão, como a borboleta: ela aberta e de frente, com fundo transparente.',
    ) +
    '</details>' +
    '<p class="nota">O corte eu faço sozinho, a partir do relevo. Depois da prévia você escolhe de que ele pode ser.</p>' +
    '</div>' +
    '<p class="erro" id="erro-nova" role="alert" hidden></p>' +
    '<button class="cta" type="submit" id="montar">Montar prévia</button></form>' +
    '<section id="previa" aria-live="polite" hidden></section>';
  const form = $<HTMLFormElement>('form-nova');
  const erro = $('erro-nova');
  const avisa = (texto: string) => {
    erro.textContent = texto;
    erro.hidden = !texto;
  };
  const arquivo = (nome: string) => um<HTMLInputElement>(`[name="${nome}"]`, form).files?.[0];
  /** as imagens da prévia, para soltar da memória quando ela mudar */
  let enderecos: Record<string, string> = {};
  const desfazPrevia = () => {
    Object.values(enderecos).forEach((e) => URL.revokeObjectURL(e));
    enderecos = {};
    $('previa').hidden = true;
    $('previa').innerHTML = '';
    $('montar').textContent = 'Montar prévia';
  };
  /** o relevo que saiu da seleção, e a arte de onde ele veio */
  let escolhido: { relevo: File; arte: File } | undefined;
  const poeRelevo = (relevo?: File) => {
    const caixa = new DataTransfer();
    if (relevo) caixa.items.add(relevo);
    um<HTMLInputElement>('[name="relevo"]', form).files = caixa.files;
  };
  const acertaEscolha = () => {
    // outra arte: o que foi recortado da anterior não serve
    if (escolhido && arquivo('relevo') == escolhido.relevo && arquivo('arte') != escolhido.arte) poeRelevo();
    const usa = !!escolhido && arquivo('relevo') == escolhido.relevo;
    $<HTMLButtonElement>('escolher-na-arte').disabled = !arquivo('arte');
    escreveEm('escolher-na-arte', usa ? 'Mudar o que escolhi' : 'Escolher o relevo na arte');
    escreveEm(
      'sobre-a-escolha',
      usa
        ? 'O relevo é o que você escolheu na arte.'
        : arquivo('arte')
          ? 'Não tem o PNG? Toque no elemento e o site recorta.'
          : 'Não tem o PNG? Escolha a arte primeiro, lá em cima.',
    );
  };
  $('escolher-na-arte').onclick = async () => {
    const arte = arquivo('arte')!;
    const botao = $<HTMLButtonElement>('escolher-na-arte');
    botao.disabled = true;
    avisa('');
    try {
      const png = await escolheRelevo([arte.name, arte.size, arte.lastModified].join(), arte);
      if (png) {
        poeRelevo(new File([png], 'escolhido-na-arte.png', { type: 'image/png' }));
        // o navegador pode guardar uma cópia do arquivo: é a do campo que se compara
        escolhido = { relevo: arquivo('relevo')!, arte };
        form.dispatchEvent(new Event('input'));
      }
    } catch (x) {
      avisa((x as Error).message);
    }
    acertaEscolha();
  };
  acertaEscolha();
  form.oninput = () => {
    acertaEscolha();
    $('do-relevo').hidden = !arquivo('relevo');
    avisa('');
    // o que está na prévia já não é o que está no formulário
    if (!$('previa').hidden) desfazPrevia();
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const dados = new FormData(form);
    const frase = String(dados.get('frase')).trim();
    const arte = arquivo('arte');
    if (!arte) return avisa('Escolha o arquivo da arte.');
    if (!frase) return avisa('Escreva a frase da arte.');
    const relevo = arquivo('relevo');
    const entrada: Entrada = {
      arte,
      relevo,
      fundo: relevo && arquivo('fundo'),
      gravacao: relevo && arquivo('gravacao'),
      nomeDoDetalhe: String(dados.get('nomeDoDetalhe') ?? ''),
      aberta: relevo && arquivo('aberta'),
    };
    const botao = $<HTMLButtonElement>('montar');
    avisa('');
    desfazPrevia();
    botao.disabled = true;
    botao.textContent = 'Montando a peça…';
    todos<HTMLInputElement>('input,select', form).forEach((x) => (x.disabled = true));
    try {
      // um respiro para o botão mudar antes das contas pesadas
      await new Promise((r) => setTimeout(r, 30));
      const pronta = await processaPeca(entrada);
      if (form.isConnected) mostraPrevia(entrada, pronta, frase, dados);
    } catch (x) {
      avisa((x as Error).message);
    }
    botao.disabled = false;
    botao.textContent = $('previa')?.hidden === false ? 'Montar de novo' : 'Montar prévia';
    todos<HTMLInputElement>('input,select', form).forEach((x) => (x.disabled = false));
  };

  function mostraPrevia(entrada: Entrada, pronta: PecaPronta, frase: string, dados: FormData) {
    const caixa = $('previa');
    for (const folha of ['', '-b', ...(pronta.relevo?.dobra ? ['-m', '-c'] : [])])
      if (pronta.imagens[folha]) enderecos[folha] = URL.createObjectURL(pronta.imagens[folha]);
    const repetida = ARTES.find((a) => a.frase.trim().toLowerCase() == frase.toLowerCase());
    const avisos = [
      ...pronta.avisos,
      ...(repetida ? [`Já existe uma peça com a frase “${repetida.frase}”.`] : []),
    ];
    caixa.innerHTML =
      '<h2>Confira antes de salvar</h2>' +
      (avisos.length
        ? `<ul class="recado avisos">${avisos.map((a) => `<li>${escapa(a)}</li>`).join('')}</ul>`
        : '') +
      `<div class="figuras">${figurasDaPeca(pronta.deitada, (folha) => enderecos[folha], pronta.relevo)}</div>` +
      (pronta.relevo
        ? '<p class="nota">A linha rosa é o corte. O relevo novo precisa de um corte de teste na laser antes de vender.</p>' +
          quadroDoRelevo(pronta.relevo, escolhidoDe(pronta.relevo))
        : '') +
      '<div class="fila-conta"><button class="cta" id="salvar-no-ar">Salvar no ar</button>' +
      '<button class="leve" id="salvar-pausada">Salvar pausada</button></div>';
    caixa.hidden = false;
    caixa.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (pronta.relevo) ligaQuadroDoRelevo(caixa);
    const salva = async (pausada: boolean) => {
      const escolhido = pronta.relevo && leQuadroDoRelevo(caixa);
      if (escolhido === null) return;
      const botoes = todos<HTMLButtonElement>('button', caixa);
      botoes.forEach((b) => (b.disabled = true));
      const arte: Arte = {
        id: idDaFrase(
          frase,
          ARTES.map((a) => a.id),
        ),
        frase,
        ...temasEscolhidos(dados),
        real: dados.has('real'),
        deitada: pronta.deitada,
        cadastrada: true,
        ...(pronta.alta ? { alta: true } : {}),
        ...(pausada ? { situacao: 'pausada' as const } : {}),
      };
      const originais = Object.fromEntries(
        ORIGINAIS.flatMap((nome) => (entrada[nome] ? [[folhaDoOriginal(nome), entrada[nome]!]] : [])),
      );
      try {
        await guardaPeca(arte, pronta.relevo && comEscolhas(pronta.relevo, escolhido!), {
          ...pronta.imagens,
          ...originais,
        });
      } catch {
        // o erro do navegador vem em inglês: diz o que dá para fazer
        botoes.forEach((b) => (b.disabled = false));
        return mostraAviso(
          'Este aparelho não deixou guardar. Libere espaço ou saia da aba anônima.',
          'Ok',
          () => {},
        );
      }
      desfazPrevia();
      vaiPara('pecas-editar-' + arte.id, true);
      mostraAviso(pausada ? 'Peça salva, pausada' : 'Peça no ar neste aparelho', 'Ver na loja', () =>
        vaiPara('placa-' + arte.id),
      );
    };
    $('salvar-no-ar').onclick = () => salva(false);
    $('salvar-pausada').onclick = () => salva(true);
  }
}
