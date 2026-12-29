import { buscaFora, Recado, type Ambiente } from './ambiente';

/**
 * Quem entra no painel fica com um cookie que o navegador guarda e nenhum código da página consegue ler.
 * Dentro dele vão as duas chaves do Supabase: a de uma hora e a que renova.
 */
const NOME = '__Host-pos-painel';
const DIAS = 30;

interface Chaves {
  access_token: string;
  refresh_token: string;
}

const cookie = (valor: string, dias = DIAS) =>
  `${NOME}=${valor}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${dias * 86400}`;
const cookieDe = (c: Chaves) => cookie(`${c.access_token}~${c.refresh_token}`);
export const SEM_COOKIE = cookie('', 0);

function chavesDo(pedido: Request) {
  const guardado = (pedido.headers.get('cookie') ?? '').split('; ').find((c) => c.startsWith(NOME + '='));
  const [acesso, renova] = guardado?.slice(NOME.length + 1).split('~') ?? [];
  return acesso && renova ? { acesso, renova } : null;
}

const auth = (a: Ambiente, caminho: string, corpo: object, acesso?: string) =>
  buscaFora(`${a.SUPABASE_URL}/auth/v1/${caminho}`, {
    method: 'POST',
    headers: {
      apikey: a.SUPABASE_CHAVE,
      'content-type': 'application/json',
      ...(acesso ? { authorization: 'Bearer ' + acesso } : {}),
    },
    body: JSON.stringify(corpo),
  }).catch(() => {
    throw new Recado(503, 'Não deu para conferir a senha agora. Tente de novo em um minuto.', 'fora-do-ar');
  });

export async function entra(a: Ambiente, email: string, password: string) {
  const resposta = await auth(a, 'token?grant_type=password', { email, password });
  if (resposta.status == 429) throw new Recado(429, 'Muitas tentativas. Espere um pouco.', 'espere');
  if (resposta.status >= 500)
    throw new Recado(503, 'A entrada está fora do ar. Tente daqui a pouco.', 'fora-do-ar');
  if (!resposta.ok) throw new Recado(401, 'E-mail ou senha não conferem.', 'senha');
  const chaves = (await resposta.json()) as Chaves;
  return { acesso: chaves.access_token, cookie: cookieDe(chaves) };
}

/** Quando a chave de uma hora vence. Só para saber se precisa renovar: quem confere de verdade é o Supabase. */
function venceEm(acesso: string) {
  try {
    const meio = acesso.split('.')[1].replaceAll('-', '+').replaceAll('_', '/');
    return Number(JSON.parse(atob(meio)).exp) * 1000 || 0;
  } catch {
    return 0;
  }
}

/** A chave de quem está pedindo e, se foi renovada, o cookie novo para devolver. */
export async function quemEntrou(a: Ambiente, pedido: Request) {
  const chaves = chavesDo(pedido);
  if (!chaves) throw new Recado(401, 'Entre para ver o painel.', 'entrar');
  if (venceEm(chaves.acesso) > Date.now() + 60_000) return { acesso: chaves.acesso, cookie: '' };
  const resposta = await auth(a, 'token?grant_type=refresh_token', { refresh_token: chaves.renova });
  if (resposta.status >= 500 || resposta.status == 429)
    throw new Recado(503, 'A entrada está fora do ar. Tente daqui a pouco.', 'fora-do-ar');
  if (!resposta.ok) throw new Recado(401, 'Entre de novo para continuar.', 'entrar');
  const novas = (await resposta.json()) as Chaves;
  return { acesso: novas.access_token, cookie: cookieDe(novas) };
}

export async function sai(a: Ambiente, pedido: Request) {
  const chaves = chavesDo(pedido);
  // mesmo sem conseguir avisar o Supabase, neste aparelho a pessoa sai
  if (chaves) await auth(a, 'logout?scope=local', {}, chaves.acesso).catch(() => {});
}
