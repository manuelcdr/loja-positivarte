import { ajustesDaLoja } from './ajustes';
import { json, Recado, type Ambiente } from './ambiente';
import { limita } from './banco';
import { cep, criaPedido, frete, pagaDeMentira, pagaPedido, vencePedidos, verPedido } from './compra';
import { mandaAvisos } from './correio';
import { procuraCupom } from './cupons';
import { entra, quemEntrou, sai, SEM_COOKIE } from './entrada';
import { mapaDoSite, pagina, robos } from './paginas';
import { assinaturaConfere, confirmaPagamento } from './pagamento';
import { aceitaConvite, eu, painel, pedeSenha, verConvite } from './painel';
import { EM_TESTE } from '../src/dados/modo';

interface Contexto {
  waitUntil: (tarefa: Promise<unknown>) => void;
}

/** O que o navegador pode carregar nesta página, e de onde. Um código estranho não consegue mandar nada para fora. */
const PROTECOES: Record<string, string> = {
  'content-security-policy':
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
    "font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self' data: blob:; " +
    "frame-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  'strict-transport-security': 'max-age=31536000',
  'x-content-type-options': 'nosniff',
  // o link do pedido é secreto: não pode vazar para o site em que a pessoa tocar depois
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  ...(EM_TESTE ? { 'x-robots-tag': 'noindex' } : {}),
};

const MAIOR_CORPO = 60_000;

async function corpoDe(pedido: Request): Promise<Record<string, unknown>> {
  const texto = await pedido.text();
  if (texto.length > MAIOR_CORPO) throw new Recado(413, 'Pedido grande demais.');
  try {
    const corpo = JSON.parse(texto || '{}');
    if (typeof corpo == 'object' && corpo && !Array.isArray(corpo)) return corpo;
  } catch {}
  throw new Recado(400, 'Recarregue a página e tente de novo.');
}

/** Junta o cookie renovado à resposta, se houver. */
const comCookie = (resposta: Response, cookie: string) => {
  if (cookie) resposta.headers.append('set-cookie', cookie);
  return resposta;
};

async function api(
  pedido: Request,
  a: Ambiente,
  url: URL,
  depois: () => void,
  espera: (tarefa: () => Promise<void>) => void,
): Promise<Response> {
  const { method: metodo } = pedido;
  const partes = url.pathname.split('/').slice(2);
  const [area, a1, a2] = partes;
  const site = url.origin;
  const quem = pedido.headers.get('cf-connecting-ip') ?? 'local';
  const rota = `${metodo} ${area}`;

  if (rota == 'POST avisos' && a1 == 'mercadopago') {
    if (!(await assinaturaConfere(a, pedido))) return json({}, 401);
    if (url.searchParams.get('type') == 'payment')
      await confirmaPagamento(a, url.searchParams.get('data.id') ?? '');
    depois();
    return json({});
  }
  if (metodo != 'GET' && metodo != 'POST') throw new Recado(405, 'Não existe.');
  // só a própria loja manda: outra página não pode agir em nome de quem está com o painel aberto
  if (metodo == 'POST' && pedido.headers.get('origin') != site) throw new Recado(403, 'Abra pela loja.');
  const corpo = metodo == 'POST' ? await corpoDe(pedido) : {};

  switch (rota) {
    case 'GET ajustes':
      return json(await ajustesDaLoja(a));
    case 'POST frete':
      return frete(a, corpo, quem);
    case 'POST cupom':
      return procuraCupom(a, corpo, quem);
    case 'GET cep':
      return cep(a1 ?? '');
    case 'POST pedidos': {
      const resposta = !a1
        ? await criaPedido(a, corpo, quem, site)
        : a2 == 'pagar'
          ? await pagaPedido(a, a1, corpo, site)
          : a2 == 'pagar-teste'
            ? await pagaDeMentira(a, a1, corpo)
            : null;
      if (!resposta) break;
      depois();
      return resposta;
    }
    case 'GET pedidos':
      return verPedido(a, a1 ?? '');
    case 'POST entrar': {
      await limita(a, 'entrar:' + quem, 20, 900);
      return entraNoPainel(
        a,
        String(corpo.email ?? '')
          .trim()
          .toLowerCase(),
        String(corpo.senha ?? ''),
      );
    }
    case 'POST senha':
      return pedeSenha(a, corpo, quem, site, espera);
    case 'POST sair':
      await sai(a, pedido);
      return json({}, 200, { 'set-cookie': SEM_COOKIE });
    case 'POST convite': {
      if (a1 != 'aceitar') return verConvite(a, corpo, quem);
      const { email, senha } = await aceitaConvite(a, corpo, quem);
      return entraNoPainel(a, email, senha);
    }
    case 'GET eu': {
      const { acesso, cookie } = await quemEntrou(a, pedido);
      return comCookie(json(await eu(a, acesso)), cookie);
    }
    case 'GET painel':
    case 'POST painel': {
      const { acesso, cookie } = await quemEntrou(a, pedido);
      // com a chave já renovada, um problema no meio não pode fazer a pessoa perder a entrada
      const resposta = await painel(a, acesso, metodo, partes.slice(1), corpo, site).catch(respostaDoErro);
      if (metodo == 'POST') depois();
      return comCookie(resposta, cookie);
    }
  }
  throw new Recado(404, 'Não existe.');
}

