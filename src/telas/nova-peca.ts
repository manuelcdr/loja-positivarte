// Cadastrar uma peça: escolher os arquivos, montar a prévia e salvar.
import { $, escapa, todos, um } from '../apoio/dom';
import { vaiPara } from '../apoio/endereco';
import { ACABAMENTOS } from '../dados/acabamentos';
import { ARTES } from '../dados/artes';
import { guardaPeca } from '../estado/catalogo';
import { processaPeca, type Entrada, type PecaPronta } from '../pecas/processa';
import { folhaDoOriginal, ORIGINAIS } from '../pecas/publica';
import { idDaFrase } from '../regras/catalogo';
import { mostraAviso } from './aviso';
import { camposDeTema, temasEscolhidos } from './pecas';
import type { Acabamento, Arte, Relevo } from '../tipos';

const campoDeArquivo = (nome: string, titulo: string, dica: string) =>
  `<label class="campo arquivo"><span>${titulo}</span><input type="file" name="${nome}" accept="image/png,image/jpeg,image/webp"><small class="nota">${dica}</small></label>`;

/** A arte sem o detalhe e o caminho do corte por cima da arte: o que precisa ser conferido. */
function previa(pronta: PecaPronta, enderecos: Record<string, string>, relevo?: Relevo) {
  const [w, h] = pronta.deitada ? [908, 640] : [640, 908];
  const figura = (dentro: string, legenda: string) =>
    `<figure><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${legenda}">${dentro}</svg><figcaption>${legenda}</figcaption></figure>`;
  const foto = (folha: string) => `<image href="${enderecos[folha]}" width="${w}" height="${h}"/>`;
  if (!relevo) return figura(foto(''), 'Na loja');
  if (relevo.dobra) {
    const [, , l, a] = relevo.contorno!.quadro.split(' ').map(Number);
    const aberta =
      `<figure class="aberta"><svg viewBox="0 0 ${l} ${a}" role="img" aria-label="A peça aberta, com o corte">` +
      ['-m', '-c'].map((f) => `<image href="${enderecos[f]}" width="${l}" height="${a}"/>`).join('') +
      `<path d="${relevo.contorno!.pecas.join('')}" fill="none" stroke="#e0007a" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>` +
      `<figcaption>Aberta, ${Math.round(relevo.dobra.largura)} x ${Math.round(relevo.dobra.altura)} mm, com o corte</figcaption></figure>`;
    return figura(foto(''), 'Na loja, sem o efeito') + figura(foto('-b'), 'A base, sem o detalhe') + aberta;
  }
  const [x, y, l, a] = relevo.lugar.map((n, i) => (n / 100) * (i % 2 ? h : w));
  const corte =
    `<svg x="${x}" y="${y}" width="${l}" height="${a}" viewBox="${relevo.contorno!.quadro}" preserveAspectRatio="none">` +
    `<path d="${relevo.contorno!.pecas.join('')}" fill="none" stroke="#e0007a" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
  return (
    figura(foto('') + corte, 'Onde o relevo vai ser cortado') + figura(foto('-b'), 'A base, sem o detalhe')
  );
}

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
    '<div id="do-relevo" hidden>' +
    '<label class="campo"><span>Nome do detalhe</span><input name="nomeDoDetalhe" maxlength="20" placeholder="Sol, Lua, Coração"></label>' +
    '<fieldset><legend>Material do relevo</legend>' +
    '<label class="opcao"><input type="radio" name="material" value="mdf" checked><span>MDF adesivado<small>Cortado junto com a frente</small></span></label>' +
    '<label class="opcao"><input type="radio" name="material" value="fina"><span>Acetato adesivado<small>Fino e flexível, para detalhe pequeno, delicado ou dobrado</small></span></label>' +
    '<label class="opcao"><input type="radio" name="material" value="acrilico"><span>Acrílico<small>Chapa separada, com o corte em contorno</small></span></label></fieldset>' +
    '<div id="da-fina" hidden>' +
    campoDeArquivo(
      'aberta',
      'Relevo aberto, para dobrar (se tiver)',
      'PNG transparente com a peça aberta e de frente, como uma borboleta de asas abertas. Ela é impressa assim e dobrada no meio.',
    ) +
    '</div>' +
    '<div id="do-acrilico" hidden><fieldset><legend>Acabamentos</legend>' +
    ACABAMENTOS.map(
      (a) =>
        `<label class="guardar"><input type="checkbox" name="acabamento" value="${a.id}" ${a.id == 'prata' ? 'checked' : ''}>${a.id == 'mdf' ? 'Também em MDF' : a.nome}</label>`,
    ).join('') +
    '</fieldset>' +
    campoDeArquivo(
      'gravacao',
      'Gravação no acrílico (se tiver)',
      'PNG transparente, do mesmo tamanho, só com os traços que o laser grava.',
    ) +
    '</div>' +
    campoDeArquivo(
      'fundo',
      'Arte sem o detalhe (opcional)',
      'Sem ela, o site preenche o lugar. Fica bom em fundo liso.',
    ) +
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
  form.oninput = () => {
    const material = new FormData(form).get('material');
    const acrilico = material == 'acrilico';
    $('da-fina').hidden = material != 'fina';
    $('do-relevo').hidden = !arquivo('relevo');
    $('do-acrilico').hidden = !acrilico;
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
    let acabamentos: Acabamento[] | undefined;
    if (relevo && dados.get('material') == 'acrilico') {
      acabamentos = dados.getAll('acabamento') as Acabamento[];
      if (!acabamentos.some((a) => a != 'mdf')) return avisa('Escolha ao menos um acabamento de acrílico.');
      // o primeiro é o que a loja mostra: o MDF fica por último
      acabamentos.sort((a, b) => +(a == 'mdf') - +(b == 'mdf'));
    }
    const entrada: Entrada = {
      arte,
      relevo,
      fundo: relevo && arquivo('fundo'),
      gravacao: acabamentos && arquivo('gravacao'),
      nomeDoDetalhe: String(dados.get('nomeDoDetalhe') ?? ''),
      acabamentos,
      chapaFina: dados.get('material') == 'fina',
      aberta: relevo && dados.get('material') == 'fina' ? arquivo('aberta') : undefined,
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
      `<div class="figuras">${previa(pronta, enderecos, pronta.relevo)}</div>` +
      (pronta.relevo
        ? '<p class="nota">A linha rosa é o corte. O relevo novo precisa de um corte de teste na laser antes de vender.</p>'
        : '') +
      '<div class="fila-conta"><button class="cta" id="salvar-no-ar">Salvar no ar</button>' +
      '<button class="leve" id="salvar-pausada">Salvar pausada</button></div>';
    caixa.hidden = false;
    caixa.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const salva = async (pausada: boolean) => {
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
        await guardaPeca(arte, pronta.relevo, { ...pronta.imagens, ...originais });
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
