// Teste do motor: joga partidas IA × IA sem tela e mostra as médias.
// Uso: node futebol/tests/sim.mjs [partidas] [min por tempo] [clima]
import { Match } from '../js/sim/match.js';
import { CLUBS, pickKits } from '../js/data/clubs.js';
import { makeSquad } from '../js/data/players.js';
import { autoLineup, autoBench } from '../js/sim/tactics.js';
import { Rng } from '../js/util.js';

const N = Number(process.argv[2] || 10);
const HALF = Number(process.argv[3] || 4);
const W = process.argv[4] || 'sol';
const rng = new Rng(Number(process.argv[5] || 7));
const squads = new Map(CLUBS.map((c) => [c.id, makeSquad(rng, c)]));

export function teamCfg(club, form = '4-3-3') {
  const sq = squads.get(club.id);
  const el = autoLineup(sq, form);
  const by = (id) => sq.find((p) => p.id === id);
  return { club, players: el.map(by), bench: autoBench(sq, el).map(by), form, tac: {} };
}

const sum = {};
const add = (k, v) => (sum[k] = (sum[k] || 0) + v);
const t0 = Date.now();
let results = '';
for (let i = 0; i < N; i++) {
  const div = i % 3;
  const pool = CLUBS.filter((c) => c.div === div);
  const [a, b] = rng.shuffle(pool.slice());
  const forms = ['4-3-3', '4-4-2', '4-2-3-1', '3-5-2'];
  const m = new Match({ teams: [teamCfg(a, forms[i % 4]), teamCfg(b, forms[(i + 1) % 4])], weather: { k: W, t: W === 'neve' ? -1 : 22, wind: 2, dir: 1, hour: 16 }, alt: a.alt, half: HALF, user: -1, seed: 100 + i, knockout: false });
  m.cfg.autoSub = true;
  m.start();
  let guard = 0;
  while (m.phase !== 'end' && guard++ < 60 * 60 * 60) {
    m.step(null);
    for (const e of m.events) {
      add('ev_' + e.type, 1);
      if (e.type === 'sub') m.subbed = 1;
    }
    m.events.length = 0;
    if (m.phase === 'break') m.resume();
    if (m.phase === 'goal' && m.phT > 4) m.afterGoal();
    if (m.phase === 'dead' && m.tick % 60 === 0) m.autoSubs();
    const b = m.ball;
    if (!isFinite(b.x + b.y + b.z)) throw new Error('bola NaN em ' + m.t);
    for (const p of m.all) if (!isFinite(p.x + p.z)) throw new Error('jogador NaN em ' + m.t);
  }
  results += `${a.abbr} ${m.score.join('-')} ${b.abbr}  `;
  for (const T of m.teams) {
    add('gols', T.st.sh ? m.score[T.i] : m.score[T.i]);
    for (const k in T.st) add(k, T.st[k]);
  }
  add('dist', m.all.reduce((s, p) => s + p.dist, 0) / 22);
  add('en', m.all.reduce((s, p) => s + p.en, 0) / 22);
  add('tempo', m.t);
}
console.log(results);
const out = {};
for (const k in sum) out[k] = Math.round((sum[k] / N) * 100) / 100;
if (process.argv[6]) console.log('médias por partida (dois times somados):', out);
console.log(`por jogo: gols ${out.gols}, chutes ${out.sh}, no alvo ${out.on}, xG ${out.xg}, defesas ${out.sv}, escanteios ${out.co}, faltas ${out.fo}, impedimentos ${out.of}, desarmes ${out.tk}, cartões ${out.yc}/${out.rc}`);
console.log(`${((Date.now() - t0) / N / 1000).toFixed(2)} s por partida; passes certos ${((sum.ok / sum.pa) * 100).toFixed(0)}%`);
