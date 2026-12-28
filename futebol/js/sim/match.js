// Partida: estado, relógio, regras do jogo, bolas paradas e estatísticas.
// Roda a 60 passos por segundo e não depende de tela: serve para jogar,
// assistir e testar em Node.
import { Rng, clamp, lerp, hyp, sat, angDiff } from '../util.js';
import { F, R, newBall, stepBall, predict } from './ball.js';
import { makeEnv } from './env.js';
import { FORMATIONS, TACTIC_DEFAULT } from './tactics.js';
import { fitFor } from '../data/players.js';
import { movePlayer, collide, contact, runAct, startAct } from './body.js';
import { teamThink, playerThink, placeRestart, restartThink } from './ai.js';
import { userThink } from './user.js';
import { keeperThink, keeperSave } from './keeper.js';

export const DT = 1 / 60;
const norm = (v) => clamp((v - 35) / 60, 0, 1);

// skill/react/noise: rivais; tk: chance de roubarem do usuário; aim: ajuda na escolha do passe
export const DIFF = {
  facil: { name: 'Amador', skill: 0.86, react: 0.34, noise: 0.05, tk: 0.6, aim: 12, gap: 1.9, cut: 0.62, lag: 0.4 },
  normal: { name: 'Profissional', skill: 0.95, react: 0.24, noise: 0.028, tk: 0.78, aim: 9, gap: 1.4, cut: 0.8, lag: 0.2 },
  dificil: { name: 'Craque', skill: 1.02, react: 0.17, noise: 0.016, tk: 0.92, aim: 7, gap: 1.1, cut: 0.93, lag: 0.05 },
  lenda: { name: 'Lenda', skill: 1.09, react: 0.11, noise: 0.008, tk: 1.02, aim: 5, gap: 0.95, cut: 1.0, lag: 0 },
};

export class Match {
  // cfg: { teams:[{club, players:[11 regs], bench:[regs], form, tac, kit, capt}], weather, alt,
  //        half (min reais por tempo), diff, user (-1|0|1), knockout, seed }
  constructor(cfg) {
    this.cfg = cfg;
    this.rng = new Rng(cfg.seed || 1);
    this.env = makeEnv(cfg.weather, cfg.alt || 0);
    this.ball = newBall();
    this.path = [];
    this.t = 0;
    this.tick = 0;
    this.half = 1;
    this.min = 0; // minuto do jogo
    this.added = 0;
    this.lost = 0; // tempo perdido (minutos de jogo) para os acréscimos
    this.rate = 45 / ((cfg.half || 4) * 60); // minutos de jogo por segundo real
    this.phase = 'intro'; // intro, set, play, dead, goal, break, end
    this.phT = 0;
    this.events = [];
    this.log = []; // súmula: gols, cartões, trocas
    this.ctrl = null;
    this.lastTouch = null;
    this.kick = { id: 0, p: null, team: -1, kind: '', t: -9, to: null };
    this.offs = new Set();
    this.shot = null; // chute em andamento
    this.adv = null; // vantagem
    this.user = { team: cfg.user === undefined ? -1 : cfg.user, sel: null, swT: -9 };
    this.pens = null;
    this.score = [0, 0];
    this.teams = cfg.teams.map((c, i) => this.makeTeam(c, i));
    this.all = [...this.teams[0].pl, ...this.teams[1].pl];
    this.ref = { x: 0, z: 9, vx: 0, vz: 0, face: 0, sig: null };
    this.lines = [
      { x: -20, z: F.W + 1.3, vx: 0, vz: 0, face: Math.PI, sig: null },
      { x: 20, z: -F.W - 1.3, vx: 0, vz: 0, face: 0, sig: null },
    ];
    this.setRestart('kickoff', 0, 0, 0, true);
    this.phase = 'intro';
  }

  makeTeam(c, i) {
    const user = this.cfg.user === i;
    const d = DIFF[this.cfg.diff] || DIFF.normal;
    this.lvl = d;
    const hasUser = this.cfg.user === 0 || this.cfg.user === 1;
    const ai = !hasUser ? { skill: 1, react: 0.18, noise: 0.018 } : user ? { skill: 1, react: 0.16, noise: 0.014 } : d;
    const T = {
      i, club: c.club, kit: c.kit, form: c.form, tac: { ...TACTIC_DEFAULT, ...(c.tac || {}) }, user, ai,
      dir: i === 0 ? 1 : -1, ph: 0, subs: 5, bench: (c.bench || []).slice(), pl: [], offX: 0, chase: null, chase2: null,
      kicker: c.kicker || null, nextThink: i * 0.05, home: i === 0,
      st: { poss: 0, sh: 0, on: 0, pa: 0, ok: 0, tk: 0, fo: 0, co: 0, of: 0, sv: 0, xg: 0, yc: 0, rc: 0 },
    };
    T.pl = c.players.map((rec, s) => this.makePlayer(rec, T, s));
    return T;
  }

