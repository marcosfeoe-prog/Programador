// Funções matemáticas e ruído determinístico
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** aproximação exponencial independente do FPS */
export const amortece = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const PI2 = Math.PI * 2;
export const anguloCurto = (a) => { a = (a + Math.PI) % PI2; if (a < 0) a += PI2; return a - Math.PI; };
export const fract = (x) => x - Math.floor(x);

export function sorteador(semente) { // mulberry32
  let s = semente >>> 0;
  const f = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.entre = (a, b) => a + (b - a) * f();
  f.escolhe = (v) => v[Math.floor(f() * v.length)];
  return f;
}

const P = new Uint8Array(512), GX = new Float32Array(256), GY = new Float32Array(256);
{
  const r = sorteador(20261228), p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  for (let i = 0; i < 256; i++) { const a = r() * PI2; GX[i] = Math.cos(a); GY[i] = Math.sin(a); }
}
/** ruído de gradiente 2D em ~[-1,1] */
export function ruido(x, y) {
  const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, i = X & 255, j = Y & 255;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = P[P[i] + j], b = P[P[i + 1] + j], c = P[P[i] + j + 1], d = P[P[i + 1] + j + 1];
  const n0 = GX[a] * fx + GY[a] * fy, n1 = GX[b] * (fx - 1) + GY[b] * fy;
  const n2 = GX[c] * fx + GY[c] * (fy - 1), n3 = GX[d] * (fx - 1) + GY[d] * (fy - 1);
  return 1.5 * ((n0 + (n1 - n0) * u) * (1 - v) + (n2 + (n3 - n2) * u) * v);
}
export function fbm(x, y, o = 4) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * ruido(x * f + i * 17.3, y * f - i * 9.1); a *= 0.5; f *= 2.03; } return s; }

/** mola criticamente amortecida: retorna [valor, velocidade] em um objeto reutilizável */
export class Mola {
  constructor(v = 0, w = 8) { this.v = v; this.d = 0; this.w = w; }
  passo(alvo, dt, w = this.w) { const e = Math.exp(-w * dt), x = this.v - alvo, t = (this.d + w * x) * dt; this.v = alvo + (x + t) * e; this.d = (this.d - w * t) * e; return this.v; }
  fixa(v) { this.v = v; this.d = 0; }
}
export const pausa = () => new Promise((r) => { let ok = false; const f = () => { if (!ok) { ok = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 60); });
