import { palco, tocado, vibra } from '../apoio/dom';
import { montaKit3D } from './kit';
import { alvo, pose, vaiParaPose } from './movimento';
import { pintaParedeLisa } from './parede-lisa';
import { giroMaximoDoKit } from './visao';
import { anguloDaVista, mostraVista, vistaDeFrente } from './vistas';
import { cena } from '../estado/cena';
import { atual, loja } from '../estado/loja';

/** Graus que a placa gira por pixel arrastado. */
const GRAUS_POR_PIXEL = 0.75;
/** A partir daqui, em px, o toque vira arrasto. */
const FOLGA_DO_TOQUE = 6;
/** Quanto a pessoa precisa passar do limite, em graus, e por quanto tempo, em ms, para a peça sair da parede. */
const FORCA_PARA_SOLTAR = 22;
const TEMPO_PARA_SOLTAR = 150;

/** Girar com o dedo. Um toque simples vira a placa. */
export function ligaDedo() {
  let inicio: number | null = null;
  let anguloInicial = 0;
  let andou = 0;
  let fimGiro = 0;
  /** a peça saiu da parede */
  let solto = false;
  palco.addEventListener('pointerdown', (e) => {
    const botao = tocado(e, atual().vista == 'kit' ? 'button:not(.placa)' : 'button');
    if (cena.pinca || botao) return;
    inicio = e.clientX;
    anguloInicial = cena.angulo;
    andou = 0;
    solto = false;
    chegouNoFim = 0;
    if (atual().vista == 'parede') pintaParedeLisa();
  });
  // presa na parede: o ângulo vai até o fim e endurece. Só solta depois que a cena chegou lá na tela,
  // segurou um instante e a pessoa continua puxando
  let chegouNoFim = 0;
  const anguloMaximo = () => (andou > 0 ? 60 : 66);
  const puxa = () => {
    const lado = Math.sign(andou);
    const puxado = Math.abs(andou * GRAUS_POR_PIXEL);
    const limite = anguloMaximo();
    const endurecido = limite + 4 * Math.tanh((puxado - limite) / FORCA_PARA_SOLTAR);
    const girado = solto || puxado <= limite ? puxado : endurecido;
    cena.angulo = anguloInicial + lado * girado;
    vaiParaPose(
      cena.angulo + anguloDaVista()[0],
      alvo.inclinacao,
      alvo.camera,
      false,
      solto ? 0 : lado * girado,
    );
  };
  const confere = () => {
    if (inicio === null || solto || loja.peca?.vista != 'parede' || !palco.classList.contains('arrasta'))
      return;
    const limite = anguloMaximo();
    if (pose.visao * Math.sign(andou) < limite - 2) {
      chegouNoFim = 0;
      return;
    }
    const agora = performance.now();
    if (!chegouNoFim) {
      chegouNoFim = agora;
      setTimeout(confere, 170);
    }
    if (
      Math.abs(andou * GRAUS_POR_PIXEL) > limite + FORCA_PARA_SOLTAR &&
      agora - chegouNoFim > TEMPO_PARA_SOLTAR
    ) {
      solto = true;
      chegouNoFim = 0;
      vibra();
      puxa();
    }
  };
  cena.aoAndar = confere;
  cena.soltaGiro = () => {
    if (inicio === null) return;
    if (atual().vista == 'kit') {
      inicio = null;
      palco.classList.remove('arrasta');
      return vaiParaPose(cena.angulo, 0, 0);
    }
    inicio = null;
    cena.angulo = anguloInicial;
    palco.classList.remove('arrasta');
    mostraVista(atual().vista, true);
  };
  /** Continua recebendo o dedo mesmo que ele saia da cena. */
  const segue = (e: PointerEvent) => {
    try {
      palco.setPointerCapture(e.pointerId);
    } catch {}
  };
  palco.addEventListener('pointermove', (e) => {
    if (inicio === null || cena.pinca) return;
    andou = e.clientX - inicio;
    if (atual().vista == 'kit') {
      if (Math.abs(andou) > FOLGA_DO_TOQUE || palco.classList.contains('arrasta')) {
        if (!palco.classList.contains('arrasta')) {
          palco.classList.add('arrasta');
          montaKit3D();
          segue(e);
        }
        vaiParaPose(
          cena.angulo,
          0,
          0,
          false,
          giroMaximoDoKit() * Math.tanh((andou * GRAUS_POR_PIXEL) / giroMaximoDoKit()),
        );
      }
      return;
    }
    if (Math.abs(andou) > FOLGA_DO_TOQUE && atual().vista != 'caixa') {
      if (!palco.classList.contains('arrasta')) {
        palco.classList.add('arrasta');
        segue(e);
      }
      if (atual().vista == 'parede') {
        if (solto && Math.abs(andou * GRAUS_POR_PIXEL) < anguloMaximo() - 10) {
          solto = false;
          chegouNoFim = 0;
          vibra();
        }
        puxa();
        confere();
      } else {
        cena.angulo = anguloInicial + andou * GRAUS_POR_PIXEL;
        vaiParaPose(cena.angulo + anguloDaVista()[0], alvo.inclinacao, alvo.camera);
      }
    }
  });
  const larga = (e: PointerEvent) => {
    if (inicio === null) return;
    inicio = null;
    const arrastou = palco.classList.contains('arrasta');
    palco.classList.remove('arrasta');
    if (atual().vista == 'kit') {
      if (arrastou) {
        fimGiro = Date.now();
        vaiParaPose(cena.angulo, 0, 0);
      }
      return;
    }
    if (arrastou && atual().vista == 'parede' && !solto) {
      cena.angulo = anguloInicial;
      mostraVista('parede', true);
    } else if (arrastou && atual().vista == 'parede') {
      cena.angulo =
        anguloInicial +
        Math.sign(andou) * 180 * Math.max(1, Math.round((Math.abs(andou) * GRAUS_POR_PIXEL + 35) / 180));
      mostraVista(Math.abs((cena.angulo / 180) % 2) == 1 ? 'verso' : 'parede', true);
    } else if (arrastou) {
      cena.angulo = Math.round((cena.angulo + Math.sign(andou) * 35) / 180) * 180;
      const tras = Math.abs((cena.angulo / 180) % 2) == 1;
      mostraVista(tras ? 'verso' : atual().vista == 'verso' ? vistaDeFrente() : atual().vista, true);
    } else if (e.type == 'pointerup' && Math.abs(andou) <= FOLGA_DO_TOQUE) {
      if (atual().vista == 'caixa') palco.classList.toggle('fechada');
      else mostraVista(atual().vista == 'verso' ? vistaDeFrente() : 'verso');
    }
  };
  palco.addEventListener(
    'click',
    (e) => {
      if (Date.now() - fimGiro < 250) {
        e.stopPropagation();
        e.preventDefault();
      }
    },
    true,
  );
  palco.addEventListener('pointerup', larga);
  palco.addEventListener('pointercancel', larga);
}
