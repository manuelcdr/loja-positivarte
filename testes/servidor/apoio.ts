import { vi } from 'vitest';
import porta from '../../servidor/porta';
import type { Ambiente } from '../../servidor/ambiente';
import { ENTREGA_DE_EXEMPLO } from '../../src/dados/pedidos-de-exemplo';
import type { Pedido } from '../../src/tipos';
import { SEGREDO } from '../banco/apoio';
import { criaSupabase } from '../banco/supabase';

export const SITE = 'https://loja.teste';
type Fora = (pedido: Request) => Response | Promise<Response>;

/** A loja inteira na memória. fora = o que os outros serviços responderiam, por endereço. */
export async function criaLoja(extra: Partial<Ambiente> = {}) {
  const supabase = await criaSupabase();
  const fora: Record<string, Fora> = { 'banco.teste': supabase.atende };
  const saidas: { url: string; corpo: any; cabecalhos: Headers }[] = [];
  vi.stubGlobal('fetch', async (url: string, opcoes?: RequestInit) => {
    const pedido = new Request(url, opcoes);
    const lugar = new URL(url).host;
    if (lugar != 'banco.teste') {
      const texto = await pedido.clone().text();
      saidas.push({ url, corpo: texto ? JSON.parse(texto) : null, cabecalhos: pedido.headers });
    }
    if (!fora[lugar]) throw new Error('sem rede: ' + lugar);
    return fora[lugar](pedido);
  });
  const ambiente: Ambiente = {
    ASSETS: {
      fetch: async () =>
        new Response(
          '<!doctype html><html><head><meta charset="utf-8" /><title>Loja</title></head><body></body></html>',
        ),
    },
    SUPABASE_URL: 'https://banco.teste',
    SUPABASE_CHAVE: 'publica',
    SEGREDO_DO_SERVIDOR: SEGREDO,
    ...extra,
  };

  /** Um navegador: guarda o cookie de quem entrou e manda a origem certa. */
  function navegador(ip = '1.1.1.1') {
    let cookie = '';
    async function pede(caminho: string, corpo?: unknown, cabecalhos: Record<string, string> = {}) {
      const tarefas: Promise<unknown>[] = [];
      const resposta = await porta.fetch(
        new Request(SITE + caminho, {
          method: corpo === undefined ? 'GET' : 'POST',
          headers: {
            cookie,
            'cf-connecting-ip': ip,
            ...(corpo === undefined ? {} : { origin: SITE }),
            ...cabecalhos,
          },
          body: corpo === undefined ? undefined : JSON.stringify(corpo),
        }),
        ambiente,
        { waitUntil: (t) => tarefas.push(t) },
      );
      const novo = resposta.headers.get('set-cookie');
      if (novo) cookie = novo.split(';')[0];
      const texto = await resposta.text();
      await Promise.all(tarefas);
      const dados = resposta.headers.get('content-type')?.includes('json') ? JSON.parse(texto) : null;
      return { status: resposta.status, dados, texto, cabecalhos: resposta.headers };
    }
    return { pede, cookie: () => cookie };
  }

  const cliente = navegador();
  async function compra(mudancas: Record<string, unknown> = {}) {
    const r = await cliente.pede('/api/pedidos', { ...compraDeTeste(), ...mudancas });
    return { ...r, pedido: r.dados?.pedido as Pedido };
  }
  async function entra(papel: 'dono' | 'oficina') {
    const quem = navegador('2.2.2.' + papel.length);
    const codigo = await supabase.convida(papel + '@exemplo.com', papel);
    const r = await quem.pede('/api/convite/aceitar', { codigo, senha: 'senha bem comprida' });
    if (r.status != 200) throw new Error('convite ' + r.texto);
    return quem;
  }
  return { ...supabase, ambiente, cliente, compra, entra, fora, navegador, saidas };
}

export const ITEM = {
  id: 'sonho',
  versao: 'par',
  comFrase: true,
  frase: 'Para você',
  letra: 'mao',
  caixa: false,
  efeito3d: true,
  acabamento: 'dourado',
  quantidade: 1,
};

export const compraDeTeste = () => ({
  chave: crypto.randomUUID(),
  itens: [ITEM],
  entrega: ENTREGA_DE_EXEMPLO,
  envio: 'economico',
  pagamento: 'pix',
  total: 98,
});
