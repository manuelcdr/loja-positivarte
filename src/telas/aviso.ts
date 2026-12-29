import { $ } from '../apoio/dom';

let relogioDoAviso = 0;

/** Uma frase no pé da tela. Com botão, dá para desfazer ou ir a algum lugar. */
export function mostraAviso(texto: string, botao = '', acao?: () => void) {
  clearTimeout(relogioDoAviso);
  const aviso = $('aviso');
  aviso.hidden = true;
  void aviso.offsetWidth;
  aviso.hidden = false;
  $('aviso-texto').textContent = texto;
  $('aviso-botao').textContent = botao;
  $('aviso-botao').hidden = !acao;
  $('aviso-botao').onclick = () => {
    aviso.hidden = true;
    acao?.();
  };
  relogioDoAviso = setTimeout(() => (aviso.hidden = true), 5000);
}
