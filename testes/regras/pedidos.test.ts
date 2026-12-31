import { describe, expect, it } from 'vitest';
import { ETAPAS, PASSOS_DO_CLIENTE } from '../../src/dados/etapas-do-pedido';
import { PRECOS_DE_FABRICA } from '../../src/dados/precos';
import { tabelaDeFrete } from '../../src/regras/frete';
import { ENTREGA_DE_EXEMPLO, PEDIDOS_DE_EXEMPLO } from '../../src/dados/pedidos-de-exemplo';
import { existeArte } from '../../src/dados/artes';
import {
  avancaPedido,
  caminhoAte,
  comPagamento,
  confereEntrega,
  etapaDoPedido,
  novoPedido,
  passosDoCliente,
  rastreioDoCliente,
  levaPedido,
  passaPeloCorreio,
  recuaPedido,
  valoresDoPedido,
} from '../../src/regras/pedidos';
import { arquivosDoItem } from '../../src/regras/producao';
import { itemDaPeca } from '../../src/regras/sacola';
import type { Escolha, ItemDaSacola, Pedido } from '../../src/tipos';

const [ECONOMICO, RAPIDO] = tabelaDeFrete('01001-000', []);
const sonho: Escolha = {
  id: 'sonho',
  versao: 'par',
  comFrase: true,
  frase: 'Oi',
  letra: 'mao',
  caixa: false,
  efeito3d: true,
};
const item = (mudancas: Partial<Escolha> = {}, quantidade = 1): ItemDaSacola => ({
  ...itemDaPeca({ ...sonho, ...mudancas }),
  quantidade,
});
const pedido = (pedidos: Pedido[] = [], itens = [item()]) =>
  novoPedido(
    pedidos,
    { itens, entrega: ENTREGA_DE_EXEMPLO, envio: RAPIDO, pagamento: 'pix' },
    PRECOS_DE_FABRICA,
    100,
  );
const ate = (etapa: string) => {
  let p = pedido();
  for (let em = 101; etapaDoPedido(p).id != etapa; em++) p = avancaPedido(p, em, 'br1');
  return p;
};

describe('fechar o pedido', () => {
  it('soma o frete e tira o desconto', () => {
    const v = valoresDoPedido([item({ efeito3d: false, frase: '' }, 3)], ECONOMICO, PRECOS_DE_FABRICA, 'pix');
    expect(v).toEqual({
      produtos: 120,
      desconto: 12,
      cada: [40],
      frete: ECONOMICO.preco,
      total: 108 + v.frete,
    });
  });

  it('o desconto do Pix vem depois dos outros, não vale no frete e some no cartão', () => {
    const comPix = { ...PRECOS_DE_FABRICA, pix: 5 };
    const itens = [item({ efeito3d: false, frase: '' }, 3)];
    const noPix = valoresDoPedido(itens, ECONOMICO, comPix, 'pix');
    expect(noPix).toMatchObject({ desconto: 12, descontoNoPix: 5.4, total: 102.6 + ECONOMICO.preco });
    const noCartao = valoresDoPedido(itens, ECONOMICO, comPix, 'cartao');
    expect(noCartao.total).toBe(108 + ECONOMICO.preco);
    expect(noCartao).not.toHaveProperty('descontoNoPix');
    // trocar depois dá o mesmo que ter escolhido antes, nos dois sentidos
    expect(comPagamento(noPix, 'cartao')).toEqual(noCartao);
    expect(comPagamento(noCartao, 'pix')).toEqual(noPix);
  });

  it('numera em sequência, mesmo depois de apagar um do meio', () => {
    const um = pedido();
    const dois = pedido([um]);
    expect([um.numero, dois.numero, pedido([dois]).numero]).toEqual([1001, 1002, 1003]);
  });

  it('não muda se a sacola mudar depois', () => {
    const itens = [item()];
    const p = pedido([], itens);
    itens[0].frase = 'outra';
    expect(p.itens[0].frase).toBe('Oi');
  });

  it('arruma o CEP, o estado e os espaços', () => {
    const entrega = { ...ENTREGA_DE_EXEMPLO, nome: ' Ana ', cep: '01310100', uf: 'sp' };
    expect(confereEntrega(entrega)).toEqual({});
    const p = novoPedido(
      [],
      { itens: [item()], entrega, envio: RAPIDO, pagamento: 'pix' },
      PRECOS_DE_FABRICA,
      1,
    );
    expect(p.entrega).toMatchObject({ nome: 'Ana', cep: '01310-100', uf: 'SP' });
  });

  it.each([
    ['nome', '  '],
    ['email', 'ana@'],
    ['cep', '123'],
    ['uf', 'XX'],
  ])('avisa quando %s está errado', (campo, valor) => {
    expect(Object.keys(confereEntrega({ ...ENTREGA_DE_EXEMPLO, [campo]: valor }))).toEqual([campo]);
  });
});

