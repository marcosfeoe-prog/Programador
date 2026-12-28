// Um "jogador" simples controla o time 0 pela mesma entrada do teclado/toque.
// Mede se dá para vencer, criar e defender em cada dificuldade.
// Uso: node futebol/tests/usuario.mjs [partidas] [dificuldade] [habilidade 0..1] [seed]
// IA=ataque|defesa|tudo entrega essa parte à IA, para isolar o que está desequilibrado.
import { Match, DT, DIFF } from '../js/sim/match.js';
import { userSetPiece, xgAt } from '../js/sim/user.js';
import { passOptions } from '../js/sim/ai.js';
import { F } from '../js/sim/ball.js';
import { CLUBS, pickKits } from '../js/data/clubs.js';
import { makeSquad } from '../js/data/players.js';
import { autoLineup, autoBench } from '../js/sim/tactics.js';
import { Rng, hyp, clamp } from '../js/util.js';

const N = Number(process.argv[2] || 4);
const diff = process.argv[3] || 'normal';
const SK = Number(process.argv[4] || 0.6);
const seed = Number(process.argv[5] || 3);
const rng = new Rng(seed);
const team = (club) => {
  const sq = makeSquad(rng, club);
  const el = autoLineup(sq, '4-3-3');
  const by = (id) => sq.find((p) => p.id === id);
  return { club, players: el.map(by), bench: autoBench(sq, el).map(by), form: '4-3-3', tac: {} };
};
const btn = () => ({ d: false, r: false, h: 0, on: false });
const lost = {};
let mx = -99, q0 = 0, q1 = 0, q2 = 0;
let had = null;
let W = 0, D = 0, L = 0, gf = 0, ga = 0, sh = 0, sa = 0, ps = 0, ok = 0, pa = 0, ok1 = 0, pa1 = 0, pk = 0, fo = 0;
for (let i = 0; i < N; i++) {
  const [a, b] = rng.shuffle(CLUBS.filter((c) => c.div === i % 3));
  const m = new Match({ teams: [team(a), team(b)], weather: { k: 'sol', t: 22, wind: 2, dir: 1, hour: 16 }, alt: 0, half: 3, user: 0, diff, seed: seed * 100 + i });
  m.start();
  const B = { pass: btn(), shot: btn(), lob: btn(), thr: btn() };
  let hold = null;
  let next = 0;
  let mv = [0, 0];
  let runs = true;
  let guard = 0;
  while (m.phase !== 'end' && guard++ < 120000) {
    if (m.phase === 'break') { m.resume(); continue; }
    if (m.phase === 'goal' && m.phT > 1) m.afterGoal();
    const p = m.user.sel;
    const s = m.teams[0].dir;
    const inp = { x: mv[0], z: mv[1], rx: 0, ry: 0, sprint: false, skill: false, sw: false, ...B };
    // Reage a cada 0,15–0,4 s, como uma pessoa.
    if (p && m.t >= next && !hold) {
      next = m.t + rng.range(0.12, 0.45 - SK * 0.25);
      const has = m.ctrl === p;
      if (m.phase === 'set' && m.restart.team === 0) hold = ['pass', rng.range(0.1, 0.35)];
      else if (has) {
        // Com a bola: finaliza perto, toca se apertado e senão conduz desviando.
        const d = hyp(F.L - p.x * s, p.z);
        const foes = m.teams[1].pl.filter((q) => !q.off);
        let near = 99;
        for (const q of foes) near = Math.min(near, hyp(q.x - p.x, q.z - p.z));
        // Conduz para o lado mais aberto entre as direções que avançam.
        const ga = Math.atan2(F.L * s - p.x, -p.z);
        let bestA = ga;
        let bv = -9;
        for (let k = -4; k <= 4; k++) {
          const a = ga + k * 0.42;
          const ux = Math.sin(a);
          const uz = Math.cos(a);
          let v = Math.cos(a - ga) * 1.6 + rng.gauss(0, 0.3 * (1.1 - SK));
          if (Math.abs(p.z + uz * 6) > F.W - 1) v -= 2;
          for (const q of foes) {
            const rx = q.x + q.vx * 0.3 * SK - p.x;
            const rz = q.z + q.vz * 0.3 * SK - p.z;
            const al = rx * ux + rz * uz;
            if (al < -0.5 || al > 8) continue;
            const la = Math.abs(rx * uz - rz * ux);
            v -= 2.2 * Math.exp(-(la * la) / 5) * (1 - al / 12);
          }
          if (v > bv) {
            bv = v;
            bestA = a;
          }
        }
        mv = [Math.sin(bestA), Math.cos(bestA)];
        runs = near > 4.5;
        // Linha de passe livre: distância do marcador à reta do passe.
        const lane = (q) => {
          const dx = q.x - p.x;
          const dz = q.z - p.z;
          const L = hyp(dx, dz) || 1;
          let best = 9;
          for (const e of foes) {
            const t = ((e.x - p.x) * dx + (e.z - p.z) * dz) / L;
            if (t > 1 && t < L + 2) best = Math.min(best, Math.abs((e.x - p.x) * dz - (e.z - p.z) * dx) / L - t * 0.06);
          }
          return best;
        };
        // Visão de jogo: lê as mesmas linhas de passe que a IA, com erro conforme a habilidade.
        const see = passOptions(m, p).filter((o) => !o.off && !o.q.gk && o.mode !== 'lob').map((o) => ({ o, v: o.sc + rng.gauss(0, 0.012 * (1.15 - SK)) })).sort((x, y) => y.v - x.v)[0];
        const xg = xgAt(p.x * s, p.z);
        if (xg > 0.09 || (d < 24 && near > 3 && rng.chance(0.25))) {
          mv = [s * 0.8, (rng.chance(0.5) ? 1 : -1) * 0.6];
          hold = ['shot', rng.range(0.25, 0.55)];
        } else if (see && ((near < 2.6 && see.o.keep > 0.45) || (see.o.keep > 0.7 && see.v > see.o.here + 0.012))) {
          const { o } = see;
          mv = [(o.tx - p.x) / o.d, (o.tz - p.z) / o.d];
          hold = [o.mode === 'through' ? 'thr' : 'pass', clamp(((o.d - 12) / 22) * 0.55, 0.04, 0.5)];
          ps++;
        } else if (near < 2) {
          const o = m.teams[0].pl.filter((q) => q !== p && !q.off && !q.gk).map((q) => {
            const D = hyp(q.x - p.x, q.z - p.z);
            return [(q.x - p.x) * s * 0.35 - Math.abs(D - 13) * 0.6 + Math.min(3, lane(q)) * 6 * SK + rng.gauss(0, 4 * (1 - SK)), q, D];
          }).sort((x, y) => y[0] - x[0])[0];
          mv = [(o[1].x - p.x) / o[2], (o[1].z - p.z) / o[2]];
          hold = ['pass', o[2] / 60 + rng.range(0, 0.08)];
          ps++;
        }
      } else {
        // Defesa: fecha entre a bola e o gol e dá o bote de perto.
        const bx = m.ball.x;
        const bz = m.ball.z;
        const tx = m.ctrl && m.ctrl.team === 1 ? bx - s * 1.2 : bx;
        const l = hyp(tx - p.x, bz - p.z) || 1;
        mv = [(tx - p.x) / l, (bz - p.z) / l];
        if (m.ctrl && m.ctrl.team === 1 && l < 1.9 && rng.chance(SK * 0.7)) hold = ['shot', 0.05];
      }
    }
    inp.x = mv[0];
    inp.z = mv[1];
    inp.sprint = !hold && p && (m.ctrl === p ? runs : hyp(m.ball.x - p.x, m.ball.z - p.z) > 5);
    for (const k in B) {
      const q = B[k];
      const now = !!hold && hold[0] === k && hold[1] > 0;
      q.d = now && !q.on;
      q.r = !now && q.on;
      if (q.d) q.h = 0;
      if (now) q.h += DT;
      else if (!q.r) q.h = 0;
      q.on = now;
    }
    if (hold) {
      hold[1] -= DT;
      if (hold[1] < -DT) hold = null;
    }
    if (m.phase === 'set' && m.restart.team === 0) userSetPiece(m, inp, DT);
    const c0 = m.ctrl;
    m.step(process.env.IA === 'tudo' || (process.env.IA === 'ataque' && m.teams[0].att) || (process.env.IA === 'defesa' && !m.teams[0].att) ? null : inp);
    if (m.ctrl && m.ctrl.team === 0) { const X = m.ctrl.x * s; mx = Math.max(mx, X); } else if (m.ctrl) { if (mx > -99) { q0++; if (mx > 20) q1++; if (mx > 32) q2++; } mx = -99; }
    if (c0 && c0.team === 0) had = c0;
    if (m.ctrl && m.ctrl.team === 1 && had) {
      lost[m.kick.p && m.kick.p.team === 0 && m.t - m.kick.t < 4 ? m.kick.kind : 'roubada'] = (lost[m.kick.p && m.kick.p.team === 0 && m.t - m.kick.t < 4 ? m.kick.kind : 'roubada'] || 0) + 1;
      had = null;
    }
    m.events.length = 0;
  }
  const [x, y] = m.score;
  gf += x; ga += y; x > y ? W++ : x === y ? D++ : L++;
  sh += m.teams[0].st.sh; sa += m.teams[1].st.sh; pk += m.teams[0].st.poss / (m.teams[0].st.poss + m.teams[1].st.poss); fo += m.teams[0].st.fo;
  ok += m.teams[0].st.ok; pa += m.teams[0].st.pa; ok1 += m.teams[1].st.ok; pa1 += m.teams[1].st.pa;
  if (guard >= 120000) console.log('partida não terminou', m.phase);
}
console.log(`${DIFF[diff].name}, habilidade ${SK}: ${W}V ${D}E ${L}D, gols ${(gf / N).toFixed(1)} × ${(ga / N).toFixed(1)}, chutes ${(sh / N).toFixed(1)} × ${(sa / N).toFixed(1)}, passes ${(pa / N).toFixed(0)} × ${(pa1 / N).toFixed(0)}, posse ${(pk / N * 100).toFixed(0)}%, passes tentados ${(ps / N).toFixed(0)}, faltas ${(fo / N).toFixed(1)}, acerto ${(100 * ok / pa).toFixed(0)}% × ${(100 * ok1 / pa1).toFixed(0)}%, perdas ${Object.entries(lost).map(([k, v]) => `${k} ${(v / N).toFixed(0)}`).join(' ')}`);
if (process.env.IA !== undefined) console.log(process.env.IA, `posses ${(q0/N).toFixed(0)}, a 20 m ${(q1/N).toFixed(1)}, a 32 m ${(q2/N).toFixed(1)}`);
