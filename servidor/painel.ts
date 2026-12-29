import { banco, bancoDoPainel, limita } from './banco';
import { ajustesDaLoja, mudaAjuste } from './ajustes';
import { json, Recado, type Ambiente } from './ambiente';
import { carta, mandaSenhaNova, temCorreio } from './correio';
import { apagaCupom, cuponsDoPainel, guardaCupom } from './cupons';
import { cotaFrete } from './frete';
import { devolve } from './pagamento';
import { EM_TESTE } from '../src/dados/modo';
import { ETAPAS } from '../src/dados/etapas-do-pedido';
import { ENTREGA_DE_EXEMPLO, PEDIDOS_DE_EXEMPLO } from '../src/dados/pedidos-de-exemplo';
import { valoresDoPedido } from '../src/regras/pedidos';
import type { Pedido, Pessoa, TipoDeAviso } from '../src/tipos';

type Corpo = Record<string, unknown>;

export async function eu(a: Ambiente, acesso: string) {
  const pessoa = await bancoDoPainel<Pessoa | null>(a, acesso, 'eu');
  if (!pessoa) throw new Recado(403, 'Este e-mail não faz parte da equipe.', 'sem-acesso');
  return pessoa;
}

async function pedidoDoPainel(a: Ambiente, acesso: string, numero: number) {
  const pedido = await bancoDoPainel<Pedido | null>(a, acesso, 'pedido', { numero });
  if (!pedido) throw new Recado(404, 'Não achamos esse pedido.', 'sem-pedido');
  return pedido;
}

async function soDono(a: Ambiente, acesso: string) {
  if ((await eu(a, acesso)).papel != 'dono')
    throw new Recado(403, 'Só o dono pode fazer isso.', 'sem-acesso');
}

/** Tudo o que fica debaixo de /api/painel/. Quem decide o que cada um pode é o banco. */
export async function painel(
  a: Ambiente,
  acesso: string,
  metodo: string,
  partes: string[],
  corpo: Corpo,
  site: string,
) {
  const [area, n, acao, tipo] = partes;
  const numero = Number(n);
  const chama = <T>(funcao: string, dados: object = {}) => bancoDoPainel<T>(a, acesso, funcao, dados);
  if (n != null && area == 'pedidos' && !Number.isSafeInteger(numero))
    throw new Recado(404, 'Não achamos esse pedido.');

  if (metodo == 'GET') {
    if (area == 'pedidos' && !n) return json(await chama('pedidos'));
    if (area == 'pedidos' && !acao) return json(await pedidoDoPainel(a, acesso, numero));
    if (area == 'pedidos' && acao == 'carta') {
      await soDono(a, acesso);
      if (!['recebido', 'pago', 'enviado', 'cancelado'].includes(tipo)) throw new Recado(404, 'Não existe.');
      const { assunto, html } = carta(tipo as TipoDeAviso, await pedidoDoPainel(a, acesso, numero), site);
      return json({ assunto, html });
    }
    if (area == 'cupons') return cuponsDoPainel(a, acesso);
    if (area == 'equipe') return json(await chama('equipe'));
  } else {
    if (area == 'pedidos' && acao == 'etapa')
      return json(
        await chama('muda_etapa', {
          numero,
          de: corpo.de,
          para: corpo.para,
          rastreio: String(corpo.rastreio ?? ''),
        }),
      );
    if (area == 'pedidos' && acao == 'nota')
      return json(await chama('guarda_nota', { numero, nota: String(corpo.nota ?? '') }));
    if (area == 'pedidos' && acao == 'cancelar') return json(await cancela(a, acesso, numero));
    if (area == 'ajustes') return mudaAjuste(a, acesso, corpo);
    if (area == 'cupons') return n == 'apagar' ? apagaCupom(a, acesso, corpo) : guardaCupom(a, acesso, corpo);
    if (area == 'exemplos') return json(await poeExemplos(a, acesso), 201);
    if (area == 'apagar-testes') return json(await chama('apaga_testes'));
    if (area == 'equipe' && !n) {
      const codigo = await chama<string>('convida', {
        nome: String(corpo.nome ?? ''),
        email: String(corpo.email ?? ''),
        papel: corpo.papel == 'dono' ? 'dono' : 'oficina',
      });
      return json({ link: `${site}/#convite-${codigo}` }, 201);
    }
    if (area == 'equipe' && n == 'tirar') return json(await chama('tira_pessoa', { pessoa: corpo.pessoa }));
    if (area == 'equipe' && n == 'desconvidar')
      return json(await chama('desconvida', { email: String(corpo.email ?? '') }));
  }
  throw new Recado(404, 'Não existe.');
}

