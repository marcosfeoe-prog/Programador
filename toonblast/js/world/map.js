// Sunset Town: traçado completo da cidade (~180 x 150 m), três vias principais,
// atalhos, interiores, telhados e objetos interativos.
import * as THREE from 'three';
import { Colliders } from './collision.js';
import { Nav } from './nav.js';
import { Builder, SignAtlas, CH, flipG, dbl } from './build.js';
import { P } from './props.js';
import { DET, Batch, rbox, cyl, lathe, sph, torus, blob, surf, tube, plane, mk, ext } from '../render/geo.js';
import { toon, outline, MAT, U } from '../render/toon.js';
import { PAT } from '../render/patterns.js';
import { waterMat, jetMat, adMat, adAtlas } from './water.js';
import { TAU, rng, Spring, clamp, damp, smooth } from '../core/util.js';

const GL = MAT.GLOSS, GW = MAT.GLOW, LF = MAT.LEAF;
const POOL = { x0: 13, x1: 29, z0: 32.2, z1: 38.2 };
export const BOUND = { x0: -88, x1: 88, z0: -74, z1: 70.5 };
const S = 0.14; // altura da calçada

export class World {
  constructor(q, atlasSize = 2048) {
    this.q = q; this.col = new Colliders(); this.nav = new Nav(this.col); this.group = new THREE.Group(); this.atlas = new SignAtlas(atlasSize);
    this.crates = []; this.barrels = []; this.signs = []; this.boards = []; this.chunks = []; this.spawns = { blue: [], red: [] }; this.tops = []; this.t = 0;
    this.col.terrain = (x, z) => {
      if (z > 57) { const t = clamp((z - 57) / 17, 0, 1); return -1.6 * t * t * (3 - 2 * t); }
      if (x > POOL.x0 && x < POOL.x1 && z > POOL.z0 && z < POOL.z1) { const d = Math.min(x - POOL.x0, POOL.x1 - x, z - POOL.z0, POOL.z1 - z); return d < 0.8 ? -0.28 : d < 1.6 ? -0.68 : -1.05; }
      return 0;
    };
  }
  *build() { // cada etapa devolve o texto da tela de carregamento
    DET.k = [0.6, 0.8, 1, 1][this.q.i ?? 2]; const B = (this.B = new Builder(this.col, this.atlas));
    ground(B); yield ['Pavimentando ruas', 0.08];
    plaza(B, this); yield ['Ligando o chafariz', 0.14];
    market(B, this); yield ['Abastecendo o mercado', 0.24];
    burger(B, this); yield ['Fritando hambúrgueres', 0.32];
    icecream(B, this); yield ['Batendo sorvete', 0.4];
    hotel(B, this); yield ['Enchendo a piscina', 0.48];
    gas(B, this); yield ['Calibrando pneus', 0.54];
    west(B, this); yield ['Pintando as casas', 0.62];
    east(B, this); yield ['Ligando o fliperama', 0.7];
    northRow(B, this); yield ['Regando as plantas', 0.78];
    beach(B, this); yield ['Penteando a areia', 0.84];
    streets(B, this); yield ['Estacionando os carros', 0.88];
    this.bake(); DET.k = 1; yield ['Pendurando placas', 0.93];
    for (const v of this.nav.build((x, z) => x > BOUND.x0 && x < BOUND.x1 && z > BOUND.z0 && z < BOUND.z1)) yield ['Desenhando atalhos', 0.93 + v * 0.06];
    const s = [...this.spawns.blue, ...this.spawns.red].map((p) => [p[0], p[1], p[2]]); this.nav.flood(s);
    yield ['Tudo pronto', 1];
  }
  bake() {
    const { B, group, q } = this, main = (this.mat = toon({ pat: true })), line = (this.line = outline({ max: 0.045 }));
    const tex = this.atlas.texture(); this.signMat = toon({ map: tex, masked: true });
    for (const [, b] of B.ch) {
      if (!b.n) continue; const geo = b.build(), m = new THREE.Mesh(geo, main); m.castShadow = b.L !== 'g'; m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m);
      let o = null; if (b.L !== 'g') { const og = new THREE.BufferGeometry(); og.index = geo.index; og.attributes = geo.attributes; og.boundingSphere = geo.boundingSphere; og.boundingBox = geo.boundingBox; o = new THREE.Mesh(og, line); o.matrixAutoUpdate = false; group.add(o); }
      this.chunks.push({ m, o, L: b.L, box: geo.boundingBox, cut: geo.userData.cut });
    }
    const sg = new THREE.Mesh(B.sign.build(), this.signMat); sg.receiveShadow = true; group.add(sg);
    this.dyn(); this.B.ch.clear(); this.B.sign = null;
  }
  // Objetos interativos: caixas, barris, placas que balançam, telões.
  dyn() {
    const { group } = this, mm = (geo, n, mat, sh = true) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = sh; m.receiveShadow = true; m.frustumCulled = false; group.add(m); return m; };
    const T = PAT.PLANK, G = GL, C = new THREE.Color();
    // cada tipo tem um modelo de perto e outro simples, para longe
    const crate = (hi) => { const b = new Batch(), bx = hi ? rbox : (w, h, d) => new THREE.BoxGeometry(w, h, d); b.add(bx(0.98, 0.98, 0.98, 0.04), '#e0a35c', { pat: T, uv: 1.05 });
      for (const s of [-1, 1]) { for (const u of [-1, 1]) { b.add(bx(1.08, 0.16, 0.1, 0.02), '#b9733a', { p: [0, u * 0.46, s * 0.49], pat: T }); b.add(bx(0.16, 1.08, 0.1, 0.02), '#b9733a', { p: [u * 0.46, 0, s * 0.49], pat: T }); b.add(bx(0.1, 0.16, 1.08, 0.02), '#b9733a', { p: [s * 0.49, u * 0.46, 0], pat: T }); b.add(bx(0.1, 1.08, 0.16, 0.02), '#b9733a', { p: [s * 0.49, 0, u * 0.46], pat: T }); } b.add(bx(1.15, 0.15, 0.07, 0.02), '#c98548', { p: [0, 0, s * 0.49], r: [0, 0, 0.78], pat: T }); b.add(bx(0.07, 0.15, 1.15, 0.02), '#c98548', { p: [s * 0.49, 0, 0], r: [0.78, 0, 0], pat: T }); } return b.build(); };
    const barrel = (hi) => { const b = new Batch(), n = hi ? 18 : 9; b.add(lathe(hi ? [[0, -0.52], [0.36, -0.52], [0.38, -0.46], [0.36, -0.4], [0.395, -0.16], [0.42, -0.13], [0.395, -0.1], [0.395, 0.1], [0.42, 0.13], [0.395, 0.16], [0.36, 0.4], [0.38, 0.46], [0.36, 0.52], [0.3, 0.52], [0.29, 0.47], [0, 0.47]] : [[0, -0.52], [0.37, -0.52], [0.4, -0.13], [0.4, 0.13], [0.37, 0.52], [0.29, 0.48], [0, 0.47]], n), '#ffffff', { mat: G }); b.add(cyl(0.402, 0.402, 0.2, n, hi ? 0.01 : 0), '#e9e9f4', { colorFn: () => '#dcdce8' }); if (hi) { for (let i = 0; i < 5; i++) { const a = i * 1.256; b.add(sph(0.09, 8, 6), '#ffffff', { p: [Math.cos(a) * 0.36, 0.28 - (i % 3) * 0.1, Math.sin(a) * 0.36], s: [1, 1.7, 1], mat: G }); } b.add(cyl(0.07, 0.07, 0.06, 8), '#5a4a78', { p: [0.16, 0.5, 0] }); } return b.build(); };
    this.kits = [[crate, this.crates, 0.55], [barrel, this.barrels, 0.52]].map(([f, items, h]) => ({ items, h, lod: [true, false].map((hi) => { const g = f(hi), m = mm(g, items.length, this.mat), o = mm(g, items.length, this.line, false); o.instanceMatrix = m.instanceMatrix; return { m, o, n: 0 }; }) }));
    for (const o of this.barrels) { C.set(o.color).convertLinearToSRGB(); o.rgb = [C.r, C.g, C.b]; } for (const k of this.kits) for (const o of k.items) this.place(o);
    for (const { m } of this.kits[1].lod) m.setColorAt(0, C);
    for (const s of this.signs) { const geo = s.b.build(), g = new THREE.Group(); g.position.set(s.x, s.y, s.z); g.rotation.y = s.yaw; const i = new THREE.Group(); g.add(i); const m = new THREE.Mesh(geo, this.signMat), o = new THREE.Mesh(geo, this.line); m.castShadow = true; i.add(m, o); group.add(g); s.g = i; s.b = null; s.sp = new Spring(26, 1.6); s.sq = new Spring(260, 9); }
    const ads = adAtlas(this.q.btex); for (const s of this.boards) { const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), adMat(ads, s.i)); m.position.set(s.x, s.y, s.z); m.rotation.y = s.yaw; group.add(m); s.m = m; }
    for (const w of this.waters || []) group.add(w);
  }
  place(it, s = 1) { const Q = (this._q ||= new THREE.Quaternion()), V = (this._v ||= new THREE.Vector3()), K = (this._k ||= new THREE.Vector3()), E = (this._e ||= new THREE.Euler()), w = it.wob || 0, h = it.t === 'crate' ? 0.55 : 0.52; Q.setFromEuler(E.set(w * 0.12 * Math.sin(this.t * 40), it.yaw, w * 0.12 * Math.cos(this.t * 47))); (it.M ||= new THREE.Matrix4()).compose(V.set(it.x, it.y + h * s, it.z), Q, K.set(s * (1 + w * 0.12), s * (1 - w * 0.1), s * (1 + w * 0.12))); it.s = s; }
  // só o que aparece na tela vai para a placa de vídeo
  fill(cam, c) {
    const F = (this._f ||= new THREE.Frustum()), P = (this._p ||= new THREE.Matrix4()), S = (this._s ||= new THREE.Sphere(new THREE.Vector3(), 3)), near = [9, 16, 28, 45][this.q.i ?? 2] * (this.zoom || 1); if (c) F.setFromProjectionMatrix(P.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    for (const k of this.kits) { for (const l of k.lod) l.n = 0; for (const o of k.items) { if (o.s < 0.005) continue; if (c && !F.intersectsSphere((S.center.set(o.x, o.y + 0.5, o.z), S))) continue; const l = k.lod[Math.hypot(o.x - cam.x, o.z - cam.z) < near ? 0 : 1]; o.M.toArray(l.m.instanceMatrix.array, l.n * 16); if (o.rgb) l.m.instanceColor.array.set(o.rgb, l.n * 3); l.n++; }
      for (const l of k.lod) { l.m.count = l.o.count = l.n; l.m.visible = l.o.visible = l.n > 0; if (l.n) { l.m.instanceMatrix.needsUpdate = true; if (l.m.instanceColor) l.m.instanceColor.needsUpdate = true; } } }
  }
  addCrate(x, y, z, yaw = 0) { const o = { t: 'crate', x, y, z, yaw, hp: 60, on: true, i: this.crates.length, back: 0, wob: 0 }; o.col = this.col.box(x, y + 0.55, z, 1.08, 1.1, 1.08, yaw, { crate: o, cl: '#d99b57' }); this.crates.push(o); return o; }
  addBarrel(x, y, z, color) { const o = { t: 'barrel', x, y, z, yaw: x * 3, hp: 34, on: true, i: this.barrels.length, back: 0, wob: 0, color }; o.col = this.col.cyl(x, y, z, 0.42, 1.04, { barrel: o, cl: color }); this.barrels.push(o); return o; }
  setItem(o, on) { o.on = on; o.col.on = on; const c = o.t === 'crate'; this.place(o, on ? 1 : 0); if (on) { o.hp = c ? 60 : 34; o.grow = 0.0001; } }
  addSign(x, y, z, yaw, w, h, uv, frame) { const b = new Batch(); b.add(rbox(w + 0.18, h + 0.18, 0.1, 0.05), frame, { p: [0, -h / 2 - 0.35, 0], mat: GL }); b.add(plane(w, h), '#fff', { p: [0, -h / 2 - 0.35, 0.056], uvRect: uv, mat: 0 }); b.add(plane(w, h), '#fff', { p: [0, -h / 2 - 0.35, -0.056], r: Math.PI, uvRect: uv, mat: 0 }); for (const s of [-1, 1]) b.add(cyl(0.02, 0.02, 0.36, 6), '#4a3478', { p: [s * w * 0.36, -0.13, 0], mat: GL }); const o = { x, y, z, yaw, b, w, h }; o.col = this.col.box(x, y - h / 2 - 0.35, z, w, h, 0.14, yaw, { sign: o, pass: true, see: true, cl: frame }); this.signs.push(o); return o; }
  hitSign(s, dirx, dirz, k) { const f = dirx * Math.sin(s.yaw) + dirz * Math.cos(s.yaw); s.sp.kick(-Math.sign(f || 1) * k); s.sq.kick(k * 0.6); }
  update(dt, cam, near, view) {
    this.t += dt; const qi = this.q.i ?? 2, dD = [50, 80, 120, 175][qi], dL = [55, 95, 200, 600][qi], d1 = [12, 26, 46, 80][qi], d2 = [34, 64, 105, 190][qi], oz = [0.55, 0.75, 1, 1][qi];
    for (const c of this.chunks) { const b = c.box, dx = Math.max(b.min.x - cam.x, 0, cam.x - b.max.x), dz = Math.max(b.min.z - cam.z, 0, cam.z - b.max.z), d = Math.hypot(dx, dz) / (this.zoom || 1); if (c.cut) { const k = c.cut[d < d1 ? 0 : d < d2 ? 1 : 2], g = c.m.geometry; if (g.drawRange.count !== k) g.setDrawRange(0, k); if (c.o) { const u = c.cut[d < d1 * oz ? 0 : d < d2 * oz ? 1 : 2]; if (c.o.geometry.drawRange.count !== u) c.o.geometry.setDrawRange(0, u); } }
      if (c.L === 'd') { c.m.visible = d < dD; c.m.castShadow = d < 30; if (c.o) c.o.visible = d < dD * 0.6; } else if (c.o) c.o.visible = d < dL; }
    for (const s of this.signs) { if (Math.abs(s.sp.v) + Math.abs(s.sp.x) + Math.abs(s.sq.x) > 0.002) { s.sp.step(dt); s.sq.step(dt); } s.g.rotation.x = s.sp.x + Math.sin(this.t * 1.3 + s.x) * 0.03; const k = 1 + s.sq.x * 0.05; s.g.scale.set(k, 1 / Math.max(0.5, k), 1); }
    for (const a of [this.crates, this.barrels]) for (const o of a) {
      if (!o.on) { if ((o.back -= dt) <= 0 && !(near && near(o))) this.setItem(o, true); continue; }
      if (o.grow) { o.grow += dt * 2.6; const k = Math.min(1, o.grow), e = 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; this.place(o, Math.max(0.01, e)); if (k >= 1) o.grow = 0; }
      else if (o.wob > 0) { o.wob = Math.max(0, o.wob - dt * 4); this.place(o); }
    }
    this.fill(cam, view);
  }
  dispose() { this.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
}

const flat = (B, x0, z0, x1, z1, y, col, pat, uv, o = {}) => { // piso recortado em ladrilhos de 12 m para os lotes ficarem locais
  const nx = Math.max(1, Math.ceil((x1 - x0) / 14)), nz = Math.max(1, Math.ceil((z1 - z0) / 14));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const w = (x1 - x0) / nx, d = (z1 - z0) / nz, cx = x0 + w * (i + 0.5), cz = z0 + d * (j + 0.5); B.g(FL(w, d), col, [cx, y, cz], 0, 1, { pat, uvFn: (px, py, pz) => [(px + cx) / uv, (pz + cz) / uv], ...o }); }
};
const FL = (w, d) => mk([-w / 2, 0, -d / 2, w / 2, 0, -d / 2, -w / 2, 0, d / 2, w / 2, 0, d / 2], [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], [0, 2, 1, 1, 2, 3]);
// quarteirão: calçada com meio-fio e colisão
function block(B, x0, z0, x1, z1, col = '#efd9c3', pat = PAT.SIDEWALK, uv = 3.2) {
  B.det(() => flat(B, x0, z0, x1, z1, S, col, pat, uv), 'g'); B.cb((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, S, z1 - z0, 0, { cl: col });
  const e = (cx, cz, w, d) => B.b(cx, -0.02, cz, w, S + 0.035, d, '#fff3e2', { r: 0.03 }); e((x0 + x1) / 2, z0 + 0.12, x1 - x0, 0.26); e((x0 + x1) / 2, z1 - 0.12, x1 - x0, 0.26); e(x0 + 0.12, (z0 + z1) / 2, 0.26, z1 - z0); e(x1 - 0.12, (z0 + z1) / 2, 0.26, z1 - z0);
}
const lawn = (B, x0, z0, x1, z1, col = '#6fd15e') => B.det(() => flat(B, x0, z0, x1, z1, S + 0.015, col, PAT.GRASS, 3.4), 'g');

function ground(B) {
  const A = '#8f86b8', road = (x0, z0, x1, z1) => B.det(() => flat(B, x0, z0, x1, z1, 0, A, PAT.ASPHALT, 5), 'g');
  road(-90, -52, 90, 7.0); road(-90, 7, 5, 49.2); road(41, 7, 90, 49.2); road(5, 7, 41, 7.1); road(5, 41, 41, 49.2);
  road(-90, -76, 90, -52);
  for (const [a, b, c, d] of [[-77, -42, -49.5, -7], [-40.5, -42, -5, -7], [5, -42, 40.5, -7], [49.5, -42, 77, -7], [-77, 7, -49.5, 41], [-40.5, 7, -5, 41], [49.5, 7, 77, 41]]) block(B, a, b, c, d);
  // quarteirão da piscina, em quatro pedaços ao redor da água
  const { x0, x1, z0, z1 } = POOL; block(B, 5, 7, 40.5, z0); block(B, 5, z1, 40.5, 41); block(B, 5, z0, x0, z1); block(B, x1, z0, 40.5, z1);
  block(B, -90, -76, 90, -50.5, '#e9cfd6');
  B.det(() => flat(B, -90, 49, 90, 57, S, '#e8b27a', PAT.PLANK, 2.6), 'g'); B.cb(0, 0, 53, 180, S, 8, 0, { cl: '#e8b27a' }); B.b(0, -0.05, 49.1, 180, S + 0.08, 0.28, '#fff3e2'); B.b(0, -0.05, 57, 180, S + 0.06, 0.3, '#c98548', { pat: PAT.PLANK });
  // areia com o declive do terreno
  const sand = (px, pz) => { const t = clamp((pz - 57) / 17, 0, 1); return pz > 80 ? -3 : -1.6 * t * t * (3 - 2 * t); };
  B.det(() => { for (let i = 0; i < 10; i++) { const cx = -108 + i * 24; B.g(flipG(surf((a, b) => { const px = (a - 0.5) * 24, pz = b * 26; return [px, sand(0, 57 + pz), pz]; }, 4, 12)), '#ffdf9c', [cx, 0, 57], 0, 1, { pat: PAT.SAND, uv: 4 }); } }, 'g');
  // faixas pintadas
  B.det(() => {
    const dash = (x, z, w, d) => B.g(FL(w, d), '#fff4d6', [x, 0.02, z], 0, 1, { pat: PAT.BRUSH });
    for (let x = -84; x <= 84; x += 6) { if (Math.abs(x) > 18) dash(x, 0, 2.6, 0.24); if (Math.abs(Math.abs(x) - 45) > 5) { dash(x, -46.2, 2.6, 0.22); dash(x, 45, 2.6, 0.22); } }
    for (const cx of [-45, 0, 45]) for (let z = -39; z <= 39; z += 6) if (Math.abs(z) > 18) dash(cx, z, 0.22, 2.6);
    const zeb = (x, z, w, d, n, h) => { for (let i = 0; i < n; i++) h ? dash(x + (i - (n - 1) / 2) * 1.1, z, 0.6, d) : dash(x, z + (i - (n - 1) / 2) * 1.1, w, 0.6); };
    for (const cx of [-45, 45]) { zeb(cx - 6.4, 0, 2.4, 0, 11, 0); zeb(cx + 6.4, 0, 2.4, 0, 11, 0); zeb(cx, -8.6, 0, 2.4, 7, 1); zeb(cx, 8.6, 0, 2.4, 7, 1); zeb(cx, -40, 0, 2.4, 7, 1); zeb(cx, 39.6, 0, 2.4, 7, 1); } zeb(0, -40, 0, 2.4, 8, 1); zeb(0, 39.6, 0, 2.4, 8, 1);
  }, 'g');
}

function plaza(B, W) {
  B.det(() => { const n = 48, P0 = [0, 0, 0], N0 = [0, 1, 0], I = []; for (let i = 0; i <= n; i++) { const a = (i / n) * TAU; P0.push(Math.cos(a) * 17, 0, Math.sin(a) * 17); N0.push(0, 1, 0); if (i) I.push(0, i + 1, i); } B.g(mk(P0, N0, I), '#ffd9b0', [0, S + 0.02, 0], 0, 1, { pat: PAT.STONE, uv: 3 });
    for (const [r, c, w] of [[15.6, '#ff8a6b', 0.5], [9.6, '#3fc9c0', 0.5]]) B.g(flipG(surf((a, b) => [Math.cos(a * TAU) * (r + (b - 0.5) * w), 0, Math.sin(a * TAU) * (r + (b - 0.5) * w)], 48, 1)), c, [0, S + 0.035, 0], 0, 1, { pat: PAT.STONE, uv: 1.4 });
  }, 'g');
  B.col.cyl(0, 0, 0, 17, S, { cl: '#ffd9b0' }); B.g(torus(17, 0.09, 64, 6), '#fff3e2', [0, S - 0.02, 0], [Math.PI / 2, 0, 0]);
  // chafariz de três andares com golfinhos
  B.at(0, S, 0, 0, () => {
    B.g(lathe([[5.0, 0], [5.0, 0.62], [4.9, 0.74], [4.45, 0.74], [4.35, 0.62], [4.35, 0.1], [0, 0.1]], 40), '#ffb48f', [0, 0, 0], 0, 1, { pat: PAT.STONE, uv: 1.8 }); B.g(torus(4.7, 0.13, 40, 8), '#fff3e2', [0, 0.76, 0], [Math.PI / 2, 0, 0]);
    B.g(lathe([[0, 3.0], [0.5, 2.9], [0.5, 2.0], [0.62, 1.7], [0.9, 1.5], [0.55, 1.2], [0.6, 0.6], [1.2, 0.1]].reverse(), 18), '#ff9d7a', [0, 0, 0], 0, 1, { pat: PAT.STUCCO, uv: 2 });
    B.g(lathe([[0.3, 1.42], [1.4, 1.5], [2.15, 1.82], [2.2, 1.95], [2.05, 1.95], [1.9, 1.86], [0, 1.8]], 28), '#fff3e2', [0, 0, 0], 0, 1, { mat: GL }); B.g(lathe([[0.2, 2.8], [0.8, 2.86], [1.15, 3.05], [1.18, 3.15], [1.06, 3.15], [0.9, 3.05], [0, 3.02]], 22), '#fff3e2', [0, 0, 0], 0, 1, { mat: GL });
    B.g(lathe([[0, 4.1], [0.16, 3.95], [0.3, 3.6], [0.2, 3.3], [0.34, 3.0]].reverse(), 14), '#ffd23f', [0, 0, 0], 0, 1, { mat: GL });
    for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; B.at(Math.cos(a) * 3.1, 0.35, Math.sin(a) * 3.1, -a, () => { B.g(tube([[0.7, -0.1, 0], [0.75, 0.6, 0], [0.35, 1.15, 0], [-0.35, 1.2, 0], [-0.8, 0.8, 0]], (t) => 0.1 + 0.24 * Math.sin(Math.min(1, t * 1.02 + 0.08) * Math.PI) ** 0.7, 16, 10), '#3fc9d8', [0, 0, 0], 0, 1, { mat: GL }); B.g(cyl(0, 0.2, 0.5, 8), '#2aa9bd', [0.1, 1.5, 0], [0, 0, 0.4], [1, 1, 0.35], { mat: GL }); B.g(sph(0.05, 8, 6), '#1a1026', [-0.55, 1.12, 0.2]); B.g(sph(0.05, 8, 6), '#1a1026', [-0.55, 1.12, -0.2]); }); }
    for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; B.cb(Math.cos(a) * 4.7, 0, Math.sin(a) * 4.7, 0.62, 0.76, 1.56, -a, { cl: '#ffb48f' }); } B.cc(0, 0, 0, 1.0, 3.1, { cl: '#fff3e2' }); B.cc(0, 1.5, 0, 2.1, 0.45, { cl: '#fff3e2', pass: true });
  });
  const wat = (r, y) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 36), waterMat({ k: 1.6, foam: r })); m.rotation.x = -Math.PI / 2; m.position.set(0, S + y, 0); (W.waters ||= []).push(m); }; wat(4.4, 0.52); wat(1.95, 1.9); wat(1.08, 3.1);
  const jets = []; const jet = (r0, y0, r1, y1, n, w, h, ph = 0) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + ph; jets.push([a, r0, y0, r1, y1, w, h]); } }; jet(1.15, 3.12, 2.0, 1.95, 10, 0.2, 0.15); jet(2.18, 1.93, 3.0, 0.52, 14, 0.24, 0.12, 0.2); jet(0.05, 4.05, 0.95, 3.1, 6, 0.12, 0.55); for (let i = 0; i < 4; i++) { jets.push([i * 1.571 + 0.785, 2.35, 1.15 + 0.35, 1.2, 1.95, 0.14, 0.7]); }
  const PJ = [], UJ = [], IJ = []; for (const [a, r0, y0, r1, y1, w, h] of jets) { const n = 8, b = PJ.length / 3, tx = -Math.sin(a), tz = Math.cos(a); for (let i = 0; i <= n; i++) { const t = i / n, r = r0 + (r1 - r0) * t, y = y0 + (y1 - y0) * t * t + h * 4 * t * (1 - t) * (h > 0.4 ? 0.7 : 0.3), ww = w * (0.6 + t * 0.7); for (const s of [-1, 1]) { PJ.push(Math.cos(a) * r + tx * ww * s, y, Math.sin(a) * r + tz * ww * s); UJ.push(s * 0.5 + 0.5, t); } } for (let i = 0; i < n; i++) { const k = b + i * 2; IJ.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const jm = new THREE.Mesh(mk(PJ, null, IJ, UJ), jetMat()); jm.position.y = S; W.waters.push(jm); W.fountain = { x: 0, y: S, z: 0 };
  // bancos, canteiros e barracas ao redor (cobertura)
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; P.planter(B, Math.cos(a) * 8.3, Math.sin(a) * 8.3, 2.6, 1, -a + 1.571, S, ['#ff6b5e', '#8b5cf6', '#2fb9a8', '#ffb02e'][i]); P.palm(B, Math.cos(a) * 13.4, Math.sin(a) * 13.4, 6.4 + (i % 2), i + 3, S); P.bench(B, Math.cos(a + 0.36) * 12, Math.sin(a + 0.36) * 12, -a - 0.36 - 1.571, S, ['#ff8a3d', '#3fc9c0', '#ff6cb8', '#8b5cf6'][i]); }
  P.kiosk(B, -13.2, -4.6, 1.05, '#ff5a5f', 'PIPOCA', S); P.kiosk(B, 13.2, 4.6, -2.1, '#2f9bff', 'SUCOS', S); P.cart(B, 11.4, -6.6, 0.7, S); P.cart(B, -11.4, 6.6, 3.8, S);
  for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.39; P.lamp(B, Math.cos(a) * 15.9, Math.sin(a) * 15.9, -a + Math.PI, S, 4.6); } B.det(() => { for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.39, b = a + 0.785; P.flags(B, Math.cos(a) * 15.9, 5, Math.sin(a) * 15.9, Math.cos(b) * 15.9, 5, Math.sin(b) * 15.9, 14, 0.9); } });
  P.hydrant(B, 16.2, -1.8, S); P.mailbox(B, -16, 2.6, 1.6, S); P.trash(B, 9.4, 11.3, S); P.trash(B, -9.4, -11.3, S, '#ff8a3d');
  for (const [x, z] of [[6.4, -9.4], [-6.6, 9.8], [-7.3, 10.6]]) W.addCrate(x, S, z, x); W.addBarrel(7.6, S, -8.9, '#ff4fa3'); W.addBarrel(-8.6, S, 9.6, '#37d7ff');
}

