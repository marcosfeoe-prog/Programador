// Construtor da cidade: peças em coordenadas locais viram lotes por região
// (chunks) e, quando pedido, colisores com exatamente as mesmas medidas.
import * as THREE from 'three';
import { Batch, rbox, cyl, plane, mat4, surf, mk, crease, sph } from '../render/geo.js';
import { MAT } from '../render/toon.js';
import { PAT } from '../render/patterns.js';
import { TAU } from '../core/util.js';

export const CH = 36;
const TM = new THREE.Matrix4(), V = new THREE.Vector3();

// Atlas de letreiros: cada placa é ilustrada uma vez e reaproveitada.
export class SignAtlas {
  constructor(S) { this.S = S; this.k = S / 2048; this.cv = document.createElement('canvas'); this.cv.width = S; this.cv.height = S / 2; this.c = this.cv.getContext('2d'); this.c.scale(this.k, this.k); this.x = 0; this.y = 0; this.h = 0; this.m = new Map(); }
  get(key, w, h, draw) {
    let r = this.m.get(key); if (r) return r;
    if (this.x + w > 2048) { this.x = 0; this.y += this.h + 4; this.h = 0; }
    const c = this.c; c.save(); c.beginPath(); c.rect(this.x, this.y, w, h); c.clip(); c.translate(this.x, this.y); draw(c, w, h); c.restore();
    r = [(this.x + 2) / 2048, 1 - (this.y + h - 2) / 1024, (w - 4) / 2048, (h - 4) / 1024]; this.x += w + 4; this.h = Math.max(this.h, h); this.m.set(key, r);
    if (this.y + h > 1024) console.warn('atlas de placas cheio', key); return r;
  }
  text(t, o = {}) {
    const w = o.w || 384, h = o.h || 96;
    return this.get(t + JSON.stringify(o), w, h, (c) => {
      c.fillStyle = o.bg || '#ff5a5f'; c.fillRect(0, 0, w, h);
      if (o.dots) { c.fillStyle = o.dots; for (let y = 0; y < h + 12; y += 14) for (let x = (y / 14) % 2 ? 7 : 0; x < w + 8; x += 14) { c.beginPath(); c.arc(x, y, 3.2 * (1 - y / h * 0.6), 0, TAU); c.fill(); } }
      if (o.rays) { c.fillStyle = o.rays; for (let i = 0; i < 16; i++) { c.beginPath(); c.moveTo(w / 2, h / 2); c.arc(w / 2, h / 2, w, (i / 16) * TAU, ((i + 0.5) / 16) * TAU); c.fill(); } }
      if (o.border) { c.strokeStyle = o.border; c.lineWidth = 12; c.strokeRect(5, 5, w - 10, h - 10); }
      const L = t.split('\n'); let fs = o.fs || (h / L.length) * 0.72; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.font = `${fs}px "Titan One"`;
      const mw = Math.max(...L.map((s) => c.measureText(s).width)); if (mw > w * 0.9) { fs *= (w * 0.9) / mw; c.font = `${fs}px "Titan One"`; }
      L.forEach((s, i) => { const y = h / 2 + (i - (L.length - 1) / 2) * fs * 1.05 + fs * 0.04; c.strokeStyle = o.ink || '#1a1026'; c.lineWidth = fs * 0.24; if (o.ink !== 'none') { c.strokeText(s, w / 2, y + fs * 0.05); c.strokeText(s, w / 2, y); } c.fillStyle = o.fg || '#fff'; c.fillText(s, w / 2, y); });
      if (o.icon) o.icon(c, w, h);
    });
  }
  texture() { const t = new THREE.CanvasTexture(this.cv); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }
}

