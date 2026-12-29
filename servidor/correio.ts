import { banco } from './banco';
import { buscaFora, type Ambiente } from './ambiente';
import { linkDeRastreio } from '../src/dados/envio';
import { EMPRESA } from '../src/dados/empresa';
import { EM_TESTE } from '../src/dados/modo';
import { reais } from '../src/regras/preco';
import { arteDe } from '../src/dados/artes';
import { kitDe } from '../src/dados/kits';
import { escolhasDoItem } from '../src/regras/sacola';
import type { Pedido, TipoDeAviso } from '../src/tipos';

const escapa = (texto: string) => texto.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const colchetes = (texto: string) => texto.startsWith('[');

/** O que cada e-mail diz. O pedido inteiro só vai no primeiro: nos outros basta a notícia. */
export function carta(tipo: TipoDeAviso, pedido: Pedido, site: string) {
  const { numero, entrega, codigo, rastreio, valores, envio } = pedido;
  const nome = entrega.nome.split(' ')[0];
  const link = `${site}/#pedido-${codigo}`;
  const devolvido = pedido.situacao == 'devolvido';
  const textos: Record<
    TipoDeAviso,
    { assunto: string; titulo: string; texto: string; botao: string; para: string }
  > = {
    recebido: {
      assunto: `Recebemos seu pedido ${numero}`,
      titulo: `Oi, ${nome}! Seu pedido está guardado.`,
      texto:
        'Assim que o pagamento for confirmado, a sua placa começa a ser feita. Se ainda não pagou, é por aqui:',
      botao: 'Ver o pedido e pagar',
      para: link,
    },
    pago: {
      assunto: `Pagamento confirmado, pedido ${numero}`,
      titulo: `Tudo certo, ${nome}!`,
      texto:
        'O pagamento foi confirmado e sua placa vai entrar em produção. Ela é feita uma a uma, e você pode acompanhar cada passo.',
      botao: 'Acompanhar o pedido',
      para: link,
    },
    enviado: {
      assunto: `Seu pedido ${numero} está a caminho`,
      titulo: `Está a caminho, ${nome}!`,
      texto: `Acabamos de postar. O código de rastreio é ${rastreio} e o prazo é de ${envio.prazo}.`,
      botao: 'Rastrear a entrega',
      para: linkDeRastreio(rastreio),
    },
    cancelado: {
      assunto: `Pedido ${numero} cancelado`,
      titulo: `Oi, ${nome}.`,
      texto: devolvido
        ? 'Seu pedido foi cancelado e devolvemos o valor. No Pix ele volta na hora; no cartão, pode aparecer só na próxima fatura.'
        : 'Seu pedido foi cancelado porque o pagamento não chegou. Nada foi cobrado. Se ainda quiser a placa, é só pedir de novo.',
      botao: 'Voltar para a loja',
      para: site + '/',
    },
  };
  const { assunto, titulo, texto, botao, para } = textos[tipo];
  const itens = pedido.itens.map((i) => {
    const oQue = i.kit ? 'Kit ' + kitDe(i.kit).nome : arteDe(i.id).frase;
    return `${i.quantidade > 1 ? i.quantidade + ' x ' : ''}${oQue} (${escolhasDoItem(i)})`;
  });
  const resumo =
    tipo == 'recebido'
      ? [
          ...itens,
          `Frete ${envio.nome.toLowerCase()}: ${reais(envio.preco)}`,
          `Total: ${reais(valores.total)}`,
        ]
      : [];
  const rodape = [EMPRESA.nome, ...[EMPRESA.email, EMPRESA.whatsapp].filter((x) => !colchetes(x))].join(', ');
  const p = (t: string, estilo = '') =>
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;${estilo}">${escapa(t)}</p>`;
  const html =
    `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapa(assunto)}</title></head>` +
    '<body style="margin:0;background:#f6efe3;color:#2d1b55;font-family:Figtree,Helvetica,Arial,sans-serif">' +
    '<div style="max-width:520px;margin:0 auto;padding:32px 24px">' +
    '<p style="margin:0 0 24px;font-size:20px;font-weight:700">positivarte</p>' +
    '<div style="background:#fffdf8;border-radius:20px;padding:28px 24px">' +
    `<h1 style="margin:0 0 12px;font-size:24px;line-height:1.25">${escapa(titulo)}</h1>${p(texto)}` +
    `<p style="margin:24px 0"><a href="${escapa(para)}" style="display:inline-block;background:#2d1b55;color:#fff;text-decoration:none;font-weight:600;font-size:16px;padding:14px 24px;border-radius:999px">${escapa(botao)}</a></p>` +
    (resumo.length
      ? `<div style="border-top:1px solid #e6dccb;padding-top:16px">${resumo.map((r) => p(r, 'margin:0 0 6px;font-size:15px')).join('')}</div>`
      : '') +
    `</div>${p(rodape, 'margin:20px 0 0;font-size:13px;color:#6b5d7f')}</div></body></html>`;
  const simples = [titulo, texto, `${botao}: ${para}`, ...resumo, rodape].join('\n\n');
  return { assunto, html, texto: simples };
}

