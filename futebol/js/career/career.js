// Modo carreira: temporada completa com três divisões, copas, mercado, treino,
// finanças e diretoria. Só dados — a tela fica em ui/career.js — para que uma
// temporada inteira possa ser testada em Node.
import { Rng, clamp, hashStr, money } from '../util.js';
import { CLUBS, clubById, pickKits, DIVS } from '../data/clubs.js';
import { makeSquad, makePlayer, numberSquad, overall, valueOf, wageOf, POS, POS_NAME, setNextId, fitFor } from '../data/players.js';
import { autoLineup, autoBench, bestFormation, lineupStrength, FORMATIONS, TACTIC_DEFAULT } from '../sim/tactics.js';
import { rollWeather } from '../sim/env.js';
import { quickMatch } from './quick.js';

export const COMP = { L: 'Campeonato', C: 'Copa Nacional', T: 'Taça dos Campeões', S: 'Supercopa' };
const CUP_ROUNDS = ['Primeira fase', 'Oitavas de final', 'Quartas de final', 'Semifinal', 'Final'];
const LEAGUE_WEEK = Array.from({ length: 18 }, (_, r) => 2 + r * 2);
const CUP_WEEK = [5, 11, 19, 27, 37];
const T_WEEK = [3, 7, 9, 13, 15, 17, 25, 33];
export const SEASON_END = 39 * 7;
const WINDOWS = [[0, 9 * 7 - 1], [22 * 7, 28 * 7 - 1]];
const PRIZE = { L: [[9e6, 5e6, 3.2e6, 2.4e6, 1.8e6, 1.4e6, 1.1e6, 9e5, 6e5, 4e5], [3e6, 2e6, 1.2e6, 9e5, 7e5, 5.5e5, 4.5e5, 3.5e5, 2.5e5, 1.5e5], [9e5, 6e5, 4e5, 3e5, 2.4e5, 1.9e5, 1.5e5, 1.2e5, 9e4, 6e4]], C: [15e4, 35e4, 9e5, 2e6, 35e5, 8e6], T: [6e5, 2.5e6, 7e6], S: [8e5, 2.5e6] };
export const FOCUS = {
  geral: { name: 'Equilibrado', w: {} },
  fisico: { name: 'Físico', w: { pac: 1.6, phy: 2, sta: 2.4 } },
  tecnico: { name: 'Técnico', w: { pas: 2.2, dri: 2.2 } },
  ataque: { name: 'Finalização', w: { sho: 2.6, hea: 1.4, dri: 1.2 } },
  defesa: { name: 'Marcação', w: { def: 2.6, hea: 1.4, phy: 1.2, gk: 1.6 } },
};
export const INTENS = { leve: { name: 'Leve', g: 0.75, r: 1.25, i: 0.6 }, normal: { name: 'Normal', g: 1, r: 1, i: 1 }, forte: { name: 'Forte', g: 1.35, r: 0.72, i: 1.7 } };
export const FAC = {
  ct: { name: 'Centro de treinamento', d: 'Acelera a evolução do elenco' },
  base: { name: 'Categorias de base', d: 'Revela jovens melhores no fim do ano' },
  med: { name: 'Departamento médico', d: 'Recupera fôlego e lesões mais rápido' },
  est: { name: 'Estádio', d: 'Aumenta a capacidade em 15%' },
};
const INJ = [['Pancada', 4, 9], ['Estiramento na coxa', 14, 30], ['Entorse no tornozelo', 12, 28], ['Lesão no joelho', 40, 90], ['Fadiga muscular', 6, 13], ['Fratura no pé', 60, 110]];
const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const wageBase = (rep) => 25 * 900 * Math.pow(1.135, 55 + (rep - 58) * 0.82 - 45);
const PACKK = ['id', 'n', 'nat', 'pos', 'age', 'foot', 'h', 'skin', 'hair', 'hc', 'beard', 'num', 'fit', 'mor', 'form', 'inj', 'injN', 'sus', 'yel', 'ctr', 'pot', 'val', 'wage', 'hap'];
const AK = ['pac', 'sho', 'pas', 'dri', 'def', 'phy', 'hea', 'sta', 'gk'];
const SK = ['j', 'g', 'a', 'ca', 'cv', 'r'];
const r1 = (v) => Math.round(v * 10) / 10;

const pack = (p) => [PACKK.map((k) => (k === 'form' || k === 'fit' ? r1(p[k]) : p[k] === undefined ? 0 : p[k])), AK.map((k) => Math.round(p.a[k] * 100) / 100), SK.map((k) => r1(p.st[k]))];
const unpack = ([v, a, s]) => {
  const p = { a: {}, st: {} };
  PACKK.forEach((k, i) => (p[k] = v[i]));
  AK.forEach((k, i) => (p.a[k] = a[i]));
  SK.forEach((k, i) => (p.st[k] = s[i]));
  p.ovr = overall(p);
  return p;
};

export class Career {
  constructor(s) {
    this.s = s;
    this.rng = new Rng(s.rs || s.seed || 1);
  }

  // ---------- criar, salvar e abrir ----------
  static create(o) {
    const s = {
      v: 1, seed: o.seed || (Math.random() * 1e9) | 0, year: o.year || new Date(Date.now() + 75 * 864e5).getFullYear(), day: 0, club: o.club, mgr: { name: o.name || 'Técnico', rep: 40, t: 0 },
      diff: o.diff || 'normal', half: o.half || 3, divs: {}, T: {}, news: [], offers: [], free: [], hist: [], mail: 0,
      train: { focus: 'geral', int: 'normal' }, fac: { ct: 1, base: 1, med: 1, est: 1 }, work: null, champs: null, done: {},
    };
    const c = new Career(s);
    for (const cl of CLUBS) {
      s.divs[cl.id] = cl.div;
      const sq = makeSquad(c.rng, cl);
      const form = bestFormation(sq);
      s.T[cl.id] = { sq, form, tac: { ...TACTIC_DEFAULT }, xi: [], bench: [], cash: Math.round(wageBase(cl.rep) * 11), rep: cl.rep, cap: cl.cap };
      s.T[cl.id].inc = [Math.round(c.wageBill(cl.id) * 0.97), cl.rep, cl.div];
    }
    // Primeiro ano: os mais fortes herdam as vagas das copas.
    const A = CLUBS.filter((x) => x.div === 0).sort((x, y) => y.rep - x.rep).map((x) => x.id);
    s.champs = { L0: A[0], L1: null, C: A[1], order: A };
    s.free = Array.from({ length: 24 }, () => makePlayer(c.rng, c.rng.pick(POS), c.rng.range(52, 74)));
    c.newSeason();
    c.setBoard();
    c.news('Novo técnico', `${s.mgr.name} é apresentado no ${c.club.name}. ${s.board.txt}.`, 'clube');
    return c;
  }
  serialize() {
    const s = this.s;
    s.rs = this.rng.s;
    const T = {};
    for (const id in s.T) T[id] = { ...s.T[id], sq: s.T[id].sq.map(pack) };
    return { ...s, T, free: s.free.map(pack) };
  }
  static restore(d) {
    const s = { ...d, T: {}, free: d.free.map(unpack) };
    let mx = 0;
    for (const id in d.T) {
      s.T[id] = { ...d.T[id], sq: d.T[id].sq.map(unpack) };
      for (const p of s.T[id].sq) mx = Math.max(mx, p.id);
    }
    for (const p of s.free) mx = Math.max(mx, p.id);
    setNextId(mx + 1);
    return new Career(s);
  }

