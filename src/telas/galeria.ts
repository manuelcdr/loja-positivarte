import { $, marca, menosMovimento, tocado, todos, um } from '../apoio/dom';
import { corDaParede } from '../cena/tinta';
import { vistaDeFrente } from '../cena/vistas';
import { ARTES, arteDe, existeArte } from '../dados/artes';
import { KITS } from '../dados/kits';
import { SENTIMENTOS } from '../dados/sentimentos';
import { aoMudar, loja, trocaFavoritas } from '../estado/loja';
import { precos, relevoNaLoja } from '../estado/ajustes';
import { artesVisiveis, kitsVisiveis } from '../regras/busca';
import { embaralha, sorteiaMural, type Mural } from '../regras/mural';
import { aVenda } from '../regras/catalogo';
import { chamadaDoDesconto, placasNaSacola } from '../regras/preco';
import { abreKit, abrePeca } from './abrir';
import { soltaEstrelas } from './brilho';
import { fechaBusca } from './busca';
import { cartaoDaPlaca, cartaoDoKit } from './cartoes';
import { levaAosDiferenciais } from './diferenciais';
import { encaixaGrade } from './grade';
import { mostraRelevos } from './mural-3d';
import { focaPlaca } from './personalizar';
import type { Categoria, PecaAberta } from '../tipos';

/** Sorteado uma vez por visita: filtrar, buscar ou voltar de uma placa não pode trocar tudo de lugar. */
let mural: Mural | undefined;
const oMural = () =>
  (mural ??= sorteiaMural(ARTES, Object.fromEntries(ARTES.map(({ id }) => [id, relevoNaLoja(id)]))));
const lugar = (id: string) => oMural().ordem.indexOf(id);
/** O catálogo mudou: a próxima vez que a galeria for desenhada, sorteia de novo. */
export const sorteiaDeNovo = () => (mural = undefined);
const lugarDoKit = embaralha(KITS);

/** Quem toca numa placa com relevo recebe a que viu: ela abre com o efeito ligado, e o preço já conta com ele. */
const comoNoMural = (id: string, cartao: HTMLElement) =>
  cartao.querySelector('.alto')
    ? { escolha: { efeito3d: true, acabamento: oMural().com3d.get(id) } }
    : undefined;

/** Com o que a placa abre quando a pessoa toca num detalhe da parede. */
const ESCOLHA_DO_DETALHE: Record<string, Partial<PecaAberta> | undefined> = {
  verso: { etapa: 1 },
  caixa: { etapa: 2, caixa: true },
  relevo: { efeito3d: true },
};
const EXPLICADOS_NO_PAINEL = ['vinil', 'resina', 'camadas'];

export function mostraGaleria() {
  const artes = artesVisiveis(loja.filtro, loja.favoritas).sort((a, b) => lugar(a.id) - lugar(b.id));
  const kits = kitsVisiveis(loja.filtro).sort((a, b) => lugarDoKit.indexOf(a) - lugarDoKit.indexOf(b));
  const itens = artes.map(
    (a, i) => `<li class="${a.deitada ? 'h' : ''}" style="--i:${i}">${cartaoDaPlaca(a, i > 7)}</li>`,
  );
  kits.forEach((k, i) =>
    itens.splice(
      Math.min(4 + i * 11, itens.length),
      0,
      `<li class="kit" style="--i:${4 + i}">${cartaoDoKit(k)}</li>`,
    ),
  );
  $('grade').innerHTML = itens.join('');
  $('grade').classList.remove('sem');
  $('grade').classList.toggle('um', loja.filtro.umaPorVez);
  encaixaGrade();
  mostraRelevos(oMural());
  marca($('ver-uma'), 'aria-pressed', loja.filtro.umaPorVez);
  marca($('ver-varias'), 'aria-pressed', !loja.filtro.umaPorVez);
  $('contagem').innerHTML =
    [
      artes.length || !kits.length
        ? artes.length +
          (artes.length == 1 ? ' placa' : ' placas') +
          (loja.filtro.soFavoritas ? (artes.length == 1 ? ' favorita' : ' favoritas') : '')
        : '',
      kits.length ? kits.length + (kits.length == 1 ? ' kit' : ' kits') : '',
    ]
      .filter(Boolean)
      .join(' e ') + `<small>${chamadaDoDesconto(precos())}</small>`;
  $('mural').style.setProperty('--parede', `rgb(${corDaParede(loja.filtro.categoria)})`);
  $('sentimentos').innerHTML = Object.entries(SENTIMENTOS)
    .map(
      ([k, [n, c]]) =>
        `<button data-s="${k}" style="--c:${c}" aria-pressed="${k == loja.filtro.categoria}">${n}</button>`,
    )
    .join('');
  marca($('ver-favoritas'), 'aria-pressed', loja.filtro.soFavoritas);
  $('vazio').hidden = !!(artes.length + kits.length);
  if (!(artes.length + kits.length))
    $('vazio').innerHTML =
      loja.filtro.soFavoritas && !loja.favoritas.length
        ? '<h2>Nenhuma favorita ainda</h2>Toque no coração das placas que combinam com você e elas ficam guardadas aqui.<br><button class="cta" data-limpa>Ver todas as placas</button>'
        : '<h2>Nada com essa busca</h2>Tente outra palavra ou outro sentimento.<br><button class="cta" data-limpa>Ver todas as placas</button>';
  atualizaContadores();
}

