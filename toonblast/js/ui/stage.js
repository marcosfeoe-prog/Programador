// Palco 3D dos menus: fundo de raios em retícula, arma giratória por toque,
// comparação lado a lado e o personagem em destaque no fim da partida.
import * as THREE from 'three';
import { makeWeapon } from '../models/weapons.js';
import { CharModel } from '../models/character.js';
import { FX, C } from '../render/fx.js';
import { U } from '../render/toon.js';
import { RAR, SKIN, TEAM } from '../core/config.js';
import { clamp, damp, ease, lerp, pick, rand, sat, TAU } from '../core/util.js';

const NOCOL = { ground: () => -9, ray: () => ({ t: 1e9 }), clear: () => true };
export class Stage {
  constructor(app) {
    this.app = app; const E = app.engine; this.sc = E.stage; this.cam = E.sc2; this.u = { uT: U.uTime, uA: { value: new THREE.Color('#ff9a5a') }, uB: { value: new THREE.Color('#ff5a7a') }, uR: { value: new THREE.Vector2(1, 1) }, uC: { value: new THREE.Vector2(0, 0) }, uP: { value: 0 }, uK: { value: 0 } };
    this.bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: `varying vec2 p;uniform vec3 uA,uB;uniform vec2 uR,uC;uniform float uT,uP,uK;
void main(){vec2 q=(p-uC)*vec2(uR.x/uR.y,1.);float r=length(q),a=atan(q.y,q.x);float n=16.;float s=fract(a/6.28318*n+uT*.035);float ray=smoothstep(.0,.02,s)*smoothstep(.52,.5,s);vec3 c=mix(uB,uA,ray*(.62+.38*smoothstep(1.6,.2,r)));
c=mix(c,uA*1.12+.10,smoothstep(.75,.0,r)*.75);vec2 g=mat2(.866,-.5,.5,.866)*q*26.;float d=length(fract(g)-.5);float k=smoothstep(.35,1.55,r)*.52;c=mix(c,uB*.72,step(d,k)*.55);
float w=abs(r-uP*2.4);c=mix(c,vec3(1.,.97,.86),smoothstep(.16,.0,w)*uK);c*=1.-smoothstep(1.1,2.3,r)*.35;gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` })); this.bg.frustumCulled = false; this.bg.renderOrder = -100; this.sc.add(this.bg);
    this.rig = new THREE.Group(); this.sc.add(this.rig); this.piv = [new THREE.Group(), new THREE.Group()]; this.rig.add(...this.piv); this.w = [null, null]; this.ry = 0.35; this.rx = 0.1; this.vy = 0; this.vx = 0; this.zoom = 1; this.zT = 1; this.auto = true; this.idle = 0; this.t = 0; this.off = { x: 0, y: 0 }; this.offT = { x: 0, y: 0 }; this.scT = 1; this.scK = 1; this.pulse = 9; this.pt = new Map(); this.cA = new THREE.Color(); this.cB = new THREE.Color(); this.tint('common', true);
    this.cam.position.set(0, 0, 5.2); this.cam.rotation.set(0, 0, 0); this.cam.fov = 28;
  }
  fx() { return (this._fx ||= (() => { const f = new FX({ ...this.app.engine.q, parts: 320, decals: 2 }, NOCOL); this.sc.add(f.g); return f; })()); }
  tint(r, now) { const c = RAR[r] ? new THREE.Color(RAR[r].col) : new THREE.Color(TEAM[r]?.col || '#ffb03a'), d = RAR[r] ? new THREE.Color(RAR[r].dk) : new THREE.Color(TEAM[r]?.dark || '#ff5a5f'); this.rar = r; if (r === 'common') { c.set('#ffc46b'); d.set('#ff7f6b'); } this.cA.copy(c).multiplyScalar(0.92); this.cB.copy(d); if (now) { this.u.uA.value.copy(this.cA); this.u.uB.value.copy(this.cB); } }
  // mostra uma arma (i = 0) ou a de comparação (i = 1)
  show(id, skin, i = 0) { const k = id && id + '|' + (skin || ''); if (this.w[i]?.k === k) return; if (this.w[i]) { this.w[i].dispose(); this.w[i] = null; } if (!id) return; const w = makeWeapon(id, skin, { q: 1, size: this.app.engine.q.wtex, noFog: true, lineMax: 0.008 }); w.k = k; const D = w.def; w.group.position.set(0, 0.03 - (D.yc || 0) * 0.4, D.x0 + D.L / 2); this.piv[i].add(w.group); this.w[i] = w; w.fit = (id === 'cherry' ? 1.75 : 2.15) / D.L; w.in = 0; if (i === 0) { this.tint(SKIN[skin]?.r || 'common'); this.pulse = 0; } this.hero(null); }
  hero(id, o = {}) { if (this.h) { this.h.gun?.dispose(); this.h.dispose(); this.h = null; } if (!id) return; for (const i of [0, 1]) if (this.w[i]) { this.w[i].dispose(); this.w[i] = null; } const m = (this.h = new CharModel(id, { line: 1.1 })); m.lodSet(0); m.gun = makeWeapon(o.weapon, o.skin, { q: 1, size: 1024, noFog: true, lineMax: 0.01 }); m.setWeapon(m.gun); m.et = 0; m.em = o.emote || 'win'; this.sc.add(m.group); this.tint(o.tint || 'common'); }
  clear() { this.show(null, null, 0); this.show(null, null, 1); this.hero(null); this._fx?.clear(); }
  party() { this.pulse = 0; const f = this.fx(), i = RAR[this.rar]?.i ?? 2, col = RAR[this.rar]?.col || '#ffd23f'; f.burst(26 + i * 16, () => { const a = rand(TAU), v = rand(1.2, 3.4); return { x: this.off.x * -1 + Math.cos(a) * 0.3, y: Math.sin(a) * 0.2, z: rand(-0.4, 0.4), vx: Math.cos(a) * v, vy: Math.sin(a) * v + 0.8, vz: rand(-0.6, 1), g: 3.2, dr: 1.2, t: rand(0.8, 1.7), s0: rand(0.07, 0.17), s1: 0.03, ho: 0.6, rv: rand(-7, 7), c: pick(i > 2 ? [C.STAR, C.GEM, C.CONF, C.STAR] : [C.STAR, C.CONF, C.CONF]), col: pick([col, '#ffd23f', '#ff6cb8', '#4fdcff', '#ffffff']) }; }); if (i === 4) f.burst(30, () => ({ x: rand(-2, 2), y: rand(1.2, 2.4), z: rand(-0.5, 0.5), vy: rand(-0.6, 0), g: 1.2, t: rand(1.2, 2.4), s0: 0.13, s1: 0.1, ho: 0.8, rv: rand(-6, 6), c: C.COIN, col: '#ffd23f' })); }
  // arrastar gira, roda/pinça aproxima, toque duplo recentra
  bind(el) {
    const P = this.pt; el.addEventListener('pointerdown', (e) => { P.set(e.pointerId, { x: e.clientX, y: e.clientY }); el.setPointerCapture?.(e.pointerId); this.vx = this.vy = 0; this.idle = 0; if (P.size === 2) this.pd = this.dist(); }); el.addEventListener('pointermove', (e) => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; this.idle = 0; if (P.size === 2) { const d = this.dist(); this.zT = clamp((this.zT * d) / (this.pd || d), 0.7, 2.6); this.pd = d; return; } this.ry += dx * 0.0095; this.rx = clamp(this.rx + dy * 0.0075, -1.35, 1.35); this.vy = dx * 0.5; this.vx = dy * 0.35; }); const up = (e) => P.delete(e.pointerId); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('wheel', (e) => { e.preventDefault(); this.zT = clamp(this.zT * Math.exp(-e.deltaY * 0.0011), 0.7, 2.6); }, { passive: false }); el.addEventListener('dblclick', () => this.reset());
  }
  dist() { const [a, b] = [...this.pt.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; }
  reset() { this.ry = 0.35 + Math.round((this.ry - 0.35) / TAU) * TAU; this.rx = 0.1; this.zT = 1; this.vx = this.vy = 0; }
  // área livre da tela, em pixels, onde o objeto deve ficar centrado
  area(x, y, w, h) { const W = innerWidth, H = innerHeight; this.offT.x = ((x + w / 2) / W) * 2 - 1; this.offT.y = 1 - ((y + h / 2) / H) * 2; this.scT = clamp(this.h || this.wantHero ? Math.min(w / H / 0.62, (h / H) * 1.22) : Math.min(w / H / 1.0, (h / H) * 1.9), 0.3, 1.3); }
  update(dt) {
    const c = this.cam, asp = innerWidth / innerHeight; this.t += dt; this.u.uR.value.set(asp, 1); const e = 1 - Math.exp(-9 * dt); this.u.uA.value.lerp(this.cA, e); this.u.uB.value.lerp(this.cB, e); this.pulse += dt * 1.7; this.u.uP.value = this.pulse; this.u.uK.value = sat(1 - this.pulse) * 0.8;
    this.off.x = damp(this.off.x, this.offT.x, 10, dt); this.off.y = damp(this.off.y, this.offT.y, 10, dt); this.scK = damp(this.scK, this.scT, 10, dt); this.u.uC.value.set(this.off.x, this.off.y); this.zoom = damp(this.zoom, this.zT, 12, dt); const hh = Math.tan((c.fov * Math.PI) / 360) * c.position.z, X = this.off.x * hh * asp, Y = this.off.y * hh;
    if (!this.pt.size) { this.idle += dt; this.ry += this.vy * dt; this.rx = clamp(this.rx + this.vx * dt * 0.5, -1.35, 1.35); const k = Math.exp(-3.4 * dt); this.vy *= k; this.vx *= k; if (this.h && this.idle > 1.6) { this.ry = damp(this.ry, 0.35 + Math.sin(this.t * 0.8) * 0.4, 3, dt); this.rx = 0; } else if (this.auto && this.idle > 1.6) { this.ry += dt * 0.45 * sat(this.idle - 1.6); this.rx = damp(this.rx, 0.12, 0.8, dt); } }
    const two = !!this.w[1]; for (let i = 0; i < 2; i++) { const w = this.w[i], p = this.piv[i]; if (!w) continue; w.in = Math.min(1, w.in + dt * 2.4); const s = w.fit * this.scK * this.zoom * (two ? 0.66 : 1) * lerp(0.4, 1, ease.elastic(w.in)); p.scale.setScalar(s); p.position.set(X, Y + (two ? (i ? -0.4 : 0.4) * this.scK * 1.05 : 0) + Math.sin(this.t * 1.6 + i) * 0.018, 0); p.rotation.set(this.rx, this.ry - Math.PI / 2 + (1 - ease.out(w.in)) * 2.2, 0, 'XYZ'); }
    if (this.h) { const m = this.h; m.et += dt; const s = 1.22 * this.scK; m.group.position.set(X, Y - 0.98 * s, 0); m.update(dt, { x: 0, z: 0, yaw: 0, vx: 0, vz: 0, vy: 0, ground: true, pitch: 0, crouch: 0, reload: -1, sw: -1, emote: m.em, et: m.et }); m.group.position.set(X, Y - 0.98 * s, 0); m.group.rotation.y = 0.12 + (this.ry - 0.35); m.group.scale.multiplyScalar(s); }
    const r = RAR[this.rar]?.i ?? 0; if (this.w[0] && r >= 2 && Math.random() < dt * (r - 1) * 4) { const col = RAR[this.rar].col, a = rand(TAU), R = rand(0.7, 1.35) * this.scK; this.fx().p({ x: X + Math.cos(a) * R, y: Y + Math.sin(a) * R * 0.6, z: rand(-0.6, 0.4), vy: rand(0.1, 0.4), t: rand(0.7, 1.4), s0: rand(0.03, 0.08), s1: 0, c: r === 4 ? pick([C.GLINT, C.STAR, C.GLINT]) : r === 3 ? C.GLINT : C.DOT, col: r === 4 ? pick(['#fff3b0', '#ffd23f', '#ffffff']) : col, rv: rand(-2, 2) }); } this._fx?.update(dt, c);
  }
}
