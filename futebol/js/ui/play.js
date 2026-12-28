// Controla uma partida na tela: passos fixos, câmera, narração, placar,
// intervalos, pênaltis, substituições e o relatório final.
import { clamp, hyp } from '../util.js';
import { Match, DT } from '../sim/match.js';
import { F } from '../sim/ball.js';
import { userSetPiece, power } from '../sim/user.js';
import { FORM_KEYS, FORMATIONS, MENT_NAME } from '../sim/tactics.js';
import { WEATHER } from '../sim/env.js';
import { effOverall } from '../data/players.js';
import { CAMS, CAM_NAME, shirtName } from '../render/view.js';
import { KEYSETS } from '../input.js';
import { el, $, acts, esc, toast, crest, ask } from './dom.js';
import { icon } from './icons.js';

const HOURS = { 11: '11h', 16: '16h', 18.5: '18h30', 21.5: '21h30' };
export const hourName = (h) => HOURS[h] || `${h}h`;
const bestInk = (c) => {
  const v = parseInt(c.slice(1), 16);
  return ((v >> 16) * 0.299 + ((v >> 8) & 255) * 0.587 + (v & 255) * 0.114) > 140 ? '#14201a' : '#ffffff';
};

export class Play {
  // o: { cfg, title, sub, mode ('jogo'|'penaltis'|'treino'|'demo'), onEnd(result), onQuit, quitText }
  constructor(app, o) {
    this.app = app;
    this.o = o;
    this.v = app.view;
    this.mode = o.mode || 'jogo';
    this.m = new Match(o.cfg);
    this.acc = 0;
    this.state = 'intro';
    this.queue = [];
    this.paused = false;
    this.fill = o.fill === undefined ? 0.85 : o.fill;
    this.v.load(this.m, { venue: o.venue, fill: this.fill });
    this.v.mode = app.opt.cam;
    if (this.mode === 'demo') {
      this.m.start();
      this.state = 'live';
      this.v.stadium.exT = [0.15, 0.1];
      return;
    }
    app.sound.scene(this.m.env, this.fill);
    this.build();
    if (this.mode !== 'jogo') this.v.camFree();
    if (this.mode === 'jogo') this.intro();
    else if (this.mode === 'penaltis') {
      this.m.phase = 'break';
      this.m.next = { half: 5, min: 120 };
      this.m.resume();
      this.state = 'live';
      this.hint('Mire com o direcional e segure <b>chute</b>. Na defesa, escolha o canto antes da batida.', 6);
    } else this.training();
  }

  // ---------- estrutura do HUD ----------
  build() {
    const m = this.m;
    const [A, B] = m.teams;
    const row = (T, i) => `<span class="sb-t"><i style="background:linear-gradient(90deg,${T.kit[0]} 66%,${T.kit[1]} 66%)"></i><b>${T.club.abbr}</b><em data-s="${i}">0</em></span>`;
    this.hud = el(`<div class="hud">
      <div class="sb"><div class="sb-m">${row(A, 0)}${row(B, 1)}<span class="sb-c"><b data-clk>00:00</b></span></div><div class="sb-x" data-x></div><div class="sb-p" data-pens hidden></div></div>
      <div class="hud-btns"><button class="ib" data-a="cam" aria-label="Trocar câmera">${icon('camera')}</button><button class="ib" data-a="pause" aria-label="Pausar">${icon('pausa')}</button></div>
      <div class="ticker" data-tick></div>
      <div class="banner" data-ban></div>
      <div class="hint" data-hint></div>
      <canvas class="radar" width="240" height="160" data-radar></canvas>
      <div class="pbar" data-pb><div class="pb-n"><b data-num></b><span data-nam></span></div><div class="pb-s"><i data-st></i></div><div class="pb-p"><i data-pw></i></div></div>
      <div class="train" data-train hidden></div>
      <button class="skip" data-a="skip" hidden>Pular</button>
      <div class="lay" data-lay hidden></div>
    </div>`);
    this.app.root.append(this.hud);
    const q = (s) => $(`[data-${s}]`, this.hud);
    this.d = { clk: q('clk'), x: q('x'), pens: q('pens'), tick: q('tick'), ban: q('ban'), hint: q('hint'), radar: q('radar'), pb: q('pb'), num: q('num'), nam: q('nam'), st: q('st'), pw: q('pw'), lay: q('lay'), s: this.hud.querySelectorAll('[data-s]'), skip: $('.skip', this.hud), train: q('train') };
    this.rg = this.d.radar.getContext('2d');
    acts(this.hud, {
      cam: () => this.nextCam(),
      pause: () => this.pause(),
      skip: () => this.skip(),
      go: () => this.go(),
      cont: () => this.cont(),
      tab: (v) => this.pauseTab(v),
      quit: () => this.quit(),
      form: (v) => this.setForm(v),
      ment: (v) => this.setMent(Number(v)),
      out: (v) => this.pickOut(Number(v)),
      in: (v) => this.pickIn(Number(v)),
      opt: (v, b) => this.app.toggleOpt(v, b),
      tr: (v) => this.trainSet(v),
      detail: (v) => this.reportTab(v),
    });
    this.d.lay.addEventListener('change', (e) => {
      if (e.target.dataset.o) this.app.setOpt(e.target.dataset.o, e.target.type === 'range' ? Number(e.target.value) : e.target.value);
    });
    const inp = this.app.input;
    inp.active = true;
    inp.on = { pause: () => this.pause(), cam: () => this.nextCam(), any: () => this.any() };
    this.narr = this.app.narr;
    this.narr.show = (t, p) => this.ticker(t, p);
  }