  // ---------- atalhos ----------
  get club() {
    return clubById(this.s.club);
  }
  get me() {
    return this.s.T[this.s.club];
  }
  get div() {
    return this.s.divs[this.s.club];
  }
  date(d = this.s.day) {
    // Dia 0 = primeira segunda-feira de fevereiro
    const f = new Date(Date.UTC(this.s.year, 1, 1));
    const off = (8 - f.getUTCDay()) % 7;
    return new Date(Date.UTC(this.s.year, 1, 1 + off + d));
  }
  dateText(d = this.s.day, wd = true) {
    const x = this.date(d);
    return `${wd ? `${WD[x.getUTCDay()]}, ` : ''}${x.getUTCDate()} ${MO[x.getUTCMonth()]}`;
  }
  windowOpen(d = this.s.day) {
    return WINDOWS.some(([a, b]) => d >= a && d <= b);
  }
  windowText() {
    const w = WINDOWS.find(([a, b]) => this.s.day <= b);
    if (!w) return 'Janela fechada até a próxima temporada';
    return this.s.day >= w[0] ? `Janela aberta até ${this.dateText(w[1], false)}` : `Janela abre em ${this.dateText(w[0], false)}`;
  }
  findPlayer(id) {
    for (const c in this.s.T) {
      const p = this.s.T[c].sq.find((q) => q.id === id);
      if (p) return { p, club: c };
    }
    const p = this.s.free.find((q) => q.id === id);
    return p ? { p, club: null } : null;
  }
  news(t, x, k = 'geral', big = false) {
    this.s.news.unshift({ d: this.s.day, y: this.s.year, t, x, k, big, n: 1 });
    if (this.s.news.length > 70) this.s.news.length = 70;
  }
  clubsIn(div) {
    return CLUBS.filter((c) => this.s.divs[c.id] === div).map((c) => c.id);
  }

  // ---------- temporada ----------
  newSeason() {
    const s = this.s;
    const rng = this.rng;
    s.day = 0;
    s.done = {};
    s.art = {};
    s.seasonFin = { ing: 0, cotas: 0, premios: 0, vendas: 0, salarios: 0, compras: 0, obras: 0, outros: 0 };
    s.finW = [];
    s.L = [0, 1, 2].map((d) => {
      const ids = rng.shuffle(this.clubsIn(d));
      return { fx: roundRobin(ids), tb: Object.fromEntries(ids.map((id) => [id, row()])) };
    });
    // Copa Nacional: 30 clubes, dois isentos na primeira fase
    const by = [s.champs.L0, s.champs.C].filter((v, i, a) => v && a.indexOf(v) === i);
    const rest = CLUBS.map((c) => c.id).filter((id) => !by.includes(id)).sort((a, b) => s.T[b].rep - s.T[a].rep);
    while (by.length < 2) by.push(rest.shift());
    const top = rng.shuffle(rest.slice(0, 14));
    const low = rng.shuffle(rest.slice(14));
    // O time de menor reputação joga em casa na primeira fase.
    s.C = { rounds: [top.map((t, i) => ({ h: low[i], a: t }))], byes: by };
    // Taça dos Campeões: oito clubes em dois grupos
    const q = [];
    const add = (id) => id && !q.includes(id) && q.length < 8 && q.push(id);
    [s.champs.L0, s.champs.C, s.champs.L1].forEach(add);
    s.champs.order.forEach(add);
    CLUBS.map((c) => c.id).sort((a, b) => s.T[b].rep - s.T[a].rep).forEach(add);
    q.sort((a, b) => s.T[b].rep - s.T[a].rep);
    const g = [[], []];
    for (let i = 0; i < 8; i += 2) {
      const f = rng.chance(0.5) ? 0 : 1;
      g[f].push(q[i]);
      g[1 - f].push(q[i + 1]);
    }
    s.Tc = { groups: g, fx: g.map((x) => roundRobin(x.slice())), tb: g.map((x) => Object.fromEntries(x.map((id) => [id, row()]))), ko: [] };
    const run = s.champs.C !== s.champs.L0 ? s.champs.C : s.champs.order.find((id) => id !== s.champs.L0);
    s.S = { h: s.champs.L0, a: run };
    s.cal = [{ d: 6, c: 'S', r: 0 }];
    LEAGUE_WEEK.forEach((w, r) => s.cal.push({ d: w * 7 + 6, c: 'L', r }));
    CUP_WEEK.forEach((w, r) => s.cal.push({ d: w * 7 + (r === 4 ? 5 : 2), c: 'C', r }));
    T_WEEK.forEach((w, r) => s.cal.push({ d: w * 7 + (r === 7 ? 5 : 2), c: 'T', r }));
    s.cal.sort((a, b) => a.d - b.d);
    for (const id in s.T) for (const p of s.T[id].sq) Object.assign(p, { yel: 0, sus: 0, st: { j: 0, g: 0, a: 0, ca: 0, cv: 0, r: 0 } });
  }
  setBoard() {
    const s = this.s;
    const ids = this.clubsIn(this.div).sort((a, b) => s.T[b].rep - s.T[a].rep);
    const k = ids.indexOf(s.club) + 1;
    const d = this.div;
    let pos;
    let txt;
    if (k <= 2) {
      pos = d === 0 ? 2 : 2;
      txt = d === 0 ? 'A diretoria quer brigar pelo título: termine entre os dois primeiros' : 'A meta é o acesso: termine entre os dois primeiros';
    } else if (k <= 5) {
      pos = 5;
      txt = 'A diretoria espera a metade de cima da tabela: fique entre os cinco primeiros';
    } else if (d === 2) {
      pos = 7;
      txt = 'Elenco modesto: a meta é terminar em sétimo ou melhor';
    } else {
      pos = 8;
      txt = 'A prioridade é não cair: termine em oitavo ou melhor';
    }
    s.board = { conf: 60, pos, txt, cup: k <= 3 && d === 0 ? 2 : d === 2 ? 1 : 1 };
  }

