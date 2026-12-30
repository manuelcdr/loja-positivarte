// Escolher o relevo na própria arte: um toque acha o elemento, uma área marcada ajuda a achar, e o pincel acerta o
// resto. Devolve o PNG do relevo, igual ao que a pessoa mandaria pronto. Abre por cima da tela em que ela estava.
import { $, menosMovimento, tocado, todos, um, vibra } from '../apoio/dom';
import { abreArte, contornosDe, pngDoRelevo, selecaoDoPng, type Contorno } from '../pecas/escolhe';
import { olhaArte } from '../pecas/olho';
import { contornoDoRecorte } from '../regras/recorte';
import {
  comPedaco,
  formaDoCorte,
  palpitesQueServem,
  pedacoTocado,
  type Area,
  type FormaPronta,
  type Marca,
  type Pedaco,
  type Resposta,
} from '../regras/selecao';

/** O último elemento achado: dá para trocar por um maior ou menor, e o contorno dele, sem começar de novo. */
interface Achado {
  /** a seleção antes dele */
  base: Uint8Array;
  marca: Marca;
  resposta: Resposta;
  ordem: number[];
  n: number;
  contornos: Record<Contorno, Pedaco>;
  contorno: Contorno;
  tira: boolean;
}
interface Estado {
  selecao: Uint8Array;
  achado?: Achado;
}

/** Saiu e voltou, ou quer mudar o que já usou? Continua de onde estava, com a borda à parte. */
let rascunho: { chave: string; estado: Estado; borda: number; engrossada: boolean } | undefined;

/** O rascunho da peça vira o do teste que saiu dele: a próxima escolha na peça começa limpa. */
export function passaRascunho(de: string, para: string) {
  if (rascunho?.chave == de) rascunho.chave = para;
}

const MAIS_DESFAZER = 12;
/** Em mm. */
const MAIOR_BORDA = 3;
const PASSO_DA_BORDA = 0.5;
const MAIOR_ZOOM = 8;
/** Em pontos da tela: menos que isso é um toque, e não um arrasto. */
const TREMIDA = 9;

const COMO_USAR = 'Toque no elemento, ou arraste o dedo em volta dele.';

const escolhas = (nome: string, rotulo: string, opcoes: [string, string][]) =>
  `<div class="escolha" role="group" aria-label="${rotulo}">${opcoes
    .map(([id, texto]) => `<button type="button" data-${nome}="${id}">${texto}</button>`)
    .join('')}</div>`;

const HTML =
  '<header class="ftopo"><button type="button" class="ic" data-faz="sai" aria-label="Voltar, sem escolher">' +
  '<svg viewBox="0 0 24 24" class="ln"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg></button>' +
  '<h1 id="escolher-titulo" tabindex="-1">Escolher o relevo</h1>' +
  '<button type="button" class="cta" data-faz="usa" disabled>Usar</button></header>' +
  '<div class="mesa-da-arte"><div class="arte-na-mesa"><canvas></canvas><svg aria-hidden="true">' +
  '<g><path class="apagado" fill-rule="evenodd"/><path class="corte"/><path class="fina"/></g>' +
  '<path class="risco"/><rect class="marcada"/></svg></div></div>' +
  '<div class="ferramentas"><div class="fala"><p role="status"></p>' +
  '<button type="button" class="leve" data-faz="engrossa" hidden>Engrossar</button><i hidden></i></div>' +
  `<div class="fileira">${escolhas('modo', 'Como escolher', [
    ['elemento', 'Elemento'],
    ['pincel', 'Pincel'],
  ])}${escolhas('acao', 'O que fazer', [
    ['soma', 'Somar'],
    ['tira', 'Tirar'],
  ])}</div>` +
  '<div class="fileira do-elemento"><div class="escolha" role="group" aria-label="Tamanho do elemento">' +
  '<button type="button" data-faz="menor">Menor</button><button type="button" data-faz="maior">Maior</button></div>' +
  `${escolhas('contorno', 'Contorno do elemento', [
    ['rente', 'Só a tinta'],
    ['cheia', 'Cheio'],
  ])}</div>` +
  '<label class="fileira do-pincel" hidden><span>Pincel</span><input type="range" name="pincel" min="1" max="20" value="6"><output></output></label>' +
  '<div class="fileira"><div class="escolha a-borda" role="group" aria-label="Borda em volta do relevo">' +
  '<button type="button" data-borda="-1" aria-label="Menos borda">−</button><output></output>' +
  '<button type="button" data-borda="1" aria-label="Mais borda">+</button></div>' +
  '<button type="button" class="ic" data-faz="desfaz" aria-label="Desfazer"><svg viewBox="0 0 24 24" class="ln"><path d="M8.5 5 4 9.500l4.500 4.500M4.500 9.500H14a5.500 5.500 0 0 1 0 11h-3"/></svg></button>' +
  '<button type="button" class="leve" data-faz="limpa">Limpar</button></div></div>';

