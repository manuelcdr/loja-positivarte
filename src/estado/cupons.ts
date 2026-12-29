import { guardaMemoria, leMemoria } from '../apoio/memoria';
import { Falha, pede } from '../apoio/servidor';
import { COM_SERVIDOR } from '../dados/modo';
import { arrumaCodigo, pedidosComCupom, RECADOS_DO_CUPOM, situacaoDoCupom } from '../regras/cupons';
import { noPainel } from './equipe';
import { todosOsPedidos } from './pedidos';
import type { Cupom, CupomNoPainel } from '../tipos';

// Com servidor, a loja não sabe que cupons existem: pergunta pelo código que a pessoa escreveu. Só o painel vê a lista.

let doServidor: CupomNoPainel[] = [];
const doAparelho = () => leMemoria<Cupom[]>('cupons', []);

export const cupons = (): CupomNoPainel[] =>
  COM_SERVIDOR
    ? doServidor
    : doAparelho().map((c) => ({ ...c, usos: pedidosComCupom(todosOsPedidos(), c.codigo).length }));

export const buscaCupons = async () => {
  doServidor = await noPainel<CupomNoPainel[]>('painel/cupons');
};

/** Falha com os erros por campo, como o servidor faria. */
export async function guardaCupom(cupom: Cupom, novo: boolean) {
  if (COM_SERVIDOR) {
    doServidor = await noPainel<CupomNoPainel[]>('painel/cupons', { cupom, novo });
    return;
  }
  const lista = doAparelho();
  if (!novo)
    return guardaMemoria(
      'cupons',
      lista.map((c) => (c.codigo == cupom.codigo ? cupom : c)),
    );
  if (lista.some((c) => c.codigo == cupom.codigo))
    throw new Falha('Confira o cupom.', 409, 'confira', {
      erros: { codigo: 'Já existe um cupom com esse código' },
    });
  guardaMemoria('cupons', [cupom, ...lista]);
}

export async function apagaCupom(codigo: string) {
  if (COM_SERVIDOR) doServidor = await noPainel<CupomNoPainel[]>('painel/cupons/apagar', { codigo });
  else
    guardaMemoria(
      'cupons',
      doAparelho().filter((c) => c.codigo != codigo),
    );
}

/** O cupom que a pessoa escreveu na compra. Falha com o recado se não der para usar. */
export async function procuraCupom(escrito: string): Promise<Cupom> {
  const codigo = arrumaCodigo(escrito);
  if (COM_SERVIDOR) return pede<Cupom>('cupom', { codigo });
  const cupom = cupons().find((c) => c.codigo == codigo);
  const situacao = cupom ? situacaoDoCupom(cupom, cupom.usos, Date.now()) : 'desligado';
  if (situacao != 'ok') throw new Falha(RECADOS_DO_CUPOM[situacao], 409, 'cupom');
  return cupom!;
}
