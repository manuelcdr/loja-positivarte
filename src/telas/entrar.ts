import { $, escapa, escreveEm } from '../apoio/dom';
import { vaiPara } from '../apoio/endereco';
import { pede, recadoDe } from '../apoio/servidor';
import { entraNoPainel, pedeSenhaNova, trocaEntrada } from '../estado/equipe';
import type { Pessoa } from '../tipos';

const MENOR_SENHA = 10;

/** Trava o botão enquanto o servidor responde e mostra o erro embaixo dos campos. */
export async function enquantoManda(form: HTMLFormElement, idDoErro: string, acao: () => Promise<unknown>) {
  const botao = form.querySelector<HTMLButtonElement>('.cta')!;
  if (botao.disabled) return;
  botao.disabled = true;
  escreveEm(idDoErro, '');
  try {
    await acao();
  } catch (erro) {
    if (form.isConnected) escreveEm(idDoErro, recadoDe(erro));
  }
  botao.disabled = false;
}

const VER_SENHA = '<label class="guardar"><input type="checkbox" id="ver-senha">Mostrar a senha</label>';
const ligaVerSenha = () =>
  ($('ver-senha').onchange = (e) =>
    ($<HTMLInputElement>('senha').type = (e.target as HTMLInputElement).checked ? 'text' : 'password'));

export function mostraEntrar(corpo: HTMLElement) {
  corpo.innerHTML =
    '<form class="edicao" id="form-entrar" novalidate><h2>Entre com a sua senha</h2>' +
    '<label class="campo"><span>E-mail</span><input id="email" type="email" inputmode="email" autocomplete="username"></label>' +
    '<label class="campo"><span>Senha</span><input id="senha" type="password" autocomplete="current-password"></label>' +
    VER_SENHA +
    '<p class="erro" id="erro-de-entrar" role="alert"></p><button class="cta">Entrar</button>' +
    '<button type="button" class="leve" id="esqueci">Esqueci minha senha</button>' +
    '<p class="nota" id="recado-da-senha" role="status"></p></form>';
  ligaVerSenha();
  const form = $<HTMLFormElement>('form-entrar');
  form.onsubmit = (e) => {
    e.preventDefault();
    const [email, senha] = [$<HTMLInputElement>('email').value.trim(), $<HTMLInputElement>('senha').value];
    if (!email || !senha) return escreveEm('erro-de-entrar', 'Escreva o e-mail e a senha');
    void enquantoManda(form, 'erro-de-entrar', () => entraNoPainel(email, senha));
  };
  $('esqueci').onclick = async () => {
    const botao = $<HTMLButtonElement>('esqueci');
    const email = $<HTMLInputElement>('email').value.trim();
    escreveEm('erro-de-entrar', '');
    escreveEm('recado-da-senha', '');
    if (!email) {
      $('email').focus();
      return escreveEm('erro-de-entrar', 'Escreva o seu e-mail e toque de novo em Esqueci minha senha');
    }
    botao.disabled = true;
    try {
      const { recado } = await pedeSenhaNova(email);
      if (form.isConnected) escreveEm('recado-da-senha', recado);
    } catch (erro) {
      if (form.isConnected) escreveEm('erro-de-entrar', recadoDe(erro));
    }
    botao.disabled = false;
  };
}

/** Quem foi convidado cria a própria senha: ninguém mais fica sabendo qual é. */
export async function mostraConvite(corpo: HTMLElement, codigo: string) {
  corpo.innerHTML = '<div class="fvazia"><p>Abrindo o convite...</p></div>';
  let convite: Pessoa;
  try {
    convite = await pede<Pessoa>('convite', { codigo });
  } catch (erro) {
    if (location.hash != '#convite-' + codigo) return;
    corpo.innerHTML =
      `<div class="fvazia"><h2>Não deu para abrir o convite</h2><p>${escapa(recadoDe(erro))}</p>` +
      '<button class="cta" id="ir-ao-painel">Já tenho senha</button></div>';
    $('ir-ao-painel').onclick = () => vaiPara('painel', true);
    return;
  }
  if (location.hash != '#convite-' + codigo) return;
  corpo.innerHTML =
    `<form class="edicao" id="form-convite" novalidate><h2>Oi, ${escapa(convite.nome)}! Crie a sua senha</h2>` +
    '<p>É com ela que você entra no painel da loja. Só você fica sabendo qual é.</p>' +
    `<label class="campo"><span>E-mail</span><input id="email" type="email" value="${escapa(convite.email)}" autocomplete="username" readonly></label>` +
    `<label class="campo"><span>Senha nova</span><input id="senha" type="password" autocomplete="new-password" aria-describedby="erro-do-convite">` +
    `<small class="nota">${MENOR_SENHA} letras ou mais. Três palavras juntas funcionam bem.</small></label>` +
    VER_SENHA +
    '<p class="erro" id="erro-do-convite" role="alert"></p><button class="cta">Criar a senha e entrar</button></form>';
  ligaVerSenha();
  const form = $<HTMLFormElement>('form-convite');
  form.onsubmit = (e) => {
    e.preventDefault();
    const senha = $<HTMLInputElement>('senha').value;
    if (senha.length < MENOR_SENHA)
      return escreveEm(
        'erro-do-convite',
        `Faltam ${MENOR_SENHA - senha.length} letras para a senha ficar segura`,
      );
    void enquantoManda(form, 'erro-do-convite', async () => {
      trocaEntrada(await pede<Pessoa>('convite/aceitar', { codigo, senha }));
      vaiPara('painel', true);
    });
  };
}
