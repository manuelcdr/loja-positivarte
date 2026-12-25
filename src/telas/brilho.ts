import { $, menosMovimento } from '../apoio/dom';

export function voaParaSacola(origem: DOMRect, imagem: string) {
  if (menosMovimento) return;
  const sacola = $('abrir-sacola').getBoundingClientRect();
  const img = new Image();
  img.src = imagem;
  img.className = 'voa';
  img.style.cssText = `left:${origem.left}px;top:${origem.top}px;width:${origem.width}px;border-radius:7%/5%`;
  document.body.append(img);
  const x = sacola.left + 22 - origem.left - origem.width / 2;
  const y = sacola.top + 22 - origem.top - origem.height / 2;
  img.animate(
    [
      {},
      { transform: `translate(${x * 0.35}px,${y * 0.35 + 50}px) scale(.55) rotate(-8deg)`, offset: 0.45 },
      { transform: `translate(${x}px,${y}px) scale(.05) rotate(12deg)`, opacity: 0.7 },
    ],
    { duration: 700, easing: 'cubic-bezier(.5,0,.6,1)' },
  ).onfinish = () => {
    img.remove();
    $('abrir-sacola').animate([{}, { transform: 'scale(1.35) rotate(-8deg)' }, {}], { duration: 320 });
    soltaEstrelas($('abrir-sacola'));
  };
}

export function soltaEstrelas(el: HTMLElement) {
  if (menosMovimento) return;
  const lugar = el.getBoundingClientRect();
  for (let i = 0; i < 8; i++) {
    const estrela = document.createElement('div');
    const tamanho = 10 + (i % 3) * 6;
    const angulo = (i / 8) * 6.283;
    estrela.className = 'voa';
    estrela.innerHTML = '<svg><use href="#estrela"/></svg>';
    estrela.style.cssText = `left:${lugar.left + lugar.width / 2 - tamanho / 2}px;top:${lugar.top + lugar.height / 2 - tamanho / 2}px;width:${tamanho}px;height:${tamanho}px`;
    document.body.append(estrela);
    estrela.animate(
      [
        { transform: 'scale(0)' },
        {
          transform: `translate(${Math.cos(angulo) * lugar.width * 0.45}px,${Math.sin(angulo) * 34}px) scale(1.2) rotate(60deg)`,
          offset: 0.5,
        },
        {
          transform: `translate(${Math.cos(angulo) * lugar.width * 0.7}px,${Math.sin(angulo) * 52}px) scale(0) rotate(140deg)`,
        },
      ],
      { duration: 750, easing: 'ease-out' },
    ).onfinish = () => estrela.remove();
  }
}