const emMm = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mm';

/**
 * Abre a seleção sobre a arte. `chave` diz de que arte se fala, para continuar um rascunho; `antes` é um relevo já
 * feito, de onde começar. Devolve null se a pessoa voltou sem usar.
 */
export async function escolheRelevo(chave: string, arte: Blob, antes?: Blob): Promise<Blob | null> {
  const aberta = await abreArte(arte);
  const { folha } = aberta;
  const caixa = document.createElement('section');
  caixa.className = 'escolher';
  caixa.setAttribute('role', 'dialog');
  caixa.setAttribute('aria-modal', 'true');
  caixa.setAttribute('aria-labelledby', 'escolher-titulo');
  caixa.innerHTML = HTML;
  const mesa = um('.mesa-da-arte', caixa);
  const naMesa = um('.arte-na-mesa', caixa);
  const desenho = um<SVGSVGElement>('svg', naMesa);
  um('canvas', naMesa).replaceWith(aberta.tela);
  desenho.setAttribute('viewBox', `0 0 ${folha.largura} ${folha.altura}`);
  const parte = <T extends Element = SVGPathElement>(classe: string) => um<T>('.' + classe, desenho);
  const botao = (faz: string) => um<HTMLButtonElement>(`[data-faz="${faz}"]`, caixa);
  const tamanhoDoPincel = um<HTMLInputElement>('[name="pincel"]', caixa);

  const continua = rascunho?.chave == chave ? rascunho : undefined;
  let agora: Estado = continua?.estado ?? {
    selecao: antes ? await selecaoDoPng(antes, aberta) : new Uint8Array(folha.largura * folha.altura),
  };
  let borda = continua?.borda ?? 0;
  let engrossada = continua?.engrossada ?? false;
  const passados: Estado[] = [];
  let modo: 'elemento' | 'pincel' = 'elemento';
  let tira = false;
  let forma: FormaPronta | null = null;
  let responde: ((marca: Marca) => Promise<Resposta>) | undefined;
  /** o toque que chegou antes de a IA estar pronta */
  let pendente: Marca | undefined;
  let ocupado = false;
  let fechada = false;

  const fala = (texto: string) => {
    const p = um('.fala p', caixa);
    if (p.textContent != texto) p.textContent = texto;
  };
  const anda = (parte: number) => {
    const barra = um('.fala i', caixa);
    barra.hidden = !parte;
    barra.style.transform = `scaleX(${Math.min(1, parte)})`;
  };

  /** O que está escolhido, em palavras. */
  function conta() {
    if (!forma) return fala(responde ? COMO_USAR : 'Preparando...');
    if (forma.finas) return fala('Em azul, menos de 1 mm: pode quebrar no corte.');
    const [l, a] = [forma.m.largura, forma.m.altura].map((n) =>
      Math.max(1, Math.round((n - 2 * Math.ceil((borda + 2) * folha.porMm)) / folha.porMm)),
    );
    const quantos = forma.soltos == 1 ? '1 pedaço' : forma.soltos + ' pedaços';
    const medidas = `${quantos}, ${l} x ${a} mm.`;
    // com o Engrossar do lado, só cabem duas linhas curtas
    fala(engrossada ? medidas : `${medidas} Toque em outro elemento para ${tira ? 'tirar' : 'somar'}.`);
  }

  function redesenha() {
    forma = formaDoCorte(agora.selecao, folha, { borda, engrossada });
    const linha = forma ? contornoDoRecorte(forma.m).join('') : '';
    um('g', desenho).setAttribute('transform', `translate(${forma?.x ?? 0} ${forma?.y ?? 0})`);
    parte('corte').setAttribute('d', linha);
    // a folha inteira com a forma vazada: o que não foi escolhido fica apagado
    const { largura: l, altura: a } = folha;
    parte('apagado').setAttribute('d', forma ? `M${-forma.x} ${-forma.y}h${l}v${a}h${-l}Z${linha}` : '');
    parte('fina').setAttribute('d', forma?.finas ? contornoDoRecorte(forma.finas).join('') : '');
    acertaBotoes();
    conta();
  }

  function acertaBotoes() {
    const { achado } = agora;
    const lugar = achado ? achado.ordem.indexOf(achado.n) : -1;
    botao('usa').disabled = !forma;
    botao('menor').disabled = lugar < 1;
    botao('maior').disabled = !achado || lugar == achado.ordem.length - 1;
    botao('desfaz').disabled = !passados.length;
    botao('limpa').disabled = !forma;
    botao('engrossa').hidden = !forma?.finas && !(engrossada && forma);
    botao('engrossa').setAttribute('aria-pressed', String(engrossada));
    for (const [nome, valor] of [
      ['modo', modo],
      ['acao', tira ? 'tira' : 'soma'],
      ['contorno', achado?.contorno],
    ] as const)
      for (const b of todos<HTMLButtonElement>(`[data-${nome}]`, caixa)) {
        b.setAttribute('aria-pressed', String(b.dataset[nome] == valor));
        if (nome == 'contorno') b.disabled = !achado;
      }
    um('.do-elemento', caixa).hidden = modo != 'elemento';
    um('.do-pincel', caixa).hidden = modo != 'pincel';
    um('.a-borda output', caixa).textContent = borda ? 'Borda ' + emMm(borda) : 'Sem borda';
    um<HTMLButtonElement>('[data-borda="-1"]', caixa).disabled = !borda;
    um<HTMLButtonElement>('[data-borda="1"]', caixa).disabled = borda >= MAIOR_BORDA;
    um('.do-pincel output', caixa).textContent = emMm(Number(tamanhoDoPincel.value));
    rascunho = { chave, estado: agora, borda, engrossada };
  }

  function troca(novo: Estado) {
    passados.push(agora);
    if (passados.length > MAIS_DESFAZER) passados.shift();
    agora = novo;
    redesenha();
  }

  const comAchado = (achado: Achado): Estado => ({
    achado,
    selecao: comPedaco(achado.base, folha, achado.contornos[achado.contorno], achado.tira),
  });

  /** Põe outro palpite no lugar do último elemento. */
  function outroTamanho(passo: number) {
    const { achado } = agora;
    if (!achado) return;
    const n = achado.ordem[achado.ordem.indexOf(achado.n) + passo];
    if (n === undefined) return;
    const { melhor: contorno, ...contornos } = contornosDe(aberta, achado.resposta, n, achado.marca);
    agora = comAchado({ ...achado, n, contornos, contorno });
    redesenha();
  }

  async function procura(marca: Marca) {
    if (tira && 'ponto' in marca) {
      const solto = pedacoTocado(agora.selecao, folha, marca.ponto);
      if (solto) return troca({ selecao: comPedaco(agora.selecao, folha, solto, true) });
    }
    if (!responde || ocupado) {
      pendente = marca;
      if (!responde && !ocupado) void prepara();
      return;
    }
    ocupado = true;
    caixa.classList.add('procurando');
    try {
      const resposta = await responde(marca);
      if (fechada) return;
      const { ordem, melhor: n } = palpitesQueServem(resposta, folha, marca);
      if (n === undefined)
        fala(
          'ponto' in marca
            ? 'Não achei um elemento só aí. Arraste o dedo em volta dele, ou use o pincel.'
            : 'Não achei o elemento. Tente uma área mais justa, ou use o pincel.',
        );
      else {
        const { melhor: contorno, ...contornos } = contornosDe(aberta, resposta, n, marca);
        troca(comAchado({ base: agora.selecao, marca, resposta, ordem, n, contornos, contorno, tira }));
        vibra();
      }
    } catch {
      fala('Não consegui olhar esse pedaço. Tente de novo, ou use o pincel.');
    } finally {
      ocupado = false;
      caixa.classList.remove('procurando');
    }
    const outro = pendente;
    pendente = undefined;
    if (outro && !fechada) await procura(outro);
  }

  /** Baixa a IA, se for a primeira vez, e deixa ela olhar a arte. O pincel já funciona enquanto isso. */
  async function prepara() {
    ocupado = true;
    let baixando = false;
    try {
      responde = await olhaArte(aberta.tela, folha, (parte) => {
        if (fechada) return;
        baixando ||= parte < 0.2;
        anda(parte);
        if (!forma && baixando)
          fala(
            parte < 1
              ? `Baixando a seleção, ${Math.round(parte * 100)}%. É só na primeira vez.`
              : 'Olhando a arte...',
          );
        else if (!forma) fala('Olhando a arte...');
      });
      ocupado = false;
      if (fechada) return;
      conta();
      const primeiro = pendente;
      pendente = undefined;
      if (primeiro) await procura(primeiro);
    } catch {
      ocupado = false;
      pendente = undefined;
      if (!fechada)
        fala('Não deu para preparar a seleção. Confira a internet e toque de novo, ou use o pincel.');
    }
    anda(0);
  }

  // aproximar: a mesa não rola, quem anda é a arte
  const olhar = { zoom: 1, x: 0, y: 0 };
  function poeNaMesa() {
    const { clientWidth: l, clientHeight: a } = mesa;
    const cabe = Math.min((l - 24) / folha.largura, (a - 20) / folha.altura);
    const [w, h] = [folha.largura * cabe, folha.altura * cabe];
    naMesa.style.width = w + 'px';
    naMesa.style.height = h + 'px';
    // a arte sempre encosta na mesa: não dá para perdê-la de vista
    const limite = (tamanho: number, espaco: number) => Math.max(0, (tamanho * olhar.zoom - espaco) / 2 + 24);
    const [mx, my] = olhar.zoom > 1 ? [limite(w, l), limite(h, a)] : [0, 0];
    olhar.x = Math.min(mx, Math.max(-mx, olhar.x));
    olhar.y = Math.min(my, Math.max(-my, olhar.y));
    naMesa.style.transform = `translate(${olhar.x}px,${olhar.y}px) scale(${olhar.zoom})`;
    // as linhas ficam da mesma grossura em qualquer zoom
    desenho.style.setProperty('--ponto', String(1 / cabe / olhar.zoom));
  }
  /** Aproxima sem tirar do lugar o ponto da tela que está em (x, y). */
  function aproxima(zoom: number, x: number, y: number) {
    const novo = Math.min(MAIOR_ZOOM, Math.max(1, zoom));
    const { left, top, width, height } = mesa.getBoundingClientRect();
    const [cx, cy] = [x - left - width / 2, y - top - height / 2];
    olhar.x = cx - ((cx - olhar.x) * novo) / olhar.zoom;
    olhar.y = cy - ((cy - olhar.y) * novo) / olhar.zoom;
    olhar.zoom = novo;
    poeNaMesa();
  }

  const naFolha = (x: number, y: number): [number, number] => {
    const { left, top, width, height } = naMesa.getBoundingClientRect();
    return [
      Math.min(folha.largura - 1, Math.max(0, ((x - left) / width) * folha.largura)),
      Math.min(folha.altura - 1, Math.max(0, ((y - top) / height) * folha.altura)),
    ];
  };

  const dedos = new Map<number, { x: number; y: number }>();
  /** por onde o dedo passou, em pontos da folha. null = o gesto virou zoom */
  let rastro: [number, number][] | null = null;
  let arrastou = false;
  let inicio = { x: 0, y: 0 };

  const limpaRastro = () => {
    rastro = null;
    parte('risco').setAttribute('d', '');
    parte<SVGRectElement>('marcada').setAttribute('width', '0');
  };
  const areaDoRastro = (): Area => {
    const [xs, ys] = [0, 1].map((i) => rastro!.map((p) => p[i]));
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  };

  mesa.onpointerdown = (e) => {
    if (e.button) return;
    mesa.setPointerCapture(e.pointerId);
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (dedos.size > 1) return limpaRastro();
    inicio = { x: e.clientX, y: e.clientY };
    arrastou = false;
    rastro = [naFolha(e.clientX, e.clientY)];
    if (modo == 'pincel') mostraRastro();
  };
  mesa.onpointermove = (e) => {
    const dedo = dedos.get(e.pointerId);
    if (!dedo) return;
    if (dedos.size == 2) {
      const outro = [...dedos].find(([id]) => id != e.pointerId)![1];
      const abertura = (p: { x: number; y: number }) =>
        Math.max(20, Math.hypot(p.x - outro.x, p.y - outro.y));
      const novo = { x: e.clientX, y: e.clientY };
      olhar.x += (novo.x - dedo.x) / 2;
      olhar.y += (novo.y - dedo.y) / 2;
      aproxima(
        (olhar.zoom * abertura(novo)) / abertura(dedo),
        (novo.x + outro.x) / 2,
        (novo.y + outro.y) / 2,
      );
    }
    dedo.x = e.clientX;
    dedo.y = e.clientY;
    if (!rastro) return;
    arrastou ||= Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > TREMIDA;
    rastro.push(naFolha(e.clientX, e.clientY));
    if (arrastou || modo == 'pincel') mostraRastro();
  };
  mesa.onpointerup = (e) => {
    dedos.delete(e.pointerId);
    if (!rastro || dedos.size) return;
    const gesto = rastro;
    const area = areaDoRastro();
    limpaRastro();
    if (modo == 'pincel') return passaPincel(gesto);
    const grande = Math.max(area[2] - area[0], area[3] - area[1]) > 3 * folha.porMm;
    void procura(arrastou && grande ? { area } : { ponto: gesto[0] });
  };
  mesa.onpointercancel = (e) => {
    dedos.delete(e.pointerId);
    limpaRastro();
  };
  mesa.onwheel = (e) => {
    e.preventDefault();
    aproxima(olhar.zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)), e.clientX, e.clientY);
  };

  const grossura = () => Number(tamanhoDoPincel.value) * folha.porMm;
  function mostraRastro() {
    if (modo == 'pincel') {
      const risco = parte('risco');
      risco.setAttribute('stroke-width', String(grossura()));
      risco.setAttribute('d', 'M' + rastro!.map((p) => p.map(Math.round).join(' ')).join('L') + 'l.1 0');
      return;
    }
    const [x0, y0, x1, y1] = areaDoRastro();
    const marcada = parte<SVGRectElement>('marcada');
    for (const [nome, valor] of Object.entries({ x: x0, y: y0, width: x1 - x0, height: y1 - y0 }))
      marcada.setAttribute(nome, String(valor));
  }

  function passaPincel(gesto: [number, number][]) {
    const raio = grossura() / 2;
    const [xs, ys] = [0, 1].map((i) => gesto.map((p) => p[i]));
    const x = Math.max(0, Math.floor(Math.min(...xs) - raio));
    const y = Math.max(0, Math.floor(Math.min(...ys) - raio));
    const largura = Math.min(folha.largura, Math.ceil(Math.max(...xs) + raio)) - x;
    const altura = Math.min(folha.altura, Math.ceil(Math.max(...ys) + raio)) - y;
    const tela = document.createElement('canvas');
    tela.width = largura;
    tela.height = altura;
    const pincel = tela.getContext('2d', { willReadFrequently: true })!;
    pincel.lineWidth = 2 * raio;
    pincel.lineCap = pincel.lineJoin = 'round';
    pincel.beginPath();
    gesto.forEach(([a, b], i) => (i ? pincel.lineTo(a - x, b - y) : pincel.moveTo(a - x, b - y)));
    pincel.lineTo(gesto.at(-1)![0] - x + 0.1, gesto.at(-1)![1] - y);
    pincel.stroke();
    const { data } = pincel.getImageData(0, 0, largura, altura);
    const v = Float32Array.from({ length: largura * altura }, (_, p) => data[p * 4 + 3] / 255);
    troca({ selecao: comPedaco(agora.selecao, folha, { x, y, m: { largura, altura, v } }, tira) });
  }

  const FAZ: Record<string, () => void> = {
    sai: () => sai(null),
    usa: () => void usa(),
    menor: () => outroTamanho(-1),
    maior: () => outroTamanho(1),
    desfaz: () => {
      agora = passados.pop() ?? agora;
      redesenha();
    },
    limpa: () => troca({ selecao: new Uint8Array(folha.largura * folha.altura) }),
    engrossa: () => {
      engrossada = !engrossada;
      redesenha();
    },
  };
  caixa.onclick = (e) => {
    const b = tocado(e, 'button');
    if (!b) return;
    if (b.dataset.faz) return FAZ[b.dataset.faz]();
    if (b.dataset.contorno && agora.achado) {
      agora = comAchado({ ...agora.achado, contorno: b.dataset.contorno as Contorno });
      return redesenha();
    }
    if (b.dataset.borda) {
      borda += Number(b.dataset.borda) * PASSO_DA_BORDA;
      return redesenha();
    }
    if (b.dataset.modo) modo = b.dataset.modo as typeof modo;
    if (b.dataset.acao) tira = b.dataset.acao == 'tira';
    acertaBotoes();
    if (responde && !ocupado) conta();
  };
  tamanhoDoPincel.oninput = acertaBotoes;
  const noTeclado = (e: KeyboardEvent) => {
    if (e.key == 'Escape') {
      e.stopPropagation();
      sai(null);
    } else if (e.key == 'z' && (e.ctrlKey || e.metaKey) && passados.length) {
      e.preventDefault();
      FAZ.desfaz();
    }
  };

  let resultado: Blob | null = null;
  async function usa() {
    if (!forma) return;
    botao('usa').disabled = true;
    fala('Recortando...');
    try {
      sai(await pngDoRelevo(arte, aberta, forma));
    } catch (erro) {
      botao('usa').disabled = false;
      fala((erro as Error).message);
    }
  }

  let fecha: () => void = () => {};
  let entrou = false;
  /** Pelo histórico, para o voltar do celular fechar só esta tela, e não a de trás. */
  function sai(png: Blob | null) {
    resultado = png;
    if (entrou) history.back();
    else fecha();
  }
  const foco = document.activeElement as HTMLElement | null;
  const fechou = new Promise<Blob | null>((pronto) => {
    fecha = () => {
      if (fechada) return;
      fechada = true;
      removeEventListener('popstate', fecha);
      removeEventListener('resize', poeNaMesa);
      removeEventListener('keydown', noTeclado, true);
      $('folha').inert = false;
      caixa.remove();
      foco?.focus({ preventScroll: true });
      pronto(resultado);
    };
  });
  document.body.append(caixa);
  if (!menosMovimento) caixa.animate([{ opacity: 0 }, { opacity: 1 }], 160);
  $('folha').inert = true;
  try {
    history.pushState({ ...history.state, escolhendo: true }, '');
    entrou = true;
  } catch {
    // dentro de outra página o navegador pode recusar: o botão de voltar continua funcionando
  }
  addEventListener('popstate', fecha);
  addEventListener('resize', poeNaMesa);
  addEventListener('keydown', noTeclado, true);
  poeNaMesa();
  redesenha();
  $('escolher-titulo').focus({ preventScroll: true });
  void prepara();
  return fechou;
}