  // ---------- fases ----------
  intro() {
    const m = this.m;
    this.state = 'intro';
    this.v.camIntro();
    const e = m.env;
    const w = WEATHER[e.k];
    const line = (T) => `<ol class="xi">${T.pl.map((p) => `<li><b>${p.rec.num}</b><span>${esc(p.rec.n)}</span><em>${p.pos}</em></li>`).join('')}</ol>`;
    const S = (this.o.venue || m.teams[0].club).stadium;
    this.lay(`<div class="card intro">
      <p class="eyebrow">${esc(this.o.title || 'Amistoso')}</p>
      <div class="vs">${m.teams.map((T) => `<div class="vs-t">${crest(T.club, 54)}<h2>${esc(T.club.name)}</h2><span>${T.form}</span></div>`).join('<i>×</i>')}</div>
      <p class="cond">${icon(w.icon, 18)} ${w.name}, ${Math.round(e.temp)} °C, vento ${Math.round(e.wind * 3.6)} km/h <span>${esc(S)}, ${hourName(e.hour)}</span></p>
      <div class="xis">${m.teams.map(line).join('')}</div>
      <div class="stk"><button class="btn pri big" data-a="go">Começar</button></div>
    </div>`);
  }
  go() {
    if (this.state !== 'intro') return;
    this.app.sound.start();
    this.app.sound.scene(this.m.env, this.fill);
    this.lay('');
    this.v.camFree();
    this.m.start();
    this.state = 'live';
    const m = this.m;
    this.narr.line('start', { h: m.teams[0].club.name, a: m.teams[1].club.name, st: (this.o.venue || m.teams[0].club).stadium }, -99);
    this.sceneTip();
  }
  sceneTip() {
    if (this.app.input.kind === 'toque') return this.hint('Alavanca até a borda para <b>correr</b>. Segure os botões para mais força.', 6);
    const L = KEYSETS[this.app.input.set].labels;
    this.hint(`<b>${L.move}</b> mover &nbsp; <b>${L.pass}</b> passe &nbsp; <b>${L.shot}</b> chute &nbsp; <b>${L.thr}</b> enfiada &nbsp; <b>${L.lob}</b> lançar &nbsp; <b>${L.sprint}</b> correr &nbsp; <b>${L.sw}</b> trocar`, 9);
  }
  any() {
    if (this.state === 'intro') this.go();
    else if (this.state === 'goal') this.skip();
    else if (this.state === 'break' && this.stT > 0.8) this.cont();
  }