  makePlayer(rec, T, slot) {
    const [pos] = FORMATIONS[T.form][slot];
    const p = {
      rec, team: T.i, slot, pos, gk: slot === 0,
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 0,
      dx: 0, dz: 0, sp: 0, sprint: false, look: null, // intenção de movimento
      en: 0.55 + 0.45 * (rec.fit / 100), br: 1,
      act: null, stun: 0, cd: 0, nt: 0, think: 0, run: 0, recv: 0, miss: -1, off: false, hurt: 0, mv: 0,
      tx: 0, tz: 0, tsp: 0, role: 'shape', mark: null, req: null, lastT: -9, seed: this.rng.next() * 10,
      yc: 0, rc: 0, g: 0, as: 0, sh: 0, pa: 0, ok: 0, tk: 0, sv: 0, note: 6.2, from: null, played: true, dist: 0,
    };
    this.setAttrs(p, T);
    return p;
  }

  setAttrs(p, T) {
    const a = p.rec.a;
    const f = lerp(1, fitFor(p.rec.pos, p.pos), 0.6) * (0.97 + 0.03 * ((p.rec.mor - 40) / 40)) * T.ai.skill * (T.home && !this.cfg.neutral ? 1.012 : 1);
    p.n = {};
    for (const k in a) p.n[k] = norm(a[k] * f);
    if (p.gk && p.rec.pos !== 'GOL') p.n.gk = Math.min(p.n.gk, 0.1);
    p.n.ctl = (p.n.dri * 0.6 + p.n.pas * 0.4) * this.env.ctl;
    p.hk = p.rec.h / 180;
    p.vmax = 6.9 + 2.5 * p.n.pac;
    p.acc = 5.2 + 2.6 * p.n.pac;
  }

