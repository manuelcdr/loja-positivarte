import { $, campoDaFrase, menosMovimento, pausa, tela, todos } from '../apoio/dom';
import { volta } from '../apoio/endereco';
import { cenarioDe } from '../cena/cenario';
import { adiantaFotos } from '../cena/fotos';
import { alvo, aplicaPose, vaiParaPose } from '../cena/movimento';
import { montaPlaca } from '../cena/placa';
import { saiDaTelaCheia, telaCheia } from '../cena/tela-cheia';
import { ARTES, arteDe, existeArte } from '../dados/artes';
import { existeKit, kitDe } from '../dados/kits';
import { cena, cenarioAtual } from '../estado/cena';
import { atual, kitAberto, loja } from '../estado/loja';
import { ajustesDeAgora, ehTeste } from '../estado/ajustes';
import { ajustaAosMateriais } from '../regras/materiais';
import { enderecoDa } from '../regras/tabela-de-precos';
import { aVenda, temasDa } from '../regras/catalogo';
import { cartaoDaPlaca } from './cartoes';
import { vaiParaEtapa } from './etapas';
import { atualizaPainel } from './personalizar';
import type { TelaPintada } from '../cena/tinta';
import type { PecaAberta } from '../tipos';

let entrouNoHistorico = false;

let focoAnterior: HTMLElement | null = null;

export function abreKit(id: string, de?: HTMLElement | null) {
  abrePeca(kitDe(id).artes[0], de, { escolha: { kit: id, frases: {} } });
}

const mostraDeNovo = (x: HTMLElement) => (x.style.visibility = '');

let escondidas: HTMLElement[] = [];

const limpaVoo = () => {
  escondidas.forEach(mostraDeNovo);
  escondidas = [];
  todos('.voo').forEach((x) => x.remove());
  tela.classList.remove('chega', 'forma', 'vai', 'levando');
};

/** Movimento que faz um elemento parecer que está no lugar e no tamanho de outro. */
function deLugarPara(origem: DOMRect, destino: DOMRect) {
  const x = origem.left + origem.width / 2 - destino.left - destino.width / 2;
  const y = origem.top + origem.height / 2 - destino.top - destino.height / 2;
  return `translate(${x}px,${y}px) scale(${origem.width / destino.width})`;
}

const vemDe = (el: Element, origem: DOMRect, ms = 470) => {
  const destino = el.getBoundingClientRect();
  el.animate(
    [
      {
        transform: deLugarPara(origem, destino),
      },
      { transform: 'none' },
    ],
    { duration: ms, easing: 'cubic-bezier(.25,1.18,.4,1)' },
  );
};

/**
 * Abre uma placa ou um kit. origem = o cartão tocado na galeria, de onde a placa sai voando.
 * dados = uma escolha já feita (da sacola, por exemplo) e a posição dela na sacola, se for para editar.
 */
export function abrePeca(
  id: string,
  origem?: HTMLElement | null,
  dados?: { escolha?: Partial<PecaAberta>; naSacola?: number },
) {
  cena.relevoPronto = '';
  setTimeout(() => {
    if (loja.peca) adiantaFotos(atual().kit ? 'k' : 'p');
  }, 1500);
  const daGaleria = !loja.peca;
  const vez = ++cena.vez;
  limpaVoo();
  cena.voando = daGaleria && !!origem?.isConnected && !menosMovimento;
  const lugar = origem?.getBoundingClientRect();
  const lugaresDoKit =
    cena.voando && origem!.matches('.kitc')
      ? todos('.placa', origem!).map((x) => x.getBoundingClientRect())
      : null;
  if (cena.voando) tela.classList.add('chega');
  $('aviso').hidden = true;
  focoAnterior = origem || focoAnterior;
  loja.editando = dados?.naSacola ?? -1;
  loja.peca = {
    id,
    versao: 'par',
    frase: '',
    letra: 'mao',
    caixa: false,
    efeito3d: false,
    frases: {},
    etapa: 0,
    vista: 'mesa',
    ...(dados?.escolha || {}),
    comFrase: true,
  };
  if (!ehTeste(id)) loja.peca = ajustaAosMateriais(loja.peca, ajustesDeAgora());
  if (atual().kit) {
    atual().frases = { ...atual().frases };
    const escrita = Object.keys(atual().frases).find((i) => atual().frases[i].trim());
    if (escrita && !atual().frase.trim()) atual().id = id = escrita;
    atual().frase = atual().frases[atual().id] || '';
  }
  cena.fraseAnterior = '';
  cena.angulo = 0;
  cena.nascendo = true;
  cena.zoom = 1;
  tela.hidden = false;
  document.body.style.overflow = 'hidden';
  tela.scrollTop = 0;
  campoDaFrase.value = atual().frase;
  mostraMaisPlacas(id);
  montaPlaca();
  atualizaPainel();
  vaiParaEtapa(atual().etapa, 'ja');
  if (location.hash != '#' + enderecoDa(atual())) {
    if (daGaleria) {
      location.hash = enderecoDa(atual());
      entrouNoHistorico = true;
    } else history.replaceState(null, '', '#' + enderecoDa(atual()));
  }
  if (cena.voando) voaDaGaleria(origem!, lugar!, lugaresDoKit, vez);
  else $('desfoque').className = 'bafo';
  if (daGaleria) $('voltar').focus({ preventScroll: true });
}

