import {
  $,
  campoDaFrase,
  escapa,
  escreveEm,
  marca,
  menosMovimento,
  palco,
  tela,
  tocado,
  todos,
  vibra,
} from '../apoio/dom';
import { alvo, aplicaPose, vaiParaPose } from '../cena/movimento';
import { montaPlaca } from '../cena/placa';
import { levantaRelevo, relevoNoKitPlano } from '../cena/relevo';
import { desenhaVerso } from '../cena/verso';
import { aproximaVerso, mostraVista, vistaBase } from '../cena/vistas';
import { ACABAMENTOS, acabamentoNaPeca, nomeNoPainel } from '../dados/acabamentos';
import { arteDe, imagemDa } from '../dados/artes';
import { SUGESTOES } from '../dados/frases';
import { KITS } from '../dados/kits';
import { COM_SERVIDOR } from '../dados/modo';
import { SENTIMENTOS } from '../dados/sentimentos';
import { cena } from '../estado/cena';
import { atual, kitAberto, loja } from '../estado/loja';
import { itemEmFalta, precos, relevoAprovado, relevoNaLoja } from '../estado/ajustes';
import { impresso, jeitosDe } from '../regras/relevo';
import { precoCheio, precoComDesconto, precosDa, quantasFrases, quantasPlacas, reais } from '../regras/preco';
import { voltaParaGaleria } from './abrir';
import { cartaoDoKit } from './cartoes';
import { mostraDiferenciais } from './diferenciais';
import { manda } from './compartilha';
import { marcaEtapa, vaiParaEtapa } from './etapas';
import { alternaFavorita } from './galeria';
import { mostraMateriaisDoTeste } from './teste-de-relevo';
import type { Acabamento, Relevo, Versao, Vista } from '../tipos';

export function atualizaPainel() {
  const arte = arteDe(atual().id);
  const comSuporte = atual().versao == 'par';
  const kit = kitAberto();
  const placas = quantasPlacas(atual());
  const preco = precosDa(atual(), precos());
  /** O que é opcional pode sair de graça, se o dono quiser. */
  const mais = (valor: number) => (valor ? 'Mais ' + reais(valor) : 'Sem custo');
  $('titulo').textContent = kit ? kit.nome : '';
  tela.setAttribute('aria-label', kit ? 'Kit ' + kit.nome : arte.frase);
  tela.style.setProperty('--parede', SENTIMENTOS[(kit || arte).sentimento][1]);
  tela.classList.toggle('ekit', !!kit);
  tela.classList.toggle('deit', arte.deitada);
  $('placas-juntas').className = 'junta q' + placas;
  $('subtitulo').textContent = kit ? 'Toque em uma para ver de perto' : 'Toque vira, dois dedos afastam';
  const kitDela = !kit && KITS.find((x) => x.artes.includes(arte.id) && (!loja.filtro.soReais || x.real));
  $('kit-da-placa').hidden = !kitDela;
  if (kitDela)
    $('kit-da-placa-cartao').innerHTML = cartaoDoKit(kitDela, true).replace(
      'class="kitc"',
      'class="kitc" style="background:#f9e8c9"',
    );
  const paredeLisa = kit && $('placas-juntas').querySelector<HTMLElement>('.lisok');
  $('placas-juntas').innerHTML = kit
    ? `<div class="fila">${kit.artes.map((i, j) => `<div><button class="placa" style="--i:${j}" data-foca="${i}" aria-label="Ver de perto: ${escapa(arteDe(i).frase)}"><img src="${imagemDa(arteDe(i))}" alt="" draggable="false"></button></div>`).join('')}</div>`
    : '';
  if (paredeLisa) $('placas-juntas').prepend(paredeLisa);
  mostraPlacasDoKit();
  const relevo = kit
    ? kit.artes.every(relevoAprovado) && ({ nome: 'As ' + placas } as Relevo)
    : relevoAprovado(arte.id);
  tela.classList.toggle('tem3d', !!relevo);
  // em falta: o botão fica, desligado, para o painel não mudar de altura e a pessoa saber que ela tem o efeito
  const tem = kit ? !itemEmFalta({ ...atual(), efeito3d: true }) && relevo : relevoNaLoja(arte.id);
  $<HTMLButtonElement>('efeito-3d').disabled = !tem;
  mostraAcabamentos(kit ? undefined : tem || undefined);
  if (kit && atual().efeito3d) relevoNoKitPlano(kit);
  if (relevo) {
    marca($('efeito-3d'), 'aria-checked', !!atual().efeito3d);
    $('efeito-3d-nome').textContent = !tem
      ? 'Em falta por enquanto'
      : tem.acabamentos && (atual().efeito3d || tem.acabamentos.length == 1)
        ? nomeNoPainel(acabamentoNaPeca(tem, atual().acabamento), tem.acabamentos.length)
        : tem.nome + (kit || jeitosDe(tem).some(impresso) ? ' em relevo' : ' em acrílico');
    $('preco-3d').textContent = tem ? mais(preco.efeito3d) : '';
  }
  mostraDiferenciais();
  mostraMateriaisDoTeste(escolheAcabamento);
  marca($('versao-par'), 'aria-checked', comSuporte);
  marca($('versao-cola'), 'aria-checked', !comSuporte);
  $('preco-par').textContent = reais(preco.par) + (kit ? ` as ${placas}` : '');
  $('preco-cola').textContent = reais(preco.cola) + (kit ? ` as ${placas}` : '');
  $('escrita').hidden = !comSuporte;
  $('sem-verso').hidden = comSuporte;
  marca($('com-caixa'), 'aria-checked', !!atual().caixa);
  marca($('sem-caixa'), 'aria-checked', !atual().caixa);
  $('preco-sem-caixa').textContent = 'Sem custo';
  $('preco-caixa').textContent = mais(preco.caixa);
  $('com-caixa-nota').textContent = kit ? 'Uma para o kit todo' : 'Pronta para presentear';
  campoDaFrase.placeholder = kit
    ? 'Escolha a placa e escreva.' + (preco.frase ? ` Mais ${reais(preco.frase)} por frase` : '')
    : 'Escreva e veja gravar. Opcional' + (preco.frase ? `, mais ${reais(preco.frase)}` : '');
  marca($('letra-mao'), 'aria-pressed', atual().letra == 'mao');
  marca($('letra-delicada'), 'aria-pressed', atual().letra != 'mao');
  $('contador').textContent = `${atual().frase.length} de 90`;
  marca($('favoritar'), 'aria-pressed', loja.favoritas.includes(arte.id));
  atualizaTotal();
  marcaEtapa();
}