export class Builder {
  constructor(col, atlas) { this.col = col; this.atlas = atlas; this.ch = new Map(); this.sign = new Batch(); this.st = []; this.M = new THREE.Matrix4(); this.yaw = 0; this.L = 'm'; this.verts = 0; this.solid = true; }
  at(x, y, z, yaw, fn) { const m = this.M, yw = this.yaw; this.M = m.clone().multiply(mat4([x, y, z], yaw || 0, 1, TM)); this.yaw += yaw || 0; fn(this); this.M = m; this.yaw = yw; return this; }
  det(fn, l = 'd') { const p = this.L; this.L = l; fn(this); this.L = p; return this; }
  w(x, y, z) { return V.set(x, y, z).applyMatrix4(this.M); }
  acc(n) { const k = this.tag || '-'; (this.stat ||= {})[k] = (this.stat[k] || 0) + n; }
  batch(x, z) { const k = `${this.L}${Math.floor((x + 180) / CH)},${Math.floor((z + 180) / CH)}`; let b = this.ch.get(k); if (!b) { b = new Batch(); b.L = this.L; b.lod = this.L !== 'g'; this.ch.set(k, b); } return b; }
  // geometria livre
  g(geo, color, p, r = 0, s = 1, o = {}) {
    const m = mat4(p, r, s, new THREE.Matrix4()); const w = V.setFromMatrixPosition(TM.multiplyMatrices(this.M, m));
    this.batch(w.x, w.z).add(geo, color, { ...o, m }, this.M); this.verts += geo.attributes.position.count; this.acc(geo.attributes.position.count); return this;
  }
  // caixa apoiada em y; o.c=1 cria colisor
  b(x, y, z, w, h, d, color, o = {}) {
    this.g(o.r === undefined && !o.seg && (Math.min(w, h, d) < 0.21 || this.L === 'd') ? rbox(w, h, d, 0) : rbox(w, h, d, o.r ?? Math.min(0.06, w * 0.2, h * 0.2, d * 0.2), o.seg || 1), color, [x, y + h / 2, z], o.ry || 0, 1, o);
    if (o.c) this.cb(x, y, z, w, h, d, o.ry || 0, { cl: color, ...o.co }); return this;
  }
  cy(x, y, z, rt, rb, h, color, o = {}) { const R = Math.max(rt, rb); this.g(cyl(rt, rb, h, o.seg || (R < 0.12 ? 7 : R < 0.4 ? 10 : 14), o.r ?? (R < 0.2 ? 0 : Math.min(0.04, h * 0.2))), color, [x, y + h / 2, z], o.ry || 0, 1, o); if (o.c) this.cc(x, y, z, Math.max(rt, rb), h, { cl: color, ...o.co }); return this; }
  // só colisores
  cb(x, y, z, w, h, d, ry = 0, o) { const p = this.w(x, y + h / 2, z); return this.col.box(p.x, p.y, p.z, w, h, d, this.yaw + ry, o); }
  cc(x, y, z, r, h, o) { const p = this.w(x, y, z); return this.col.cyl(p.x, p.y, p.z, r, h, o); }
  cr(x, z, len, wid, y0, y1, ry = 0, bot = 0, o) { const p = this.w(x, 0, z); const oy = p.y; return this.col.ramp(p.x, p.z, len, wid, oy + y0, oy + y1, this.yaw + ry, oy + bot, o); }
  // placa com arte do atlas (frente +z)
  art(x, y, z, w, h, uv, ry = 0, o = {}) { const m = mat4([x, y, z], ry, 1, new THREE.Matrix4()); this.sign.add(plane(w, h), '#ffffff', { m, uvRect: uv, mat: MAT.MATTE, ...o }, this.M); return this; }
  board(x, y, z, w, h, text, o = {}, ry = 0) {
    this.at(x, y, z, ry, () => { this.b(0, -h / 2, 0, w + 0.24, h + 0.24, 0.16, o.frame || '#1a1026', { r: 0.07 }); this.art(0, 0.12, 0.092, w, h, this.atlas.text(text, { w: o.pw || Math.round(Math.min(512, 128 * w / h)), h: 128, ...o.a })); if (o.two) this.art(0, 0.12, -0.092, w, h, this.atlas.text(text, { w: o.pw || Math.round(Math.min(512, 128 * w / h)), h: 128, ...o.a }), Math.PI); }); return this;
  }

