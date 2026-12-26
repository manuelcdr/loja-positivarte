import type { Camada, Prancha } from './tracos';

/** Cores pelo número do AutoCAD: 7 é o preto (branco em fundo escuro), 1 vermelho e 3 verde. */
const CAMADAS: Record<Camada, { nome: string; cor: number }> = {
  corte: { nome: 'CORTE', cor: 7 },
  gravacao: { nome: 'GRAVACAO', cor: 1 },
  guia: { nome: 'GUIA', cor: 3 },
};

/**
 * DXF R12, o mais antigo e o que toda máquina abre, em milímetros.
 * Só linhas: curvas de verdade cada programa interpreta de um jeito.
 */
export function criaDxf({ largura, altura, tracos }: Prancha): string {
  const linhas: (string | number)[] = [];
  const poe = (...pares: (string | number)[]) => linhas.push(...pares);
  const mm = (n: number) => n.toFixed(4);
  poe(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009');
  poe(9, '$EXTMIN', 10, mm(0), 20, mm(0), 9, '$EXTMAX', 10, mm(largura), 20, mm(altura), 0, 'ENDSEC');
  poe(0, 'SECTION', 2, 'TABLES');
  poe(0, 'TABLE', 2, 'LTYPE', 70, 1);
  poe(0, 'LTYPE', 2, 'CONTINUOUS', 70, 0, 3, 'Solid line', 72, 65, 73, 0, 40, '0.0', 0, 'ENDTAB');
  poe(0, 'TABLE', 2, 'LAYER', 70, 3);
  for (const { nome, cor } of Object.values(CAMADAS))
    poe(0, 'LAYER', 2, nome, 70, 0, 62, cor, 6, 'CONTINUOUS');
  poe(0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
  for (const { camada, pontos, fechado } of tracos) {
    const { nome, cor } = CAMADAS[camada];
    poe(0, 'POLYLINE', 8, nome, 62, cor, 66, 1, 10, mm(0), 20, mm(0), 30, mm(0), 70, fechado ? 1 : 0);
    // no DXF a altura cresce para cima
    for (const [x, y] of pontos) poe(0, 'VERTEX', 8, nome, 10, mm(x), 20, mm(altura - y), 30, mm(0));
    poe(0, 'SEQEND', 8, nome);
  }
  poe(0, 'ENDSEC', 0, 'EOF');
  return linhas.join('\r\n') + '\r\n';
}
