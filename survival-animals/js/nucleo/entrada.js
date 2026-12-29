// Entrada unificada: teclado + mouse, toque com multitoque (analógico, câmera, pinça e botões).
import { clamp } from './util.js';

export class Entrada {
  constructor(tela, ui) {
    this.tela = tela; this.ui = ui; this.t = new Set(); this.ativo = false; this.mx = this.my = 0; this.camX = this.camY = 0; this.zoom = 0; this.botoes = { correr: false, mergulhar: false, subir: false }; this.acoes = {}; this.sens = 1; this.inverterY = false; this.toque = false;
    this.joy = { id: null, x: 0, y: 0, ox: 0, oy: 0 }; this.dedos = new Map(); this.#teclado(); this.#ponteiro(); this.#botoes();
    addEventListener('blur', () => this.solta()); document.addEventListener('visibilitychange', () => document.hidden && this.solta());
  }
  solta() { this.t.clear(); for (const k in this.botoes) this.botoes[k] = false; this.dedos.clear(); this.#soltaJoy(); this.ui.querySelectorAll('.botao-acao.on').forEach((b) => b.classList.remove('on')); }
  #acao(n, ...a) { this.acoes[n]?.(...a); }
  #teclado() {
    addEventListener('keydown', (ev) => {
      if (ev.target.matches?.('input,select,textarea') && ev.code !== 'Escape') return;
      const c = ev.code; if (this.ativo && (ev.ctrlKey || ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(c))) ev.preventDefault();
      if (ev.repeat) return; if (c === 'Escape' || c === 'KeyP') return this.#acao('pausa'); if (!this.ativo) return;
      this.t.add(c); if (this.soCamera) return; if (c === 'KeyC') this.#acao('camera'); else if (c === 'KeyH') this.#acao('interface'); else if (c === 'KeyF') this.#acao('morder'); else if (c === 'KeyM' || c === 'Tab') this.#acao('mapa'); else if (c === 'KeyJ') this.#acao('missoes'); else if (c === 'KeyR') this.#acao('rugir'); else if (c === 'KeyN') this.#acao('visao'); else if (c === 'KeyG') this.#acao('acao'); else if (c === 'KeyV') this.#acao('garra'); else if (c === 'KeyB') this.#acao('ordem'); else if (c === 'KeyT') this.#acao('gesto'); else if (/^Digit[1-9]$/.test(c)) this.#acao('numero', +c[5]);
    });
    addEventListener('keyup', (ev) => { this.t.delete(ev.code); if (ev.code.startsWith('Shift')) { this.t.delete('ShiftLeft'); this.t.delete('ShiftRight'); } });
  }
  #ponteiro() {
    const el = this.tela, trava = () => document.pointerLockElement === el; let arr = null;
    el.addEventListener('contextmenu', (e) => (e.cancelable && e.preventDefault()));
    el.addEventListener('pointerdown', (e) => {
      if (!this.ativo) return;
      if (e.pointerType === 'mouse') { this.#modo(false); if (trava()) { if (e.button === 0) this.#acao('morder'); return; } arr = { x: e.clientX, y: e.clientY, m: 0, b: e.button }; try { el.setPointerCapture(e.pointerId); } catch {} if (e.button === 0 && !this.soCamera) { try { const p = el.requestPointerLock?.(); p?.catch?.(() => {}); } catch {} } return; }
      (e.cancelable && e.preventDefault()); this.#modo(true); try { el.setPointerCapture(e.pointerId); } catch {}
      const W = innerWidth, H = innerHeight; if (!this.soCamera && this.joy.id === null && e.clientX < W * 0.42 && e.clientY > H * 0.28) { this.#pegaJoy(e); return; }
      this.dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    const mv = (e) => {
      if (!this.ativo) return;
      if (e.pointerType === 'mouse') { if (trava()) { this.camX += e.movementX * 0.0024; this.camY += e.movementY * 0.0022; } else if (arr) { const dx = e.clientX - arr.x, dy = e.clientY - arr.y; arr.x = e.clientX; arr.y = e.clientY; arr.m += Math.abs(dx) + Math.abs(dy); this.camX += dx * 0.0052; this.camY += dy * 0.0046; } return; }
      if (e.pointerId === this.joy.id) { this.#moveJoy(e); return; }
      const d = this.dedos.get(e.pointerId); if (!d) return; const n = this.dedos.size;
      if (n >= 2) { const outro = [...this.dedos.entries()].find(([k]) => k !== e.pointerId)[1], a = Math.hypot(d.x - outro.x, d.y - outro.y), b = Math.hypot(e.clientX - outro.x, e.clientY - outro.y); this.zoom += (a - b) * 0.011; this.camX += (e.clientX - d.x) * 0.0028; this.camY += (e.clientY - d.y) * 0.0024; } else { const k = 3.4 / Math.max(420, Math.min(innerWidth, innerHeight * 2)); this.camX += (e.clientX - d.x) * k * 1.35; this.camY += (e.clientY - d.y) * k * 1.15; }
      d.x = e.clientX; d.y = e.clientY;
    };
    el.addEventListener('pointermove', mv);
    const up = (e) => { if (e.pointerType === 'mouse') { if (arr && arr.m < 6 && arr.b === 0 && !trava() && this.ativo && !this.soCamera) this.#acao('morder'); arr = null; return; } if (e.pointerId === this.joy.id) this.#soltaJoy(); this.dedos.delete(e.pointerId); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', (e) => { if (e.pointerType !== 'mouse') up(e); });
    el.addEventListener('wheel', (e) => { if (this.ativo) { (e.cancelable && e.preventDefault()); this.zoom += clamp(e.deltaY, -120, 120) * 0.006; } }, { passive: false });
    document.addEventListener('pointerlockchange', () => { this._travou && !trava() && this.ativo && this.#acao('destravou'); this._travou = trava(); });
    for (const n of ['touchstart', 'touchmove', 'gesturestart']) document.addEventListener(n, (e) => { if (this.ativo && !e.target.closest?.('.painel, .redondo, #missao, .modal, #criar button, .criar-rola')) (e.cancelable && e.preventDefault()); }, { passive: false });
  }
  #modo(t) { if (t !== this.toque) { this.toque = t; document.body.classList.toggle('toque', t); } }
  #pegaJoy(e) { const j = this.joy, b = this.ui.querySelector('#analogico'), r = b.getBoundingClientRect(); j.id = e.pointerId; const cx = r.left + r.width / 2, cy = r.top + r.height / 2; j.R = r.width * 0.36; const perto = Math.hypot(e.clientX - cx, e.clientY - cy) < r.width * 0.75; j.ox = perto ? cx : e.clientX; j.oy = perto ? cy : e.clientY; b.style.translate = `${j.ox - cx}px ${j.oy - cy}px`; b.classList.add('on'); this.#moveJoy(e); }
  #moveJoy(e) { const j = this.joy; let dx = (e.clientX - j.ox) / j.R, dy = (e.clientY - j.oy) / j.R; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } const z = 0.12, m = Math.min(l, 1), k = m < z ? 0 : (m - z) / (1 - z) / m; j.x = dx * k; j.y = -dy * k; this.ui.querySelector('#analogico i').style.transform = `translate(${dx * j.R}px,${dy * j.R}px)`; }
  #soltaJoy() { const j = this.joy; j.id = null; j.x = j.y = 0; const b = this.ui.querySelector('#analogico'); if (b) { b.classList.remove('on'); b.style.translate = ''; b.querySelector('i').style.transform = ''; } }
  #botoes() {
    this.ui.querySelectorAll('.botao-acao').forEach((b) => {
      const a = b.dataset.acao; const on = (e) => { (e.cancelable && e.preventDefault()); e.stopPropagation(); if (!this.ativo) return; this.#modo(e.pointerType !== 'mouse'); try { b.setPointerCapture(e.pointerId); } catch {} b.classList.add('on'); try { navigator.vibrate?.(8); } catch {} if (a in this.botoes) { if (a === 'correr' && b.dataset.trava) this.botoes.correr = !this.botoes.correr; else this.botoes[a] = true; } else this.#acao(a); };
      const off = (e) => { (e.cancelable && e.preventDefault()); e.stopPropagation(); b.classList.remove('on'); if (a in this.botoes) this.botoes[a] = false; };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off); b.addEventListener('contextmenu', (e) => (e.cancelable && e.preventDefault()));
    });
  }
  /** estado do quadro atual */
  le() {
    const t = this.t, k = (...c) => c.some((x) => t.has(x)); let mx = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0), my = (k('KeyW', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0); const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
    if (this.joy.id !== null) { mx = this.joy.x; my = this.joy.y; } const b = this.botoes;
    const r = { mx, my, correr: b.correr || k('ShiftLeft', 'ShiftRight'), mergulhar: b.mergulhar || k('ControlLeft', 'ControlRight', 'KeyQ'), subir: b.subir || k('Space', 'KeyE'), dx: this.camX * this.sens, dy: this.camY * this.sens * (this.inverterY ? -1 : 1), zoom: this.zoom }; this.camX = this.camY = this.zoom = 0; return r;
  }
}
