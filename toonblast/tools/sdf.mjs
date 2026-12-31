// Modelagem por campos de distância: cada peça é uma união suave de primitivas,
// poligonizada por "surface nets" com normais, oclusão e pesos de esqueleto.
const L = Math.hypot, mx = Math.max, mn = Math.min, ab = Math.abs;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function rotInv(r) { // matriz inversa de Euler XYZ
  const [x, y, z] = r, a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z);
  const m = [c * e, -c * f, d, a * f + b * e * d, a * e - b * f * d, -b * c, b * f - a * e * d, b * e + a * f * d, a * c];
  return (p) => [m[0] * p[0] + m[3] * p[1] + m[6] * p[2], m[1] * p[0] + m[4] * p[1] + m[7] * p[2], m[2] * p[0] + m[5] * p[1] + m[8] * p[2]];
}
const loc = (c, r) => { if (!r) return (p) => [p[0] - c[0], p[1] - c[1], p[2] - c[2]]; const R = rotInv(r); return (p) => R([p[0] - c[0], p[1] - c[1], p[2] - c[2]]); };
export const E = (c, r, o = {}) => { const T = loc(c, o.rot); const R = mx(...r); return { ...o, c, R, t: (q) => mx(0, mn(1, (q[2] - c[2]) / r[2] + 0.35)), d: (p0) => { const p = T(p0), a = L(p[0] / r[0], p[1] / r[1], p[2] / r[2]), b = L(p[0] / (r[0] * r[0]), p[1] / (r[1] * r[1]), p[2] / (r[2] * r[2])); return b < 1e-9 ? -mn(...r) : (a * (a - 1)) / b; } }; };
export const C = (a, b, r1, r2 = r1, o = {}) => {
  const ba = sub(b, a), l2 = dot(ba, ba), rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  return { ...o, c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], R: Math.sqrt(l2) / 2 + mx(r1, r2), a, b, axis: true,
    t: (p) => mx(0, mn(1, dot(sub(p, a), ba) * il2)),
    d: (p) => { const pa = sub(p, a), y = dot(pa, ba), z = y - l2, q = [pa[0] * l2 - ba[0] * y, pa[1] * l2 - ba[1] * y, pa[2] * l2 - ba[2] * y], x2 = dot(q, q), y2 = y * y * l2, z2 = z * z * l2, k = Math.sign(rr) * rr * rr * x2;
      if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
      if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
      return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1; } };
};
export const B = (c, h, r = 0.01, o = {}) => { const T = loc(c, o.rot); return { ...o, c, R: L(...h), d: (p0) => { const p = T(p0), x = ab(p[0]) - h[0] + r, y = ab(p[1]) - h[1] + r, z = ab(p[2]) - h[2] + r; return L(mx(x, 0), mx(y, 0), mx(z, 0)) + mn(mx(x, y, z), 0) - r; } }; };
// Toro elíptico no plano XZ local.
export const T = (c, R, r, o = {}) => { const Tn = loc(c, o.rot), s = o.sc || [1, 1, 1], f = o.flat || 1; const m = mn(s[0], s[2]); return { ...o, c, R: R * mx(...s) + r * 2, d: (p0) => { const p = Tn(p0), x = p[0] / s[0], z = p[2] / s[2], y = p[1] / f; return (L(L(x, z) - R, y / m) - r / m) * m * mn(1, f); } }; };
// Cilindro arredondado entre a e b.
export const Y = (a, b, R, r = 0.008, o = {}) => { const ba = sub(b, a), l = L(...ba), u = ba.map((v) => v / l); return { ...o, c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], R: l / 2 + R, a, b, axis: true, t: (p) => mx(0, mn(1, dot(sub(p, a), u) / l)), d: (p) => { const q = sub(p, a), y = dot(q, u), w = L(q[0] - u[0] * y, q[1] - u[1] * y, q[2] - u[2] * y), dx = w - R + r, dy = ab(y - l / 2) - l / 2 + r; return mn(mx(dx, dy), 0) + L(mx(dx, 0), mx(dy, 0)) - r; } }; };