  // ---------- jogos ----------
  fixtures(e) {
    const s = this.s;
    const sc = (q) => (q.length > 2 ? [q[2], q[3]] : undefined);
    if (e.c === 'L') return s.L.flatMap((L, d) => L.fx[e.r].map((q) => ({ h: q[0], a: q[1], div: d, s: sc(q) })));
    if (e.c === 'S') return [s.S];
    if (e.c === 'C') return s.C.rounds[e.r] || [];
    if (e.r < 6) return s.Tc.fx.flatMap((fx, g) => fx[e.r].map((q) => ({ h: q[0], a: q[1], gr: g, s: sc(q) })));
    return s.Tc.ko[e.r - 6] || [];
  }
  roundName(e) {
    if (e.c === 'L') return `${e.r + 1}ª rodada`;
    if (e.c === 'S') return 'Jogo único';
    if (e.c === 'C') return CUP_ROUNDS[e.r];
    return e.r < 6 ? `Grupos, ${e.r + 1}ª rodada` : e.r === 6 ? 'Semifinal' : 'Final';
  }
  compName(e, div = this.div) {
    return e.c === 'L' ? DIVS[div] : COMP[e.c];
  }
  isKO(e) {
    return e.c === 'C' || e.c === 'S' || (e.c === 'T' && e.r >= 6);
  }
  isNeutral(e) {
    return (e.c === 'C' && e.r === 4) || (e.c === 'T' && e.r === 7);
  }
  // Próximos jogos do clube do usuário
  upcoming(n = 5) {
    const s = this.s;
    const out = [];
    for (const e of s.cal) {
      if (s.done[`${e.c}${e.r}`]) continue;
      const f = this.fixtures(e).find((x) => x.h === s.club || x.a === s.club);
      if (f) out.push(this.info(e, f));
      if (out.length >= n) break;
    }
    return out;
  }
  info(e, f) {
    const s = this.s;
    const seed = hashStr(`${s.seed}|${s.year}|${e.c}${e.r}|${f.h}`);
    const rg = new Rng(seed);
    const hour = this.isNeutral(e) ? 16 : e.c === 'C' || e.c === 'T' ? rg.pick([18.5, 21.5, 21.5]) : rg.pick([11, 16, 16, 18.5, 21.5]);
    const venue = this.isNeutral(e) ? CLUBS.filter((c) => c.id !== f.h && c.id !== f.a).sort((a, b) => b.cap - a.cap)[rg.int(0, 2)] : clubById(f.h);
    const weather = rollWeather(rg, venue, this.date(e.d).getUTCMonth(), hour);
    return { e, f, d: e.d, h: f.h, a: f.a, home: f.h === s.club, hour, venue: venue.id, weather, comp: this.compName(e), round: this.roundName(e), ko: this.isKO(e), neutral: this.isNeutral(e), derby: clubById(f.h).city === clubById(f.a).city };
  }
  // Jogos do clube na temporada, feitos e por fazer
  calendar(id = this.s.club) {
    const out = [];
    for (const e of this.s.cal) {
      const f = this.fixtures(e).find((x) => x.h === id || x.a === id);
      if (!f) continue;
      const i = this.info(e, f);
      i.home = f.h === id;
      i.s = f.s;
      i.p = f.p;
      if (f.s) {
        const k = f.h === id ? 0 : 1;
        const d = f.s[k] - f.s[1 - k] || (f.p ? f.p[k] - f.p[1 - k] : 0);
        i.res = d > 0 ? 'V' : d < 0 ? 'D' : 'E';
      }
      out.push(i);
    }
    return out;
  }
  // Jogo do clube marcado para hoje, se houver
  today() {
    if (this.s.fired) return null;
    const n = this.upcoming(1)[0];
    return n && n.d === this.s.day ? n : null;
  }
  // O usuário saiu no meio: o placar vale e os minutos restantes são simulados.
  finishEarly(i, res, min) {
    const q = this.simulate({ ...i, ko: false });
    for (const g of q.log) {
      if (g.k !== 'gol' || g.min <= min || g.min > 90) continue;
      const p = res.players.find((x) => x.rec.id === g.id && !x.out);
      if (!p) continue;
      res.score[g.team]++;
      if (!g.own) {
        p.g++;
        p.note = Math.min(10, p.note + 0.9);
      }
      res.log.push(g);
    }
    if (i.ko && res.score[0] === res.score[1]) res.pens = this.rng.chance(0.5) ? [4, 3] : [3, 4];
    const d = res.score[0] - res.score[1] || (res.pens ? res.pens[0] - res.pens[1] : 0);
    res.winner = d > 0 ? 0 : d < 0 ? 1 : -1;
    // O resto do jogo também pesa nas notas: resultado e um pouco de acaso.
    const left = clamp((90 - min) / 90, 0, 1);
    for (const p of res.players) {
      if (p.out) continue;
      const w = Math.sign(p.team ? -d : d);
      p.note = clamp(p.note + left * (w * 0.35 + this.rng.gauss(0, 0.45)), 3, 10);
    }
    return res;
  }
  // Público (0..1) conforme força, campanha, clima e importância
  crowd(i) {
    const s = this.s;
    const T = s.T[i.venue];
    const h = s.T[i.h];
    const tb = s.L[s.divs[i.h]].tb;
    const pos = standing(tb).findIndex((r) => r.id === i.h);
    let k = 0.42 + (h.rep - 58) * 0.007 + (4 - pos) * 0.022 + (s.T[i.a].rep - h.rep) * 0.006;
    if (i.ko) k += 0.12;
    if (i.neutral || (i.e.c === 'T' && i.e.r > 5)) k += 0.25;
    if (i.derby) k += 0.18;
    k -= { chuva: 0.08, tempestade: 0.16, neve: 0.12, calor: 0.03 }[i.weather.k] || 0;
    k *= clamp(Math.pow(52000 / T.cap, 0.3), 0.9, 1.25);
    return clamp(k + ((hashStr(i.h + i.d) % 100) / 100 - 0.5) * 0.08, 0.12, 1);
  }

  // Escalação válida: troca suspensos e lesionados
  lineup(id) {
    const T = this.s.T[id];
    const mine = id === this.s.club;
    if (!mine) {
      if (!T.fT || this.s.day - T.fT > 35) {
        T.form = bestFormation(T.sq.filter((p) => !p.inj && !p.sus));
        T.fT = this.s.day + 1;
      }
      const xi = autoLineup(T.sq, T.form);
      return { squad: T.sq, xi, bench: autoBench(T.sq, xi), form: T.form, tac: T.tac };
    }
    const ok = (pid) => {
      const p = T.sq.find((q) => q.id === pid);
      return p && !p.inj && !p.sus;
    };
    if (T.xi.length !== 11) T.xi = autoLineup(T.sq, T.form);
    if (T.xi.some((x) => !ok(x))) {
      const used = new Set(T.xi.filter(ok));
      T.xi = T.xi.map((x, i) => {
        if (ok(x)) return x;
        const pos = FORMATIONS[T.form][i][0];
        const c = T.sq.filter((p) => !p.inj && !p.sus && !used.has(p.id)).sort((a, b) => b.ovr * fitFor(b.pos, pos) - a.ovr * fitFor(a.pos, pos))[0] || T.sq.find((p) => !used.has(p.id));
        used.add(c.id);
        return c.id;
      });
    }
    T.bench = T.bench.filter((x) => ok(x) && !T.xi.includes(x)).slice(0, 9);
    if (T.bench.length < 9) for (const x of autoBench(T.sq, [...T.xi, ...T.bench], 12)) if (T.bench.length < 9) T.bench.push(x);
    return { squad: T.sq, xi: T.xi, bench: T.bench, form: T.form, tac: T.tac };
  }
  // Configuração para a partida em 3D
  matchCfg(i, extra = {}) {
    const mk = (id) => {
      const L = this.lineup(id);
      const by = (x) => L.squad.find((p) => p.id === x);
      return { club: clubById(id), players: L.xi.map(by), bench: L.bench.map(by).filter(Boolean), form: L.form, tac: { ...L.tac } };
    };
    const A = mk(i.h);
    const B = mk(i.a);
    const k = pickKits(A.club, B.club);
    A.kit = k[0];
    B.kit = k[1];
    const V = clubById(i.venue);
    return { teams: [A, B], weather: i.weather, alt: V.alt, half: this.s.half, diff: this.s.diff, user: i.home ? 0 : 1, knockout: i.ko, neutral: i.neutral, seed: this.rng.int(1, 1e9), ...extra };
  }
  // Simula o jogo do usuário sem entrar em campo
  simulate(i) {
    return quickMatch(this.rng, this.lineup(i.h), this.lineup(i.a), { knockout: i.ko, neutral: i.neutral, weather: i.weather, alt: clubById(i.venue).alt });
  }