  emit(type, data = {}) {
    this.events.push({ type, min: this.minute(), t: this.t, ...data });
  }
  minute() {
    return Math.floor(this.min) + 1;
  }
  clockText() {
    const base = [0, 45, 90, 105, 120][this.half];
    const m = Math.min(this.min, base);
    const s = Math.floor(m * 60);
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }
  extraText() {
    const base = [0, 45, 90, 105, 120][this.half];
    if (this.half > 4 || this.min < base) return '';
    const s = Math.floor((this.min - base) * 60);
    return `+${this.added}  ${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }
  T(p) {
    return this.teams[p.team];
  }
  opp(i) {
    return this.teams[1 - i];
  }
  keeper(i) {
    return this.teams[i].pl[0];
  }

  // ---------- passo principal ----------
  step(inp) {
    this.t += DT;
    this.tick++;
    this.phT += DT;
    if (this.phase === 'intro' || this.phase === 'break' || this.phase === 'end') {
      this.idle();
      return;
    }
    this.clockStep();
    if (this.phase === 'break' || this.phase === 'end') return;
    if (this.pens && this.phase !== 'set') return this.penStep(inp);

    if (this.tick % 4 === 0) predict(this.ball, this.env, this.path);
    for (const T of this.teams) {
      if ((T.nextThink -= DT) <= 0) {
        T.nextThink = 0.1;
        teamThink(this, T);
      }
    }
    if (this.phase === 'set') restartThink(this, inp);

    for (const p of this.all) {
      if (p.off) continue;
      if (p.stun > 0) p.stun -= DT;
      if (p.cd > 0) p.cd -= DT;
      if (p.act) runAct(this, p);
      if (this.pens && p !== this.restart.taker && !p.gk) {
        // Nos pênaltis, quem não cobra espera parado no meio-campo.
        p.dx = p.dz = p.sp = 0;
        p.look = Math.atan2(this.ball.x - p.x, this.ball.z - p.z);
        movePlayer(this, p);
        continue;
      }
      const isUser = this.user.team === p.team && this.user.sel === p && inp;
      if (this.phase === 'play') {
        if (p.gk && !(isUser && this.ctrl === p)) keeperThink(this, p, inp);
        else if (isUser) userThink(this, p, inp);
        else playerThink(this, p);
      } else if (this.phase !== 'set' || !isUser || this.restart.taker !== p) playerThink(this, p);
      movePlayer(this, p);
    }
    collide(this);
    this.ballStep();
    if (this.phase === 'play') {
      contact(this);
      this.rules();
      const c = this.ctrl || (this.kick.t > this.t - 3 ? this.kick.p : null);
      if (c) this.teams[c.team].st.poss += DT;
    } else if (this.phase === 'dead' || this.phase === 'goal') this.deadStep();
    this.officials();
    if (inp && this.user.team >= 0) this.userSwitch(inp);
  }

  // Antes do apito e nos intervalos: todos parados em posição.
  idle() {
    for (const p of this.all) {
      if (p.off) continue;
      p.dx = p.dz = p.sp = 0;
      if (p.act) runAct(this, p);
      movePlayer(this, p);
    }
  }

  start() {
    this.phase = 'set';
    this.phT = 0;
    this.emit('whistle', { n: 1 });
  }

  clockStep() {
    if (this.half > 4 || this.phase === 'goal') return;
    this.min += DT * this.rate;
    const base = [0, 45, 90, 105, 120][this.half];
    if (this.min >= base && !this.addedShown) {
      this.addedShown = true;
      this.added = clamp(Math.round((this.half <= 2 ? 1 : 0) + this.lost), 1, 7);
      this.emit('added', { n: this.added });
    }
    if (!this.addedShown) return;
    const over = this.min - base - this.added;
    if (over < 0) return;
    // Espera o fim do lance de perigo para apitar.
    const c = this.ctrl;
    const danger = this.shot || (c && c.x * this.teams[c.team].dir > 28) || (this.phase === 'set' && ['corner', 'freekick', 'penalty'].includes(this.restart.type));
    if (danger && over < 1.6) return;
    if (this.phase === 'set' && this.restart.type === 'penalty') return;
    this.endHalf();
  }

  endHalf() {
    this.emit('whistle', { n: this.half === 2 || this.half === 4 ? 3 : 2 });
    this.ctrl = null;
    this.shot = null;
    const tied = this.tied();
    if (this.half === 1) this.goBreak('Intervalo', 2, 45);
    else if (this.half === 2 && this.cfg.knockout && tied) this.goBreak('Prorrogação', 3, 90);
    else if (this.half === 3) this.goBreak('Intervalo da prorrogação', 4, 105);
    else if (this.half === 4 && this.cfg.knockout && tied) this.goBreak('Disputa de pênaltis', 5, 120);
    else this.finish();
  }
  tied() {
    return this.score[0] === this.score[1];
  }
  goBreak(title, next, min) {
    this.phase = 'break';
    this.phT = 0;
    this.next = { half: next, min };
    this.emit('break', { title, half: this.half });
  }
  // Chamado pela interface (ou pelo teste) para seguir depois do intervalo.
  resume() {
    if (this.phase !== 'break') return;
    this.half = this.next.half;
    this.min = this.next.min;
    this.addedShown = false;
    this.lost = 0;
    this.added = 0;
    for (const p of this.all) {
      p.en = Math.min(1, p.en + (this.half === 2 ? 0.07 : 0.04));
      p.br = 1;
      p.act = null;
    }
    if (this.half === 5) {
      this.startShootout();
      return;
    }
    for (const T of this.teams) T.dir *= -1;
    this.setRestart('kickoff', this.half % 2 === 0 ? 1 : 0, 0, 0, true);
    this.phase = 'set';
    this.phT = 0;
    this.emit('whistle', { n: 1 });
  }
  finish() {
    this.phase = 'end';
    this.phT = 0;
    this.finalNotes();
    this.emit('end', {});
  }

  // ---------- bola ----------
  ballStep() {
    const b = this.ball;
    const h = this.holder;
    b.px = b.x;
    b.py = b.y;
    b.pz = b.z;
    if (h) {
      const s = Math.sin(h.face);
      const c = Math.cos(h.face);
      const thr = h.act && h.act.k === 'throw';
      b.x = h.x + s * (thr ? 0.02 : 0.36);
      b.z = h.z + c * (thr ? 0.02 : 0.36);
      b.y = thr ? 2.12 : 1.12 * h.hk + h.y;
      b.vx = h.vx;
      b.vz = h.vz;
      b.vy = b.wx = b.wy = b.wz = 0;
      return;
    }
    if (this.phase === 'set') return;
    const hit = (type, v) => {
      if (type === 'post') {
        this.emit('post', { v });
        if (this.shot) this.shot.post = true;
      } else if (type === 'net') this.emit('net', { v });
      else this.emit('bounce', { v });
    };
    const fast = Math.abs(b.vx) + Math.abs(b.vz) + Math.abs(b.vy) > 14;
    const n = fast ? 4 : 2;
    for (let i = 0; i < n; i++) {
      stepBall(b, DT / n, this.env, hit);
      if (this.phase === 'play' && fast) {
        if (keeperSave(this)) break;
      }
    }
    if (this.phase === 'play' && !fast) keeperSave(this);
  }

  // ---------- regras ----------
  rules() {
    const b = this.ball;
    if (this.adv && this.t > this.adv.until) this.adv = null;
    if (this.holder) return;
    if (this.shot && this.t - this.shot.t > 2.6) this.shot = null;
    if (Math.abs(b.x) > F.L + R) {
      if (b.in && Math.abs(b.z) < F.GW + 0.1 && b.y < F.GH + 0.05) return this.goal(b.x > 0 ? 1 : -1);
      const side = b.x > 0 ? 1 : -1;
      const def = this.teams[0].dir === side ? 1 : 0; // quem defende este gol
      const last = this.lastTouch ? this.lastTouch.team : def;
      if (this.shot && !this.shot.done) this.emit('miss', { p: this.shot.p, xg: this.shot.xg });
      if (last === def) {
        this.teams[1 - def].st.co++;
        this.stop('corner', 1 - def, side * (F.L - 0.3), Math.sign(b.z || 1) * (F.W - 0.3));
      } else this.stop('goalkick', def, side * (F.L - 5.2), Math.sign(b.z || 1) * 4.5);
      return;
    }
    if (Math.abs(b.z) > F.W + R) {
      const last = this.lastTouch ? this.lastTouch.team : 0;
      this.stop('throwin', 1 - last, clamp(b.x, -F.L + 1, F.L - 1), Math.sign(b.z) * (F.W + 0.12));
    }
  }

  // Interrompe o jogo; a cobrança é montada depois de um instante.
  stop(type, team, x, z, info = {}) {
    if (this.phase !== 'play') return;
    this.phase = 'dead';
    this.phT = 0;
    this.ctrl = null;
    this.shot = null;
    this.adv = null;
    this.offs.clear();
    for (const p of this.all) {
      p.req = null;
      p.recv = 0;
      p.run = 0;
    }
    this.pend = { type, team, x, z, wait: { throwin: 0.7, corner: 1.3, goalkick: 1.2, offside: 1.5, penalty: 2.6, freekick: 1.9 }[type] || 1.2, ...info };
    this.lost += { throwin: 0.05, corner: 0.12, goalkick: 0.1, freekick: 0.25, penalty: 0.8, offside: 0.15 }[type] || 0;
    if (type !== 'freekick' && type !== 'penalty' && type !== 'offside') this.emit('out', { kind: type, team });
  }

  deadStep() {
    if (this.phase === 'goal') return; // a interface chama afterGoal()
    if (this.phT < this.pend.wait) return;
    const r = this.pend;
    this.setRestart(r.type, r.team, r.x, r.z, false);
  }

  setRestart(type, team, x, z, cut) {
    const kind = type === 'offside' ? 'freekick' : type;
    this.phase = 'set';
    this.phT = 0;
    this.ctrl = null;
    this.holder = null;
    this.restart = { type: kind, team, x, z, t: this.t, wait: 1 + this.rng.next() * 0.7, indirect: type === 'offside', aim: null, taken: false };
    const b = this.ball;
    Object.assign(b, { x, y: R, z, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, in: 0, px: x, py: R, pz: z });
    for (const p of this.all) {
      if (p.act && p.act.k !== 'fall') p.act = null;
      p.y = p.act ? p.y : 0;
      p.vy = 0;
      p.req = null;
    }
    placeRestart(this, this.restart);
    const far = this.restart.taker && hyp(this.restart.taker.x - this.restart.taker.tx, this.restart.taker.z - this.restart.taker.tz) > 9;
    const doCut = cut || kind === 'corner' || kind === 'penalty' || kind === 'kickoff' || kind === 'goalkick' || (kind === 'freekick' && this.restart.direct) || far;
    if (doCut) {
      this.emit('cut', { kind });
      for (const p of this.all) {
        if (p.off) continue;
        p.act = null;
        p.stun = 0;
        p.x = p.tx;
        p.z = p.tz;
        p.y = 0;
        p.vx = p.vz = 0;
        p.face = Math.atan2(b.x - p.x, b.z - p.z);
      }
    }
    if (kind === 'throwin') this.holderSoon = true;
    if (this.user.team === team && this.restart.taker) this.user.sel = this.restart.taker;
    this.emit('restart', { kind, team, indirect: this.restart.indirect, taker: this.restart.taker });
  }

  goal(side) {
    const sT = this.teams[0].dir === side ? 0 : 1;
    this.score[sT]++;
    let scorer = null;
    let own = false;
    const lk = this.kick;
    if (this.lastTouch && this.lastTouch.team === sT) scorer = this.lastTouch;
    else if (lk.p && lk.team === sT && this.t - lk.t < 4) scorer = lk.p;
    else {
      scorer = this.lastTouch;
      own = true;
    }
    let assist = null;
    if (!own && scorer) {
      if (scorer.from && scorer.from.p !== scorer && this.t - scorer.from.t < 9 && scorer.from.p.team === scorer.team) assist = scorer.from.p;
      scorer.g++;
      scorer.note += 1.1;
      if (assist) {
        assist.as++;
        assist.note += 0.7;
      }
      if (this.shot && !this.shot.done) {
        this.teams[sT].st.on++;
        this.shot.done = true;
      }
    } else if (scorer) scorer.note -= 0.9;
    const k = this.opp(sT).pl[0];
    k.note -= 0.35;
    this.lost += 0.6;
    this.phase = 'goal';
    this.phT = 0;
    this.goalInfo = { team: sT, scorer, assist, own };
    this.log.push({ k: 'gol', team: sT, p: scorer, own, as: assist, min: this.minute(), half: this.half });
    this.ctrl = null;
    this.holder = null;
    for (const p of this.all) {
      p.req = null;
      p.run = 0;
      p.recv = 0;
    }
    if (scorer && !own) scorer.celeb = this.rng.int(0, 3);
    this.shot = null;
    this.emit('goal', { team: sT, p: scorer, own, assist, score: this.score.slice() });
  }
  afterGoal() {
    if (this.phase !== 'goal') return;
    this.setRestart('kickoff', 1 - this.goalInfo.team, 0, 0, true);
  }

  // Faltas: gravidade 0..1; behind = por trás; dogso = chance clara de gol.
  foul(by, on, sev, behind = false) {
    if (this.phase !== 'play') return;
    const T = this.T(by);
    const V = this.T(on);
    T.st.fo++;
    by.note -= 0.12;
    const s = V.dir;
    const inBox = on.x * s > F.L - F.PBX && Math.abs(on.z) < F.PBZ;
    const nearGoal = F.L - on.x * s;
    const covering = T.pl.filter((q) => !q.off && !q.gk && q !== by && q.x * s > on.x * s - 1 && Math.abs(q.z - on.z * (nearGoal / 40)) < 14).length;
    const dogso = !inBox && nearGoal < 32 && covering === 0 && Math.abs(on.z) < 14 && this.lastOwner === on;
    let card = 0;
    const r = this.rng.next();
    if (dogso || sev > 0.95) card = r < 0.45 ? 2 : 1;
    else if (r < 0.03 + sev * 0.3 + (behind ? 0.1 : 0)) card = 1;
    this.lost += 0.1 + sev * 0.3;
    this.emit('foul', { by, on, sev, inBox });
    if (card) this.card(by, card === 2);
    // Lesão
    if (this.rng.chance(0.012 + sev * 0.035)) this.injure(on);
    if (inBox) {
      this.stop('penalty', on.team, s * (F.L - F.PS), 0, { foul: true });
      this.emit('penalty', { team: on.team, by, on });
    } else this.stop('freekick', on.team, clamp(on.x, -F.L + 1, F.L - 0.6), clamp(on.z, -F.W + 0.6, F.W - 0.6), { foul: true });
  }

  card(p, red) {
    const T = this.T(p);
    if (!red) {
      p.yc++;
      T.st.yc++;
      p.note -= 0.3;
      if (p.yc >= 2) red = true;
      this.log.push({ k: 'amarelo', team: p.team, p, min: this.minute() });
      this.emit('card', { p, red: false, second: red });
      if (!red) return;
    }
    p.rc = 1;
    p.note -= 1.2;
    T.st.rc++;
    this.log.push({ k: 'vermelho', team: p.team, p, min: this.minute() });
    this.emit('card', { p, red: true });
    p.off = true;
    p.x = 0;
    p.z = F.W + 14;
    if (this.user.sel === p) this.user.sel = null;
    if (p.gk) this.emergencyKeeper(T);
  }
  // Goleiro expulso ou machucado sem reserva: alguém da linha vai para o gol.
  emergencyKeeper(T) {
    const gkb = T.bench.find((r) => r.pos === 'GOL');
    if (gkb && T.subs > 0) {
      const out = T.pl.filter((q) => !q.off && !q.gk).sort((a, b) => a.note - b.note)[0];
      T.bench.splice(T.bench.indexOf(gkb), 1);
      T.subs--;
      this.swapRec(T.pl[0], gkb);
      T.pl[0].off = false;
      out.off = true;
      out.z = F.W + 14;
      return;
    }
    const q = T.pl.find((o) => !o.off && !o.gk);
    if (q) {
      const g = T.pl[0];
      const rec = q.rec;
      q.off = true;
      q.z = F.W + 14;
      this.swapRec(g, rec);
      g.off = false;
    }
  }

  injure(p) {
    p.hurt = 1;
    this.lost += 0.8;
    this.log.push({ k: 'lesao', team: p.team, p, min: this.minute() });
    this.emit('injury', { p });
    const T = this.T(p);
    if (!T.user || this.cfg.autoSub) {
      const r = this.pickSub(T, p);
      if (r) this.substitute(T, p, r);
      else p.vmax *= 0.75;
    } else p.vmax *= 0.78;
  }
  pickSub(T, p) {
    if (T.subs <= 0 || !T.bench.length) return null;
    const need = p.gk ? T.bench.filter((r) => r.pos === 'GOL') : T.bench.filter((r) => r.pos !== 'GOL');
    if (!need.length) return null;
    return need.map((r) => [r.ovr * fitFor(r.pos, p.pos), r]).sort((a, b) => b[0] - a[0])[0][1];
  }
  substitute(T, p, rec) {
    if (T.subs <= 0) return false;
    T.subs--;
    const out = p.rec;
    T.bench.splice(T.bench.indexOf(rec), 1);
    this.swapRec(p, rec);
    this.lost += 0.25;
    this.log.push({ k: 'troca', team: T.i, out, in: rec, min: this.minute() });
    this.emit('sub', { team: T.i, out, in: rec, p });
    return true;
  }
  // Guarda o desempenho de quem sai e recria o corpo com os dados de quem entra.
  swapRec(p, rec) {
    (this.gone || (this.gone = [])).push({ rec: p.rec, team: p.team, g: p.g, as: p.as, yc: p.yc, rc: p.rc, note: p.note, hurt: p.hurt, sh: p.sh, pa: p.pa, ok: p.ok, tk: p.tk, sv: p.sv, en: p.en });
    const T = this.T(p);
    p.rec = rec;
    Object.assign(p, { g: 0, as: 0, yc: 0, rc: 0, note: 6.2, hurt: 0, sh: 0, pa: 0, ok: 0, tk: 0, sv: 0, en: 0.55 + 0.45 * (rec.fit / 100), br: 1, from: null, off: false });
    this.setAttrs(p, T);
    p.dirty = true; // o visual precisa trocar nome, número e rosto
  }
  // Muda a formação mantendo os jogadores nas melhores vagas.
  setFormation(T, form) {
    T.form = form;
    const slots = FORMATIONS[form];
    T.pl.forEach((p, i) => {
      p.pos = slots[i][0];
      p.slot = i;
      this.setAttrs(p, T);
    });
  }

  autoSubs() {
    for (const T of this.teams) {
      if (T.user && !this.cfg.autoSub) continue;
      if (this.min < 58 || T.subs <= 0 || !T.bench.length) continue;
      if (T.subT && this.min - T.subT < 7) continue;
      const tired = T.pl.filter((p) => !p.off && !p.gk).sort((a, b) => a.en - b.en)[0];
      const r = tired && this.pickSub(T, tired);
      if (r && (tired.en < 0.62 || this.min > 78)) {
        T.subT = this.min;
        this.substitute(T, tired, r);
      }
    }
  }

  // ---------- pênaltis ----------
  startShootout() {
    this.pens = { turn: this.rng.int(0, 1), n: [0, 0], g: [0, 0], marks: [[], []], order: this.teams.map((T) => T.pl.filter((p) => !p.off && !p.gk).sort((a, b) => b.n.sho - a.n.sho)) };
    this.pens.first = this.pens.turn;
    // As cobranças não entram nas estatísticas: guarda tudo para restaurar no fim.
    this.pens.snap = { st: this.teams.map((T) => ({ ...T.st })), p: this.all.map((p) => [p.note, p.sh, p.sv, p.g]) };
    this.teams[0].dir = 1;
    this.teams[1].dir = 1; // todos cobram no mesmo gol
    this.nextPen();
  }
  nextPen() {
    const P = this.pens;
    P.wait = false;
    this.holder = null;
    this.penDive = null;
    const [a, b] = P.g;
    const [na, nb] = P.n;
    const ra = Math.max(0, 5 - na);
    const rb = Math.max(0, 5 - nb);
    const sudden = na >= 5 && nb >= 5;
    if (sudden ? na === nb && a !== b : a > b + rb || b > a + ra) {
      P.done = true;
      this.teams.forEach((T, i) => Object.assign(T.st, P.snap.st[i]));
      this.all.forEach((p, i) => ([p.note, p.sh, p.sv, p.g] = P.snap.p[i]));
      this.finish();
      return;
    }
    if (na + nb > 0) P.turn = 1 - P.turn;
    const i = P.turn;
    this.teams[i].dir = 1;
    this.teams[1 - i].dir = -1;
    this.setRestart('penalty', i, F.L - F.PS, 0, true);
  }
  // Durante a cobrança só o batedor e o goleiro se mexem.
  penStep(inp) {
    const k = this.keeper(1 - this.pens.turn);
    const tk = this.restart.taker;
    for (const p of this.all) {
      if (p.off) continue;
      if (p.act) runAct(this, p);
      p.dx = p.dz = p.sp = 0;
      if (p === k && this.phase === 'play') keeperThink(this, p, inp);
      else if (p === tk && this.phase === 'play') p.look = Math.atan2(this.ball.x - p.x, this.ball.z - p.z);
      movePlayer(this, p);
    }
    this.ballStep();
    if (this.phase === 'play') {
      const b = this.ball;
      const dt = this.t - this.kick.t;
      if (b.in && Math.abs(b.x) > F.L + R) this.penResult(true);
      else if (this.holder || Math.abs(b.x) > F.L + 1 || dt > 3 || (dt > 0.7 && (b.vx < 0.5 || b.x < F.L - 12))) this.penResult(false);
    }
    this.officials();
  }
  penResult(ok) {
    const P = this.pens;
    if (!P || P.wait) return;
    P.wait = true;
    P.n[P.turn]++;
    if (ok) P.g[P.turn]++;
    P.marks[P.turn].push(ok);
    this.phase = 'penwait';
    this.phT = 0;
    this.emit('pen', { team: P.turn, ok, g: P.g.slice(), p: this.restart.taker });
  }
  winner() {
    if (this.score[0] !== this.score[1]) return this.score[0] > this.score[1] ? 0 : 1;
    if (this.pens && this.pens.done) return this.pens.g[0] > this.pens.g[1] ? 0 : 1;
    return -1;
  }

  // ---------- arbitragem (visual) ----------
  officials() {
    const b = this.ball;
    const mv = (o, tx, tz, vmax) => {
      const dx = tx - o.x;
      const dz = tz - o.z;
      const d = hyp(dx, dz);
      const v = Math.min(vmax, d * 0.9) * (d > 0.4 ? 1 : 0);
      const k = 1 - Math.exp(-3 * DT);
      o.vx += ((d ? dx / d : 0) * v - o.vx) * k;
      o.vz += ((d ? dz / d : 0) * v - o.vz) * k;
      o.x += o.vx * DT;
      o.z += o.vz * DT;
      const want = Math.atan2(b.x - o.x, b.z - o.z);
      o.face += angDiff(o.face, want) * (1 - Math.exp(-6 * DT));
      if (o.sig && this.t > o.sig.until) o.sig = null;
    };
    const s = Math.sign(b.x) || 1;
    mv(this.ref, clamp(b.x * 0.86 - s * 6, -40, 40), clamp(b.z * 0.6 + (b.z > 0 ? -7 : 7), -26, 26), 7.4);
    // Assistentes acompanham a linha de impedimento da sua metade.
    this.lines.forEach((o, i) => {
      const side = i === 0 ? -1 : 1;
      const def = this.teams[0].dir === side ? this.teams[1] : this.teams[0];
      const xs = def.pl.filter((p) => !p.off).map((p) => p.x * side).sort((q, w) => w - q);
      const line = Math.max(xs[1] || 0, b.x * side, 0);
      mv(o, side * clamp(line, 0, F.L), i === 0 ? F.W + 1.3 : -F.W - 1.3, 8);
      o.z = i === 0 ? F.W + 1.3 : -F.W - 1.3;
    });
  }

  // ---------- jogador controlado ----------
  userSwitch(inp) {
    const U = this.user;
    const T = this.teams[U.team];
    const can = (p) => p && !p.off && !p.gk;
    if (this.phase === 'set') {
      if (this.restart.team === U.team) U.sel = this.restart.taker;
      else if (!can(U.sel)) U.sel = T.pl.find(can);
      return;
    }
    if (this.phase !== 'play') return;
    const b = this.ball;
    if (this.ctrl && this.ctrl.team === U.team) {
      U.sel = this.ctrl;
      return;
    }
    if (this.holder && this.holder.team === U.team) {
      U.sel = this.holder;
      return;
    }
    const rec = this.kick.to;
    if (rec && this.kick.team === U.team && rec.team === U.team && !rec.gk && this.t - this.kick.t < 3 && !this.kick.cut) {
      U.sel = rec;
      return;
    }
    const best = (skip) => {
      let r = null;
      let bd = 1e9;
      for (const p of T.pl) {
        if (!can(p) || p === skip || (p.act && p.act.k === 'fall')) continue;
        // Prefere quem está entre a bola e o próprio gol.
        const goalSide = (b.x - p.x) * T.dir > -1 ? 0 : 7;
        const d = hyp(p.x - b.x - b.vx * 0.4, p.z - b.z - b.vz * 0.4) + goalSide + (T.chase === p ? -3 : 0);
        if (d < bd) {
          bd = d;
          r = p;
        }
      }
      return [r, bd];
    };
    if (!can(U.sel)) {
      U.sel = best()[0];
      return;
    }
    if (inp.sw) {
      const [r] = best(U.sel);
      if (r) U.sel = r;
      U.swT = this.t;
      return;
    }
    if (this.t - U.swT > 1.1 && !(U.sel.act && U.sel.act.k !== 'jump')) {
      const [r, d] = best();
      const cur = hyp(U.sel.x - b.x, U.sel.z - b.z);
      const quiet = hyp(inp.x, inp.z) < 0.3;
      if (r && r !== U.sel && cur > d + (quiet ? 4 : 11)) {
        U.sel = r;
        U.swT = this.t;
      }
    }
  }

  finalNotes() {
    const w = this.winner();
    for (const p of this.all) {
      p.note += w === p.team ? 0.35 : w === -1 ? 0.05 : -0.25;
      const ga = this.score[1 - p.team];
      const back = p.gk || FORMATIONS[this.T(p).form][p.slot][1] < 0.2;
      if (back) p.note += ga === 0 ? 0.55 : ga >= 3 ? -0.35 : 0;
      p.note += Math.min(0.6, p.ok * 0.018) - Math.min(0.4, (p.pa - p.ok) * 0.03) + p.tk * 0.09 + p.sv * 0.17;
      p.note = clamp(p.note, 3.5, 10);
    }
  }
  best() {
    return this.all.filter((p) => !p.off).sort((a, b) => b.note - a.note)[0];
  }

  // Proximidade do adversário mais perto (m).
  pressure(p) {
    let d = 99;
    for (const q of this.opp(p.team).pl) if (!q.off && !(q.act && q.act.k === 'fall')) d = Math.min(d, hyp(q.x - p.x, q.z - p.z));
    return d;
  }
}

// Probabilidade de gol por posição (relativa ao ataque), sem marcação.
export function xgAt(bx, z) {
  const dx = Math.max(0.3, F.L - bx);
  const d = hyp(dx, z);
  const th = Math.atan2(F.GW * 2 * dx, dx * dx + z * z - F.GW * F.GW);
  const ang = th < 0 ? th + Math.PI : th;
  return sat((1 / (1 + Math.exp(-(0.55 - 0.15 * d + 0.9 * ang)))) * Math.min(1, ang / 0.45));
}
export { startAct };
