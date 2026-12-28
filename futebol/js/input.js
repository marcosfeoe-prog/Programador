// Entrada unificada: teclado, controle (gamepad) e toque.
// step() é chamado uma vez por passo da simulação e devolve o objeto `inp`
// usado por sim/user.js, com a direção já convertida para o mundo.
import { clamp } from './util.js';
import { DT } from './sim/match.js';

const BTN = ['pass', 'shot', 'lob', 'thr', 'sprint', 'skill', 'sw'];
export const KEYSETS = {
  wasd: {
    name: 'WASD + JKLI',
    map: { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyJ: 'pass', KeyK: 'shot', KeyL: 'lob', KeyI: 'thr', ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyE: 'skill', KeyU: 'skill', KeyQ: 'sw', Space: 'sw' },
    labels: { move: 'W A S D', pass: 'J', shot: 'K', lob: 'L', thr: 'I', sprint: 'Shift', skill: 'E', sw: 'Q' },
  },
  setas: {
    name: 'Setas + ASDW',
    map: { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyS: 'pass', KeyD: 'shot', KeyA: 'lob', KeyW: 'thr', KeyE: 'sprint', ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyC: 'skill', KeyF: 'skill', KeyQ: 'sw', Space: 'sw' },
    labels: { move: 'Setas', pass: 'S', shot: 'D', lob: 'A', thr: 'W', sprint: 'Shift', skill: 'F', sw: 'Q' },
  },
};

export class Input {
  constructor() {
    this.keys = new Set();
    this.set = 'wasd';
    this.down = {};
    this.tap = {};
    this.touch = { x: 0, y: 0, sprint: false };
    this.kind = 'ontouchstart' in window || navigator.maxTouchPoints > 0 ? 'toque' : 'teclado';
    this.st = {};
    for (const b of BTN) this.st[b] = { d: false, r: false, h: 0, on: false };
    this.on = {}; // ações de sistema: pause, cam, any
    this.active = false;
    addEventListener('keydown', (e) => this.key(e, true));
    addEventListener('keyup', (e) => this.key(e, false));
    addEventListener('blur', () => this.reset());
    this.padPrev = [];
  }
  reset() {
    this.keys.clear();
    this.down = {};
    this.tap = {};
    this.touch.x = this.touch.y = 0;
    this.touch.sprint = false;
  }
  key(e, on) {
    if (!this.active || e.target.matches?.('input,textarea,select')) return;
    const a = KEYSETS[this.set].map[e.code];
    if (on && !e.repeat) {
      if (e.code === 'Escape' || e.code === 'KeyP') this.fire('pause');
      else if (e.code === 'KeyV' || (e.code === 'KeyC' && this.set === 'wasd')) this.fire('cam');
      else if (e.code === 'Enter' || a) this.fire('any');
    }
    if (!a) return;
    e.preventDefault();
    if (e.repeat) return;
    this.kind = 'teclado';
    if (on) this.keys.add(a);
    else this.keys.delete(a);
    if (BTN.includes(a)) this.press(a, on);
  }
  fire(n) {
    if (this.on[n]) this.on[n]();
  }
  press(b, on) {
    if (on) {
      this.down[b] = true;
      this.tap[b] = true;
    } else this.down[b] = false;
  }

  pad() {
    const g = navigator.getGamepads ? [...navigator.getGamepads()].find((p) => p && p.connected) : null;
    if (!g) return null;
    const map = { 0: 'pass', 1: 'shot', 2: 'lob', 3: 'thr', 4: 'sw', 5: 'sprint', 7: 'sprint' };
    g.buttons.forEach((b, i) => {
      const was = this.padPrev[i];
      if (b.pressed === was) return;
      this.padPrev[i] = b.pressed;
      if (b.pressed) {
        this.kind = 'controle';
        if (i === 9) this.fire('pause');
        else if (i === 8) this.fire('cam');
        else if (i < 4) this.fire('any');
      }
      if (map[i]) this.press(map[i], b.pressed);
    });
    let x = g.axes[0] || 0;
    let y = -(g.axes[1] || 0);
    if (g.buttons[14] && g.buttons[14].pressed) x = -1;
    if (g.buttons[15] && g.buttons[15].pressed) x = 1;
    if (g.buttons[12] && g.buttons[12].pressed) y = 1;
    if (g.buttons[13] && g.buttons[13].pressed) y = -1;
    const rs = Math.hypot(g.axes[2] || 0, g.axes[3] || 0) > 0.7;
    if (rs && !this.rsPrev) this.press('skill', true);
    if (!rs && this.rsPrev) this.press('skill', false);
    this.rsPrev = rs;
    return Math.hypot(x, y) > 0.18 ? { x, y } : null;
  }

