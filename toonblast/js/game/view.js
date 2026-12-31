// Visão em primeira pessoa: braços do personagem com IK nas empunhaduras,
// recuo por molas, balanço, recargas detalhadas, inspeção e mira.
import * as THREE from 'three';
import { toon, outline, MAT } from '../render/toon.js';
import { Flash } from '../render/fx.js';
import { charDB, decodeMesh } from '../models/character.js';
import { makeWeapon } from '../models/weapons.js';
import { lathe, Batch } from '../render/geo.js';
import { angDiff, clamp, damp, ease, hyp, lerp, rand, sat, smooth, Spring, TAU, track } from '../core/util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), X1 = V(1, 0, 0), Z1 = V(0, 0, 1);
export const vfov = (h, asp = 16 / 9) => (2 * Math.atan(Math.tan((h * Math.PI) / 360) / asp) * 180) / Math.PI;
const FV = 50; // campo de visão da arma

class Arm {
  constructor(id, left) {
    const d = charDB()[id].arm, bi = (this.bi = {}); d.bones.forEach((b, i) => (bi[b[0]] = i)); this.rest = d.bones.map((b) => V(...b[2])); this.bones = d.bones.map((b) => { const o = new THREE.Bone(); o.name = b[0]; return o; });
    this.g = new THREE.Group(); this.g.matrixAutoUpdate = true; if (left) this.g.scale.x = -1; this.left = left;
    d.bones.forEach((b, i) => { const p = b[1] ? bi[b[1]] : -1; this.bones[i].position.copy(this.rest[i]); if (p >= 0) { this.bones[i].position.sub(this.rest[p]); this.bones[p].add(this.bones[i]); } else this.g.add(this.bones[i]); });
    this.sk = new THREE.Skeleton(this.bones, this.rest.map((r) => new THREE.Matrix4().makeTranslation(-r.x, -r.y, -r.z))); this.mat = toon({ noFog: true, noWind: true, plight: false }); this.mo = outline({ on: false, w: 0.9, max: 0.006 }); const geo = decodeMesh(d.m); geo.boundingSphere = new THREE.Sphere(V(), 2);
    for (const m of [this.mat, this.mo]) { const s = new THREE.SkinnedMesh(geo, m); s.bind(this.sk, new THREE.Matrix4()); s.frustumCulled = false; this.g.add(s); }
    this.c = [0, 0, 0, 0]; this.p = V(); this.q = Q();
  }
  dispose() { this.g.removeFromParent(); this.mat.dispose(); this.mo.dispose(); this.sk.dispose(); }
  // p, d, t: pulso, direção dos dedos e do polegar · el: cotovelo · c: [indicador, médio, mínimo, polegar]
  pose(p, d, t, el, c, dt) {
    const g = this.g, a = V().copy(d).normalize(), b = V().copy(t).addScaledVector(a, -a.dot(t)).normalize(), n = this.left ? V().crossVectors(a, b) : V().crossVectors(b, a), m = new THREE.Matrix4().makeBasis(this.left ? b : b.clone().negate(), n.negate(), a.clone().negate());
    g.position.copy(p); g.quaternion.setFromRotationMatrix(m); const e = V().copy(el).sub(p).applyQuaternion(Q().copy(g.quaternion).invert()); if (this.left) e.x *= -1; e.normalize(); const q = Q().setFromUnitVectors(Z1, e), B = this.bones, bi = this.bi; B[bi.fore].quaternion.copy(q); B[bi.hand].quaternion.copy(q).invert(); B[bi.hand].position.set(0, 0, -0.02).applyQuaternion(q.clone().invert()).add(V(0, 0, 0));
    const k = 1 - Math.exp(-20 * dt); for (let i = 0; i < 4; i++) this.c[i] += (c[i] - this.c[i]) * k; const C = this.c; for (let i = 0; i < 3; i++) { B[bi[`f${i + 1}a`]].quaternion.setFromAxisAngle(X1, -C[i] * 1.15); B[bi[`f${i + 1}b`]].quaternion.setFromAxisAngle(X1, -C[i] * 1.35); }
    B[bi.t1].quaternion.setFromEuler(new THREE.Euler(-C[3] * 0.5, -C[3] * 0.55, 0)); B[bi.t2].quaternion.setFromEuler(new THREE.Euler(-C[3] * 0.2, -C[3] * 0.7, C[3] * 0.4));
  }
}