// Caixa d'água / luzes de teto internas simples
const ceilLamp = (B, x, y, z, c = '#fff2b8') => { B.cy(x, y - 0.3, z, 0.03, 0.03, 0.3, '#4a3478', { seg: 6 }); B.g(lathe([[0, 0.2], [0.1, 0.18], [0.42, 0], [0, 0]], 14), '#ff8a3d', [x, y - 0.55, z]); B.g(sph(0.14, 10, 8), c, [x, y - 0.56, z], 0, 1, { mat: GW }); };

function market(B, W) {
  const X = -23, Z = -29, w = 28, d = 18, h = 4.6; // x -37..-9, z -38..-20
  B.at(X, S, Z, 0, () => {
    B.room(0, 0, w, d, h, 0.34, '#fff0d8', {
      s: [{ u: -9.4, w: 5.4, y: 0.9, h: 2.4, k: 'glass' }, { u: -1.4, w: 3.6, h: 2.8, k: 'awn', ac: '#ff5a5f' }, { u: 5, w: 5, y: 0.9, h: 2.4, k: 'glass' }, { u: 10.9, w: 3, y: 0.9, h: 2.4, k: 'glass' }],
      e: [{ u: -3.6, w: 2.2, h: 2.5, k: 'awn', ac: '#2fb9a8' }, { u: 3.6, w: 3, y: 1.1, h: 1.8, k: 'glass' }],
      n: [{ u: 7, w: 2.2, h: 2.5, k: 'door', dc: '#2f8bff' }, { u: -4, w: 2.4, y: 1.7, h: 1.2, k: 'win' }], w: [{ u: 6.2, w: 2.2, h: 2.5 }],
    }, { trim: '#ff5a5f', band: '#ff5a5f', inner: '#e4f7ff', foot: '#c5a4d6' });
    B.det(() => flat(B, -w / 2, -d / 2, w / 2, d / 2, 0.02, '#ffd98a', PAT.CHECK, 2), 'g');
    B.slab(0, h, 0, w + 0.5, d + 0.5, 0.3, '#f3dcc8', { uv: 3 }); B.parapet(0, h + 0.3, 0, w + 0.5, d + 0.5, 0.85, '#ff7a6b', { e: [[1.0, 2.6]], w: [[-4.75, 1.7]] });
    for (let i = 0; i < 4; i++) P.shelf(B, -8.8 + i * 4.1, -1.4, Math.PI / 2, 7, 0, i + 1); P.fridge(B, -13.2, -4.4, Math.PI / 2, 0, 5); P.fridge(B, 0, -8.3, 0, 0, 5); P.fridge(B, 11.4, -8.3, 0, 0, 2.6, '#fff0d8');
    for (let i = 0; i < 3; i++) { const u = -7.6 + i * 3.0 + (i > 1 ? 5.6 : 0); B.at(u, 0, 5.2, 0, () => { P.counter(B, 0, 0, Math.PI / 2, 2.4, ['#2f8bff', '#ff8a3d', '#58c95c'][i]); B.b(0, 1.05, -0.5, 0.4, 0.34, 0.3, '#3d2a63', { mat: GL }); B.cy(0.32, 1.0, 0.9, 0.03, 0.03, 1.1, '#fff', { seg: 6 }); B.cy(0.32, 2.05, 0.9, 0.2, 0.2, 0.26, '#ffd23f', { mat: GW }); }); }
    for (const [u, v] of [[9.6, 0.4], [9.6, 3.4]]) { B.b(u, 0, v, 2.2, 0.75, 1.5, '#c98548', { c: 1, pat: PAT.PLANK, uv: 1.2 }); const C = v < 1 ? ['#ff5a45', '#ff8a3d'] : ['#58c95c', '#ffd23f']; for (let i = 0; i < 18; i++) B.det(() => B.g(sph(0.17, 7, 5), C[i % 2], [u - 0.85 + (i % 6) * 0.34, 0.84 + ((i * 7) % 3) * 0.05, v - 0.48 + Math.floor(i / 6) * 0.46], i, 1, { mat: GL })); }
    for (const u of [-8, 0, 8]) for (const v of [-4, 4]) ceilLamp(B, u, h, v);
    // telhado: letreiro com tomate gigante, exaustores e claraboia
    B.at(0, h + 0.3, 0, 0, () => {
      B.board(-1.4, 2.6, 8.7, 11, 1.7, 'MERCADÃO DO SOL', { a: { bg: '#ff5a5f', dots: 'rgba(255,220,80,.45)', fg: '#fff6d8' }, pw: 512, two: 1, frame: '#ffd23f' }); for (const s of [-1, 1]) B.b(-1.4 + s * 4.6, 0, 8.5, 0.2, 2, 0.2, '#4a3478', { c: 1 });
      B.g(blob(1.5, 2, 0.08, 2), '#ff3d3d', [7.6, 1.6, 6.6], 0, [1.15, 0.95, 1.15], { mat: GL }); for (let i = 0; i < 5; i++) B.g(cyl(0.02, 0.24, 0.9, 6), '#3fb457', [7.6 + Math.cos(i * 1.256) * 0.42, 3.0, 6.6 + Math.sin(i * 1.256) * 0.42], [Math.sin(i * 1.256) * 1.2, 0, -Math.cos(i * 1.256) * 1.2], [1, 1, 0.5]); B.cy(7.6, 2.9, 6.6, 0.1, 0.13, 0.6, '#2f8a45', { seg: 8 }); B.cc(7.6, 0, 6.6, 1.5, 3);
      P.ac(B, -8, -3, 0); P.ac(B, 2.6, -4.6, 0, 1.57); P.ac(B, 9, -3.4, 0, 0.3); B.b(-3, 0, 1.6, 3.4, 0.7, 2.2, '#fff', { c: 1 }); B.b(-3, 0.66, 1.6, 3.1, 0.12, 1.9, '#9fe8ff', { mat: MAT.GLASS }); B.b(4.6, 0, 1.4, 2.4, 1.0, 0.5, '#ffd23f', { c: 1, pat: PAT.PLANK });
      P.umbrella(B, -10.8, 3.8, '#2f9bff'); P.lounger(B, -10, 5, 0.3); W.addCrate(X + 11.2, S + h + 0.3, Z + 5.4, 0.3); W.addBarrel(X + 12.2, S + h + 0.3, Z - 6.4, '#ffd23f');
    });
    // escada externa a oeste
    B.stairs(-15.3, -0.2, Math.PI / 2, 7.2, 1.9, 0, h + 0.3, '#ff9d7a', { c2: '#ffb48f', sides: [-1] }); B.b(-15.3, h, -4.75, 2.1, 0.3, 1.95, '#ffb48f', { c: 1 }); B.b(-15.3, h * 0.0, -5.6, 1.9, h, 0.3, '#ff9d7a', { c: 1, pat: PAT.STUCCO, uv: 2 }); B.b(-16.25, h + 0.3, -4.75, 0.12, 0.9, 1.9, '#fff', { c: 1 }); B.b(-15.3, h + 0.3, -5.65, 1.9, 0.9, 0.12, '#fff', { c: 1 });
  });
  // passarela de corda para o anexo da hamburgueria
  const y = S + h + 0.3, n = 26, L = 14.6; B.at(-1.7, 0, -30, 0, () => { for (let i = 0; i < n; i++) { const t = i / (n - 1), u = (t - 0.5) * L, sg = 0.34 * Math.sin(t * Math.PI); B.b(u, y - 0.12 - sg, 0, L / n - 0.05, 0.1, 2.3, i % 2 ? '#d99b57' : '#c98548', { pat: PAT.PLANK, uv: 1.4 }); } const k = 6; for (let i = 0; i < k; i++) { const t0 = i / k, t1 = (i + 1) / k, a = y - 0.02 - 0.34 * Math.sin(t0 * Math.PI), b = y - 0.02 - 0.34 * Math.sin(t1 * Math.PI); B.cr((((t0 + t1) / 2) - 0.5) * L, 0, L / k + 0.02, 2.3, a, b, 0, Math.min(a, b) - 0.14); } for (const s of [-1, 1]) { for (const hh of [0.5, 1.0]) B.g(tube([[-L / 2, y + hh, s * 1.12], [0, y + hh - 0.36, s * 1.12], [L / 2, y + hh, s * 1.12]], 0.035, 12, 5), '#fff3df', [0, 0, 0]); for (let i = 0; i <= 8; i++) { const t = i / 8; B.b((t - 0.5) * L, y - 0.1 - 0.34 * Math.sin(t * Math.PI), s * 1.12, 0.06, 1.1, 0.06, '#c98548'); } B.cb(0, y - 0.4, s * 1.18, L, 1.4, 0.08, 0, { ghost: true, see: true }); } });
  // fachada: carrinhos, caixas e estacionamento
  for (let i = 0; i < 3; i++) B.at(-30.5 + i * 0.55, S, -18.6, 0.1, () => { B.b(0, 0.4, 0, 0.5, 0.42, 0.8, '#cfd9ee', { mat: MAT.METAL, pat: PAT.CHECK, uv: 0.3 }); B.b(0, 0.9, -0.5, 0.55, 0.06, 0.06, '#ff5a5f'); for (const a of [-1, 1]) for (const b of [-1, 1]) B.g(cyl(0.07, 0.07, 0.05, 8), '#2b2238', [a * 0.2, 0.07, b * 0.3], [0, 0, 1.57]); }); B.cb(-29.9, S, -18.6, 1.9, 0.95, 1);
  P.car(B, -35, -12.6, 1.4, '#ffb02e', 'pickup', S); P.car(B, -28.6, -12.4, 1.65, '#8b5cf6', 'fusca', S); P.planter(B, -19.6, -13, 3, 1, 0, S); P.vending(B, -13.2, -19.2, 0, '#ff4646', S); P.vending(B, -14.4, -19.2, 0, '#2f8bff', S); P.tree(B, -38.6, -9.4, 1.1, 2, S); P.bush(B, -38.8, -19, 1, 3, S, '#ff5a9d');
  W.addCrate(-8, S, -35.6, 0.1); W.addCrate(-7.8, S, -34.3, 0.5); W.addCrate(-7.9, S + 1.1, -35, 0.3); W.addCrate(-20, S, -39.6, 0.2); W.addBarrel(-24, S, -39.8, '#58ff6a'); W.addCrate(-38.8, S, -36, 0);
}

