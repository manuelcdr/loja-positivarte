// O quadro do relevo de uma peça: os arquivos que ela tem, de que pode ser feita e o que a loja oferece.
// É o mesmo no cadastro e na edição, para a peça nova e a antiga serem configuradas do mesmo jeito.
import { escapa, todos, um } from '../apoio/dom';
import { ACABAMENTOS, acabamentoDe } from '../dados/acabamentos';
import { emFalta } from '../estado/ajustes';
import { materialDo } from '../regras/materiais';
import { foraDoPadrao, jeitosDe, MAIS_JEITOS, oQueFalta } from '../regras/relevo';
import type { Acabamento, AjusteDoRelevo, Relevo } from '../tipos';

const USO: Record<Acabamento, string> = {
  mdf: 'A arte colada no MDF. Bom para forma cheia',
  acetato: 'A arte numa folha fina. Bom para detalhe delicado',
  adesivado: 'A arte colada no acrílico, com borda de vidro',
  transparente: 'Só a gravação, sem a arte',
  prata: 'Corte espelhado, com a gravação se tiver',
  dourado: 'Corte espelhado, com a gravação se tiver',
};
const PRECISA = {
  corte: 'Falta o arquivo de corte',
  gravacao: 'Precisa da gravação: sem ela, quase some na placa',
  luz: 'Me peça na conversa para eu preparar',
};

/** o que está escolhido, com o primeiro da loja na frente */
interface Escolhido {
  acabamentos: Acabamento[];
  aprovado: boolean;
}

export const escolhidoDe = (relevo: Relevo, { acabamentos, aprovado }: AjusteDoRelevo = {}): Escolhido => ({
  acabamentos: acabamentos ?? jeitosDe(relevo),
  aprovado: aprovado ?? !relevo.emEspera,
});

const arquivo = (nome: string, tem: boolean, falta = 'Não tem') =>
  `<li class="${tem ? 'tem' : ''}"><b>${nome}</b><span>${tem ? 'Tem' : falta}</span></li>`;

const listaDePrimeiros = (acabamentos: Acabamento[], primeiro?: string) =>
  acabamentos
    .map((a) => `<option value="${a}" ${a == primeiro ? 'selected' : ''}>${acabamentoDe(a).oficina}</option>`)
    .join('');

/** Num teste não se aprova: quem aprova é o botão que manda ele para a loja. */
export function quadroDoRelevo(
  relevo: Relevo,
  { acabamentos, aprovado }: Escolhido,
  { noKit = false, teste = false } = {},
) {
  const especial = foraDoPadrao(relevo);
  const opcao = ({ id, oficina }: (typeof ACABAMENTOS)[number]) => {
    const falta = oQueFalta(relevo, id);
    const material = materialDo(id);
    const nota = falta
      ? PRECISA[falta]
      : material && emFalta().includes(material)
        ? 'Em falta: está desligado em Materiais'
        : USO[id];
    return (
      `<label class="opcao jeito"><input type="checkbox" name="acabamento" value="${id}" ${acabamentos.includes(id) ? 'checked' : ''} ` +
      `${falta || especial ? 'disabled' : ''}><span>${oficina}<small>${nota}</small></span></label>`
    );
  };
  // sem o corte, a oficina não faz: não dá para aprovar o que não se consegue entregar
  const semCorte = !relevo.contorno;
  return (
    '<fieldset class="quadro-relevo"><legend>Relevo</legend>' +
    `<p class="padrao ${especial ? 'fora' : ''}"><b>${especial ? 'Fora do padrão' : 'Padrão'}</b>` +
    (especial ? `<span>${escapa(especial)} Para mudar, fale comigo na conversa.</span>` : '') +
    '</p>' +
    `<ul class="arquivos-do-relevo">${arquivo('Imagem', true)}${arquivo('Corte', !semCorte, 'Falta')}${arquivo('Gravação', !!relevo.gravado)}</ul>` +
    `<p class="pergunta">De que ele pode ser</p>${ACABAMENTOS.filter(
      (a) => !especial || acabamentos.includes(a.id),
    )
      .map(opcao)
      .join('')}` +
    `<label class="campo" ${acabamentos.length > 1 ? '' : 'hidden'}><span>Qual aparece primeiro na loja</span>` +
    `<select name="primeiro">${listaDePrimeiros(acabamentos, acabamentos[0])}</select></label>` +
    (noKit ? `<p class="nota">No kit, vai sempre em ${acabamentoDe(jeitosDe(relevo)[0]).oficina}.</p>` : '') +
    (teste
      ? ''
      : '<label class="guardar"><input type="checkbox" name="aprovado" ' +
        `${aprovado ? 'checked' : ''} ${semCorte && !aprovado ? 'disabled' : ''}>Relevo aprovado: a loja oferece o efeito 3D</label>` +
        (semCorte && !aprovado
          ? '<p class="nota">Falta o corte. Escolha o relevo na arte, aqui embaixo, ou me peça na conversa.</p>'
          : '')) +
    '<small class="erro" id="erro-relevo" role="alert" hidden></small></fieldset>'
  );
}

