// Testa mata-mata: empate força prorrogação e disputa de pênaltis.
// Uso: node futebol/tests/penaltis.mjs [partidas]
import { Match } from '../js/sim/match.js';
import { CLUBS } from '../js/data/clubs.js';
import { makeSquad } from '../js/data/players.js';
import { autoLineup, autoBench } from '../js/sim/tactics.js';
import { Rng } from '../js/util.js';

const N = Number(process.argv[2] || 6);
const rng = new Rng(3);
const cfg = (club) => {
  const sq = makeSquad(rng, club);
  const el = autoLineup(sq, '4-4-2');
  const by = (id) => sq.find((p) => p.id === id);
  return { club, players: el.map(by), bench: autoBench(sq, el).map(by), form: '4-4-2', tac: {} };
};
let kicks = 0;
let goals = 0;
for (let i = 0; i < N; i++) {
  const m = new Match({ teams: [cfg(CLUBS[i]), cfg(CLUBS[i + 5])], weather: { k: 'sol', t: 20, wind: 1, dir: 0, hour: 21 }, half: 0.4, user: -1, seed: 50 + i, knockout: true, autoSub: true });
  m.start();
  const halves = [];
  let g = 0;
  while (m.phase !== 'end' && g++ < 90000) {
    m.step(null);
    m.events.length = 0;
    if (m.half < 5 && m.phase === 'play' && m.min > 40) m.score = [1, 1]; // força o empate
    if (m.phase === 'break') {
      halves.push(m.next.half);
      m.resume();
    }
    if (m.phase === 'goal' && m.phT > 1) m.afterGoal();
    if (m.phase === 'penwait' && m.phT > 1.5) m.nextPen();
  }
  if (m.phase !== 'end') throw new Error('não terminou: ' + m.phase + ' ' + m.half);
  if (m.pens) {
    kicks += m.pens.n[0] + m.pens.n[1];
    goals += m.pens.g[0] + m.pens.g[1];
    console.log(halves.join('>'), 'placar', m.score.join('-'), 'pênaltis', m.pens.g.join('-'), 'de', m.pens.n.join('/'), 'vencedor', m.winner());
  } else console.log(halves.join('>'), 'placar', m.score.join('-'), 'vencedor', m.winner());
}
console.log(`conversão: ${goals}/${kicks} = ${((goals / Math.max(1, kicks)) * 100).toFixed(0)}%`);
