/** O que a Cloudflare entrega ao servidor. Os que têm "?" são chaves de serviços: sem elas, vale o modo de teste. */
export interface Ambiente {
  /** os arquivos da loja (dist/) */
  ASSETS: { fetch: (pedido: Request | string) => Promise<Response> };
  SUPABASE_URL: string;
  /** a chave pública do Supabase: sozinha não abre nada */
  SUPABASE_CHAVE: string;
  /** prova ao banco que quem pede é este servidor */
  SEGREDO_DO_SERVIDOR: string;
  /** só com a loja aberta, ou com as credenciais de teste deles */
  MERCADOPAGO_TOKEN?: string;
  MERCADOPAGO_ASSINATURA?: string;
  MELHORENVIO_TOKEN?: string;
  RESEND_CHAVE?: string;
  /** como "Positivarte <oi@loja.com.br>" */
  EMAIL_DA_LOJA?: string;
  /** enquanto a loja está em teste, os e-mails só vão para este endereço */
  EMAIL_DE_TESTE?: string;
}

/** Um problema que a pessoa pode entender. O recado aparece na tela dela. */
export class Recado extends Error {
  constructor(
    readonly status: number,
    recado: string,
    /** para a tela saber o que fazer */
    readonly codigo = '',
  ) {
    super(recado);
  }
}

export const json = (dados: unknown, status = 200, cabecalhos: Record<string, string> = {}) =>
  new Response(JSON.stringify(dados), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...cabecalhos,
    },
  });

/** Busca fora com prazo: um serviço travado não pode travar a compra. */
export const buscaFora = (url: string, opcoes: RequestInit = {}, ms = 10_000) =>
  fetch(url, { ...opcoes, signal: AbortSignal.timeout(ms) });
