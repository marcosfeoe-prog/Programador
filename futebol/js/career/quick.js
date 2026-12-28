// Simulação rápida de uma partida (sem campo): usada nos outros jogos da rodada
// e quando o técnico prefere não jogar. Devolve o mesmo formato da partida 3D.
import { clamp } from '../util.js';
import { lineupStrength, FORMATIONS } from '../sim/tactics.js';
import { effOverall } from '../data/players.js';

const GOALW = { ATA: 10, PE: 6, PD: 6, MEI: 5, MC: 2.8, VOL: 1.4, LD: 0.9, LE: 0.9, ZAG: 1, GOL: 0 };
const ASW = { ATA: 4, PE: 7, PD: 7, MEI: 9, MC: 6, VOL: 3, LD: 4.5, LE: 4.5, ZAG: 1, GOL: 0.2 };

// lado: { squad, xi:[ids], bench:[ids], form, tac, home }
export function quickMatch(rng, A, B, o = {}) {
  const S = [A, B].map((T) => lineupStrength(T.squad, T.xi, T.form));
  const att = (s) => 0.55 * s.att + 0.35 * s.mid + 0.1 * s.def;
  const def = (s) => 0.5 * s.def + 0.28 * s.gk + 0.22 * s.mid;
  const ment = (T) => (T.tac && T.tac.ment) || 0;
  const wx = o.weather ? { neve: 0.82, tempestade: 0.88, chuva: 0.94, neblina: 0.94, calor: 0.96 }[o.weather.k] || 1 : 1;
  const lam = [0, 1].map((i) => {
    const d = att(S[i]) - def(S[1 - i]);
    const home = o.neutral ? 1 : i === 0 ? 1.16 : 0.9;
    const alt = o.alt > 900 && i === 1 ? 0.94 : 1;
    return clamp(1.3 * Math.exp(d / 15) * home * alt * wx * Math.exp(ment([A, B][i]) * 0.1 + ment([A, B][1 - i]) * 0.07), 0.12, 6);
  });
  const score = lam.map((l) => rng.poisson(l));
  const log = [];
  const team = [A, B].map((T, i) => {
    const list = T.xi.map((id, s) => {
      const rec = T.squad.find((p) => p.id === id);
      return rec && { rec, team: i, pos: FORMATIONS[T.form][s][0], note: 6.2, g: 0, as: 0, yc: 0, rc: 0, hurt: 0, sv: 0, en: 0.6, from: 0, to: 90 };
    }).filter(Boolean);
    // Trocas: três a cinco, entre os 55 e os 85 minutos
    const bench = T.bench.map((id) => T.squad.find((p) => p.id === id)).filter((r) => r && r.pos !== 'GOL');
    const n = Math.min(bench.length, rng.int(3, 5));
    const outs = rng.shuffle(list.filter((p) => p.pos !== 'GOL').slice()).sort((a, b) => a.rec.fit - b.rec.fit).slice(0, n);
    for (const q of outs) {
      const r = bench.map((b) => [effOverall(b, q.pos) + rng.gauss(0, 3), b]).sort((a, b) => b[0] - a[0])[0][1];
      bench.splice(bench.indexOf(r), 1);
      const min = rng.int(55, 85);
      q.to = min;
      q.out = true;
      q.en = 0.72;
      list.push({ rec: r, team: i, pos: q.pos, note: 6.1, g: 0, as: 0, yc: 0, rc: 0, hurt: 0, sv: 0, en: 0.85, from: min, to: 90, subIn: true });
      log.push({ k: 'troca', team: i, id: r.id, n: r.n, min });
    }
    return list;
  });
  const extra = o.knockout && score[0] === score[1];
  if (extra) for (const i of [0, 1]) score[i] += rng.poisson(lam[i] * 0.3);
  const pickAt = (i, min, w, skip) => {
    const l = team[i].filter((p) => p !== skip && p.from <= min && (p.to >= min || p.to === 90) && !p.rc);
    return l.length ? rng.weighted(l, l.map(w)) : null;
  };
  [0, 1].forEach((i) => {
    for (let g = 0; g < score[i]; g++) {
      const min = extra && g === score[i] - 1 && score[0] !== score[1] ? rng.int(91, 120) : rng.int(1, 94);
      const mm = Math.min(min, 90);
      if (rng.chance(0.03)) {
        const p = pickAt(1 - i, mm, (q) => (q.pos === 'ZAG' ? 4 : 1));
        if (p) {
          p.note -= 0.8;
          log.push({ k: 'gol', team: i, id: p.rec.id, n: p.rec.n, min, own: true, as: 0 });
          continue;
        }
      }
      const p = pickAt(i, mm, (q) => GOALW[q.pos] * Math.pow(q.rec.a.sho / 70, 3) + 0.01);
      if (!p) continue;
      p.g++;
      p.note += 1.05;
      let a = null;
      if (rng.chance(0.72)) a = pickAt(i, mm, (q) => ASW[q.pos] * Math.pow(q.rec.a.pas / 70, 3) + 0.01, p);
      if (a) {
        a.as++;
        a.note += 0.65;
      }
      log.push({ k: 'gol', team: i, id: p.rec.id, n: p.rec.n, min, own: false, as: a ? a.rec.id : 0 });
    }
  });
  const st = [0, 1].map((i) => {
    const q = clamp(0.5 + (S[i].mid - S[1 - i].mid) * 0.012 + rng.gauss(0, 0.05), 0.28, 0.72);
    const on = score[i] + rng.poisson(2.2 * lam[i]);
    const sh = on + rng.poisson(4.6 * Math.sqrt(lam[i]));
    const pa = Math.round(760 * q + rng.gauss(0, 30));
    return { poss: q, sh, on, pa, ok: Math.round(pa * clamp(0.62 + (S[i].mid - 50) * 0.0055 + rng.gauss(0, 0.02), 0.6, 0.93)), tk: rng.poisson(16), fo: rng.poisson(12), co: rng.poisson(2 + lam[i] * 2), of: rng.poisson(1.8), sv: 0, xg: Math.round(lam[i] * rng.range(0.8, 1.2) * 10) / 10, yc: 0, rc: 0 };
  });
  st[1].poss = 1 - st[0].poss;
  [0, 1].forEach((i) => {
    st[i].sv = Math.max(0, st[1 - i].on - score[1 - i]);
    const cards = rng.poisson(1.9);
    for (let c = 0; c < cards; c++) {
      const min = rng.int(12, 90);
      const p = pickAt(i, min, (q) => ({ ZAG: 3, VOL: 3.4, LD: 2, LE: 2, MC: 1.8 }[q.pos] || 1));
      if (!p) continue;
      p.yc++;
      p.note -= 0.25;
      st[i].yc++;
      log.push({ k: 'amarelo', team: i, id: p.rec.id, n: p.rec.n, min });
      if (p.yc === 2) {
        p.rc = 1;
        st[i].rc++;
        log.push({ k: 'vermelho', team: i, id: p.rec.id, n: p.rec.n, min });
      }
    }
    if (rng.chance(0.045)) {
      const min = rng.int(20, 90);
      const p = pickAt(i, min, (q) => (q.pos === 'GOL' ? 0.3 : 1));
      if (p) {
        p.rc = 1;
        p.note -= 1;
        st[i].rc++;
        log.push({ k: 'vermelho', team: i, id: p.rec.id, n: p.rec.n, min });
      }
    }
    if (rng.chance(0.13)) {
      const p = pickAt(i, rng.int(5, 90), (q) => 130 - q.rec.fit);
      if (p) {
        p.hurt = 1;
        log.push({ k: 'lesao', team: i, id: p.rec.id, n: p.rec.n, min: rng.int(5, 90) });
      }
    }
  });
  let pens = null;
  if (o.knockout && score[0] === score[1]) {
    const kick = (i) => rng.chance(clamp(0.76 + (S[i].att - S[1 - i].gk) * 0.004, 0.6, 0.88));
    const g = [0, 0];
    for (let k = 0; k < 5; k++) {
      if (kick(0)) g[0]++;
      if (kick(1)) g[1]++;
    }
    while (g[0] === g[1]) {
      if (kick(0)) g[0]++;
      if (kick(1)) g[1]++;
    }
    pens = g;
  }
  const winner = score[0] !== score[1] ? (score[0] > score[1] ? 0 : 1) : pens ? (pens[0] > pens[1] ? 0 : 1) : -1;
  for (const i of [0, 1])
    for (const p of team[i]) {
      p.note += (winner === i ? 0.4 : winner === -1 ? 0.05 : -0.3) + rng.gauss((effOverall(p.rec, p.pos) - S[1 - i].all) * 0.02, 0.4);
      if ((p.pos === 'GOL' || p.pos === 'ZAG') && !score[1 - i]) p.note += 0.5;
      if (p.pos === 'GOL') p.note += st[i].sv * 0.1 - score[1 - i] * 0.18;
      p.note = clamp(p.note, 3.5, 10);
    }
  log.sort((a, b) => a.min - b.min);
  return { score, pens, winner, players: [...team[0], ...team[1]], st, log };
}
