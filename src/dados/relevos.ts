import catalogo from './catalogo.json';
import dados from './relevos.json';
import { mudaAcabamentos } from '../regras/catalogo';
import type { Catalogo, Relevo } from '../tipos';

// efeito 3D: um detalhe recortado flutua 6 mm à frente da base. Medidas em % da placa.
// a receita de cada material, os arquivos de cada peça e as peças modelo estão em docs/materiais.md
// f = fatias do recorte [x, topo, altura], para a lateral ficar maciça de perfil; c = calços [x, y, diâmetro]
export const RELEVOS = mudaAcabamentos(dados as unknown as Record<string, Relevo>, catalogo as Catalogo);
