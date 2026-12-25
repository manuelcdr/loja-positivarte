attribute vec2 canto;
varying vec2 ponto;
void main() {
  ponto = vec2(canto.x * 0.5 + 0.5, 0.5 - canto.y * 0.5);
  gl_Position = vec4(canto, 0.0, 1.0);
}
