// Biblioteca de geometria: formas arredondadas "de brinquedo" e fusão em lotes
// com cor por vértice, material, padrão pintado e normais suaves para o contorno.
import * as THREE from 'three';

const cache = new Map();
// Detalhe do cenário: menos segmentos nas qualidades baixas (o contorno e as cores seguram o estilo).
export const DET = { k: 1 };
const S = (n, m = 6) => (DET.k < 1 ? Math.min(n, Math.max(m, Math.round(n * DET.k))) : n);
const memo = (key, fn) => { if (DET.k < 1) key += '@' + DET.k; let g = cache.get(key); if (!g) { g = fn(); cache.set(key, g); } return g; };

// Caixa com cantos arredondados.
export function rbox(w, h, d, r = 0.05, seg = 1) {
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4); if (DET.k < 1 && r < (DET.k < 0.7 ? 0.075 : 0.032)) r = 0;
  return memo(`rb${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)},${r.toFixed(3)},${seg}`, () => {
    if (r <= 0.0015) return new THREE.BoxGeometry(w, h, d);
    const n = seg * 2 + 1;
    const g = new THREE.BoxGeometry(1, 1, 1, n, n, n);
    const p = g.attributes.position, nn = g.attributes.normal;
    const v = new THREE.Vector3(), c = new THREE.Vector3();
    const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const m = [nn.getX(i), nn.getY(i), nn.getZ(i)];
      // distribui os segmentos: miolo plano e bordas curvas
      const f = (t) => { const k = Math.round((t + 0.5) * n); return k <= seg ? -1 + 0 * k : 1; };
      const g2 = (t) => { const k = Math.round((t + 0.5) * n); return k <= seg ? -(1 - k / seg) : (k - seg - 1) / seg; };
      c.set(f(v.x) * hx, f(v.y) * hy, f(v.z) * hz);
      const o = [g2(v.x), g2(v.y), g2(v.z)];
      const ax = Math.abs(m[0]) > 0.5 ? 0 : Math.abs(m[1]) > 0.5 ? 1 : 2;
      o[ax] = m[ax];
      for (let a = 0; a < 3; a++) if (a !== ax) o[a] = Math.tan((o[a] * Math.PI) / 4);
      v.set(o[0], o[1], o[2]).normalize();
      nn.setXYZ(i, v.x, v.y, v.z);
      p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r);
    }
    return g;
  });
}
// Cilindro com borda chanfrada (rt topo, rb base), eixo Y, centrado.
export function cyl(rt, rb, h, seg = 16, bev = 0.02) {
  if (DET.k < 1) { seg = S(seg); if (bev < 0.04) bev = 0; }
  return memo(`cy${rt},${rb},${h},${seg},${bev}`, () => {
    if (bev <= 0) return lathe([[0, -h / 2], [rb, -h / 2], [rt, h / 2], [0, h / 2]].filter((q, i, A) => !i || q[0] !== A[i - 1][0] || q[1] !== A[i - 1][1]), seg);
    const b = Math.min(bev, h / 2.01, Math.max(rt, rb) * 0.9), bt = Math.min(b, rt), bb = Math.min(b, rb);
    const pts = [[0, -h / 2], [Math.max(0, rb - bb), -h / 2]];
    pts.push([rb, -h / 2 + bb], [rt, h / 2 - bt]);
    pts.push([Math.max(0, rt - bt), h / 2], [0, h / 2]);
    return lathe(pts, seg);
  });
}
// Revolução com normais que respeitam quinas (ângulo > 40° vira aresta viva).
export function lathe(pts, seg = 16, sharp = 0.76) {
  seg = S(seg, 8);
  let ar = 0; for (let i = 0; i < pts.length - 1; i++) ar += (pts[i][0] + pts[i + 1][0]) * (pts[i + 1][1] - pts[i][1]); if (ar < 0) pts = pts.slice().reverse(); // sempre com a face para fora
  const P = [], N = [], I = [];
  const segN = [];
  for (let i = 0; i < pts.length - 1; i++) { const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], l = Math.hypot(dx, dy) || 1; segN.push([dy / l, -dx / l]); }
  for (let i = 0; i < pts.length - 1; i++) {
    const n0 = segN[i], prev = segN[i - 1], next = segN[i + 1];
    const mix = (a, b) => { if (!b || a[0] * b[0] + a[1] * b[1] < sharp) return a; const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y); return [x / l, y / l]; };
    const na = mix(n0, prev), nb = mix(n0, next), base = P.length / 3;
    for (let s = 0; s <= seg; s++) {
      const a = (s / seg) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
      P.push(pts[i][0] * c, pts[i][1], pts[i][0] * sn, pts[i + 1][0] * c, pts[i + 1][1], pts[i + 1][0] * sn);
      N.push(na[0] * c, na[1], na[0] * sn, nb[0] * c, nb[1], nb[0] * sn);
    }
    for (let s = 0; s < seg; s++) { const a = base + s * 2; if (pts[i][0] > 1e-6) I.push(a, a + 1, a + 2); if (pts[i + 1][0] > 1e-6) I.push(a + 1, a + 3, a + 2); }
  }
  return mk(P, N, I);
}
export function mk(P, N, I, UV) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  if (N) g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  if (UV) g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  if (I) g.setIndex(I);
  if (!N) g.computeVertexNormals();
  return g;
}
export const sph = (r, a = 14, b = 10) => memo(`sp${r},${a},${b}`, () => new THREE.SphereGeometry(r, S(a, 7), S(b, 5)));
export const torus = (R, r, a = 18, b = 8, arc = Math.PI * 2) => memo(`to${R},${r},${a},${b},${arc}`, () => new THREE.TorusGeometry(R, r, S(b, 4), S(a, 9), arc));
export const caps = (r, l, a = 10, b = 5) => memo(`cp${r},${l},${a},${b}`, () => new THREE.CapsuleGeometry(r, l, S(b, 3), S(a, 6)));
export const plane = (w, h, a = 1, b = 1) => memo(`pl${w},${h},${a},${b}`, () => new THREE.PlaneGeometry(w, h, a, b));

