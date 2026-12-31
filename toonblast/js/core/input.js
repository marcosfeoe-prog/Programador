// Teclado, mouse (com trava de ponteiro ou arrasto) e toque multiponto.
import { clamp } from './util.js';

export class Input {
  constructor(el, save) {
    this.el = el; this.save = save; this.keys = new Set(); this.dx = this.dy = 0; this.fire = this.aim = this.lock = false; this.jump = this.reload = this.insp = this.tab = false; this.sw = -1; this.toggleSw = false; this.on = false; this.touch = save.touch; this.t = { mx: 0, mz: 0, fire: false, aim: false, crouch: false, run: false }; this.pt = new Map(); this.onPause = () => {}; this.onTouch = () => {}; this.noLock = false;
    addEventListener('keydown', (e) => this.key(e, true)); addEventListener('keyup', (e) => this.key(e, false)); addEventListener('blur', () => this.clear());
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('mousedown', (e) => { if (!this.on || this.isTouchy(e)) return; if (!this.lock && !this.noLock) { this.grab(); if (document.pointerLockElement !== el) { this.drag = true; } } if (e.button === 0) this.fire = true; if (e.button === 2) this.aim = true; if (e.button === 1) { this.toggleSw = true; e.preventDefault(); } });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.fire = false; if (e.button === 2) this.aim = false; this.drag = false; });
    addEventListener('mousemove', (e) => { if (!this.on || this.isTouchy(e)) return; this.px = e.clientX / innerWidth; this.py = e.clientY / innerHeight; if (this.lock || this.noLock) { const m = 220; this.dx += clamp(e.movementX || 0, -m, m); this.dy += clamp(e.movementY || 0, -m, m); } });
    addEventListener('wheel', (e) => { if (this.on && Math.abs(e.deltaY) > 4 && performance.now() - (this.wt || 0) > 220) { this.wt = performance.now(); this.toggleSw = true; } }, { passive: true });
    document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === el; if (this.lock && !l && this.on) this.onPause(); this.lock = l; if (l) { this.had = true; this.noLock = false; } });
    document.addEventListener('pointerlockerror', () => this.refused());
  }
  isTouchy(e) { return e.sourceCapabilities?.firesTouchEvents; }
  // Sem trava de ponteiro (navegador recusou), o mouse solto continua girando a câmera.
  grab() { if (this.touch) return; try { const p = this.el.requestPointerLock?.(); if (p?.catch) p.catch(() => this.refused()); if (!this.el.requestPointerLock) this.noLock = true; } catch { this.refused(); } }
  // logo após o Esc o navegador recusa por ~1 s: aí basta clicar de novo
  refused() { if (!this.had) this.noLock = true; }
  free() { try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* sem suporte */ } this.lock = false; }
  // sem trava: encostar o cursor na borda continua girando
  edge(dt) { if (!this.noLock || this.lock || this.touch || this.px === undefined) return; const f = (v) => (v < 0.05 ? v / 0.05 - 1 : v > 0.95 ? (v - 0.95) / 0.05 : 0); this.dx += f(this.px) * 1100 * dt; this.dy += f(this.py) * 500 * dt; }
  start() { this.on = true; this.clear(); }
  stop() { this.on = false; this.clear(); this.free(); }
  clear() { this.keys.clear(); this.fire = this.aim = this.tab = this.jump = this.reload = this.insp = this.toggleSw = false; this.dx = this.dy = 0; this.sw = -1; Object.assign(this.t, { mx: 0, mz: 0, fire: false, aim: false, crouch: false, run: false }); this.pt.clear(); this.onTouch('clear'); }
  key(e, dn) {
    if (e.target?.tagName === 'INPUT') return; const c = e.code; if (this.on && (c === 'Tab' || c === 'Space' || c.startsWith('Arrow') || ((e.ctrlKey || c.startsWith('Control')) && c !== 'KeyR'))) e.preventDefault(); if (dn && c === 'Escape' && this.on) { this.onPause(); return; } if (!this.on) return;
    if (dn && !e.repeat) { if (c === 'Space') this.jump = true; if (c === 'KeyR') this.reload = true; if (c === 'KeyF') this.insp = true; if (c === 'Digit1' || c === 'Numpad1') this.sw = 0; if (c === 'Digit2' || c === 'Numpad2') this.sw = 1; if (c === 'KeyQ') this.toggleSw = true; if (c === 'KeyP') this.onPause(); }
    if (c === 'Tab') this.tab = dn; dn ? this.keys.add(c) : this.keys.delete(c);
  }
  axis() { const k = (a) => (this.keys.has(a) ? 1 : 0); let x = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'), z = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown'); if (this.t.mx || this.t.mz) { x = this.t.mx; z = this.t.mz; } return [clamp(x, -1, 1), clamp(z, -1, 1)]; }
  get run() { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.t.run; }
  get crouch() { return this.keys.has('ControlLeft') || this.keys.has('ControlRight') || this.keys.has('KeyC') || this.t.crouch; }

  // ── controles de toque: ui = {pad, knob, look, btns:{fire,aim,reload,jump,crouch,run,swap,insp,pause}}
  bind(ui) {
    const T = this.t, P = this.pt, S = this.save; const flash = (b, on) => b.classList.toggle('on', on);
    const mv = (e, p) => { const r = p.r; let x = (e.clientX - p.x) / r, y = (e.clientY - p.y) / r; const l = Math.hypot(x, y), m = Math.min(1, l); if (l > 1) { x /= l; y /= l; } ui.knob.style.transform = `translate(${x * r * 0.7}px,${y * r * 0.7}px)`; const dz = 0.14, k = m < dz ? 0 : (m - dz) / (1 - dz) / (m || 1); T.mx = x * (l > 1 ? 1 : k); T.mz = -y * (l > 1 ? 1 : k); const run = m > 0.93 && T.mz > 0.72 && l > 1.25; T.run = run || p.runBtn || this.runT; ui.pad.classList.toggle('run', T.run && T.mz > 0.35); };
    ui.padZone.addEventListener('pointerdown', (e) => { if (!this.on || e.pointerType === 'mouse' || [...P.values()].some((p) => p.k === 'pad')) return; e.preventDefault(); ui.padZone.setPointerCapture?.(e.pointerId); const b = ui.pad.offsetWidth / 2, z = ui.padZone.getBoundingClientRect(); const cx = clamp(e.clientX, z.left + b * 0.8, z.right - b * 0.4), cy = clamp(e.clientY, z.top + b, z.bottom - b * 0.7); ui.pad.style.left = cx - z.left - b + 'px'; ui.pad.style.top = cy - z.top - b + 'px'; ui.pad.style.bottom = 'auto'; ui.pad.classList.add('live'); const p = { k: 'pad', x: cx, y: cy, r: b * 0.92 }; P.set(e.pointerId, p); mv(e, p); });
    const lk = (el, extra) => { el.addEventListener('pointerdown', (e) => { if (!this.on || e.pointerType === 'mouse') return; e.preventDefault(); el.setPointerCapture?.(e.pointerId); P.set(e.pointerId, { k: 'look', x: e.clientX, y: e.clientY, el, extra }); extra?.(true); }); };
    lk(ui.look);
    const hold = (n, f) => { const b = ui.btns[n]; lk(b, (on) => { flash(b, on); f(on); }); };
    hold('fire', (on) => { T.fire = on; }); if (ui.btns.fire2) hold('fire2', (on) => { T.fire = on; });
    const tap = (n, f) => { const b = ui.btns[n]; b.addEventListener('pointerdown', (e) => { if (!this.on || e.pointerType === 'mouse') return; e.preventDefault(); e.stopPropagation(); flash(b, true); f(b); setTimeout(() => flash(b, false), 110); }); };
    tap('aim', () => { T.aim = !T.aim; ui.btns.aim.classList.toggle('sel', T.aim); }); tap('reload', () => { this.reload = true; }); lk(ui.btns.jump, (on) => { flash(ui.btns.jump, on); if (on) this.jump = true; }); tap('crouch', () => { T.crouch = !T.crouch; ui.btns.crouch.classList.toggle('sel', T.crouch); }); tap('run', () => { this.runT = !this.runT; T.run = this.runT; ui.btns.run.classList.toggle('sel', this.runT); }); tap('swap', () => { this.toggleSw = true; }); tap('insp', () => { this.insp = true; });
    ui.btns.pause.addEventListener('click', () => this.on && this.onPause()); const tb = ui.btns.board; tb.addEventListener('pointerdown', (e) => { e.preventDefault(); this.tab = true; }); for (const q of ['pointerup', 'pointercancel', 'pointerleave']) tb.addEventListener(q, () => { this.tab = false; });
    const end = (e) => { const p = P.get(e.pointerId); if (!p) return; P.delete(e.pointerId); if (p.k === 'pad') { T.mx = T.mz = 0; if (!this.runT) T.run = false; ui.knob.style.transform = ''; ui.pad.style.left = ui.pad.style.top = ui.pad.style.bottom = ''; ui.pad.classList.remove('live', 'run'); } else p.extra?.(false); };
    addEventListener('pointermove', (e) => { const p = P.get(e.pointerId); if (!p) return; if (p.k === 'pad') { mv(e, p); return; } const k = (2.1 * S.d.set.tsens) / S.d.set.sens; this.dx += (e.clientX - p.x) * k; this.dy += (e.clientY - p.y) * k; p.x = e.clientX; p.y = e.clientY; }); addEventListener('pointerup', end); addEventListener('pointercancel', end);
    this.onTouch = (k) => { if (k === 'clear') { ui.knob.style.transform = ''; ui.pad.style.left = ui.pad.style.top = ui.pad.style.bottom = ''; ui.pad.classList.remove('live', 'run'); this.runT = false; for (const b of Object.values(ui.btns)) b.classList.remove('on', 'sel'); } if (k === 'uncrouch') { T.crouch = false; ui.btns.crouch.classList.remove('sel'); } if (k === 'unaim') { T.aim = false; ui.btns.aim.classList.remove('sel'); } };
  }
}
