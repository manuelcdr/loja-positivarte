import dados from './relevos.json';
import type { Relevo } from '../tipos';

// efeito 3D: um detalhe recortado em MDF de 3 mm flutua 6 mm à frente da base. Medidas em % da placa.
// arquivos em artes/: -b (base sem o detalhe), -m (recorte), -s e -a (sombra do sol e contorno)
// f = fatias do recorte [x, topo, altura], para a lateral ficar maciça de perfil; c = calços [x, y, diâmetro]
export const RELEVOS = dados as unknown as Record<string, Relevo>;