export class View {
  constructor(match, cam, set, q) {
    this.G = match; this.cam = cam; this.set = set; this.a = match.me; this.q = q; this.scene = new THREE.Scene(); this.vc = new THREE.PerspectiveCamera(FV, 1, 0.012, 6); this.vc.rotation.order = cam.rotation.order = 'YXZ'; this.rig = new THREE.Group(); this.scene.add(this.rig); this.gun = new THREE.Group(); this.rig.add(this.gun);
    this.R = new Arm(this.a.char, false); this.L = new Arm(this.a.char, true); this.rig.add(this.R.g, this.L.g); this.W = {}; this.flash = new Flash(); this.gun.add(this.flash.g);
    this.S = { kz: new Spring(300, 20, 0), kp: new Spring(330, 19, 0), kr: new Spring(260, 15, 0), cp: new Spring(210, 19, 0), cy: new Spring(210, 19, 0), cr: new Spring(170, 13, 0), ly: new Spring(170, 15, 0), sx: new Spring(150, 17, 0), sy: new Spring(150, 17, 0) };
    this.ph = 0; this.ads = 0; this.rlW = 0; this.spr = 0; this.ins = -1; this.act = 1; this.actT = 9; this.tr = 0; this.mv = 0; this.air = 0; this.shk = 0; this.lyaw = this.a.yaw; this.lpit = 0; this.tilt = 0; this.shade = 1; this.shT = 0; this.scope = 0; this.fovK = 1; this.t = 0; this.heat = 0; this.dp = null; this.pump = 9; this.crp = V();
    const sh = new Batch(); sh.add(lathe([[0, 0], [0.012, 0], [0.012, 0.012], [0.0105, 0.013], [0.0105, 0.045], [0, 0.047]], 12), '#ff4a3d', { mat: MAT.GLOSS }); sh.add(lathe([[0, -0.001], [0.0135, -0.001], [0.0135, 0.012], [0, 0.0122]], 12), '#ffcf4a', { mat: MAT.METAL }); this.shell = new THREE.Mesh(sh.build(), toon({ noFog: true, noWind: true })); this.shell.visible = false; this.rig.add(this.shell); this.equip();
  }
  dispose() { this.R.dispose(); this.L.dispose(); for (const w of Object.values(this.W)) w.dispose(); this.shell.geometry.dispose(); this.shell.material.dispose(); this.flash.dispose?.(); }
  equip() { const id = this.a.wp[this.a.cur]; let w = this.W[id]; if (!w) { w = this.W[id] = makeWeapon(id, this.a.skins[id], { q: 1, size: this.q.wtex || 1024, noFog: true, lineMax: 0.0035 }); } if (this.w && this.w !== w) this.gun.remove(this.w.group); this.w = w; this.gun.add(w.group); this.flash.g.position.copy(w.muzzle).add(V(0, 0, -0.03)); this.actT = 9; this.pump = 9; this.ins = -1; }
  inspect() { if (this.a.alive && this.a.rl < 0 && this.a.sw < 0 && this.ins < 0) this.ins = 0; }
  fire(W) {
    const S = this.S, k = W.kick, A = 1 - this.ads * 0.45; S.kz.kick(1.5 * k * A); S.kp.kick(5.2 * k * A); S.kr.kick(rand(-1, 1) * 5 * Math.min(k, 1.7) * A); S.cp.kick(0.42 * k * (this.set.shake ? 1 : 0.3)); S.cy.kick(rand(-0.2, 0.2) * k); S.cr.kick(rand(-0.32, 0.32) * k * (this.set.shake ? 1 : 0.2)); this.actT = 0; if (W.id === 'boom' || W.id === 'zoom') this.pump = 0; this.tr = 1; this.ins = -1; this.heat = Math.min(1.6, this.heat + 0.12 + k * 0.12);
    const a = this.a, cr = a.crouch > 0.5 ? 0.75 : 1; a.pitch = clamp(a.pitch + W.rise * rand(0.75, 1.1) * cr * 0.8, -1.5, 1.5); a.yaw += W.side * rand(-1, 1) * cr; this.recov = (this.recov || 0) + W.rise * 0.35; if (!this.scoped) { this.flash.fire(Math.min(1.9, 0.75 + 0.4 * k) * (W.id === 'boom' ? 1.3 : 1)); const m = this.muzzleWorld(), f = this.G.fx; for (let i = 0; i < (W.id === 'boom' ? 4 : 1); i++) f.p({ x: m.x, y: m.y, z: m.z, vx: rand(-0.3, 0.3) + Math.sin(a.yaw) * rand(1.6), vy: rand(0.3, 0.8), vz: rand(-0.3, 0.3) + Math.cos(a.yaw) * rand(1.6), dr: 4, t: rand(0.25, 0.5), s0: 0.07 * (1 + k * 0.4), s1: 0.015, ho: 0.4, c: 1, col: W.id === 'bubble' ? '#ffd5f3' : '#ffffff' }); }
  }
  land(v) { this.S.ly.kick(-clamp(v * 0.17, 0.2, 1.7)); }
  hurt(dx, dz, d) { const y = this.a.yaw, s = dx * -Math.cos(y) + dz * Math.sin(y), k = clamp(d / 30, 0.4, 1.6) * (this.set.shake ? 1 : 0.25); this.S.cr.kick(-s * 1.5 * k); this.S.cp.kick(rand(-0.8, 0.4) * k); this.ins = -1; }
  shake(k) { if (this.set.shake) this.shk = Math.max(this.shk, k); }
  // ponta do cano convertida para o mundo, compensando o campo de visão da arma
  muzzleWorld() { const w = this.w, v = V().copy(w.muzzle); w.group.updateWorldMatrix(true, false); v.applyMatrix4(w.group.matrixWorld); this.vc.updateMatrixWorld(); v.applyMatrix4(this.vc.matrixWorldInverse); const k = Math.tan((this.cam.fov * Math.PI) / 360) / Math.tan((this.vc.fov * Math.PI) / 360); v.x *= k; v.y *= k; if (this.scoped) v.set(0.06, -0.09, -0.8); return this.cam.localToWorld(v); }

