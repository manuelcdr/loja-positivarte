// Mostra livros, vaso e planta no ângulo exato, a partir das duas fotos vizinhas.
// Cada foto tem um mapa de fundo (a distância até a parede). Para cada ponto da tela, a conta procura
// onde ele está em cada foto e mistura as duas. Assim não existe troca de foto: o giro é contínuo.
precision highp float;
varying vec2 ponto;
uniform sampler2D foto0, foto1, fundo0, fundo1;
// mistura = 0 na primeira foto, 1 na segunda. As outras medidas são as de Giro, em fotos.ts
uniform float mistura, distancia, enquadramento, centro, planoDaPlaca;
uniform vec4 area;
uniform vec2 pixel;
// câmeras: posição, frente, direita e cima
uniform vec3 camNova[4], cam0[4], cam1[4];
vec2 vai(vec3 q, vec3 P, vec3 F, vec3 X, vec3 U) {
  vec3 d = q - P;
  float z = max(dot(d, F), 0.05);
  vec2 s = vec2(dot(d, X), -dot(d, U)) / z * distancia / enquadramento + vec2(0.5, centro);
  return (s - area.xy) / area.zw;
}
// procura a superfície pela distância até a câmera (firme mesmo rente à parede). Devolve cor, distância e o erro:
// erro grande = essa foto não enxerga aquele ponto, então quem vale é a outra
struct Achado {
  vec2 t;
  float z, e;
};
float dist(sampler2D m, vec3 A, vec3 B, vec3 C, vec3 D, vec2 t, vec3 P, vec3 F, out vec3 Q) {
  float h = texture2D(m, clamp(t, 0.001, 0.999)).r * 2.4;
  vec2 s = (area.xy + t * area.zw - vec2(0.5, centro)) * enquadramento / distancia;
  vec3 q = B + C * s.x - D * s.y;
  float l = q.y < -0.01 ? (h - planoDaPlaca - A.y) / q.y : 60.0;
  Q = A + q * min(l, 60.0);
  return clamp(dot(Q - P, F), 1.0, 60.0);
}
Achado acha(
  sampler2D m,
  vec3 A,
  vec3 B,
  vec3 C,
  vec3 D,
  vec3 P,
  vec3 F,
  vec3 X,
  vec3 U,
  vec3 r,
  vec2 o,
  float z
) {
  vec3 Q;
  float k = dot(r, F);
  Achado a;
  for (int i = 0; i < 4; i++) {
    a.t = vai(P + r * (z / k), A, B, C, D);
    z = dist(m, A, B, C, D, a.t, P, F, Q);
  }
  vec3 d = Q - P;
  float y = max(dot(d, F), 0.05);
  a.z = y;
  a.e = length(
    (vec2(dot(d, X), -dot(d, U)) / y * distancia / enquadramento + vec2(0.5, centro) - o) * 1000.0
  );
  vec2 f = step(vec2(-0.004), a.t) * step(a.t, vec2(1.004));
  a.e += (1.0 - f.x * f.y) * 50.0;
  return a;
}

// das duas tentativas, a que enxerga o ponto; se as duas enxergam, a que está na frente
Achado melhor(Achado a, Achado b) {
  bool va = a.e < 1.2,
    vb = b.e < 1.2;
  if (va && vb ? a.z < b.z : a.e < b.e) return a;
  return b;
}
vec4 cor(vec2 ponto, out float br) {
  vec3 P = camNova[0],
    F = camNova[1],
    X = camNova[2],
    U = camNova[3],
    Q;
  vec2 o = area.xy + ponto * area.zw,
    s = (o - vec2(0.5, centro)) * enquadramento / distancia;
  vec3 r = normalize(F + X * s.x - U * s.y);
  float z0 = dist(fundo0, cam0[0], cam0[1], cam0[2], cam0[3], ponto, P, F, Q),
    z1 = dist(fundo1, cam1[0], cam1[1], cam1[2], cam1[3], ponto, P, F, Q);
  Achado a = melhor(
      acha(fundo0, cam0[0], cam0[1], cam0[2], cam0[3], P, F, X, U, r, o, z0),
      acha(fundo0, cam0[0], cam0[1], cam0[2], cam0[3], P, F, X, U, r, o, z1)
    ),
    b = melhor(
      acha(fundo1, cam1[0], cam1[1], cam1[2], cam1[3], P, F, X, U, r, o, z0),
      acha(fundo1, cam1[0], cam1[1], cam1[2], cam1[3], P, F, X, U, r, o, z1)
    );
  float n = (1.0 - mistura) * (1.0 - smoothstep(0.7, 2.0, a.e)) + 1e-4 / (1.0 + a.e * a.e),
    q = mistura * (1.0 - smoothstep(0.7, 2.0, b.e)) + 1e-4 / (1.0 + b.e * b.e);
  float dz = (a.z - b.z) / min(a.z, b.z);
  if (a.e < 2.0 && b.e < 2.0) {
    float k = smoothstep(0.03, 0.06, abs(dz));
    if (dz > 0.0) n *= 1.0 - k;
    else q *= 1.0 - k;
  }
  n *= step(a.e, 40.0) + 1e-6;
  q *= step(b.e, 40.0) + 1e-6;
  br = max(max(step(0.6, a.e), step(0.6, b.e)), step(0.03, abs(dz)));
  return (texture2D(foto0, clamp(a.t, 0.0005, 0.9995)) * n +
    texture2D(foto1, clamp(b.t, 0.0005, 0.9995)) * q) /
  max(n + q, 1e-9);
}
void main() {
  float b, x;
  vec4 c = cor(ponto, b);
  if (b > 0.0) {
    vec2 d = pixel * 0.5;
    c =
      (cor(ponto + vec2(-0.75, -0.25) * d * 2.0, x) +
        cor(ponto + vec2(0.25, -0.75) * d * 2.0, x) +
        cor(ponto + vec2(0.75, 0.25) * d * 2.0, x) +
        cor(ponto + vec2(-0.25, 0.75) * d * 2.0, x)) *
      0.25;
  }
  gl_FragColor = c;
}