export const temCorreio = (a: Ambiente) => !!(a.RESEND_CHAVE && a.EMAIL_DA_LOJA);

/** O link de senha nova vai para o e-mail da própria pessoa da equipe, também com a loja em teste. */
export async function mandaSenhaNova(a: Ambiente, para: string, nome: string, link: string) {
  const oi = `Oi, ${nome.split(' ')[0]}!`;
  const texto = 'Para criar uma senha nova no painel, abra o link. Ele vale 1 hora e uma vez só.';
  const fim = 'Se não foi você que pediu, pode ignorar: a senha continua a mesma.';
  const resposta = await buscaFora('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + a.RESEND_CHAVE, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: a.EMAIL_DA_LOJA,
      to: [para],
      subject: 'Sua senha nova do painel',
      text: [oi, texto, link, fim].join('\n\n'),
      html: `<p>${escapa(oi)}</p><p>${texto}</p><p><a href="${escapa(link)}">Criar a senha nova</a></p><p>${fim}</p>`,
    }),
  });
  if (!resposta.ok) console.error('e-mail da senha', resposta.status, (await resposta.text()).slice(0, 300));
}

/** Manda o que estiver na fila. Chamado depois de cada mudança e, por garantia, de tempos em tempos. */
export async function mandaAvisos(a: Ambiente, site: string) {
  const fila = await banco<{ id: number; tipo: TipoDeAviso; pedido: Pedido }[]>(a, 'pega_avisos');
  for (const { id, tipo, pedido } of fila) {
    // em teste os e-mails das pessoas são inventados, e podem ser de alguém de verdade
    const para = EM_TESTE ? a.EMAIL_DE_TESTE : pedido.entrega.email;
    let como = 'teste';
    if (a.RESEND_CHAVE && a.EMAIL_DA_LOJA && para) {
      const { assunto, html, texto } = carta(tipo, pedido, site);
      const resposta = await buscaFora('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          authorization: 'Bearer ' + a.RESEND_CHAVE,
          'content-type': 'application/json',
          'idempotency-key': `aviso-${id}`,
        },
        body: JSON.stringify({ from: a.EMAIL_DA_LOJA, to: [para], subject: assunto, html, text: texto }),
      }).catch(() => null);
      if (!resposta?.ok) {
        console.error('e-mail', id, resposta?.status, (await resposta?.text())?.slice(0, 300));
        continue; // continua na fila
      }
      como = 'email';
    } else if (!EM_TESTE) {
      console.error('e-mail sem chave: o aviso', id, 'continua na fila');
      continue;
    }
    await banco(a, 'aviso_feito', { id, como });
  }
}
