// Desenho das skins no shader da pele. A textura original dá o relevo das escamas; aqui entram a cor e o padrão.
// tipos: 0 cor lisa · 1 malhas grandes · 2 listras de tigre · 5 rosetas de onça · 8 dorso mais escuro que os flancos
// especiais: 3 ossos · 4 Shadow · 6 Magma · 7 Fantasma (as três últimas têm brilho próprio)
export const GLSL_SKIN = /* glsl */`
uniform vec4 uCorpoA, uCorpoB; uniform vec3 uOlhoS; varying float vPt; varying vec3 vNob; vec3 gEm = vec3(0.0);
float ossosDe(vec3 q, out float cavo) { // q: posição de repouso; uCorpoA: z do quadril, peito, cabeça e focinho; uCorpoB: eixo, largura, dorso, z da ponta da cauda
  float y = q.y - uCorpoB.x, x = abs(q.x), D = uCorpoA.y - uCorpoA.x, H = uCorpoB.z, W = uCorpoB.y, b = 0.0; cavo = 0.0;
  if (vPt > 0.55) { float s = smoothstep(0.62, 0.90, abs(vNob.x)), n = texture2D(uRuido, q.zy * 0.9).r; return s * (0.82 + 0.4 * n) + smoothstep(0.80, 0.97, vNob.y) * 0.7; }
  float cab = smoothstep(uCorpoA.z - 0.02 * D, uCorpoA.z + 0.10 * D, q.z);
  if (cab > 0.02) { float L = uCorpoA.w - uCorpoA.z; vec3 o = uOlhoS; float r = 0.075 * L; cavo = max(smoothstep(r * 1.25, r * 0.65, distance(vec3(x, q.yz), o)), smoothstep(r * 1.5, r * 0.8, length((vec3(x, q.yz) - o + vec3(0.0, 0.0, 0.24 * L)) * vec3(1.0, 1.0, 0.62)))); cavo = max(cavo, smoothstep(r * 0.8, r * 0.4, length(vec3(x - 0.05 * L, 0.0, q.z - uCorpoA.w + 0.10 * L))) * step(0.6, vNob.y)); float n = texture2D(uRuido, q.zx * 0.8 + q.y).r; cavo = max(cavo, 0.75 * (1.0 - smoothstep(0.0, 0.03, abs(n - 0.52)))); b = 1.0; }
  float p = D / 10.0, u = fract(q.z / p), v = abs(u - 0.5) * 2.0, cauda = smoothstep(uCorpoA.x + 0.05 * D, uCorpoA.x - 0.12 * D, q.z), t = clamp((q.z - uCorpoB.w) / (uCorpoA.x - uCorpoB.w), 0.0, 1.0), fim = mix(0.35, 1.0, t);
  float esp = smoothstep(W * (0.26 - 0.13 * v) * fim, W * (0.17 - 0.09 * v) * fim, x) * smoothstep(0.35, 0.75, vNob.y) * smoothstep(1.0, 0.80, v); b = max(b, esp);
  float zz = q.z + 0.30 * y, pr = D / 7.0, r1 = abs(fract(zz / pr) - 0.5) * 2.0, faixa = smoothstep(uCorpoA.x + 0.10 * D, uCorpoA.x + 0.22 * D, q.z) * smoothstep(uCorpoA.y + 0.12 * D, uCorpoA.y - 0.02 * D, q.z), desce = smoothstep(-0.95 * H, -0.55 * H, y); b = max(b, smoothstep(0.46, 0.30, r1 + 0.10 * (1.0 - desce)) * faixa * desce * smoothstep(0.93, 0.70, vNob.y));
  float ho = H * mix(0.20, 0.72, t); b = max(b, cauda * smoothstep(0.40, 0.24, v) * smoothstep(ho, ho * 0.72, abs(y)) * smoothstep(0.2, 0.5, abs(vNob.x))); b = max(b, cauda * smoothstep(0.10 * H, 0.05 * H, abs(y)) * smoothstep(0.95, 0.75, v));
  float bacia = smoothstep(0.17 * D, 0.13 * D, abs(q.z - uCorpoA.x)) * smoothstep(0.55 * H, 0.42 * H, abs(y - 0.1 * H)); b = max(b, bacia * smoothstep(0.3, 0.6, abs(vNob.x)) * 0.95); return b * (1.0 - cavo);
}
float rosetas(vec2 p, out float centro) { vec2 i = floor(p), f = fract(p); float d1 = 9.0; vec2 c1 = vec2(0.0); for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { vec2 g = vec2(float(a), float(b)), h = fract(sin(vec2(dot(i + g, vec2(127.1, 311.7)), dot(i + g, vec2(269.5, 183.3)))) * 43758.5453), r = g + 0.18 + 0.64 * h - f; float d = length(r * vec2(0.92, 1.06)); if (d < d1) { d1 = d; c1 = r; } } float an = atan(c1.y, c1.x), q = 0.5 + 0.5 * sin(an * 3.0 + dot(i, vec2(2.1, 5.3))); centro = smoothstep(0.34, 0.22, d1); return smoothstep(0.135, 0.075, abs(d1 - 0.33)) * smoothstep(0.10, 0.34, q); }
vec3 pinta(vec3 cor, float mapaL) {
  float l = mapaL / uSkinP.y, k = uSkinP.z, e = 0.92; vec3 cs = uSkin;
  if (k > 7.5) { float y = (vLoc.y - uCorpoB.x) / uCorpoB.z; cs = mix(uSkin, uSkin2, smoothstep(0.05, 0.80, y * (1.0 - 0.6 * vPt) + 0.35 * vPt) * 0.92); }
  else if (k > 6.5) { float n = texture2D(uRuido, vLoc.zy * 0.30 + vec2(uTempo * 0.012, -uTempo * 0.05)).r, m = texture2D(uRuido, vLoc.xz * 0.45 - vec2(0.0, uTempo * 0.03)).g; cs = mix(uSkin, uSkin2, smoothstep(0.35, 0.65, m)); gEm = vec3(0.10, 0.62, 0.52) * smoothstep(0.55, 0.80, n) * 0.30 + vec3(0.02, 0.09, 0.08) * (0.6 + 0.4 * sin(uTempo * 0.9)); e = 0.75; }
  else if (k > 5.5) { float n = texture2D(uRuido, vLoc.zy * 0.42 + vLoc.x * 0.31).r, m = texture2D(uRuido, vLoc.zx * 0.75 + vLoc.y * 0.4).r, tr = 1.0 - smoothstep(0.0, 0.070, abs(n - 0.5)), fr = 1.0 - smoothstep(0.0, 0.035, abs(m - 0.5)), pu = 0.72 + 0.28 * sin(uTempo * 1.5 + vLoc.z * 1.7 + n * 9.0), c = max(tr, fr * 0.55) * (0.45 + 0.55 * smoothstep(0.9, 0.2, l)); gEm = (vec3(1.0, 0.22, 0.02) * c + vec3(1.0, 0.62, 0.16) * pow(c, 5.0)) * pu * 1.9; cs = mix(uSkin, uSkin2, c); }
  else if (k > 4.5) { float ce, r = rosetas(vec2(vLoc.z * 5.6, atan(abs(vLoc.x), vLoc.y - uCorpoB.x + 0.02) * 1.75 + vPt * vLoc.y * 5.0), ce); r *= 1.0 - smoothstep(0.35, 0.8, -vNob.y); cs = mix(mix(uSkin, uSkin * vec3(0.72, 0.60, 0.46), ce * 0.7), uSkin2, r); cs = mix(cs, uSkin * vec3(1.25, 1.4, 1.75), smoothstep(0.2, 0.8, -vNob.y) * 0.7); e = 0.80; }
  else if (k > 3.5) { float n = texture2D(uRuido, vLoc.zy * 0.24 + vec2(uTempo * 0.020, -uTempo * 0.035)).r, m = texture2D(uRuido, vLoc.zx * 0.38 + vec2(-uTempo * 0.028, uTempo * 0.012)).g, w = smoothstep(0.42, 0.88, 0.5 * n + 0.5 * m + 0.04); cs = mix(uSkin, uSkin * 0.30, w); gEm = vec3(0.16, 0.05, 0.38) * w * w * 0.20 + vec3(1.0, 0.10, 0.16) * smoothstep(0.062, 0.018, distance(vec3(abs(vLoc.x), vLoc.yz), uOlhoS) * 0.55) * (1.7 + 0.5 * sin(uTempo * 2.2)); }
  else if (k > 2.5) { float cv, b = ossosDe(vLoc, cv); cs = mix(uSkin2, uSkin, clamp(b, 0.0, 1.0)); e = mix(0.80, 0.42, clamp(b, 0.0, 1.0)); }
  else if (k > 1.5) { float q = texture2D(uRuido, vLoc.xz * 0.35 + vLoc.y * 0.21).r - 0.5, t = sin(vLoc.z * 3.5 / uCorpoB.y + q * 5.5 + abs(vLoc.x) * 2.4 + (vLoc.y - uCorpoB.x) * 1.6), ld = 1.0 - smoothstep(0.35, 0.85, -vNob.y); cs = mix(uSkin, uSkin2, smoothstep(0.10, 0.44, t + q * 0.5 - (1.0 - ld))); }
  else if (k > 0.5) { float q = texture2D(uRuido, vLoc.zx * 0.34 + vec2(vLoc.y * 0.4, 0.17)).r * 0.75 + texture2D(uRuido, vLoc.zy * 0.9 + vLoc.x).g * 0.25; cs = mix(uSkin, uSkin2, smoothstep(0.475, 0.535, q)); }
  return mix(cor, min(cs * pow(max(l, 0.001), e), vec3(0.92)), uSkinP.x);
}
/** contorno luminoso das skins Shadow e Fantasma */
vec3 aura(vec3 n, vec3 v) { float f = pow(1.0 - clamp(abs(dot(n, v)), 0.0, 1.0), 2.6); return uSkinP.z > 6.5 && uSkinP.z < 7.5 ? vec3(0.12, 0.80, 0.66) * f * 0.75 : uSkinP.z > 3.5 && uSkinP.z < 4.5 ? vec3(0.30, 0.11, 0.80) * f * 0.42 : vec3(0.0); }
`;
