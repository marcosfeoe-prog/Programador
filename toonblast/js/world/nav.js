// Navegação: malha em várias camadas gerada a partir das colisões, A* com custo
// variado por bot (rotas diferentes) e busca de pontos de cobertura.
import { STEP } from './collision.js';

const CELL = 1, X0 = -89, Z0 = -75, NX = 178, NZ = 149, R = 0.42, H = 1.72;
const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

export class Nav {
  constructor(col) { this.col = col; }
  *build(bounds) {
    const col = this.col, X = [], Y = [], Z = [], C = [], first = new Int32Array(NX * NZ).fill(-1), count = new Uint8Array(NX * NZ);
    for (let j = 0; j < NZ; j++) {
      for (let i = 0; i < NX; i++) {
        const x = X0 + i * CELL, z = Z0 + j * CELL, k = j * NX + i;
        if (!bounds(x, z)) continue;
        const hs = [col.terrain(x, z)];
        col.cells(x, z, x, z, (cell) => { for (const c of cell) { if (!c.on || c.pass || c.nowalk) continue; const t = col.topAt(c, x, z, c.k === 2 ? 0 : 0.05); if (t > -1e8 && t < 14) hs.push(t); } });
        hs.sort((a, b) => a - b); let last = -99; first[k] = X.length;
        for (const h of hs) {
          if (h - last < 0.3) { if (h > last && count[k] && Y[Y.length - 1] === last && !col.overlap(x, z, R, h + STEP, h + H)) { Y[Y.length - 1] = h; last = h; } continue; }
          if (col.overlap(x, z, R, h + STEP, h + H)) continue;
          X.push(x); Y.push(h); Z.push(z); C.push(k); count[k]++; last = h;
        }
      }
      if (j % 12 === 0) yield j / NZ;
    }
    const n = X.length; this.n = n; this.x = Float32Array.from(X); this.y = Float32Array.from(Y); this.z = Float32Array.from(Z); this.c = Int32Array.from(C); this.first = first; this.count = count;
    const link = (this.link = new Int32Array(n * 8).fill(-1)), drop = (this.drop = new Uint8Array(n * 8));
    for (let a = 0; a < n; a++) {
      const i = C[a] % NX, j = (C[a] / NX) | 0;
      for (let d = 0; d < 8; d++) {
        const b = this.near(i + DIRS[d][0], j + DIRS[d][1], Y[a], 0.62); if (b < 0) continue;
        const mx = (X[a] + X[b]) / 2, mz = (Z[a] + Z[b]) / 2, my = Math.max(Y[a], Y[b]);
        if (col.overlap(mx, mz, R - 0.06, my + STEP, my + H - 0.1)) continue;
        const g = col.ground(mx, mz, my + STEP, 0.1); if (g < Math.min(Y[a], Y[b]) - 0.6) continue;
        link[a * 8 + d] = b;
      }
    }
    for (let a = 0; a < n; a++) for (let d = 1; d < 8; d += 2) if (link[a * 8 + d] >= 0 && (link[a * 8 + d - 1] < 0 || link[a * 8 + ((d + 1) & 7)] < 0)) link[a * 8 + d] = -1;
    yield 1;
    // quedas de telhados: ligação só de ida
    for (let a = 0; a < n; a++) {
      if (Y[a] < 1) continue; const i = C[a] % NX, j = (C[a] / NX) | 0;
      for (let d = 0; d < 8; d += 2) {
        if (link[a * 8 + d] >= 0) continue;
        for (const s of [1, 2]) {
          const ii = i + DIRS[d][0] * s, jj = j + DIRS[d][1] * s; if (ii < 0 || jj < 0 || ii >= NX || jj >= NZ) break;
          const k = jj * NX + ii; let best = -1; for (let q = 0; q < count[k]; q++) { const b = first[k] + q; if (Y[b] < Y[a] - 0.6 && Y[a] - Y[b] < 6.5) best = b; }
          if (best < 0) continue; const x = X[best], z = Z[best];
          if (col.overlap(x, z, R, Math.max(Y[best] + STEP, Y[a] - 0.3), Y[a] + H) || col.overlap((X[a] + x) / 2, (Z[a] + z) / 2, R, Y[a] + STEP, Y[a] + H)) break;
          if (col.ground(x, z, Y[a] + 0.1, 0.3) > Y[best] + 0.5) break;
          link[a * 8 + d] = best; drop[a * 8 + d] = 1; break;
        }
      }
    }
    // folga: células coladas em parede custam mais
    this.tight = new Uint8Array(n); for (let a = 0; a < n; a++) { let m = 0; for (let d = 0; d < 8; d++) { const b = link[a * 8 + d]; if (b < 0 || drop[a * 8 + d]) m++; } this.tight[a] = m; }
    this.g = new Float32Array(n); this.f = new Float32Array(n); this.from = new Int32Array(n); this.st = new Int32Array(n); this.stamp = 0; this.ok = new Uint8Array(n); this.heap = new Int32Array(n * 4); this.lane = new Float32Array(64 * 64);
  }
  near(i, j, y, tol) { if (i < 0 || j < 0 || i >= NX || j >= NZ) return -1; const k = j * NX + i; let b = -1, bd = tol; for (let q = 0; q < this.count[k]; q++) { const a = this.first[k] + q, d = Math.abs(this.y[a] - y); if (d < bd) { bd = d; b = a; } } return b; }
  // Marca o que é alcançável a partir dos pontos de renascimento (ida E volta).
  flood(seeds) {
    const Q = [], ok = this.ok; for (const s of seeds) { const a = this.node(s[0], s[1], s[2], true); if (a >= 0 && !ok[a]) { ok[a] = 1; Q.push(a); } }
    for (let h = 0; h < Q.length; h++) for (let d = 0; d < 8; d++) { const b = this.link[Q[h] * 8 + d]; if (b >= 0 && !this.drop[Q[h] * 8 + d] && !ok[b]) { ok[b] = 1; Q.push(b); } }
    this.reach = Q; return Q.length;
  }
  node(x, y, z, any = false, rad = 4) {
    const i = Math.round((x - X0) / CELL), j = Math.round((z - Z0) / CELL); let best = -1, bd = 1e9;
    for (let r = 0; r <= rad; r++) {
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= NX || jj >= NZ) continue; const k = jj * NX + ii; for (let q = 0; q < this.count[k]; q++) { const a = this.first[k] + q; if (!any && !this.ok[a]) continue; const dx = this.x[a] - x, dz = this.z[a] - z, dy = (this.y[a] - y) * 2.2, d = dx * dx + dz * dz + dy * dy; if (d < bd) { bd = d; best = a; } } }
      if (best >= 0 && bd < (r + 1) * (r + 1)) break;
    }
    return best;
  }
  // A* com "gosto" por faixas do mapa (seed) para variar o caminho. avoid: [{x,z,r,k}]
  path(ax, ay, az, bx, by, bz, seed = 0, vary = 0.8, avoid = null) {
    const s = this.node(ax, ay, az), e = this.node(bx, by, bz); if (s < 0 || e < 0) return null;
    const { g, f, from, st, link, drop, x: X, y: Y, z: Z, tight, heap } = this, id = ++this.stamp; let hn = 0;
    const push = (a) => { let i = hn++; while (i > 0) { const p = (i - 1) >> 1; if (f[heap[p]] <= f[a]) break; heap[i] = heap[p]; i = p; } heap[i] = a; };
    const pop = () => { const r = heap[0], a = heap[--hn]; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= hn) break; if (c + 1 < hn && f[heap[c + 1]] < f[heap[c]]) c++; if (f[heap[c]] >= f[a]) break; heap[i] = heap[c]; i = c; } heap[i] = a; return r; };
    const h = (a) => { const dx = Math.abs(X[a] - X[e]), dz = Math.abs(Z[a] - Z[e]), dy = Math.abs(Y[a] - Y[e]); return Math.max(dx, dz) + 0.41 * Math.min(dx, dz) + dy * 0.6; };
    const taste = (a) => { const i = ((X[a] + 100) / 13) | 0, j = ((Z[a] + 90) / 11) | 0; let q = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5; q -= Math.floor(q); return q; };
    g[s] = 0; f[s] = h(s); from[s] = -1; st[s] = id; push(s); let it = 0, end = -1;
    while (hn && it++ < 26000) {
      const a = pop(); if (a === e) { end = a; break; } if (g[a] < 0) continue; const ga = g[a];
      for (let d = 0; d < 8; d++) {
        const b = link[a * 8 + d]; if (b < 0) continue;
        let w = d & 1 ? 1.414 : 1; w *= 1 + tight[b] * 0.11 + vary * taste(b); if (drop[a * 8 + d]) w += 2.5;
        if (avoid) for (const v of avoid) { const q = Math.hypot(X[b] - v.x, Z[b] - v.z); if (q < v.r) w += v.k * (1 - q / v.r); }
        const n = ga + w; if (st[b] === id && n >= Math.abs(g[b])) continue;
        st[b] = id; g[b] = n; f[b] = n + h(b); from[b] = a; push(b);
      }
    }
    if (end < 0) return null;
    const P = []; for (let a = end; a >= 0; a = from[a]) P.push(a); P.reverse(); return P;
  }
  // Dá para ir em linha reta de um ponto a um nó (sem parede nem buraco)?
  straight(x, y, z, b) {
    const dx = this.x[b] - x, dz = this.z[b] - z, l = Math.hypot(dx, dz), n = Math.ceil(l / 0.5); let h = y;
    if (Math.abs(this.y[b] - y) > 1.6 + l * 0.6) return false;
    for (let i = 1; i <= n; i++) { const t = i / n, px = x + dx * t, pz = z + dz * t; const g = this.col.ground(px, pz, h + STEP, 0.15); if (h - g > 0.6) return false; h = g; if (this.col.overlap(px, pz, 0.37, h + STEP, h + 1.6)) return false; }
    return Math.abs(h - this.y[b]) < 0.7;
  }
  random(r = Math.random) { return this.reach[(r() * this.reach.length) | 0]; }
  // Ponto próximo protegido do inimigo: o tiro dele bate em algo antes.
  cover(x, y, z, ex, ey, ez, rad = 13, tries = 26, away = 0) {
    let best = -1, bs = 1e9; const i0 = Math.round((x - X0) / CELL), j0 = Math.round((z - Z0) / CELL);
    for (let t = 0; t < tries; t++) {
      const a = Math.random() * 6.283, r = 2 + Math.random() * rad, i = i0 + Math.round(Math.cos(a) * r), j = j0 + Math.round(Math.sin(a) * r); if (i < 0 || j < 0 || i >= NX || j >= NZ) continue;
      const k = j * NX + i; if (!this.count[k]) continue; const n = this.first[k] + ((Math.random() * this.count[k]) | 0); if (!this.ok[n] || Math.abs(this.y[n] - y) > 3) continue;
      const X = this.x[n], Y = this.y[n], Z = this.z[n], de = Math.hypot(X - ex, Z - ez); if (de < 5) continue;
      if (this.col.clear(ex, ey + 1.45, ez, X, Y + 0.95, Z, false)) continue;
      const peek = this.tight[n] ? 0 : 5, s = r + peek - away * de * 0.6; if (s < bs) { bs = s; best = n; }
    }
    return best;
  }
}
