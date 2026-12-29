import { banco, bancoDoPainel, limita } from './banco';
import { json, Recado, type Ambiente } from './ambiente';
import {
  arrumaCodigo,
  codigoValido,
  confereCupom,
  RECADOS_DO_CUPOM,
  situacaoDoCupom,
} from '../src/regras/cupons';
import type { CupomNoPainel } from '../src/tipos';

type Corpo = Record<string, unknown>;

/** Como está no banco agora, sem olhar se já foi usado: isso o banco confere ao criar o pedido. */
export async function cupomDaCompra(a: Ambiente, escrito: unknown, contaUsos = false) {
  const codigo = arrumaCodigo(String(escrito));
  const guardado = codigoValido(codigo) ? await banco<CupomNoPainel | null>(a, 'cupom', { codigo }) : null;
  if (!guardado) throw new Recado(404, RECADOS_DO_CUPOM.desligado, 'cupom');
  const { cupom, erros } = confereCupom(guardado);
  if (Object.keys(erros).length) throw new Error('cupom guardado com erro: ' + codigo);
  const situacao = situacaoDoCupom(cupom, contaUsos ? guardado.usos : 0, Date.now());
  if (situacao != 'ok') throw new Recado(409, RECADOS_DO_CUPOM[situacao], 'cupom');
  // quantos existem é assunto da loja
  return { ...cupom, limite: 0 };
}

/** O cupom nunca vai escrito na página: só aparece para quem sabe o código, e com poucas tentativas. */
export async function procuraCupom(a: Ambiente, corpo: Corpo, quem: string) {
  await limita(a, 'cupom:' + quem, 30, 600);
  return json(await cupomDaCompra(a, corpo.codigo ?? '', true));
}

const lista = async (a: Ambiente, acesso: string) =>
  json(await bancoDoPainel<CupomNoPainel[]>(a, acesso, 'cupons'));

export const cuponsDoPainel = lista;

export async function guardaCupom(a: Ambiente, acesso: string, corpo: Corpo) {
  const { cupom, erros } = confereCupom(corpo.cupom);
  if (Object.keys(erros).length) return json({ recado: 'Confira o cupom.', codigo: 'confira', erros }, 422);
  const { codigo, ...regra } = cupom;
  const guardou = await bancoDoPainel<boolean>(a, acesso, 'guarda_cupom', {
    codigo,
    regra,
    novo: corpo.novo === true,
  });
  if (!guardou)
    return json(
      {
        recado: 'Confira o cupom.',
        codigo: 'confira',
        erros: { codigo: 'Já existe um cupom com esse código' },
      },
      409,
    );
  return lista(a, acesso);
}

export async function apagaCupom(a: Ambiente, acesso: string, corpo: Corpo) {
  await bancoDoPainel(a, acesso, 'apaga_cupom', { codigo: String(corpo.codigo ?? '') });
  return lista(a, acesso);
}