async function cancela(a: Ambiente, acesso: string, numero: number) {
  await soDono(a, acesso);
  const pedido = await pedidoDoPainel(a, acesso, numero);
  const { codigo, cobranca } = pedido;
  // primeiro o dinheiro volta; só então o pedido muda. Se a devolução falhar, nada fica pela metade
  const sobrou =
    cobranca?.estado == 'valor-errado' ||
    (pedido.situacao == 'cancelado' && cobranca?.estado == 'pago-depois');
  if (sobrou) {
    await devolve(a, pedido);
    return banco<Pedido>(a, 'registra_pagamento', {
      codigo,
      recibo: cobranca.recibo,
      estado: 'devolvido',
      valor: null,
    });
  }
  if (pedido.situacao == 'pago') await devolve(a, pedido);
  try {
    return await bancoDoPainel<Pedido>(a, acesso, 'cancela', {
      numero,
      devolvido: pedido.situacao == 'pago',
    });
  } catch (erro) {
    // o aviso da devolução pode ter chegado antes desta resposta e já ter fechado o pedido
    const agora = await pedidoDoPainel(a, acesso, numero);
    if (pedido.situacao == 'pago' && agora.situacao == 'devolvido') return agora;
    throw erro;
  }
}

async function poeExemplos(a: Ambiente, acesso: string) {
  if (!EM_TESTE) throw new Recado(404, 'Não existe.');
  await soDono(a, acesso);
  const { precos } = await ajustesDaLoja(a);
  for (const { nome, itens, envio, pagamento, etapa } of PEDIDOS_DE_EXEMPLO) {
    const entrega = { ...ENTREGA_DE_EXEMPLO, nome };
    const envios = await cotaFrete({ ...a, MELHORENVIO_TOKEN: undefined }, entrega.cep, itens);
    const escolhido = envios.find((e) => e.id == envio) ?? envios[0];
    const valores = valoresDoPedido(itens, escolhido, precos, pagamento);
    const dados = {
      chave: crypto.randomUUID(),
      itens,
      entrega,
      envio: escolhido,
      pagamento,
      valores,
      teste: true,
    };
    const { codigo, numero } = await banco<Pedido>(a, 'cria_pedido', { dados });
    await banco(a, 'guarda_cobranca', { codigo, cobranca: { servico: 'teste' } });
    await banco(a, 'registra_pagamento', {
      codigo,
      recibo: 'exemplo-' + numero,
      estado: 'aprovado',
      valor: valores.total,
    });
    for (let i = 1; i <= ETAPAS.findIndex((x) => x.id == etapa); i++)
      await bancoDoPainel(a, acesso, 'muda_etapa', {
        numero,
        de: ETAPAS[i - 1].id,
        para: ETAPAS[i].id,
        rastreio: `TESTE${numero}BR`,
      });
  }
  return bancoDoPainel(a, acesso, 'pedidos');
}

const codigoDe = (corpo: Corpo) => (typeof corpo.codigo == 'string' ? corpo.codigo : '');

export async function verConvite(a: Ambiente, corpo: Corpo, quem: string) {
  await limita(a, 'convite:' + quem, 30, 900);
  const convite = await banco(a, 'convite', { codigo: codigoDe(corpo) });
  if (!convite) throw new Recado(404, 'Este convite já foi usado ou venceu. Peça um novo.', 'convite');
  return json(convite);
}

/**
 * A resposta é a mesma para qualquer e-mail, e o envio fica para depois dela: ninguém descobre por aqui quem é da
 * equipe. O link nunca volta para quem pediu, só vai para o e-mail.
 */
export async function pedeSenha(
  a: Ambiente,
  corpo: Corpo,
  quem: string,
  site: string,
  depois: (tarefa: () => Promise<void>) => void,
) {
  const email = String(corpo.email ?? '')
    .trim()
    .toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 200)
    throw new Recado(400, 'Escreva o seu e-mail.', 'confira');
  await limita(a, 'senha:' + quem, 10, 900);
  if (!temCorreio(a))
    return json({
      recado: 'O envio por e-mail ainda não está ligado. Peça um link novo a quem cuida da loja.',
    });
  depois(async () => {
    // poucos por hora para cada endereço: ninguém enche a caixa de outra pessoa
    if (!(await banco<boolean>(a, 'limite', { chave: 'senha-de:' + email, maximo: 3, segundos: 3600 })))
      return;
    const achado = await banco<{ nome: string; codigo: string } | null>(a, 'pede_senha', { email });
    if (achado) await mandaSenhaNova(a, email, achado.nome, `${site}/#convite-${achado.codigo}`);
  });
  return json({ recado: 'Se este e-mail é da equipe, o link chega em instantes. Ele vale 1 hora.' });
}

/** Devolve o e-mail de quem aceitou, para já entrar em seguida. */
export async function aceitaConvite(a: Ambiente, corpo: Corpo, quem: string) {
  await limita(a, 'convite:' + quem, 30, 900);
  const senha = typeof corpo.senha == 'string' ? corpo.senha : '';
  if (senha.length < 10 || new TextEncoder().encode(senha).length > 72)
    throw new Recado(400, 'Use uma senha de 10 letras ou mais.', 'senha');
  const email = await banco<string | null>(a, 'aceita_convite', { codigo: codigoDe(corpo), senha });
  if (!email) throw new Recado(404, 'Este convite já foi usado ou venceu. Peça um novo.', 'convite');
  return { email, senha };
}
