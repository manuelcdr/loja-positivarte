import { $ } from '../apoio/dom';

let relogioDoAviso = 0;

export function mostraAviso(texto: string, botao: string, acao: () => void) {
  clearTimeout(relogioDoAviso);
  const aviso = $('aviso');
  aviso.hidden = true;
  void aviso.offsetWidth;
  aviso.hidden = false;
  $('aviso-texto').textContent = texto;
  $('aviso-botao').textContent = botao;
  $('aviso-botao').onclick = () => {
    aviso.hidden = true;
    acao();
  };
  relogioDoAviso = setTimeout(() => (aviso.hidden = true), 5000);
}
