import { banco, bancoDoPainel } from './banco';
import { json, Recado, type Ambiente } from './ambiente';
import { confereMudanca, montaAjustes, type Linhas } from '../src/regras/ajustes';
import type { Ajustes } from '../src/tipos';

/** Sempre os de agora: é com eles que o pedido é cobrado. Sem resposta do banco, falha, e ninguém compra. */
export const ajustesDaLoja = async (a: Ambiente): Promise<Ajustes> =>
  montaAjustes(await banco<Linhas>(a, 'ajustes'));

const ESPERA_DA_PAGINA = 2000;
/** Os últimos que este servidor viu: servem à página enquanto o banco não responde. */
let ultimos: Ajustes | undefined;

/** Para a página, que precisa abrir mesmo com o banco fora do ar. atuais = false: só valem até ela perguntar. */
export async function ajustesParaAPagina(a: Ambiente) {
  let relogio: ReturnType<typeof setTimeout> | undefined;
  const demorou = new Promise<null>((r) => (relogio = setTimeout(() => r(null), ESPERA_DA_PAGINA)));
  const vieram = await Promise.race([ajustesDaLoja(a), demorou]).catch((erro) => {
    console.error('ajustes', String(erro));
    return null;
  });
  clearTimeout(relogio);
  if (vieram) ultimos = vieram;
  return { ajustes: vieram ?? ultimos ?? montaAjustes({}), atuais: !!vieram };
}

export async function mudaAjuste(a: Ambiente, acesso: string, corpo: Record<string, unknown>) {
  const nome = String(corpo.nome ?? '');
  const mudanca = confereMudanca(nome, corpo.valor);
  if (!mudanca) throw new Recado(404, 'Essa peça saiu da loja.', 'sem-peca');
  const { valor, erros } = mudanca;
  if (Object.keys(erros).length)
    return json({ recado: 'Confira os valores.', codigo: 'confira', erros }, 422);
  return json(montaAjustes(await bancoDoPainel<Linhas>(a, acesso, 'guarda_ajuste', { nome, valor })));
}
