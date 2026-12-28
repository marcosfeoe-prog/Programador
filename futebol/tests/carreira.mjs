// Joga temporadas completas simuladas e confere a consistência da carreira.
// Uso: node futebol/tests/carreira.mjs [temporadas] [clube] [seed]
import { Career, standing } from '../js/career/career.js';
import { CLUBS, DIVS, clubById } from '../js/data/clubs.js';
import { autoLineup } from '../js/sim/tactics.js';
import { money } from '../js/util.js';

const N = Number(process.argv[2] || 5);
const club = process.argv[3] || 'tui';
let c = Career.create({ club, name: 'Teste', seed: Number(process.argv[4] || 9), year: 2027 });
const ok = (v, m) => {
  if (!v) throw new Error(m);
};
const med = (a) => a.reduce((x, y) => x + y, 0) / a.length;
let maxKb = 0;
for (let y = 0; y < N; y++) {
  let jogos = 0;
  let gols = 0;
  let homeW = 0;
  let stops = 0;
  const start = c.me.cash;
  for (let g = 0; g < 600; g++) {
    const r = c.advance();
    if (r.end) break;
    if (r.stop) {
      stops++;
      if (r.stop === 'proposta') for (const o of c.s.offers.slice()) c.answer(o.id, c.rng.chance(0.08) ? "sim" : "nao");
      if (r.stop === 'demissao') {
        console.log('  demitido de', c.club.name, '→', clubById(c.s.jobs[0]).name);
        c.takeJob(c.s.jobs[0]);
      }
      continue;
    }
    const i = r.match;
    // Técnico cuidadoso: escala os mais inteiros e renova com os bons.
    c.me.xi = autoLineup(c.me.sq, c.me.form);
    c.me.bench = [];
    if (jogos === 12) for (const p of c.me.sq) if (p.ctr <= 1 && p.age < 33) c.renew(p.id, c.demand(p, c.s.club, true), 3);
    ok(i.h !== i.a, 'time contra si mesmo');
    const cfg = c.matchCfg(i);
    ok(cfg.teams.every((t) => t.players.length === 11 && t.players.every(Boolean) && new Set(t.players.map((p) => p.id)).size === 11), 'escalação inválida');
    const res = c.simulate(i);
    c.finishMatch(i, res);
    jogos++;
  }
  // salva e reabre no meio do caminho
  const js = JSON.stringify(c.serialize());
  maxKb = Math.max(maxKb, js.length / 1024);
  c = Career.restore(JSON.parse(js));
  const s = c.s;
  for (const L of s.L) {
    const st = standing(L.tb);
    ok(st.every((r) => r.j === 18), 'rodadas incompletas ' + st.map((r) => r.j));
    ok(st.reduce((a, r) => a + r.gp - r.gc, 0) === 0, 'saldo não fecha');
    gols += st.reduce((a, r) => a + r.gp, 0);
    for (const m of L.fx.flat()) if (m[2] > m[3]) homeW++;
  }
  ok(s.C.rounds.length === 5 && s.titles.C, 'copa sem campeão');
  ok(s.titles.T && s.titles.S && s.titles.L0, 'faltou campeão');
  const ov = [0, 1, 2].map((d) => med(CLUBS.filter((x) => s.divs[x.id] === d).map((x) => med(s.T[x.id].sq.map((p) => p.ovr).sort((a, b) => b - a).slice(0, 14)))));
  const u = c.endSeason();
  console.log(`${u.year} ${clubById(u.club).name}: ${u.pos}º ${DIVS[u.div]} (meta ${u.goal}º), ${jogos} jogos, caixa ${money(start)} → ${money(c.me.cash)}, folha ${money(c.wageBill())}, cotas ${money(c.weekIncome())}, gols/jogo ${(gols / 270).toFixed(2)}, mandante ${(homeW / 2.7).toFixed(0)}%, níveis ${ov.map((x) => x.toFixed(1)).join('/')}, paradas ${stops}, elenco ${c.me.sq.length}, artilheiro ${u.art ? `${u.art.n} ${u.art.g}` : '-'}`);
  console.log('   campeões:', Object.entries(u.titles).map(([k, v]) => `${k} ${clubById(v).abbr}`).join(', '), '| finanças', Object.entries(u.fin).map(([k, v]) => `${k} ${money(v)}`).join(', '));
  if (c.s.fired) c.takeJob(c.s.jobs[0]);
  for (const x of CLUBS) ok(c.s.T[x.id].sq.length >= 18 && c.s.T[x.id].sq.some((p) => p.pos === 'GOL'), `elenco curto ${x.id} ${c.s.T[x.id].sq.length}`);
  ok([0, 1, 2].every((d) => c.clubsIn(d).length === 10), 'divisões desequilibradas');
}
console.log(`save: ${maxKb.toFixed(0)} KB`);