  event(e) {
    const m = this.m;
    this.v.onEvent(e);
    if (this.mode === 'demo') return;
    this.app.sound.event(e);
    this.narr.event(e, m);
    switch (e.type) {
      case 'goal': {
        this.d.s.forEach((s, i) => (s.textContent = m.score[i]));
        this.v.goalX = m.ball.x;
        this.v.markReplay();
        this.state = 'goal';
        this.hintT = 0.01;
        this.stT = 0;
        this.gp = 0;
        const T = m.teams[e.team];
        this.banner('goal', `<b>GOL</b><span>${esc(T.club.name)}</span><em>${esc(shirtName(e.p.rec.n))}${e.own ? ' (contra)' : ''}, ${e.min}'</em>`, 4.5, T.kit[0]);
        break;
      }
      case 'card':
        if (e.red || !e.second) this.banner('card', `<i class="${e.red ? 'red' : 'yel'}"></i><b>${esc(e.p.rec.n)}</b><em>${m.teams[e.p.team].club.name}</em>`, 3);
        break;
      case 'sub':
        this.banner('sub', `${icon('troca')}<b>${esc(shirtName(e.in.n))}</b><em>sai ${esc(shirtName(e.out.n))}, ${m.teams[e.team].club.name}</em>`, 3);
        break;
      case 'injury':
        this.banner('sub', `${icon('lesao')}<b>${esc(shirtName(e.p.rec.n))}</b><em>lesionado</em>`, 3);
        if (m.teams[e.p.team].user && !m.cfg.autoSub) this.hint('Seu jogador se machucou. Pause para substituir.', 5);
        break;
      case 'offside':
        this.banner('sub', `<b>Impedimento</b><em>${esc(shirtName(e.p.rec.n))}</em>`, 2);
        break;
      case 'penalty':
        this.banner('goal', `<b>PÊNALTI</b><span>${esc(m.teams[e.team].club.name)}</span>`, 2.6, m.teams[e.team].kit[0]);
        break;
      case 'added':
        this.d.x.textContent = `+${e.n}`;
        break;
      case 'break':
        this.state = 'break';
        this.stT = 0;
        this.v.camIntro();
        this.breakPanel(e.title);
        break;
      case 'end':
        this.state = 'end';
        this.stT = 0;
        break;
      case 'pen':
        this.drawPens();
        this.banner('sub', `<b>${e.ok ? 'Gol' : 'Perdeu'}</b><em>${esc(shirtName(e.p.rec.n))}</em>`, 1.6);
        break;
      case 'restart':
        if (e.team === m.user.team) this.setHint(e);
        break;
      default:
    }
  }
  setHint(e) {
    const k = this.app.input.kind === 'toque';
    if (e.kind === 'penalty') this.hint('Mire com a alavanca, segure e solte <b>chute</b>.', 5);
    else if (e.kind === 'freekick' && this.m.restart.direct) this.hint('Falta perigosa: mire e bata com <b>chute</b>, ou toque com <b>passe</b>.', 5);
    else if (e.kind === 'corner' && !this.tipC) {
      this.tipC = 1;
      this.hint(`Escolha a direção e segure <b>${k ? 'lançar' : 'lançamento'}</b> para cruzar.`, 5);
    }
  }

  // ---------- quadro ----------
  frame(dt) {
    const m = this.m;
    const inpDev = this.app.input;
    this.stT = (this.stT || 0) + dt;
    if (this.paused) {
      this.v.render(0.0001, { alpha: 1, aim: this.aim });
      return;
    }
    if (this.v.rep) {
      this.v.render(dt, {});
      this.app.sound.update(dt, Math.max(...this.v.stadium.ex), 1);
      if (this.v.rep.done) {
        if (this.gp === 2 && m.half < 5 && Math.random() < 0.45) {
          this.gp = 3;
          this.v.startReplay((this.ang + 1) % 4, { speed: 0.5, before: 2.4 });
        } else this.endReplay();
      }
      this.ui(dt);
      return;
    }
    this.acc += Math.min(dt, 0.1);
    let n = 0;
    while (this.acc >= DT && n < 6) {
      this.acc -= DT;
      n++;
      this.v.snap(m);
      const user = m.user.team >= 0 && (m.phase === 'play' || m.phase === 'set' || m.phase === 'dead' || m.phase === 'penwait');
      let inp = null;
      if (user) {
        inp = inpDev.step(this.v.yaw);
        const b = m.ball;
        const s = m.user.sel;
        const owner = m.ctrl ? m.ctrl.team : m.holder ? m.holder.team : m.kick.team;
        const near = s && hyp(b.x - s.x, b.z - s.z) < 3.6 && !m.ctrl;
        this.def = owner !== m.user.team && !near;
        if (m.phase === 'play' && this.def && (inp.pass.d || (inpDev.kind === 'toque' && inp.skill))) inp.sw = true;
        this.aim = null;
        if (m.phase === 'set' && m.restart.team === m.user.team && !m.cfg.autoSet) this.aim = userSetPiece(m, inp, DT);
        if (m.phase === 'set' && m.restart.type === 'penalty' && m.restart.team !== m.user.team) {
          const sd = m.teams[m.restart.team].dir;
          m.penDive = Math.abs(inp.rx) > 0.35 ? Math.sign(inp.rx) * sd : m.penDive;
        } else if (m.phase === 'set') m.penDive = null;
        this.inp = inp;
      }
      m.step(inp);
      if (m.phase === 'dead' && m.tick % 30 === 0) m.autoSubs();
      if (this.queue.length && (m.phase === 'dead' || m.phase === 'set')) this.applySubs();
      if (this.mode === 'treino') this.trainStep();
      if (m.events.length) {
        const ev = m.events.splice(0);
        for (const e of ev) this.event(e);
      }
    }
    if (n >= 6) this.acc = 0;
    this.sequence();
    const pw = this.aim && this.inp ? Math.max(...['shot', 'pass', 'lob', 'thr'].map((k) => (this.inp[k].on ? power(this.inp[k].h) : 0))) : 0;
    this.v.render(dt, { alpha: this.acc / DT, aim: this.aim, pw, marks: this.mode !== 'demo' && this.state === 'live' });
    if (this.mode === 'demo') {
      if (m.phase === 'goal' && m.phT > 5) m.afterGoal();
      if (m.phase === 'break') m.resume();
      this.app.sound.update(dt, 0.05, 0);
      return;
    }
    this.app.sound.update(dt, Math.max(...this.v.stadium.ex), 1);
    this.ui(dt);
  }