  // ---------- passar o tempo ----------
  // Avança até o próximo jogo do usuário. Devolve { match }, { stop } ou { end }.
  advance(oneDay = false) {
    const s = this.s;
    for (let g = 0; g < 400; g++) {
      const ev = s.cal.filter((e) => e.d === s.day && !s.done[`${e.c}${e.r}`]);
      for (const e of ev) {
        const f = this.fixtures(e).find((x) => x.h === s.club || x.a === s.club);
        if (f && !s.fired) return { match: this.info(e, f) };
        this.playRound(e, null, null);
      }
      if (s.day >= SEASON_END) return { end: true };
      s.day++;
      this.daily();
      if (s.fired) return { stop: 'demissao' };
      if (this.stopFor) {
        const r = this.stopFor;
        this.stopFor = null;
        return { stop: r };
      }
      if (oneDay) return { stop: 'dia' };
    }
    return { end: true };
  }
  // Fecha o jogo do usuário e simula o restante da rodada.
  finishMatch(i, res) {
    this.playRound(i.e, i, res);
    const s = this.s;
    const k = i.home ? 0 : 1;
    const won = res.winner === k;
    const lost = res.winner === 1 - k;
    const mine = s.T[s.club];
    const opp = s.T[i.home ? i.a : i.h];
    const exp = (mine.rep - opp.rep) * 0.09 + (i.home ? 0.6 : -0.6);
    const w = i.e.c === 'L' ? 1 : 1.25;
    s.board.conf = clamp(s.board.conf + (won ? 3.8 - exp * 0.5 : lost ? -3 - exp * 0.55 : -0.1 - exp * 0.6) * w, 0, 100);
    s.mgr.rep = clamp(s.mgr.rep + (won ? 0.35 : lost ? -0.3 : 0), 5, 99);
    if (i.home) {
      const V = s.T[i.venue];
      const att = Math.round(V.cap * this.crowd(i));
      const price = [48, 30, 20][this.div] * (i.ko ? 1.2 : 1);
      this.cash(att * price * 0.55, 'ing');
      res.att = att;
    } else res.att = Math.round(s.T[i.venue].cap * this.crowd(i));
    // Moral
    for (const p of mine.sq) {
      const pl = res.players.find((q) => q.rec.id === p.id);
      p.mor = clamp(p.mor + (won ? 2.2 : lost ? -2 : 0) + (pl ? 0.6 : p.ovr > lineupStrength(mine.sq, mine.xi, mine.form).all ? -1.4 : -0.3), 15, 100);
    }
    if (s.board.conf <= 4 && !s.fired) this.fire();
    return { round: this.fixtures(i.e) };
  }

  playRound(e, mine, res) {
    const s = this.s;
    for (const f of this.fixtures(e)) {
      if (f.s) continue;
      const isMine = mine && f.h === mine.h && f.a === mine.a;
      let r = res;
      let inf = mine;
      if (!isMine) {
        inf = this.info(e, f);
        r = quickMatch(this.rng, this.lineup(f.h), this.lineup(f.a), { knockout: this.isKO(e), neutral: this.isNeutral(e), weather: inf.weather, alt: clubById(inf.venue).alt });
      }
      this.apply(e, f, r);
    }
    s.done[`${e.c}${e.r}`] = 1;
    this.afterRound(e);
  }

  apply(e, f, r) {
    const s = this.s;
    f.s = r.score.slice();
    if (r.pens) f.p = r.pens.slice();
    f.w = r.winner;
    if (e.c === 'L') {
      const x = s.L[f.div].fx[e.r].find((q) => q[0] === f.h);
      x[2] = f.s[0];
      x[3] = f.s[1];
    }
    if (e.c === 'T' && e.r < 6) {
      const x = s.Tc.fx[f.gr][e.r].find((q) => q[0] === f.h);
      x[2] = f.s[0];
      x[3] = f.s[1];
    }
    const table = e.c === 'L' ? s.L[f.div].tb : e.c === 'T' && e.r < 6 ? s.Tc.tb[f.gr] : null;
    if (table) {
      const put = (id, a, b) => {
        const t = table[id];
        t.j++;
        t.gp += a;
        t.gc += b;
        if (a > b) t.v++;
        else if (a === b) t.e++;
        else t.d++;
        t.p += a > b ? 3 : a === b ? 1 : 0;
        t.f = ((t.f || '') + (a > b ? 'V' : a === b ? 'E' : 'D')).slice(-5);
      };
      put(f.h, f.s[0], f.s[1]);
      put(f.a, f.s[1], f.s[0]);
    }
    const key = e.c === 'L' ? `L${f.div}` : e.c;
    const art = s.art[key] || (s.art[key] = {});
    const played = new Map();
    for (const q of r.players) played.set(q.rec.id, q);
    for (const side of [f.h, f.a]) {
      for (const p of s.T[side].sq) {
        const q = played.get(p.id);
        if (!q) {
          if (p.sus > 0) p.sus--;
          p.form += (6.4 - p.form) * 0.06;
          continue;
        }
        p.st.r = (p.st.r * p.st.j + q.note) / (p.st.j + 1);
        p.st.j++;
        p.st.g += q.g;
        p.st.a += q.as;
        p.form += (q.note - p.form) * 0.3;
        if (q.g) art[p.id] = (art[p.id] || 0) + q.g;
        const load = q.out || q.subIn ? 0.6 : 1;
        p.fit = clamp(p.fit - load * (27 - p.a.sta * 0.13 + Math.max(0, p.age - 30) * 0.8), 30, 100);
        if (q.yc) {
          p.st.ca += Math.min(1, q.yc);
          if (!q.rc) p.yel++;
          if (p.yel >= 3) {
            p.yel = 0;
            p.sus += 1;
            if (side === s.club) this.news(`${p.n} está suspenso`, 'Terceiro cartão amarelo. Fica fora do próximo jogo.', 'elenco');
          }
        }
        if (q.rc) {
          p.st.cv++;
          p.sus += q.yc >= 2 ? 1 : this.rng.int(1, 2);
          if (side === s.club) this.news(`${p.n} está suspenso`, `Expulso, cumpre ${p.sus} jogo${p.sus > 1 ? 's' : ''}.`, 'elenco');
        }
        if (q.hurt) this.hurt(p, side);
      }
    }
  }
  hurt(p, side) {
    const [n, a, b] = this.rng.weighted(INJ, [5, 3, 3, 1, 4, 0.6]);
    p.inj = Math.round(this.rng.int(a, b) * (side === this.s.club ? 1.08 - this.s.fac.med * 0.08 : 1));
    p.injN = n;
    if (side === this.s.club) this.news(`${p.n} no departamento médico`, `${n}. Volta em cerca de ${p.inj} dias.`, 'elenco');
  }

