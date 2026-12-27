import { alternaDetalhes } from '../regras/mural';

// ---------- enfeites da parede: objetos 3D nossos, com a sombra em transparência (servem em qualquer cor de parede).
// "alta" (92x155) vai ao lado das horizontais, "meia" (148x105) desencontra as colunas
const enfeite = (nome: string) =>
  `<img class="enf" src="cena/enf-${nome}.webp" alt="" loading="lazy" draggable="false">`;

export const ENFEITES = {
  alta: ['jiboia', 'avenca', 'filtro', 'macrame', 'sol'].map((n) => () => enfeite(n)),
};

// detalhes de meia altura: os diferenciais e os convites levam a algum lugar; os enfeites só decoram.
// Cada classe de botão tem o objeto dela; "mdf" é desenhado no CSS, sem foto
const OBJETO: Record<string, string> = {
  cxa: 'caixa',
  bil: 'papel1',
  'bil b2': 'papel2',
  'bil b3': 'papel3',
};

const detalheComBotao =
  (classe: string, destino: string, conteudo: string, objeto = OBJETO[classe]) =>
  () =>
    `<button class="dt ${classe}" data-ir="${destino}">${objeto ? enfeite(objeto) : ''}<span>${conteudo}</span></button>`;

const diferencial = (nome: string, conteudo: string) =>
  detalheComBotao(`dif d-${nome}`, nome, conteudo, nome);

const detalheParado = (nome: string) => () => `<div class="dt">${enfeite(nome)}</div>`;

const ESTRELA = '<svg viewBox="0 0 130 131"><use href="#estrela"/></svg>';

/** Sorteados uma vez por visita, como as placas: filtrar e voltar não troca nada de lugar. */
export const DETALHES = alternaDetalhes(
  [
    detalheComBotao('mdf', 'verso', ESTRELA + 'Cabe uma frase sua aqui atrás'),
    detalheComBotao('mdf', 'mesa', ESTRELA + 'Fica na mesa ou na parede'),
    detalheComBotao('cxa', 'caixa', ESTRELA + 'Já vai pronta para presente'),
    diferencial('vinil', 'A arte vai protegida'),
    diferencial('resina', 'Resinada contra a umidade'),
    diferencial('camadas', 'Três camadas e muita presença'),
    diferencial('relevo', 'Tem arte que salta da placa'),
  ],
  [
    detalheComBotao('bil', 'calma', 'Semana puxada?<small>Ver placas</small>'),
    detalheComBotao('bil b2', 'amor', 'Quem merece um colo?<small>Ver placas</small>'),
    detalheComBotao('bil b3', 'coragem', 'Quem precisa de um empurrão?<small>Ver placas</small>'),
    detalheComBotao('bil b2', 'kits', 'Que tal um conjunto?<small>Ver kits</small>'),
  ],
  ['suculentas', 'cestos', 'livros', 'mudas'].map(detalheParado),
);
