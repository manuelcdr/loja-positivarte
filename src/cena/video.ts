import PONTOS from './giro.frag.glsl?raw';
import VERTICES from './giro.vert.glsl?raw';
import { $, palco } from '../apoio/dom';
import { GIROS } from './fotos';
import { cena } from '../estado/cena';
import type { TelaPintada } from './tinta';

let ouvindo = false;

/** Liga a placa de vídeo. Devolve null se o aparelho não tiver: aí a cena segue só com as fotos paradas. */
export function montaVideo() {
  const tela3d = $<TelaPintada>('giro');
  const gl = tela3d.getContext('webgl', {
    alpha: true,
    preserveDrawingBuffer: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
  });
  if (!gl) return null;
  const programa = gl.createProgram();
  for (const [tipo, codigo] of [
    [gl.VERTEX_SHADER, VERTICES],
    [gl.FRAGMENT_SHADER, PONTOS],
  ] as const) {
    const sombreador = gl.createShader(tipo)!;
    gl.shaderSource(sombreador, codigo);
    gl.compileShader(sombreador);
    if (!gl.getShaderParameter(sombreador, gl.COMPILE_STATUS)) return null;
    gl.attachShader(programa, sombreador);
  }
  gl.linkProgram(programa);
  if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) return null;
  gl.useProgram(programa);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const canto = gl.getAttribLocation(programa, 'canto');
  gl.enableVertexAttribArray(canto);
  gl.vertexAttribPointer(canto, 2, gl.FLOAT, false, 0, 0);
  const uniformes: Record<string, WebGLUniformLocation | null> = {};
  for (const n of [
    'foto0',
    'foto1',
    'fundo0',
    'fundo1',
    'camNova',
    'cam0',
    'cam1',
    'mistura',
    'distancia',
    'enquadramento',
    'centro',
    'planoDaPlaca',
    'area',
    'pixel',
  ])
    uniformes[n] = gl.getUniformLocation(programa, n);
  ['foto0', 'foto1', 'fundo0', 'fundo1'].forEach((n, k) => gl.uniform1i(uniformes[n], k));
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  if (!ouvindo) {
    ouvindo = true;
    tela3d.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      palco.classList.remove('temgiro', 'temgirok');
      cena.video = null;
      for (const giro of Object.values(GIROS)) {
        giro.fotos = {};
        giro.carregando = false;
      }
    });
  }
  return { gl, uniformes };
}

export function criaTextura(img: HTMLImageElement, formato: number) {
  const { gl } = cena.video!;
  const textura = gl.createTexture();
  gl.activeTexture(gl.TEXTURE7);
  gl.bindTexture(gl.TEXTURE_2D, textura);
  gl.texImage2D(gl.TEXTURE_2D, 0, formato, formato, gl.UNSIGNED_BYTE, img);
  for (const [opcao, valor] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, opcao, valor);
  return textura;
}
