import { $, escapa, escreveEm, todos, um } from '../apoio/dom';
import { vaiPara } from '../apoio/endereco';
import { ENVIOS } from '../dados/envio';
import { ENTREGA_DE_EXEMPLO } from '../dados/pedidos-de-exemplo';
import { loja, trocaSacola } from '../estado/loja';
import { todosOsPedidos, trocaPedidos } from '../estado/pedidos';
import { confereEntrega, novoPedido, valoresDoPedido } from '../regras/pedidos';
import { precoCheio, reais } from '../regras/preco';
import { escolhasDoItem } from '../regras/sacola';
import { fotosDoItem, nomeDoItem, pintaRelevos } from './itens-do-pedido';
import type { Entrega, Pagamento } from '../tipos';

const CAMPOS: { id: keyof Entrega; nome: string; tamanho?: string; extra?: string }[] = [
  { id: 'nome', nome: 'Nome de quem recebe' },
  { id: 'email', nome: 'E-mail', extra: 'type="email" inputmode="email"' },
  { id: 'cep', nome: 'CEP', tamanho: 'meio', extra: 'inputmode="numeric" maxlength="9"' },
  { id: 'rua', nome: 'Rua' },
  { id: 'numero', nome: 'Número', tamanho: 'meio' },
  { id: 'complemento', nome: 'Complemento (se tiver)', tamanho: 'meio' },
  { id: 'bairro', nome: 'Bairro' },
  { id: 'cidade', nome: 'Cidade', tamanho: 'maior' },
  { id: 'uf', nome: 'Estado', tamanho: 'menor', extra: 'maxlength="2" autocapitalize="characters"' },
];

const PAGAMENTOS: { id: Pagamento; nome: string }[] = [
  { id: 'pix', nome: 'Pix' },
  { id: 'cartao', nome: 'Cartão' },
];

/** Fica enquanto a página está aberta: dá para voltar à sacola e não perder o que já escreveu. */
const rascunho = {
  entrega: Object.fromEntries(CAMPOS.map((c) => [c.id, ''])) as unknown as Entrega,
  envio: ENVIOS[0].id,
  pagamento: 'pix' as Pagamento,
};

// autocomplete desligado de propósito: no protótipo não queremos o endereço de verdade de ninguém
const campo = ({ id, nome, tamanho, extra }: (typeof CAMPOS)[number]) =>
  `<label class="campo ${tamanho ?? ''}"><span>${nome}</span>` +
  `<input id="entrega-${id}" name="${id}" value="${escapa(rascunho.entrega[id])}" autocomplete="off" ` +
  `aria-describedby="erro-${id}" ${extra ?? ''}><small id="erro-${id}" class="erro"></small></label>`;

const opcao = (grupo: string, id: string, texto: string, marcada: boolean) =>
  `<label class="opcao"><input type="radio" name="${grupo}" value="${id}"${marcada ? ' checked' : ''}>${texto}</label>`;

export function mostraComprar(corpo: HTMLElement) {
  if (!loja.sacola.length) {
    corpo.innerHTML =
      '<div class="fvazia"><h2>Sua sacola está vazia</h2><p>Escolha uma placa para finalizar a compra.</p>' +
      '<button class="cta" id="ver-placas">Ver as placas</button></div>';
    $('ver-placas').onclick = () => vaiPara('', true);
    return;
  }
  const itens = loja.sacola
    .map(
      (item) =>
        `<li>${fotosDoItem(item)}<div><b>${escapa(nomeDoItem(item))}</b><p>${escolhasDoItem(item)}</p>` +
        `<p>${item.quantidade > 1 ? item.quantidade + ' unidades, ' : ''}${reais(precoCheio(item) * item.quantidade)}</p></div></li>`,
    )
    .join('');
  corpo.innerHTML =
    '<form class="duas" id="form-comprar" novalidate><div>' +
    '<div class="recado"><p><b>Isto é um protótipo.</b> Nada é cobrado nem enviado. Use dados inventados.</p>' +
    '<button type="button" class="leve" id="preencher">Preencher com dados inventados</button></div>' +
    `<fieldset><legend>Entrega</legend><div class="campos">${CAMPOS.map(campo).join('')}</div></fieldset>` +
    `<fieldset><legend>Envio</legend>${ENVIOS.map((x) =>
      opcao(
        'envio',
        x.id,
        `<span><b>${x.nome}</b><small>${x.prazo}</small></span><b>${reais(x.preco)}</b>`,
        x.id == rascunho.envio,
      ),
    ).join('')}</fieldset>` +
    `<fieldset><legend>Pagamento</legend>${PAGAMENTOS.map((x) =>
      opcao('pagamento', x.id, `<span><b>${x.nome}</b></span>`, x.id == rascunho.pagamento),
    ).join('')}</fieldset></div>` +
    `<div class="fresumo"><h2>Seu pedido</h2><ul class="fitens">${itens}</ul><dl class="contas" id="contas"></dl>` +
    '<button class="cta" id="finalizar">Finalizar pedido</button></div></form>';
  mostraContas();
  pintaRelevos(corpo);

  const form = $<HTMLFormElement>('form-comprar');
  form.oninput = (e) => {
    const { name, value } = e.target as HTMLInputElement;
    if (name == 'envio') {
      rascunho.envio = value;
      mostraContas();
    } else if (name == 'pagamento') rascunho.pagamento = value as Pagamento;
    else {
      rascunho.entrega[name as keyof Entrega] = value;
      mostraErro(name, '');
    }
  };
  $('preencher').onclick = () => {
    rascunho.entrega = { ...ENTREGA_DE_EXEMPLO };
    todos<HTMLInputElement>('.campo input', form).forEach((x) => {
      x.value = rascunho.entrega[x.name as keyof Entrega];
      mostraErro(x.name, '');
    });
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    finaliza();
  };
}

function mostraContas() {
  $('contas').innerHTML = contasDoPedido(valoresDoPedido(loja.sacola, rascunho.envio));
}

export const contasDoPedido = (valores: ReturnType<typeof valoresDoPedido>) =>
  `<div><dt>Placas</dt><dd>${reais(valores.produtos)}</dd></div>` +
  (valores.desconto ? `<div><dt>Desconto</dt><dd>− ${reais(valores.desconto)}</dd></div>` : '') +
  `<div><dt>Frete</dt><dd>${reais(valores.frete)}</dd></div>` +
  `<div class="tot"><dt>Total</dt><dd>${reais(valores.total)}</dd></div>`;

function mostraErro(nome: string, recado: string) {
  escreveEm('erro-' + nome, recado);
  $('entrega-' + nome).toggleAttribute('aria-invalid', !!recado);
}

function finaliza() {
  const erros = confereEntrega(rascunho.entrega);
  CAMPOS.forEach((c) => mostraErro(c.id, erros[c.id] ?? ''));
  if (Object.keys(erros).length) return um<HTMLInputElement>('[aria-invalid]', $('folha-corpo')).focus();
  const pedido = novoPedido(todosOsPedidos(), { ...rascunho, itens: loja.sacola }, Date.now());
  trocaPedidos([...todosOsPedidos(), pedido]);
  trocaSacola([]);
  // no lugar desta tela: o voltar não pode levar a uma compra que já terminou
  vaiPara('pedido-' + pedido.numero, true);
}