  afterRound(e) {
    const s = this.s;
    const rng = this.rng;
    const W = (t) => (t.w === 0 ? t.h : t.a);
    if (e.c === 'C') {
      const R = s.C.rounds[e.r];
      const win = R.map(W);
      for (const t of R) {
        const lose = t.w === 0 ? t.a : t.h;
        if (lose === s.club) {
          this.cash(PRIZE.C[e.r], 'premios');
          this.news(`Fim da linha na Copa Nacional`, `Eliminado na fase: ${CUP_ROUNDS[e.r].toLowerCase()}.`, 'copa');
        }
      }
      if (e.r === 0) win.push(...s.C.byes);
      if (e.r < 4) {
        rng.shuffle(win);
        const nx = [];
        for (let i = 0; i < win.length; i += 2) nx.push({ h: win[i], a: win[i + 1] });
        s.C.rounds.push(nx);
        const mine = nx.find((t) => t.h === s.club || t.a === s.club);
        if (mine) {
          if (e.r > 0) s.board.conf = clamp(s.board.conf + 3, 0, 100);
          this.news(`Classificado na Copa Nacional`, `O sorteio colocou ${clubById(mine.h).name} e ${clubById(mine.a).name} frente a frente: ${CUP_ROUNDS[e.r + 1].toLowerCase()}.`, 'copa');
        }
      } else this.title('C', win[0]);
    }
    if (e.c === 'T') {
      if (e.r === 5) {
        const q = s.Tc.tb.map((t) => standing(t).map((x) => x.id));
        s.Tc.ko = [[{ h: q[0][0], a: q[1][1] }, { h: q[1][0], a: q[0][1] }]];
        if (s.Tc.groups.flat().includes(s.club)) {
          const ok = s.Tc.ko[0].some((t) => t.h === s.club || t.a === s.club);
          this.cash(PRIZE.T[0], 'premios');
          this.news(ok ? 'Vaga na semifinal da Taça' : 'Fora da Taça dos Campeões', ok ? 'O time está entre os quatro melhores da competição.' : 'O time para na fase de grupos.', 'copa');
        }
      } else if (e.r === 6) {
        s.Tc.ko.push([{ h: W(s.Tc.ko[0][0]), a: W(s.Tc.ko[0][1]) }]);
      } else if (e.r === 7) this.title('T', W(s.Tc.ko[1][0]));
    }
    if (e.c === 'S') this.title('S', W(s.S));
    if (e.c === 'L') {
      const st = standing(s.L[this.div].tb);
      const pos = st.findIndex((r) => r.id === s.club) + 1;
      if (e.r === 17) {
        for (const d of [0, 1, 2]) this.title(`L${d}`, standing(s.L[d].tb)[0].id);
      } else if ((e.r + 1) % 6 === 0) this.news(`${e.r + 1}ª rodada da ${DIVS[this.div]}`, `O ${this.club.name} está em ${pos}º lugar com ${st[pos - 1].p} pontos. Líder: ${clubById(st[0].id).name}, ${st[0].p}.`, 'tabela');
    }
  }
  title(k, id) {
    const s = this.s;
    (s.titles || (s.titles = {}))[k] = id;
    const name = k[0] === 'L' ? DIVS[Number(k[1])] : COMP[k];
    const mine = id === s.club;
    if (mine) {
      const pr = k === 'C' ? PRIZE.C[5] : k === 'T' ? PRIZE.T[2] : k === 'S' ? PRIZE.S[1] : 0;
      if (pr) this.cash(pr, 'premios');
      s.board.conf = clamp(s.board.conf + 18, 0, 100);
      s.mgr.t++;
      s.mgr.rep = clamp(s.mgr.rep + (k === 'S' ? 2 : 6), 0, 99);
      this.lastTitle = name;
    }
    this.news(mine ? `Campeão! ${name}` : `${clubById(id).name} é campeão`, mine ? `O ${this.club.name} levanta a taça: ${name} ${s.year}.` : `${name} ${s.year}.`, 'taca', mine);
  }

  // ---------- rotina diária e semanal ----------
  daily() {
    const s = this.s;
    const rng = this.rng;
    for (const id in s.T) {
      const mine = id === s.club;
      const k = mine ? INTENS[s.train.int].r * (1 + (s.fac.med - 1) * 0.07) : 1;
      for (const p of s.T[id].sq) {
        if (p.inj > 0) {
          p.inj--;
          if (!p.inj) {
            p.injN = 0;
            p.fit = Math.min(p.fit, 78);
            if (mine) this.news(`${p.n} está recuperado`, 'Liberado pelo departamento médico.', 'elenco');
          }
        }
        p.fit = Math.min(100, p.fit + (2.6 + p.a.sta * 0.028 - Math.max(0, p.age - 30) * 0.12) * k);
      }
    }
    if (s.work && s.day >= s.work.d) {
      const w = s.work;
      s.work = null;
      s.fac[w.k]++;
      if (w.k === 'est') s.T[s.club].cap = Math.round((s.T[s.club].cap * 1.15) / 500) * 500;
      this.news('Obra concluída', `${FAC[w.k].name} agora está no nível ${s.fac[w.k]}.`, 'clube');
    }
    s.offers = s.offers.filter((o) => o.d >= s.day);
    if (s.day % 7 === 0) this.weekly();
    if (WINDOWS.some(([a]) => a === s.day)) this.news('Janela de transferências aberta', this.windowText() + '.', 'mercado');
  }
  cash(v, k) {
    this.me.cash = Math.round(this.me.cash + v);
    if (k) this.s.seasonFin[k] += Math.round(v);
    this.wk = (this.wk || 0) + v;
  }
  wageBill(id = this.s.club) {
    return this.s.T[id].sq.reduce((a, p) => a + p.wage, 0);
  }
  weekIncome() {
    // Cotas de TV e patrocínio: partem da folha inicial do clube e acompanham a
    // reputação e a divisão.
    const T = this.me;
    return Math.round((T.inc[0] * Math.pow(1.105, T.rep - T.inc[1]) * Math.pow(1.45, T.inc[2] - this.div)) / 1000) * 1000;
  }
  weekly() {
    const s = this.s;
    const rng = this.rng;
    this.cash(this.weekIncome(), 'cotas');
    this.cash(-this.wageBill(), 'salarios');
    s.finW.push(Math.round(this.me.cash));
    if (this.me.cash < 0 && s.day % 28 === 0) {
      s.board.conf = clamp(s.board.conf - 5, 0, 100);
      this.news('Caixa no vermelho', 'A diretoria pede cortes na folha ou a venda de jogadores.', 'clube');
    }
    // Diretoria: compara a posição com a meta
    const st = standing(s.L[this.div].tb);
    const me = st.findIndex((r) => r.id === s.club) + 1;
    if (st[me - 1].j >= 4) s.board.conf = clamp(s.board.conf + clamp((s.board.pos - me) * 0.35, -1.1, 1), 0, 100);
    if (s.board.conf < 18 && !s.warn) {
      s.warn = 1;
      this.news('Diretoria preocupada', 'Sem reação nas próximas partidas, o cargo está em risco.', 'clube', true);
    } else if (s.board.conf > 35) s.warn = 0;
    if (s.board.conf <= 4) return this.fire();
    for (const id in s.T) {
      const mine = id === s.club;
      const T = s.T[id];
      if (!mine) T.cash += wageBase(T.rep) * 0.12;
      for (const p of T.sq) this.grow(p, mine);
      if (mine) {
        const inj = INTENS[s.train.int].i;
        for (const p of T.sq) if (!p.inj && rng.chance(0.0022 * inj * (1 + (100 - p.fit) * 0.02))) this.hurt(p, id);
      }
    }
    if (this.windowOpen()) this.market();
  }
  // Evolução semanal: jovens crescem, veteranos perdem.
  grow(p, mine) {
    const s = this.s;
    const age = p.age;
    let g = age <= 19 ? 0.17 : age <= 21 ? 0.13 : age <= 23 ? 0.095 : age <= 26 ? 0.055 : age <= 29 ? 0.012 : age <= 31 ? -0.035 : age <= 33 ? -0.075 : -0.12;
    const jr = p.st.j / Math.max(1, s.day / 9);
    if (g > 0) {
      g *= clamp((p.pot - p.ovr) / 6, 0.04, 1.3) * (0.65 + Math.min(1, jr) * 0.6) * (p.inj ? 0.2 : 1);
      if (mine) g *= INTENS[s.train.int].g * (0.88 + s.fac.ct * 0.12);
    } else if (mine) g *= 1.06 - s.fac.ct * 0.06;
    if (!g) return;
    const W = mine ? FOCUS[s.train.focus].w : {};
    const ks = p.pos === 'GOL' ? ['gk', 'phy', 'pas'] : AK.filter((k) => k !== 'gk');
    let tot = 0;
    for (const k of ks) tot += W[k] || 1;
    for (const k of ks) {
      let q = (g * (W[k] || 1) * ks.length) / tot;
      if (g < 0) q *= k === 'pac' || k === 'sta' ? 1.8 : k === 'pas' || k === 'def' ? 0.4 : 1;
      p.a[k] = clamp(p.a[k] + q, 5, 99);
    }
    const o = p.ovr;
    p.ovr = overall(p);
    if (p.ovr !== o) p.val = valueOf(p);
    if (mine && p.ovr > o && age <= 22 && p.ovr % 3 === 0) this.news(`${p.n} evolui`, `O ${POS_NAME[p.pos].toLowerCase()} de ${age} anos chega a ${p.ovr} de geral.`, 'elenco');
  }