function burger(B, W) {
  const X = 25, Z = -26, R = 9.6, h = 3.1;
  B.at(X, S, Z, 0, () => {
    const n = 28, door = [6, 7, 8, 20, 21, 27, 0], winS = [3, 4, 10, 11, 17, 18, 24, 25]; // segmentos: 0 = leste, 7 = sul, 21 = norte
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * TAU, cx = Math.cos(a) * R, cz = Math.sin(a) * R, ry = -a + Math.PI / 2, w = 2 * R * Math.tan(Math.PI / n) + 0.06, col = '#e9994a', isD = door.includes(i), isW = winS.includes(i);
      const pc = (y0, y1) => { B.g(rbox(w, y1 - y0, 0.42, 0.05), col, [cx, (y0 + y1) / 2, cz], ry, 1, { pat: PAT.SESAME, uv: 3 }); B.cb(cx, y0, cz, w, y1 - y0, 0.42, ry, { cl: col }); };
      if (isD) pc(2.55, h); else if (isW) { pc(0, 1); pc(2.4, h); B.b(cx, 1, cz, w, 1.4, 0.06, '#a8ecff', { ry, mat: MAT.GLASS, r: 0.01 }); B.cb(cx, 1, cz, w, 1.4, 0.1, ry, { see: true, glass: true }); B.b(cx, 0.94, cz, w, 0.12, 0.6, '#fff3df', { ry }); } else pc(0, h);
    }
    for (const [a0, a1] of [[6, 9], [20, 22], [27, 29]]) for (const i of [a0, a1]) { const a = (i / n) * TAU; B.cy(Math.cos(a) * R, 0, Math.sin(a) * R, 0.26, 0.26, 2.6, '#ff5a5f', { c: 1, mat: GL }); }
    // recheio: alface, carne, queijo, tomate e pão
    B.g(dbl(flipG(surf((a, b) => { const t = a * TAU, r = 8.6 + b * (2.7 + 0.22 * Math.sin(t * 19)); return [Math.cos(t) * r, 0.42 + 0.26 * Math.sin(t * 16 + b * 2) * b - b * b * 0.5, Math.sin(t) * r]; }, 110, 4))), '#6ddc4f', [0, h, 0], 0, 1, { pat: PAT.LEAF, uv: 2 });
    B.g(lathe([[8, 0], [10.3, 0], [10.75, 0.25], [10.75, 0.85], [10.3, 1.1], [0, 1.1]], 44), '#8a4a2c', [0, h + 0.45, 0], 0, 1, { pat: PAT.DIRT, uv: 1.6 });
    B.g(flipG(surf((a, b) => { const t = a * TAU, sq = 1 / Math.max(Math.abs(Math.cos(t + 0.4)), Math.abs(Math.sin(t + 0.4))), e = 9.6 * Math.min(1.26, sq), r = b < 0.6 ? (b / 0.6) * Math.min(e, 10.7) : Math.min(e, 10.7) + 0.12; const over = Math.max(0, e - 10.6); return [Math.cos(t) * r, 0.12 - (b > 0.6 ? ((b - 0.6) / 0.4) * (0.16 + over * 0.95) : 0), Math.sin(t) * r]; }, 72, 8)), '#ffc629', [0, h + 1.62, 0], 0, 1, { mat: GL });
    for (let i = 0; i < 7; i++) { const a = i * 0.9; B.g(cyl(2.9, 2.9, 0.34, 20, 0.1), '#ff4a3d', [Math.cos(a) * 7.3, h + 1.95, Math.sin(a) * 7.3], 0, 1, { mat: GL }); }
    B.g(lathe([[0, 5.3], [3, 5.15], [6, 4.45], [8.4, 3.1], [9.9, 1.5], [10.3, 0.5], [10.1, 0.1], [9.4, 0], [0, 0]].reverse(), 44, 0.3), '#f0a04b', [0, h + 2.15, 0], 0, 1, { pat: PAT.SESAME, uv: 4, shade: [0.82, 1.08], mat: GL });
    const r = rng(8); for (let i = 0; i < 46; i++) { const a = i * 2.39996, q = Math.sqrt((i + 0.6) / 46) * 7.6, y = 5.35 * Math.sqrt(Math.max(0.02, 1 - (q / 10.4) ** 2.3)); B.g(sph(0.26, 8, 6), '#fff0c4', [Math.cos(a) * q, h + 2.13 + y * 0.985, Math.sin(a) * q], r() * 6, [1.5, 0.55, 0.9], { mat: GL }); }
    B.cc(0, h, 0, 10.4, 2.1, { cl: '#8a4a2c', nowalk: true }); B.cc(0, h + 2.1, 0, 9.6, 2.2, { cl: '#f0a04b', nowalk: true }); B.cc(0, h + 4.2, 0, 7, 2.2, { cl: '#f0a04b', nowalk: true });
    // bandeirinha no topo
    B.cy(0, h + 7.2, 0, 0.09, 0.12, 4, '#e8c48a', { seg: 8 }); B.g(dbl(flipG(surf((a, b) => [a * 2.6, -b * 1.4 * (1 - Math.abs(a - 0.5) * 0.0), Math.sin(a * 5) * 0.16], 10, 2))), '#ff3d5a', [0, h + 11.1, 0], 0, 1, { mat: MAT.FLAG });
    // interior
    B.det(() => { const n2 = 32, PP = [0, 0, 0], NN = [0, 1, 0], II = []; for (let i = 0; i <= n2; i++) { const a = (i / n2) * TAU; PP.push(Math.cos(a) * R, 0, Math.sin(a) * R); NN.push(0, 1, 0); if (i) II.push(0, i + 1, i); } B.g(mk(PP, NN, II), '#ff6b5e', [0, 0.02, 0], 0, 1, { pat: PAT.CHECK, uv: 1.6 }); }, 'g');
    B.cy(0, h - 0.06, 0, R, R, 0.1, '#fff0d0', { seg: 32 });
    P.counter(B, 0, -1.6, 0, 5, '#ff5a5f'); P.counter(B, -2.4, -3, Math.PI / 2, 2.2, '#ff5a5f'); B.b(0.4, 1.06, -1.6, 0.5, 0.4, 0.36, '#3d2a63', { mat: GL }); for (let i = 0; i < 5; i++) P.stool(B, -2 + i, -0.5, 0, i % 2 ? '#ffd23f' : '#ff5a5f', 0.72); P.fridge(B, 2.8, -4.4, 0, 0, 2.2);
    B.board(0, 2.55, -4.6, 3.6, 0.8, 'BURGÃO  12\nBATATA  6', { a: { bg: '#2a1a38', fg: '#ffd23f', ink: 'none', fs: 46 } });
    for (const a of [0.55, 2.5, 5.6]) P.table(B, Math.cos(a) * 6.2, Math.sin(a) * 6.2, 0, '#fff3df', '#ff5a5f', 3); for (const [u, v] of [[-4.5, 0], [4.5, 0], [0, 4.5]]) ceilLamp(B, u, h, v); P.arcade(B, -6.4, -4.4, 0.95, '#8b5cf6');
    B.board(0, 4.35, 10.95, 6.2, 1.25, 'BURGÃO', { a: { bg: '#ffd23f', fg: '#ff3d3d', rays: 'rgba(255,255,255,.45)' }, pw: 512, frame: '#ff3d3d' });
  });
  // anexo da cozinha com terraço
  B.at(10, S, -29.5, 0, () => {
    const h2 = 4.6; B.b(0, 0, 0, 8.6, h2, 10.6, '#ff8f6b', { pat: PAT.BRICK, uv: 2.2, r: 0.08, shade: [0.84, 1.04] }); B.cb(0, 0, 0, 8.6, h2, 10.6, 0, { cl: '#ff8f6b' }); B.slab(0, h2, 0, 9, 11, 0.3, '#f3dcc8', { uv: 3 });
    B.parapet(0, h2 + 0.3, 0, 9, 11, 0.85, '#ffb48f', { w: [[-0.5, 2.6]], s: [[-1.6, 1.9]] }); B.at(-1, 0, 5.32, 0, () => { B.win(2.4, 1.5, 0, 1.6, 1.5, { shut: '#2fb9a8', box: 2 }); });
    B.stairs(-1.6 + 0, 9.2, Math.PI / 2, 7.2, 1.8, 0, h2 + 0.3, '#ffd23f', { c2: '#ffe27a' });
    P.umbrella(B, 2.6, -3, '#ff5a5f', h2 + 0.3); P.table(B, 2.6, -3, h2 + 0.3, '#fff', '#3fc9c0', 3); P.ac(B, 2.4, 2.6, h2 + 0.3, 0.4); B.b(-0.6, h2 + 0.3, 1.2, 0.5, 1.05, 2.6, '#c98548', { c: 1, pat: PAT.PLANK });
    B.at(4.32, 0, 0, Math.PI / 2, () => { B.win(3.6, 1.6, 0, 1.4, 1.4, { shut: '#ffd23f' }); }); B.at(-4.32, 0, 0, -Math.PI / 2, () => { B.win(-2.6, 1.6, 0, 1.5, 1.5, { shut: '#ffd23f', box: 4 }); B.b(2.6, 0, 0, 1.3, 2.4, 0.16, '#2f8bff', { pat: PAT.PLANK, uv: 1 }); B.awning(2.6, 2.95, 0.05, 2, 1, '#ff5a5f'); });
  });
  P.car(B, 34, -10.8, 0.12, '#ff5a5f', 'fusca', S); P.car(B, 38.2, -30, 1.5, '#fff3df', 'van', S); P.umbrella(B, 18.5, -12, '#ffd23f', S); P.table(B, 18.5, -12, S, '#fff', '#ff5a5f', 3); P.umbrella(B, 23.6, -10.6, '#ff5a5f', S); P.table(B, 23.6, -10.6, S, '#fff', '#ffd23f', 3); P.planter(B, 29.4, -12.4, 2.6, 1, 0.1, S, '#8b5cf6'); P.trash(B, 20.8, -13.8, S, '#ff5a5f'); P.tree(B, 38.6, -20.6, 1.15, 4, S); P.bush(B, 36.9, -21.8, 0.9, 5, S);
  W.addCrate(17, S, -38.8, 0.2); W.addCrate(18.2, S, -39, 0.6); W.addCrate(17.6, S + 1.1, -38.9, 0.4); W.addBarrel(31, S, -38.6, '#ff8a3d'); W.addBarrel(6, S, -37.6, '#b06bff'); W.addCrate(36, S, -16, 0.7);
}

