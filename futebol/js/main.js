// Ponto de entrada: opções, laço de quadros e troca de telas.
import { View, QUALITY, CAMS, CAM_NAME } from './render/view.js';
import { Input, TouchPad, KEYSETS } from './input.js';
import { Sound } from './audio.js';
import { Narrator } from './narr.js';
import { Play } from './ui/play.js';
import { Menu } from './ui/menu.js';
import { load, save, KEYS } from './store.js';
import { applyClubEdits, CLUBS } from './data/clubs.js';
import { DIFF } from './sim/match.js';
import { demoCfg } from './ui/squads.js';
import { $, toast } from './ui/dom.js';

const isTouch = matchMedia('(pointer: coarse)').matches;
const DEF = { vol: 0.7, voz: true, texto: true, drums: true, radar: true, replay: true, autoSet: false, cam: 'tv', q: isTouch ? 'baixa' : 'media', diff: 'normal', half: 3, keys: 'wasd' };

const app = {
  opt: { ...DEF, ...load(KEYS.opt, {}) },
  root: $('#game'),
  ui: $('#ui'),
  isTouch,
  play: null,

  setOpt(k, v) {
    this.opt[k] = v;
    save(KEYS.opt, this.opt);
    if (k === 'vol') this.sound.setVol(v);
    if (k === 'keys') this.input.set = v;
    if (k === 'cam' && this.play) this.play.v.mode = v;
    if (k === 'q') {
      this.view.setQuality(v);
      toast('A qualidade nova vale por inteiro a partir da próxima partida.');
    }
    if (k === 'autoSet' && this.play) this.play.m.cfg.autoSet = v;
  },
  toggleOpt(k, b) {
    this.setOpt(k, !this.opt[k]);
    b.setAttribute('aria-checked', this.opt[k]);
  },
  // Painel de opções, usado no menu e na pausa.
  optHtml(inGame) {
    const o = this.opt;
    const sw = (k, t, d = '') => `<button class="sw" role="switch" data-a="opt" data-v="${k}" aria-checked="${!!o[k]}"><span>${t}${d ? `<small>${d}</small>` : ''}</span><i></i></button>`;
    const sel = (k, t, list) => `<label class="fld"><span>${t}</span><select data-o="${k}">${list.map(([v, n]) => `<option value="${v}" ${String(o[k]) === String(v) ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
    return `<div class="opts">
      <label class="fld"><span>Volume</span><input type="range" min="0" max="1" step="0.05" value="${o.vol}" data-o="vol"></label>
      ${sel('cam', 'Câmera', CAMS.map((c) => [c, CAM_NAME[c]]))}
      ${sel('q', 'Qualidade gráfica', Object.keys(QUALITY).map((k) => [k, QUALITY[k].name]))}
      ${sel('keys', 'Teclado', Object.keys(KEYSETS).map((k) => [k, KEYSETS[k].name]))}
      ${inGame ? '' : sel('diff', 'Dificuldade', Object.keys(DIFF).map((k) => [k, DIFF[k].name])) + sel('half', 'Minutos por tempo', [2, 3, 4, 5, 6, 8, 10].map((v) => [v, v]))}
      ${sw('voz', 'Narração falada', this.narr.hasVoice ? '' : 'Este aparelho não tem voz em português')}
      ${sw('texto', 'Narração escrita')}
      ${sw('drums', 'Bateria da torcida')}
      ${sw('radar', 'Radar')}
      ${sw('replay', 'Replay dos gols')}
      ${sw('autoSet', 'Bolas paradas automáticas')}
    </div>`;
  },

  async startPlay(o) {
    this.stopPlay();
    this.ui.hidden = true;
    this.loading('Preparando o estádio');
    await frame2();
    this.sound.start();
    try {
      this.play = new Play(this, o);
    } finally {
      this.loading(null);
    }
    last = performance.now();
  },
  stopPlay() {
    if (this.play && this.play.hud) this.play.hud.remove();
    this.play = null;
  },
  // Fundo do menu: uma partida automática no estádio de algum clube.
  demo(club, keep) {
    if (keep && this.play && this.play.mode === 'demo') return;
    this.stopPlay();
    this.play = new Play(this, { mode: 'demo', cfg: demoCfg(club), fill: 0.85 });
    this.view.mode = 'tv';
    this.view.camIntro();
    last = performance.now();
  },
  async home() {
    this.ui.hidden = false;
    this.menu.show('home');
    this.loading('Preparando o estádio');
    await frame2();
    this.demo();
    this.loading(null);
  },
  loading(t) {
    $('#load').classList.toggle('off', !t);
    if (t) $('#load-t').textContent = t;
  },
};
window.__app = app;
const frame2 = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));

let last = 0;
let slow = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (document.hidden || !app.play || app.noRender) return;
  // Se o aparelho não acompanha, reduz a resolução aos poucos. A troca acontece
  // antes de desenhar, porque mudar o tamanho apaga o quadro.
  if (slow > 2.5 && (app.view.auto || 1) > 0.55) {
    app.view.auto = (app.view.auto || 1) * 0.85;
    app.view.resize();
    slow = 0;
  }
  app.input.frame();
  app.play.frame(dt);
  slow = dt > 0.028 ? slow + dt : Math.max(0, slow - dt * 0.7);
}

async function boot() {
  applyClubEdits(load(KEYS.edits, {}));
  const F = document.fonts;
  await Promise.all(['700 98px "Barlow Condensed"', '600 19px "Barlow Condensed"', '500 16px "Barlow Condensed"', '400 16px "Barlow"', '600 16px "Barlow"'].map((f) => F.load(f).catch(() => 0)));
  try {
    app.view = new View($('#cena'), QUALITY[app.opt.q] ? app.opt.q : 'media');
  } catch (e) {
    $('#load-t').textContent = 'Este aparelho não abriu o 3D (WebGL). Atualize o navegador ou ative a aceleração gráfica.';
    console.error(e);
    return;
  }
  app.input = new Input();
  app.input.set = KEYSETS[app.opt.keys] ? app.opt.keys : 'wasd';
  app.sound = new Sound(app.opt);
  app.view.onThunder = () => app.sound.event({ type: 'thunder' });
  app.narr = new Narrator(app.opt, () => {});
  if (isTouch || 'ontouchstart' in window) app.touch = new TouchPad(app.root, app.input);
  app.menu = new Menu(app);
  addEventListener('resize', () => app.view.resize());
  addEventListener('pointerdown', () => app.sound.start(), { once: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      app.sound.sleep(true);
      if (app.play && app.play.mode !== 'demo' && !app.play.paused && app.play.state === 'live') app.play.pause();
    } else if (!app.play || !app.play.paused) app.sound.sleep(false);
    last = performance.now();
  });
  await app.home();
  requestAnimationFrame((t) => {
    last = t;
    loop(t);
  });
}
boot();
