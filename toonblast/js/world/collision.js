// Colisão estática por grade: caixas giradas em Y, cilindros e rampas.
// Tudo é analítico (sem malhas), então a bala acerta exatamente o que se vê.
import { clamp } from '../core/util.js';

const CS = 5, X0 = -110, Z0 = -95, NX = 44, NZ = 38;
export const STEP = 0.46;

export class Colliders {
  constructor() {
    this.list = []; this.grid = Array.from({ length: NX * NZ }, () => []); this.stamp = 0;
    this.terrain = () => 0; this.hit = { t: 0, nx: 0, ny: 0, nz: 0, c: null };
  }
  add(c) {
    c.on = true; c.st = 0; this.list.push(c);
    c.ex = c.k === 1 ? c.r : Math.abs(c.c * c.hx) + Math.abs(c.s * c.hz); c.ez = c.k === 1 ? c.r : Math.abs(c.s * c.hx) + Math.abs(c.c * c.hz);
    this.cells(c.x - c.ex, c.z - c.ez, c.x + c.ex, c.z + c.ez, (g) => g.push(c));
    return c;
  }
  cells(x0, z0, x1, z1, f) {
    const a = clamp(Math.floor((x0 - X0) / CS), 0, NX - 1), b = clamp(Math.floor((x1 - X0) / CS), 0, NX - 1), c = clamp(Math.floor((z0 - Z0) / CS), 0, NZ - 1), d = clamp(Math.floor((z1 - Z0) / CS), 0, NZ - 1);
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) f(this.grid[j * NX + i]);
  }
  // k: 0 caixa, 1 cilindro, 2 rampa (sobe de -x para +x no espaço local)
  box(x, y, z, w, h, d, yaw = 0, o = {}) { return this.add({ k: 0, x, z, bot: y - h / 2, top: y + h / 2, hx: w / 2, hz: d / 2, c: Math.cos(yaw), s: Math.sin(yaw), ...o }); }
  cyl(x, y, z, r, h, o = {}) { return this.add({ k: 1, x, z, bot: y, top: y + h, r, ...o }); }
  ramp(x, z, len, wid, y0, y1, yaw = 0, bot = 0, o = {}) { return this.add({ k: 2, x, z, hx: len / 2, hz: wid / 2, y0, y1, bot, top: Math.max(y0, y1), c: Math.cos(yaw), s: Math.sin(yaw), ...o }); }

  // Altura do topo do colisor no ponto (ou -Infinity se fora, com folga r).
  topAt(c, x, z, r) {
    const dx = x - c.x, dz = z - c.z;
    if (c.k === 1) return dx * dx + dz * dz <= (c.r + r) * (c.r + r) ? c.top : -Infinity;
    const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
    if (Math.abs(lx) > c.hx + r || Math.abs(lz) > c.hz + r) return -Infinity;
    if (c.k === 0) return c.top;
    return c.y0 + (c.y1 - c.y0) * clamp((lx + c.hx) / (2 * c.hx), 0, 1);
  }
  // Chão mais alto alcançável a partir da altura y (já com degrau somado).
  ground(x, z, y, r = 0.2) {
    let g = this.terrain(x, z), best = null; if (g > y) g = this.terrain(x, z);
    const st = ++this.stamp;
    this.cells(x - r, z - r, x + r, z + r, (cell) => {
      for (let i = 0; i < cell.length; i++) { const c = cell[i]; if (c.st === st || !c.on || c.pass) continue; c.st = st; if (c.bot > y) continue; const t = this.topAt(c, x, z, c.k === 2 ? 0.02 : r); if (t <= y && t > g) { g = t; best = c; } }
    });
    this.gc = best; return g;
  }
  ceil(x, z, y, r = 0.25) {
    let g = 99; const st = ++this.stamp;
    this.cells(x - r, z - r, x + r, z + r, (cell) => {
      for (let i = 0; i < cell.length; i++) { const c = cell[i]; if (c.st === st || !c.on || c.pass) continue; c.st = st; if (c.bot < y || c.bot >= g) continue; if (this.topAt(c, x, z, r) > -1e9) g = c.bot; }
    });
    return g;
  }
  // Empurra um círculo para fora de tudo que ocupa [y0, y1]. Retorna true se tocou algo.
  push(p, r, y0, y1) {
    let any = false;
    for (let it = 0; it < 3; it++) {
      let moved = false; const st = ++this.stamp, px = p.x, pz = p.z;
      this.cells(px - r, pz - r, px + r, pz + r, (cell) => {
        for (let i = 0; i < cell.length; i++) {
          const c = cell[i]; if (c.st === st || !c.on || c.pass) continue; c.st = st;
          if (c.top <= y0 || c.bot >= y1) continue;
          const dx = p.x - c.x, dz = p.z - c.z;
          if (c.k === 1) {
            const R = c.r + r, d2 = dx * dx + dz * dz; if (d2 >= R * R) continue;
            const d = Math.sqrt(d2) || 1e-4, k = (R - d) / d; p.x += dx * k; p.z += dz * k; moved = true; continue;
          }
          const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
          const qx = clamp(lx, -c.hx, c.hx), qz = clamp(lz, -c.hz, c.hz);
          if (c.k === 2) { const h = c.y0 + (c.y1 - c.y0) * ((qx + c.hx) / (2 * c.hx)); if (h <= y0) continue; }
          let ox = lx - qx, oz = lz - qz; const d2 = ox * ox + oz * oz;
          if (d2 >= r * r) continue;
          if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; ox *= k; oz *= k; }
          else { const ax = c.hx - Math.abs(lx), az = c.hz - Math.abs(lz); if (ax < az) { ox = (lx < 0 ? -1 : 1) * (ax + r); oz = 0; } else { ox = 0; oz = (lz < 0 ? -1 : 1) * (az + r); } }
          p.x += ox * c.c + oz * c.s; p.z += -ox * c.s + oz * c.c; moved = true;
        }
      });
      if (!moved) break; any = true;
    }
    return any;
  }
  overlap(x, z, r, y0, y1) { const p = this._p || (this._p = { x: 0, z: 0 }); p.x = x; p.z = z; const st = ++this.stamp; let hit = false; this.cells(x - r, z - r, x + r, z + r, (cell) => { for (const c of cell) { if (hit || c.st === st || !c.on || c.pass) continue; c.st = st; if (c.top <= y0 || c.bot >= y1) continue; const dx = x - c.x, dz = z - c.z; if (c.k === 1) { if (dx * dx + dz * dz < (c.r + r) ** 2) hit = true; continue; } const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c, qx = clamp(lx, -c.hx, c.hx), qz = clamp(lz, -c.hz, c.hz); if (c.k === 2 && c.y0 + (c.y1 - c.y0) * ((qx + c.hx) / (2 * c.hx)) <= y0) continue; if ((lx - qx) ** 2 + (lz - qz) ** 2 < r * r) hit = true; } }); return hit; }

  // Raio exato. soft=true ignora colisores marcados como `see` (vidro, cercas) para visão.
  ray(ox, oy, oz, dx, dy, dz, max = 200, see = false) {
    const H = this.hit; H.t = max; H.c = null; const st = ++this.stamp;
    // terreno (praia e piscina): marcha curta só quando desce
    if (dy < 0) { const t = -oy / dy; const g = this.terrain(ox + dx * t, oz + dz * t); let tt = t; if (g < -0.01) { tt = t; for (let k = 0; k < 24; k++) { const y = oy + dy * tt, gg = this.terrain(ox + dx * tt, oz + dz * tt); if (y <= gg + 0.02) break; tt += Math.min(1, (y - gg) / -dy * 0.7 + 0.02); } } if (tt > 0 && tt < H.t) { H.t = tt; H.nx = 0; H.ny = 1; H.nz = 0; H.c = null; H.gnd = true; } else H.gnd = false; } else H.gnd = false;
    let i = Math.floor((ox - X0) / CS), j = Math.floor((oz - Z0) / CS);
    const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1, ix = dx ? 1 / dx : 1e9, iz = dz ? 1 / dz : 1e9;
    let tx = dx ? (X0 + (i + (dx > 0 ? 1 : 0)) * CS - ox) * ix : 1e9, tz = dz ? (Z0 + (j + (dz > 0 ? 1 : 0)) * CS - oz) * iz : 1e9, t0 = 0;
    const dtx = Math.abs(CS * ix), dtz = Math.abs(CS * iz);
    while (t0 <= H.t) {
      if (i >= 0 && j >= 0 && i < NX && j < NZ) { const cell = this.grid[j * NX + i]; for (let n = 0; n < cell.length; n++) { const c = cell[n]; if (c.st === st || !c.on || c.ghost || (see && c.see)) continue; c.st = st; this.rc(c, ox, oy, oz, dx, dy, dz, H); } }
      if (tx < tz) { t0 = tx; tx += dtx; i += si; if (i < -1 || i > NX) break; } else { t0 = tz; tz += dtz; j += sj; if (j < -1 || j > NZ) break; }
    }
    return H;
  }
  rc(c, ox, oy, oz, dx, dy, dz, H) {
    const x = ox - c.x, z = oz - c.z;
    if (c.k === 1) {
      const a = dx * dx + dz * dz, b = x * dx + z * dz, q = x * x + z * z - c.r * c.r; let t0 = -1e9, t1 = 1e9;
      if (a > 1e-9) { const D = b * b - a * q; if (D < 0) return; const s = Math.sqrt(D); t0 = (-b - s) / a; t1 = (-b + s) / a; } else if (q > 0) return;
      let ny = 0; if (Math.abs(dy) > 1e-9) { const u = (c.bot - oy) / dy, v = (c.top - oy) / dy, lo = Math.min(u, v), hi = Math.max(u, v); if (lo > t0) { t0 = lo; ny = dy > 0 ? -1 : 1; } t1 = Math.min(t1, hi); } else if (oy < c.bot || oy > c.top) return;
      if (t0 > t1 || t0 < 0 || t0 >= H.t) return;
      H.t = t0; H.c = c; H.gnd = false; H.ny = ny; if (ny) { H.nx = H.nz = 0; } else { H.nx = (x + dx * t0) / c.r; H.nz = (z + dz * t0) / c.r; } return;
    }
    const lx = x * c.c - z * c.s, lz = x * c.s + z * c.c, ux = dx * c.c - dz * c.s, uz = dx * c.s + dz * c.c;
    let t0 = -1e9, t1 = 1e9, ax = 0, sg = 1;
    if (Math.abs(ux) > 1e-9) { const i = 1 / ux, a = (-c.hx - lx) * i, b = (c.hx - lx) * i, lo = Math.min(a, b); if (lo > t0) { t0 = lo; ax = 0; sg = ux > 0 ? -1 : 1; } t1 = Math.min(t1, Math.max(a, b)); } else if (Math.abs(lx) > c.hx) return;
    if (Math.abs(uz) > 1e-9) { const i = 1 / uz, a = (-c.hz - lz) * i, b = (c.hz - lz) * i, lo = Math.min(a, b); if (lo > t0) { t0 = lo; ax = 2; sg = uz > 0 ? -1 : 1; } t1 = Math.min(t1, Math.max(a, b)); } else if (Math.abs(lz) > c.hz) return;
    if (t0 > t1) return;
    let sy = 0, sx = 0;
    if (c.k === 0) { if (Math.abs(dy) > 1e-9) { const i = 1 / dy, a = (c.bot - oy) * i, b = (c.top - oy) * i, lo = Math.min(a, b); if (lo > t0) { t0 = lo; ax = 1; sg = dy > 0 ? -1 : 1; } t1 = Math.min(t1, Math.max(a, b)); } else if (oy < c.bot || oy > c.top) return; }
    else {
      const m = (c.y1 - c.y0) / (2 * c.hx), den = dy - m * ux, num = c.y0 + (lx + c.hx) * m - oy; // y - plano <= 0
      if (Math.abs(den) > 1e-9) { const t = num / den; if (den < 0) { if (t > t0) { t0 = t; ax = 3; const l = Math.hypot(m, 1); sx = -m / l; sy = 1 / l; } } else t1 = Math.min(t1, t); } else if (num < 0) return;
      if (Math.abs(dy) > 1e-9) { const t = (c.bot - oy) / dy; if (dy > 0) { if (t > t0) { t0 = t; ax = 1; sg = -1; } } else t1 = Math.min(t1, t); } else if (oy < c.bot) return;
    }
    if (t0 > t1 || t0 < 0 || t0 >= H.t) return;
    H.t = t0; H.c = c; H.gnd = false;
    if (ax === 1) { H.nx = 0; H.ny = sg; H.nz = 0; } else if (ax === 3) { H.nx = sx * c.c; H.ny = sy; H.nz = -sx * c.s; } else { const nx = ax === 0 ? sg : 0, nz = ax === 2 ? sg : 0; H.nx = nx * c.c + nz * c.s; H.ny = 0; H.nz = -nx * c.s + nz * c.c; }
  }
  // Há linha de visão livre entre dois pontos?
  clear(ax, ay, az, bx, by, bz, see = true) { const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.sqrt(dx * dx + dy * dy + dz * dz); if (l < 0.01) return true; const h = this.ray(ax, ay, az, dx / l, dy / l, dz / l, l - 0.02, see); return h.t >= l - 0.03; }
}