function atualizaContadores() {
  const placas = placasNaSacola(loja.sacola);
  $('total-na-sacola').hidden = !placas;
  $('total-na-sacola').textContent = String(placas);
  // só existe para quem tem favoritas; com a lista delas aberta, fica, para dar como sair
  const favoritas = loja.favoritas.filter((id) => existeArte(id) && aVenda(arteDe(id))).length;
  $('ver-favoritas').hidden = !favoritas && !loja.filtro.soFavoritas;
  $('total-favoritas').hidden = !favoritas;
  $('total-favoritas').textContent = String(favoritas);
  $('abrir-sacola').setAttribute('aria-label', `Sacola, ${placas} ${placas == 1 ? 'placa' : 'placas'}`);
}

export function alternaFavorita(id: string) {
  const favorita = !loja.favoritas.includes(id);
  trocaFavoritas(favorita ? [...loja.favoritas, id] : loja.favoritas.filter((x) => x != id));
  todos(`[data-fav="${id}"]`).forEach((b) => marca(b, 'aria-pressed', favorita));
  if (loja.peca?.id == id) marca($('favoritar'), 'aria-pressed', favorita);
  if (loja.filtro.soFavoritas && !loja.peca) mostraGaleria();
}

export function ligaGaleria() {
  aoMudar(atualizaContadores);
  document.addEventListener('click', (e) => {
    const enfeite_ = tocado(e, '[data-bal]');
    if (enfeite_) {
      enfeite_.classList.remove('balanca');
      void enfeite_.offsetWidth;
      enfeite_.classList.add('balanca');
      return;
    }
    const botao = tocado(e, 'button');
    if (!botao) return;
    const d = botao.dataset;
    if (d.ir) {
      if (d.ir in SENTIMENTOS) {
        loja.filtro.categoria = d.ir as Categoria;
        mostraGaleria();
        um(`[data-s="${d.ir}"]`).scrollIntoView({ block: 'nearest', inline: 'center' });
        scrollTo({ top: $('mural').offsetTop - 60, behavior: 'instant' });
        return;
      }
      const emPe = artesVisiveis(loja.filtro, loja.favoritas).filter((a) => !a.deitada);
      const comRelevo = emPe.filter((a) => relevoNaLoja(a.id));
      const l = d.ir == 'relevo' && comRelevo.length ? comRelevo : emPe;
      const x = l[(Math.random() * Math.min(l.length, 12)) | 0];
      abrePeca(x.id, botao, { escolha: ESCOLHA_DO_DETALHE[d.ir] });
      if (EXPLICADOS_NO_PAINEL.includes(d.ir)) levaAosDiferenciais();
      return;
    }

    if (d.fav) alternaFavorita(d.fav);
    else if (d.abre) abrePeca(d.abre, botao, comoNoMural(d.abre, botao));
    else if (d.kit) abreKit(d.kit, botao);
    else if (d.foca) focaPlaca(d.foca, botao.closest<HTMLElement>('#qual-placa') ? 'verso' : vistaDeFrente());
    else if (d.s) {
      loja.filtro.categoria = d.s as Categoria;
      mostraGaleria();
      um(`[data-s="${d.s}"]`).scrollIntoView({ block: 'nearest', inline: 'center' });
    } else if ('limpa' in d) {
      loja.filtro = { ...loja.filtro, categoria: 'todas', busca: '', soFavoritas: false };
      fechaBusca();
      mostraGaleria();
    }
  });
  addEventListener(
    'scroll',
    () => {
      const rolagem = scrollY;
      if (rolagem > 90 && rolagem > rolagemAnterior) $('sorte').classList.add('curta');
      else if (rolagem < 40) $('sorte').classList.remove('curta');
      rolagemAnterior = rolagem;
    },
    { passive: true },
  );
  $('ver-favoritas').onclick = () => mostraFavoritas(!loja.filtro.soFavoritas);
  $('voltar-ao-inicio').onclick = () => {
    loja.filtro = { ...loja.filtro, categoria: 'todas', busca: '', soFavoritas: false };
    fechaBusca();
    mostraGaleria();
    scrollTo({ top: 0, behavior: 'smooth' });
  };
  $('sorte').onclick = () => {
    let l = artesVisiveis(loja.filtro, loja.favoritas);
    if (!l.length) l = ARTES.filter((a) => aVenda(a) && (!loja.filtro.soReais || a.real));
    const a = l[(Math.random() * l.length) | 0];
    soltaEstrelas($('sorte'));
    setTimeout(() => abrePeca(a.id, $('sorte')), menosMovimento ? 0 : 380);
  };
}

let rolagemAnterior = 0;

export function mostraFavoritas(so: boolean) {
  loja.filtro.soFavoritas = so;
  mostraGaleria();
  $('mural').scrollIntoView({ block: 'nearest' });
}