// Extrusão com chanfro redondo de um contorno 2D, centrada em Z. O recuo do
// chanfro colapsa arestas que inverteriam, então nunca abre buracos nas quinas.
export function ext(pts, depth, bev = 0.02, bseg = 2, curve = 6) {
  bev = Math.min(bev, depth / 2.02); if (DET.k < 1) { bseg = 1; curve = S(curve, 3); }
  const s = pts instanceof THREE.Shape ? pts : shape(pts.map((p) => [p[0], p[1], Math.max(p[2] || 0, bev * 0.7)]));
  let C = s.getPoints(curve).filter((p, i, A) => { const q = A[(i + A.length - 1) % A.length]; return Math.hypot(p.x - q.x, p.y - q.y) > 1e-5; });
  if (THREE.ShapeUtils.area(C) < 0) C = C.reverse();
  const n = C.length, q = C.map((p, i) => {
    const a = C[(i + n - 1) % n], b = C[(i + 1) % n], e1 = [p.x - a.x, p.y - a.y], e2 = [b.x - p.x, b.y - p.y], l1 = Math.hypot(...e1), l2 = Math.hypot(...e2);
    let nx = e1[1] / l1 + e2[1] / l2, ny = -e1[0] / l1 - e2[0] / l2; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; const k = Math.min(1.6, 1 / Math.max(0.3, nx * (e1[1] / l1) - ny * (e1[0] / l1)));
    return new THREE.Vector2(p.x - nx * bev * k, p.y - ny * bev * k);
  });
  for (let it = 0; it < 14; it++) { let bad = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; if ((q[j].x - q[i].x) * (C[j].x - C[i].x) + (q[j].y - q[i].y) * (C[j].y - C[i].y) < -1e-9) { const mx = (q[i].x + q[j].x) / 2, my = (q[i].y + q[j].y) / 2; q[i].set(mx, my); q[j].set(mx, my); bad++; } } if (!bad) break; }
  const P = [], I = [], rings = [], h = depth / 2;
  for (let k = 0; k <= bseg; k++) { const a = (k / bseg) * (Math.PI / 2); rings.push([1 - Math.sin(a), h - bev + bev * Math.cos(a)]); }
  for (let k = bseg; k >= 0; k--) rings.push([rings[k][0], -rings[k][1]]);
  for (const [t, z] of rings) for (let i = 0; i < n; i++) P.push(C[i].x + (q[i].x - C[i].x) * t, C[i].y + (q[i].y - C[i].y) * t, z);
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + ((i + 1) % n); I.push(a, a + n, b, b, a + n, b + n); }
  const top = P.length / 3; for (const z of [h, -h]) for (const v of q) P.push(v.x, v.y, z);
  for (const f of THREE.ShapeUtils.triangulateShape(q.map((v) => v.clone()), [])) { I.push(top + f[0], top + f[1], top + f[2], top + n + f[0], top + n + f[2], top + n + f[1]); }
  return crease(mk(P, null, I), 0.6);
}
// Polígono com cantos arredondados: pontos [x, y, raio?].
export function shape(pts, r0 = 0) {
  const s = new THREE.Shape(), n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], r = p[2] ?? r0;
    if (!r) { i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]); continue; }
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const ra = Math.min(r, la * 0.49), rb = Math.min(r, lb * 0.49);
    const x0 = p[0] + ((a[0] - p[0]) / la) * ra, y0 = p[1] + ((a[1] - p[1]) / la) * ra;
    i ? s.lineTo(x0, y0) : s.moveTo(x0, y0);
    s.quadraticCurveTo(p[0], p[1], p[0] + ((b[0] - p[0]) / lb) * rb, p[1] + ((b[1] - p[1]) / lb) * rb);
  }
  s.closePath();
  return s;
}
// Recalcula normais mantendo arestas vivas acima do limiar (cosseno).
export function crease(g, cos = 0.6) {
  g = g.index ? g.toNonIndexed() : g;
  const p = g.attributes.position, n = p.count, F = [], map = new Map();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const key = (i) => `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`;
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a);
    const f = b.clone().cross(c); const ar = f.length(); f.divideScalar(ar || 1); f.ar = ar; F.push(f);
    for (let k = 0; k < 3; k++) { const h = key(i + k); (map.get(h) || map.set(h, []).get(h)).push(i / 3); }
  }
  const N = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const f = F[(i / 3) | 0]; a.set(0, 0, 0);
    for (const j of map.get(key(i))) if (F[j].dot(f) > cos) a.addScaledVector(F[j], F[j].ar);
    a.normalize(); N[i * 3] = a.x; N[i * 3 + 1] = a.y; N[i * 3 + 2] = a.z;
  }
  // solda vértices idênticos (posição + normal) para devolver uma malha indexada
  const seen = new Map(), P = [], Q = [], I = [];
  for (let i = 0; i < n; i++) {
    const h = `${key(i)},${Math.round(N[i * 3] * 50)},${Math.round(N[i * 3 + 1] * 50)},${Math.round(N[i * 3 + 2] * 50)}`; let k = seen.get(h);
    if (k === undefined) { k = P.length / 3; seen.set(h, k); P.push(p.getX(i), p.getY(i), p.getZ(i)); Q.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); } I.push(k);
  }
  for (let i = I.length - 3; i >= 0; i -= 3) if (I[i] === I[i + 1] || I[i + 1] === I[i + 2] || I[i] === I[i + 2]) I.splice(i, 3);
  return mk(P, Q, I);
}
// Tubo com raio variável ao longo de pontos.
export function tube(points, rad, seg = 16, radial = 8, close = true) {
  seg = S(seg, 5); radial = S(radial, 5); const cv = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const fr = cv.computeFrenetFrames(seg, false), P = [], N = [], I = [], v = new THREE.Vector3();
  const R = typeof rad === 'function' ? rad : () => rad;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, c = cv.getPointAt(t), r = R(t);
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      v.copy(fr.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a));
      P.push(c.x + v.x * r, c.y + v.y * r, c.z + v.z * r); N.push(v.x, v.y, v.z);
    }
  }
  const w = radial + 1;
  for (let i = 0; i < seg; i++) for (let j = 0; j < radial; j++) { const a = i * w + j; I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  if (close) for (const e of [0, seg]) {
    const c = cv.getPointAt(e / seg), t = fr.tangents[e], s = e ? 1 : -1, b = P.length / 3;
    P.push(c.x, c.y, c.z); N.push(t.x * s, t.y * s, t.z * s);
    for (let j = 0; j <= radial; j++) { const k = (e * w + j) * 3; P.push(P[k], P[k + 1], P[k + 2]); N.push(t.x * s, t.y * s, t.z * s); }
    for (let j = 0; j < radial; j++) e ? I.push(b, b + 1 + j, b + 2 + j) : I.push(b, b + 2 + j, b + 1 + j);
  }
  return mk(P, N, I);
}
// Superfície paramétrica f(u,v) -> [x,y,z].
export function surf(f, nu, nv, sharp = 0) {
  const P = [], I = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(...f(i / nu, j / nv));
  const w = nu + 1;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i; I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  const g = mk(P, null, I);
  return sharp ? crease(g, sharp) : g;
}
// Esfera deformada: copas, nuvens, pedras.
export function blob(r, detail = 2, amp = 0.15, seed = 1, sq = 1) {
  return memo(`bl${r},${detail},${amp},${seed},${sq}`, () => {
    const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new THREE.Vector3();
    const s = seed * 12.9;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      const n = Math.sin(v.x * 3.1 + s) * Math.sin(v.y * 2.7 + s * 1.7) * Math.sin(v.z * 3.3 + s * 0.6) + 0.4 * Math.sin(v.x * 6 + v.y * 5 + s) * Math.sin(v.z * 6.5 - s);
      v.multiplyScalar(r * (1 + amp * n)); p.setXYZ(i, v.x, v.y * sq, v.z);
    }
    return crease(g, -1);
  });
}

