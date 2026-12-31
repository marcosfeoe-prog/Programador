// Carrega as malhas esculpidas, monta esqueletos e anima tudo de forma procedural:
// IK de braços e pernas, passos sem deslizamento, molas em cabelo/cauda/orelhas/antena.
import * as THREE from 'three';
import { toon, outline, MAT } from '../render/toon.js';
import { faceAtlas, emblem, EXPR } from './faces.js';
import { clamp, damp, ease, lerp, sat, smooth, Spring, TAU, track, angDiff, rand } from '../core/util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
let DB = null;
export async function loadModels(url, onProg) {
  const r = await fetch(url); if (!r.ok) throw new Error('modelos ' + r.status);
  if (r.body && onProg) { const rd = r.body.getReader(), ch = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; ch.push(value); n += value.length; onProg(Math.min(1, n / 4.8e6)); } DB = JSON.parse(await new Blob(ch).text()); } else DB = await r.json();
  return DB;
}
const bin = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
function mesh(m) {
  if (m.geo) return m.geo;
  const g = new THREE.BufferGeometry(), n = m.n, P = new Int16Array(bin(m.P)), pos = new Float32Array(n * 3);
  for (let i = 0; i < pos.length; i++) pos[i] = P[i] / 12000;
  const N = new Int8Array(bin(m.N)), nn = new Int8Array(n * 4); for (let i = 0; i < n; i++) { nn[i * 4] = N[i * 3]; nn[i * 4 + 1] = N[i * 3 + 1]; nn[i * 4 + 2] = N[i * 3 + 2]; }
  const K = new Uint8Array(bin(m.K)), A = new Uint8Array(bin(m.A)), col = new Uint8Array(n * 4), mp = new Uint8Array(n * 2);
  for (let i = 0; i < n; i++) { const e = m.pal[K[i]]; col[i * 4] = e[0]; col[i * 4 + 1] = e[1]; col[i * 4 + 2] = e[2]; col[i * 4 + 3] = A[i]; mp[i * 2] = e[3]; }
  const J3 = new Uint8Array(bin(m.J)), W3 = new Uint8Array(bin(m.W)), J = new Uint8Array(n * 4), W = new Uint8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { J[i * 4 + k] = J3[i * 3 + k]; W[i * 4 + k] = W3[i * 3 + k]; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nn, 4), 3, 0, true));
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 4, true));
  g.setAttribute('aMP', new THREE.BufferAttribute(mp, 2));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin(m.I)), 1));
  g.boundingSphere = new THREE.Sphere(V(0, 0.95, 0), 1.5); g.boundingBox = new THREE.Box3(V(-1, 0, -1), V(1, 2.2, 1));
  delete m.P; delete m.N; delete m.K; delete m.A; delete m.J; delete m.W; delete m.I;
  return (m.geo = g);
}
function patchGeo(p, bi) {
  if (p.geo) return p.geo;
  const n = p.P.length / 3, g = new THREE.BufferGeometry(), uv = new Float32Array(n * 2), r = p.rect;
  for (let i = 0; i < n; i++) { uv[i * 2] = p.U[i * 2] * (p.face ? 0.25 : 1); uv[i * 2 + 1] = p.U[i * 2 + 1] * (p.face ? 0.5 : 1); } void r;
  g.setAttribute('position', new THREE.Float32BufferAttribute(p.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(n * 4).fill(255), 4, true));
  const mp = new Uint8Array(n * 2); for (let i = 0; i < n; i++) mp[i * 2] = p.mat || 0; g.setAttribute('aMP', new THREE.BufferAttribute(mp, 2));
  const si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = bi[p.bone]; sw[i * 4] = 255; }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); g.setIndex(p.I);
  g.boundingSphere = new THREE.Sphere(V(0, 0.95, 0), 1.5);
  return (p.geo = g);
}
const texCache = {};
let faceS = 256;
export const setFaceRes = (s) => { faceS = s; };
function texs(id) { return (texCache[id] ||= { face: faceAtlas(id, faceS), emb: emblem(id) }); }

// Rotação que leva o par (direção, polo) do repouso ao par desejado.
const _a = V(), _b = V(), _c = V(), _m4 = new THREE.Matrix4();
function frameQ(d, p, out) { _a.copy(d).normalize(); _b.copy(p).addScaledVector(_a, -_a.dot(p)); if (_b.lengthSq() < 1e-8) _b.set(_a.y, _a.z, _a.x).addScaledVector(_a, -(_a.x * _a.y + _a.y * _a.z + _a.z * _a.x)); _b.normalize(); _c.crossVectors(_a, _b); _m4.makeBasis(_a, _b, _c); return out.setFromRotationMatrix(_m4); }
const _q1 = Q(), _q2 = Q(), _e = new THREE.Euler();
const eq = (x, y, z, out) => out.setFromEuler(_e.set(x, y, z, 'YXZ'));

// Personalidade de movimento de cada um.
const STYLE = {
  max: { bounce: 1.15, lean: 1.1, lift: 0.17, sway: 0.09, breathe: 1.6, stance: 0.12, hold: [-0.115, -0.13, 0.27], up: 0 },
  luna: { bounce: 0.9, lean: 0.85, lift: 0.14, sway: 0.17, breathe: 1.45, stance: 0.09, hold: [-0.105, -0.13, 0.27], up: 0 },
  brutus: { bounce: 0.75, lean: 0.6, lift: 0.12, sway: 0.13, breathe: 1.1, stance: 0.15, hold: [-0.17, -0.2, 0.4], up: 0 },
  bolt: { bounce: 0.6, lean: 0.8, lift: 0.15, sway: 0.03, breathe: 0.8, stance: 0.12, hold: [-0.13, -0.12, 0.28], up: 0, step: true },
  ziggy: { bounce: 1.35, lean: 1.45, lift: 0.16, sway: 0.1, breathe: 2.1, stance: 0.12, hold: [-0.11, -0.13, 0.27], up: 0 },
};