const smin = (a, b, k) => { if (k <= 0) return mn(a, b); const h = mx(k - ab(a - b), 0) / k; return mn(a, b) - h * h * k * 0.25; };
export function pieceSDF(pc) {
  const adds = pc.prims.filter((p) => !p.op), subs = pc.prims.filter((p) => p.op === 'sub'), ints = pc.prims.filter((p) => p.op === 'int'), k0 = pc.k ?? 0.02;
  return (p) => {
    let d = 1e3;
    for (const q of adds) { const b = L(p[0] - q.c[0], p[1] - q.c[1], p[2] - q.c[2]) - q.R * 1.05; const k = q.k ?? k0; if (b > d + k + 0.02) continue; d = smin(d, q.d(p), k); }
    for (const q of ints) d = mx(d, q.d(p));
    for (const q of subs) d = -smin(-d, q.d(p), q.k ?? 0.012);
    return d;
  };
}
function bounds(pc) {
  const a = [9, 9, 9], b = [-9, -9, -9];
  for (const q of pc.prims) if (!q.op) for (let i = 0; i < 3; i++) { const e = q.axis ? mx(q.R - L(...sub(q.b, q.a)) / 2, 0) : q.R; const lo = q.axis ? mn(q.a[i], q.b[i]) : q.c[i], hi = q.axis ? mx(q.a[i], q.b[i]) : q.c[i]; a[i] = mn(a[i], lo - e); b[i] = mx(b[i], hi + e); }
  return [a, b];
}
export function polygonize(pc, res, sdf = pieceSDF(pc)) {
  const [lo, hi] = bounds(pc), pad = res * 2.2, o = lo.map((v) => v - pad), n = hi.map((v, i) => Math.ceil((v + pad - o[i]) / res) + 1);
  const V = new Float32Array(n[0] * n[1] * n[2]), id = (x, y, z) => x + n[0] * (y + n[1] * z);
  // avaliação esparsa: blocos longe da superfície são preenchidos de uma vez
  const S = 4;
  for (let z = 0; z < n[2]; z += S) for (let y = 0; y < n[1]; y += S) for (let x = 0; x < n[0]; x += S) {
    const c = sdf([o[0] + (x + 1.5) * res, o[1] + (y + 1.5) * res, o[2] + (z + 1.5) * res]), far = ab(c) > res * S * 1.7;
    for (let k = z; k < mn(z + S, n[2]); k++) for (let j = y; j < mn(y + S, n[1]); j++) for (let i = x; i < mn(x + S, n[0]); i++) V[id(i, j, k)] = far ? c : sdf([o[0] + i * res, o[1] + j * res, o[2] + k * res]);
  }
  const grad = (p, e = 0.0025) => { const g = [sdf([p[0] + e, p[1], p[2]]) - sdf([p[0] - e, p[1], p[2]]), sdf([p[0], p[1] + e, p[2]]) - sdf([p[0], p[1] - e, p[2]]), sdf([p[0], p[1], p[2] + e]) - sdf([p[0], p[1], p[2] - e])], l = L(...g) || 1; return g.map((v) => v / l); };
  const pos = [], nor = [], idx = [], map = new Int32Array(V.length).fill(-1);
  const ed = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0; x < n[0] - 1; x++) {
    const c = []; let m = 0;
    for (let i = 0; i < 8; i++) { const v = V[id(x + (i & 1), y + ((i >> 1) & 1), z + (i >> 2))]; c.push(v); if (v < 0) m |= 1 << i; }
    if (m === 0 || m === 255) continue;
    let s = [0, 0, 0], k = 0;
    for (const [a, b] of ed) { if (((m >> a) & 1) === ((m >> b) & 1)) continue; const t = c[a] / (c[a] - c[b]); s[0] += (a & 1) + ((b & 1) - (a & 1)) * t; s[1] += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; s[2] += (a >> 2) + ((b >> 2) - (a >> 2)) * t; k++; }
    let p = [o[0] + (x + s[0] / k) * res, o[1] + (y + s[1] / k) * res, o[2] + (z + s[2] / k) * res];
    const p0 = p;
    for (let it = 0; it < 3; it++) { const d = sdf(p), g = grad(p); p = [p[0] - g[0] * d * 0.9, p[1] - g[1] * d * 0.9, p[2] - g[2] * d * 0.9]; }
    if (L(...sub(p, p0)) > res * 0.9) p = p0; // evita dobras em arestas
    map[id(x, y, z)] = pos.length / 3; pos.push(...p); nor.push(...grad(p));
  }
  for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < n[0] - 1; x++) {
    const v = V[id(x, y, z)] < 0;
    const q = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); };
    if (v !== V[id(x + 1, y, z)] < 0) q(map[id(x, y - 1, z - 1)], map[id(x, y, z - 1)], map[id(x, y, z)], map[id(x, y - 1, z)], v);
    if (v !== V[id(x, y + 1, z)] < 0) q(map[id(x - 1, y, z - 1)], map[id(x - 1, y, z)], map[id(x, y, z)], map[id(x, y, z - 1)], v);
    if (v !== V[id(x, y, z + 1)] < 0) q(map[id(x - 1, y - 1, z)], map[id(x, y - 1, z)], map[id(x, y, z)], map[id(x - 1, y, z)], v);
  }
  return { pos, nor, idx };
}