function icecream(B, W) {
  const X = -24, Z = 28, w = 21, d = 15, h = 3.7; // x -34.5..-13.5, z 20.5..35.5
  B.at(X, S, Z, 0, () => {
    B.room(0, 0, w, d, h, 0.34, '#ffb3d1', { n: [{ u: 3.4, w: 3.4, h: 2.6, k: 'awn', ac: '#ff5a9d' }, { u: -3.2, w: 4.6, y: 0.9, h: 1.9, k: 'glass' }, { u: 8, w: 2.6, y: 0.9, h: 1.9, k: 'glass' }], s: [{ u: 0, w: 3.2, h: 2.6, k: 'awn', ac: '#3fc9c0' }, { u: -6, w: 4, y: 0.9, h: 1.9, k: 'glass' }, { u: 6, w: 4, y: 0.9, h: 1.9, k: 'glass' }], e: [{ u: 0, w: 2.2, h: 2.5 }], w: [{ u: -3, w: 3, y: 0.9, h: 1.8, k: 'glass' }, { u: 3.6, w: 2, h: 2.5, k: 'door', dc: '#3fc9c0' }] }, { trim: '#fff', band: '#fff', inner: '#fff3df', foot: '#ff8ab8', pat: PAT.STUCCO });
    B.det(() => flat(B, -w / 2, -d / 2, w / 2, d / 2, 0.02, '#ff9ac4', PAT.CHECK, 1.8), 'g'); B.slab(0, h, 0, w + 0.4, d + 0.4, 0.3, '#fff3df');
    // cobertura de chantilly escorrendo
    const L = 2 * (w + d), pt = (s) => { s = ((s % L) + L) % L; const a = w / 2 + 0.3, b = d / 2 + 0.3; if (s < w) return [-a + (s / w) * 2 * a, b, 0, 1]; s -= w; if (s < d) return [a, b - (s / d) * 2 * b, 1, 0]; s -= d; if (s < w) return [a - (s / w) * 2 * a, -b, 0, -1]; s -= w; return [-a, -b + (s / d) * 2 * b, -1, 0]; };
    B.g(flipG(surf((a, b) => { const s = a * L, q = pt(s), dr = 0.35 + 0.55 * Math.abs(Math.sin(s * 0.72)) ** 0.7 + 0.35 * Math.max(0, Math.sin(s * 0.31)), k = b < 0.35 ? b / 0.35 : 1, y = b < 0.35 ? 0.42 - (1 - Math.cos(k * 1.57)) * 0.16 : 0.26 - ((b - 0.35) / 0.65) * dr, o = b < 0.35 ? -0.9 + 1.02 * Math.sin(k * 1.57) : 0.14 + 0.1 * Math.sin(((b - 0.35) / 0.65) * 3.14); return [q[0] + q[2] * o, y, q[1] + q[3] * o]; }, 150, 9)), '#ff6fae', [0, h + 0.05, 0], 0, 1, { mat: GL, pat: PAT.SPRINKLE, uv: 2 });
    // taça gigante
    B.at(-3.4, h + 0.3, 0, 0, () => {
      B.g(lathe([[0, 0], [2.6, 0], [2.8, 0.25], [5.6, 2.6], [5.9, 3.0], [5.6, 3.1], [0, 2.9]], 36), '#e8a45a', [0, 0, 0], 0, 1, { pat: PAT.WAFFLE, uvFn: (x, y, z) => [(Math.atan2(z, x) / TAU) * 14, y * 0.55] }); const sc = (x, y, z, r, c, p = PAT.SPRINKLE, s = 1) => { B.g(blob(r, 3, 0.045, s), c, [x, y, z], s, [1, 0.96, 1], { pat: p, uv: 2.4, shade: [0.84, 1.06] }); for (let i = 0; i < 11; i++) { const a = i * 0.571 + s; B.g(blob(r * 0.24, 1, 0.1, i % 4), c, [x + Math.cos(a) * r * 0.92, y - r * 0.42 + (i % 3) * 0.1, z + Math.sin(a) * r * 0.92], a, [1.2, 0.8, 1.2], { shade: [0.8, 1] }); } };
      sc(-2.4, 4.3, 1.2, 2.9, '#ff8ec4', PAT.SPRINKLE, 1); sc(2.5, 4.3, 0.9, 2.8, '#fff0c9', PAT.BRUSH, 2); sc(0, 4.4, -2.3, 2.8, '#7a4630', PAT.BRUSH, 3); sc(0, 7.2, 0.1, 2.6, '#8ff0d0', PAT.SPRINKLE, 4);
      B.g(flipG(surf((a, b) => { const t = a * TAU, r = b * 2.62, e = Math.max(0, b - 0.62) / 0.38, dr = e * (0.6 + 0.9 * Math.abs(Math.sin(t * 3.5))); const rr = b < 0.62 ? r * 1.02 : 2.62 * (0.72 + 0.28 * Math.sin(Math.min(1, e) * 1.57)); return [Math.cos(t) * rr * 0.98, 9.72 - (b < 0.62 ? b * b * 1.4 : 0.54 + dr * 1.35), Math.sin(t) * rr * 0.98]; }, 60, 12)), '#6b3218', [0, 0.05, 0.1], 0, 1, { mat: GL }); B.g(sph(0.85, 18, 14), '#ff2d45', [0, 10.45, 0.1], 0, 1, { mat: GL }); B.g(tube([[0, 11.2, 0.1], [0.2, 11.9, 0.1], [0.8, 12.4, 0.1]], 0.07, 8, 6), '#3f8a45', [0, 0, 0]);
      for (const [a, c] of [[0.35, '#ff5a5f'], [0.62, '#3fc9c0']]) B.g(cyl(0.3, 0.3, 6.2, 12, 0.04), c, [3.0, 7.6, -1.4 + a * 2], [a - 0.5, 0, -a], 1, { pat: PAT.STRIPE, uvFn: (x, y, z) => [y * 0.4 + Math.atan2(z, x) / TAU, 0] }); B.g(ext([[0, 0], [2.6, 3.4, 0.5], [-0.8, 3.9, 0.5]], 0.26, 0.08), '#e8a45a', [-2.2, 6.0, -1.4], [0.2, 0.6, 0.25], 1, { pat: PAT.WAFFLE, uv: 1.2 });
    }); B.cc(-3.4, h + 0.3, 0, 5.4, 6, { cl: '#ff8ec4', nowalk: true }); B.cc(-3.4, h + 6.3, 0, 2.6, 4.2, { cl: '#8ff0d0', nowalk: true });
    // interior
    P.counter(B, -6.4, -1.4, Math.PI / 2, 5, '#ff5a9d'); B.b(-6.4, 1.06, -1.4, 0.6, 0.4, 4.4, '#bff4ff', { mat: MAT.GLASS }); B.det(() => { for (let i = 0; i < 8; i++) B.g(sph(0.2, 10, 8), ['#ff8ec4', '#fff0c9', '#8ff0d0', '#7a4630'][i % 4], [-6.4, 1.1, -3.2 + i * 0.52]); }); P.fridge(B, -9.7, -2, Math.PI / 2, 0, 4, '#ffd3e6');
    P.table(B, 1.4, -2.8, 0, '#fff', '#3fc9c0', 3); P.table(B, 6.6, 3.6, 0, '#fff', '#ff5a9d', 3); P.table(B, 5.8, -3.6, 0, '#fff', '#ffd23f', 3); P.table(B, -4, 4.6, 0, '#fff', '#b06bff', 3); B.b(1.6, 0, 2.2, 3.4, 1.15, 0.5, '#8ff0d0', { c: 1, pat: PAT.WALLP, uv: 1.6 }); P.planter(B, 1.6, 2.2, 0.001 + 3, 0.5, 0, 0.8, '#fff'); for (const u of [-6, 0, 6]) ceilLamp(B, u, h, 0, '#ffd3e6');
    B.board(-2, 2.6, -8.9, 9.5, 1.4, 'SORVETERIA', { a: { bg: '#fff3df', fg: '#ff5a9d', dots: 'rgba(63,201,192,.5)' }, pw: 512, frame: '#ff5a9d' }, Math.PI);
    // terraço leste (passagem por baixo)
    B.slab(14.6, h, 0, 7.8, d + 0.4, 0.3, '#ffe0c4', { uv: 2.6 }); for (const v of [-6.6, 0.8, 6.6]) P.column(B, 17.9, v, 0, h, 0.2, '#fff'); B.parapet(14.6, h + 0.3, 0, 7.8, d + 0.4, 0.8, '#ff9ac4', { e: [[4.0, 2.5]], s: [[1.8, 1.9]], w: [[0, 0.01]] }); B.stairs(16.4, 10.9, Math.PI / 2, 6.2, 1.8, 0, h + 0.3, '#3fc9c0', { c2: '#8ff0d0' });
    P.umbrella(B, 14, -4.6, '#ff5a9d', h + 0.3); P.table(B, 14, -4.6, h + 0.3, '#fff', '#ffd23f', 3); B.b(14.2, h + 0.3, 0.6, 2.6, 1.05, 0.5, '#fff', { c: 1, pat: PAT.PLANK }); P.planter(B, 12.6, 5.4, 2, 0.8, 1.57, h + 0.3, '#3fc9c0'); W.addBarrel(X + 17.4, S + h + 0.3, Z - 6.6, '#ff4fa3');
  });
  P.cart(B, -30, 12.4, 0.4, S); P.car(B, -36, 12.4, 1.62, '#3fc9c0', 'fusca', S); P.planter(B, -20, 13.4, 3, 1, 0, S, '#3fc9c0'); P.bench(B, -25, 16.6, Math.PI, S, '#ff6cb8'); P.tree(B, -38.4, 21, 1.1, 5, S, '#ff9ac4'); P.tree(B, -38, 30, 1.2, 7, S); P.palm(B, -11.6, 10.4, 6.6, 9, S); P.bush(B, -37.4, 25.6, 1, 6, S, '#fff'); P.mailbox(B, -14, 19.3, 3.1, S, '#ff5a9d');
  W.addCrate(-33, S, 37.6, 0.3); W.addCrate(-31.8, S, 37.8, 0.8); W.addCrate(-8.2, S, 12.6, 0.4); W.addBarrel(-14.8, S, 38, '#58ff6a'); W.addBarrel(-37.6, S, 16.4, '#ffd23f');
  // passarela para o terraço do hotel
  const y = S + h + 0.3, L = 14.5; B.at(1.05, 0, 32 - 8 , 0, () => { B.b(0, y - 0.3, 0, L, 0.28, 2.4, '#ffd23f', { c: 1, r: 0.05, pat: PAT.PLANK, uv: 1.8 }); for (const s of [-1, 1]) { B.b(0, y + 0.8, s * 1.16, L, 0.1, 0.1, '#fff'); B.b(0, y + 0.42, s * 1.16, L, 0.07, 0.07, '#fff'); for (let i = 0; i <= 8; i++) B.b(-L / 2 + (i * L) / 8, y, s * 1.16, 0.09, 0.85, 0.09, '#ff5a9d'); B.cb(0, y, s * 1.16, L, 0.85, 0.12, 0, { ghost: true, see: true }); B.g(tube([[-L / 2, y - 0.4, s * 1.0], [-L / 4, y - 1.15, s * 1.0], [0, y - 0.5, s], [L / 4, y - 1.15, s], [L / 2, y - 0.4, s]].map((q) => [q[0], q[1] + (Math.abs(q[0]) === L / 4 ? 0.7 : 0), q[2]]), 0.08, 16, 6), '#fff', [0, 0, 0]); } B.board(0, y - 0.05, 1.32, 4.6, 0.7, 'BEM-VINDO À PRAIA', { a: { bg: '#2f8bff' }, pw: 512, frame: '#fff' }); B.board(0, y - 0.05, -1.32, 4.6, 0.7, 'SUNSET TOWN', { a: { bg: '#ff5a5f' }, pw: 512, frame: '#fff' }, Math.PI); });
}