export class CharModel {
  constructor(id, o = {}) {
    const d = DB[id]; this.id = id; this.S = STYLE[id];
    this.group = new THREE.Group(); this.inner = new THREE.Group(); this.group.add(this.inner);
    const bi = (this.bi = {}); d.bones.forEach((b, i) => (bi[b[0]] = i));
    this.n = d.bones.length; this.par = d.bones.map((b) => (b[1] ? bi[b[1]] : -1)); this.rest = d.bones.map((b) => V(...b[2]));
    this.off = this.rest.map((r, i) => (this.par[i] < 0 ? r.clone() : r.clone().sub(this.rest[this.par[i]])));
    this.mq = this.rest.map(() => Q()); this.mp = this.rest.map((r) => r.clone());
    const bones = (this.bones = d.bones.map((b) => { const x = new THREE.Bone(); x.name = b[0]; return x; }));
    bones.forEach((b, i) => { b.position.copy(this.off[i]); this.par[i] < 0 ? this.inner.add(b) : bones[this.par[i]].add(b); });
    const inv = this.rest.map((r) => new THREE.Matrix4().makeTranslation(-r.x, -r.y, -r.z));
    this.skel = new THREE.Skeleton(bones, inv); bones[bi.head].scale.setScalar(id === 'brutus' ? 1.04 : 1.1); // cabeção de desenho
    const T = texs(id);
    this.mat = toon({}); this.matF = toon({ map: T.face, transparent: true, depthWrite: false, offset: 2 }); this.matE = toon({ map: T.emb, transparent: true, depthWrite: false, offset: 2 }); this.matO = outline({ on: false, w: o.line ?? 1, max: 0.022 });
    const sm = (g, m) => { const s = new THREE.SkinnedMesh(g, m); s.bind(this.skel, new THREE.Matrix4()); s.frustumCulled = false; this.inner.add(s); return s; };
    this.hi = sm(mesh(d.hi), this.mat); this.lo = sm(mesh(d.lo), this.mat); this.ol = sm(mesh(d.hi), this.matO);
    this.hi.castShadow = false; this.lo.castShadow = true; this.hi.receiveShadow = this.lo.receiveShadow = true;
    d.patches[0].mat = id === 'bolt' ? MAT.GLOW : MAT.MATTE;
    this.face = sm(patchGeo(d.patches[0], bi), this.matF); this.emb = sm(patchGeo(d.patches[1], bi), this.matE); this.face.renderOrder = 2; this.emb.renderOrder = 2; this.face.receiveShadow = this.emb.receiveShadow = true;
    // comprimentos e referências do repouso
    const R = this.rest, L = (a, b) => R[bi[a]].distanceTo(R[bi[b]]);
    this.len = { ua: L('armL', 'foreL'), fa: L('foreL', 'handL'), th: L('thighL', 'shinL'), sh: L('shinL', 'footL') };
    this.ank = R[bi.footL].y; this.hipY = R[bi.hips].y; this.hipX = R[bi.thighL].x; this.chestY = R[bi.chest].y; this.shY = R[bi.armL].y; this.shX = R[bi.armL].x;
    this.rf = {};
    for (const S of ['L', 'R']) {
      const dir = (a, b) => R[bi[b]].clone().sub(R[bi[a]]).normalize(), F = V(0, 0, 1), K = V(0, 0, -1);
      this.rf['arm' + S] = frameQ(dir('arm' + S, 'fore' + S), K, Q()).invert(); this.rf['fore' + S] = frameQ(dir('fore' + S, 'hand' + S), K, Q()).invert(); this.rf['hand' + S] = frameQ(dir('fore' + S, 'hand' + S), F, Q()).invert();
      this.rf['thigh' + S] = frameQ(dir('thigh' + S, 'shin' + S), F, Q()).invert(); this.rf['shin' + S] = frameQ(dir('shin' + S, 'foot' + S), F, Q()).invert();
    }
    this.chains = d.chains.map((c) => ({ ...c, n: c.b.map((nm, k) => { const i = bi[nm], nx = c.b[k + 1]; const tip = nx ? this.off[bi[nx]].clone() : (c.b.length > 1 ? this.off[i].clone().normalize().multiplyScalar(0.12) : V(0, nm.startsWith('tag') ? -0.08 : nm.startsWith('mou') ? 0 : 0.12, nm === 'pack' ? -0.08 : 0).add(V(nm === 'mouL' ? 0.12 : nm === 'mouR' ? -0.12 : 0))); return { i, tip, x: null, v: V() }; }) }));
    // estado de animação
    this.ph = Math.random(); this.t = Math.random() * 10; this.w = { move: 0, sprint: 0, crouch: 0, air: 0, ads: 0, dead: 0, emote: 0 };
    this.sq = new Spring(260, 15, 0); this.kick = new Spring(420, 24, 0); this.jolt = new Spring(230, 15, 0); this.turn = new Spring(120, 14, 0); this.mvx = 0; this.mvz = 0; this.pv = V(); this.pyaw = null; this.lvy = 0; this.wasG = true;
    this.lock = [V(), V()].map((p) => ({ p, yaw: 0, t: 1, a: V(), b: V(), ya: 0, yb: 0, init: false }));
    this.expr = 0; this.blink = rand(1, 3); this.curl = { L: 1, R: 1 }; this.wpn = null; this.wPos = V(); this.wQ = Q(); this.gazeY = 0; this.lodK = 0;
    this.lodSet(0);
  }
  // LOD: malha simplificada, sem emblema e contorno conforme a distância.
  lodSet(k) { if (k === this.lodK && this.lodInit) return; this.lodInit = true; this.lodK = k; const hi = k === 0; this.hi.visible = hi; this.lo.visible = !hi || this.lo.castShadow; this.loMask = hi; const m = this.lo; if (hi) { m.material = CharModel.shadowOnly; } else m.material = this.mat; this.ol.geometry = hi ? this.hi.geometry : this.lo.geometry; this.ol.visible = k < 3; this.face.visible = k < 3; this.emb.visible = k < 2; }
  setWeapon(w) { if (this.wpn) this.inner.remove(this.wpn.group); this.wpn = w; if (w) this.inner.add(w.group); }
  dispose() { this.group.removeFromParent(); this.mat.dispose(); this.matF.dispose(); this.matE.dispose(); this.matO.dispose(); this.skel.dispose(); }