async function entraNoPainel(a: Ambiente, email: string, senha: string) {
  const { acesso, cookie } = await entra(a, email, senha);
  return json(await eu(a, acesso), 200, { 'set-cookie': cookie });
}

function respostaDoErro(erro: unknown) {
  if (erro instanceof Recado) return json({ recado: erro.message, codigo: erro.codigo }, erro.status);
  console.error('erro', erro instanceof Error ? erro.stack : String(erro));
  return json(
    { recado: 'Algo deu errado do nosso lado. Tente de novo em um minuto.', codigo: 'fora-do-ar' },
    500,
  );
}

async function atende(pedido: Request, a: Ambiente, contexto: Contexto): Promise<Response> {
  const url = new URL(pedido.url);
  const { pathname: caminho, origin: site } = url;
  const depois = () =>
    contexto.waitUntil(mandaAvisos(a, site).catch((e) => console.error('avisos', String(e))));
  if (caminho.startsWith('/api/')) {
    const espera = (tarefa: () => Promise<void>) =>
      contexto.waitUntil(tarefa().catch((e) => console.error('senha', String(e))));
    return api(pedido, a, url, depois, espera).catch(respostaDoErro);
  }
  if (pedido.method != 'GET' && pedido.method != 'HEAD') return new Response(null, { status: 405 });
  // a volta da página de pagamento: confere na hora, sem esperar o aviso
  const [, pago, codigo] = caminho.split('/');
  if (pago == 'pago' && /^[0-9a-f]{64}$/.test(codigo ?? '')) {
    await confirmaPagamento(a, url.searchParams.get('payment_id') ?? '', codigo).catch((e) =>
      console.error('volta', String(e)),
    );
    depois();
    return new Response(null, { status: 302, headers: { location: `/#pedido-${codigo}` } });
  }
  if (caminho == '/sitemap.xml') return mapaDoSite(site);
  if (caminho == '/robots.txt') return robos(site);
  if (caminho == '/' || caminho == '/index.html' || /^\/(placa|kit)\//.test(caminho))
    return pagina(a, site, caminho == '/index.html' ? '/' : caminho);
  return a.ASSETS.fetch(pedido);
}

export default {
  async fetch(pedido: Request, a: Ambiente, contexto: Contexto) {
    const resposta = await atende(pedido, a, contexto);
    const pronta = new Response(resposta.body, resposta);
    for (const [nome, valor] of Object.entries(PROTECOES)) pronta.headers.set(nome, valor);
    return pronta;
  },

  /** De tempos em tempos: cancela o que ninguém pagou e manda os e-mails que ficaram na fila. */
  async scheduled(_: unknown, a: Ambiente & { SITE: string }, contexto: Contexto) {
    contexto.waitUntil(vencePedidos(a).then(() => mandaAvisos(a, a.SITE)));
  },
};