  // Direção na tela: x para a direita, y para cima.
  stick() {
    const k = this.keys;
    let x = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0);
    let y = (k.has('up') ? 1 : 0) - (k.has('down') ? 1 : 0);
    if (x && y) {
      x *= 0.7071;
      y *= 0.7071;
    }
    if (!x && !y && this.ps) {
      x = this.ps.x;
      y = this.ps.y;
    }
    if (!x && !y) {
      x = this.touch.x;
      y = this.touch.y;
    }
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    return { x, y };
  }
  frame() {
    this.ps = this.active ? this.pad() : null;
  }

  // yaw: direção "para cima" da tela no mundo
  step(yaw) {
    const s = this.stick();
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const o = this.inp || (this.inp = {});
    o.x = -fz * s.x + fx * s.y;
    o.z = fx * s.x + fz * s.y;
    o.rx = clamp(s.x, -1, 1);
    o.ry = clamp(s.y, -1, 1);
    for (const b of BTN) {
      const q = this.st[b];
      const now = !!(this.down[b] || this.tap[b]);
      this.tap[b] = false;
      q.d = now && !q.on;
      q.r = !now && q.on;
      if (q.d) q.h = 0;
      if (now) q.h += DT;
      else if (!q.r) q.h = 0;
      q.on = now;
      o[b] = q;
    }
    o.sprintOn = this.st.sprint.on || this.touch.sprint;
    return { x: o.x, z: o.z, rx: o.rx, ry: o.ry, sprint: o.sprintOn, pass: o.pass, shot: o.shot, lob: o.lob, thr: o.thr, skill: o.skill.d, sw: o.sw.d };
  }
}

// Controles na tela para celular: alavanca flutuante e cinco botões.
export class TouchPad {
  constructor(root, input) {
    this.input = input;
    this.el = document.createElement('div');
    this.el.className = 'touch';
    this.el.innerHTML = `
      <div class="t-zone" data-z></div>
      <div class="t-stick"><i></i></div>
      <div class="t-btns">
        <button class="t-b t-shot" data-b="shot"><span>Chute</span></button>
        <button class="t-b t-pass" data-b="pass"><span>Passe</span></button>
        <button class="t-b t-thr" data-b="thr"><span>Enfiada</span></button>
        <button class="t-b t-lob" data-b="lob"><span>Lançar</span></button>
        <button class="t-b t-skill" data-b="skill"><span>Drible</span></button>
      </div>`;
    root.append(this.el);
    this.stick = this.el.querySelector('.t-stick');
    this.knob = this.stick.firstElementChild;
    this.id = null;
    const z = this.el.querySelector('[data-z]');
    z.addEventListener('pointerdown', (e) => {
      if (this.id !== null) return;
      this.id = e.pointerId;
      z.setPointerCapture(e.pointerId);
      const r = this.el.getBoundingClientRect();
      this.cx = clamp(e.clientX - r.left, 62, r.width * 0.5);
      this.cy = clamp(e.clientY - r.top, 62, r.height - 62);
      this.stick.style.transform = `translate(${this.cx}px,${this.cy}px)`;
      this.stick.classList.add('on');
      this.input.kind = 'toque';
      this.move(e);
    });
    z.addEventListener('pointermove', (e) => e.pointerId === this.id && this.move(e));
    const up = (e) => {
      if (e.pointerId !== this.id) return;
      this.id = null;
      const t = this.input.touch;
      t.x = t.y = 0;
      t.sprint = false;
      this.stick.classList.remove('on', 'run');
      this.knob.style.transform = '';
    };
    z.addEventListener('pointerup', up);
    z.addEventListener('pointercancel', up);
    for (const b of this.el.querySelectorAll('[data-b]')) {
      const n = b.dataset.b;
      const off = () => {
        b.classList.remove('on');
        this.input.press(n, false);
      };
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        b.classList.add('on');
        this.input.kind = 'toque';
        this.input.press(n, true);
        this.input.fire('any');
      });
      b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    this.lab = '';
  }
  move(e) {
    const r = this.el.getBoundingClientRect();
    let x = e.clientX - r.left - this.cx;
    let y = e.clientY - r.top - this.cy;
    const l = Math.hypot(x, y);
    const M = 46;
    // Empurrar a alavanca até a borda faz correr.
    const run = l > M * 1.12;
    if (l > M) {
      x *= M / l;
      y *= M / l;
    }
    const t = this.input.touch;
    t.x = l < 7 ? 0 : x / M;
    t.y = l < 7 ? 0 : -y / M;
    t.sprint = run;
    this.stick.classList.toggle('run', run);
    this.knob.style.transform = `translate(${x}px,${y}px)`;
  }
  // Muda os rótulos conforme a situação do jogo.
  mode(k) {
    if (k === this.lab) return;
    this.lab = k;
    const L = {
      ataque: ['Chute', 'Passe', 'Enfiada', 'Lançar', 'Drible'],
      defesa: ['Bote', 'Trocar', 'Pressão', 'Carrinho', ''],
      gol: ['Bater', 'Tocar', '', 'Lançar', ''],
      parada: ['Lançar', 'Tocar', '', '', ''],
      goleiro: ['', '', '', '', ''],
    }[k];
    ['shot', 'pass', 'thr', 'lob', 'skill'].forEach((b, i) => {
      const el = this.el.querySelector(`[data-b=${b}]`);
      el.firstElementChild.textContent = L[i];
      el.classList.toggle('off', !L[i]);
    });
  }
  show(v) {
    this.el.classList.toggle('show', v);
    if (!v) this.input.reset();
  }
}
