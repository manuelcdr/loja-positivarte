import { $, escapa, escreveEm, todos, um } from '../apoio/dom';
import { vaiPara } from '../apoio/endereco';
import { Falha, pede, recadoDe } from '../apoio/servidor';
import { COM_SERVIDOR, EM_TESTE } from '../dados/modo';
import { ENTREGA_DE_EXEMPLO } from '../dados/pedidos-de-exemplo';
import { loja, trocaSacola } from '../estado/loja';
import { minhaConta, trocaConta } from '../estado/conta';
import { emFalta, precos, trocaAjustes } from '../estado/ajustes';
import { procuraCupom } from '../estado/cupons';
import { enderecoDoPedido, recebePedido, todosOsPedidos, trocaPedidos } from '../estado/pedidos';
import { tabelaDeFrete } from '../regras/frete';
import { faltaNoItem } from '../regras/materiais';
import { arrumaEntrega, confereEntrega, novoPedido, valoresDoPedido } from '../regras/pedidos';
import { contaDoCupom, jaUsou, oQueOCupomDa, pedidosComCupom, RECADOS_DO_CUPOM } from '../regras/cupons';
import { precoCheio, reais } from '../regras/preco';
import { escolhasDoItem } from '../regras/sacola';
import { arrumaCampo, camposDaEntrega, mostraErro, mostraErros, preencheEntrega } from './campos-da-entrega';
import { FALTA_MATERIAL } from './sacola';
import { fotosDoItem, nomeDoItem, pintaRelevos } from './itens-do-pedido';
import type { Ajustes, Cupom, Entrega, Envio, Pagamento, Pedido, ValoresDoPedido } from '../tipos';

export const PAGAMENTOS: { id: Pagamento; nome: string }[] = [
  { id: 'pix', nome: 'Pix' },
  { id: 'cartao', nome: 'Cartão' },
];

/** Fica enquanto a página está aberta: dá para voltar à sacola e não perder o que já escreveu. */
const rascunho = {
  /** null = a pessoa ainda não escreveu nada aqui: valem os dados da conta */
  entrega: null as Entrega | null,
  envio: 'economico',
  pagamento: 'pix' as Pagamento,
  /** o que já foi aceito. Pode não estar valendo, se a sacola mudou */
  cupom: null as Cupom | null,
};

/** As opções de envio e para que CEP e sacola elas valem. */
const frete = { envios: [] as Envio[], de: '', recado: '' };

/** Marca esta tentativa de compra. O mesmo pedido enviado duas vezes leva a mesma chave, e o servidor faz um só. */
const tentativa = { chave: '', conteudo: '' };

const entregaDeAgora = () => rascunho.entrega ?? minhaConta();
const envioEscolhido = () => frete.envios.find((x) => x.id == rascunho.envio);

/** Os dados da conta mudaram, e é com eles que a próxima compra começa. */
export const esqueceRascunho = () => (rascunho.entrega = null);