// ---- casas ----
const HC = [['#ff8f7a', '#7a4fd0', '#fff'], ['#5fd0c5', '#ff7a4d', '#fff'], ['#ffd15c', '#3f7ff0', '#fff'], ['#b79bff', '#ff5f8f', '#fff'], ['#8fdc7a', '#d8573f', '#fff'], ['#7cc4ff', '#ff9a2e', '#fff'], ['#ffaccf', '#2fa89a', '#fff'], ['#fff0c9', '#e0504a', '#ff9ac4']];
// Casa fechada: volume cheio com fachada detalhada nos lados f (0 = sul, 1 = leste, 2 = norte, 3 = oeste)
function house(B, x, z, ry, o = {}) {
  const w = o.w || 9.5, d = o.d || 9, fl = o.fl || 2, h = o.h || 0.5 + fl * 2.85, [c, rc, tr] = HC[(o.c || 0) % HC.length], pt = o.pat ?? [PAT.STUCCO, PAT.PLANK, PAT.BRICK][(o.c || 0) % 3], r = rng((o.seed || 1) * 77);
  B.at(x, o.y ?? S, z, ry, () => {
    B.b(0, 0, 0, w, h, d, c, { pat: pt, uv: pt === PAT.BRICK ? 2.2 : 2.6, r: 0.08, shade: [0.8, 1.06] }); B.cb(0, 0, 0, w, h, d, 0, { cl: c });
    B.b(0, 0, 0, w + 0.24, 0.5, d + 0.24, '#c9b3d8', { pat: PAT.STONE, uv: 1.6 }); if (fl > 1) B.b(0, 3.05, 0, w + 0.14, 0.2, d + 0.14, tr, { r: 0.04 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) B.b(a * w / 2, 0, b * d / 2, 0.32, h, 0.32, tr, { r: 0 });
    const face = (yaw, W2, dist, front) => B.at(Math.sin(yaw) * dist, 0, Math.cos(yaw) * dist, yaw, () => {
      const n = Math.max(1, Math.floor((W2 - 1.2) / 2.7));
      for (let f = 0; f < fl; f++) for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * (W2 - 1.4) / n; if (front && f === 0 && i === (o.di ?? (n >> 1))) { door(B, u, rc, o.dc || '#fff3df', tr); continue; } const ww = 1.25 + 0.2 * (r() > 0.5); B.win(u, 1.25 + f * 2.85, 0, ww, 1.5, { shut: r() > 0.3 ? rc : null, box: r() > 0.55 ? 1 + ((r() * 5) | 0) : 0, f: tr, lit: r() > 0.86, glass: undefined, arch: f === fl - 1 && r() > 0.5 }); }
    });
    face(0, w, d / 2, true); if (o.full !== false) { face(Math.PI / 2, d, w / 2, false); face(-Math.PI / 2, d, w / 2, false); face(Math.PI, w, d / 2, o.back); }
    const rk = o.roof || ['sweep', 'bell', 'barrel'][(o.seed || 0) % 3], rh = rk === 'barrel' ? w * 0.36 : w * 0.46; B.roof(0, h, 0, w, d, rh, rc, { k: rk, edge: tr, gc: c, gpat: pt, wob: 0.35 });
    B.at(0, h, d / 2 + 0.02, 0, () => { B.g(cyl(0.62, 0.62, 0.12, 14, 0), tr, [0, rh * 0.36, 0], [Math.PI / 2, 0, 0]); B.g(cyl(0.46, 0.46, 0.16, 14, 0), '#8fe0ff', [0, rh * 0.36, 0], [Math.PI / 2, 0, 0], 1, { mat: MAT.GLASS, uv: 1 }); B.b(0, rh * 0.36 - 0.5, 0.04, 0.07, 1, 0.12, tr); B.b(0, rh * 0.36 - 0.04, 0.04, 1, 0.07, 0.12, tr); });
    if (o.ch !== false) P.chimney(B, w * 0.24, h + rh * 0.28, -d * 0.2, ['#d8694e', '#b98ad0', '#e8a45a'][(o.seed || 0) % 3]);
  });
}
function door(B, u, col, dc, tr) { B.b(u, 0.02, 0.02, 1.5, 2.5, 0.2, tr, { r: 0.05 }); B.b(u, 0.1, 0.08, 1.14, 2.28, 0.16, col, { r: 0.05, pat: PAT.PLANK, uv: 1.1 }); B.b(u, 1.5, 0.15, 0.62, 0.5, 0.06, '#ffe79a', { mat: GW }); B.g(sph(0.07, 8, 6), '#ffd23f', [u + 0.42, 1.12, 0.2], 0, 1, { mat: GL }); B.b(u, 0, 0.62, 1.9, 0.2, 1.1, '#e6d3ea', { c: 1, pat: PAT.STONE, uv: 1.2 }); B.awning(u, 2.95, 0.05, 1.9, 1, dc === '#fff3df' ? col : dc); }
// Casa com interior: sala atravessável, com portas em lados opostos
function cottage(B, W, x, z, ry, o) {
  const w = o.w || 11, d = o.d || 9.5, h = o.h || 3.4, [c, rc, tr] = HC[o.c % HC.length];
  B.at(x, S, z, ry, () => {
    B.room(0, 0, w, d, h, 0.32, c, o.ops || { s: [{ u: 1.6, w: 1.9, h: 2.45, k: 'door', dc: rc }, { u: -2.7, w: 2.6, y: 0.95, h: 1.5, k: 'win' }], n: [{ u: 2.4, w: 1.9, h: 2.45 }, { u: -2, w: 2.2, y: 0.95, h: 1.5, k: 'win' }], e: [{ u: 0, w: 2.2, y: 0.95, h: 1.5, k: 'win' }], w: [{ u: 1, w: 1.8, y: 0.95, h: 1.5, k: 'glass' }] }, { trim: tr, inner: o.inn || '#ffe9cf', pat: o.pat ?? PAT.PLANK, uv: 2.6 });
    B.det(() => flat(B, -w / 2, -d / 2, w / 2, d / 2, 0.02, '#e0a868', PAT.PLANK, 2.2), 'g'); B.b(0, h, 0, w + 0.3, 0.22, d + 0.3, '#fff3df', { c: 1 });
    if (o.flat) { B.parapet(0, h + 0.22, 0, w + 0.3, d + 0.3, 0.8, rc, o.open || {}); } else B.roof(0, h + 0.2, 0, w, d, w * 0.4, rc, { k: o.roof || 'sweep', edge: tr, gc: c });
    ceilLamp(B, 0, h, 0); if (o.in) o.in();
  });
}
const livingRoom = (B, k) => { P.rug(B, -1.6, 0.6, 3.6, 2.6, ['#ff7a8a', '#3fc9c0', '#8b5cf6'][k % 3], 0.02); P.sofa(B, -2.6, 0.6, Math.PI / 2, ['#ff7a8a', '#3fa3ff', '#ffb02e'][k % 3]); B.b(-0.7, 0, 0.6, 0.8, 0.42, 1.2, '#c98548', { c: 1, pat: PAT.PLANK, uv: 1 }); B.b(-4.9, 0, -2.8, 0.7, 1.9, 1.6, '#c98548', { c: 1, pat: PAT.PLANK, uv: 1.2 }); B.det(() => { for (let i = 0; i < 12; i++) B.b(-4.53, 0.35 + ((i / 4) | 0) * 0.52, -3.4 + (i % 4) * 0.34, 0.12, 0.34, 0.2, ['#ff5a5f', '#ffd23f', '#3fc9c0', '#b06bff'][(i * 3) % 4], { r: 0.02 }); }); P.counter(B, 4.4, -0.4, Math.PI / 2, 3, '#fff'); P.fridge(B, 4.6, 2.9, -Math.PI / 2, 0, 1.2, '#ffd3e6'); P.table(B, 1.9, -1.8, 0, '#fff', '#ff8a3d', 3); };

function hotel(B, W) {
  // recepção vazada (8..24) com terraço em cima, torre fechada (24..39)
  const h = 3.7, X = 16, Z = 21.5, w = 16, d = 12; // z 15.5..27.5
  B.at(X, S, Z, 0, () => {
    B.room(0, 0, w, d, h, 0.34, '#ffe08a', { n: [{ u: 0, w: 3.4, h: 2.7, k: 'awn', ac: '#2f8bff' }, { u: 5.2, w: 3.2, y: 0.9, h: 1.9, k: 'glass' }, { u: -5.2, w: 3.2, y: 0.9, h: 1.9, k: 'glass' }], s: [{ u: 0, w: 4, h: 2.7 }, { u: -5.4, w: 3, y: 0.9, h: 1.9, k: 'glass' }, { u: 5.4, w: 3, y: 0.9, h: 1.9, k: 'glass' }], w: [{ u: 2.6, w: 2.2, h: 2.5, k: 'door', dc: '#2f8bff' }, { u: -2.4, w: 2.6, y: 0.95, h: 1.6, k: 'win' }], e: [] }, { trim: '#fff', band: '#2f8bff', inner: '#e8f0ff' });
    B.det(() => flat(B, -w / 2, -d / 2, w / 2, d / 2, 0.02, '#bfe6ff', PAT.CHECK, 2.2), 'g'); B.slab(0, h, 0, w + 0.4, d + 0.4, 0.3, '#ffe9c9', { uv: 2.6 });
    B.parapet(0, h + 0.3, 0, w + 0.4, d + 0.4, 0.8, '#7cc4ff', { w: [[2.5, 2.5]], s: [[-5.4, 1.9]] });
    P.counter(B, 5, -1, Math.PI / 2, 4, '#2f8bff'); B.b(7.4, 1.1, -1, 0.14, 1.5, 3.2, '#c98548', { pat: PAT.PLANK }); P.rug(B, 0, 0, 4.4, 7, '#ff7a8a', 0.02); P.sofa(B, -5.2, 0.4, Math.PI / 2, '#3fc9c0'); P.sofa(B, -3.4, 3.8, Math.PI, '#ffb02e'); P.planter(B, -6.6, -4.6, 1.6, 0.8, 0, 0, '#ff8a3d'); P.column(B, -2.4, -1.6, 0, h, 0.26); P.column(B, 2.4, 1.8, 0, h, 0.26); ceilLamp(B, 0, h, 0); ceilLamp(B, -5, h, -2); ceilLamp(B, 5, h, 3); P.vending(B, 7.2, 4.6, -Math.PI / 2, '#3fc9c0');
    B.stairs(-5.4, 9.3, Math.PI / 2, 6.2, 1.8, 0, h + 0.3, '#2f9bff', { c2: '#7cc4ff' });
    B.at(0, h + 0.3, 0, 0, () => { P.umbrella(B, -4.6, -2.8, '#ff5a5f'); P.table(B, -4.6, -2.8, 0, '#fff', '#2f8bff', 3); P.umbrella(B, 3.6, 3.2, '#ffd23f'); P.table(B, 3.6, 3.2, 0, '#fff', '#ff5a5f', 3); P.counter(B, 5.4, -2.6, 0, 3, '#ff8a3d'); P.planter(B, 0, 0.4, 2.4, 0.9, 0.3, 0, '#8b5cf6'); B.b(-0.6, 0, -4.8, 2.6, 1, 0.5, '#c98548', { c: 1, pat: PAT.PLANK }); });
    W.addCrate(X + 6.2, S + h + 0.3, Z + 5, 0.2); W.addBarrel(X - 7, S + h + 0.3, Z + 5.2, '#37d7ff');
  });
  B.at(31.4, S, 21.5, 0, () => {
    const H = 10.2; B.b(0, 0, 0, 14.4, H, 12, '#ffb45c', { pat: PAT.STUCCO, uv: 3, r: 0.12, shade: [0.84, 1.04] }); B.cb(0, 0, 0, 14.4, H, 12, 0, { cl: '#ffb45c' }); for (const y of [3.4, 6.7]) B.b(0, y, 0, 14.6, 0.24, 12.2, '#fff');
    for (const [yaw, W2, D] of [[0, 14.4, 6], [Math.PI, 14.4, 6], [Math.PI / 2, 12, 7.2]]) B.at(Math.sin(yaw) * D, 0, Math.cos(yaw) * D, yaw, () => { for (let f = 0; f < 3; f++) for (let i = 0; i < 3; i++) { const u = (i - 1) * W2 / 3.3, y = 1.2 + f * 3.3; if (f && i !== 1 && yaw !== Math.PI / 2) { B.win(u, y - 0.3, 0, 1.7, 1.9, { f: '#fff', lit: (f + i) % 3 === 0 }); B.b(u, y - 1.0, 0.62, 2.7, 0.16, 1.3, '#fff'); for (let k = 0; k < 7; k++) B.b(u - 1.2 + k * 0.4, y - 0.85, 1.2, 0.07, 0.75, 0.07, '#2f8bff'); B.b(u, y - 0.12, 1.2, 2.6, 0.1, 0.12, '#fff'); } else B.win(u, y, 0, 1.6, 1.5, { shut: '#2f8bff', box: f ? 0 : i + 1, arch: f === 2, f: '#fff' }); } });
    B.roof(0, H, 0, 14.4, 12, 3.4, '#ff6b5e', { k: 'bell', n: 18, edge: '#fff', gc: '#ffb45c' }); B.board(0, 8.6, -6.3, 6, 1.5, 'HOTEL SOL', { a: { bg: '#2f8bff', rays: 'rgba(255,255,255,.2)', fg: '#ffd23f' }, pw: 512, frame: '#ffd23f' }, Math.PI); B.g(lathe([[0, 0.24], [1.3, 0.24], [1.36, 0], [1.3, -0.24], [0, -0.24]], 24), '#ffd23f', [0, H + 4.6, 6.4], [Math.PI / 2, 0, 0], 1, { mat: GW }); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; B.g(cyl(0, 0.24, 0.8, 6, 0.01), '#ffa62e', [Math.cos(a) * 1.95, H + 4.6 + Math.sin(a) * 1.95, 6.4], [0, 0, a - Math.PI / 2], 1, { mat: GL }); }
  });
  // piscina
  const { x0, x1, z0, z1 } = POOL, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; B.det(() => { const T = '#8fe6f7'; flat(B, x0 + 1.6, z0 + 1.6, x1 - 1.6, z1 - 1.6, -1.05, T, PAT.POOL, 2); for (const [y, a] of [[-0.28, 0], [-0.68, 0.8]]) for (const [px, pz, pw, pd] of [[cx, z0 + a + 0.4, x1 - x0 - 2 * a, 0.8], [cx, z1 - a - 0.4, x1 - x0 - 2 * a, 0.8], [x0 + a + 0.4, cz, 0.8, z1 - z0 - 2 * a - 1.6], [x1 - a - 0.4, cz, 0.8, z1 - z0 - 2 * a - 1.6]]) B.g(rbox(pw, 0.44, pd, 0.02), T, [px, y - 0.22, pz], 0, 1, { pat: PAT.POOL, uv: 2 }); for (const [px, pz, pw, pd] of [[cx, z0, x1 - x0, 0.1], [cx, z1, x1 - x0, 0.1], [x0, cz, 0.1, z1 - z0], [x1, cz, 0.1, z1 - z0]]) B.g(rbox(pw + 0.1, 0.5, pd, 0.01), T, [px, -0.14, pz], 0, 1, { pat: PAT.POOL, uv: 2 }); }, 'g');
  for (const [px, pz, pw, pd] of [[cx, z0 - 0.2, x1 - x0 + 0.9, 0.45], [cx, z1 + 0.2, x1 - x0 + 0.9, 0.45], [x0 - 0.2, cz, 0.45, z1 - z0], [x1 + 0.2, cz, 0.45, z1 - z0]]) B.b(px, 0.08, pz, pw, 0.12, pd, '#fff', { r: 0.05 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), waterMat({ k: 1.1, foam: 0 })); m.rotation.x = -Math.PI / 2; m.position.set(cx, -0.1, cz); (W.waters ||= []).push(m);
  B.at(0, S, 0, 0, () => { for (let i = 0; i < 4; i++) P.lounger(B, 14.5 + i * 3.6, 30.4, 0.1 * (i % 2 ? 1 : -1), 0, ['#ffd23f', '#ff6cb8', '#3fc9c0', '#ff8a3d'][i]); P.umbrella(B, 16.4, 30.6, '#ff5a5f'); P.umbrella(B, 23.6, 30.6, '#2f9bff'); P.planter(B, 32.2, 33, 3, 1, 1.57, 0, '#ff8a3d'); P.hedge(B, 34.8, 39.6, 9, 0.8, 1.2); P.hedge(B, 8.4, 39.6, 5, 0.8, 1.2); P.palm(B, 31.8, 38.8, 6.8, 12); P.palm(B, 10.6, 37.6, 6.2, 13); P.kiosk(B, 36.6, 33.4, -1.3, '#3fc9c0', 'TOALHAS'); B.g(torus(0.55, 0.2, 18, 10), '#ff6cb8', [17, -0.12, 35.6], [Math.PI / 2, 0, 0], 1, { mat: GL, colorFn: (a, b) => (Math.floor(((Math.atan2(b, a) + Math.PI) / TAU) * 8) % 2 ? '#fff' : '#ff6cb8') }); B.g(sph(0.4, 14, 10), '#fff', [24.6, 0.05, 34], 0.4, 1, { mat: GL, colorFn: (a, b, c) => ['#ff5a5f', '#fff', '#ffd23f', '#fff', '#2f8bff', '#fff'][Math.floor(((Math.atan2(c, a) + Math.PI) / TAU) * 6) % 6] }); });
  // trampolim e fachada norte
  B.b(30.2, S, 35.2, 1.4, 0.8, 0.9, '#fff', { c: 1 }); B.b(28.9, S + 0.8, 35.2, 3.4, 0.1, 0.7, '#2f8bff', { c: 1 }); P.planter(B, 21, 12.4, 3, 1, 0, S, '#2f8bff'); P.car(B, 30, 11, 0.06, '#ffd23f', 'taxi', S); P.tree(B, 38.6, 11.4, 1.1, 8, S); P.bench(B, 12.6, 13.8, Math.PI, S, '#3fc9c0'); P.bush(B, 23.2, 14.4, 0.9, 2, S, '#ff5a9d');
  W.addCrate(35.2, S, 13.4, 0.3); W.addCrate(9, S, 29.6, 0.4); W.addBarrel(39.4, S, 28.6, '#ff4fa3'); W.addBarrel(10, S, 13, '#ff8a3d'); W.addCrate(39, S, 30.2, 0.1);
}

