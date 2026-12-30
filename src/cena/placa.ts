import { relevoNaCena } from '../estado/ajustes';
import { jeitosDe } from '../regras/relevo';
import { $, escapa } from '../apoio/dom';
import { montaCenario } from './cenario';
import { alvo, pose, velocidade } from './movimento';
import { adiantaArteGrande } from './nitidez';
import { carregaRelevo, htmlDoRelevo, levantaRelevo } from './relevo';
import { desenhaVerso } from './verso';
import { arteDe, imagemDa } from '../dados/artes';
import { atual, loja } from '../estado/loja';

/** sombra, lados, topo, rampa e ponta */
const FACES_DO_SUPORTE = ['sm', 'fa', 'fb', 'tp', 'rp', 'pt'];

/** [distância do centro, quanto encurta para seguir o canto arredondado] */
const PLANOS_DO_MIOLO = [
  [0, 0],
  [0.42, 0],
  [0.47, 0.12],
  [0.486, 0.4],
  [0.497, 0.8],
];

/** Monta o corpo 3D da placa: camadas empilhadas dão a espessura (9 mm com os suportes ou 3 mm só colar). */
export function montaPlaca() {
  const arte = arteDe(atual().id);
  const milimetro = 1 / (arte.deitada ? 210 : 148);
  const relevo = relevoNaCena(arte.id, !!atual().kit);
  const meiaEspessura = ((atual().versao == 'par' ? 9 : 3) * milimetro) / 2;
  const camadas = atual().versao == 'par' ? 8 : 3;
  let html = '';
  for (let i = 0; i <= camadas; i++)
    html += `<div class="cam" style="--z:${(-meiaEspessura + (2 * meiaEspessura * i) / camadas) * 0.97}${camadas > 3 && i % 3 == 0 ? ';background:#2c180d' : ''}"></div>`;
  const proporcao = arte.deitada ? 148 / 210 : 210 / 148;
  const curva = (0.07 * (arte.deitada ? 148 / 210 : 1)) / proporcao;
  // miolo: planos que atravessam a espessura, para a placa não parecer oca de perfil
  for (const [x, corte] of PLANOS_DO_MIOLO)
    for (const lado of x ? [-x, x] : [0])
      html +=
        `<i class="mi${camadas > 3 ? '' : ' fino'}" style="--g:${2 * meiaEspessura * 0.985};left:${50 + lado * 100}%;` +
        `top:${corte * curva * 100}%;height:${100 - corte * curva * 200}%"></i>`;
  $('placa').style.setProperty('--e', String(meiaEspessura));
  const suporte = $('suporte');
  suporte.style.setProperty('--e', String(meiaEspessura));
  suporte.style.setProperty('--mm', String(milimetro));
  suporte.innerHTML =
    atual().versao == 'par' ? FACES_DO_SUPORTE.map((face) => `<i class="sp ${face}"></i>`).join('') : '';
  const folhaDeLuz = (cenario: string) => {
    const sufixo = cenario == 'caixa' ? '' : arte.deitada ? '-h' : '-p';
    return `<i class="pl luz ${cenario}" style="background-image:url(cena/lz-${cenario}${sufixo}.webp)"></i>`;
  };
  $('placa').innerHTML =
    html +
    `<div class="frente"><img src="${imagemDa(arte)}" alt="${escapa(arte.frase)}" draggable="false"><i class="perola"></i></div>` +
    '<canvas class="nitida" width="1" height="1"></canvas>' +
    ['mesa', 'parede', 'caixa'].map(folhaDeLuz).join('') +
    '<i class="pl esc-f"></i><div class="tras" id="tras"></div><i class="pl esc-t"></i>' +
    (relevo ? htmlDoRelevo(arte, relevo, milimetro) : '');
  pose.relevo = alvo.relevo = 0;
  velocidade.relevo = 0;
  if (relevo)
    carregaRelevo(arte.id, ...jeitosDe(relevo)).then(() => {
      if (loja.peca?.id == arte.id && atual().efeito3d) levantaRelevo(true);
    });
  adiantaArteGrande();
  montaCenario(arte.deitada);
  desenhaVerso();
}