const opcao = (grupo: string, id: string, texto: string, marcada: boolean) =>
  `<label class="opcao"><input type="radio" name="${grupo}" value="${escapa(id)}"${marcada ? ' checked' : ''}>${texto}</label>`;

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
        '<p class="preco-do-item"></p></div></li>',
    )
    .join('');
  const aviso = COM_SERVIDOR
    ? '<b>A loja está em teste.</b> Nada é cobrado nem enviado. Use dados inventados.'
    : '<b>Isto é um protótipo.</b> Nada é cobrado nem enviado. Use dados inventados.';
  corpo.innerHTML =
    '<form class="duas" id="form-comprar" novalidate><div>' +
    (EM_TESTE
      ? `<div class="recado"><p>${aviso}</p>` +
        '<button type="button" class="leve" id="preencher">Preencher com dados inventados</button></div>'
      : '') +
    `<fieldset><legend>Entrega</legend>${camposDaEntrega(entregaDeAgora())}<label class="guardar"><input type="checkbox" name="guardar">Guardar para a próxima compra</label></fieldset>` +
    '<fieldset><legend>Envio</legend><div id="envios" aria-live="polite"></div></fieldset>' +
    `<fieldset><legend>Pagamento</legend>${PAGAMENTOS.map((x) =>
      opcao(
        'pagamento',
        x.id,
        `<span><b>${x.nome}</b><small id="nota-do-${x.id}"></small></span>`,
        x.id == rascunho.pagamento,
      ),
    ).join('')}</fieldset></div>` +
    `<div class="fresumo"><h2>Seu pedido</h2><ul class="fitens">${itens}</ul>` +
    '<div class="cupom"><label class="campo"><span>Cupom de desconto</span>' +
    '<input id="cupom" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="30" enterkeyhint="done" aria-describedby="recado-do-cupom"></label>' +
    '<button type="button" class="leve" id="usar-cupom"></button><p id="recado-do-cupom" role="status"></p></div>' +
    '<dl class="contas" id="contas"></dl>' +
    '<p class="erro" id="erro-da-compra" role="alert"></p>' +
    '<button class="cta" id="finalizar">Finalizar pedido</button>' +
    '<p class="nota miudo">Ao finalizar, você concorda com as <a href="#trocas">trocas e devoluções</a> ' +
    'e com a <a href="#privacidade">privacidade</a>.</p></div></form>';
  mostraPrecos();
  mostraCupom();
  mostraEnvios();
  ligaCupom();
  pintaRelevos(corpo);
  void calculaFrete();

  const form = $<HTMLFormElement>('form-comprar');
  form.oninput = (e) => {
    const { name, value } = e.target as HTMLInputElement;
    if (name == 'envio') {
      rascunho.envio = value;
      mostraContas();
    } else if (name == 'pagamento') {
      rascunho.pagamento = value as Pagamento;
      mostraContas();
    } else if (name && name != 'guardar') escreve(name as keyof Entrega, value);
  };
  form.onchange = (e) => {
    const campo = e.target as HTMLInputElement;
    if (campo.closest('.campos')) escreve(campo.name as keyof Entrega, arrumaCampo(campo));
  };
  const preencher = document.getElementById('preencher');
  if (preencher)
    preencher.onclick = () => {
      rascunho.entrega = { ...ENTREGA_DE_EXEMPLO };
      preencheEntrega(rascunho.entrega);
      void calculaFrete();
    };
  form.onsubmit = (e) => {
    e.preventDefault();
    void finaliza();
  };
}

/** Separado do resto da tela: o preço pode mudar no meio da compra, e o que a pessoa escreveu fica. */
function mostraPrecos() {
  const { pix } = precos();
  escreveEm('nota-do-pix', pix ? `${pix}% de desconto` : '');
  todos('.preco-do-item').forEach((lugar, i) => {
    const item = loja.sacola[i];
    const unidades = item.quantidade > 1 ? item.quantidade + ' unidades, ' : '';
    lugar.textContent = unidades + reais(precoCheio(item, precos()) * item.quantidade);
  });
}

function escreve(campo: keyof Entrega, valor: string) {
  rascunho.entrega = { ...entregaDeAgora(), [campo]: valor };
  mostraErro(campo, '');
  if (campo != 'cep') return;
  void calculaFrete();
  void achaEndereco();
}

const cepDeAgora = () => entregaDeAgora().cep.replace(/\D/g, '');

/** O que a busca do CEP escreveu: pode ser trocado por outra busca. O que a pessoa escreveu, não. */
let achado: Partial<Entrega> = {};
let cepAchado = '';

async function achaEndereco() {
  const cep = cepDeAgora();
  if (!COM_SERVIDOR || cep.length != 8 || cep == cepAchado) return;
  cepAchado = cep;
  // sem resposta, a pessoa escreve o endereço, como sempre
  const novo = await pede<Partial<Entrega> | null>('cep/' + cep).catch(() => null);
  if (!novo || cep != cepDeAgora()) return;
  const entrega = { ...entregaDeAgora() };
  for (const campo of ['rua', 'bairro', 'cidade', 'uf'] as const) {
    if (!novo[campo] || (entrega[campo].trim() && entrega[campo] != achado[campo])) continue;
    entrega[campo] = novo[campo];
    const caixa = document.getElementById('entrega-' + campo) as HTMLInputElement | null;
    if (caixa) {
      caixa.value = novo[campo];
      mostraErro(campo, '');
    }
  }
  achado = novo;
  rascunho.entrega = entrega;
}

/** O frete vale para um CEP e uma sacola: mudou um dos dois, calcula de novo. */
async function calculaFrete() {
  const cep = cepDeAgora();
  const de = cep.length == 8 ? cep + JSON.stringify(loja.sacola) : '';
  if (de == frete.de && (frete.envios.length || !de)) return;
  Object.assign(frete, { envios: [], de, recado: de ? 'Calculando o frete...' : '' });
  if (de && !COM_SERVIDOR) frete.envios = tabelaDeFrete(cep, loja.sacola);
  mostraEnvios();
  if (!de || !COM_SERVIDOR) return;
  try {
    const envios = await pede<Envio[]>('frete', { cep, itens: loja.sacola });
    // enquanto respondia, a pessoa pode ter mudado o CEP
    if (de != frete.de) return;
    frete.envios = envios;
  } catch (erro) {
    if (de != frete.de) return;
    frete.recado = recadoDe(erro);
  }
  mostraEnvios();
}

