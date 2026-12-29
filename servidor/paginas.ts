import { ajustesParaAPagina } from './ajustes';
import type { Ambiente } from './ambiente';
import { arteDe, ARTES, existeArte } from '../src/dados/artes';
import { SOBRE_A_LOJA } from '../src/dados/empresa';
import { existeKit, kitDe, KITS } from '../src/dados/kits';
import { EM_TESTE } from '../src/dados/modo';
import { aVenda } from '../src/regras/catalogo';
import { precoComDesconto } from '../src/regras/preco';
import type { Escolha, TabelaDePrecos } from '../src/tipos';

const escapa = (texto: string) => texto.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

interface Capa {
  titulo: string;
  texto: string;
  caminho: string;
  imagem: string;
  /** para onde ir dentro da loja */
  tela?: string;
  produto?: object;
}

const CAPA_DA_LOJA: Capa = {
  titulo: 'Loja Positivarte',
  texto: SOBRE_A_LOJA,
  caminho: '/',
  imagem: '/cartoes/loja.jpg',
};

function capaDaPeca(tipo: string, id: string, precos: TabelaDePrecos): Capa | null {
  const kit = tipo == 'kit' && existeKit(id) ? kitDe(id) : null;
  const arte = tipo == 'placa' && existeArte(id) ? arteDe(id) : null;
  if (!(kit ? kit.artes.every((x) => aVenda(arteDe(x))) : arte && aVenda(arte))) return null;
  const nome = kit ? `Kit ${kit.nome}` : arte!.frase;
  const caminho = `/${tipo}/${id}`;
  const texto = kit
    ? `${kit.artes.length} placas em MDF que se completam. Veja em 3D na mesa e na parede.`
    : 'Placa decorativa em MDF, tamanho A5. Veja em 3D na mesa e na parede e escreva um recado no verso.';
  const imagem = `/cartoes/${id}.jpg`;
  const maisBarata = { id: kit ? kit.artes[0] : id, kit: kit?.id, versao: 'cola' } as Escolha;
  const produto = { nome, texto, imagem, preco: precoComDesconto(maisBarata, precos) };
  return { titulo: `${nome} | Positivarte`, texto, caminho, imagem, tela: `${tipo}-${id}`, produto };
}

/**
 * A mesma loja, com a capa certa. Quem monta a prévia do link (WhatsApp, Google) não roda a página:
 * só lê o começo do arquivo, então o nome e a foto da placa precisam já estar nele.
 */
export async function pagina(a: Ambiente, site: string, caminho: string) {
  const [, tipo, id, resto] = caminho.split('/');
  const [original, { ajustes, atuais }] = await Promise.all([
    a.ASSETS.fetch(site + '/'),
    ajustesParaAPagina(a),
  ]);
  const capa = caminho == '/' ? CAPA_DA_LOJA : resto ? null : capaDaPeca(tipo, id, ajustes.precos);
  if (!capa) return new Response(null, { status: 302, headers: { location: '/' } });
  const { titulo, texto, imagem, tela, produto } = capa;
  const meta = (nome: string, valor: string, atributo = 'property') =>
    `<meta ${atributo}="${nome}" content="${escapa(valor)}">`;
  const cabeca = [
    // os endereços da página são relativos: sem isto, em /placa/x as imagens não seriam achadas
    '<base href="/">',
    meta('description', texto, 'name'),
    `<link rel="canonical" href="${escapa(site + capa.caminho)}">`,
    meta('og:type', tela ? 'product' : 'website'),
    meta('og:site_name', 'Positivarte'),
    meta('og:locale', 'pt_BR'),
    meta('og:title', titulo),
    meta('og:description', texto),
    meta('og:url', site + capa.caminho),
    meta('og:image', site + imagem),
    meta('og:image:width', '1200'),
    meta('og:image:height', '630'),
    meta('twitter:card', 'summary_large_image', 'name'),
    produto ? `<script type="application/ld+json">${fichaDoProduto(site, capa)}</script>` : '',
    // a loja já nasce com os preços certos. Sem resposta do banco, ela mesma pergunta depois
    atuais ? `<script type="application/json" id="ajustes-da-loja">${semTag(ajustes)}</script>` : '',
    // a loja se guia pelo que vem depois do #. Antes dela acordar, o endereço vira o que ela conhece
    tela ? `<script>if(!location.hash)history.replaceState(null,'','/#${tela}')</script>` : '',
  ].join('');
  const html = (await original.text())
    .replace(/<title>.*?<\/title>/s, () => `<title>${escapa(titulo)}</title>`)
    .replace(/<meta charset="utf-8" ?\/?>/, (m) => m + cabeca);
  return new Response(html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=0, must-revalidate',
    },
  });
}

/** Dados dentro de um <script>: um "</script>" no meio deles não pode fechar a marca. */
const semTag = (dados: object) => JSON.stringify(dados).replaceAll('<', '\\u003c');

function fichaDoProduto(site: string, { produto, caminho }: Capa) {
  const { nome, texto, imagem, preco } = produto as {
    nome: string;
    texto: string;
    imagem: string;
    preco: number;
  };
  return semTag({
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: nome,
    description: texto,
    image: site + imagem,
    brand: { '@type': 'Brand', name: 'Positivarte' },
    offers: { '@type': 'AggregateOffer', priceCurrency: 'BRL', lowPrice: preco, url: site + caminho },
  });
}

export function mapaDoSite(site: string) {
  const caminhos = [
    '/',
    ...KITS.map((k) => '/kit/' + k.id),
    ...ARTES.filter((x) => aVenda(x) && x.real).map((x) => '/placa/' + x.id),
  ];
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    caminhos.map((c) => `<url><loc>${site}${c}</loc></url>`).join('') +
    '</urlset>';
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
}

export const robos = (site: string) =>
  new Response(
    `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /pago/\n${EM_TESTE ? '' : `Sitemap: ${site}/sitemap.xml\n`}`,
    {
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    },
  );