/** Outras placas dos mesmos temas, no fim do painel. */
function mostraMaisPlacas(id: string) {
  const temas = temasDa(kitAberto() ?? arteDe(id));
  $('mais-placas').innerHTML = ARTES.filter(
    (a) =>
      aVenda(a) &&
      a.id != id &&
      temasDa(a).some((t) => temas.includes(t)) &&
      !kitAberto()?.artes.includes(a.id) &&
      (!loja.filtro.soReais || a.real),
  )
    .slice(0, 8)
    .map((a) => `<li class="${a.deitada ? 'h' : ''}">${cartaoDaPlaca(a, true)}</li>`)
    .join('');
}

/** A placa sai do lugar dela na galeria e vem para a frente; o cenário só aparece depois, já pintado. */
function voaDaGaleria(origem: HTMLElement, lugar: DOMRect, lugaresDoKit: DOMRect[] | null, vez: number) {
  cena.voando = false;
  $('desfoque').className = 'bafo';
  $('desfoque').offsetWidth;
  $('desfoque').classList.add('on');
  if (lugaresDoKit && atual().vista == 'kit') {
    $('placas-juntas').classList.add('pousou');
    todos('.placa', $('placas-juntas')).forEach(
      (x, i) => lugaresDoKit[i] && vemDe(x, lugaresDoKit[i], 430 + i * 45),
    );
  } else {
    vemDe($('placa').parentElement!, lugar);
    const descanso = { ...alvo };
    cancelAnimationFrame(cena.quadro);
    cena.quadro = 0;
    vaiParaPose(cena.angulo, 0, 0, true);
    setTimeout(() => {
      if (
        vez == cena.vez &&
        loja.peca &&
        alvo.inclinacao == 0 &&
        alvo.camera == 0 &&
        alvo.giro == cena.angulo
      )
        vaiParaPose(descanso.giro, descanso.inclinacao, descanso.camera);
    }, 430);
  }
  escondidas = origem.matches('.placa') ? [origem] : origem.matches('.kitc') ? todos('.placa', origem) : [];
  escondidas.forEach((x) => (x.style.visibility = 'hidden'));
  const cenario = cenarioAtual();
  const fotosDaCena =
    cenario == 'kit' ? [$<TelaPintada>('kit-parede')] : todos<TelaPintada>('.im:not(.l)', cenarioDe(cenario));
  Promise.all([pausa(480), Promise.race([Promise.all(fotosDaCena.map((x) => x.pintada)), pausa(1500)])])
    .then(() => {
      if (vez != cena.vez) return;
      aplicaPose();
      tela.classList.replace('chega', 'forma');
      return pausa(520);
    })
    .then(() => {
      if (vez != cena.vez) return;
      limpaVoo();
      $('desfoque').className = 'bafo';
    });
}

