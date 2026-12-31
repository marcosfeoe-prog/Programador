// TOON BLAST! — carga, laço principal e troca entre menu e partida.
import * as THREE from 'three';
import { Save } from './core/save.js';
import { Audio } from './core/audio.js';
import { Input } from './core/input.js';
import { CHARS, CHAR_IDS, WEAPONS } from './core/config.js';
import { angDiff, clamp, damp, hyp, lerp, rand, sat } from './core/util.js';
import { Engine, Sky, QN } from './render/engine.js';
import { SUN_DIR } from './render/sky.js';
import { FX } from './render/fx.js';
import { U } from './render/toon.js';
import { World, BOUND } from './world/map.js';
import { loadModels, CharModel, setFaceRes } from './models/character.js';
import { makeWeapon, trimTextures } from './models/weapons.js';
import { Match } from './game/match.js';
import { View, setSun, vfov } from './game/view.js';
import { h, ic, pop, wait } from './ui/dom.js';
import { Hud } from './ui/hud.js';
import { Menu } from './ui/menu.js';
import { Stage } from './ui/stage.js';
import { End } from './ui/end.js';
import { Thumbs } from './ui/thumbs.js';

const HERO = { x: -14.6, y: 0, z: 0.2, yaw: -Math.PI / 2 };
const TIPS = ['Barris de tinta explodem. Chame os amigos do outro time para perto.', 'Tiro na cabeça causa uma vez e meia o dano.', 'Depois de seis segundos sem apanhar, sua vida volta aos poucos.', 'O telhado do Burgão é acessível pela ponte de corda.', 'Agachar deixa a mira mais firme.', 'As placas balançam quando levam tiro. Não serve para nada, mas é ótimo.', 'A BOOMSTICK recarrega de cartucho em cartucho: dá para atirar no meio.'];
class App {
  constructor() {
    this.save = new Save(); this.set = this.save.d.set; this.state = 'load'; this.root = document.getElementById('ui'); this.cv = document.getElementById('gl'); this.audio = new Audio(this.set); this.last = 0; this.acc = 0; this.aT = 0; this.dirty = false; this.shutter = 0;
    const un = () => this.audio.unlock(); for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, un, { passive: true });
  }
  async boot() {
    const bar = document.getElementById('lb'), msg = document.getElementById('lm'), tip = document.getElementById('lt'); tip.textContent = TIPS[(Math.random() * TIPS.length) | 0]; const P = (k, t) => { bar.style.transform = `scaleX(${k})`; if (t) msg.textContent = t; }; const br = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
    P(0.03, 'Misturando as tintas'); await Promise.all(['700 40px "Baloo 2"', '40px "Titan One"'].map((f) => document.fonts.load(f, 'ÃÇ!').catch(() => {}))); await loadModels(new URL('../assets/models.json', import.meta.url), (k) => P(0.05 + k * 0.35, 'Chamando os personagens')); await br();
    this.engine = new Engine(this.cv, this.set); setFaceRes(this.engine.q.face); setSun(SUN_DIR); await br(); await this.buildWorld((k, t) => P(0.42 + k * 0.38, t));
    this.thumbs = new Thumbs(this.engine); let n = 0; for (const s of this.thumbs.all()) { void s; P(0.8 + ++n * 0.01, 'Tirando as fotos do time'); await br(); } this.mapShot(); this.stage = new Stage(this); this.input = new Input(this.cv, this.save); this.hud = new Hud(this.root, this); this.menu = new Menu(this.root, this); this.end = new End(this.root, this); this.input.bind({ ...this.hud.t }); this.input.onPause = () => this.pause(); this.ovl();
    P(0.93, 'Afiando os lápis'); await br(); this.heroSync(); this.engine.cam.position.set(-19.6, 1.3, 0.2); this.engine.cam.lookAt(HERO.x, 1, HERO.z); try { await Promise.race([this.engine.r.compileAsync(this.engine.scene, this.engine.cam), wait(4000)]); } catch { /* compila no primeiro quadro */ } P(1, 'Pronto!');
    addEventListener('resize', () => { this.engine.resize(); this.menu.resize(); this.end.layout(); this.dirty = true; }); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.state === 'match') this.pause(); this.audio.sleep(true); this.save.write(); } else { this.last = 0; this.audio.sleep(false); } }); this.thumbs.idle(); this.warm = null; this.menu.show(true); this.state = 'menu'; this.audio.music('menu'); document.getElementById('load').classList.add('gone'); setTimeout(() => document.getElementById('load').remove(), 700); requestAnimationFrame((t) => this.loop(t));
  }
  async buildWorld(P = () => {}) { const E = this.engine, S = E.scene; if (this.world) { S.remove(this.world.group, this.sky.group, this.fx.g); this.world.dispose(); this.fx.dispose(); } const w = new World(E.q, E.q.i > 1 ? 2048 : 1024); let t = performance.now(); for (const [m, k] of w.build()) { if (performance.now() - t > 24) { P(k, m); await wait(0); t = performance.now(); } } this.world = w; S.add(w.group); if (!this.sky) this.sky = new Sky(E.q); S.add(this.sky.group); this.fx = new FX(E.q, w.col); this.fx.onShell = (s) => this.audio.pos('dry', s.x, s.y, s.z, 0.12, rand(1.4, 2)); S.add(this.fx.g); }
  mapShot() { // foto aérea real da cidade para o minimapa
    const k = 4, x0 = BOUND.x0 - 8, z0 = BOUND.z0 - 8, w = Math.round((BOUND.x1 - BOUND.x0 + 16) * k), H = Math.round((BOUND.z1 - BOUND.z0 + 16) * k), f = U.uFogR.value.clone(), c = new THREE.PerspectiveCamera(8, w / H, 600, 1500), d = H / k / 2 / Math.tan((4 * Math.PI) / 180); c.up.set(0, 0, -1); c.position.set(x0 + w / k / 2, d, z0 + H / k / 2); c.lookAt(c.position.x, 0, c.position.z); U.uFogR.value.set(1e6, 2e6); const g = this.world.group; const cv = this.engine.thumb(g, c, w, H); this.engine.scene.add(g); U.uFogR.value.copy(f); this.mapImg = { cv, x0, z0, k };
  }
  // ── avisos, diálogos e pausa ──
  ovl() {
    this.toastEl = h('div.toast', { role: 'status', 'aria-live': 'polite' }); this.dlg = h('div.dlg', { hidden: true }); this.pz = h('div.pz', { hidden: true }); this.veil = h('div.veil', { hidden: true }, h('b', {}, 'Repintando a cidade…')); this.rot = h('div.rot', {}, h('div', {}, ic('spin'), h('b', {}, 'Gire o celular'), h('span', {}, 'A batalha fica muito melhor na horizontal.'), h('button.btn.alt', { onclick: () => this.root.classList.add('norot') }, 'JOGAR ASSIM MESMO'))); this.root.append(this.pz, this.rot, this.dlg, this.toastEl, this.veil); addEventListener('keydown', (e) => { if (e.code !== 'Escape') return; if (!this.dlg.hidden) this.dlgNo?.(); else if (this.state === 'menu' && this.menu.cur !== 'home') this.menu.go('home'); });
  }
  toast(t) { this.toastEl.textContent = t; pop(this.toastEl, 'go'); }
  dialog(o) { const close = () => { this.dlg.hidden = true; this.dlgNo = null; }; this.dlgNo = () => { this.audio.ui('back'); close(); o.onno?.(); }; const y = h('button.btn' + (o.danger ? '.dng' : '.go'), { onclick: () => { close(); o.onyes(); } }, o.yes); this.dlg.replaceChildren(h('div.box', { role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title }, h('h2', {}, o.title), o.body, h('div.acts', {}, y, h('button.btn.alt', { onclick: () => this.dlgNo() }, o.no)))); this.dlg.hidden = false; pop(this.dlg.firstChild); if (!this.save.touch) y.focus(); }
  pause() { if (this.state !== 'match' || this.G.state === 'over') return; this.state = 'paused'; this.input.stop(); this.audio.ui('back'); this.audio.muffle(true); this.pauseUI(); }
  pauseUI() { this.pz.classList.remove('cfg'); const st = h('div.pset.setg', { hidden: true }), bs = h('div.pb', {}, h('button.btn.go', { onclick: () => this.resume() }, 'CONTINUAR'), h('button.btn.alt', { onclick: () => { this.audio.ui('click'); st.hidden = !st.hidden; this.pz.classList.toggle('cfg', !st.hidden); if (!st.hidden) this.menu.settings(st, true); } }, 'CONFIGURAÇÕES'), h('button.btn.dng', { onclick: () => this.dialog({ title: 'Sair da partida?', body: [h('p', {}, 'Você perde as moedas e o XP desta partida.')], yes: 'SAIR', no: 'FICAR', danger: true, onyes: () => this.toMenu('home') }) }, 'SAIR DA PARTIDA')); this.pz.replaceChildren(h('div.pin', {}, h('h1', {}, 'PAUSA'), bs, h('div.board.in', {}, [...this.hud.renderBoard(h('div')).children])), st); this.pz.hidden = false; pop(this.pz.firstChild); }
  resume() { if (this.state !== 'paused') return; this.audio.ui('click'); this.pz.hidden = true; this.audio.muffle(false); this.state = 'match'; this.last = 0; this.input.start(); this.input.grab(); }
  applySet() { this.audio.vol(); if (this.G) { this.hud.root.style.setProperty('--btn', this.set.btn); this.hud.root.classList.toggle('left', this.set.left); } this.engine.resize(); this.dirty = true; }
  async setQuality(k) { if (!QN.includes(k) || k === this.engine.qk) return; this.engine.setQuality(k); this.save.write(); this.dirty = true; if (this.state === 'menu') { this.veil.hidden = false; await wait(60); this.busy = true; this.stage._fx = null; await this.buildWorld(); this.busy = false; this.veil.hidden = true; this.last = 0; } else this.world.q = this.engine.q; }

  // ── menu ──
  heroSet(id) { const d = this.save.d; const w = d.weapon, s = d.equip[w], k = id + w + s; if (this.hk === k && this.heroM) return; this.hk = k; const o = this.heroM; if (o) { o.gun.dispose(); o.dispose(); } const m = (this.heroM = new CharModel(id, { line: 1 })); m.gun = makeWeapon(w, s, { q: 1, size: 1024, lineMax: 0.008, shadow: true }); m.setWeapon(m.gun); m.et = 0; this.engine.scene.add(m.group); m.lodSet(0); if (this.state === 'menu') { this.fx.spawn(HERO.x, 0, HERO.z, CHARS[id].col); m.sq.kick(5); } this.hem = null; }
  heroSync() { this.heroSet(this.save.d.char); }
  heroEmote(k) { this.hem = { k, t: 0, d: k === 'win' ? 3.2 : 3 }; }
  menuMode(k) { this.mm = k; this.onStage = k === 'inv' || k === 'shop'; if (k !== 'chars') this.heroSync(); this.ct = 1; }
  menuFrame(dt) {
    const E = this.engine, m = this.heroM, c = E.cam, asp = E.w / E.h, t = U.uTime.value; if (this.thumbs.q.length && (E.fr & 1)) this.thumbs.step(); if (this.onStage) { this.stage.update(dt); E.stageView(dt); return; }
    const k = this.mm, port = asp < 1, V = k === 'chars' ? [4.4, 1.02, port ? 0 : 0.19] : k === 'home' ? [5.1, 1.12, port ? 0 : 0.05] : [7.5, 1.5, 0]; const dist = V[0] * (port ? 1.35 : 1), sw = Math.sin(t * 0.22) * 0.32, cx = HERO.x - Math.cos(sw) * dist, cz = HERO.z + Math.sin(sw) * dist, sn = this.ct; this.ct = 0; const f = sn && !this.cp ? 1 : 1 - Math.exp(-5 * dt); this.cp = true; c.position.x += (cx - c.position.x) * f; c.position.z += (cz - c.position.z) * f; c.position.y += (V[1] + 0.12 + Math.sin(t * 0.4) * 0.05 - c.position.y) * f; c.up.set(0, 1, 0); this.ly = damp(this.ly ?? V[1], V[1] - (port ? 0.42 : 0.12), 5, dt); c.lookAt(HERO.x, this.ly, HERO.z); c.fov = port ? 40 : 34; c.aspect = asp; c.setViewOffset(E.w, E.h, V[2] * E.w * 0.5, 0, E.w, E.h); c.updateProjectionMatrix(); c.updateMatrixWorld();
    m.group.visible = k === 'home' || k === 'chars'; m.et += dt; const e = this.hem; if (e && (e.t += dt) > e.d) this.hem = null; m.update(dt, { x: HERO.x, z: HERO.z, yaw: HERO.yaw, vx: 0, vz: 0, vy: 0, ground: true, pitch: 0, crouch: 0, reload: -1, sw: -1, emote: this.hem ? this.hem.k : 'menu', et: this.hem ? this.hem.t : m.et, face: m.wantFace }); m.group.position.set(HERO.x, HERO.y, HERO.z); m.group.rotation.y = HERO.yaw;
    this.world.zoom = 1.9; this.world.update(dt, c.position, null, c); this.sky.update(dt); this.fx.update(dt); E.world(dt, null);
  }

  // ── partida ──
  play() {
    if (this.starting) return; this.starting = true; this.audio.unlock(); this.audio.ui('go', 0.8); this.audio.voice(this.save.d.char, 'sel'); if (this.save.touch) { try { const p = document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); p?.then?.(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch?.(() => {}); } catch { /* sem tela cheia */ } } else this.input.grab();
    this.menu.wipeDo(() => { try { this.begin(); } finally { this.starting = false; } });
  }
  begin(o = {}) {
    const d = this.save.d, E = this.engine; this.endMatch(); this.end.hide(); this.menu.show(false); this.stage.clear(); if (this.heroM) { this.heroM.gun.dispose(); this.heroM.dispose(); this.heroM = null; this.hk = ''; } trimTextures?.(24); this.fx.clear(); for (const i of [...this.world.crates, ...this.world.barrels]) if (!i.on) this.world.setItem(i, true); else { i.hp = i.t === 'crate' ? 60 : 34; } this.world.zoom = 1; E.cam.clearViewOffset(); this.cp = false; this.aimed = null; this.asT = null;
    const G = (this.G = new Match({ world: this.world, fx: this.fx, audio: this.audio, scene: E.scene, quality: E.q, diff: d.diff, player: { name: d.name, char: d.char, weapon: d.weapon, skins: { ...d.equip } }, ...o })); this.view = G.view = new View(G, E.cam, this.set, E.q); this.hud.start(G, this.view); this.state = 'match'; this.last = 0; this.audio.hot = false; this.audio.muffle(false); this.audio.music('battle'); this.input.start(); if (!this.save.touch && !this.input.lock) this.input.grab(); this.warmT = 0; this.shotW = this.save.d.weapon; this.compile(); return G;
  }
  compile() { const E = this.engine; E.world(0.001, null); try { E.r.compile(this.view.scene, this.view.vc); } catch { /* compila ao usar */ } }
  endMatch() { if (!this.G) return; this.hud.stop(); this.view.dispose(); this.G.dispose(); this.G = this.view = null; this.fx.clear(); }
  toMenu(k = 'home') { this.audio.ui('back'); this.menu.wipeDo(() => { this.pz.hidden = true; this.input.stop(); this.end.hide(); this.endMatch(); this.audio.muffle(false); this.audio.music('menu'); this.stage.clear(); this.state = 'menu'; this.last = 0; this.menu.show(true, k); }); }
  over(r) { const d = this.save.d; this.sv = this.save.finish(r, d.char, d.weapon); this.res = r; this.input.stop(); this.audio.music(null); this.audio.jingle(r.won ? 'win' : 'lose'); this.audio.voice(d.char, r.won ? 'win' : 'die'); this.end.banner(r); this.ovT = 0; }
  toEnd() { this.state = 'busy'; this.menu.wipeDo(() => { const b = [...this.hud.renderBoard(h('div')).children]; this.hud.root.hidden = true; this.end.show(this.res, this.sv, b); this.menu.refresh(); this.state = 'end'; this.last = 0; this.audio.music('menu'); }); }
  control(dt) {
    const I = this.input, G = this.G, a = G.me, s = this.set, v = this.view, W = a.w, C = G.world.col, i = a.in; I.edge(dt); let k = 0.0022 * s.sens * lerp(1, s.adsSens / v.zoomK ** 0.85, a.adsK) || 0.0022 * s.sens; const dead = !a.alive;
    // alvo sob a mira e assistência
    if ((this.aT -= dt) <= 0 && !dead) { this.aT = 0.05; this.aimed = null; this.asT = null; const cp = Math.cos(a.pitch), dx = Math.sin(a.yaw) * cp, dy = Math.sin(a.pitch), dz = Math.cos(a.yaw) * cp; let T = 1e9, bs = 0.13; for (const b of G.actors) if (b.alive && b.team !== a.team) { const q = G.hitActor(b, a.x, a.eye, a.z, dx, dy, dz, Math.min(T, 120)); if (q && C.ray(a.x, a.eye, a.z, dx, dy, dz, q.t, true).t >= q.t - 0.05) { T = q.t; this.aimed = b; } if (s.assist > 0) { const ex = b.x - a.x, ez = b.z - a.z, d = hyp(ex, ez); if (d < 55 && d > 0.6) { const e = Math.hypot(angDiff(a.yaw, Math.atan2(ex, ez)), Math.atan2(b.y + 1.12 - b.crouch * 0.35 - a.eye, d) - a.pitch); if (e < bs && C.clear(a.x, a.eye, a.z, b.x, b.y + 1.1 - b.crouch * 0.35, b.z)) { bs = e; this.asT = b; } } } } } if (dead) this.aimed = this.asT = null; this.hud.aimed = this.aimed; if (this.asT && !this.asT.alive) this.asT = null;
    const t = this.asT, mv = Math.abs(I.dx) + Math.abs(I.dy); if (t) { const d = hyp(t.x - a.x, t.z - a.z), ey = angDiff(a.yaw, Math.atan2(t.x - a.x, t.z - a.z)), ep = Math.atan2(t.y + 1.15 - t.crouch * 0.35 - a.eye, d) - a.pitch, e = Math.hypot(ey, ep), near = sat(1 - e / 0.13); k *= 1 - 0.5 * s.assist * near; if (mv > 0.2 || a.in.fire || I.t.mx || I.t.mz) { const r = s.assist * (2.2 + a.adsK * 2.4) * near * dt; a.yaw += ey * r; a.pitch += ep * r * 0.7; } }
    a.yaw -= I.dx * k; a.pitch = clamp(a.pitch - I.dy * k * (s.invY ? -1 : 1), -1.45, 1.45); I.dx = I.dy = 0; if (a.yaw > 7) a.yaw -= Math.PI * 2; if (a.yaw < -7) a.yaw += Math.PI * 2;
    const [mx, mz] = I.axis(); i.mx = mx; i.mz = mz; i.sprint = I.run; i.crouch = I.crouch; if (I.jump) { if (I.t.crouch) I.onTouch('uncrouch'); else i.jump = true; } i.ads = I.aim || I.t.aim; let fire = I.fire || I.t.fire; if (I.t.fire && !W.auto && a.semi) fire = false; if (s.auto && this.aimed && !dead) fire = W.auto || !a.semi; i.fire = fire && G.state === 'play'; if (I.reload) i.reload = true; if (I.sw >= 0) i.sw = I.sw; if (I.toggleSw) i.sw = 1 - a.cur; if (I.insp) v.inspect(); I.jump = I.reload = I.insp = I.toggleSw = false; I.sw = -1;
  }
  matchFrame(dt) {
    const E = this.engine, G = this.G, v = this.view; if (G.state !== 'over') this.control(dt); G.update(dt); if (!this.G) return; const asp = E.w / E.h, sl = G.state === 'over' && G.overT < 1.3 ? 0.28 : 1; v.update(dt, asp); this.fx.update(dt * sl); this.world.zoom = Math.tan(0.52) / Math.tan((E.cam.fov * Math.PI) / 360); this.world.update(dt, E.cam.position, (o) => G.actors.some((a) => a.alive && hyp(a.x - o.x, a.z - o.z) < 1.4), E.cam); this.sky.update(dt); G.draw(dt * sl, E.cam, E.fr); this.audio.listen(E.cam.position, G.tp ? E.cam.rotation.y - Math.PI : G.me.yaw); this.hud.frame(dt, E.cam); E.world(dt, v);
    if (G.state === 'over') { this.ovT += dt; if (this.res.won && Math.random() < dt * 7) this.fx.confetti(G.me.x + rand(-2, 2), G.me.y + 2.6, G.me.z + rand(-2, 2), 12); if (this.ovT > 4.2) this.toEnd(); }
  }
  loop(t) {
    requestAnimationFrame((q) => this.loop(q)); if (document.hidden || this.busy) { this.last = 0; return; } const cap = this.set.fps; if (!this.last) { this.last = t - 16; } let ms = t - this.last; if (cap && ms < 1000 / cap - 1.6) return; this.last = t; const dt = clamp(ms / 1000, 0.001, 0.05); this.audio.tick(); this.engine.pace(ms, cap); this.save.d.stats.time += 0;
    if (this.state === 'paused') { if (this.dirty) { this.dirty = false; this.engine.world(0.001, this.view); } return; } this.dirty = false; U.uTime.value = (U.uTime.value + dt) % 3600; if (this.state === 'match' || this.state === 'busy') this.G ? this.matchStep(dt) : 0; else if (this.state === 'menu') this.menuFrame(dt); else if (this.state === 'end') { this.stage.update(dt); this.engine.stageView(dt); }
    if (this.audio.ctx?.state === 'running') { this.warm ||= this.audio.warm(CHAR_IDS); if (!this.warmed) this.warmed = this.warm.next().done; }
  }
  matchStep(dt) { this.matchFrame(dt); }
}
const app = new App(); window.toon = app;
app.boot().catch((e) => { console.error(e); const m = document.getElementById('lm'); if (m) { m.textContent = /webgl|context/i.test(e.message) ? 'Este navegador não conseguiu abrir o WebGL 2. Ative a aceleração gráfica e recarregue.' : 'Algo deu errado ao carregar. Recarregue a página.'; document.getElementById('load').classList.add('err'); } });
void vfov; void WEAPONS;