function mostraEnvios() {
  if (!document.getElementById('envios')) return;
  if (frete.envios.length && !envioEscolhido()) rascunho.envio = frete.envios[0].id;
  $('envios').innerHTML = frete.envios.length
    ? frete.envios
        .map((x) =>
          opcao(
            'envio',
            x.id,
            `<span><b>${escapa(x.nome)}</b><small>${escapa(x.prazo)}</small></span><b>${reais(x.preco)}</b>`,
            x.id == rascunho.envio,
          ),
        )
        .join('')
    : `<p class="nota espera">${escapa(frete.recado || 'Escreva o CEP para ver o preço e o prazo.')}</p>`;
  mostraContas();
}

function mostraContas() {
  const envio = envioEscolhido();
  const semEnvio = { id: '', nome: '', prazo: '', preco: 0 };
  const valores = valoresDoPedido(loja.sacola, envio ?? semEnvio, precos(), rascunho.pagamento, comCupom());
  if (rascunho.cupom) dizDoCupom(rascunho.cupom);
  $('contas').innerHTML = contasDoPedido(valores, !envio);
}

const menorFrete = () => (frete.envios.length ? Math.min(...frete.envios.map((x) => x.preco)) : undefined);
const comCupom = () => ({ cupom: rascunho.cupom, menorFrete: menorFrete() });
const contaDeAgora = (cupom: Cupom) => contaDoCupom(cupom, loja.sacola, precos(), menorFrete());

/** O mesmo campo e o mesmo botão antes e depois de usar: nada muda de lugar. */
function mostraCupom() {
  const { cupom } = rascunho;
  const campo = $<HTMLInputElement>('cupom');
  campo.readOnly = !!cupom;
  campo.value = cupom?.codigo ?? '';
  escreveEm('usar-cupom', cupom ? 'Tirar' : 'Usar');
  dizNoCupom('');
}

function dizNoCupom(texto: string, erro = false) {
  escreveEm('recado-do-cupom', texto);
  $('recado-do-cupom').className = erro ? 'erro' : 'nota';
}

function dizDoCupom(cupom: Cupom) {
  const { recado } = contaDeAgora(cupom);
  dizNoCupom(
    recado || oQueOCupomDa(cupom) + (cupom.tipo == 'frete' ? ' no envio mais barato' : ''),
    !!recado,
  );
}

function ligaCupom() {
  const campo = $<HTMLInputElement>('cupom');
  $('usar-cupom').onclick = () => {
    if (!rascunho.cupom) return void usaCupom();
    rascunho.cupom = null;
    mostraCupom();
    mostraContas();
    campo.focus();
  };
  // o Enter aqui é do cupom: sem isto, ele finalizaria a compra
  campo.onkeydown = (e) => {
    if (e.key != 'Enter') return;
    e.preventDefault();
    if (!rascunho.cupom) void usaCupom();
  };
  campo.oninput = () => dizNoCupom('');
}

async function usaCupom() {
  const campo = $<HTMLInputElement>('cupom');
  const botao = $<HTMLButtonElement>('usar-cupom');
  if (botao.disabled) return;
  if (!campo.value.trim()) return dizNoCupom('Escreva o código do cupom.', true);
  const escrito = campo.value;
  botao.disabled = true;
  dizNoCupom('Procurando...');
  try {
    const cupom = await procuraCupom(escrito);
    // enquanto respondia, a pessoa pode ter saído ou escrito outro
    if (!campo.isConnected) return;
    if (campo.value != escrito) return dizNoCupom('');
    rascunho.cupom = cupom;
    escreveEm('erro-da-compra', '');
    mostraCupom();
    mostraContas();
  } catch (erro) {
    if (campo.isConnected) dizNoCupom(recadoDe(erro), true);
  } finally {
    botao.disabled = false;
  }
}

export const contasDoPedido = (valores: ValoresDoPedido, semFrete = false) =>
  `<div><dt>Placas</dt><dd>${reais(valores.produtos)}</dd></div>` +
  (valores.desconto ? `<div><dt>Desconto</dt><dd>− ${reais(valores.desconto)}</dd></div>` : '') +
  (valores.cupom
    ? `<div><dt>Cupom ${escapa(valores.cupom.codigo)}</dt><dd>− ${reais(valores.cupom.valor)}</dd></div>`
    : '') +
  (valores.descontoNoPix
    ? `<div><dt>Desconto no Pix</dt><dd>− ${reais(valores.descontoNoPix)}</dd></div>`
    : '') +
  `<div><dt>Frete</dt><dd>${semFrete ? 'depende do CEP' : reais(valores.frete)}</dd></div>` +
  `<div class="tot"><dt>${semFrete ? 'Total sem o frete' : 'Total'}</dt><dd>${reais(valores.total)}</dd></div>`;

