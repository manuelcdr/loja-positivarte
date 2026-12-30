// O relevo impresso, em MDF, no acetato ou no acrílico adesivado, é cortado a partir do mesmo desenho: aqui se
// decide onde ele vai na folha.
import { A4, PLACA } from '../dados/moldes';
import { pontosDoCaminho } from './tracos';
import { LUGAR_NA_A4 } from './moldes';
import { feitoDe } from '../regras/relevo';
import type { Acabamento, Ponto, Relevo } from '../tipos';

/** Quanto a imagem do detalhe passa do corte. */
export const SOBRA_DO_RELEVO = 2;

/** Com o detalhe junto, a placa sobe na folha para abrir espaço embaixo. */
export const LUGAR_COM_RELEVO = { x: LUGAR_NA_A4.x, y: 19 };

const FAIXA = { topo: LUGAR_COM_RELEVO.y + PLACA.altura + 5, pe: A4.altura - 7 };

export interface LugarDoRelevo {
  /** tamanho do corte, em mm */
  largura: number;
  altura: number;
  /** canto de cima do detalhe na folha, já girado se for o caso */
  x: number;
  y: number;
  girado: boolean;
  /** false = não coube embaixo da placa ou é de outro material: vai numa folha só dele */
  junto: boolean;
}

export function lugarDoRelevo(relevo: Relevo, acabamento?: Acabamento): LugarDoRelevo {
  // a peça dobrada é impressa e cortada aberta, maior do que se vê na placa
  const largura = relevo.dobra?.largura ?? (relevo.lugar[2] / 100) * PLACA.largura;
  const altura = relevo.dobra?.altura ?? (relevo.lugar[3] / 100) * PLACA.altura;
  const s = 2 * SOBRA_DO_RELEVO;
  const cabe = (l: number, a: number) => l + s <= PLACA.largura && a + s <= FAIXA.pe - FAIXA.topo;
  const mesmaChapa = feitoDe(relevo, acabamento) == 'mdf';
  const girado = mesmaChapa && !cabe(largura, altura) && cabe(altura, largura);
  const junto = girado || (mesmaChapa && cabe(largura, altura));
  const [l, a] = girado ? [altura, largura] : [largura, altura];
  return {
    largura,
    altura,
    girado,
    junto,
    x: (A4.largura - l) / 2,
    y: junto ? (FAIXA.topo + FAIXA.pe - a) / 2 : (A4.altura - a) / 2,
  };
}

/** O contorno do corte já nas medidas e no lugar da folha. */
export function corteDoRelevo(relevo: Relevo, lugar: LugarDoRelevo): Ponto[][] {
  const [qx, qy, unidades] = relevo.contorno!.quadro.split(' ').map(Number);
  const escala = lugar.largura / unidades;
  return pontosDoCaminho(relevo.contorno!.pecas.join(''), escala).map((volta) =>
    volta.map(([px, py]): Ponto => {
      const u = px - qx * escala;
      const v = py - qy * escala;
      // girado = um quarto de volta, sem espelhar
      return lugar.girado ? [lugar.x + v, lugar.y + lugar.largura - u] : [lugar.x + u, lugar.y + v];
    }),
  );
}