// Normais médias por posição: o casco do contorno não abre nas quinas.
export function outlineNormals(g) {
  if (g.userData.on) return g.userData.on;
  const p = g.attributes.position, n = g.attributes.normal, m = new Map(), out = new Float32Array(p.count * 3), keys = new Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const k = (keys[i] = `${Math.round(p.getX(i) * 1e3)},${Math.round(p.getY(i) * 1e3)},${Math.round(p.getZ(i) * 1e3)}`);
    let e = m.get(k); if (!e) m.set(k, (e = { x: 0, y: 0, z: 0, u: new Set() }));
    const nk = `${n.getX(i).toFixed(1)},${n.getY(i).toFixed(1)},${n.getZ(i).toFixed(1)}`;
    if (!e.u.has(nk)) { e.u.add(nk); e.x += n.getX(i); e.y += n.getY(i); e.z += n.getZ(i); }
  }
  for (let i = 0; i < p.count; i++) { const e = m.get(keys[i]), l = Math.hypot(e.x, e.y, e.z) || 1; out[i * 3] = e.x / l; out[i * 3 + 1] = e.y / l; out[i * 3 + 2] = e.z / l; }
  return (g.userData.on = out);
}

const _c = new THREE.Color(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), _m = new THREE.Matrix4(), _nm = new THREE.Matrix3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();
const cols = new Map();
export function rgb(c) { let r = cols.get(c); if (!r) { _c.set(c); _c.convertLinearToSRGB(); r = [_c.r * 255, _c.g * 255, _c.b * 255]; cols.set(c, r); } return r; }
export function mat4(p = [0, 0, 0], r = 0, s = 1, out = new THREE.Matrix4()) {
  if (Array.isArray(r)) _e.set(r[0], r[1], r[2]); else _e.set(0, r, 0);
  if (Array.isArray(s)) _s.set(s[0], s[1], s[2]); else _s.set(s, s, s);
  return out.compose(_v.set(p[0], p[1], p[2]), _q.setFromEuler(_e), _s);
}