  // Sequência de gol, pênaltis e fim de jogo.
  sequence() {
    const m = this.m;
    if (this.state === 'goal' && m.phase === 'goal') {
      if (this.gp === 0 && this.stT > 1.3) {
        this.gp = 1;
        const p = m.goalInfo.scorer;
        const i = m.all.indexOf(p);
        if (!m.goalInfo.own && i >= 0) this.v.camPlayer(i, { d: 5.4, a: 0.35, y: 1.35 });
        this.d.skip.hidden = false;
      } else if (this.gp === 1 && this.stT > 5.4) {
        this.gp = 2;
        this.v.over = null;
        this.ang = Math.floor(Math.random() * 4);
        if (this.app.opt.replay && this.v.startReplay(this.ang)) this.hud.classList.add('rep');
        else this.endReplay();
      }
    }
    if (m.phase === 'penwait' && m.phT > 2.1) {
      m.nextPen();
      this.v.cutNext = true;
    }
    if (this.state === 'end' && this.stT > 3.2 && !this.done) {
      this.done = true;
      this.v.camIntro();
      this.report();
    }
  }
  endReplay() {
    this.hud.classList.remove('rep');
    this.v.stopReplay();
    this.v.camFree();
    this.d.skip.hidden = true;
    this.state = 'live';
    this.m.afterGoal();
    if (this.mode === 'treino') this.trainSet('bola');
  }
  skip() {
    if (this.state !== 'goal' || this.stT < 0.8) return;
    this.endReplay();
  }