/** As amostras do que a peça aceita entram no lugar do preço quando o efeito liga: o painel não muda de altura. */
function mostraAcabamentos(relevo?: Relevo) {
  const id = relevo ? acabamentoNaPeca(relevo, atual().acabamento) : '';
  const temEscolha = (relevo?.acabamentos?.length ?? 0) > 1;
  tela.classList.toggle('acrilico', temEscolha);
  tela.classList.toggle('muitos', (relevo?.acabamentos?.length ?? 0) > 3);
  $('acabamentos').hidden = !temEscolha;
  if (!$('acabamentos').firstChild)
    $('acabamentos').innerHTML = ACABAMENTOS.map(
      (x) => `<button role="radio" data-acabamento="${x.id}" aria-label="${x.nome}"><i></i></button>`,
    ).join('');
  todos('button', $('acabamentos')).forEach((x) => {
    marca(x, 'aria-checked', x.dataset.acabamento == id);
    x.hidden = !relevo?.acabamentos?.includes(x.dataset.acabamento as Acabamento);
  });
  if (tela.dataset.acrilico != id) tela.dataset.acrilico = id;
}

function escolheAcabamento(id: Acabamento) {
  atual().acabamento = id;
  atualizaPainel();
  vibra();
  aplicaPose(); // a sombra do espelho é cheia, a do transparente não
  if (atual().vista == 'verso') mostraVista(vistaBase(), true);
}

function mostraPlacasDoKit() {
  const kit = kitAberto();
  $('qual-placa').hidden = !kit;
  $('qual-placa').innerHTML = kit
    ? kit.artes
        .map(
          (i) =>
            `<button data-foca="${i}" aria-pressed="${i == atual().id}" aria-label="Gravar em: ${escapa(arteDe(i).frase)}"><img src="${imagemDa(arteDe(i))}" alt="">${atual().frases[i]?.trim() ? '<svg><use href="#estrela"/></svg>' : ''}</button>`,
        )
        .join('')
    : '';
}

export function focaPlaca(id: string, vista: Vista) {
  cena.relevoPronto = '';
  atual().id = id;
  atual().frase = campoDaFrase.value = atual().frases[id] || '';
  cena.fraseAnterior = '';
  montaPlaca();
  mostraPlacasDoKit();
  $('contador').textContent = `${atual().frase.length} de 90`;
  marca($('favoritar'), 'aria-pressed', loja.favoritas.includes(id));
  mostraVista(vista);
}

function anotaFrase(frase: string) {
  atual().frase = frase;
  if (atual().kit) {
    const tinhaFrase = !!atual().frases[atual().id]?.trim();
    atual().frases[atual().id] = frase;
    if (tinhaFrase != !!frase.trim()) mostraPlacasDoKit();
  }
}

function atualizaTotal() {
  const cheio = precoCheio(atual(), precos());
  const comDesconto = precoComDesconto(atual(), precos());
  const extras = [
    ...(atual().kit ? [quantasPlacas(atual()) + ' placas'] : []),
    atual().efeito3d ? 'efeito 3D' : '',
    quantasFrases(atual())
      ? atual().kit
        ? quantasFrases(atual()) + (quantasFrases(atual()) == 1 ? ' frase' : ' frases')
        : 'com frase'
      : '',
    atual().caixa ? 'com caixa' : '',
  ]
    .filter(Boolean)
    .join(', ');
  $('total').textContent = reais(comDesconto);
  $('nota').innerHTML =
    (comDesconto < cheio ? `<s>${reais(cheio)}</s> ` : '') +
    (extras || (atual().versao == 'par' ? 'mesa e parede' : 'só colar'));
  const frases = quantasFrases(atual());
  escreveEm(
    'resumo-estrutura',
    atual().efeito3d ? 'Com efeito 3D' : atual().versao == 'par' ? 'Mesa e parede' : 'Só colar',
  );
  escreveEm(
    'resumo-verso',
    !frases
      ? 'Sem frase'
      : atual().kit
        ? frases + (frases == 1 ? ' frase' : ' frases')
        : '“' + atual().frase.trim() + '”',
  );
  escreveEm('resumo-presente', atual().caixa ? 'Com caixa' : 'Sem caixa');
}