// Lote: acumula peças e gera uma única BufferGeometry.
export class Batch {
  constructor() { this.P = []; this.N = []; this.O = []; this.C = []; this.M = []; this.U = []; this.I = []; this.n = 0; this.pc = []; }
  // o: {p, r, s, m(Matrix4), pat, mat, uv (escala), shade:[base,topo], ao, uvFn}
  add(g, color, o = {}, world) {
    const p = g.attributes.position, n = g.attributes.normal, on = outlineNormals(g), cnt = p.count;
    const local = o.m || mat4(o.p, o.r, o.s, new THREE.Matrix4());
    const M = world ? _m.multiplyMatrices(world, local) : _m.copy(local);
    _nm.getNormalMatrix(M);
    const NL = new THREE.Matrix3().getNormalMatrix(local);
    const flip = M.determinant() < 0;
    const c = rgb(color), pat = o.pat || 0, mt = o.mat || 0, us = 1 / (o.uv || 1);
    let y0 = 1e9, y1 = -1e9; const sh = o.shade;
    if (sh) { for (let i = 0; i < cnt; i++) { const y = p.getY(i); if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    const srcUV = o.uvRect && g.attributes.uv;
    const fc = o.colorFn;
    for (let i = 0; i < cnt; i++) {
      _v.fromBufferAttribute(p, i);
      let k = 1; if (sh) k = sh[0] + (sh[1] - sh[0]) * ((_v.y - y0) / (y1 - y0 || 1));
      let cc = c; if (fc) cc = rgb(fc(_v.x, _v.y, _v.z));
      const lx = _v.clone().applyMatrix4(local);
      _n.fromBufferAttribute(n, i).applyMatrix3(NL).normalize();
      if (srcUV) { const r = o.uvRect; this.U.push(r[0] + srcUV.getX(i) * r[2], r[1] + srcUV.getY(i) * r[3]); }
      else if (o.uvFn) { const u = o.uvFn(p.getX(i), p.getY(i), p.getZ(i)); this.U.push(u[0], u[1]); }
      else {
        const ax = Math.abs(_n.x), ay = Math.abs(_n.y), az = Math.abs(_n.z);
        if (ay > ax && ay > az) this.U.push(lx.x * us, lx.z * us); else if (ax > az) this.U.push(lx.z * us, lx.y * us); else this.U.push(lx.x * us, lx.y * us);
      }
      _v.applyMatrix4(M); this.P.push(_v.x, _v.y, _v.z);
      _n.fromBufferAttribute(n, i).applyMatrix3(_nm).normalize(); this.N.push(_n.x, _n.y, _n.z);
      _n.set(on[i * 3], on[i * 3 + 1], on[i * 3 + 2]).applyMatrix3(_nm).normalize(); this.O.push(_n.x, _n.y, _n.z);
      this.C.push(Math.min(255, cc[0] * k), Math.min(255, cc[1] * k), Math.min(255, cc[2] * k), 255 * (o.ao ?? 1));
      this.M.push(mt, pat);
    }
    const ix = g.index, b = this.n, m = ix ? ix.count : cnt;
    if (this.lod) { if (!g.boundingBox) g.computeBoundingBox(); const q = g.boundingBox, e = local.elements, d = [(q.max.x - q.min.x) * Math.hypot(e[0], e[1], e[2]), (q.max.y - q.min.y) * Math.hypot(e[4], e[5], e[6]), (q.max.z - q.min.z) * Math.hypot(e[8], e[9], e[10])].sort((x, y) => y - x); this.pc.push([this.I.length, m, Math.sqrt(d[0] * d[1])]); }
    for (let i = 0; i < m; i += 3) {
      const a = ix ? ix.getX(i) : i, e = ix ? ix.getX(i + 1) : i + 1, f = ix ? ix.getX(i + 2) : i + 2;
      flip ? this.I.push(b + a, b + f, b + e) : this.I.push(b + a, b + e, b + f);
    }
    this.n += cnt; return this;
  }
  build() {
    let cut = null;
    if (this.lod) { // peças grandes primeiro: de longe basta desenhar o começo do índice
      const I = [], big = this.pc.sort((a, b) => b[2] - a[2]); cut = [0, 0, 0];
      for (const [s, n, r] of big) { for (let i = s; i < s + n; i++) I.push(this.I[i]); cut[0] = I.length; if (r > 0.42) cut[1] = I.length; if (r > 1.0) cut[2] = I.length; } this.I = I;
    }
    const g = new THREE.BufferGeometry(), A = (a, T, s, nz) => new THREE.BufferAttribute(new T(a), s, nz);
    g.setAttribute('position', A(this.P, Float32Array, 3));
    const q = (a) => { const r = new Int8Array(a.length); for (let i = 0; i < r.length; i++) r[i] = Math.round(a[i] * 127); return new THREE.BufferAttribute(r, 3, true); };
    const pad = (a) => { const r = new Int8Array((a.length / 3) * 4); for (let i = 0, j = 0; i < a.length; i += 3, j += 4) { r[j] = Math.round(a[i] * 127); r[j + 1] = Math.round(a[i + 1] * 127); r[j + 2] = Math.round(a[i + 2] * 127); } const ib = new THREE.InterleavedBuffer(r, 4); return new THREE.InterleavedBufferAttribute(ib, 3, 0, true); };
    g.setAttribute('normal', pad(this.N)); g.setAttribute('aOn', pad(this.O)); void q;
    g.setAttribute('aCol', A(this.C, Uint8Array, 4, true));
    g.setAttribute('aMP', A(this.M, Uint8Array, 2, false));
    g.setAttribute('uv', A(this.U, Float32Array, 2));
    g.setIndex(new THREE.BufferAttribute(this.n > 65535 ? new Uint32Array(this.I) : new Uint16Array(this.I), 1));
    g.computeBoundingSphere(); g.computeBoundingBox(); g.userData.cut = cut;
    return g;
  }
}