  // ---------- informações na tela ----------
  ui(dt) {
    const m = this.m;
    const d = this.d;
    this.uiT = (this.uiT || 0) + dt;
    if (this.tickT > 0 && (this.tickT -= dt) <= 0) d.tick.classList.remove('on');
    if (this.banT > 0 && (this.banT -= dt) <= 0) d.ban.className = 'banner';
    if (this.hintT > 0 && (this.hintT -= dt) <= 0) d.hint.classList.remove('on');
    const def = (m.phase === 'set' || m.phase === 'penwait') && m.restart && m.restart.type === 'penalty' && m.user.team >= 0 && m.restart.team !== m.user.team;
    const s = def ? m.keeper(m.user.team) : m.user.sel;
    const live = this.state === 'live' && !this.v.rep;
    d.pb.classList.toggle('on', !!s && live);
    d.radar.classList.toggle('on', live && this.app.opt.radar && m.half < 5);
    if (s) {
      if (this.lastSel !== s || this.lastRec !== s.rec) {
        this.lastSel = s;
        this.lastRec = s.rec;
        d.num.textContent = s.rec.num;
        d.nam.textContent = shirtName(s.rec.n);
      }
      d.st.style.transform = `scaleX(${clamp(s.en * (0.35 + 0.65 * s.br), 0, 1).toFixed(3)})`;
      d.st.className = s.en < 0.45 ? 'low' : '';
      const I = this.inp;
      let h = 0;
      if (I && !this.def) for (const k of ['shot', 'pass', 'lob', 'thr']) if (I[k].on) h = Math.max(h, power(I[k].h));
      d.pw.style.transform = `scaleX(${h.toFixed(3)})`;
      d.pb.classList.toggle('pw', h > 0);
    }
    if (this.uiT < 0.08) return;
    this.uiT = 0;
    if (this.mode === 'jogo') {
      d.clk.textContent = m.half > 4 ? 'PÊN' : m.clockText();
      const x = m.extraText();
      if (d.x.textContent !== x) d.x.textContent = x;
    } else d.clk.textContent = this.mode === 'treino' ? 'TREINO' : 'PÊN';
    if (this.app.touch) {
      const set = m.phase === 'set' && m.restart.team === m.user.team;
      const g = m.phase === 'set' && m.restart.type === 'penalty' && m.restart.team !== m.user.team;
      this.app.touch.mode(g ? 'goleiro' : set ? (m.restart.type === 'penalty' || m.restart.direct ? 'gol' : 'parada') : this.def ? 'defesa' : 'ataque');
      this.app.touch.show(live && !this.paused && (this.app.input.kind === 'toque' || this.app.isTouch));
      this.hud.classList.toggle('tc', this.app.input.kind === 'toque' || this.app.isTouch);
    }
    if (live && this.app.opt.radar) this.radar();
  }
  radar() {
    const g = this.rg;
    const m = this.m;
    const W = 240;
    const H = 160;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(12,46,26,.62)';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,.5)';
    g.lineWidth = 1.5;
    const port = this.v.portrait || this.v.mode === 'ataque';
    const dir = m.user.team >= 0 ? m.teams[m.user.team].dir : 1;
    // Na câmera "ataque", o radar gira para combinar com a tela.
    const X = (x, z) => (port ? W / 2 + (z / F.W) * dir * (W / 2 - 34) : W / 2 + (x / F.L) * (W / 2 - 8));
    const Y = (x, z) => (port ? H / 2 - (x / F.L) * dir * (H / 2 - 7) : H / 2 + (z / F.W) * (H / 2 - 8));
    const x0 = X(-F.L, -F.W);
    const x1 = X(F.L, F.W);
    const y0 = Y(-F.L, -F.W);
    const y1 = Y(F.L, F.W);
    g.strokeRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
    g.beginPath();
    g.moveTo(X(0, -F.W), Y(0, -F.W));
    g.lineTo(X(0, F.W), Y(0, F.W));
    g.stroke();
    for (const p of m.all) {
      if (p.off) continue;
      const k = p.gk ? this.v.gkKits[p.team] : m.teams[p.team].kit;
      g.beginPath();
      g.arc(X(p.x, p.z), Y(p.x, p.z), p === m.user.sel ? 6.5 : 4.8, 0, 6.3);
      g.fillStyle = k[0];
      g.fill();
      g.lineWidth = p === m.user.sel ? 2.6 : 1.4;
      g.strokeStyle = p === m.user.sel ? '#ffd21f' : k[1];
      g.stroke();
    }
    g.beginPath();
    g.arc(X(m.ball.x, m.ball.z), Y(m.ball.x, m.ball.z), 3.4, 0, 6.3);
    g.fillStyle = '#fff';
    g.fill();
    g.strokeStyle = '#000';
    g.lineWidth = 1;
    g.stroke();
  }
  ticker(t) {
    if (!this.app.opt.texto) return;
    this.d.tick.textContent = t;
    this.d.tick.classList.add('on');
    this.tickT = 3.6;
  }
  banner(k, html, s, color) {
    const b = this.d.ban;
    b.innerHTML = html;
    b.className = `banner on ${k}`;
    b.style.setProperty('--c', color || '#0f3d24');
    b.style.setProperty('--ci', color ? bestInk(color) : '#fff');
    this.banT = s;
  }
  hint(html, s = 4) {
    this.d.hint.innerHTML = html;
    this.d.hint.classList.add('on');
    this.hintT = s;
  }
  drawPens() {
    const P = this.m.pens;
    if (!P) return;
    this.d.pens.hidden = false;
    const n = Math.max(5, P.n[0], P.n[1]);
    this.d.pens.innerHTML = [0, 1].map((i) => `<div><b>${this.m.teams[i].club.abbr}</b>${Array.from({ length: n }, (_, k) => `<i class="${P.marks[i][k] === undefined ? '' : P.marks[i][k] ? 'ok' : 'no'}"></i>`).slice(-7).join('')}<em>${P.g[i]}</em></div>`).join('');
  }
  lay(html) {
    const L = this.d.lay;
    L.hidden = !html;
    L.innerHTML = html;
    this.hud.classList.toggle('has-lay', !!html);
    if (html) {
      this.app.touch && this.app.touch.show(false);
      const b = L.querySelector('.btn.pri');
      if (b && this.app.input.kind !== 'toque') b.focus({ preventScroll: true });
    }
  }