  grip(h, left, k = 1) { const c = V(...h.c), d = V(...h.dir).normalize(), t = V(...h.thumb); t.addScaledVector(d, -d.dot(t)).normalize(); const n = left ? V().crossVectors(d, t) : V().crossVectors(t, d); c.addScaledVector(n, -(h.r + 0.012)).addScaledVector(d, -0.098 * k).addScaledVector(t, -0.012); return { p: c, d, t }; }
  toRig(g) { const q = this.gun.quaternion; g.p.applyQuaternion(q).add(this.gun.position); g.d.applyQuaternion(q); g.t.applyQuaternion(q); return g; }

  update(dt, asp) {
    const a = this.a, S = this.S, cam = this.cam, G = this.G, W = a.w, w = this.w, D = w.def, P = w.parts, st = this.set; this.t += dt; const t = this.t;
    for (const k in S) S[k].step(dt); const on = a.alive && !G.tp && G.state !== 'over'; this.shk = Math.max(0, this.shk - dt * 2.4); if (this.recov > 0 && !a.in.fire) { const d = Math.min(this.recov, dt * 0.16); this.recov -= d; a.pitch -= d; } if (a.in.fire) this.recov = Math.min(this.recov || 0, 0.09);
    // ── câmera ──
    const sp = a.ground ? sat(a.speed / 7) : 0; this.mv = damp(this.mv, sp, 9, dt); this.ads = a.adsK; const A = ease.io(this.ads); if (a.ground) this.ph += a.speed * dt * (a.sprint ? 1.52 : 1.95); const bob = st.bob ? this.mv * (1 - A * 0.85) : 0, b1 = Math.sin(this.ph), b2 = Math.sin(this.ph * 2);
    if (this.dp) this.deathCam(dt); else if (G.state === 'over') this.endCam(dt); else {
      cam.position.set(a.x, a.eye + a.stepOff + b2 * 0.022 * bob + S.ly.x * 0.09, a.z); const sh = this.shk * this.shk * 0.018; const side = -a.vx * Math.cos(a.yaw) + a.vz * Math.sin(a.yaw); this.tilt = damp(this.tilt, clamp(-side * 0.0042, -0.03, 0.03), 8, dt);
      cam.rotation.set(a.pitch + S.cp.x * 0.1 + b2 * 0.0018 * bob + rand(-sh, sh), a.yaw + Math.PI + S.cy.x * 0.1 + b1 * 0.0022 * bob + rand(-sh, sh), this.tilt + S.cr.x * 0.1 + rand(-sh, sh));
    }
    const z = lerp(1, W.zoom, W.id === 'zoom' ? smooth(0.5, 1, this.ads) : A); this.fovK = damp(this.fovK, a.sprint && on ? 1.07 : 1, 7, dt); const base = vfov(st.fov, Math.min(asp, 16 / 9)); cam.fov = (2 * Math.atan(Math.tan((base * this.fovK * Math.PI) / 360) / z) * 180) / Math.PI; cam.aspect = asp; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.zoomK = z;
    this.scoped = W.id === 'zoom' && this.ads > 0.82 && on; this.rig.visible = on && !this.scoped; if (!on) { this.lyaw = a.yaw; return; }
    // ── sombra do ambiente sobre a arma ──
    if ((this.shT -= dt) < 0) { this.shT = 0.12; const s = SUN(), h = G.world.col.ray(a.x, a.eye, a.z, s.x, s.y, s.z, 40, true); this.shTo = h.t < 39 ? 0 : 1; } this.shade = damp(this.shade, this.shTo, 9, dt); for (const m of [w.mat, this.R.mat, this.L.mat, this.shell.material]) m.uniforms.uShadeAmt.value = this.shade; const fl = a.shield > 0 ? 0.16 + 0.12 * Math.sin(t * 14) : 0; for (const m of [w.mat, this.R.mat, this.L.mat]) { m.uniforms.uFlash.value = fl; m.uniforms.uFlashC.value.set(a.team === 'blue' ? '#7fc4ff' : '#ff9a9a'); }
    // ── pesos ──
    const rl = a.rl, shellRl = W.perShell, sw = a.sw; this.spr = damp(this.spr, a.sprint && rl < 0 && sw < 0 ? 1 : 0, 10, dt); this.rlW = damp(this.rlW, rl >= 0 ? 1 : 0, shellRl ? 11 : 15, dt); this.air = damp(this.air, a.ground ? 0 : clamp(a.vy * 0.12, -0.6, 0.6), 8, dt); if (this.ins >= 0) { this.ins += dt / 4.2; if (this.ins >= 1 || a.in.fire || a.in.ads || rl >= 0 || sw >= 0 || a.sprint) this.ins = -1; } this.insW = damp(this.insW || 0, this.ins >= 0 && this.ins < 0.9 ? 1 : 0, 8, dt); this.tr = damp(this.tr, a.in.fire ? 0.8 : 0, 16, dt); this.actT += dt; this.pump += dt; this.heat = Math.max(0, this.heat - dt * 0.55);
    const dy = angDiff(this.lyaw, a.yaw), dp = a.pitch - this.lpit; this.lyaw = a.yaw; this.lpit = a.pitch; S.sx.x += clamp(dy, -0.2, 0.2) * 0.5; S.sy.x += clamp(dp, -0.2, 0.2) * 0.5; S.sx.x = clamp(S.sx.x, -0.16, 0.16); S.sy.x = clamp(S.sy.x, -0.16, 0.16);
    // ── posição da arma ──
    const B = 1 - A, slim = clamp((asp - 1.2) / 0.6, 0.45, 1), hx = D.hip[0] * slim, p = V(lerp(hx, 0, A), lerp(D.hip[1] + 0.028, -D.sight - 0.012, A), lerp(D.hip[2] - 0.2, D.adsZ - 0.1, A)), r = V(0, 0, 0);
    r.y += 0.085 * B; r.z += 0.03 * B; p.x += 0.012 * B; const br = Math.sin(t * 1.7), sw1 = Math.sin(t * 0.9 + 1), F = 0.18 + 0.82 * B; p.y += br * 0.0026 * F; p.x += sw1 * 0.0016 * F; r.x += br * 0.004 * F; r.z += sw1 * 0.005 * F; const c = a.crouch * B; p.x -= c * 0.02; p.y += c * 0.012; r.z += c * 0.12;
    p.x += b1 * 0.0115 * bob - S.sx.x * 0.24 * F * -1; p.y += -Math.abs(b1) * 0.012 * bob + S.sy.x * -0.17 * F + S.ly.x * 0.05 - this.air * 0.035; r.y += S.sx.x * 0.75 * F + b1 * 0.012 * bob; r.x += S.sy.x * -0.6 * F + b2 * 0.009 * bob + S.ly.x * 0.09 - this.air * 0.07; r.z += S.sx.x * 0.9 * F + b1 * 0.016 * bob + this.tilt * 1.8;
    if (this.spr > 0.001) { const k = this.spr, R = Math.sin(this.ph); p.x += k * (-0.075 + R * 0.035); p.y += k * (-0.012 - Math.abs(R) * 0.022); p.z += k * 0.05; r.y += k * (0.72 + R * 0.07); r.x += k * (-0.16 + Math.sin(this.ph * 2) * 0.05); r.z += k * (0.16 + R * 0.07); }
    // recuo
    p.z += S.kz.x * 0.55; p.y += S.kz.x * 0.05 * B; r.x += S.kp.x * 0.32; r.z += S.kr.x * 0.11; r.y += S.kr.x * 0.025;
    // peças móveis
    const cyc = W.id === 'cherry' || W.id === 'pop' || W.id === 'bubble', ac = cyc ? Math.max(0, 1 - this.actT / 0.085) : 0; let bolt = ac * 0.045, magP = null, magVis = true, lp = null, lh = 0; const empty = a.ammo[a.cur] === 0;
    if (P.trig) P.trig.rotation.x = -this.tr * 0.3;
    const L0 = this.grip(w.gl, true), L1 = w.gm ? this.grip(w.gm, true) : L0, L2 = w.gb ? this.grip(w.gb, true, 0.9) : L1, mixG = (g, h, k) => { g.p.lerp(h.p, k); g.d.lerp(h.d, k).normalize(); g.t.lerp(h.t, k); return g; }; let left = L0, curl = W.id === 'boom' ? [0.62, 0.66, 0.7, 0.35] : [0.72, 0.76, 0.8, 0.4]; if (W.id === 'cherry') curl = [0.8, 0.82, 0.85, 0.3];
    // ferrolho do ZOOM-X e telha da BOOMSTICK após o disparo
    if (W.id === 'boom') { const u = sat((this.pump - 0.2) / 0.42), k = Math.sin(u * Math.PI) ** 0.8; if (P.pump) P.pump.position.z = k * 0.095; L0.p.z += k * 0.095; if (u > 0 && u < 1) { r.x += k * 0.1; r.z += k * 0.09; p.z += k * 0.022; } }
    let rGrab = 0; if (W.id === 'zoom') { const u = sat((this.pump - 0.24) / 0.72), op = track([[0, 0], [0.22, 1], [0.46, 1], [0.72, 1], [0.92, 0], [1, 0]], u), bk = track([[0, 0], [0.22, 0], [0.46, 1], [0.72, 0], [1, 0]], u); rGrab = u > 0 && u < 1 && rl < 0 ? Math.min(1, u * 8, (1 - u) * 7) : 0; if (P.bolt) { P.bolt.position.z = bk * 0.085; P.bolt.rotation.z = -op * 0.5; } if (rGrab) { r.z += rGrab * 0.18; r.x += rGrab * 0.05; p.y -= rGrab * 0.01; this.bk = bk; this.op = op; } }
    // recargas
    if (this.rlW > 0.002) {
      const k = this.rlW, u = rl >= 0 ? rl : this.lrl ?? 1; if (rl >= 0) this.lrl = rl;
      if (shellRl) { // cartucho por cartucho
        p.x -= k * 0.05; p.y += k * 0.035; r.z -= k * 0.62; r.x += k * 0.2; r.y += k * 0.12; const v = u, q = track([[0, 1], [0.42, 0], [0.62, 0], [0.8, 0.35], [1, 1]], v), pu = smooth(0.5, 0.62, v) * (1 - smooth(0.66, 0.8, v)); L1.p.add(V(-0.03, -0.05, 0.02)).add(V(-0.1 * q, -0.24 * q, 0.16 * q)); L1.p.z -= pu * 0.03; mixG(left, L1, Math.min(1, k * 1.1)); curl = [0.45, 0.5, 0.55, 0.45]; r.x += pu * 0.05; p.y += pu * 0.008; this.shOn = v < 0.62 && k > 0.4;
      } else {
        const m = track([[0, 0, 0, 0, 0], [0.1, 0.55, 0, 0, 0], [0.2, 1, 0, 0, 0], [0.24, 1, 0.12, 0, 0], [0.36, 1, 1, 0, 0], [0.46, 1, 1, 0, 0], [0.62, 1, 0.16, 0, 0], [0.68, 1, 0, 0, 0], [0.74, 1, 0, 0, 0], [0.82, 1, 0, 1, 0], [0.86, 1, 0, 1, 0], [0.9, 1, 0, 1, 1], [0.94, 0.8, 0, 0.6, 0], [1, 0, 0, 0, 0]], u); const [tl, out, tb, pull] = m, bump = Math.exp(-(((u - 0.685) / 0.02) ** 2)), yank = Math.exp(-(((u - 0.25) / 0.03) ** 2)), pis = W.id === 'cherry';
        p.x -= tl * (pis ? 0.05 : 0.035); p.y += tl * (pis ? 0.045 : 0.03) + bump * 0.014 - yank * 0.012; p.z += tl * 0.015; r.z -= tl * (0.5 - tb * 0.35); r.x += tl * (pis ? 0.34 : 0.24) + bump * 0.06 - yank * 0.06; r.y += tl * 0.16 - pull * 0.05; const q = ease.io(out), mo = V(-0.07 * q, -0.3 * q, 0.13 * q); magP = mo; magVis = !(u > 0.37 && u < 0.45); L1.p.add(mo); mixG(left, L1, smooth(0.08, 0.2, u) * (1 - smooth(0.94, 1, u))); if (tb > 0) { const h = L2; h.p.z += pull * 0.055; mixG(left, h, tb); } if (tb > 0.5) curl = [0.62, 0.6, 0.6, 0.55]; else curl = [0.6, 0.62, 0.66, 0.5]; bolt = Math.max(bolt, pull * 0.055); if (pis && u < 0.88) bolt = Math.max(bolt, this.rlE ? 0.04 : 0); if (u < 0.05) this.rlE = a.ammo[a.cur] === 0;
      }
    } else { this.shOn = false; if (W.id === 'cherry' && empty) bolt = Math.max(bolt, 0.04); }
    // troca de arma
    if (sw >= 0) { const d = Math.sin(sat(sw) * Math.PI) ** 0.75; p.y -= d * 0.34; p.z += d * 0.06; r.x -= d * 0.75; r.z += d * (sw < 0.5 ? 0.35 : -0.45); if (sw > 0.5) { const e = ease.back(sat((sw - 0.5) * 2)); r.x += (1 - e) * 0.2; } }
    // inspeção: mostra um lado, o outro e gira de volta
    if (this.insW > 0.002) { const k = this.insW, u = this.ins >= 0 ? this.ins : this.lin ?? 0.9; if (this.ins >= 0) this.lin = this.ins; const m = track([[0, 0, 0, 0], [0.14, -0.55, 0.15, -0.55], [0.4, -0.75, 0.1, -0.75], [0.54, 0.95, 0.2, 0.5], [0.8, 1.1, 0.12, 0.65], [0.92, 0, 0, 0], [1, 0, 0, 0]], u); p.x = lerp(p.x, (m[0] < 0 ? 0.13 : 0.06) * slim, k); p.y = lerp(p.y, -0.09, k); p.z = lerp(p.z, -0.44 - D.L * 0.08, k); r.y += -m[0] * k * -1; r.x += m[1] * k + Math.sin(t * 2.1) * 0.015 * k; r.z += m[2] * k; const h = { p: V(-0.21, -0.36, -0.24), d: V(0.3, 0.6, -0.6), t: V(0.5, 0.6, 0) }; this.insL = smooth(0.02, 0.12, u) * (1 - smooth(0.86, 0.96, u)) * k; this.insH = h; } else this.insL = 0;
    this.gun.position.copy(p); this.gun.quaternion.setFromEuler(new THREE.Euler(r.x, r.y, r.z, 'YXZ'));
    if (P.slide) P.slide.position.z = bolt; if (P.bolt && W.id !== 'zoom') P.bolt.position.z = bolt * 1.2; if (P.mag) { P.mag.position.copy(magP || V()); P.mag.visible = magVis; } if (P.charm) { P.charm.rotation.x = clamp(-S.kp.x * 0.9 + Math.sin(t * 5) * 0.04 + S.ly.x * 0.4, -0.8, 0.8); P.charm.rotation.z = clamp(S.sx.x * 5 + b1 * bob * 0.3, -0.9, 0.9); }
    // ── mãos ──
    const R0 = this.grip(w.gr, false); if (rGrab) { const g = { p: V(0.075 + this.op * 0.01, 0.055 + this.op * 0.045, 0.115 + this.bk * 0.085), d: V(-0.55, -0.25, -0.8), t: V(-0.5, 0.8, 0.1) }; mixG(R0, g, rGrab); } this.toRig(R0); this.toRig(left); if (this.insL) { left.p.lerp(this.insH.p, this.insL); left.d.lerp(this.insH.d, this.insL).normalize(); left.t.lerp(this.insH.t, this.insL); curl = curl.map((c0) => lerp(c0, 0.3, this.insL)); }
    const tg = this.tr; this.R.pose(R0.p, R0.d, R0.t, V(0.3 * slim + p.x * 0.35, -0.42 + p.y * 0.3, 0.16), rGrab > 0.5 ? [0.7, 0.6, 0.6, 0.7] : [lerp(0.34, 0.6, tg), 0.84, 0.88, 0.52], dt); this.L.pose(left.p, left.d, left.t, V(-0.62 * slim, -0.74 + p.y * 0.2, -0.3), curl, dt);
    this.shell.visible = !!this.shOn; if (this.shOn) { const h = this.L.g; this.shell.position.copy(V(-0.008, -0.03, -0.125).multiply(V(-1, 1, 1))).applyQuaternion(h.quaternion).add(h.position); this.shell.quaternion.copy(this.gun.quaternion).multiply(Q().setFromAxisAngle(X1, Math.PI / 2 * -1)); }
    this.flash.update(dt); if (this.heat > 0.55 && Math.random() < dt * 22 * (this.heat - 0.4)) { const m = this.muzzleWorld(); G.fx.p({ x: m.x, y: m.y, z: m.z, vx: a.vx * 0.6, vy: rand(0.4, 0.8), vz: a.vz * 0.6, t: rand(0.4, 0.8), s0: 0.025, s1: 0.06, ho: 0.6, c: 1, col: '#ffffff', al: 0.6 }); }
    // ── câmera da arma acompanha a principal ──
    this.vc.position.copy(cam.position); this.vc.quaternion.copy(cam.quaternion); this.vc.aspect = asp; this.vc.fov = asp < 1.2 ? 62 : FV; this.vc.updateProjectionMatrix(); this.vc.updateMatrixWorld(); this.rig.position.copy(cam.position); this.rig.quaternion.copy(cam.quaternion); this.rig.updateMatrixWorld(true);
  }
  // câmera de eliminação: afasta e olha para o corpo (e depois para quem eliminou)
  died() { const a = this.a; this.dp = { t: 0, yaw: a.yaw, x: a.x, y: a.y, z: a.z, k: a.killer !== a ? a.killer : null }; this.G.tp = true; }
  respawned() { this.dp = null; this.G.tp = false; this.lyaw = this.a.yaw; for (const k in this.S) { this.S[k].x = 0; this.S[k].v = 0; } this.equip(); this.recov = 0; }
  orbit(x, y, z, yaw, pit, dist, dt, snap) { const c = this.G.world.col, cp = Math.cos(pit), dx = -Math.sin(yaw) * cp, dy = Math.sin(pit), dz = -Math.cos(yaw) * cp, h = c.ray(x, y, z, dx, dy, dz, dist + 0.3, true), d = Math.max(0.5, Math.min(dist, h.t - 0.3)); const p = V(x + dx * d, y + dy * d, z + dz * d); if (snap) this.cam.position.copy(p); else this.cam.position.lerp(p, 1 - Math.exp(-9 * dt)); const l = V(x, y, z).sub(this.cam.position), f = hyp(l.x, l.z); this.cam.rotation.set(Math.atan2(l.y, f), Math.atan2(-l.x, -l.z), 0); }
  deathCam(dt) { const d = this.dp; d.t += dt; const e = ease.out(sat(d.t / 0.5)); let y = d.yaw; if (d.k && d.k.alive) { const to = Math.atan2(d.k.x - d.x, d.k.z - d.z); d.vy = damp(d.vy ?? angDiff(d.yaw, to) * 0, angDiff(d.yaw, to), 2.4, dt); y += d.vy; } this.orbit(d.x, d.y + 1.15, d.z, y, 0.36, 0.6 + e * 3.1, dt, d.t < 0.05); }
  endCam(dt) { const a = this.a; this.G.tp = true; this.ea = (this.ea ?? a.yaw + Math.PI - 0.4) + dt * 0.32; if (!a.alive) return this.orbit(a.x, a.y + 1, a.z, this.ea, 0.4, 3.4, dt); this.orbit(a.x, a.y + 1.15, a.z, this.ea, 0.12, 2.9, dt, !this.es); this.es = true; }
}
let sun = null; const SUN = () => sun; export const setSun = (v) => { sun = v; };
void TAU;
