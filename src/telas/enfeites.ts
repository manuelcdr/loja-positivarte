// ---------- enfeites da parede: objetos 3D nossos, com a sombra em transparência (servem em qualquer cor de parede).
// "alta" (92x155) vai ao lado das horizontais, "meia" (148x105) desencontra as colunas
const enfeite = (nome: string) =>
  `<img class="enf" src="cena/enf-${nome}.webp" alt="" loading="lazy" draggable="false">`;

export const ENFEITES = {
  alta: ['jiboia', 'avenca', 'filtro', 'macrame', 'sol'].map((n) => () => enfeite(n)),
};

// detalhes de meia altura: três têm função (verso, sentimento, caixa); o resto só decora
const detalheComBotao = (classe: string, destino: string, conteudo: string) => () =>
  `<button class="dt ${classe}" data-ir="${destino}">${classe == 'mdf' ? '' : enfeite(classe == 'cxa' ? 'caixa' : classe == 'bil' ? 'papel1' : 'papel' + classe.slice(-1))}<span>${conteudo}</span></button>`;

const detalheParado = (nome: string) => () => `<div class="dt">${enfeite(nome)}</div>`;

const ESTRELA = '<svg viewBox="0 0 130 131"><use href="#estrela"/></svg>';

export const DETALHES = [
  detalheParado('suculentas'),
  detalheComBotao('mdf', 'verso', ESTRELA + 'Cabe uma frase sua aqui atrás'),
  detalheComBotao('bil', 'calma', 'Semana puxada?<small>Ver placas</small>'),
  detalheParado('cestos'),
  detalheComBotao('cxa', 'caixa', ESTRELA + 'Já vai pronta para presente'),
  detalheParado('livros'),
  detalheComBotao('bil b2', 'amor', 'Quem merece um colo?<small>Ver placas</small>'),
  detalheParado('mudas'),
  detalheComBotao('mdf', 'mesa', ESTRELA + 'Fica na mesa ou na parede'),
  detalheComBotao('bil b3', 'coragem', 'Quem precisa de um empurrão?<small>Ver placas</small>'),
  detalheParado('suculentas'),
  detalheComBotao('bil b2', 'kits', 'Que tal um conjunto?<small>Ver kits</small>'),
  detalheParado('livros'),
  detalheParado('cestos'),
];
