// Partida 5v5: placar, tempo, tiros, dano, assistências, sequências,
// renascimento, objetos do cenário e recompensas.
import * as THREE from 'three';
import { Actor, HGT } from './actor.js';
import { Bot } from './bot.js';
import { CharModel } from '../models/character.js';
import { EXPR } from '../models/faces.js';
import { makeWeapon } from '../models/weapons.js';
import { BOT_NAMES, CHAR_IDS, DIFF, HEADSHOT, MATCH, PRIMARY, REWARD, SKIN, SKINS, TEAM, WEAPONS } from '../core/config.js';
import { angDiff, clamp, damp, hyp, irand, lerp, pick, rand, sat, shuffle, TAU } from '../core/util.js';
import { BOUND } from '../world/map.js';
import { flashLight } from '../render/toon.js';

const NOP = () => {}, V = new THREE.Vector3(), D3 = { x: 0, y: 0, z: 0 };
const UI = ['feed', 'hit', 'hurt', 'score', 'respawn', 'died', 'streak', 'over', 'weapon', 'assist', 'warn'];

export class Match {
  // o: {world, fx, audio, scene, player:{name,char,weapon,skins}, diff, quality, headless}
  constructor(o) {
    Object.assign(this, { world: o.world, fx: o.fx, au: o.audio, scene: o.scene, q: o.quality, headless: !!o.headless, diff: o.diff, bound: BOUND, t: 0, time: o.time ?? MATCH.time, goal: o.goal ?? MATCH.goal, score: { blue: 0, red: 0 }, state: 'intro', introT: 3.2, actors: [], pathQ: [], intel: {}, scale: 1, first: false, pend: [] });
    this.ui = {}; for (const k of UI) this.ui[k] = o.ui?.[k] || NOP;
    const names = shuffle(BOT_NAMES.slice()), pool = () => shuffle(CHAR_IDS.slice()); const mk = (team, i, h, char) => {
      const sk = {}; if (h) Object.assign(sk, h.skins); else for (const w of ['pop', 'bubble', 'boom', 'zoom', 'cherry']) if (Math.random() < 0.55) { const c = SKINS.filter((s) => s.w === w); sk[w] = c[Math.min(4, Math.floor(Math.random() ** 1.6 * 5))].id; }
      const a = new Actor({ id: this.actors.length, team, name: h ? h.name : names.pop(), char, human: !!h, weapon: h ? h.weapon : [...PRIMARY, 'pop', 'bubble'][irand(0, 5)], skins: sk }); if (!h) a.bot = new Bot(a, o.diff); this.actors.push(a); return a;
    };
    const b = pool(), r = pool(); this.me = mk('blue', 0, o.player, o.player.char); const rest = b.filter((c) => c !== o.player.char); for (let i = 1; i < MATCH.size; i++) mk('blue', i, null, rest[(i - 1) % rest.length]); for (let i = 0; i < MATCH.size; i++) mk('red', i, null, r[i % r.length]);
    if (o.auto) { this.me.bot = new Bot(this.me, o.auto); }
    if (!this.headless) { for (const a of this.actors) this.build(a); this.rings(); }
    this.actors.forEach((a) => { const base = this.world.spawns[a.team], i = a.team === 'blue' ? a.id : a.id - MATCH.size; this.place(a, base[i % 6]); });
  }
  build(a) { a.model = new CharModel(a.char, { line: 1 }); a.wm = {}; this.arm(a); this.scene.add(a.model.group); const c = new THREE.Color(TEAM[a.team].col); a.model.matO.uniforms.uOut.value.copy(c).multiplyScalar(0.42); a.model.matO.uniforms.uOutA.value = 0.85; }
  arm(a) { const id = a.wp[a.cur]; if (!a.wm[id]) a.wm[id] = makeWeapon(id, a.skins[id], { q: 0.45, size: this.q.i > 1 ? 512 : 256, shadow: this.q.i > 1, lineMax: 0.012 }); if (a.model.wpn !== a.wm[id]) a.model.setWeapon(a.wm[id]); }
  rings() { // sombra redonda + anel da equipe sob os pés
    this.rg = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { uS: { value: this.q.shadow ? 0.12 : 0.42 } }, vertexShader: 'varying vec2 vT;varying vec3 vC;void main(){vT=uv-.5;vC=instanceColor;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 vT;varying vec3 vC;uniform float uS;void main(){float r=length(vT)*2.;float a=smoothstep(.62,.3,r)*uS;float g=smoothstep(.62,.66,r)*smoothstep(.80,.76,r);vec3 c=mix(vec3(.1,.04,.2),vC,step(.5,g));a=max(a,g*.8);if(a<.02)discard;gl_FragColor=vec4(c,a);\n#include <colorspace_fragment>\n}' }), 10); this.rg.frustumCulled = false; this.actors.forEach((a, i) => this.rg.setColorAt(i, new THREE.Color(TEAM[a.team].col))); this.scene.add(this.rg);
  }
  dispose() { for (const a of this.actors) { a.model?.dispose(); if (a.wm) for (const w of Object.values(a.wm)) w.dispose(); } if (this.rg) { this.rg.removeFromParent(); this.rg.geometry.dispose(); this.rg.material.dispose(); } }
  say(a, k) { if (this.au && !this.headless) this.au.voice(a.char, k, a); }

  // ── renascimento ──
  pickSpawn(a) {
    const N = this.world.nav, s = a.team === 'blue' ? -1 : 1, C = this.world.spawns[a.team].map((p) => p), foes = this.actors.filter((b) => b.team !== a.team && b.alive); for (let i = 0; i < 46; i++) { const n = N.random(); if (N.x[n] * s > 34 && N.y[n] < 0.4 && N.y[n] > -0.2 && N.tight[n] < 2) C.push([N.x[n], N.y[n], N.z[n], null]); }
    let best = C[0], bs = -1e9; for (const p of C) { let m = 90; for (const f of foes) { const d = hyp(f.x - p[0], f.z - p[2]); m = Math.min(m, d); if (d < 55 && this.world.col.clear(f.x, f.eye, f.z, p[0], p[1] + 1.2, p[2])) m -= 26; } let q = Math.min(m, 48) - Math.abs(p[0]) * 0.22 + rand(6); for (const b of this.actors) if (b !== a && b.alive && hyp(b.x - p[0], b.z - p[2]) < 2.2) q -= 30; if (q > bs) { bs = q; best = p; } } return best;
  }
  place(a, p) { const yaw = p[3] ?? Math.atan2(-p[0], -p[2] * 0.4); a.spawn([p[0], p[1], p[2], yaw], this.t); a.bot?.reset(); if (!this.headless) { this.arm(a); a.fxDone = false; a.model.lodInit = false; for (const l of a.model.lock) l.init = false; a.model.pyaw = null; if (this.state === 'play') this.fx.spawn(a.x, a.y, a.z, TEAM[a.team].col); } if (a.human) this.ui.respawn(a); }

  // ── ganchos do Actor ──
  onJump(a) { if (!this.headless) this.au.at('jump', a); }
  onLand(a, v) { if (this.headless) return; if (v > 3) { this.fx.dust(a.x, a.y, a.z, v > 7 ? 6 : 3, v > 7 ? 0.5 : 0.35); this.au.at('land', a, sat(v / 11)); } if (a === this.me) this.view?.land(v); }
  onStep(a, v) { if (!this.headless) { this.au.at(a.water ? 'splash' : 'step', a, sat(v / 7), a.gc?.cl); if (a.water) this.fx.splash(a.x, this.waterAt(a.x, a.z), a.z); else if (a.sprint) this.fx.dust(a.x, a.y, a.z, 1, 0.28); } if (a.sprint) this.noise(a, 0.42); }
  onSwitch(a) { if (!this.headless) this.au.at('switch', a, 0.6); }
  onWeapon(a) { if (!this.headless) this.arm(a); if (a === this.me) { this.view?.equip(); this.ui.weapon(a); } }
  onReload(a) { if (!this.headless && !a.w.perShell) this.au.at('rl_out', a, 0.7); }
  onReloadTick(a, o, n) { if (this.headless) return; const W = a.w; if (W.perShell) { if (o < 0.55 && n >= 0.55) this.au.at('shell', a, 0.8); return; } if (o < 0.68 && n >= 0.68) this.au.at('rl_in', a, 0.8); if (o < 0.9 && n >= 0.9) this.au.at('rl_bolt', a, 0.8); }
  onReloadEnd(a) { if (!this.headless && a.w.perShell) this.au.at('pump', a, 0.9); }
  onDry(a) { if (a === this.me && !this.headless) this.au.at('dry', a, 0.6); }
  waterAt(x, z) { return z > 57 ? -0.74 : x > 13 && x < 29 && z > 32.2 && z < 38.2 ? -0.1 : -99; }
  noise(a, loud) { for (const b of this.actors) if (b.bot && b.team !== a.team) b.bot.hear(a.x, a.y, a.z, loud); }
  report(team, b) { const o = this.intel[team]; if (!o || this.t - o.t > 1.4 || o.b === b) this.intel[team] = { b, x: b.x, y: b.y, z: b.z, t: this.t }; b.spot = this.t; }

  // ── tiro ──
  head(a) { if (a.model && a.alive) { const m = a.model, p = m.mp[m.bi.head], c = Math.cos(a.yaw), s = Math.sin(a.yaw), y = (p.y + 0.23) * m.group.scale.y; D3.x = a.x + p.x * c + p.z * s; D3.y = a.y + y; D3.z = a.z - p.x * s + p.z * c; } else { D3.x = a.x; D3.y = a.y + 1.5 - a.crouch * 0.42; D3.z = a.z; } return D3; }
  hitActor(a, ox, oy, oz, dx, dy, dz, max) { // cabeça: esfera · corpo: cilindro
    const px = a.x - ox, pz = a.z - oz, tc = px * dx + pz * dz, l2 = dx * dx + dz * dz; if (l2 > 1e-6) { const k = tc / l2, ex = px - dx * k, ez = pz - dz * k; if (k < -1 || ex * ex + ez * ez > 0.5) return null; }
    const h = this.head(a), hx = h.x - ox, hy = h.y - oy, hz = h.z - oz, b = hx * dx + hy * dy + hz * dz, c = hx * hx + hy * hy + hz * hz - b * b, R = 0.27; let t = 1e9, head = false; if (c < R * R && b > 0) { t = b - Math.sqrt(R * R - c); head = true; }
    const top = h.y - 0.2, bot = a.y + 0.02, r = 0.33, A = l2, B = -(px * dx + pz * dz), C = px * px + pz * pz - r * r, D = B * B - A * C; if (A > 1e-6 && D > 0) { const q = Math.sqrt(D); let t0 = (-B - q) / A, t1 = (-B + q) / A; if (Math.abs(dy) > 1e-6) { const u = (bot - oy) / dy, v = (top - oy) / dy; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } else if (oy < bot || oy > top) t0 = 1e9; if (t0 < t1 && t0 > 0 && t0 < t) { t = t0; head = false; } }
    return t < max && t > 0 ? { t, head } : null;
  }
  shoot(a, W) {
    a.lastShot = this.t; a.stats.shots++; a.spot = this.t; const cp = Math.cos(a.pitch), fx = Math.sin(a.yaw) * cp, fy = Math.sin(a.pitch), fz = Math.cos(a.yaw) * cp, rx = -Math.cos(a.yaw), rz = Math.sin(a.yaw), ux = -Math.sin(a.yaw) * Math.sin(a.pitch), uy = cp, uz = -Math.cos(a.yaw) * Math.sin(a.pitch);
    const sp = a.spread(), ox = a.x, oy = a.eye, oz = a.z, acc = new Map(), H = !this.headless, col = this.world.col; const mz = H ? this.muzzle(a) : null; let any = false;
    for (let i = 0; i < W.pellets; i++) {
      const r = sp * Math.sqrt(Math.random()), th = W.pellets > 1 ? (i / W.pellets) * TAU + rand(0.7) : rand(TAU), q = Math.cos(th) * r, w = Math.sin(th) * r; let dx = fx + rx * q + ux * w, dy = fy + uy * w, dz = fz + rz * q + uz * w; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
      const h = col.ray(ox, oy, oz, dx, dy, dz, 180, true); let T = h.t, c = h.c, nx = h.nx, ny = h.ny, nz = h.nz, gnd = h.gnd, vic = null, hd = false; for (const b of this.actors) if (b.alive && b.team !== a.team) { const g = this.hitActor(b, ox, oy, oz, dx, dy, dz, T); if (g) { T = g.t; vic = b; hd = g.head; } }
      for (const s of this.world.signs) { const k = { t: T, nx: 0, ny: 0, nz: 0, c: null }; col.rc(s.col, ox, oy, oz, dx, dy, dz, k); if (k.c) { this.world.hitSign(s, dx, dz, W.pellets > 1 ? 2.4 : 4.4); if (H) this.au.pos('clang', s.x, s.y, s.z, 0.7); if (!vic) { T = k.t; c = null; nx = k.nx; ny = 0; nz = k.nz; } } }
      const X = ox + dx * T, Y = oy + dy * T, Z = oz + dz * T;
      if (H) { if (W.id === 'bubble') { this.fx.tracer(mz, { x: X, y: Y, z: Z }, a.team === 'blue' ? '#8ff0ff' : '#ff9ad8', 0.03, 0.08); if (Math.random() < 0.5) this.fx.p({ x: lerp(mz.x, X, 0.3 + rand(0.5)), y: lerp(mz.y, Y, 0.5), z: lerp(mz.z, Z, 0.5), vy: 0.5, t: 0.5, s0: rand(0.08, 0.16), c: 6, col: '#ffb8e6' }); } else if (i % 2 === 0) this.fx.tracer(mz, { x: X, y: Y, z: Z }, W.id === 'zoom' ? '#fff6c8' : '#ffe27a', W.id === 'zoom' ? 0.05 : 0.02, W.id === 'zoom' ? 0.22 : 0.07); }
      if (vic) { any = true; const e = acc.get(vic) || { d: 0, h: 0, n: 0, X, Y, Z, dx, dy, dz }; const f = T <= W.near ? 1 : lerp(1, W.minK, sat((T - W.near) / (W.far - W.near))); e.d += W.dmg * f * (hd ? HEADSHOT : 1); if (hd) e.h++; e.n++; e.X = X; e.Y = Y; e.Z = Z; acc.set(vic, e); continue; }
      if (T >= 179) continue; if (c?.crate) this.hurtItem(c.crate, W.dmg, a); else if (c?.barrel) this.hurtItem(c.barrel, W.dmg, a);
      if (H && (this.near(X, Z) < 70)) { const wt = this.waterAt(X, Z); if (gnd && wt > Y + 0.05) this.fx.splash(X, wt, Z); else this.fx.impact(X, Y, Z, nx, ny, nz, c?.cl || (gnd ? (Z > 57 ? '#ffdf9c' : '#b7aede') : '#fff1df'), W.id); if (i < 2) this.au.pos('hit_' + (c?.barrel ? 'metal' : 'wall'), X, Y, Z, 0.5); }
    }
    for (const [b, e] of acc) this.damage(b, e.d, a, { head: e.h > 0 && e.h >= e.n / 2, X: e.X, Y: e.Y, Z: e.Z, dx: e.dx, dy: e.dy, dz: e.dz, w: W.id }); if (any) a.stats.hits++;
    if (H) { this.au.shot(W.id, a, a === this.me); this.shellFx(a, W, mz); if (this.near(a.x, a.z) < 34) flashLight(mz.x, mz.y, mz.z, W.id === 'boom' ? 6 : 4, W.id === 'bubble' ? '#ff9ae6' : '#ffc86a', 0.07, 0.55); if (a === this.me) this.view?.fire(W); else if (this.near(a.x, a.z) < 60) { this.fx.p({ x: mz.x, y: mz.y, z: mz.z, t: 0.06, s0: 0.5 * Math.min(1.6, 0.7 + W.kick * 0.3), s1: 0.6, c: 28 + ((Math.random() * 3) | 0), col: W.id === 'bubble' ? '#ffb0ec' : '#ffe27a', zo: 0.1 }); this.fx.p({ x: mz.x, y: mz.y, z: mz.z, vy: 0.7, t: 0.35, s0: 0.14, s1: 0.05, ho: 0.4, c: 1, col: '#ffffff' }); } }
    this.noise(a, W.id === 'zoom' || W.id === 'boom' ? 1.25 : 1);
  }
  near(x, z) { const c = this.cam; return c ? hyp(c.x - x, c.z - z) : hyp(this.me.x - x, this.me.z - z); }
  muzzle(a) { if (a === this.me && this.view && !this.tp) return this.view.muzzleWorld(); const g = a.model.wpn; g.group.updateWorldMatrix(true, false); const v = new THREE.Vector3().copy(g.muzzle).applyMatrix4(g.group.matrixWorld); if (!isFinite(v.x) || hyp(v.x - a.x, v.z - a.z) > 2.5) v.set(a.x + Math.sin(a.yaw) * 0.8, a.y + 1.25, a.z + Math.cos(a.yaw) * 0.8); return v; }
  shellFx(a, W, mz) { if (W.id === 'zoom' || W.id === 'boom') { this.pend.push({ t: 0.32, f: () => a.alive && this.eject(a, W) }); return; } this.eject(a, W); void mz; }
  eject(a, W) { if (this.near(a.x, a.z) > 26) return; const rx = -Math.cos(a.yaw), rz = Math.sin(a.yaw), fx = Math.sin(a.yaw), fz = Math.cos(a.yaw), own = a === this.me && !this.tp, y = a.eye - (own ? 0.14 : 0.24), f = own ? 0.42 : 0.35, r = own ? 0.17 : 0.2; this.fx.shell(a.x + fx * f + rx * r, y, a.z + fz * f + rz * r, a.vx + rx * rand(1.6, 2.6) + fx * rand(-0.4, 0.2), rand(1.7, 2.8), a.vz + rz * rand(1.6, 2.6) + fz * rand(-0.4, 0.2), W.shell, W.id === 'boom' ? 0.055 : W.id === 'zoom' ? 0.045 : 0.032); }

  hurtItem(o, d, by) {
    if (!o.on) return; o.hp -= d; o.wob = 1; if (o.hp > 0) return; this.world.setItem(o, false); if (by) by.stats.crates++;
    if (o.t === 'crate') { o.back = rand(35, 50); if (!this.headless) { this.fx.crate(o.x, o.y, o.z); this.au.pos('crate', o.x, o.y, o.z); } return; }
    o.back = 28; const R = 5.2; if (!this.headless) { this.fx.boom(o.x, o.y, o.z, o.color, R); this.au.pos('boom', o.x, o.y, o.z, 1.4); if (this.view) { const d2 = hyp(o.x - this.me.x, o.z - this.me.z); if (d2 < 26) this.view.shake(1.5 * (1 - d2 / 26)); } }
    for (const b of this.actors) { if (!b.alive) continue; if (by && b.team === by.team && b !== by) continue; const d2 = Math.hypot(b.x - o.x, (b.y + 0.9 - o.y - 0.5) * 0.8, b.z - o.z); if (d2 > R || !this.world.col.clear(o.x, o.y + 0.7, o.z, b.x, b.y + 1, b.z)) continue; const k = 1 - d2 / R, l = d2 || 1; this.damage(b, 14 + 56 * k, by || b, { X: b.x, Y: b.y + 1, Z: b.z, dx: (b.x - o.x) / l, dy: 0.3, dz: (b.z - o.z) / l, w: 'barrel' }); b.vx += ((b.x - o.x) / l) * 7 * k; b.vz += ((b.z - o.z) / l) * 7 * k; if (b.ground) { b.vy = 4.5 * k; b.ground = false; } }
    for (const q of [...this.world.barrels, ...this.world.crates]) if (q !== o && q.on && Math.hypot(q.x - o.x, q.y - o.y, q.z - o.z) < R * 0.85) this.pend.push({ t: rand(0.1, 0.24), f: () => this.hurtItem(q, 80, by) }); this.noise({ x: o.x, y: o.y, z: o.z, team: by?.team }, 1.3);
  }
  damage(b, d, by, h) {
    if (!b.alive || this.state !== 'play') return; const H = !this.headless; if (b.shield > 0 || this.t - (b.spawnT || 0) < 0.05) { if (H) { this.fx.p({ x: h.X, y: h.Y, z: h.Z, t: 0.25, s0: 0.3, s1: 0.9, c: 4, col: TEAM[b.team].col, al: 1 }); if (by === this.me) this.au.ui('shield'); } return; }
    if (b.human && by !== b && !this.auto2) d *= DIFF[this.diff].dmg; d = Math.max(1, Math.round(d)); const kill = b.hp - d <= 0; if (kill) d = b.hp; b.hp -= d; b.lastHurt = this.t; b.hitA = Math.min(1, 0.45 + d / 60); if (by && by !== b) { by.stats.dmg += d; const e = b.dmgBy.get(by) || { d: 0, t: 0 }; e.d += d; e.t = this.t; b.dmgBy.set(by, e); b.bot?.hurt(by, h.dx, h.dz); }
    if (H) { const c = pick(['#ff5a9d', '#ffd23f', '#3fd0c0', '#b06bff', '#ff7a2e']); if (b !== this.me || this.tp) this.fx.hurt(h.X, h.Y, h.Z, h.dx, h.dy, h.dz, c, h.head); if (by === this.me && b !== by) { this.ui.hit(b, d, h.head, kill, h); this.au.ui(kill ? 'kill' : h.head ? 'headshot' : 'hitmark'); if (kill) { /* a palavra da eliminação já aparece */ } else if (h.head) this.fx.word('NA CABEÇA!', h.X, h.Y + 0.6, h.Z, 1.15); else if (Math.random() < (d > 40 ? 1 : 0.16)) this.fx.word(pick(['POW!', 'BAM!', 'TOIN!', 'ZAP!']), h.X, h.Y + 0.45, h.Z, 0.95); } if (b === this.me) { this.ui.hurt(by, d, h); this.view?.hurt(h.dx, h.dz, d); this.au.ui('ouch'); } if (kill) this.say(b, 'die'); else if (Math.random() < 0.35) this.say(b, 'hurt'); }
    if (kill) this.kill(b, by, h);
  }
  kill(b, by, h) {
    b.alive = false; b.dead = 0.001; b.respawn = MATCH.respawn; b.stats.d++; b.streak = 0; b.killer = by; b.in.fire = false; b.killW = h.w; const self = !by || by === b, H = !this.headless; b.dyaw = Math.atan2(-h.dx, -h.dz);
    for (const [o, e] of b.dmgBy) if (o !== by && this.t - e.t < MATCH.assist && e.d >= 15) { o.stats.a++; o.stats.score += 40; if (o === this.me) this.ui.assist(b); }
    const tm = self ? (b.team === 'blue' ? 'red' : 'blue') : by.team; this.score[tm]++; const sk = !self && h.w !== 'barrel' ? SKIN[by.skins[h.w]] : null;
    if (!self) { by.stats.k++; by.streak++; by.stats.best = Math.max(by.stats.best, by.streak); if (h.head) by.stats.head++; by.stats.score += 100 + (h.head ? 25 : 0); by.multi = this.t - (by.lastK || -99) < 4 ? (by.multi || 1) + 1 : 1; by.lastK = this.t; if (by === this.me || by.streak >= 3) this.ui.streak(by, by.streak, by.multi, b); if (H && Math.random() < 0.4) this.say(by, 'taunt'); }
    this.ui.feed({ by: self ? null : by, b, w: h.w, head: h.head }); this.ui.score(this.score); if (H) { b.fxCol = pick(['#ff6cb8', '#ffd23f', '#5cd6ff', '#a7f07a', '#b79bff', '#ff9a4d']); if (sk?.kill) { this.fx.kill(sk.kill, b.x, b.y, b.z, b.fxCol); this.au.pos('kill_' + sk.kill, b.x, b.y + 1, b.z); b.special = sk.kill; } else { b.special = ''; this.fx.word(h.w === 'barrel' ? 'KABUM!' : pick(['POW!', 'BAM!', 'TUM!', 'PLOFT!']), b.x, b.y + 2.2, b.z, 1.6); } }
    if (b === this.me) this.ui.died(b, by); if (this.score[tm] >= this.goal) this.finish();
  }
  finish() {
    if (this.state !== 'play') return; this.state = 'over'; const s = this.score, win = s.blue === s.red ? null : s.blue > s.red ? 'blue' : 'red'; const rank = this.actors.slice().sort((a, b) => b.stats.score - a.stats.score || b.stats.k - a.stats.k || a.stats.d - b.stats.d); const top = rank[0], mvp = win ? rank.find((a) => a.team === win && a.stats.score >= top.stats.score * 0.999) || top : top;
    const m = this.me, w = win === m.team, k = m.stats, isM = mvp === m, R = REWARD; const coins = [[w ? 'Vitória' : win ? 'Participação' : 'Empate', w ? R.win : win ? R.lose : R.draw], [`${k.k} ${k.k === 1 ? 'eliminação' : 'eliminações'}`, k.k * R.kill], [`${k.a} ${k.a === 1 ? 'assistência' : 'assistências'}`, k.a * R.assist]]; if (isM) coins.push(['Melhor da partida', R.mvp]);
    const xp = (w ? R.xpWin : R.xpLose) + k.k * R.xpKill + k.a * R.xpAssist + k.head * R.xpHead; this.result = { win, won: w, draw: !win, mvp, rank, coins, total: coins.reduce((a, c) => a + c[1], 0), xp, score: { ...s }, stats: { ...k }, time: this.t }; this.overT = 0; this.ui.over(this.result);
  }

  // ── laço ──
  update(dt) {
    if (this.state === 'intro') { this.introT -= dt; if (this.introT <= 0) { this.state = 'play'; for (const a of this.actors) { a.spawnT = this.t; a.shield = MATCH.shield; } } }
    if (this.state === 'over') { this.overT += dt; dt *= this.overT < 1.3 ? 0.28 : 1; }
    this.t += dt; if (this.state === 'play') { const o = this.time; this.time -= dt; if (o > 60 && this.time <= 60) this.ui.warn('time'); if (this.time <= 0) { this.time = 0; this.finish(); } const m = Math.max(this.score.blue, this.score.red); if (m >= this.goal - 5 && !this.w5) { this.w5 = true; this.ui.warn('goal', this.score.blue > this.score.red ? 'blue' : 'red'); } }
    for (let i = this.pend.length - 1; i >= 0; i--) { const p = this.pend[i]; if ((p.t -= dt) <= 0) { this.pend.splice(i, 1); p.f(); } }
    for (let n = 0; n < 4 && this.pathQ.length; n++) { if (this.pathQ[0](this.q.i > 1 ? 900 : 450)) this.pathQ.shift(); else break; } // no máximo uma fatia de busca por quadro
    const over = this.state === 'over';
    for (const a of this.actors) {
      a.shield = Math.max(0, a.shield - dt);
      if (a.alive) {
        if (a.bot && this.state !== 'over') { if (this.state === 'play') a.bot.update(dt, this); }
        if (this.state === 'intro' || over) { a.in.mx = a.in.mz = 0; a.in.fire = a.in.jump = a.in.ads = a.in.sprint = false; }
        a.move(dt, this); if (this.state !== 'intro') a.gun(dt, this); if (this.t - a.lastHurt > 6.5 && a.hp < 100) a.hp = Math.min(100, a.hp + 13 * dt);
      } else if (a.dead > 0) { a.dead += dt; if (!over && (a.respawn -= dt) <= 0) this.place(a, this.pickSpawn(a)); }
    }
  }
  // Atualiza os modelos (separado para poder simular sem desenhar)
  draw(dt, cam, fr) {
    this.cam = cam.position; const M = new THREE.Matrix4(), over = this.state === 'over', lod = this.q.lod; let vis; for (const a of this.actors) {
      const m = a.model, d = hyp(a.x - cam.position.x, a.z - cam.position.z) * (cam.fov / 75), own = a === this.me && !this.tp; const dx = a.x - cam.position.x, dz = a.z - cam.position.z, fwd = cam.getWorldDirection(V), front = dx * fwd.x + dz * fwd.z > -2.5; vis = a.alive || a.dead < 1.02;
      m.group.visible = vis; if (vis) {
        const k = d < lod[0] ? 0 : d < lod[1] ? 1 : d < lod[2] ? 2 : 3; m.lodSet(k); a.mdt = (a.mdt || 0) + dt; const step = !front ? 4 : d > 60 ? 3 : d > 34 && this.q.i < 2 ? 2 : 1;
        if ((fr + a.id) % step === 0 || a.fireA || a.hitA) {
          const st = (a.st ||= {}); st.x = a.x; st.z = a.z; st.yaw = a.alive ? a.yaw : a.dyaw ?? a.yaw; st.vx = a.alive ? a.vx : 0; st.vz = a.alive ? a.vz : 0; st.vy = a.vy; st.ground = a.ground || !a.alive; st.pitch = a.pitch; st.crouch = a.crouch; st.sprint = a.sprint; st.ads = a.ads; st.reload = a.rl >= 0 ? (a.w.perShell ? 0.14 + 0.5 * a.rl : a.rl) : -1; st.sw = a.sw; st.fire = a.fireA; st.hit = a.hitA; st.dead = a.alive ? 0 : a.dead; st.face = !a.alive ? undefined : this.t - a.lastHurt < 0.45 ? EXPR.HURT : a.in.fire ? EXPR.ANGRY : this.t - (a.lastK || -9) < 1.6 ? EXPR.HAPPY : EXPR.NEUTRAL; st.emote = over && a.alive ? (this.result.win === a.team || !this.result.win ? 'win' : 'sad') : null; st.et = this.overT; a.hitA = 0; a.fireA = 0; m.update(a.mdt, st); a.mdt = 0;
        }
        m.group.position.set(a.x, a.y + (a.alive ? a.stepOff * 0.6 : 0), a.z); m.group.rotation.y = a.alive ? a.yaw : a.dyaw ?? a.yaw; const u = m.mat.uniforms, f = a.shield > 0 && a.alive ? 0.28 + 0.2 * Math.sin(this.t * 14) : this.t - a.lastHurt < 0.09 ? 0.7 : 0; for (const q of [m.mat, m.matF, m.matE]) { q.uniforms.uFlash.value = f; if (a.shield > 0) q.uniforms.uFlashC.value.set(TEAM[a.team].col); else q.uniforms.uFlashC.value.setRGB(1, 1, 1); } if (a.special && a.dead > 0) { const c = { dragon: '#ff6a1a', galaxy: '#7a3bff', lava: '#ff3d0a', ice: '#bff0ff', gold: '#ffcf3a' }[a.special]; for (const q of [m.mat, m.matF]) { q.uniforms.uFlash.value = 0.62; q.uniforms.uFlashC.value.set(c); } } void u;
        if (own) { m.hi.visible = m.ol.visible = m.face.visible = m.emb.visible = false; m.lo.visible = this.q.shadow > 0; m.lo.material = CharModel.shadowOnly; m.lodInit = false; if (m.wpn) m.wpn.group.visible = false; } else if (m.wpn) m.wpn.group.visible = d < 90;
      }
      if (a.dead > 0.98 && !a.alive && !a.fxDone) { a.fxDone = true; if (a.special) this.fx.burst(8, () => ({ x: a.x, y: a.y + 0.8, z: a.z, vx: rand(-2, 2), vy: rand(0, 2), vz: rand(-2, 2), dr: 2, t: 0.7, s0: 0.7, s1: 0.1, ho: 0.4, c: 0, col: a.fxCol })); else this.fx.kill('', a.x, a.y, a.z, a.fxCol); this.au.pos('poof', a.x, a.y + 1, a.z); }
      const g = a.alive ? this.world.col.ground(a.x, a.z, a.y + 0.3) : -50; M.makeScale(own ? 0.75 : 1, 1, own ? 0.75 : 1).setPosition(a.x, g + 0.03, a.z); this.rg.setMatrixAt(a.id, M);
    } this.rg.instanceMatrix.needsUpdate = true;
  }
}
void angDiff; void clamp; void damp; void HGT; void WEAPONS;