  // ---------- mercado ----------
  asking(p, club) {
    if (!club) return 0;
    const T = this.s.T[club];
    const rank = T.sq.slice().sort((a, b) => b.ovr - a.ovr).indexOf(p);
    const k = (rank < 3 ? 1.75 : rank < 8 ? 1.45 : rank < 14 ? 1.2 : 1) * (p.ctr <= 1 ? 0.72 : 1) * (T.sq.length <= 21 ? 1.3 : 1);
    return Math.round((p.val * k) / 10000) * 10000;
  }
  // Salário pedido para assinar com um clube
  demand(p, id = this.s.club, renew = false) {
    const T = this.s.T[id];
    const step = clamp((p.ovr - (55 + (T.rep - 58) * 0.82)) * 0.03, -0.1, 0.5);
    return Math.max(300, Math.round((wageOf(p) * (1.08 + step + (renew ? (70 - p.mor) * 0.004 : 0) + (p.age < 24 ? 0.05 : 0))) / 100) * 100);
  }
  willJoin(p, id = this.s.club) {
    const T = this.s.T[id];
    const lvl = 55 + (T.rep - 58) * 0.82;
    return p.ovr <= lvl + 9 + (this.s.divs[id] === 0 ? 3 : 0);
  }
  search(q = {}) {
    const s = this.s;
    const out = [];
    const add = (p, club) => {
      if (q.pos && p.pos !== q.pos) return;
      if (q.age === 'jovem' && p.age > 22) return;
      if (q.age === 'pronto' && (p.age < 23 || p.age > 30)) return;
      const ask = this.asking(p, club);
      if (q.max && ask > q.max) return;
      out.push({ p, club, ask, ok: this.willJoin(p) });
    };
    if (q.src !== 'livres') for (const id in s.T) if (id !== s.club) for (const p of s.T[id].sq) add(p, id);
    if (q.src !== 'clubes') for (const p of s.free) add(p, null);
    if (q.can) return out.filter((o) => o.ok).sort((a, b) => b.p.ovr - a.p.ovr).slice(0, 60);
    return out.sort((a, b) => b.p.ovr - a.p.ovr).slice(0, 60);
  }
  // Proposta do usuário. Devolve { ok } ou { msg, counter }
  bid(pid, value) {
    const s = this.s;
    const f = this.findPlayer(pid);
    if (!f || f.club === s.club) return { msg: 'Jogador indisponível.' };
    if (f.club && !this.windowOpen()) return { msg: 'A janela de transferências está fechada. Só dá para contratar jogadores sem clube.' };
    if (this.me.sq.length >= 32) return { msg: 'O elenco já tem 32 jogadores. Venda ou dispense alguém antes.' };
    if (value > this.me.cash) return { msg: 'O caixa do clube não cobre essa proposta.' };
    if (!this.willJoin(f.p)) return { msg: `${f.p.n} não quer jogar num clube deste tamanho agora.` };
    if (!f.club) return { ok: true, fee: 0 };
    const ask = this.asking(f.p, f.club);
    s.bids = s.bids || {};
    const tries = (s.bids[pid] = (s.bids[pid] || 0) + 1);
    if (value >= ask) return { ok: true, fee: value };
    if (value >= ask * 0.88 && this.rng.chance(0.35 + (value / ask - 0.88) * 4)) return { ok: true, fee: value };
    if (tries > 3) return { msg: `O ${clubById(f.club).name} encerrou as conversas.` };
    if (value < ask * 0.6) return { msg: `O ${clubById(f.club).name} nem considera esse valor.` };
    return { msg: `O ${clubById(f.club).name} recusou, mas aceita conversar.`, counter: Math.round((ask * this.rng.range(0.95, 1.02)) / 10000) * 10000 };
  }
  sign(pid, fee, wage, years) {
    const s = this.s;
    const f = this.findPlayer(pid);
    const want = this.demand(f.p);
    if (wage < want * 0.94) return { msg: `${f.p.n} pede pelo menos ${money(want)} por semana.` };
    this.move(f.p, f.club, s.club, fee);
    f.p.wage = wage;
    f.p.ctr = years;
    f.p.mor = clamp(f.p.mor + 8, 0, 100);
    this.news(`${f.p.n} é o novo reforço`, `${POS_NAME[f.p.pos]}, ${f.p.age} anos, ${f.p.ovr} de geral. ${fee ? `Custou ${money(fee)} ao ${clubById(f.club).name}.` : 'Chegou sem custos.'}`, 'mercado', true);
    return { ok: true };
  }
  move(p, from, to, fee) {
    const s = this.s;
    if (from) {
      const T = s.T[from];
      T.sq.splice(T.sq.indexOf(p), 1);
      T.xi = T.xi.filter((x) => x !== p.id);
      T.bench = T.bench.filter((x) => x !== p.id);
      if (from === s.club) this.cash(fee, 'vendas');
      else T.cash += fee;
    } else s.free.splice(s.free.indexOf(p), 1);
    p.num = 0;
    p.lst = 0;
    if (to) {
      const T = s.T[to];
      if (to === s.club) this.cash(-fee, 'compras');
      else T.cash -= fee;
      T.sq.push(p);
      numberSquad(T.sq);
      if (to !== s.club) {
        p.wage = wageOf(p);
        p.ctr = this.rng.int(2, 4);
      }
    } else s.free.push(p);
    s.offers = s.offers.filter((o) => o.p !== p.id);
  }
  // Movimento semanal dos outros clubes e propostas pelos jogadores do usuário
  market() {
    const s = this.s;
    const rng = this.rng;
    const ids = Object.keys(s.T).filter((x) => x !== s.club);
    for (let k = 0; k < 3; k++) {
      const id = rng.pick(ids);
      const T = s.T[id];
      if (T.sq.length > 28) continue;
      const lvl = 55 + (T.rep - 58) * 0.82;
      const need = POS.map((pos) => [Math.max(...T.sq.filter((p) => p.pos === pos).map((p) => p.ovr), 40), pos]).sort((a, b) => a[0] - b[0])[rng.int(0, 2)];
      const cands = [];
      for (const o of ids) if (o !== id && s.T[o].sq.length > 22) for (const p of s.T[o].sq) if (p.pos === need[1] && p.ovr > need[0] + 1 && p.ovr <= lvl + 8 && p.age < 32) cands.push([p, o]);
      if (!cands.length) continue;
      const [p, o] = rng.pick(cands);
      const v = this.asking(p, o);
      if (v > T.cash * 0.7) continue;
      this.move(p, o, id, v);
      if (p.ovr >= 78 || s.divs[id] === this.div) this.news(`${p.n} troca de clube`, `${clubById(o).name} vende ao ${clubById(id).name} por ${money(v)}.`, 'mercado');
    }
    for (const p of this.me.sq) {
      const base = p.lst ? 0.42 : (0.012 + Math.max(0, p.ovr - 74) * 0.0016) * (p.form > 7 ? 1.7 : 1);
      if (!rng.chance(base) || s.offers.some((o) => o.p === p.id)) continue;
      const buyers = ids.filter((id) => {
        const T = s.T[id];
        const lvl = 55 + (T.rep - 58) * 0.82;
        return p.ovr > lvl - 5 && p.ovr < lvl + 9 && T.sq.length < 30;
      });
      if (!buyers.length) continue;
      const b = rng.pick(buyers);
      const v = Math.round((p.val * (p.lst ? rng.range(0.8, 1.1) : rng.range(1.05, 1.6))) / 10000) * 10000;
      s.T[b].cash = Math.max(s.T[b].cash, v * 1.3);
      s.offers.push({ id: rng.int(1, 1e9), p: p.id, from: b, v, d: s.day + 10, max: Math.round(v * rng.range(1.02, 1.3)) });
      this.news(`Proposta por ${p.n}`, `O ${clubById(b).name} oferece ${money(v)}.`, 'mercado', true);
      this.stopFor = 'proposta';
    }
  }
  answer(oid, what) {
    const s = this.s;
    const o = s.offers.find((x) => x.id === oid);
    if (!o) return { msg: 'A proposta expirou.' };
    const p = this.me.sq.find((x) => x.id === o.p);
    if (what === 'sim') {
      if (this.me.sq.length <= 18) return { msg: 'O elenco ficaria com menos de 18 jogadores.' };
      this.move(p, s.club, o.from, o.v);
      this.news(`${p.n} vendido`, `${clubById(o.from).name} paga ${money(o.v)}.`, 'mercado');
      return { ok: true, msg: `${p.n} vendido por ${money(o.v)}.` };
    }
    if (what === 'mais') {
      if (o.up) {
        s.offers.splice(s.offers.indexOf(o), 1);
        return { msg: 'Eles perderam a paciência e saíram da mesa.' };
      }
      o.up = 1;
      if (o.max > o.v * 1.03 && this.rng.chance(0.75)) {
        o.v = Math.round(o.max / 10000) * 10000;
        return { ok: true, msg: `Eles subiram para ${money(o.v)}.` };
      }
      return { msg: 'Eles mantêm o valor. É pegar ou largar.' };
    }
    s.offers.splice(s.offers.indexOf(o), 1);
    if (p && p.ovr >= 76 && this.rng.chance(0.35)) {
      p.mor = clamp(p.mor - 9, 0, 100);
      return { ok: true, msg: `Proposta recusada. ${p.n} ficou contrariado.` };
    }
    return { ok: true, msg: 'Proposta recusada.' };
  }
  renew(pid, wage, years) {
    const p = this.me.sq.find((x) => x.id === pid);
    const want = this.demand(p, this.s.club, true);
    if (p.mor < 30) return { msg: `${p.n} está insatisfeito e não quer renovar agora.` };
    if (wage < want * 0.95) return { msg: `${p.n} recusou. Ele quer algo perto de ${money(want)} por semana.` };
    p.wage = wage;
    p.ctr = years;
    p.mor = clamp(p.mor + 6, 0, 100);
    this.news(`${p.n} renova`, `Novo contrato por ${years} temporada${years > 1 ? 's' : ''}.`, 'elenco');
    return { ok: true, msg: 'Contrato renovado.' };
  }
  release(pid) {
    const p = this.me.sq.find((x) => x.id === pid);
    if (this.me.sq.length <= 18) return { msg: 'O elenco ficaria com menos de 18 jogadores.' };
    const cost = p.wage * 8 * p.ctr;
    if (cost > this.me.cash) return { msg: `A rescisão custa ${money(cost)} e não cabe no caixa.` };
    this.cash(-cost, 'outros');
    this.move(p, this.s.club, null, 0);
    return { ok: true, msg: `${p.n} dispensado. Rescisão: ${money(cost)}.` };
  }
  facCost(k) {
    const l = this.s.fac[k];
    return Math.round((wageBase(this.me.rep) * [0, 5, 9, 15, 24][l] * (k === 'est' ? 1.6 : 1)) / 10000) * 10000;
  }
  build(k) {
    const s = this.s;
    if (s.work) return { msg: 'Já existe uma obra em andamento.' };
    if (s.fac[k] >= 5) return { msg: 'Nível máximo.' };
    const c = this.facCost(k);
    if (c > this.me.cash) return { msg: 'O caixa do clube não cobre a obra.' };
    this.cash(-c, 'obras');
    s.work = { k, d: s.day + 28 + s.fac[k] * 14 };
    return { ok: true, msg: 'Obra iniciada.' };
  }