  _set(n, q) { const i = this.bi[n], p = this.par[i]; const b = this.bones[i]; b.quaternion.copy(q); if (p < 0) { this.mq[i].copy(q); this.mp[i].copy(b.position); } else { this.mq[i].multiplyQuaternions(this.mq[p], q); this.mp[i].copy(this.off[i]).applyQuaternion(this.mq[p]).add(this.mp[p]); } }
  _setM(i, qm) { const p = this.par[i], b = this.bones[i]; b.quaternion.copy(_q2.copy(this.mq[p]).invert().multiply(qm)); this.mq[i].copy(qm); this.mp[i].copy(this.off[i]).applyQuaternion(this.mq[p]).add(this.mp[p]); }
  _pos(i) { const p = this.par[i]; return this.mp[i].copy(this.off[i]).applyQuaternion(this.mq[p]).add(this.mp[p]); }
  // IK de dois ossos com polo.
  _ik(up, lo, T, l1, l2, pole) {
    const bi = this.bi, S = this._pos(bi[up]), d = V().subVectors(T, S), D = clamp(d.length(), Math.abs(l1 - l2) + 0.01, (l1 + l2) * 0.995); d.normalize();
    const a = Math.acos(clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1)), pp = V().copy(pole).addScaledVector(d, -d.dot(pole)).normalize();
    const E = V().copy(S).addScaledVector(d, Math.cos(a) * l1).addScaledVector(pp, Math.sin(a) * l1), end = V().copy(S).addScaledVector(d, D);
    const d1 = V().subVectors(E, S), d2 = V().subVectors(end, E);
    this._setM(bi[up], frameQ(d1, pp, _q1).multiply(this.rf[up])); this._setM(bi[lo], frameQ(d2, pp, _q1).multiply(this.rf[lo]));
  }
  _hand(S, wrist, dir, thumb, curl, pole) {
    this._ik('arm' + S, 'fore' + S, wrist, this.len.ua, this.len.fa, pole); this._setM(this.bi['hand' + S], frameQ(dir, thumb, _q1).multiply(this.rf['hand' + S]));
    const s = S === 'L' ? -1 : 1, c = (this.curl[S] = damp(this.curl[S], curl, 14, this.dt));
    this._set('fin' + S, eq(0, 0, s * c * 1.25, _q1)); this._set('fin2' + S, eq(0, 0, s * c * 1.35, _q1)); this._set('thumb' + S, eq(0, 0, s * c * 0.55, _q1));
  }

  // st: {x,z,yaw,vx,vz,vy,ground,pitch,crouch,sprint,ads,reload,sw,fire,dead,emote,et,face}
  update(dt, st) {
    dt = Math.min(dt, 0.05); this.dt = dt; const S = this.S, w = this.w, t = (this.t += dt), bi = this.bi;
    const cy = Math.cos(st.yaw), sy = Math.sin(st.yaw), vx = st.vx * cy - st.vz * sy, vz = st.vx * sy + st.vz * cy, sp = Math.hypot(vx, vz);
    const acc = V((vx - this.pv.x) / dt, ((st.vy || 0) - this.pv.y) / dt, (vz - this.pv.z) / dt); acc.clampLength(0, 60); this.pv.set(vx, st.vy || 0, vz);
    const yr = this.pyaw === null ? 0 : clamp(angDiff(this.pyaw, st.yaw) / dt, -12, 12); this.pyaw = st.yaw;
    const mv = sp > 0.35 && st.ground;
    w.move = damp(w.move, mv ? 1 : 0, 13, dt); w.sprint = damp(w.sprint, st.sprint && mv ? 1 : 0, 9, dt); w.crouch = damp(w.crouch, st.crouch || 0, 13, dt); w.air = damp(w.air, st.ground ? 0 : 1, 12, dt); w.ads = damp(w.ads, st.ads ? 1 : 0, 12, dt); w.emote = damp(w.emote, st.emote ? 1 : 0, 9, dt);
    if (sp > 0.3) { const k = 1 - Math.exp(-14 * dt); this.mvx += (vx / sp - this.mvx) * k; this.mvz += (vz / sp - this.mvz) * k; }
    if (st.ground && !this.wasG) { this.sq.kick(-clamp(-this.lvy * 0.75, 1.2, 8)); if (this.lvy < -4) for (const l of this.lock) l.init = false; }
    if (!st.ground && this.wasG && st.vy > 2) this.sq.kick(4.6);
    this.wasG = st.ground; this.lvy = st.vy || 0; if (st.fire) { this.kick.kick(st.fire * 3.2); this.jolt.kick(st.fire * 1.2); } if (st.hit) { this.jolt.kick(-5.5 * st.hit); this.sq.kick(-2.2 * st.hit); }
    this.sq.step(dt); this.kick.step(dt); this.jolt.step(dt);
    const leg = this.len.th + this.len.sh, stf = lerp(0.46, 0.34, w.sprint), Lst = leg * lerp(0.95, 1.12, w.sprint) * (1 - w.crouch * 0.25), freq = Math.max(0.9, (sp * stf) / Lst);
    if (st.ground || w.move > 0.1) this.ph = (this.ph + freq * dt) % 1;
    const ph = this.ph, two = Math.sin(ph * TAU * 2), one = Math.sin(ph * TAU);
    const br = Math.sin(t * S.breathe * 1.35), sw1 = Math.sin(t * S.breathe * 0.62 + 1);
    const m = w.move, air = w.air, run = w.sprint;
    const back = this.mvz; // >0 andando para frente
    // ── quadril e tronco ──
    let hy = this.hipY - w.crouch * leg * 0.36 - m * (0.035 + 0.02 * run) + m * Math.abs(one) * 0.05 * S.bounce * (0.8 + run * 0.6) - 0.012 + br * 0.006 * (1 - m);
    if (S.step) hy += m * (Math.round(two * 2) / 2 - two) * 0.008;
    hy -= air * 0.03;
    const lean = m * back * (0.1 + run * 0.2) * S.lean + w.crouch * 0.22, side = -m * this.mvx * 0.12;
    const hipR = [lean * 0.45, m * one * 0.16 * (1 + run * 0.4) + 0, side * 0.6 + m * one * S.sway * 0.9 + (1 - m) * sw1 * S.sway * 0.18], P = { hx: m * one * S.sway * 0.14 + (1 - m) * sw1 * S.sway * 0.12, hz: -w.crouch * 0.05, hy };
    const pit = clamp(st.pitch || 0, -1.3, 1.3), arm = this.wpn && !st.unarmed, cYaw = arm ? -0.38 * (1 - run * 0.5) : 0;
    const spR = [lean * 0.4 - pit * 0.22 + br * 0.012 + this.jolt.x * 0.25, -hipR[1] * 0.9 + cYaw * 0.4, -hipR[2] * 0.7], chR = [lean * 0.25 - pit * 0.3 + br * 0.022 - this.jolt.x * 0.55, -hipR[1] * 0.7 + cYaw * 0.6 + m * run * one * 0.12, -hipR[2] * 0.5];
    const hdR = [-(spR[0] + chR[0] + hipR[0]) * 0.92 - pit * 0.62 - this.jolt.x * 0.35 + m * two * 0.02, -cYaw + this.gazeY, m * one * 0.03 + (1 - m) * sw1 * 0.035];
    // ── arma na mão ──
    const hold = S.hold, A = w.ads, wp = V(hold[0] * (1 - A * 0.25), 0, hold[2]), chestH = hy + (this.chestY - this.hipY);
    wp.y = chestH + (this.shY - this.chestY) + lerp(hold[1], hold[1] * 0.35, A) + br * 0.006;
    { const py = chestH + (this.shY - this.chestY), dy = wp.y - py, dz = wp.z, c = Math.cos(-pit), s = Math.sin(-pit); wp.y = py + dy * c - dz * s; wp.z = dz * c + dy * s + lean * 0.1; }
    let wr = [-pit, 0, 0];
    if (run > 0.01) { wp.x += run * 0.05 + run * one * 0.045; wp.y -= run * (0.05 - Math.abs(one) * 0.03); wp.z -= run * 0.02; wr = [lerp(-pit, 0.42, run), run * (0.75 + one * 0.1), run * 0.25]; }
    else if (m > 0) { wp.x += m * one * 0.012; wp.y += m * two * 0.009; wr[2] += m * one * 0.03; }
    if (air > 0) wp.y += air * 0.03 * clamp(st.vy || 0, -2, 2) * 0.5;
    const k = this.kick.x; wp.z -= k * 0.05 * Math.cos(pit); wp.y += k * 0.012; wr[0] -= k * 0.16;
    if (st.sw >= 0) { const d = Math.sin(Math.min(1, st.sw) * Math.PI); wp.y -= d * 0.26; wp.z -= d * 0.08; wr[0] += d * 1.1; wr[2] += d * 0.5; }
    let lh = null, magHide = false; const r = st.reload ?? -1;
    if (r >= 0 && this.wpn) { const d = smooth(0, 0.12, r) * (1 - smooth(0.88, 1, r)); wr[0] -= d * 0.35; wr[2] -= d * 0.55; wr[1] += d * 0.25; wp.y += d * 0.02; const s = track([[0, 0, 0], [0.14, 1, 0], [0.3, 1, 1], [0.5, 1, 1], [0.68, 1, 0], [0.78, 1, 0], [0.86, 2, 0], [0.93, 2, 0], [1, 0, 0]], r); lh = s; magHide = r > 0.3 && r < 0.52; }
    this.wPos.copy(wp); eq(wr[0], wr[1], wr[2], this.wQ);
    // mãos: null = na arma
    const H = { L: null, R: null, wq: this.wQ, wp: this.wPos, fL: null, fR: null };
    if (st.emote && !st.dead) this._emote(st.emote, st.et ?? t, P, hipR, spR, chR, hdR, H, arm);
    else this.gazeY = damp(this.gazeY, 0, 6, dt);
    this.inner.position.set(0, 0, 0); this.inner.rotation.set(0, 0, 0); let sx = 1, syy = 1;
    if (st.dead > 0) { const D = this._death(st.dead, P, hipR, chR, hdR, H); sx = D[0]; syy = D[1]; }
    const q = clamp(this.sq.x * 0.55, -0.42, 0.38); syy *= 1 + q; sx *= 1 / Math.sqrt(Math.max(0.3, 1 + q)); this.group.scale.set(sx, syy, sx);
    // ── aplica tronco ──
    const root = this.bones[bi.hips]; root.position.set(P.hx, P.hy, P.hz); this._set('hips', eq(...hipR, _q1)); this.mp[bi.hips].copy(root.position); this._set('spine', eq(...spR, _q1)); this._set('chest', eq(...chR, _q1)); this._set('neck', eq(hdR[0] * 0.3, hdR[1] * 0.35, hdR[2] * 0.4, _q1)); this._set('head', eq(hdR[0] * 0.7, hdR[1] * 0.65, hdR[2] * 0.6, _q1));
    // ── braços ──
    if (this.wpn) {
      const g = this.wpn; g.group.position.copy(H.wp); g.group.quaternion.copy(H.wq).multiply(FLIP); if (g.mag) g.mag.visible = !magHide;
      const G = (h, S2) => { const c = V(...h.c), dr = V(...h.dir), th = V(...h.thumb), N = S2 === 'L' ? V().crossVectors(dr, th) : V().crossVectors(th, dr); N.normalize(); c.addScaledVector(N, -(h.r + 0.022)).addScaledVector(dr.normalize(), -0.058); const X = (v) => v.applyQuaternion(g.group.quaternion); return { p: X(c).add(H.wp), d: X(dr), t: X(th), c: h.curl ?? 0.85 }; };
      if (!H.R) H.R = G(g.gr, 'R');
      if (!H.L) { H.L = G(g.gl, 'L'); if (lh && lh[0] > 0) { const mg = G(g.gm || g.gl, 'L'), hipP = V(0.16, P.hy + 0.02, 0.14), blt = g.gb ? G(g.gb, 'L') : mg, a = Math.min(1, lh[0]), b = lh[0] - 1; mg.p.lerp(hipP, lh[1]); if (b > 0) { mg.p.lerp(blt.p, b); mg.d.lerp(blt.d, b); } H.L.p.lerp(mg.p, a); H.L.d.lerp(mg.d, a).normalize(); H.L.t.lerp(mg.t, a); H.L.c = lh[1] > 0.5 ? 0.6 : 0.85; } }
    }
    const rel = (s) => { const f = m * one * s * 0.24, u = air; return { p: V(s * (this.shX + 0.12 + u * 0.12), P.hy + (this.shY - this.hipY) - 0.34 + u * 0.26, 0.05 + f + lean * 0.3), d: V(s * (0.1 + u * 0.6), -1 + u * 0.7, 0.25 + f), t: V(-s * 0.3, 0.1, 1), c: 0.45 }; };
    const hl = H.L || rel(1), hr = H.R || rel(-1); this._hand('L', hl.p, hl.d, hl.t, hl.c, hl.pole || PL_L); this._hand('R', hr.p, hr.d, hr.t, hr.c, hr.pole || PL_R);
    // ── pernas ──
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1, nm = i ? 'R' : 'L', p = (ph + i * 0.5) % 1; let u, off, y = 0, fp = 0;
      if (p < stf) { u = p / stf; off = 0.5 - u; y = smooth(0.72, 1, u) * 0.045; fp = smooth(0.7, 1, u) * 0.5; } else { u = (p - stf) / (1 - stf); off = -0.5 + ease.io(u); y = Math.sin(Math.PI * Math.min(1, u * 1.04)) * S.lift * (0.75 + run * 0.6) + (1 - u) * 0.045; fp = lerp(0.65 + run * 0.35, -0.3, u); }
      const hx = this.hipX * 1.08 * s, g = V(hx * (1 - m * 0.25) + this.mvx * off * Lst, y, this.mvz * off * Lst + 0.005); let fy = fp * clamp(this.mvz * 1.4, -0.7, 1), yaw = s * 0.12 * (1 - m);
      // parado: pés presos ao chão, com passinhos quando o corpo gira ou deriva
      const lk = this.lock[i], hm = V(hx * 1.06 + s * S.stance * 0.18, 0, (i ? -0.045 : 0.05) * (arm ? 1.4 : 0.6)), W = (v) => V(st.x + v.x * cy + v.z * sy, v.y, st.z - v.x * sy + v.z * cy), Li = (v) => { const dx = v.x - st.x, dz = v.z - st.z; return V(dx * cy - dz * sy, v.y, dx * sy + dz * cy); };
      if (m > 0.6 || !lk.init) { const src = lk.init ? g : hm; lk.p.copy(W(src)); lk.p.y = 0; lk.yaw = st.yaw; lk.t = 1; lk.init = true; }
      else { const h = W(hm), other = this.lock[1 - i]; if (lk.t >= 1 && other.t >= 0.7 && (h.distanceTo(lk.p) > 0.1 || Math.abs(angDiff(lk.yaw, st.yaw)) > 0.5)) { lk.t = 0; lk.a.copy(lk.p); lk.ya = lk.yaw; } if (lk.t < 1) { lk.t = Math.min(1, lk.t + dt / 0.17); const e = ease.io(lk.t); lk.p.lerpVectors(lk.a, h, e); lk.p.y = Math.sin(lk.t * Math.PI) * 0.07; lk.yaw = lk.ya + angDiff(lk.ya, st.yaw) * e; } }
      const L2 = Li(lk.p); g.lerp(L2, 1 - m); fy *= m; yaw += angDiff(st.yaw, lk.yaw) * (1 - m);
      if (P.feet) { const f = P.feet[i]; g.set(f[0], f[1], f[2]); fy = f[3] || 0; yaw = f[4] || 0; }
      if (air > 0.01) { const tk = clamp(0.5 + (st.vy || 0) * 0.06, 0, 1), a = V(hx * 1.15, P.hy - leg * lerp(0.92, 0.62, i ? tk * 0.6 : tk), i ? -0.12 : 0.13); a.y -= this.ank; g.lerp(a, air); fy = lerp(fy, i ? 0.7 : 0.25, air); }
      const T = V(g.x, g.y + this.ank, g.z); if (fy > 0) { T.y += Math.sin(fy) * 0.05; T.z += (1 - Math.cos(fy)) * 0.02; }
      this._ik('thigh' + nm, 'shin' + nm, T, this.len.th, this.len.sh, V(s * (0.18 + w.crouch * 0.45), 0, 1)); this._setM(bi['foot' + nm], eq(fy, yaw, 0, _q1)); this._set('toe' + nm, eq(-Math.max(0, fy) * 0.55, 0, 0, _q1));
    }
    this._chains(dt, acc, yr, vx, vz, t);
    this._face(dt, st);
  }
  _chains(dt, acc, yr, vx, vz, t) {
    const h = Math.min(dt, 0.025), steps = dt > 0.025 ? 2 : 1, q = Q(), r0 = V(), r1 = V(), f = V();
    for (const ch of this.chains) for (let k = 0; k < ch.n.length; k++) {
      const n = ch.n[k], p = this.par[n.i], base = this._pos(n.i); r0.copy(n.tip).applyQuaternion(this.mq[p]); const L = r0.length(), rx = V().copy(base).add(r0);
      if (ch.sway) { const a = Math.sin(t * 2.6 - k * 0.8) * 0.055 * (k + 1) * 0.6; rx.x += a; }
      if (!n.x || n.x.distanceToSquared(rx) > 0.5) { n.x = rx.clone(); n.v.set(0, 0, 0); }
      for (let s = 0; s < steps; s++) { f.subVectors(rx, n.x).multiplyScalar(ch.k); f.x -= acc.x * ch.amp * 0.5 + vx * ch.amp * 1.1; f.y -= acc.y * ch.amp * 0.45 + (this.lvy || 0) * ch.amp * 1.2; f.z -= acc.z * ch.amp * 0.5 + vz * ch.amp * 1.5; const lz = n.x.z, lx = n.x.x; f.x += -yr * lz * 7 * ch.amp; f.z += yr * lx * 7 * ch.amp; f.addScaledVector(n.v, -ch.c); f.clampLength(0, 260); n.v.addScaledVector(f, h); n.x.addScaledVector(n.v, h); }
      r1.subVectors(n.x, base); const d = V().subVectors(n.x, rx); if (d.length() > L * 0.8) { d.setLength(L * 0.8); n.x.copy(rx).add(d); r1.subVectors(n.x, base); }
      q.setFromUnitVectors(r0.normalize(), r1.normalize()).multiply(this.mq[p]); this._setM(n.i, q);
    }
  }
  _face(dt, st) {
    let e = st.face ?? EXPR.NEUTRAL; this.blink -= dt; if (this.blink < 0) { if (this.blink < -0.13) this.blink = rand(1.4, 4.5); if (e === EXPR.NEUTRAL) e = EXPR.BLINK; }
    if (st.dead > 0) e = st.dead < 0.22 ? EXPR.SHOCK : EXPR.KO;
    if (e !== this.expr || !this.fInit) { this.fInit = true; this.expr = e; this.matF.uniforms.uCell.value.set((e % 4) * 0.25, e < 4 ? 0.5 : 0); }
  }
  // Eliminações cômicas: cada personagem tem a sua. Devolve [escalaXZ, escalaY].
  _death(T, P, hipR, chR, hdR, H) {
    const I = this.inner, fl = Math.sin(T * 34), up = (s, a, b) => ({ p: V(s * (this.shX + a), P.hy + (this.shY - this.hipY) + b, 0.06), d: V(s * 0.7, 0.8, 0.1), t: V(0, 0.2, 1), c: 0.05, pole: V(s, -0.3, -0.5) });
    H.L = up(1, 0.24 + fl * 0.05, 0.2 + fl * 0.1); H.R = up(-1, 0.24 - fl * 0.05, 0.2 - fl * 0.1); H.wp = V(-0.2 - T * 0.9, 1 + T * 3.4 - T * T * 5.2, 0.35 + T * 0.6); H.wq = eq(T * 11, T * 5, T * 7, Q()); const y = this.hipY;
    P.feet = [[0.16, 0.02 + Math.max(0, fl) * 0.1, 0.12, -0.4], [-0.16, 0.02 + Math.max(0, -fl) * 0.1, 0.12, -0.4]];
    switch (this.id) {
      case 'max': { const h = Math.max(0, T * 5.4 - T * T * 6.4); I.position.set(0, h + Math.sin(T * 9.5) * 0, -T * 1.2); I.rotation.x = -T * 9.5; const c = y + 0.25; I.position.y += c - Math.cos(I.rotation.x) * c; I.position.z += -Math.sin(I.rotation.x) * c; return [1, 1]; }
      case 'luna': { I.rotation.y = 26 * T * T * 0.6 + T * 9; const k = smooth(0.62, 0.86, T); I.position.y = Math.sin(sat(T / 0.6) * Math.PI) * 0.25; return [1 + k * 0.75, 1 - k * 0.88]; }
      case 'brutus': { const f = ease.in(sat((T - 0.28) / 0.42)); I.rotation.x = -f * 1.5 + Math.sin(sat((T - 0.7) / 0.25) * Math.PI) * 0.16; I.position.y = Math.sin(sat((T - 0.7) / 0.25) * Math.PI) * 0.16 + f * 0.12; if (T < 0.28) { I.position.x = Math.sin(T * 90) * 0.02; } P.feet = [[0.12, 0, 0.02], [-0.12, 0, 0.02]]; return [1, 1]; }
      case 'bolt': { const j = 1 - sat(T / 0.75) * 0.2; I.position.x = Math.sin(T * 95) * 0.05 * j; I.position.y = Math.abs(Math.sin(T * 16)) * 0.16; I.rotation.z = Math.sin(T * 70) * 0.12; hdR[1] = T * 26; hdR[0] = -0.1; const k = Math.sin(T * 40) * 0.09; return [1 - k, 1 + k]; }
      default: { const a = T * 13; I.position.set(Math.sin(a) * 0.75 * T, 0.15 + T * 1.7 + Math.sin(a * 1.7) * 0.2, Math.cos(a) * 0.75 * T - 0.4 * T); I.rotation.set(-0.8 + Math.sin(a) * 0.7, a * 0.9, Math.cos(a * 1.3) * 0.8); const s = 1 - T * 0.42; return [s * (1 + Math.sin(T * 50) * 0.06), s]; }
    }
  }
  // Poses de menu, comemoração e tristeza.
  _emote(kind, T, P, hipR, spR, chR, hdR, H, arm) {
    const id = this.id, s = Math.sin, c = Math.cos, shH = P.hy + (this.shY - this.hipY), X = this.shX, hand = (sd, x, y, z, d, t, cu = 0.5, pole) => ({ p: V(sd * x, shH + y, z), d: V(...d), t: V(...t), c: cu, pole: pole && V(...pole) });
    const wpose = (x, y, z, rx, ry, rz) => { H.wp = V(x, y, z); H.wq = eq(rx, ry, rz, Q()); };
    if (kind === 'menu') {
      const lp = (T % 9) / 9; // ciclo com um gesto especial
      const sp = (a, b) => smooth(a, a + 0.035, lp) * (1 - smooth(b - 0.035, b, lp));
      if (id === 'max') { // arma apoiada no ombro, punho no ar
        P.hy += Math.abs(s(T * 3.1)) * 0.016 - 0.01; hipR[1] = 0.12; hipR[2] = s(T * 1.55) * 0.04; spR[1] = -0.05; chR[1] = -0.05; chR[0] = -0.05 + s(T * 3.1) * 0.02; hdR[1] = 0.06 + s(T * 0.7) * 0.22; hdR[2] = 0.05 + s(T * 1.55) * 0.05; hdR[0] = -0.02;
        wpose(-X - 0.12, shH - 0.12, 0.2, -1.12, -0.2, 0.12 + s(T * 3.1) * 0.02); const g = sp(0.3, 0.58);
        H.L = hand(1, lerp(0.235, 0.36 + s(T * 14) * 0.02, g), lerp(-0.36, 0.27 + Math.abs(s(T * 7)) * 0.06, g), lerp(0.03, 0.08, g), g > 0.5 ? [0.05, 1, 0.1] : [-0.75, -0.1, 0.25], g > 0.5 ? [-0.8, 0, -0.5] : [0, -0.5, -1], 1, [1, -0.2, -0.5]); P.face = g > 0.5 ? EXPR.HAPPY : undefined;
      } else if (id === 'luna') { // dançando com a música do fone
        const b = T * 5.4; P.hx += s(b * 0.5) * 0.045; P.hy += -Math.abs(s(b * 0.5)) * 0.022; hipR[2] = s(b * 0.5) * 0.13; hipR[1] = -0.12; spR[2] = -s(b * 0.5) * 0.1; chR[2] = -s(b * 0.5) * 0.06; chR[1] = 0; spR[1] = 0; hdR[0] = 0.02 + Math.abs(s(b * 0.5)) * 0.1; hdR[2] = s(b * 0.5) * 0.12; hdR[1] = 0.1 + s(T * 0.8) * 0.15;
        wpose(-X - 0.1, shH - 0.27, 0.16, -0.5, 0.35, 0.25 + s(b * 0.5) * 0.05); const g = sp(0.42, 0.72);
        H.L = hand(1, lerp(0.34, 0.27, g), lerp(0.24, 0.2, g), lerp(0.0, 0.17, g), g > 0.5 ? [0.15, 1, 0.1] : [-0.7, 0.55, 0], g > 0.5 ? [-1, 0.1, 0] : [0, 0.3, 1], g > 0.5 ? 0.12 : 0.35, [1, -0.5, -0.4]); P.face = g > 0.5 ? EXPR.SMUG : undefined;
      } else if (id === 'brutus') { // exibindo o muque
        const g = sp(0.12, 0.62), f = Math.max(0, s(T * 5)) * g; P.hy += s(T * 1.4) * 0.008; chR[0] = -0.1 - f * 0.05; chR[1] = 0; spR[1] = 0; hipR[1] = 0; chR[2] = g * 0.07; hdR[1] = lerp(s(T * 0.6) * 0.25, 0.55, g); hdR[2] = 0; hdR[0] = 0.02;
        wpose(-X - 0.17, shH - 0.38, 0.17, 0.5, 0.1, 0.1); H.L = hand(1, lerp(0.42, 0.44, g), lerp(-0.42, 0.24 + f * 0.05, g), lerp(0.05, 0.02, g), g > 0.5 ? [-0.55, 0.75, 0] : [-0.1, -1, 0.1], g > 0.5 ? [0, 0.1, -1] : [0, 0, 1], 1, g > 0.5 ? [0.35, -1, 0] : [1, -0.3, -0.6]); P.face = g > 0.5 ? EXPR.HAPPY : undefined;
      } else if (id === 'bolt') { // olha em volta como um robô curioso e acena
        const q = Math.round(s(T * 0.9) * 2) / 2; this.gazeY = damp(this.gazeY, q * 0.5, 9, this.dt); hdR[1] = this.gazeY; hdR[2] = damp(hdR[2], q * 0.12, 1, 1); hdR[0] = 0; const k = s(T * 7) > 0.4 ? 1 : 0; P.hy += k * 0.008; hipR[1] = spR[1] = chR[1] = 0; chR[0] = 0; const g = sp(0.45, 0.78);
        wpose(-X - 0.09, shH - 0.27, 0.2, -0.35, 0.3, 0.1); H.L = hand(1, lerp(0.33, 0.4 + s(T * 11) * 0.05 * g, g), lerp(-0.33, 0.2, g), 0.1, g > 0.5 ? [0.1 + s(T * 11) * 0.35, 1, 0.1] : [0, -0.6, 0.8], g > 0.5 ? [-1, 0, 0.1] : [0, 1, 0.2], g > 0.5 ? 0 : 0.4, [1, -0.6, -0.3]); P.face = g > 0.5 ? EXPR.HAPPY : undefined;
      } else { // Ziggy: agachadinho, matreiro, esfrega a orelha
        const g = sp(0.4, 0.66); P.hy -= 0.045; P.hy += Math.abs(s(T * 4.2)) * 0.014; hipR[0] = 0.12; spR[0] = 0.14; chR[0] = 0.05; hipR[1] = 0.16; spR[1] = -0.06; chR[1] = -0.05; hdR[0] = -0.24; const q = s(T * 0.55) > 0 ? 1 : -1; this.gazeY = damp(this.gazeY, q * 0.42, 7, this.dt); hdR[1] = lerp(this.gazeY, -0.2, g) - 0.08; hdR[2] = -q * 0.1 - g * 0.25;
        wpose(-X - 0.1, shH - 0.22, 0.2, -0.75, -0.1, 0.35); H.L = hand(1, lerp(0.24, 0.25, g), lerp(-0.34, 0.33 + s(T * 24) * 0.02 * g, g), lerp(0.1, 0.03, g), g > 0.5 ? [-0.5, 0.8, 0.1] : [-0.85, -0.1, 0.1], g > 0.5 ? [0, 0.2, 1] : [0, -0.4, -1], g > 0.5 ? 0.3 + s(T * 24) * 0.2 : 0.9, [1, -0.3, -0.4]); P.face = g > 0.5 ? EXPR.HAPPY : lp > 0.75 ? EXPR.SMUG : undefined;
      }
    } else if (kind === 'win') {
      const j = Math.max(0, s(T * 6.2)), sq = Math.min(0, s(T * 6.2)); const up = (sd, y = 0.4, z = 0.08, x = 0.2) => hand(sd, x + X * 0.3, y, z, [sd * 0.25, 1, 0.1], [0, 0.1, -1], 1, [sd, -0.4, -0.4]);
      const lift = () => wpose(-X - 0.14, shH + 0.36, 0.1, -0.9, 0, 0.2 + s(T * 9) * 0.12); if (id !== 'luna' && id !== 'bolt') { this.inner2 = j * 0.26; P.hy += j * 0.26 + sq * 0.07; }
      const fy = id !== 'luna' && id !== 'bolt' ? j * 0.24 : 0; P.feet = [[0.13, fy, 0.03, fy * 1.6, 0.15], [-0.13, fy, fy > 0.02 ? -0.1 : 0.02, fy * 3, -0.15]]; hipR[1] = spR[1] = chR[1] = hdR[1] = 0;
      if (id === 'max') { lift(); H.L = up(1, 0.38 + j * 0.06); hdR[0] = -0.2; }
      if (id === 'luna') { const b = T * 7; P.hx = s(b * 0.5) * 0.09; hipR[2] = s(b * 0.5) * 0.22; spR[2] = -s(b * 0.5) * 0.2; hdR[2] = s(b * 0.5) * 0.18; hdR[0] = Math.abs(s(b * 0.5)) * 0.12; P.hy -= Math.abs(c(b * 0.5)) * 0.03; wpose(-X - 0.16, shH + 0.18 + s(b) * 0.07, 0.16, -0.95, 0.1, 0.4); H.L = hand(1, 0.33, 0.24 - s(b) * 0.09, 0.12, [0.3 + s(b * 0.5) * 0.4, 1, 0.1], [-1, 0.2, 0], 0.05, [1, -0.6, -0.3]); const f = s(b * 0.5); P.feet = [[0.12, Math.max(0, -f) * 0.06, 0.04, Math.max(0, -f) * 0.6, 0.2], [-0.12, Math.max(0, f) * 0.06, 0.02, Math.max(0, f) * 0.6, -0.2]]; }
      if (id === 'brutus') { const f = Math.max(0, s(T * 6.2)); chR[0] = -0.16; wpose(-X - 0.3, shH + 0.32 + f * 0.05, 0.05, -1.35, 0, 0.3); H.L = hand(1, 0.44, 0.24 + f * 0.06, 0.02, [-0.55, 0.75, 0], [0, 0.1, -1], 1, [0.35, -1, 0]); hdR[1] = s(T * 3.1) * 0.5; hdR[0] = -0.12; }
      if (id === 'bolt') { const b = Math.floor(T * 3.2) % 4, e = ease.back(sat((T * 3.2 % 1) * 3)), ar = [[1, -1], [-1, 1], [1, 1], [-1, -1]], pr = ar[(b + 3) % 4], nx = ar[b], a = lerp(pr[0], nx[0], e), d = lerp(pr[1], nx[1], e); hipR[1] = lerp(pr[0], nx[0], e) * 0.3; P.hy -= Math.abs(s(T * 3.2 * Math.PI)) * 0.05; hdR[1] = -a * 0.5; H.L = hand(1, 0.4, a * 0.24, 0.08, [0.05, a, 0.05], [0, 0, 1], 0.1, [1, -a * 0.2, -0.2]); wpose(-X - 0.2, shH + d * 0.17, 0.15, -d * 0.95, 0, 0); }
      if (id === 'ziggy') { hipR[1] = T * 6.5; spR[0] = -0.05; lift(); H.wp.applyAxisAngle(UP, hipR[1]); H.wq.premultiply(Q().setFromAxisAngle(UP, hipR[1])); H.L = up(1, 0.36); for (const v of ['p', 'd', 't', 'pole']) H.L[v].applyAxisAngle(UP, hipR[1]); P.feet = P.feet.map((f) => { const v = V(f[0], f[1], f[2]).applyAxisAngle(UP, hipR[1]); return [v.x, v.y, v.z, f[3], hipR[1]]; }); }
      P.face = EXPR.HAPPY;
    } else if (kind === 'sad') {
      P.hy -= 0.03; hipR[0] = 0.06; spR[0] = 0.24 + s(T * 1.6) * 0.03; chR[0] = 0.18; hdR[0] = 0.35 + s(T * 1.6) * 0.04; hdR[1] = s(T * 1.1) * 0.18; hipR[1] = spR[1] = chR[1] = 0; wpose(-X - 0.1, shH - 0.36, 0.17, 0.95, 0.1, 0); H.L = hand(1, X + 0.07, -0.42, 0.14, [0, -1, 0.1], [0, 0, 1], 0.3); P.face = EXPR.HURT;
    } else if (kind === 'inspect') { // gira a arma diante do rosto
      const a = T * 0.9; wpose(-0.05, shH - 0.1, 0.36, s(a) * 0.25, 1.35 + s(a * 0.7) * 0.4, s(a * 1.3) * 0.35); hdR[0] = 0.28; hdR[1] = -0.05; P.face = EXPR.HAPPY;
    }
    if (!arm) H.R = H.R || null; this.wantFace = P.face;
  }
  center(out) { return out.copy(this.mp[this.bi.chest]).applyMatrix4(this.group.matrixWorld); }
}
const UP = V(0, 1, 0), FLIP = Q().setFromAxisAngle(UP, Math.PI), PL_L = V(0.55, -0.8, -0.25), PL_R = V(-0.6, -0.75, -0.3);
CharModel.shadowOnly = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
export const charDB = () => DB;
export { mesh as decodeMesh };
