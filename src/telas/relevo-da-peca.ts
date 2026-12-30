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

export function quadroDoRelevo(relevo: Relevo, { acabamentos, aprovado }: Escolhido, noKit = false) {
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
    '<label class="guardar"><input type="checkbox" name="aprovado" ' +
    `${aprovado ? 'checked' : ''} ${semCorte && !aprovado ? 'disabled' : ''}>Relevo aprovado: a loja oferece o efeito 3D</label>` +
    (semCorte && !aprovado
      ? '<p class="nota">Falta o corte. Me peça na conversa, e depois é só aprovar aqui.</p>'
      : '') +
    '<small class="erro" id="erro-relevo" role="alert" hidden></small></fieldset>'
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
    aprovado: um<HTMLInputElement>('[name="aprovado"]', dentro).checked,
  };
}

/** Para a lista de peças: "MDF adesivado e mais 2". */
export const resumoDoRelevo = (relevo: Relevo) => {
  const jeitos = jeitosDe(relevo);
  return acabamentoDe(jeitos[0]).oficina + (jeitos.length > 1 ? ` e mais ${jeitos.length - 1}` : '');
};
