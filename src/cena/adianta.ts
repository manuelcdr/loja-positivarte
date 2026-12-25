import { adiantaFotos, naFilaDeFotos, poupaInternet } from './fotos';
import { carregaImagem } from './tinta';

/** Com a galeria pronta, baixa em silêncio o cenário das placas e dos kits. */
export function adiantaCenarios() {
  const adianta = () =>
    setTimeout(() => {
      if (poupaInternet()) return;
      naFilaDeFotos(async () => {
        for (const nome of ['mesa', 'm-mesa', 'parede', 'm-parede', 'muro', 'parede-l-v', 'kit-v'])
          await carregaImagem(`cena/${nome}.webp`).chegada.catch(() => {});
      });
      adiantaFotos('p', true);
      adiantaFotos('k', true);
    }, 1500);
  document.readyState == 'complete' ? adianta() : addEventListener('load', adianta);
}