function gas(B, W) {
  // posto: cobertura alta, bombas, loja com telhado acessível
  B.at(59, S, -21, 0, () => {
    const h = 4.7; for (const u of [-5.4, 5.4]) for (const v of [-3, 3]) P.column(B, u, v, 0, h, 0.3, '#fff'); B.g(ext([[-9, -5.6, 1.2], [9, -5.6, 1.2], [9, 5.6, 1.2], [-9, 5.6, 1.2]], 0.9, 0.2), '#ff4646', [0, h + 0.45, 0], [Math.PI / 2, 0, 0], 1, { mat: GL }); B.g(ext([[-9.1, -5.7, 1.2], [9.1, -5.7, 1.2], [9.1, 5.7, 1.2], [-9.1, 5.7, 1.2]], 0.24, 0.08), '#ffd23f', [0, h + 0.45, 0], [Math.PI / 2, 0, 0], 1, { mat: GL }); B.cb(0, h, 0, 18, 0.9, 11.2, 0, { cl: '#ff4646', nowalk: true });
    B.board(0, h + 1.75, 5.2, 7, 1.3, 'POSTO TURBO', { a: { bg: '#fff3df', fg: '#ff4646', dots: 'rgba(255,210,63,.6)' }, pw: 512, frame: '#ff4646', two: 1 }); for (const u of [-4, 0, 4]) B.b(u, h - 0.08, 0, 2.2, 0.1, 0.7, '#fff6d8', { mat: GW });
    for (const v of [-3, 3]) { B.b(0, 0, v, 7.4, 0.2, 1.3, '#fff3df', { c: 1, r: 0.08 }); for (const u of [-2.2, 2.2]) P.pump(B, u, v, 0, 0.2); B.cy(0, 0.2, v, 0.22, 0.24, 0.9, '#3a2d4a', { c: 1 }); }
    P.car(B, 0.4, -0.2, 0.04, '#2f8bff', 'pickup'); P.tires(B, -7.4, -4.4, 4); P.tires(B, -7.9, -3.4, 2); P.tires(B, 7.6, 4.2, 3);
  });
  B.at(68.5, S, -34, 0, () => {
    const h = 3.5; B.room(0, 0, 12, 10, h, 0.32, '#7ce0d3', { s: [{ u: -2.6, w: 2.2, h: 2.5, k: 'awn', ac: '#ff4646' }, { u: 2.6, w: 4.4, y: 0.9, h: 1.8, k: 'glass' }], w: [{ u: 2.6, w: 2, h: 2.5, k: 'door', dc: '#ffd23f' }, { u: -2.4, w: 2.2, y: 1, h: 1.5, k: 'win' }], n: [{ u: -3.4, w: 1.9, h: 2.4 }], e: [] }, { trim: '#fff', band: '#ff4646', inner: '#fff3df' }); B.det(() => flat(B, -6, -5, 6, 5, 0.02, '#d8c8ff', PAT.CHECK, 1.6), 'g'); B.slab(0, h, 0, 12.4, 10.4, 0.3, '#f3dcc8'); B.parapet(0, h + 0.3, 0, 12.4, 10.4, 0.8, '#3fc9c0', { e: [[2.6, 1.8]] });
    P.shelf(B, 0.4, -1.4, 0, 4.4, 0, 9); P.shelf(B, 0.4, 1.2, 0, 4.4, 0, 10); P.counter(B, -3.8, -2.2, Math.PI / 2, 2.6, '#ff4646'); P.fridge(B, 5.4, 0, -Math.PI / 2, 0, 4); ceilLamp(B, 0, h, 0); P.ac(B, -3, -2, h + 0.3); B.b(2, h + 0.3, 2, 2.4, 1.05, 0.5, '#c98548', { c: 1, pat: PAT.PLANK }); W.addCrate(70, S + h + 0.3, -37, 0.4);
    B.stairs(7.2, 0.5, Math.PI / 2, 5.6, 1.7, 0, h + 0.3, '#ffd23f', { c2: '#ffe27a', sides: [1] }); B.b(7.2, h, -3.1, 1.9, 0.3, 1.7, '#ffd23f', { c: 1 }); B.b(8.1, h + 0.3, -3.1, 0.12, 0.8, 1.7, '#fff', { c: 1 });
  });
  // placa alta e detalhes
  B.at(51.6, S, -9.6, 0.5, () => { B.cy(0, 0, 0, 0.16, 0.2, 6.6, '#fff', { c: 1 }); B.g(cyl(1.35, 1.35, 0.5, 26, 0.1), '#ff4646', [0, 7.4, 0], [Math.PI / 2, 0, 0], 1, { mat: GL }); B.g(cyl(1.0, 1.0, 0.56, 24, 0.05), '#fff', [0, 7.4, 0], [Math.PI / 2, 0, 0]); for (const s of [0, Math.PI]) B.art(Math.sin(s) * 0.3, 7.4, Math.cos(s) * 0.3, 1.3, 1.3, B.atlas.text('T', { w: 128, h: 128, bg: '#ffffff', fg: '#ff4646' }), s); });
  P.hedge(B, 51.3, -26, 0.9, 8, 1.2, 0, S); P.hedge(B, 74.6, -11, 4, 0.9, 1.2, 0, S); P.car(B, 55, -37.4, 1.3, '#ff9ac4', 'van', S); P.planter(B, 66.4, -11.6, 3, 1, 0, S, '#ffb02e'); P.tree(B, 75, -17.4, 1.15, 3, S); P.palm(B, 50.9, -39.6, 6, 14, S); P.trash(B, 62.4, -29.3, S); P.vending(B, 73.4, -28.5, 0, '#ffd23f', S); lawn(B, 72.6, -24, 76.7, -8);
  W.addBarrel(63.4, S, -18.6, '#ff8a3d'); W.addBarrel(52, S, -19.4, '#58ff6a'); W.addBarrel(61.6, S, -38.4, '#37d7ff'); W.addCrate(60.4, S, -31.4, 0.3); W.addCrate(59.6, S, -32.6, 0.7); W.addCrate(60.2, S + 1.1, -32, 0.5); W.addCrate(70.6, S, -13.6, 0.2);
}

function west(B, W) {
  // quarteirão noroeste: casa aberta, sobrado e oficina com telhado acessível
  lawn(B, -76.6, -41.6, -50, -21); cottage(B, W, -69.5, -33, 0, { c: 1, in: () => livingRoom(B, 0) }); house(B, -56, -34.4, 0, { c: 0, seed: 3, w: 9.4, d: 9 });
  B.at(-61, S, -14.6, 0, () => {
    const h = 4.1; B.room(0, 0, 15, 9.6, h, 0.34, '#ffb45c', { s: [{ u: -3.6, w: 4.4, h: 3.1 }, { u: 3.4, w: 4.4, h: 3.1 }], n: [{ u: 4.4, w: 2, h: 2.5, k: 'door', dc: '#ff5a5f' }, { u: -2, w: 3, y: 1.5, h: 1.4, k: 'win' }], e: [{ u: 0.6, w: 2, h: 2.5 }], w: [{ u: 0, w: 2.4, y: 1.1, h: 1.5, k: 'win' }] }, { trim: '#fff', band: '#8b5cf6', inner: '#ffe9cf', pat: PAT.BRICK, uv: 2.4 }); B.det(() => flat(B, -7.5, -4.8, 7.5, 4.8, 0.02, '#a79fc8', PAT.ASPHALT, 3), 'g'); B.slab(0, h, 0, 15.4, 10, 0.3, '#f3dcc8'); B.parapet(0, h + 0.3, 0, 15.4, 10, 0.8, '#8b5cf6', { w: [[-2.2, 1.8]] });
    P.car(B, -3.6, 0.4, 1.57, '#ff5a5f', 'fusca'); P.tires(B, 6.4, 3.4, 4); P.tires(B, 5.5, 3.7, 2); P.counter(B, 2.4, -3.9, 0, 4.6, '#c98548', '#8d86a8'); B.b(6.7, 0, -3, 0.8, 2, 1.6, '#ff5a5f', { c: 1, mat: GL }); B.b(1.6, 0, 0.8, 1.6, 1.1, 0.8, '#3f7ff0', { c: 1, mat: GL }); ceilLamp(B, -3.6, h, 0); ceilLamp(B, 3.6, h, 0);
    B.board(0, 3.62, 4.92, 6.4, 0.8, 'OFICINA DO BRUTUS', { a: { bg: '#8b5cf6', fg: '#ffd23f' }, pw: 512, frame: '#ffd23f' }); P.ac(B, 3.6, -2.4, h + 0.3); B.b(-1.6, h + 0.3, 1.8, 2.6, 1.05, 0.5, '#c98548', { c: 1, pat: PAT.PLANK }); B.g(torus(0.95, 0.42, 22, 10), '#3a2d4a', [5, h + 1.62, 2.6], [0, 0.3, 0]); B.cb(5, h + 0.3, 2.6, 2.4, 2.4, 0.8, 0.3);
    B.stairs(-8.6, 1.4, Math.PI / 2, 6.4, 1.7, 0, h + 0.3, '#ff9d7a', { c2: '#ffb48f', sides: [-1] }); B.b(-8.6, h, -2.65, 1.9, 0.3, 1.75, '#ffb48f', { c: 1 }); B.b(-9.5, h + 0.3, -2.65, 0.12, 0.8, 1.7, '#fff', { c: 1 }); W.addCrate(-61.6, S + h + 0.3, -17.2, 0.3);
  });
  P.hedge(B, -63, -25.4, 6, 0.8, 1.2, 0, S); P.tree(B, -62.6, -38.6, 1.2, 2, S); P.tree(B, -75, -24, 1.1, 4, S); P.bush(B, -51, -28, 1, 2, S, '#fff'); P.bush(B, -61.4, -28.4, 0.9, 5, S, '#ffd23f'); P.bench(B, -52, -24.4, -1.57, S); P.lounger(B, -72, -25.4, 1, S, '#ff6cb8'); P.trash(B, -52.4, -8.4, S);
  W.addCrate(-51.6, S, -19.6, 0.4); W.addCrate(-52.6, S, -20.6, 0.1); W.addCrate(-74, S, -26.6, 0.8); W.addBarrel(-62, S, -30.6, '#ff4fa3'); W.addBarrel(-70.6, S, -8.6, '#58ff6a'); W.addBarrel(-50.8, S, -40.6, '#ffd23f');
  // sudoeste: loja de surfe, casas e parquinho
  B.at(-63, S, 16.4, 0, () => {
    const h = 3.9; B.room(0, 0, 14, 10, h, 0.32, '#5fd0c5', { n: [{ u: 0, w: 3.2, h: 2.7, k: 'awn', ac: '#ff8a3d' }, { u: 4.6, w: 3, y: 0.9, h: 1.8, k: 'glass' }, { u: -4.6, w: 3, y: 0.9, h: 1.8, k: 'glass' }], s: [{ u: 3.6, w: 2.2, h: 2.5 }, { u: -2.6, w: 3, y: 1, h: 1.6, k: 'win' }], e: [{ u: 0, w: 2, h: 2.5, k: 'door', dc: '#ff8a3d' }], w: [{ u: 2, w: 2.2, y: 1, h: 1.6, k: 'win' }] }, { trim: '#fff', band: '#ff8a3d', inner: '#fff3df', pat: PAT.PLANK }); B.det(() => flat(B, -7, -5, 7, 5, 0.02, '#e8b27a', PAT.PLANK, 2), 'g'); B.b(0, h, 0, 14.3, 0.22, 10.3, '#fff3df', { c: 1 }); B.roof(0, h + 0.2, 0, 14, 10, 4.2, '#ff8a3d', { k: 'barrel', n: 18, edge: '#fff', gc: '#5fd0c5' });
    for (let i = 0; i < 5; i++) P.board(B, -6.2 + i * 0.75, 4.4, 0, ['#ff5a5f', '#ffd23f', '#b06bff', '#3fa3ff', '#ff9ac4'][i], '#fff'); P.counter(B, 3.4, -1.6, 0, 3.6, '#ff8a3d'); P.shelf(B, -2.6, 0.4, Math.PI / 2, 4, 0, 21, 1.4); B.b(5.4, 0, 2.4, 1.4, 1, 1.4, '#ffd23f', { c: 1, pat: PAT.PLANK }); P.board(B, 0, -5.4, Math.PI, '#ff6cb8', '#fff', 0); ceilLamp(B, -2, h, 0); ceilLamp(B, 4, h, 1); B.cb(-4.6, 0, 4.4, 4.2, 2.1, 0.5); B.at(0, h + 2.3, -5.25, Math.PI, () => { B.g(ext(Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * TAU; return [Math.cos(a) * 3.6, Math.sin(a) * 0.95]; }), 0.24, 0.08), '#ffd23f', [0, 0, 0.1], 0, 1, { mat: GL }); B.art(0, 0, 0.24, 5.2, 1.2, B.atlas.text('ONDA MANSA', { w: 512, h: 112, bg: '#ffd23f', fg: '#ff5a5f' })); });
  });
  lawn(B, -76.6, 23, -50, 40.6); house(B, -56.4, 33.4, Math.PI, { c: 5, seed: 4, back: 1 }); cottage(B, W, -70.4, 33, Math.PI, { c: 3, w: 10.6, d: 9, roof: 'bell', in: () => livingRoom(B, 1) });
  P.hedge(B, -63.4, 24.6, 5, 0.8, 1.2, 0, S); P.tree(B, -63.4, 37.6, 1.2, 6, S, '#ff9ac4'); P.bush(B, -50.8, 26.4, 1, 1, S, '#ff5a9d'); P.bush(B, -76, 26, 1, 4, S, '#fff'); P.planter(B, -53.4, 9.4, 2.4, 1, 0, S, '#ff5a5f'); P.car(B, -73.6, 11.6, 1.5, '#8fdc7a', 'van', S); P.mailbox(B, -51, 39, 1.57, S);
  B.at(-63.6, S, 30.6, 0.2, () => { B.g(torus(0.9, 0.3, 24, 10), '#ff8a3d', [0, 0.9, 0], [0, 0, 0], 1, { mat: GL }); B.g(torus(0.9, 0.3, 24, 10), '#3fc9c0', [0, 0.9, 1.4], 0, 1, { mat: GL }); B.g(torus(0.9, 0.3, 24, 10), '#ff6cb8', [0, 0.9, -1.4], 0, 1, { mat: GL }); for (const v of [-1.4, 0, 1.4]) { B.cb(-1.0, 0, v, 0.5, 1.6, 0.6); B.cb(1.0, 0, v, 0.5, 1.6, 0.6); B.cb(0, 1.55, v, 1.6, 0.6, 0.6); } });
  W.addCrate(-75, S, 21.4, 0.2); W.addCrate(-51.4, S, 22.6, 0.5); W.addCrate(-50.8, S, 23.8, 0.1); W.addBarrel(-55, S, 24.4, '#37d7ff'); W.addBarrel(-65.4, S, 26.4, '#ff8a3d');
}

