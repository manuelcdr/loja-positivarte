import { $, escapa, tocado } from '../apoio/dom';
import { copia, manda } from './compartilha';
import { recadoDe } from '../apoio/servidor';
import { buscaEquipe, convida, desconvida, tiraPessoa, type Equipe } from '../estado/equipe';
import { mostraAviso } from './aviso';
import { enquantoManda } from './entrar';
import { quandoFoi } from './itens-do-pedido';
import { ligaMenuDoPainel, menuDoPainel } from './menu-do-painel';
import type { Pessoa } from '../tipos';

const PAPEIS = { dono: 'Dono, vê tudo', oficina: 'Oficina, só o que é para fazer e postar' };

export function mostraEquipe(corpo: HTMLElement) {
  corpo.innerHTML =
    menuDoPainel('equipe') +
    '<div class="duas"><section><h2>Quem entra no painel</h2><ul class="arquivos" id="pessoas"><li>Buscando...</li></ul>' +
    '<div id="convites"></div></section>' +
    '<form id="form-equipe" class="edicao" novalidate><h2>Convidar alguém</h2>' +
    '<p class="nota">A pessoa abre o link e cria a própria senha.</p>' +
    '<label class="campo"><span>Nome</span><input name="nome" autocomplete="off" maxlength="80"></label>' +
    '<label class="campo"><span>E-mail</span><input name="email" type="email" inputmode="email" autocomplete="off"></label>' +
    '<label class="campo"><span>O que pode ver</span><select name="papel">' +
    `<option value="oficina">${PAPEIS.oficina}</option><option value="dono">${PAPEIS.dono}</option></select></label>` +
    '<p class="erro" id="erro-da-equipe" role="alert"></p><button class="cta">Criar o convite</button>' +
    '<div class="recado" id="convite-pronto" hidden></div></form></div>';
  ligaMenuDoPainel(corpo);
  void atualiza();
  const form = $<HTMLFormElement>('form-equipe');
  form.onsubmit = (e) => {
    e.preventDefault();
    const nova = Object.fromEntries(new FormData(form)) as unknown as Pessoa;
    if (!nova.nome.trim() || !/^\S+@\S+\.\S+$/.test(nova.email.trim()))
      return void ($('erro-da-equipe').textContent = 'Escreva o nome e o e-mail da pessoa');
    void enquantoManda(form, 'erro-da-equipe', async () => {
      const { link } = await convida(nova);
      if (!form.isConnected) return;
      form.reset();
      mostraLink(`Convite de ${nova.nome.trim()} pronto.`, link);
      await atualiza();
    });
  };
}

function mostraLink(titulo: string, link: string) {
  const lugar = $('convite-pronto');
  lugar.hidden = false;
  lugar.innerHTML =
    `<p><b>${escapa(titulo)}</b> Mande o link só para essa pessoa. Ele vale 7 dias, uma vez só, e não aparece de novo.</p>` +
    '<button type="button" class="cta" id="mandar-convite">Mandar</button>' +
    '<button type="button" class="leve" id="copiar-convite">Copiar o link</button>';
  $('mandar-convite').onclick = () => manda('Convite para o painel da Positivarte', link);
  $('copiar-convite').onclick = () => copia(link, 'Link copiado');
  $('mandar-convite').focus();
}

async function atualiza() {
  let equipe: Equipe;
  try {
    equipe = await buscaEquipe();
  } catch (erro) {
    if (document.getElementById('pessoas')) $('pessoas').innerHTML = `<li>${escapa(recadoDe(erro))}</li>`;
    return;
  }
  if (!document.getElementById('pessoas')) return;
  $('pessoas').innerHTML = equipe.pessoas
    .map(
      (p) =>
        `<li class="pessoa"><span><b>${escapa(p.nome)}${p.eu ? ', você' : ''}</b><small>${escapa(p.email)}<br>${PAPEIS[p.papel]}</small></span>` +
        `<span class="acoes"><button type="button" class="leve" data-senha="${escapa(p.email)}">Nova senha</button>` +
        (p.eu ? '' : `<button type="button" class="leve perigo" data-tirar="${p.id}">Tirar</button>`) +
        '</span></li>',
    )
    .join('');
  $('convites').innerHTML = equipe.convites.length
    ? '<h2 class="outra">Convites esperando</h2><ul class="arquivos">' +
      equipe.convites
        .map(
          (c) =>
            `<li class="pessoa"><span><b>${escapa(c.nome)}</b><small>${escapa(c.email)}<br>Vale até ${quandoFoi(c.vence)}</small></span>` +
            `<span class="acoes"><button type="button" class="leve" data-reenviar="${escapa(c.email)}">Reenviar</button>` +
            `<button type="button" class="leve" data-desconvidar="${escapa(c.email)}">Desfazer</button></span></li>`,
        )
        .join('') +
      '</ul>'
    : '';
  /** O link antigo não fica guardado: reenviar é criar outro, e o anterior deixa de valer. */
  const novoLink = (botao: HTMLButtonElement, de: Pessoa, titulo: string) =>
    faz(
      botao,
      async () => {
        const { link } = await convida({ nome: de.nome, email: de.email, papel: de.papel });
        if (document.getElementById('convite-pronto')) mostraLink(titulo, link);
      },
      'Link novo pronto. O anterior não vale mais',
    );
  $('pessoas').onclick = async (e) => {
    const senha = tocado(e, '[data-senha]') as HTMLButtonElement | null;
    const pessoa = senha && equipe.pessoas.find((p) => p.email == senha.dataset.senha);
    if (senha && pessoa) return novoLink(senha, pessoa, `Link de senha nova de ${pessoa.nome} pronto.`);
    const botao = tocado(e, '[data-tirar]') as HTMLButtonElement | null;
    if (botao && confirmaNoBotao(botao))
      await faz(botao, () => tiraPessoa(botao.dataset.tirar!), 'Pronto, ela não entra mais');
  };
  $('convites').onclick = async (e) => {
    const reenvia = tocado(e, '[data-reenviar]') as HTMLButtonElement | null;
    const convite = reenvia && equipe.convites.find((c) => c.email == reenvia.dataset.reenviar);
    if (reenvia && convite) return novoLink(reenvia, convite, `Convite de ${convite.nome} pronto.`);
    const botao = tocado(e, '[data-desconvidar]') as HTMLButtonElement | null;
    if (botao) await faz(botao, () => desconvida(botao.dataset.desconvidar!), 'Convite desfeito');
  };
}

async function faz(botao: HTMLButtonElement, acao: () => Promise<unknown>, pronto: string) {
  botao.disabled = true;
  try {
    await acao();
    mostraAviso(pronto);
  } catch (erro) {
    mostraAviso(recadoDe(erro));
  }
  await atualiza();
}

/** O que não tem volta pede dois toques. O primeiro só pergunta. */
export function confirmaNoBotao(botao: HTMLButtonElement) {
  if (botao.dataset.certeza) return true;
  const antes = botao.textContent;
  botao.dataset.certeza = '1';
  botao.textContent = 'Toque de novo para confirmar';
  setTimeout(() => {
    delete botao.dataset.certeza;
    if (!botao.disabled) botao.textContent = antes;
  }, 5000);
  return false;
}
