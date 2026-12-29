import { buscaFora, Recado, type Ambiente } from './ambiente';
import { RECADOS_DO_CUPOM } from '../src/regras/cupons';

/** Os erros que o banco conhece, no jeito de falar da loja. */
const RECADOS: Record<string, [status: number, recado: string, codigo: string]> = {
  '42501': [403, 'Você não tem acesso a isso.', 'sem-acesso'],
  '40001': [409, 'Alguém mexeu neste pedido antes. Atualizamos a tela.', 'mudou'],
  P0001: [409, 'Este pedido não pode mais mudar assim.', 'parado'],
  CUP01: [409, RECADOS_DO_CUPOM.desligado, 'cupom'],
  CUP02: [409, RECADOS_DO_CUPOM.esgotou, 'cupom'],
  CUP03: [409, RECADOS_DO_CUPOM.repetido, 'cupom'],
  '22023': [400, 'Confira o que foi escrito.', 'confira'],
};

async function chama<T>(a: Ambiente, funcao: string, dados: object, entrada?: string): Promise<T> {
  let resposta: Response;
  try {
    resposta = await buscaFora(`${a.SUPABASE_URL}/rest/v1/rpc/${funcao}`, {
      method: 'POST',
      headers: {
        apikey: a.SUPABASE_CHAVE,
        'content-type': 'application/json',
        ...(entrada ? { authorization: 'Bearer ' + entrada } : {}),
      },
      body: JSON.stringify(dados),
    });
  } catch {
    throw new Recado(
      503,
      'A loja está sem conexão com os pedidos. Tente de novo em um minuto.',
      'fora-do-ar',
    );
  }
  if (resposta.ok) return (await resposta.text().then((t) => (t ? JSON.parse(t) : null))) as T;
  const erro = (await resposta.json().catch(() => ({}))) as { code?: string; message?: string };
  // sem a entrada de alguém, quem não foi aceito é o próprio servidor: é a configuração que está errada
  const conhecido = erro.code == '42501' && !entrada ? undefined : RECADOS[erro.code ?? ''];
  if (conhecido) throw new Recado(...conhecido);
  if (resposta.status == 401 && entrada) throw new Recado(401, 'Entre de novo para continuar.', 'entrar');
  console.error('banco', funcao, resposta.status, erro.code, erro.message);
  throw new Recado(502, 'Algo deu errado do nosso lado. Tente de novo em um minuto.', 'fora-do-ar');
}

/** As funções loja_*, que só o servidor chama. */
export const banco = <T>(a: Ambiente, funcao: string, dados: object = {}) =>
  chama<T>(a, 'loja_' + funcao, { segredo: a.SEGREDO_DO_SERVIDOR, ...dados });

/** As funções painel_*, em nome de quem entrou: é o banco que decide o que ela pode. */
export const bancoDoPainel = <T>(a: Ambiente, entrada: string, funcao: string, dados: object = {}) =>
  chama<T>(a, 'painel_' + funcao, dados, entrada);

/** Falha se passou da conta. quem = o endereço da internet de quem pede, por exemplo. */
export async function limita(a: Ambiente, quem: string, maximo: number, segundos: number) {
  if (!(await banco<boolean>(a, 'limite', { chave: quem, maximo, segundos })))
    throw new Recado(429, 'Muitas tentativas seguidas. Espere um pouco e tente de novo.', 'espere');
}