function east(B, W) {
  // fliperama e casas do sudeste
  B.at(62.6, S, 16.6, 0, () => {
    const h = 4.1; B.room(0, 0, 15, 10.4, h, 0.34, '#8b5cf6', { n: [{ u: -1, w: 3.4, h: 2.8, k: 'awn', ac: '#ffd23f' }, { u: 5, w: 2.8, y: 0.9, h: 1.9, k: 'glass' }], s: [{ u: -3.4, w: 2.2, h: 2.5 }, { u: 3, w: 3, y: 1.1, h: 1.5, k: 'win' }], w: [{ u: 1.4, w: 2, h: 2.5, k: 'door', dc: '#3fc9c0' }], e: [{ u: 2.8, w: 2, y: 1, h: 1.6, k: 'win' }] }, { trim: '#ffd23f', band: '#ff5a9d', inner: '#4a2f8a', ipat: PAT.STUCCO, foot: '#5b3aa8' }); B.det(() => flat(B, -7.5, -5.2, 7.5, 5.2, 0.02, '#5a3fb0', PAT.CHECK, 2), 'g'); B.slab(0, h, 0, 15.4, 10.8, 0.3, '#f3dcc8'); B.parapet(0, h + 0.3, 0, 15.4, 10.8, 0.8, '#ff5a9d', { e: [[-2.4, 1.8]] });
    for (let i = 0; i < 4; i++) P.arcade(B, -6.5 + i * 1.05 + (i > 1 ? 6 : 0), -4.4 + (i > 1 ? 0.1 : 0), 0, ['#ff5a5f', '#3fc9c0', '#ffd23f', '#ff6cb8'][i]); for (let i = 0; i < 3; i++) P.arcade(B, 0.6 + i * 1.02, 0.6, Math.PI, ['#58c95c', '#2f8bff', '#ff8a3d'][i]); for (let i = 0; i < 3; i++) P.arcade(B, 0.6 + i * 1.02, 1.5, 0, ['#ff5a9d', '#ffd23f', '#3fc9c0'][i]); P.counter(B, -6.2, 1.6, Math.PI / 2, 3, '#ff5a9d'); P.vending(B, 6.8, 3.6, -Math.PI / 2, '#3fc9c0'); P.sofa(B, 5.4, 4.2, Math.PI, '#ffb02e'); for (const u of [-4, 3]) { B.b(u, h - 0.12, 0, 3.6, 0.08, 0.14, '#7df9ff', { mat: GW }); B.b(u, h - 0.12, 2.4, 3.6, 0.08, 0.14, '#ff6cb8', { mat: GW }); }
    B.board(-0.6, h + 1.7, -4.9, 8, 1.6, 'FLIPERAMA', { a: { bg: '#2a1a58', fg: '#7df9ff', dots: 'rgba(255,90,157,.7)' }, pw: 512, frame: '#ff5a9d', two: 1 }, Math.PI); P.ac(B, 4.4, 1.6, h + 0.3); B.b(-3, h + 0.3, 1.6, 2.6, 1.05, 0.5, '#c98548', { c: 1, pat: PAT.PLANK }); W.addCrate(57.6, S + h + 0.3, 19.6, 0.3); W.addBarrel(60, S + h + 0.3, 20.6, '#58ff6a');
    B.stairs(8.6, -1.3, -Math.PI / 2, 6.4, 1.7, 0, h + 0.3, '#3fc9c0', { c2: '#8ff0d0', sides: [-1] }); B.b(8.6, h, 2.75, 1.9, 0.3, 1.75, '#8ff0d0', { c: 1 }); B.b(9.5, h + 0.3, 2.75, 0.12, 0.8, 1.7, '#fff', { c: 1 });
  });
  lawn(B, 50, 24, 76.6, 40.6); house(B, 56, 33.4, Math.PI, { c: 4, seed: 5, back: 1 }); cottage(B, W, 70.4, 33, Math.PI, { c: 6, w: 10.6, d: 9, roof: 'sweep', in: () => livingRoom(B, 2) });
  P.hedge(B, 63.4, 25.2, 5, 0.8, 1.2, 0, S); P.tree(B, 63.2, 37.8, 1.2, 3, S); P.bush(B, 50.8, 27, 1, 3, S, '#ffd23f'); P.bush(B, 75.8, 26.4, 1, 2, S, '#ff5a9d'); P.planter(B, 53.4, 9.4, 2.4, 1, 0, S, '#3fc9c0'); P.car(B, 74.4, 13.6, 1.55, '#ff8a3d', 'fusca', S); P.bench(B, 63.4, 28.6, 0, S, '#8b5cf6'); P.cart(B, 53, 23, 1, S); P.trash(B, 70.8, 9.2, S, '#ff5a9d');
  B.at(63.4, S, 32, 0, () => { B.b(0, 0, 0, 2.6, 0.32, 2.6, '#c98548', { c: 1, pat: PAT.PLANK }); B.b(0, 0.2, 0, 2.3, 0.16, 2.3, '#ffdf9c', { pat: PAT.SAND }); B.b(0.2, 0.3, 0.1, 0.7, 0.4, 0.7, '#ffdf9c', { pat: PAT.SAND }); B.g(cyl(0.05, 0.2, 0.3, 8), '#ffdf9c', [0.2, 0.84, 0.1]); });
  W.addCrate(75.6, S, 22, 0.2); W.addCrate(74.6, S, 22.8, 0.5); W.addCrate(51.6, S, 21.4, 0.1); W.addBarrel(55, S, 25, '#ff4fa3'); W.addBarrel(65.6, S, 27, '#ffd23f');
}

function northRow(B, W) {
  const list = [[-72, 0, 0], [-60.5, 2, 1], [-34, 5, 2], [-21, 3, 0], [-8.6, 4, 1], [8, 6, 2], [21, 7, 0], [34, 1, 1], [60.5, 0, 2], [72.5, 5, 0]];
  lawn(B, -78, -74.6, 78, -66);
  list.forEach(([x, c, r], i) => { if (i === 3) return; house(B, x, -60.5, 0, { c, seed: r + i * 3, w: 9 + (i % 3) * 0.8, d: 9.6, fl: i % 4 === 1 ? 3 : 2, roof: ['sweep', 'bell', 'barrel'][r], di: i % 2 ? 0 : 1 }); });
  cottage(B, W, -21, -60.5, 0, { c: 3, w: 11.6, d: 9.6, in: () => { P.counter(B, 4.2, -1, Math.PI / 2, 4, '#ff5a5f'); for (let i = 0; i < 3; i++) { P.stool(B, -4 + i * 1.7, -3.2, 0, '#ff5a5f', 0.6); B.b(-4 + i * 1.7, 0.6, -3.5, 0.62, 0.8, 0.12, '#ff5a5f', { r: 0.06 }); B.b(-4 + i * 1.7, 1.2, -4.55, 1.1, 1.2, 0.06, '#bff4ff', { mat: MAT.GLASS }); } P.sofa(B, -4.2, 2.2, Math.PI / 2, '#3fa3ff'); B.board(0, 2.75, -4.6, 3.4, 0.6, 'BIGODES R$ 5', { a: { bg: '#2f8bff' }, frame: '#ff5a5f' }); } });
  B.board(-21, 3.3, -55.2, 5.6, 0.8, 'BARBEARIA', { a: { bg: '#ff5a5f' }, pw: 512, frame: '#fff' });
  // esquinas da faixa norte: mirante e pracinha
  for (const [x, k] of [[-47, 0], [47, 1]]) B.at(x, S, -61, 0, () => { B.b(0, 0, -2, 7, 1.3, 6, ['#ffb48f', '#b79bff'][k], { c: 1, pat: PAT.STONE, uv: 2.4 }); B.stairs(0, 2.6, Math.PI / 2, 3.2, 3, 0, 1.3, '#fff3df', { rail: false }); for (const [a, b] of [[-3, -4.4], [3, -4.4], [-3, 0.4], [3, 0.4]]) P.column(B, a, b, 1.3, 2.7, 0.18); B.g(dbl(flipG(surf((a, b) => { const t = a * TAU, q = b * 4.5 * (0.7 + 0.3 / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t)))); return [Math.cos(t) * q, 2.2 * (1 - b) ** 1.4 + b ** 6 * 0.25, Math.sin(t) * q]; }, 24, 8))), ['#3fc9c0', '#ff6cb8'][k], [0, 4, -2], Math.PI / 4, [1, 1, 0.95], { pat: PAT.ROOF, uv: 3 }); B.cb(0, 4, -2, 7, 1, 6, 0, { nowalk: true }); P.bench(B, 0, -3.4, 0, 1.3); P.planter(B, -5, 4.6, 2, 0.9, 0, 0); P.planter(B, 5, 4.6, 2, 0.9, 0, 0, '#3fc9c0'); });
  for (const [x, s] of [[-66.2, 2], [-40.4, 3], [-14.6, 5], [14.8, 1], [27.6, 7], [40.6, 4], [66.6, 6]]) { P.tree(B, x, -69.4, 1.1, s, S, s % 3 ? '#3fb457' : '#ffb347'); }
  for (const x of [-66.4, -27.5, 14.4, 40, 54.4]) P.bush(B, x, -57.2, 0.85, x & 7, S, '#ffd23f'); for (const x of [-70, -31, 0, 24, 66]) { P.hedge(B, x, -71.4, 5, 0.8, 1.15, 0, S); }
  for (let i = 0; i < 11; i++) P.lamp(B, -75 + i * 15, -51.4, -1.57, S); P.bench(B, -28, -52, 0, S); P.bench(B, 2, -52, 0, S, '#3fc9c0'); P.bench(B, 27.6, -52, 0, S, '#ff6cb8'); P.mailbox(B, -14, -51.6, 0, S); P.mailbox(B, 66, -51.6, 0, S, '#ff5a5f'); P.trash(B, 14.6, -51.7, S); P.hydrant(B, -40.4, -51.4, S); P.hydrant(B, 41, -51.4, S);
  for (const [x, z, r] of [[-66.4, -64, 0.2], [-27.4, -66.2, 0.5], [-26.4, -67.2, 0.1], [2.4, -58, 0.6], [14.4, -65.4, 0.3], [27.4, -58.6, 0.2], [66.6, -63.4, 0.7]]) W.addCrate(x, S, z, r); for (const [x, z, c] of [[-54.6, -57.4, '#ff8a3d'], [-1, -66.4, '#58ff6a'], [40.4, -64.6, '#ff4fa3'], [27.8, -70, '#37d7ff']]) W.addBarrel(x, S, z, c);
  B.b(0, 0, -75.4, 180, 2.6, 0.5, '#ffb48f', { pat: PAT.BRICK, uv: 2.4, c: 1 }); B.b(0, 2.6, -75.4, 180, 0.2, 0.8, '#fff'); B.cb(0, 0, -75.8, 180, 12, 0.6, 0, { ghost: true });
}