  // ---------- intervalo e relatório ----------
  statRows() {
    const [a, b] = this.m.teams.map((T) => T.st);
    const pt = a.poss + b.poss || 1;
    const pc = (s) => (s.pa ? Math.round((s.ok / s.pa) * 100) : 0);
    const R = [
      ['Posse de bola', Math.round((a.poss / pt) * 100), 100 - Math.round((a.poss / pt) * 100), '%'], ['Finalizações', a.sh, b.sh], ['No gol', a.on, b.on], ['Gols esperados', a.xg.toFixed(1), b.xg.toFixed(1)],
      ['Passes certos', a.ok, b.ok], ['Precisão', pc(a), pc(b), '%'], ['Desarmes', a.tk, b.tk], ['Escanteios', a.co, b.co], ['Faltas', a.fo, b.fo], ['Impedimentos', a.of, b.of], ['Defesas', a.sv, b.sv],
    ];
    const [ca, cb] = this.m.teams.map((T) => T.kit[0]);
    return `<div class="stats">${R.map(([n, x, y, u = '']) => {
      const t = Number(x) + Number(y) || 1;
      return `<div class="sr"><b>${x}${u}</b><span>${n}</span><b>${y}${u}</b><i><u style="width:${(Number(x) / t) * 100}%;background:${ca}"></u><u style="width:${(Number(y) / t) * 100}%;background:${cb}"></u></i></div>`;
    }).join('')}</div>`;
  }
  scoreHead() {
    const m = this.m;
    const G = (i) => m.log.filter((l) => l.k === 'gol' && l.team === i).map((l) => `<li>${esc(shirtName(l.rec.n))}${l.own ? ' (c)' : ''} ${l.min}'</li>`).join('');
    const pn = m.pens && m.pens.done ? `<small>Pênaltis: ${m.pens.g[0]} a ${m.pens.g[1]}</small>` : '';
    return `<div class="fh">${[0, 1].map((i) => `<div class="fh-t">${crest(m.teams[i].club, 46)}<h3>${esc(m.teams[i].club.name)}</h3><ul>${G(i)}</ul></div>`).join(`<div class="fh-s"><b>${m.score[0]}</b><i>×</i><b>${m.score[1]}</b>${pn}</div>`)}</div>`;
  }
  fixLog() {
    for (const l of this.m.log) if (l.p && !l.rec) l.rec = l.p.rec;
  }
  breakPanel(title) {
    this.fixLog();
    this.d.x.textContent = '';
    this.lay(`<div class="card rep-c"><p class="eyebrow">${esc(title)}</p>${this.scoreHead()}${this.statRows()}<div class="stk row"><button class="btn" data-a="pause">Mexer no time</button><button class="btn pri" data-a="cont">Continuar</button></div></div>`);
  }
  cont() {
    const m = this.m;
    if (this.state === 'break') {
      this.applySubs();
      this.lay('');
      this.v.camFree();
      this.state = 'live';
      const pens = m.next.half === 5;
      const h2 = m.next.half === 2;
      m.resume();
      if (pens) {
        this.drawPens();
        this.hint('Disputa de pênaltis. Na defesa, segure a alavanca para o canto que quer pular.', 6);
      } else if (h2) this.narr.line('half2', {}, m.t);
      return;
    }
    if (this.state === 'end') this.finish();
  }
  result() {
    const m = this.m;
    const pl = [];
    for (const p of m.all) pl.push({ rec: p.rec, team: p.team, note: p.note, g: p.g, as: p.as, yc: p.yc, rc: p.rc, hurt: p.hurt, sv: p.sv, en: p.en, sub: p.subIn || 0 });
    for (const p of m.gone || []) pl.push({ ...p, out: true });
    return { score: m.score.slice(), pens: m.pens ? m.pens.g.slice() : null, winner: m.winner(), players: pl, st: m.teams.map((T) => ({ ...T.st })), log: m.log.map((l) => ({ k: l.k, team: l.team, id: l.rec ? l.rec.id : 0, n: l.rec ? l.rec.n : '', min: l.min, own: l.own, as: l.as ? l.as.rec.id : 0 })) };
  }
  report(tab = 'est') {
    this.fixLog();
    const m = this.m;
    const best = m.best();
    const notes = (i) => {
      const L = [...m.all.filter((p) => p.team === i).map((p) => ({ ...p, rec: p.rec, x: p.off && p.rc ? 'V' : '' })), ...(m.gone || []).filter((g) => g.team === i).map((g) => ({ ...g, x: '↓' }))];
      return `<ol class="xi nt">${L.map((p) => `<li class="${p.rec === best.rec ? 'best' : ''}"><b>${p.rec.num}</b><span>${esc(p.rec.n)}${'<i class="gdot"></i>'.repeat(Math.min(5, p.g))}${p.yc ? '<i class="ycd"></i>' : ''}${p.rc ? '<i class="rcd"></i>' : ''}</span><em class="${p.note >= 7.5 ? 'hi' : p.note < 5.6 ? 'lo' : ''}">${p.note.toFixed(1)}</em></li>`).join('')}</ol>`;
    };
    const tabs = [['est', 'Estatísticas'], ['not', 'Notas']];
    this.lay(`<div class="card rep-c"><p class="eyebrow">Fim de jogo${this.o.title ? `, ${esc(this.o.title)}` : ''}</p>${this.scoreHead()}
      <p class="mvp">Melhor em campo: <b>${esc(best.rec.n)}</b> (${best.note.toFixed(1)})</p>
      <div class="tabs">${tabs.map(([k, t]) => `<button data-a="detail" data-v="${k}" aria-pressed="${k === tab}">${t}</button>`).join('')}</div>
      ${tab === 'est' ? this.statRows() : `<div class="xis">${notes(0)}${notes(1)}</div>`}
      <div class="stk"><button class="btn pri big" data-a="cont">Continuar</button></div></div>`);
  }
  reportTab(v) {
    this.report(v);
  }
  finish() {
    const r = this.result();
    this.close();
    this.o.onEnd(r);
  }
  close() {
    this.narr && this.narr.stop();
    if (this.app.touch) this.app.touch.show(false);
    this.app.input.active = false;
    this.app.input.on = {};
    this.app.sound.scene(null);
    if (this.hud) this.hud.remove();
  }