export function ligaPersonalizacao() {
  $('vistas').onclick = (e) => {
    const b = tocado(e, '[data-v]');
    if (b) b.dataset.v == 'verso' ? aproximaVerso() : mostraVista(b.dataset.v as Vista);
  };
  $('versao-par').onclick = () => trocaVersao('par');
  $('versao-cola').onclick = () => trocaVersao('cola');
  $('trocar-para-par').onclick = () => {
    trocaVersao('par');
    vaiParaEtapa(1);
  };
  // não tira o foco do texto (nem fecha o teclado) ao tocar nos botões ao lado
  $('escrita').addEventListener('mousedown', (e) => {
    if (tocado(e, 'button')) e.preventDefault();
  });
  campoDaFrase.oninput = () => {
    anotaFrase(campoDaFrase.value.replace(/\n{2,}/g, '\n'));
    $('contador').textContent = `${atual().frase.length} de 90`;
    if (atual().vista != 'verso') aproximaVerso();
    desenhaVerso();
    atualizaTotal();
  };
  $('ideia').onclick = () => {
    anotaFrase((campoDaFrase.value = SUGESTOES[proximaSugestao++ % SUGESTOES.length]));
    cena.fraseAnterior = '';
    aproximaVerso();
    desenhaVerso();
    atualizaPainel();
  };
  $('letra-mao').onclick = () => {
    atual().letra = 'mao';
    desenhaVerso();
    atualizaPainel();
    aproximaVerso();
  };
  $('letra-delicada').onclick = () => {
    atual().letra = 'del';
    desenhaVerso();
    atualizaPainel();
    aproximaVerso();
  };
  $('efeito-3d').onclick = ligaRelevo;
  $('acabamentos').onclick = (e) => {
    const b = tocado(e, '[data-acabamento]');
    if (b) escolheAcabamento(b.dataset.acabamento as Acabamento);
  };
  $('com-caixa').onclick = () => escolheCaixa(true);
  $('sem-caixa').onclick = () => escolheCaixa(false);
  $('voltar').onclick = voltaParaGaleria;
  $('favoritar').onclick = () => alternaFavorita(atual().id);
  $('mandar').onclick = () => {
    const kit = kitAberto();
    const [tipo, id] = kit ? ['kit', kit.id] : ['placa', atual().id];
    // com servidor, o link leva a foto e o nome da placa para a prévia da conversa
    const url = COM_SERVIDOR ? `/${tipo}/${id}` : `#${tipo}-${id}`;
    void manda(kit ? 'Kit ' + kit.nome : arteDe(id).frase, new URL(url, location.href).href);
  };
}

const trocaVersao = (versao: Versao) => {
  if (atual().versao == versao) return mostraVista(vistaBase());
  atual().versao = versao;
  montaPlaca();
  atualizaPainel();
  mostraVista(vistaBase());
};

let proximaSugestao = 0;

const escolheCaixa = (comCaixa: boolean) => {
  const acabouDePor = comCaixa && !atual().caixa;
  atual().caixa = comCaixa;
  atualizaPainel();
  mostraVista(comCaixa ? 'caixa' : vistaBase());
  if (acabouDePor) {
    setTimeout(() => palco.classList.add('fechada'), 650);
    setTimeout(() => palco.classList.remove('fechada'), 1900);
  }
};

let vezDoRelevo = 0;

/** Liga o efeito 3D: o detalhe sobe e a placa dá uma viradinha para mostrar o espaço atrás dele. */
function ligaRelevo() {
  atual().efeito3d = !atual().efeito3d;
  atualizaPainel();
  $('placas-juntas').classList.add('pousou');
  const vez = ++vezDoRelevo;
  const id = atual().id;
  vibra();
  if (!atual().efeito3d || atual().kit) {
    if (atual().kit) levantaRelevo();
    return mostraVista(vistaBase(), true);
  }
  levantaRelevo().then((ok) => {
    if (!ok || vez != vezDoRelevo || loja.peca?.id != id || !atual().efeito3d) return;
    mostraVista(vistaBase(), true);
    if (menosMovimento) return;
    const antes = { ...alvo };
    const naParede = atual().vista == 'parede';
    const virada = naParede ? -30 : -44;
    vaiParaPose(antes.giro + virada, antes.inclinacao, antes.camera, false, naParede ? virada : 0);
    setTimeout(() => {
      if (loja.peca?.id == id && vez == vezDoRelevo && alvo.giro == antes.giro + virada)
        vaiParaPose(antes.giro, antes.inclinacao, antes.camera);
    }, 1000);
  });
}