  // ---------- emprego ----------
  fire() {
    const s = this.s;
    s.fired = true;
    s.mgr.rep = clamp(s.mgr.rep - 8, 5, 99);
    this.news('Demitido', `A diretoria do ${this.club.name} encerra o trabalho de ${s.mgr.name}.`, 'clube', true);
    s.jobs = this.jobList();
  }
  jobList() {
    const s = this.s;
    const max = 58 + s.mgr.rep * 0.36;
    let l = CLUBS.filter((c) => c.id !== s.club && s.T[c.id].rep <= max).sort((a, b) => s.T[b.id].rep - s.T[a.id].rep).slice(0, 8);
    if (l.length < 3) l = CLUBS.filter((c) => c.id !== s.club).sort((a, b) => s.T[a.id].rep - s.T[b.id].rep).slice(0, 4);
    return this.rng.shuffle(l).slice(0, 3).map((c) => c.id);
  }
  takeJob(id) {
    const s = this.s;
    s.club = id;
    s.fired = false;
    s.warn = 0;
    s.jobs = null;
    s.offers = [];
    s.fac = { ct: 1, base: 1, med: 1, est: 1 };
    s.work = null;
    s.T[id].xi = [];
    s.T[id].cash = Math.max(s.T[id].cash, wageBase(s.T[id].rep) * 6);
    this.setBoard();
    this.news('Casa nova', `${s.mgr.name} assume o ${this.club.name}. ${s.board.txt}.`, 'clube', true);
  }