function fechaPeca() {
  if (!loja.peca) return;
  const vez = ++cena.vez;
  const id = atual().id;
  const vista = atual().vista;
  const placa = $('placa').getBoundingClientRect();
  const lugarDaPlaca = $('placa').parentElement!.getBoundingClientRect();
  const lugaresDoKit =
    vista == 'kit' && todos('.placa', $('placas-juntas')).map((x) => x.getBoundingClientRect());
  const kit = atual().kit;
  limpaVoo();
  campoDaFrase.blur();
  saiDaTelaCheia();
  loja.peca = null;
  loja.editando = -1;
  tela.classList.remove('digita');
  if (menosMovimento) {
    tela.hidden = true;
    $('desfoque').className = 'bafo';
  } else {
    // volta: o cenário some, a galeria sai do desfoque e a placa retorna para o lugar dela na parede
    tela.classList.add('vai');
    const desfoque = $('desfoque');
    desfoque.style.transition = 'none';
    desfoque.className = 'bafo on';
    desfoque.offsetWidth;
    desfoque.style.transition = '';
    desfoque.className = 'bafo sai';
    if (lugaresDoKit)
      todos(`#grade [data-kit="${kit}"] .placa`).forEach(
        (cartao, i) => lugaresDoKit[i] && levaDeVolta(cartao, lugaresDoKit[i], vez),
      );
    else if (!kit && vista != 'caixa') {
      const cartao = document.querySelector<HTMLElement>(`#grade [data-abre="${id}"]`);
      if (cartao && placa.width) levaDeVolta(cartao, lugarDaPlaca, vez);
    }
    setTimeout(() => {
      if (vez == cena.vez) tela.hidden = true;
    }, 240);
    setTimeout(() => {
      if (vez == cena.vez) {
        limpaVoo();
        $('desfoque').className = 'bafo';
      }
    }, 450);
  }
  document.body.style.overflow = '';
  if (focoAnterior?.isConnected) focoAnterior.focus({ preventScroll: true });
}

/** Uma cópia da arte volta voando para o lugar dela na galeria. */
function levaDeVolta(cartao: HTMLElement, origem: DOMRect, vez: number) {
  const destino = cartao.getBoundingClientRect();
  if (!destino.width || destino.bottom < 60 || destino.top > innerHeight) return;
  // a última é a que aparece: a arte ou, por cima dela, a pintura com o relevo
  const img = todos('img', cartao).at(-1)!.cloneNode() as HTMLImageElement;
  img.removeAttribute('loading');
  img.decoding = 'sync';
  img.className = 'voo' + (cartao.matches('.h') ? ' h' : '');
  img.style.cssText = `left:${destino.left}px;top:${destino.top}px;width:${destino.width}px;height:${destino.height}px;opacity:0`;
  document.body.append(img);
  cartao.style.visibility = 'hidden';
  escondidas.push(cartao);
  img
    .decode()
    .catch(() => {})
    .then(() => {
      if (vez != cena.vez) return;
      img.style.opacity = '';
      tela.classList.add('levando');
      img.animate(
        [
          {
            transform: deLugarPara(origem, destino),
          },
          { transform: 'none' },
        ],
        { duration: 400, easing: 'cubic-bezier(.3,1,.4,1)', fill: 'both' },
      );
    });
}

export function voltaParaGaleria() {
  // o teste de relevo não veio da galeria: volta para a tela dele
  if (loja.peca && ehTeste(atual().id)) return volta('pecas-teste-' + atual().id);
  if (entrouNoHistorico) {
    entrouNoHistorico = false;
    const vez = cena.vez;
    history.back();
    setTimeout(() => {
      if (loja.peca && vez == cena.vez) fechaPeca();
    }, 250);
  } else {
    try {
      history.replaceState(null, '', location.pathname + location.search);
    } catch {}
    fechaPeca();
  }
}

export function segueEndereco() {
  const endereco = location.hash.slice(1);
  if (loja.peca && enderecoDa(atual()) == endereco) return true;
  if (
    endereco.startsWith('kit-') &&
    existeKit(endereco.slice(4)) &&
    kitDe(endereco.slice(4)).artes.every((i) => aVenda(arteDe(i)))
  ) {
    abreKit(endereco.slice(4));
    return true;
  }
  if (endereco.startsWith('placa-') && existeArte(endereco.slice(6)) && aVenda(arteDe(endereco.slice(6)))) {
    const id = endereco.slice(6);
    abrePeca(id, null, ehTeste(id) ? { escolha: { efeito3d: true } } : undefined);
    return true;
  }
  return false;
}

export function ligaEnderecos() {
  addEventListener('hashchange', () => {
    if (cena.cheia && loja.peca && entrouNoHistorico && !location.hash) {
      history.pushState(null, '', '#' + enderecoDa(atual()));
      return telaCheia(false);
    }
    if (!segueEndereco()) {
      entrouNoHistorico = false;
      fechaPeca();
    }
  });
}