describe('o caminho do pedido', () => {
  it('passa por todas as etapas e para na última', () => {
    const fim = ate('entregue');
    expect(fim.historico.map((h) => h.etapa)).toEqual(ETAPAS.map((e) => e.id));
    expect(avancaPedido(fim, 999)).toBe(fim);
  });

  it('só vai para enviado com o código de rastreio', () => {
    const p = ate('postar');
    expect(avancaPedido(p, 200, '  ')).toBe(p);
    expect(avancaPedido(p, 200, ' br9 ')).toMatchObject({ rastreio: 'BR9' });
  });

  it('volta uma etapa, mas não antes da primeira', () => {
    expect(etapaDoPedido(recuaPedido(ate('embalar'))).id).toBe('producao');
    const p = pedido();
    expect(recuaPedido(p)).toBe(p);
  });

  it('o cliente vê produção até embalar, e o rastreio só depois de postado', () => {
    const agora = (p: Pedido) => passosDoCliente(p).find((x) => x.agora)!.nome;
    expect(agora(ate('producao'))).toBe('Em produção');
    expect(agora(ate('embalar'))).toBe('Em produção');
    expect(rastreioDoCliente(ate('enviado'))).toBe('BR1');
    expect(rastreioDoCliente(recuaPedido(ate('enviado')))).toBe('');
  });

  it('mostra quando chegou a cada passo, sem data nos que faltam', () => {
    expect(passosDoCliente(ate('embalar')).map((x) => x.em)).toEqual([
      100,
      101,
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('todo passo do cliente é alcançado por alguma etapa', () => {
    expect([...new Set(ETAPAS.map((e) => e.passo))]).toEqual(PASSOS_DO_CLIENTE.map((_, i) => i));
  });
});

describe('arquivos de cada placa', () => {
  const nomes = (mudancas: Partial<Escolha>) => arquivosDoItem(item(mudancas))[0].arquivos.map((x) => x.nome);

  it('relevo em acrílico é um arquivo à parte', () => {
    expect(nomes({})).toEqual([
      'Impressão A4',
      'Corte da frente',
      'Relevo em acrílico',
      'Corte do miolo',
      'Verso',
      'Suportes',
    ]);
    expect(arquivosDoItem(item())[0].arquivos[2].detalhe).toBe(
      'Espelhado prata, corte e gravação, visto de frente',
    );
  });

  it('relevo em MDF vai junto da frente', () => {
    const [{ arquivos }] = arquivosDoItem(item({ id: 'somos', acabamento: 'mdf' }));
    expect(arquivos.map((x) => x.nome)).not.toContain('Relevo em acrílico');
    expect(arquivos[0].detalhe).toContain('e o relevo');
    expect(arquivos[1].detalhe).toContain('relevo junto');
  });

  it('a versão só colar é uma chapa só', () => {
    expect(nomes({ versao: 'cola', efeito3d: false })).toEqual(['Impressão A4', 'Corte da frente']);
  });

  it('o kit pede os arquivos de cada placa', () => {
    const kit = item({ kit: 'elementos', frases: {}, efeito3d: false });
    expect(arquivosDoItem(kit).length).toBeGreaterThan(1);
  });
});

it('os pedidos de exemplo usam placas que existem', () => {
  for (const p of PEDIDOS_DE_EXEMPLO) for (const i of p.itens) expect(existeArte(i.id), i.id).toBe(true);
});

describe('levar de uma etapa a outra, arrastando', () => {
  it('passa pelas do meio, uma a uma, nos dois sentidos', () => {
    expect(caminhoAte('novo', 'postar')).toEqual(['producao', 'embalar', 'postar']);
    expect(caminhoAte('postar', 'novo')).toEqual(['embalar', 'producao', 'novo']);
    expect(caminhoAte('postar', 'postar')).toEqual([]);
  });
  it('pula etapas e guarda todas no caminho', () => {
    const p = levaPedido(ate('novo'), 'postar', 500);
    expect(p.historico.map((h) => h.etapa)).toEqual(['novo', 'producao', 'embalar', 'postar']);
    expect(levaPedido(p, 'novo', 600).historico).toHaveLength(1);
  });
  it('só chega em Enviado, ou depois dele, com o código', () => {
    const p = ate('embalar');
    expect(passaPeloCorreio(p, 'postar')).toBe(false);
    expect(passaPeloCorreio(p, 'entregue')).toBe(true);
    expect(passaPeloCorreio(ate('enviado'), 'entregue')).toBe(false);
    expect(passaPeloCorreio(ate('entregue'), 'enviado')).toBe(false);
    expect(levaPedido(p, 'entregue', 500)).toBe(p);
    expect(levaPedido(p, 'entregue', 500, 'br7')).toMatchObject({ rastreio: 'BR7' });
  });
});