async function finaliza() {
  const entrega = entregaDeAgora();
  escreveEm('erro-da-compra', '');
  if (mostraErros(confereEntrega(entrega))) return;
  if (loja.sacola.some((item) => faltaNoItem(item, emFalta())))
    return escreveEm('erro-da-compra', FALTA_MATERIAL);
  if (!rascunho.cupom && $<HTMLInputElement>('cupom').value.trim()) {
    $('cupom').focus();
    return escreveEm('erro-da-compra', 'Toque em Usar para o cupom valer, ou apague o código.');
  }
  await calculaFrete();
  const envio = envioEscolhido();
  if (!envio) return escreveEm('erro-da-compra', frete.recado || 'Escolha o envio.');
  const guardar = um<HTMLInputElement>('[name=guardar]').checked;
  // só vai o que a pessoa viu na conta: um cupom que não está valendo não gasta o uso dele
  const cupom = rascunho.cupom && contaDeAgora(rascunho.cupom).valor ? rascunho.cupom : null;
  const compra = { itens: loja.sacola, entrega, pagamento: rascunho.pagamento };
  if (!COM_SERVIDOR) {
    if (cupom?.umPorPessoa && jaUsou(pedidosComCupom(todosOsPedidos(), cupom.codigo), arrumaEntrega(entrega)))
      return recusaCupom(RECADOS_DO_CUPOM.repetido);
    const pedido = novoPedido(todosOsPedidos(), { ...compra, envio }, precos(), Date.now(), {
      cupom,
      menorFrete: menorFrete(),
    });
    trocaPedidos([...todosOsPedidos(), pedido]);
    return terminou(pedido, guardar && pedido.entrega);
  }
  const botao = $<HTMLButtonElement>('finalizar');
  if (botao.disabled) return;
  botao.disabled = true;
  botao.textContent = 'Enviando...';
  try {
    const { total } = valoresDoPedido(loja.sacola, envio, precos(), rascunho.pagamento, {
      cupom,
      menorFrete: menorFrete(),
    });
    const conteudo = JSON.stringify([compra, envio, cupom]);
    if (conteudo != tentativa.conteudo) Object.assign(tentativa, { conteudo, chave: crypto.randomUUID() });
    const { pedido, pagar } = await pede<{ pedido: Pedido; pagar: string }>('pedidos', {
      ...compra,
      envio: envio.id,
      cupom: cupom?.codigo,
      total,
      chave: tentativa.chave,
    });
    recebePedido(pedido, true);
    terminou(pedido, guardar && arrumaEntrega(entrega));
    // a página do pedido já ficou no lugar da compra: voltar do pagamento cai nela
    if (pagar) location.href = pagar;
  } catch (erro) {
    deuErrado(erro);
  }
}

/** O cupom deixou de valer no meio da compra. Sai da conta, e a pessoa vê o novo total antes de tentar de novo. */
function recusaCupom(recado: string) {
  rascunho.cupom = null;
  mostraCupom();
  mostraContas();
  escreveEm('erro-da-compra', recado + ' Tiramos ele da compra: confira o total e finalize de novo.');
}

function deuErrado(erro: unknown) {
  const botao = document.getElementById('finalizar') as HTMLButtonElement | null;
  // a pessoa saiu desta tela enquanto a loja respondia
  if (!botao) return;
  botao.disabled = false;
  botao.textContent = 'Finalizar pedido';
  if (erro instanceof Falha) {
    if (erro.codigo == 'cupom') return recusaCupom(erro.message);
    // o dono pode ter mudado o cupom: a conta segue o de agora
    if (erro.dados.cupom) rascunho.cupom = erro.dados.cupom as Cupom;
    if (erro.dados.ajustes) {
      trocaAjustes(erro.dados.ajustes as Ajustes);
      mostraPrecos();
    }
    if (erro.dados.envios) {
      frete.envios = erro.dados.envios as Envio[];
      mostraEnvios();
    }
    if (erro.dados.erros && mostraErros(erro.dados.erros)) return;
  }
  escreveEm('erro-da-compra', recadoDe(erro));
}

function terminou(pedido: Pedido, guardar: Entrega | false) {
  if (guardar) trocaConta(guardar);
  esqueceRascunho();
  rascunho.cupom = null;
  trocaSacola([]);
  // no lugar desta tela: o voltar não pode levar a uma compra que já terminou
  vaiPara(enderecoDoPedido(pedido), true);
}
