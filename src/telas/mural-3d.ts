import { menosMovimento, pausa, todos, um } from '../apoio/dom';
import { internetFraca } from '../cena/fotos';
import { carregaRelevo } from '../cena/relevo';
import { pintaRelevoPlano } from '../cena/relevo-plano';
import { arteDe } from '../dados/artes';
import { loja } from '../estado/loja';
import type { Mural } from '../regras/mural';

// O relevo de cada placa sorteada é pintado uma vez, perto de aparecer, e guardado: filtrar ou buscar
// redesenha o mural, e a mesma imagem volta para o cartão sem piscar.
// A chave leva o acabamento: se ele sair de linha, a placa ganha outra imagem.
const prontas = new Map<string, HTMLImageElement>();
const pedidas = new Set<string>();

const chaveDe = (id: string, mural: Mural) => `${id}/${mural.com3d.get(id) ?? ''}`;

function poeNoCartao(id: string, mural: Mural, surgindo = false) {
  const cartao = document.querySelector<HTMLElement>(`#grade [data-abre="${id}"]`);
  if (!cartao || cartao.querySelector('.alto')) return;
  const imagem = prontas.get(chaveDe(id, mural))!;
  cartao.append(imagem);
  cartao.setAttribute('aria-label', arteDe(id).frase + ', com efeito 3D');
  if (surgindo && !menosMovimento)
    imagem.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: 'ease-out' });
}

/** Pintar no meio da rolagem engasga o dedo, e com uma placa aberta atrasa a cena: espera a galeria descansar. */
let ultimaRolagem = 0;
addEventListener('scroll', () => (ultimaRolagem = performance.now()), { passive: true });
async function galeriaParada() {
  while (loja.peca || performance.now() - ultimaRolagem < 140) await pausa(60);
}

/** Só do mural: a fila das cenas não pode esperar por esta. */
let fila = Promise.resolve();

async function pinta(id: string, mural: Mural) {
  const chave = chaveDe(id, mural);
  if (pedidas.has(chave)) return;
  pedidas.add(chave);
  const folhas = await carregaRelevo(id, mural.com3d.get(id));
  if (!folhas) return void pedidas.delete(chave);
  fila = fila.then(async () => {
    await galeriaParada();
    const folha = pintaRelevoPlano(id, folhas, folhas[4].naturalWidth, mural.com3d.get(id));
    // vira imagem comum: o navegador descarta da memória as que saem da tela, e a pintura solta não
    const arquivo = await new Promise<Blob | null>((r) => folha.toBlob(r, 'image/jpeg', 0.9));
    folha.width = 0;
    if (!arquivo) return;
    const imagem = new Image();
    imagem.className = 'alto';
    imagem.alt = '';
    imagem.draggable = false;
    imagem.src = URL.createObjectURL(arquivo);
    await imagem.decode().catch(() => {});
    prontas.set(chave, imagem);
    // o mural pode ter sido sorteado de novo enquanto pintava
    if (mural == muralNaTela) poeNoCartao(id, mural, true);
    await pausa(16); // um respiro entre uma pintura e outra, para a rolagem não engasgar
  });
}

let muralNaTela: Mural | undefined;
let vigia: IntersectionObserver | undefined;

/** Chame depois de desenhar os cartões. */
export function mostraRelevos(mural: Mural) {
  vigia?.disconnect();
  vigia = undefined;
  muralNaTela = mural;
  const cartoes = todos('[data-abre]', um('#grade')).filter((x) => mural.com3d.has(x.dataset.abre!));
  const faltam = cartoes.filter((x) => !prontas.has(chaveDe(x.dataset.abre!, mural)));
  cartoes.filter((x) => !faltam.includes(x)).forEach((x) => poeNoCartao(x.dataset.abre!, mural));
  if (!faltam.length || internetFraca()) return;
  vigia = new IntersectionObserver(
    (vistos, quem) =>
      vistos
        .filter((v) => v.isIntersecting)
        .forEach(({ target }) => {
          quem.unobserve(target);
          pinta((target as HTMLElement).dataset.abre!, mural);
        }),
    { rootMargin: '500px 0px' },
  );
  faltam.forEach((x) => vigia!.observe(x));
}
