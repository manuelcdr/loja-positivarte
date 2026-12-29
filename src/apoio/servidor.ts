/** O servidor não respondeu, ou respondeu que não dá. O recado já vem no jeito de mostrar. */
export class Falha extends Error {
  constructor(
    recado: string,
    /** 0 = nem chegou lá */
    readonly status: number,
    readonly codigo = '',
    readonly dados: Record<string, unknown> = {},
  ) {
    super(recado);
  }
}

/** Pede algo ao servidor da loja. Com corpo, manda; sem, só lê. */
export async function pede<T>(caminho: string, corpo?: object): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch('/api/' + caminho, {
      method: corpo ? 'POST' : 'GET',
      headers: corpo ? { 'content-type': 'application/json' } : {},
      body: corpo && JSON.stringify(corpo),
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new Falha('Sem conexão com a loja. Confira a internet e tente de novo.', 0, 'sem-rede');
  }
  const dados = await resposta.json().catch(() => null);
  if (resposta.ok) return dados as T;
  throw new Falha(
    dados?.recado ?? 'Algo deu errado. Tente de novo em um minuto.',
    resposta.status,
    dados?.codigo,
    dados ?? {},
  );
}

export const recadoDe = (erro: unknown) => {
  if (erro instanceof Falha) return erro.message;
  console.error(erro);
  return 'Algo deu errado. Tente de novo.';
};