  // ---------- pausa, tática e substituições ----------
  pause() {
    if (this.mode === 'demo' || this.state === 'intro' || this.done) return;
    if (this.paused) {
      this.paused = false;
      this.acc = 0;
      if (this.state === 'break') this.breakPanel(this.m.half === 1 ? 'Intervalo' : 'Pausa');
      else this.lay('');
      this.app.sound.sleep(false);
      return;
    }
    if (this.v.rep) return;
    this.paused = true;
    this.app.input.reset();
    this.app.sound.sleep(true);
    this.selOut = null;
    this.pauseTab(this.state === 'break' ? 'time' : 'menu');
  }
  pauseTab(t) {
    this.ptab = t;
    const m = this.m;
    const T = m.user.team >= 0 ? m.teams[m.user.team] : null;
    const tabs = [['menu', 'Pausa'], ...(T && this.mode === 'jogo' ? [['time', 'Substituições'], ['tat', 'Tática']] : []), ['opc', 'Opções']];
    let body = '';
    if (t === 'menu') {
      const L = KEYSETS[this.app.input.set].labels;
      const tc = this.app.isTouch && this.app.input.kind === 'toque';
      body = `${this.mode === 'jogo' ? this.scoreHead() : ''}
      <dl class="keys">${(tc ? [['Alavanca', 'Mover; empurre até a borda para correr'], ['Chute / Bote', 'Segure para mais força. Sem a bola, dá o bote'], ['Passe / Trocar', 'Toque curto ou longo. Sem a bola, troca de jogador'], ['Enfiada / Pressão', 'Bola na frente. Sem a bola, chama marcação dupla'], ['Lançar / Carrinho', 'Bola alta ou cruzamento. Sem a bola, carrinho'], ['Drible', 'Corte rápido na direção da alavanca']]
        : [[L.move, 'Mover'], [L.sprint, 'Correr'], [L.pass, 'Passe (sem a bola: trocar jogador)'], [L.shot, 'Chute (sem a bola: bote)'], [L.thr, 'Enfiada (sem a bola: marcação dupla)'], [L.lob, 'Lançar ou cruzar (sem a bola: carrinho)'], [L.skill, 'Drible'], [L.sw, 'Trocar jogador'], ['V', 'Câmera'], ['Esc', 'Pausa']]).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
    } else if (t === 'time') {
      const row = (r, i, act, extra, sel) => `<li><button data-a="${act}" data-v="${i}" aria-pressed="${!!sel}"><b>${r.num || ''}</b><span>${esc(r.n)}</span><em>${extra}</em></button></li>`;
      const en = (p) => `<i class="en ${p.en < 0.5 ? 'low' : ''}" style="--e:${Math.round(p.en * 100)}%"></i>`;
      const inQ = (r) => this.queue.some((q) => q.rec === r);
      const outQ = (p) => this.queue.some((q) => q.p === p);
      body = `<p class="note">Restam ${T.subs - this.queue.length} trocas. Toque em quem sai e depois em quem entra. ${this.queue.length ? 'As trocas acontecem na próxima bola parada.' : ''}</p>
      <div class="subs"><div><h4>Em campo</h4><ul class="pick">${T.pl.map((p, i) => (p.off ? '' : row(p.rec, i, 'out', outQ(p) ? 'sai' : `${p.pos} ${en(p)}`, this.selOut === p || outQ(p)))).join('')}</ul></div>
      <div><h4>Banco</h4><ul class="pick">${T.bench.map((r, i) => row(r, i, 'in', inQ(r) ? 'entra' : `${r.pos} ${this.selOut ? effOverall(r, this.selOut.pos) : r.ovr}`, inQ(r))).join('') || '<li class="empty">Sem reservas.</li>'}</ul></div></div>`;
    } else if (t === 'tat') {
      body = `<h4>Formação</h4><div class="chips">${FORM_KEYS.map((k) => `<button data-a="form" data-v="${k}" aria-pressed="${T.form === k}">${k}</button>`).join('')}</div>
      <h4>Mentalidade</h4><div class="chips">${[-2, -1, 0, 1, 2].map((k) => `<button data-a="ment" data-v="${k}" aria-pressed="${T.tac.ment === k}">${MENT_NAME[k]}</button>`).join('')}</div>
      <div class="mini">${T.pl.map((p, i) => (p.off ? '' : `<i style="left:${50 + FORMATIONS[T.form][i][2] * 42}%;bottom:${p.gk ? 5 : 20 + FORMATIONS[T.form][i][1] * 66}%"><b>${p.rec.num}</b>${esc(shirtName(p.rec.n))}</i>`)).join('')}</div>`;
    } else body = this.app.optHtml(true);
    this.lay(`<div class="card pause"><div class="tabs">${tabs.map(([k, n]) => `<button data-a="tab" data-v="${k}" aria-pressed="${k === t}">${n}</button>`).join('')}</div><div class="p-body">${body}</div>
      <div class="row"><button class="btn" data-a="quit">${this.o.quitText || 'Sair'}</button><button class="btn pri" data-a="pause">${this.state === 'break' ? 'Voltar' : 'Continuar'}</button></div></div>`);
  }
  pickOut(i) {
    const T = this.m.teams[this.m.user.team];
    const p = T.pl[i];
    const q = this.queue.findIndex((x) => x.p === p);
    if (q >= 0) this.queue.splice(q, 1);
    else this.selOut = this.selOut === p ? null : p;
    this.pauseTab('time');
  }
  pickIn(i) {
    const T = this.m.teams[this.m.user.team];
    const r = T.bench[i];
    const q = this.queue.findIndex((x) => x.rec === r);
    if (q >= 0) this.queue.splice(q, 1);
    else if (!this.selOut) toast('Escolha primeiro quem sai.');
    else if (T.subs - this.queue.length <= 0) toast('Você já usou todas as trocas.');
    else {
      this.queue.push({ p: this.selOut, rec: r });
      this.selOut = null;
      if (this.state === 'break') this.applySubs();
    }
    this.pauseTab('time');
  }
  applySubs() {
    const m = this.m;
    const T = m.teams[m.user.team];
    for (const q of this.queue.splice(0)) if (!q.p.off && T.bench.includes(q.rec)) m.substitute(T, q.p, q.rec);
  }
  setForm(f) {
    const m = this.m;
    m.setFormation(m.teams[m.user.team], f);
    this.pauseTab('tat');
  }
  setMent(v) {
    this.m.teams[this.m.user.team].tac.ment = v;
    this.pauseTab('tat');
  }
  async quit() {
    if (this.mode === 'jogo') {
      const ok = await ask('Sair da partida?', this.o.quitNote || 'O jogo em andamento será perdido.', [{ t: 'Ficar', v: false }, { t: 'Sair', v: true, k: 'dan' }]);
      if (!ok) return;
    }
    this.app.sound.sleep(false);
    const res = this.o.onQuit && this.mode === 'jogo' ? this.result() : null;
    this.close();
    if (this.o.onQuit) this.o.onQuit(res, this.m.min);
    else this.o.onEnd(null);
  }
  nextCam() {
    const i = CAMS.indexOf(this.v.mode);
    this.v.mode = CAMS[(i + 1) % CAMS.length];
    this.v.cutNext = true;
    this.app.setOpt('cam', this.v.mode);
    this.hint(`Câmera: ${CAM_NAME[this.v.mode]}`, 1.5);
  }

  // ---------- treino ----------
  training() {
    const m = this.m;
    m.rate = 0;
    m.cfg.autoSub = false;
    m.teams[1].pl.forEach((p, i) => {
      if (![0, 2, 3].includes(i)) {
        p.off = true;
        p.z = F.W + 20;
      }
    });
    this.d.train.hidden = false;
    this.d.train.innerHTML = [['bola', 'Jogada'], ['falta', 'Falta'], ['escanteio', 'Escanteio'], ['penalti', 'Pênalti']].map(([k, t]) => `<button class="chip" data-a="tr" data-v="${k}">${t}</button>`).join('');
    m.start();
    this.state = 'live';
    this.trainSet('bola');
    this.sceneTip();
  }
  trainSet(k) {
    const m = this.m;
    const s = m.teams[0].dir;
    const z = (Math.random() - 0.5) * 30;
    m.shot = null;
    this.tk = k;
    if (k === 'bola') m.setRestart('freekick', 0, s * 2, z * 0.5, true);
    else if (k === 'falta') m.setRestart('freekick', 0, s * (F.L - 19 - Math.random() * 7), z * 0.8, true);
    else if (k === 'escanteio') m.setRestart('corner', 0, s * (F.L - 0.3), (Math.random() < 0.5 ? -1 : 1) * (F.W - 0.3), true);
    else m.setRestart('penalty', 0, s * (F.L - F.PS), 0, true);
    this.v.cutNext = true;
  }
  trainStep() {
    const m = this.m;
    if (m.phase === 'set' && m.restart.team === 1) this.trainSet(this.tk || 'bola');
    if (m.holder && m.holder.team === 1 && m.phase === 'play') {
      this.thold = (this.thold || 0) + DT;
      if (this.thold > 1.2) {
        this.thold = 0;
        this.trainSet(this.tk || 'bola');
      }
    } else this.thold = 0;
  }
}