  // ---- arquitetura ----
  // Parede de (x0,z0) a (x1,z1), lado de fora em +z local. ops: [{u,w,y,h,k}] com u medido do centro.
  wall(x0, z0, x1, z1, y, h, t, color, ops = [], o = {}) {
    const L = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(-(z1 - z0), x1 - x0), inn = o.inner || '#fff1df', P = { pat: o.pat ?? PAT.STUCCO, uv: o.uv || 3 };
    this.at((x0 + x1) / 2, y, (z0 + z1) / 2, yaw, () => {
      const seg = (a, b, y0, y1) => { if (b - a < 0.02 || y1 - y0 < 0.02) return; const x = (a + b) / 2, w = b - a; this.b(x, y0, t * 0.18, w, y1 - y0, t * 0.64, color, { ...P, r: 0, shade: y0 < 0.1 ? [0.82, 1] : undefined }); this.b(x, y0, -t * 0.32, w, y1 - y0, t * 0.36, inn, { pat: o.ipat ?? PAT.WALLP, uv: 2.4, r: 0 }); this.cb(x, y0, 0, w, y1 - y0, t, 0, { cl: color }); };
      const S = ops.slice().sort((a, b) => a.u - b.u); let c = -L / 2;
      for (const q of S) {
        const a = q.u - q.w / 2, b = q.u + q.w / 2, qy = q.y || 0, qh = q.h || 2.3; seg(c, a, 0, h); seg(a, b, 0, qy); seg(a, b, qy + qh, h); c = b;
        const F = q.fc || o.trim || '#ffffff', f = 0.13;
        this.b(q.u, qy + qh - 0.02, 0, q.w + 2 * f, f + 0.04, t + 0.14, F); this.b(a - f / 2 + 0.02, qy, 0, f, qh, t + 0.12, F); this.b(b + f / 2 - 0.02, qy, 0, f, qh, t + 0.12, F);
        if (qy > 0) { this.b(q.u, qy - 0.1, 0.05, q.w + 0.44, 0.12, t + 0.3, F); }
        if (q.k === 'glass') { this.b(q.u, qy + 0.04, 0, q.w - 0.04, qh - 0.06, 0.05, '#a8ecff', { mat: MAT.GLASS, r: 0.01, uv: 1.4 }); this.cb(q.u, qy, 0, q.w, qh, 0.1, 0, { see: true, glass: true }); const n = Math.max(1, Math.round(q.w / 1.5)); for (let i = 1; i < n; i++) this.b(a + (q.w * i) / n, qy, 0, 0.08, qh, 0.12, F); }
        if (q.k === 'win') { this.b(q.u, qy + qh * 0.5 - 0.03, 0, q.w, 0.06, 0.09, F); this.b(q.u, qy, 0, 0.06, qh, 0.09, F); }
        if (q.k === 'door') { this.b(a + 0.03, qy, t * 0.5 + q.w * 0.42, 0.08, qh - 0.06, q.w * 0.86, q.dc || '#ff9c3a', { r: 0.03, pat: PAT.PLANK, uv: 1.1 }); }
        if (q.k === 'awn') this.awning(q.u, qy + qh + 0.35, t / 2, q.w + 0.7, 1.3, q.ac || '#ff5a5f');
      }
      seg(c, L / 2, 0, h);
      if (o.band) this.b(0, h - 0.3, t * 0.32, L + 0.12, 0.3, t * 0.7, o.band, { r: 0 });
      if (o.foot !== false) for (const [a, b] of gaps(S, L)) this.b((a + b) / 2, 0, t * 0.4, b - a, 0.38, t * 0.5, o.foot || '#b9a6c9', { pat: PAT.STONE, uv: 1.6, r: 0 });
    });
  }
  // Sala retangular (centro x,z). ops por lado: s,e,n,w
  room(x, z, w, d, h, t, color, ops = {}, o = {}) {
    const a = x - w / 2, b = x + w / 2, c = z - d / 2, e = z + d / 2, y = o.y || 0;
    this.wall(a, e, b, e, y, h, t, color, ops.s, o); this.wall(b, e, b, c, y, h, t, color, ops.e, o); this.wall(b, c, a, c, y, h, t, color, ops.n, o); this.wall(a, c, a, e, y, h, t, color, ops.w, o);
    for (const [px, pz] of [[a, c], [a, e], [b, c], [b, e]]) this.b(px, y, pz, t + 0.16, h, t + 0.16, o.trim || '#fff', { r: 0, c: 1 });
    return this;
  }
  // Laje: teto de baixo e piso de cima, com mureta opcional (gaps por lado)
  slab(x, y, z, w, d, t, color, o = {}) { this.b(x, y, z, w, t, d, color, { c: 1, r: 0.05, pat: o.pat ?? PAT.STONE, uv: o.uv || 2.4, ...o }); this.b(x, y - 0.03, z, w - 0.8, 0.04, d - 0.8, o.under || '#fff3e4', { pat: PAT.BRUSH, uv: 5, r: 0 }); return this; }
  parapet(x, y, z, w, d, h, color, open = {}, o = {}) {
    const side = (x0, z0, x1, z1, ops = []) => { const L = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(-(z1 - z0), x1 - x0); this.at((x0 + x1) / 2, y, (z0 + z1) / 2, yaw, () => { for (const [a, b] of gaps(ops.map((q) => ({ u: q[0], w: q[1] })), L)) { const l = b - a; if (l < 0.1) continue; this.b((a + b) / 2, 0, 0, l, h, 0.26, color, { c: 1, r: 0.05, pat: o.pat ?? PAT.STUCCO, uv: 3 }); this.b((a + b) / 2, h, 0, l + 0.08, 0.12, 0.4, o.cap || '#fff'); } }); };
    const a = x - w / 2 + 0.13, b = x + w / 2 - 0.13, c = z - d / 2 + 0.13, e = z + d / 2 - 0.13;
    side(a, e, b, e, open.s); side(b, e, b, c, open.e); side(b, c, a, c, open.n); side(a, c, a, e, open.w); return this;
  }
  // Escada: degraus desenhados e rampa invisível na colisão. Sobe em +x local.
  stairs(x, z, yaw, len, wid, y0, y1, color, o = {}) {
    this.at(x, 0, z, yaw, () => {
      const n = Math.round((y1 - y0) / 0.26), dx = len / n, dy = (y1 - y0) / n;
      for (let i = 0; i < n; i++) { const top = y0 + dy * (i + 1), bot = o.open ? top - 0.16 : y0; this.b(-len / 2 + dx * (i + 0.5), bot, 0, dx + 0.03, top - bot, wid, i % 2 ? color : o.c2 || color, { r: 0, pat: o.pat ?? PAT.BRUSH, uv: 2 }); }
      this.cr(0, 0, len, wid, y0 + 0.02, y1, 0, o.open ? y0 - 0.2 : y0);
      if (o.rail !== false) for (const s of o.sides || [-1, 1]) {
        const a = Math.atan2(y1 - y0, len), l = Math.hypot(len, y1 - y0); this.g(rbox(l + 0.2, 0.1, 0.1, 0), o.rc || '#fff', [0, (y0 + y1) / 2 + 0.95, s * (wid / 2 - 0.07)], [0, 0, a]);
        const m = Math.max(2, Math.round(len / 1.3)); for (let i = 0; i <= m; i++) { const px = -len / 2 + (len * i) / m, py = y0 + ((y1 - y0) * i) / m; this.b(px, py, s * (wid / 2 - 0.07), 0.08, 0.95, 0.08, o.rc || '#fff', { r: 0 }); }
      }
    });
    return this;
  }
  // Telhado curvo "de casinha": perfil côncavo com beiral arrebitado.
  roof(x, y, z, w, d, h, color, o = {}) {
    const ov = o.ov ?? 0.7, W = w / 2 + ov, D = d / 2 + ov, th = o.th || 0.22, kind = o.k || 'sweep';
    const prof = (u) => { const s = Math.abs(u), k = 1 - s; const q = kind === 'barrel' ? Math.sqrt(Math.max(0, 1 - s * s)) : kind === 'bell' ? 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, s * 1.04)) : k ** 1.55 + 0.10 * Math.max(0, s - 0.86) * 7; return q * h; };
    const n = o.n || 14, sag = o.sag ?? 0.05, wob = o.wob ?? 0.25;
    const top = surf((a, b) => { const u = a * 2 - 1, v = b * 2 - 1; return [u * W, prof(u) + th + wob * Math.abs(v) ** 3 * (0.4 + 0.6 * (1 - Math.abs(u))) - sag * (1 - v * v), v * D]; }, n, 6);
    const bot = surf((a, b) => { const u = 1 - a * 2, v = b * 2 - 1; return [u * W, prof(u) + wob * Math.abs(v) ** 3 * (0.4 + 0.6 * (1 - Math.abs(u))) - sag * (1 - v * v), v * D]; }, n, 4);
    const uv = (px, py, pz) => [pz / 3.2, (px > 0 ? px : -px) / -3.2];
    this.g(flipG(top), color, [x, y, z], o.ry || 0, 1, { pat: PAT.ROOF, uvFn: uv }); this.g(flipG(bot), o.under || '#c98a62', [x, y, z], o.ry || 0, 1, { pat: PAT.PLANK, uv: 2 });
    const edge = o.edge || '#fff';
    this.at(x, y, z, o.ry || 0, () => {
      for (const s of [-1, 1]) { const P = [], I = []; for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1, yy = prof(u) + wob * (0.4 + 0.6 * (1 - Math.abs(u))), e = 0.09; for (const [ey, ez] of [[-e, 0.02], [th + e, 0.02], [th + e, -0.12], [-e, -0.12]]) P.push(u * (W + 0.02), yy + ey, s * (D + ez)); } for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4); s > 0 ? I.push(a, a + 4, b, b, a + 4, b + 4) : I.push(a, b, a + 4, b, b + 4, a + 4); } this.g(crease(mk(P, null, I), 0.5), edge, [0, 0, 0]); }
      for (const s of [-1, 1]) this.b(s * W, prof(1) - 0.1, 0, 0.16, th + 0.14, D * 2 - 0.2, edge, { r: 0.05 });
      if (kind === 'sweep') this.g(cyl(0.16, 0.16, D * 2 - 0.1, 8, 0.05), edge, [0, h + th + 0.04, 0], [Math.PI / 2, 0, 0]);
      // empena (frente e fundo)
      if (o.gable !== false) for (const s of [-1, 1]) { const P = [], I = [], w2 = w / 2; for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1, px = u * w2; P.push(px, 0, 0, px, Math.max(0.02, prof((px / W)) + 0.04), 0); } for (let i = 0; i < n; i++) { const a = i * 2; s > 0 ? I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) : I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } this.g(mk(P, null, I), o.gc || '#fff1df', [0, 0, (s * d) / 2]  , 0, 1, { pat: o.gpat ?? PAT.PLANK, uv: 2.4 }); }
      // colisão: duas rampas
      const m = prof(0.5); this.cr(-W * 0.75, 0, W * 0.5, D * 2, prof(1), m + th, 0, prof(1) - 0.1, { nowalk: true }); this.cr(-W * 0.25, 0, W * 0.5, D * 2, m, h + th, 0, -0.05, { nowalk: true }); this.cr(W * 0.75, 0, W * 0.5, D * 2, prof(1), m + th, Math.PI, prof(1) - 0.1, { nowalk: true }); this.cr(W * 0.25, 0, W * 0.5, D * 2, m, h + th, Math.PI, -0.05, { nowalk: true });
    });
    return this;
  }
  awning(x, y, z, w, d, color, o = {}) {
    const n = Math.max(6, Math.round(w / 0.45) * 2), sc = 0.16;
    const top = surf((a, b) => { if (b > 0.86) { const k = (b - 0.86) / 0.14; const s = Math.abs(Math.sin(a * n * 0.5 * Math.PI)); return [(a - 0.5) * w, -0.54 - k * (0.12 + sc * s), d]; } const t = b / 0.86; return [(a - 0.5) * w, -t * t * 0.42 - t * 0.12, t * d]; }, n * 3, 6);
    const stripe = (px) => (Math.floor(((px + w / 2) / w) * n * 0.5 + 0.001) % 2 ? o.c2 || '#fff8ec' : color);
    this.g(dbl(flipG(top)), color, [x, y, z], 0, 1, { colorFn: stripe }); this.b(x, y - 0.06, z + 0.03, w + 0.1, 0.12, 0.12, '#fff'); return this;
  }
  // Janela aplicada em parede fechada (na frente +z)
  win(x, y, z, w, h, o = {}) {
    const F = o.f || '#fff'; this.b(x, y - 0.08, z, w + 0.26, h + 0.2, 0.16, F); this.b(x, y, z + 0.05, w, h, 0.1, o.glass || '#8fe0ff', { mat: o.lit ? MAT.GLOW : MAT.GLASS, uv: 1.6 });
    this.b(x, y, z + 0.09, 0.06, h, 0.07, F); this.b(x, y + h * 0.55, z + 0.09, w, 0.06, 0.07, F); this.b(x, y - 0.16, z + 0.1, w + 0.46, 0.13, 0.34, F);
    if (o.shut) for (const s of [-1, 1]) this.b(x + s * (w / 2 + 0.36), y - 0.02, z + 0.02, 0.44, h + 0.06, 0.1, o.shut, { pat: PAT.PLANK, uv: 0.8, ry: s * -0.12 });
    if (o.box) { this.b(x, y - 0.44, z + 0.3, w + 0.2, 0.3, 0.32, '#c4703f', { pat: PAT.PLANK, uv: 1, r: 0.05 }); this.flowers(x, y - 0.12, z + 0.3, w, 0.2, o.box); }
    if (o.arch) this.g(cyl(w / 2 + 0.2, w / 2 + 0.2, 0.14, 12, 0), F, [x, y + h + 0.02, z], [Math.PI / 2, 0, 0], [1, 1, 0.55]);
    return this;
  }
  flowers(x, y, z, w, d, seed = 1) { const n = Math.max(3, Math.round(w / 0.3)), C = ['#ff5a9d', '#ffd23f', '#ffffff', '#ff7a45', '#b06bff']; this.b(x, y - 0.1, z, w, 0.22, d + 0.16, '#3fb24f', { r: 0, mat: MAT.LEAF, pat: PAT.LEAF, uv: 0.8 }); for (let i = 0; i < n; i++) this.g(sph(0.1, 5, 3), C[(i * 7 + seed * 3) % 5], [x - w / 2 + (w * (i + 0.5)) / n, y + 0.13 + ((i * 5 + seed) % 3) * 0.03, z + (((i * 3 + seed) % 3) - 1) * d * 0.4], i, [1, 0.75, 1]); return this; }
}
function gaps(ops, L) { const S = ops.slice().sort((a, b) => a.u - b.u), out = []; let c = -L / 2; for (const q of S) { if ((q.y || 0) > 0) continue; const a = q.u - q.w / 2; if (a - c > 0.05) out.push([c, a]); c = q.u + q.w / 2; } if (L / 2 - c > 0.05) out.push([c, L / 2]); return out; }
// inverte o lado visível
export function flipG(g) { const n = g.attributes.normal, ix = g.index; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, a); } for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); return g; }
// duplica as faces para ver dos dois lados
export function dbl(g) { const p = g.attributes.position, n = g.attributes.normal, P = [...p.array], N = [...n.array], I = [...g.index.array], c = p.count; for (let i = 0; i < c; i++) { P.push(p.getX(i) - n.getX(i) * 0.02, p.getY(i) - n.getY(i) * 0.02, p.getZ(i) - n.getZ(i) * 0.02); N.push(-n.getX(i), -n.getY(i), -n.getZ(i)); } const m = I.length; for (let i = 0; i < m; i += 3) I.push(I[i] + c, I[i + 2] + c, I[i + 1] + c); return mk(P, N, I); }

for (const k of ['win', 'roof', 'stairs', 'flowers', 'awning', 'room', 'parapet', 'board', 'slab']) { const f = Builder.prototype[k]; Builder.prototype[k] = function (...a) { const t = this.tag; if (!t) this.tag = k; const r = f.apply(this, a); this.tag = t; return r; }; }