function beach(B, W) {
  for (let i = 0; i < 12; i++) { const x = -82.5 + i * 15; P.palm(B, x + (i % 2) * 2, 55.2, 6.2 + (i % 3) * 0.6, i + 20, S); P.lamp(B, x + 7, 49.9, -1.57, S); }
  P.tower(B, -30, 62.4, Math.PI, -0.16); P.tower(B, 46, 62.6, Math.PI, -0.16); P.boat(B, -58, 62.6, 0.5, '#ff5a5f', -0.3); P.boat(B, 14, 63.2, -0.3, '#2f9bff', -0.35); P.boat(B, 70, 62.4, 0.8, '#ffd23f', -0.28);
  const g = (x, z) => W.col.terrain(x, z), C = ['#ff5a5f', '#2f9bff', '#ffd23f', '#ff6cb8', '#3fc9c0', '#8b5cf6'];
  for (let i = 0; i < 9; i++) { const x = -74 + i * 18.4 + (i % 2) * 2, z = 60 + (i % 3) * 1.6, y = g(x, z); P.umbrella(B, x, z, C[i % 6], y, 2.4, 1.7); B.b(x + 1.1, y - 0.02, z + 0.5, 0.95, 0.06, 1.9, C[(i + 2) % 6], { pat: PAT.STRIPE, uv: 0.8, ry: 0.2 }); if (i % 2) P.lounger(B, x - 1.2, z + 0.2, 0.2, y, C[(i + 3) % 6]); }
  for (const [x, z, s] of [[-46, 63, 1.2], [-44.6, 64.2, 0.8], [30, 64, 1.3], [31.8, 63, 0.7], [-2, 65.6, 1], [82, 63, 1.4], [-84, 63.4, 1.4]]) { const y = g(x, z); B.g(blob(s, 1, 0.2, 3), '#b9a6c9', [x, y + s * 0.3, z], x, [1.2, 0.85, 1], { pat: PAT.STONE, uv: 2 }); B.cc(x, y - 0.2, z, s * 1.05, s * 1.25, { nowalk: true }); }
  for (let i = 0; i < 5; i++) P.board(B, -20 + i * 0.9, 58.2, 0.15, C[i], '#fff', -0.05); B.cb(-18.2, 0, 58.2, 4.4, 2, 0.3); B.at(4, g(4, 60.4), 60.4, 0.4, () => { B.b(0, 0, 0, 1.8, 0.7, 1.8, '#ffdf9c', { pat: PAT.SAND, c: 1 }); for (const [a, b] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) { B.cy(a, 0.2, b, 0.24, 0.3, 0.9, '#ffdf9c', { pat: PAT.SAND, seg: 10 }); B.cy(a, 1.1, b, 0.02, 0.34, 0.34, '#ffcf80', { pat: PAT.SAND, seg: 10 }); } });
  P.kiosk(B, -8, 51.6, Math.PI, '#3fc9c0', 'ÁGUA DE COCO', S); P.kiosk(B, 34, 51.6, Math.PI, '#ff6cb8', 'AÇAÍ', S); P.kiosk(B, -64, 51.6, Math.PI, '#ffb02e', 'PASTEL', S); P.cart(B, 60, 52.4, 0.4, S); P.cart(B, -36, 52.6, 3.4, S);
  for (const x of [-77, -50, -24, 8, 22, 50, 76]) P.bench(B, x, 54.2, Math.PI, S, C[(x + 80) % 6]); for (const x of [-40, 20, 66]) P.planter(B, x, 51, 3, 1, 0, S, C[(x + 60) % 6]); P.trash(B, -14, 50.3, S); P.trash(B, 40, 50.3, S, '#ff8a3d');
  for (const [x, z, r] of [[-54, 52, 0.3], [-53, 53, 0.6], [15, 52, 0.2], [68, 53.6, 0.5], [-26, 60.4, 0.4], [56, 60.6, 0.8]]) W.addCrate(x, z < 57 ? S : g(x, z), z, r); for (const [x, z, c] of [[-46, 51, '#ff4fa3'], [28, 53.6, '#58ff6a'], [-12, 59.4, '#ffd23f'], [84, 52, '#37d7ff'], [-83.6, 52, '#ff8a3d']]) W.addBarrel(x, z < 57 ? S : g(x, z), z, c);
  B.cb(0, -2, 71.4, 180, 14, 1, 0, { ghost: true, nowalk: true });
  for (let i = 0; i < 13; i++) { const x = -84 + i * 14; B.g(sph(0.42, 10, 8), i % 2 ? '#ff5a5f' : '#fff', [x, -0.62, 72.4]); }
}

function streets(B, W) {
  const A = [['taxi', -28, 3.4, 0, '#ffc629'], ['van', -57, -3.2, Math.PI, '#ff8f7a'], ['fusca', 30, -3.4, Math.PI + 0.1, '#5fd0c5'], ['pickup', 60, 3.4, 0.05, '#8fdc7a'], ['taxi', 47.6, -23, 1.57, '#ffc629'], ['fusca', -47.4, 24, -1.57, '#ff6cb8'], ['fusca', -42.8, -31, 1.6, '#2f9bff'], ['van', 43, 27, 1.5, '#b79bff'], ['pickup', -14, -46.8, 0.08, '#ff5a5f'], ['fusca', 25, -45, Math.PI, '#ffd15c'], ['van', 56, -47.8, 0, '#7cc4ff'], ['fusca', -58, -44.6, Math.PI - 0.1, '#8fdc7a'], ['fusca', -22, 43.6, Math.PI, '#ffb02e'], ['van', 14, 47, 0.04, '#ff8f7a'], ['taxi', 54, 43.4, Math.PI, '#ffc629'], ['pickup', -58, 47, 0.05, '#7cc4ff']];
  for (const [k, x, z, r, c] of A) P.car(B, x, z, r, c, k);
  // ruas das bases com ônibus, portal e muros
  for (const s of [-1, 1]) {
    const T = s < 0 ? '#2f8bff' : '#ff4646', T2 = s < 0 ? '#9fd0ff' : '#ffb0a8', x = s * 83;
    B.det(() => { B.g(FL(9.4, 26), T, [s * 83.4, 0.025, 0], 0, 1, { pat: PAT.STONE, uvFn: (a, b, c) => [a / 2.6, c / 2.6] }); }, 'g'); P.bus(B, s * 79.4, 18.6, Math.PI / 2 + 0.03 * s, T, '#ffd23f'); P.bus(B, s * 79.4, -20.6, Math.PI / 2 - 0.04 * s, T2, T);
    B.at(s * 77.4, 0, 0, 0, () => { for (const z of [-6.4, 6.4]) { B.cy(0, 0, z, 0.5, 0.62, 6, T, { c: 1, mat: GL, seg: 16 }); for (let i = 0; i < 4; i++) B.g(torus(0.56, 0.1, 16, 6), '#fff', [0, 1 + i * 1.4, z], [Math.PI / 2, 0, 0]); B.g(sph(0.72, 14, 10), '#ffd23f', [0, 6.4, z], 0, 1, { mat: GL }); } B.at(0, 6.2, 0, s < 0 ? Math.PI / 2 : -Math.PI / 2, () => { B.b(0, -0.9, 0, 12, 1.7, 0.3, T, { r: 0.12, mat: GL }); for (const q of [1, -1]) B.art(0, -0.05, q * 0.17, 11.5, 1.5, B.atlas.text(s < 0 ? 'EQUIPE AZUL' : 'EQUIPE VERMELHA', { w: 512, h: 68, bg: T }), q > 0 ? 0 : Math.PI); }); B.cb(0, 5.2, 0, 0.5, 1.8, 12); });
    for (let i = 0; i < 4; i++) P.crates(B, s * 81 + (i % 2) * 0.0, i < 2 ? -9.4 - i * 1.14 : 9.4 + (i - 2) * 1.14, 0, '#e0a35c'); P.hedge(B, s * 82, -33, 5, 1, 1.2); P.hedge(B, s * 82, 33, 5, 1, 1.2); P.planter(B, s * 82.4, -46, 3, 1, 0.4); P.planter(B, s * 82.4, 43, 3, 1, -0.4);
    // muro e casario de fundo
    B.b(s * 89.4, 0, -10, 0.7, 3, 132, s < 0 ? '#9fb8ff' : '#ffb0a0', { c: 1, pat: PAT.BRICK, uv: 2.4 }); B.b(s * 89.4, 3, -10, 1, 0.22, 132, '#fff'); B.cb(s * 89.9, 0, 0, 0.6, 16, 160, 0, { ghost: true }); for (let i = 0; i < 9; i++) P.bush(B, s * 88.4, -70 + i * 15, 1.1, i + 2, 0);
    for (let i = 0; i < 9; i++) house(B, s * 98.6, -68 + i * 13.4, s < 0 ? Math.PI / 2 : -Math.PI / 2, { c: i + (s > 0 ? 3 : 0), seed: i + 2, w: 10, d: 10, fl: 2 + (i % 2), full: false, y: 0 });
    for (let i = 0; i < 6; i++) W.spawns[s < 0 ? 'blue' : 'red'].push([s * (84 + (i % 2) * 2.2), 0, -7.5 + i * 3, s < 0 ? 1.571 : -1.571]); W.spawns[s < 0 ? 'blue' : 'red'].push([s * 84, 0, -27, -s * 1.57], [s * 84, 0, 27, -s * 1.57], [s * 84, 0, -40, -s * 1.57], [s * 84, 0, 40, -s * 1.57]);
  }
  for (const [x, z, r] of [[-22, 6.4, 1.57], [22, -6.4, -1.57], [-38.6, 6.6, 1.57], [38.6, -6.6, -1.57], [-60, 7.9, 1.57], [60, -7.9, -1.57], [-39.6, -20, 0], [39.8, 20, Math.PI], [-50.4, -34, Math.PI], [50.4, 34, 0], [-39.6, 26, 0], [39.8, -24, Math.PI], [4, -41.4, 1.57], [-4, 41.6, -1.57]]) P.lamp(B, x, z, r, S);
  // cercas de rua, cones, placas e hidrantes
  for (const [x, z] of [[-38.6, 9], [38.9, -9], [6.6, 34], [-6.6, -21]]) P.hydrant(B, x, z, S); for (const [x, z] of [[-48, 2.6], [-47.2, 3.4], [44, -4], [44.8, -4.8], [2.4, -24], [1.6, -25], [-2, 33.4]]) P.cone(B, x, z); B.at(1.4, 0, -21.4, 0.2, () => { B.b(0, 0.55, 0, 3, 0.36, 0.12, '#ff7a2e', { pat: PAT.STRIPE, uv: 0.8 }); for (const s of [-1, 1]) B.b(s * 1.2, 0, 0, 0.12, 0.95, 0.5, '#fff'); B.cb(0, 0, 0, 3, 0.95, 0.3); }); B.at(-1.4, 0, 27.6, -0.2, () => { B.b(0, 0.55, 0, 3, 0.36, 0.12, '#ff7a2e', { pat: PAT.STRIPE, uv: 0.8 }); for (const s of [-1, 1]) B.b(s * 1.2, 0, 0, 0.12, 0.95, 0.5, '#fff'); B.cb(0, 0, 0, 3, 0.95, 0.3); });
  for (const [x, z, r] of [[-45, 1.4, 0.4], [45.6, 1, 0.9], [-1.4, -34, 0.2], [0.6, 41.4, 0.3], [-46, -46, 0.5], [46, 45, 0.2], [-44, 45.6, 0.6], [44, -45.4, 0.1], [72, -45, 0.4], [-72, 45.4, 0.7]]) { W.addCrate(x, 0, z, r); if (x % 3) W.addCrate(x + 1.2, 0, z + 0.4, r + 0.5); } W.addCrate(-45, 1.1, 1.4, 0.7); W.addCrate(45.6, 1.1, 1, 0.3);
  for (const [x, z, c] of [[-43.4, -2.4, '#ff4fa3'], [47.4, 3.2, '#37d7ff'], [-1, 37, '#ffd23f'], [1.8, -38, '#58ff6a'], [-70, 0.6, '#ff8a3d'], [70, -1, '#b06bff']]) W.addBarrel(x, 0, z, c);
  B.det(() => { P.flags(B, -39.6, 4.3, 6.8, -39.6, 4.3, -7.4, 14); P.flags(B, 39.6, 4.3, 6.8, 39.6, 4.3, -7.4, 14); P.flags(B, -5.6, 5.2, 38.6, 5.6, 5.2, 38.6, 12); P.flags(B, -5.4, 5, -38, 5.4, 5, -38, 12); });
  // placas penduradas que balançam ao levar tiro
  const sg = (x, y, z, yaw, t, bg, fg, fr) => { W.addSign(x, y, z, yaw, 1.5, 0.75, B.atlas.text(t, { w: 200, h: 100, bg, fg }), fr); }, arm = (x, y, z, dx, dz) => B.g(tube([[0, 0, 0], [dx * 0.6, 0.06, dz * 0.6], [dx, 0, dz]], 0.045, 6, 6), '#4a3478', [x, y, z]);
  arm(-14.6, 3.7, -19.6, 0, 1.9); sg(-14.6, 3.68, -18.5, 1.571, 'FEIRA', '#58c95c', '#fff', '#ffd23f'); arm(-32.8, 3.4, 20.3, 0, -1.9); sg(-32.8, 3.38, 19.2, 1.571, 'GELADO', '#3fc9c0', '#fff', '#ff5a9d'); arm(22.8, 3.5, 15.2, 0, -1.9); sg(22.8, 3.48, 14.1, 1.571, 'HOTEL', '#ff5a5f', '#ffd23f', '#fff'); arm(-68.4, 3.5, -9.6, 0, 1.9); sg(-68.4, 3.48, -8.5, 1.571, 'PNEUS', '#2a1a38', '#ffd23f', '#ff8a3d'); arm(-69.8, 3.4, 11.2, 0, -1.9); sg(-69.8, 3.38, 10.1, 1.571, 'SURFE', '#2f8bff', '#fff', '#ffd23f'); arm(69.6, 3.6, 11.2, 0, -1.9); sg(69.6, 3.58, 10.1, 1.571, 'JOGOS', '#ff5a9d', '#fff', '#7df9ff'); arm(-16.4, 3.4, -55.5, 0, 1.9); sg(-16.4, 3.38, -54.4, 1.571, 'CORTE', '#fff', '#ff5a5f', '#2f8bff'); arm(63.2, 3.3, -28.8, 0, 1.9); sg(63.2, 3.28, -27.7, 1.571, 'CAFÉ', '#8a4a2c', '#ffe7b0', '#fff'); arm(14.8, 3.6, -19.9, 1.2, 1.4); sg(15.6, 3.58, -18.9, 0.9, 'LANCHE', '#ff8a3d', '#fff', '#ff3d3d');
  // telões de propaganda
  const bill = (x, y, z, yaw, w, h, i, leg = 0) => { B.at(x, y, z, yaw, () => { B.b(0, -h / 2 - 0.25, -0.25, w + 0.5, h + 0.5, 0.4, '#3d2a63', { r: 0.1, mat: GL }); B.b(0, -h / 2 - 0.55, 0.05, w * 0.9, 0.14, 0.5, '#ffd23f'); for (let k = 0; k < 4; k++) B.g(sph(0.12, 8, 6), '#fff2b8', [(k - 1.5) * w * 0.26, -h / 2 - 0.4, 0.34], 0, 1, { mat: GW }); if (leg) for (const s of [-1, 1]) { B.b(s * w * 0.3, -h / 2 - leg, -0.3, 0.26, leg, 0.26, '#4a3478', { c: 1 }); } B.cb(0, -h / 2 - 0.25, -0.25, w + 0.5, h + 0.5, 0.4, 0, { cl: '#3d2a63' }); }); W.boards.push({ x: x + Math.sin(yaw) * 0.01, y, z: z + Math.cos(yaw) * 0.01, yaw, w, h, i }); };
  bill(-31, 8.0, -37.4, Math.PI, 8, 4, 0, 2.9); bill(39.4, 5.6, -40.2, -0.7, 7, 3.5, 1, 3.7); bill(-49.8, 5.9, -5.2, 1.2, 7, 3.5, 2, 4); bill(50.6, 6, 38.8, -2.2, 7, 3.5, 3, 4.1); bill(-41.8, 6, 50.6, Math.PI - 0.5, 7, 3.5, 4, 4.1); bill(24, 7.4, 15.1, Math.PI, 0.01, 0.01, 0); W.boards.pop();
}