  // ---------- virada de ano ----------
  endSeason() {
    const s = this.s;
    const rng = this.rng;
    const order = [0, 1, 2].map((d) => standing(s.L[d].tb).map((r) => r.id));
    const pos = order[this.div].indexOf(s.club) + 1;
    const oldDiv = this.div;
    this.cash(PRIZE.L[oldDiv][pos - 1], 'premios');
    const art = Object.entries(s.art[`L${oldDiv}`] || {}).sort((a, b) => b[1] - a[1])[0];
    const af = art && this.findPlayer(Number(art[0]));
    const best = [];
    for (const id of order[oldDiv]) for (const p of s.T[id].sq) if (p.st.j >= 10) best.push([p.st.r + p.st.g * 0.02, p, id]);
    best.sort((a, b) => b[0] - a[0]);
    const sum = {
      year: s.year, club: s.club, div: oldDiv, pos, goal: s.board.pos, met: pos <= s.board.pos, up: [], down: [], titles: { ...s.titles }, prize: PRIZE.L[oldDiv][pos - 1],
      art: af ? { n: af.p.n, g: art[1], club: af.club } : null, mvp: best[0] ? { n: best[0][1].n, r: r1(best[0][1].st.r), club: best[0][2] } : null,
      mine: this.me.sq.slice().sort((a, b) => b.st.r * Math.min(1, b.st.j / 10) - a.st.r * Math.min(1, a.st.j / 10)).slice(0, 3).map((p) => ({ n: p.n, j: p.st.j, g: p.st.g, a: p.st.a, r: r1(p.st.r) })), fin: { ...s.seasonFin }, ret: [], out: [], youth: [],
    };
    s.board.conf = clamp(s.board.conf + (pos <= s.board.pos ? 14 : -(pos - s.board.pos) * 5), 0, 100);
    s.mgr.rep = clamp(s.mgr.rep + (s.board.pos - pos) * 1.2, 5, 99);
    // Acesso e queda
    for (const [hi, lo] of [[0, 1], [1, 2]]) {
      const dn = order[hi].slice(8);
      const up = order[lo].slice(0, 2);
      dn.forEach((id) => {
        s.divs[id] = lo;
        sum.down.push([id, lo]);
        s.T[id].rep = clamp(s.T[id].rep - 1.6, 56, 96);
        for (const p of s.T[id].sq) p.wage = Math.round((p.wage * 0.78) / 100) * 100; // cláusula de queda
      });
      up.forEach((id) => {
        s.divs[id] = hi;
        sum.up.push([id, hi]);
        s.T[id].rep = clamp(s.T[id].rep + 2, 56, 96);
      });
    }
    order.forEach((o) => o.forEach((id, i) => (s.T[id].rep = clamp(s.T[id].rep + (4.5 - i) * 0.12, 56, 96))));
    if (s.titles.C) s.T[s.titles.C].rep = Math.min(96, s.T[s.titles.C].rep + 1);
    s.champs = { L0: order[0][0], L1: order[1][0], C: s.titles.C, order: order[0] };
    // Elencos: idade, aposentadoria, contratos, base
    for (const c of CLUBS) {
      const T = s.T[c.id];
      const mine = c.id === s.club;
      const lvl = 55 + (T.rep - 58) * 0.82;
      for (const p of T.sq.slice()) {
        p.age++;
        p.ctr--;
        p.fit = 100;
        p.inj = Math.max(0, p.inj - 60);
        if (!p.inj) p.injN = 0;
        p.form = 6.5;
        p.mor = clamp(p.mor + (68 - p.mor) * 0.4, 20, 100);
        p.val = valueOf(p);
        if (p.age >= 35 && rng.chance(p.age >= 38 ? 1 : 0.28 + (p.age - 35) * 0.2)) {
          T.sq.splice(T.sq.indexOf(p), 1);
          if (mine) sum.ret.push(p.n);
          continue;
        }
        if (p.ctr <= 0) {
          if (!mine && rng.chance(0.82)) {
            p.ctr = rng.int(1, 4);
            p.wage = wageOf(p);
          } else {
            T.sq.splice(T.sq.indexOf(p), 1);
            p.num = 0;
            s.free.push(p);
            if (mine) sum.out.push(p.n);
          }
        }
      }
      // Jovens da base
      const lv = mine ? s.fac.base : 2;
      const n = mine ? rng.int(2, 3 + Math.floor(lv / 2)) : rng.int(1, 3);
      for (let i = 0; i < n && T.sq.length < 32; i++) {
        const y = makePlayer(rng, rng.pick(POS), lvl - 6 + lv * 1.5 + rng.gauss(0, 3), { age: rng.int(16, 18) });
        y.pot = clamp(Math.round(y.ovr + rng.range(9, 20) + lv * 1.6), y.ovr, 95);
        y.ctr = 3;
        y.wage = Math.max(300, Math.round(wageOf(y) * 0.6 / 100) * 100);
        y.val = valueOf(y);
        T.sq.push(y);
        if (mine) sum.youth.push({ n: y.n, pos: y.pos, age: y.age, o: y.ovr });
      }
      this.balance(c.id, lvl);
      numberSquad(T.sq);
      T.fT = 0;
    }
    s.free = s.free.filter((p) => p.age < 36).sort((a, b) => b.ovr - a.ovr).slice(0, 34);
    while (s.free.length < 24) s.free.push(makePlayer(rng, rng.pick(POS), rng.range(52, 74)));
    s.hist.unshift({ year: s.year, club: s.club, div: oldDiv, pos, titles: Object.entries(s.titles).filter(([, id]) => id === s.club).map(([k]) => (k[0] === 'L' ? DIVS[Number(k[1])] : COMP[k])), champs: { ...s.titles } });
    s.last = sum;
    s.titles = {};
    s.bids = {};
    s.offers = [];
    if (s.board.conf < 12) s.fired = true;
    s.year++;
    // Convites de clubes maiores
    s.jobs = null;
    if (s.fired) s.jobs = this.jobList();
    else {
      const max = 60 + s.mgr.rep * 0.4;
      const inv = CLUBS.filter((c) => c.id !== s.club && s.T[c.id].rep > this.me.rep + 2 && s.T[c.id].rep <= max);
      if (inv.length && (pos <= 2 || rng.chance(0.25))) s.jobs = rng.shuffle(inv).slice(0, 2).map((c) => c.id);
    }
    this.newSeason();
    if (!s.fired) {
      const conf = clamp(s.board.conf * 0.5 + 32, 35, 85);
      this.setBoard();
      s.board.conf = conf;
      this.news(`Temporada ${s.year}`, `${DIVS[this.div]}. ${s.board.txt}.`, 'clube', true);
    }
    return sum;
  }
  // Garante elenco mínimo por posição (e limita o tamanho dos adversários).
  balance(id, lvl) {
    const T = this.s.T[id];
    const rng = this.rng;
    const mine = id === this.s.club;
    const MIN = { GOL: 2, ZAG: 3, LD: 1, LE: 1, VOL: 2, MC: 2, MEI: 1, PD: 1, PE: 1, ATA: 2 };
    for (const pos in MIN) {
      while (T.sq.filter((p) => p.pos === pos).length < MIN[pos]) {
        if (mine && T.sq.length >= 20 && pos !== 'GOL') break;
        const f = !mine && this.s.free.filter((p) => p.pos === pos && Math.abs(p.ovr - lvl) < 6)[0];
        if (f) {
          this.s.free.splice(this.s.free.indexOf(f), 1);
          f.ctr = 2;
          f.wage = wageOf(f);
          T.sq.push(f);
        } else T.sq.push(makePlayer(rng, pos, lvl - (mine ? 4 : 1)));
      }
    }
    if (mine) return;
    while (T.sq.length < 24) T.sq.push(makePlayer(rng, rng.pick(POS), lvl + rng.gauss(-1, 2)));
    while (T.sq.length > 28) {
      const w = T.sq.slice().filter((p) => p.age > 20 && T.sq.filter((q) => q.pos === p.pos).length > MIN[p.pos]).sort((a, b) => a.ovr - b.ovr)[0];
      if (!w) break;
      T.sq.splice(T.sq.indexOf(w), 1);
      w.num = 0;
      this.s.free.push(w);
    }
    // Puxa o nível médio de volta à reputação, para a liga não esvaziar.
    const top = T.sq.slice().sort((a, b) => b.ovr - a.ovr).slice(0, 14);
    const avg = top.reduce((a, p) => a + p.ovr, 0) / 14;
    if (avg < lvl - 0.5) {
      const w = T.sq.slice().sort((a, b) => a.ovr - b.ovr).slice(0, 2);
      for (const p of w) {
        if (T.sq.filter((q) => q.pos === p.pos).length <= MIN[p.pos]) continue;
        T.sq.splice(T.sq.indexOf(p), 1);
        T.sq.push(makePlayer(rng, p.pos, lvl + 3.5, { age: rng.int(21, 27) }));
      }
    }
  }
  scorers(key, n = 10) {
    return Object.entries(this.s.art[key] || {}).sort((a, b) => b[1] - a[1]).slice(0, n).map(([id, g]) => ({ g, ...this.findPlayer(Number(id)) })).filter((x) => x.p);
  }
}

const row = () => ({ j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, p: 0, f: '' });
export function standing(tb) {
  return Object.entries(tb).map(([id, t]) => ({ id, ...t, sg: t.gp - t.gc })).sort((a, b) => b.p - a.p || b.v - a.v || b.sg - a.sg || b.gp - a.gp || (a.id < b.id ? -1 : 1));
}
// Turno e returno pelo método do círculo
function roundRobin(ids) {
  const n = ids.length;
  const l = ids.slice();
  const out = [];
  for (let r = 0; r < n - 1; r++) {
    const m = [];
    for (let i = 0; i < n / 2; i++) {
      const a = l[i];
      const b = l[n - 1 - i];
      // Alterna mando: o time fixo pela rodada, os demais pela posição na roda.
      m.push((i ? i : r) % 2 ? [b, a] : [a, b]);
    }
    out.push(m);
    l.splice(1, 0, l.pop());
  }
  return [...out, ...out.map((m) => m.map(([a, b]) => [b, a]))];
}