type EnderecoDa = (folha: string) => string;

const ladosDa = (deitada: boolean) => (deitada ? [908, 640] : [640, 908]);
const fotoDa = (endereco: string, [w, h]: number[]) =>
  `<image href="${endereco}" width="${w}" height="${h}"/>`;
const linhaDoCorte = (relevo: Relevo) =>
  `<path d="${relevo.contorno!.pecas.join('')}" fill="none" stroke="#e0007a" stroke-width="2" vector-effect="non-scaling-stroke"/>`;

/** A arte com a linha do corte por cima. */
export function arteComCorte(deitada: boolean, endereco: EnderecoDa, relevo: Relevo, legenda = '') {
  const [w, h] = ladosDa(deitada);
  const [x, y, l, a] = relevo.lugar.map((n, i) => (n / 100) * (i % 2 ? h : w));
  return (
    `<svg viewBox="0 0 ${w} ${h}" ${legenda ? `role="img" aria-label="${legenda}"` : 'aria-hidden="true"'}>` +
    fotoDa(endereco(''), [w, h]) +
    `<svg x="${x}" y="${y}" width="${l}" height="${a}" viewBox="${relevo.contorno!.quadro}" preserveAspectRatio="none">` +
    `${linhaDoCorte(relevo)}</svg></svg>`
  );
}

/** A arte sem o detalhe e o caminho do corte por cima da arte: o que precisa ser conferido. */
export function figurasDaPeca(deitada: boolean, endereco: EnderecoDa, relevo?: Relevo) {
  const [w, h] = ladosDa(deitada);
  const figura = (desenho: string, legenda: string) =>
    `<figure>${desenho}<figcaption>${legenda}</figcaption></figure>`;
  const foto = (folha: string, legenda: string) =>
    figura(
      `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${legenda}">${fotoDa(endereco(folha), [w, h])}</svg>`,
      legenda,
    );
  if (!relevo) return foto('', 'Na loja');
  if (relevo.dobra) {
    const [, , l, a] = relevo.contorno!.quadro.split(' ').map(Number);
    const aberta =
      `<figure class="aberta"><svg viewBox="0 0 ${l} ${a}" role="img" aria-label="A peça aberta, com o corte">` +
      `${['-m', '-c'].map((f) => fotoDa(endereco(f), [l, a])).join('')}${linhaDoCorte(relevo)}</svg>` +
      `<figcaption>Aberta, ${Math.round(relevo.dobra.largura)} x ${Math.round(relevo.dobra.altura)} mm, com o corte</figcaption></figure>`;
    return foto('', 'Na loja, sem o efeito') + foto('-b', 'A base, sem o detalhe') + aberta;
  }
  const legenda = 'Onde o relevo vai ser cortado';
  return (
    figura(arteComCorte(deitada, endereco, relevo, legenda), legenda) + foto('-b', 'A base, sem o detalhe')
  );
}

/** Mantém a lista do primeiro só com o que está marcado. */
export function ligaQuadroDoRelevo(dentro: HTMLElement) {
  const primeiro = um<HTMLSelectElement>('[name="primeiro"]', dentro);
  dentro.addEventListener('change', (e) => {
    if (!(e.target as HTMLElement).matches('[name="acabamento"]')) return;
    const marcados = leMarcados(dentro);
    primeiro.innerHTML = listaDePrimeiros(marcados, primeiro.value);
    primeiro.closest<HTMLElement>('.campo')!.hidden = marcados.length < 2;
  });
}

// pelos campos, e não por FormData: numa peça fora do padrão eles ficam desligados, e lá não entrariam
const leMarcados = (dentro: HTMLElement) =>
  todos<HTMLInputElement>('[name="acabamento"]:checked', dentro).map((x) => x.value as Acabamento);

/** O que está no quadro, ou null, com o erro já na tela. */
export function leQuadroDoRelevo(dentro: HTMLElement): Escolhido | null {
  const marcados = leMarcados(dentro);
  const erro = um('#erro-relevo', dentro);
  erro.textContent = !marcados.length
    ? 'Deixe ao menos uma opção.'
    : marcados.length > MAIS_JEITOS
      ? `Escolha até ${MAIS_JEITOS}: mais que isso não cabe na tela do celular.`
      : '';
  erro.hidden = !erro.textContent;
  if (erro.textContent) return null;
  const primeiro = um<HTMLSelectElement>('[name="primeiro"]', dentro).value as Acabamento;
  return {
    acabamentos: marcados.sort((a, b) => +(b == primeiro) - +(a == primeiro)),
    aprovado: dentro.querySelector<HTMLInputElement>('[name="aprovado"]')?.checked ?? true,
  };
}

/** Para a lista de peças: "MDF adesivado e mais 2". */
export const resumoDoRelevo = (relevo: Relevo) => {
  const jeitos = jeitosDe(relevo);
  return acabamentoDe(jeitos[0]).oficina + (jeitos.length > 1 ? ` e mais ${jeitos.length - 1}` : '');
};
