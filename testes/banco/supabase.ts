import { criaBanco } from './apoio';

/** Os códigos de erro que o Supabase devolve, com o número que ele usa em cada um. */
const NUMERO: Record<string, number> = { P0001: 400, '22023': 400, '40001': 500 };

const base64 = (texto: string) => btoa(texto).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const responde = (dados: unknown, status = 200) => Response.json(dados ?? null, { status });

/** O pedaço do Supabase que o servidor da loja usa, em cima do banco de teste. Não serve para mais nada. */
export async function criaSupabase() {
  const banco = await criaBanco();
  const renovacoes = new Map<string, string>();
  const relogio = { validade: 3600 };

  const entrada = (pessoa: string) => {
    const exp = Math.floor(Date.now() / 1000) + relogio.validade;
    const refresh_token = crypto.randomUUID();
    renovacoes.set(refresh_token, pessoa);
    return { access_token: `x.${base64(JSON.stringify({ sub: pessoa, exp }))}.x`, refresh_token };
  };

  async function auth(url: URL, corpo: Record<string, string>) {
    if (url.pathname.endsWith('/logout')) return new Response(null, { status: 204 });
    if (url.searchParams.get('grant_type') == 'refresh_token') {
      const pessoa = renovacoes.get(corpo.refresh_token);
      return pessoa ? responde(entrada(pessoa)) : responde({ error_code: 'refresh_token_not_found' }, 400);
    }
    const { rows } = await banco.db.query<{ id: string }>(
      'select id from auth.users where email = $1 and encrypted_password = extensions.crypt($2, encrypted_password)',
      [corpo.email, corpo.password],
    );
    return rows[0] ? responde(entrada(rows[0].id)) : responde({ error_code: 'invalid_credentials' }, 400);
  }

  async function rpc(funcao: string, corpo: Record<string, unknown>, autorizacao: string | null) {
    const dados = autorizacao && JSON.parse(atob(autorizacao.split('.')[1]));
    if (dados && dados.exp * 1000 < Date.now()) return responde({ code: 'PGRST303' }, 401);
    try {
      return responde(await banco.chama(funcao, corpo, dados?.sub));
    } catch (erro) {
      const { code, message } = erro as { code: string; message: string };
      return responde({ code, message }, code == '42501' ? (dados ? 403 : 401) : (NUMERO[code] ?? 400));
    }
  }

  async function atende(pedido: Request) {
    const url = new URL(pedido.url);
    const corpo = JSON.parse((await pedido.text()) || '{}');
    if (url.pathname.startsWith('/auth/v1/')) return auth(url, corpo);
    return rpc(url.pathname.split('/').pop()!, corpo, pedido.headers.get('authorization'));
  }

  /** Um convite novo, como o dono faria. */
  async function convida(email: string, papel = 'dono', nome = 'Pessoa Exemplo') {
    const codigo = (crypto.randomUUID() + crypto.randomUUID()).replaceAll('-', '');
    await banco.db.query(
      'insert into interno.convites (resumo, email, nome, papel) values (interno.resumo($1), $2, $3, $4)',
      [codigo, email, nome, papel],
    );
    return codigo;
  }
  return { ...banco, atende, convida, relogio };
}
