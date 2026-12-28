// Formações e montagem de escalações.
import { effOverall } from '../data/players.js';

// Cada vaga: [posição, profundidade 0..1 (zaga → ataque), lado −1 (esq.) .. 1 (dir.)]
export const FORMATIONS = {
  '4-3-3': [['GOL', -1, 0], ['LE', 0.1, -0.85], ['ZAG', 0, -0.3], ['ZAG', 0, 0.3], ['LD', 0.1, 0.85], ['VOL', 0.32, 0], ['MC', 0.5, -0.42], ['MC', 0.5, 0.42], ['PE', 0.86, -0.82], ['ATA', 1, 0], ['PD', 0.86, 0.82]],
  '4-4-2': [['GOL', -1, 0], ['LE', 0.08, -0.85], ['ZAG', 0, -0.3], ['ZAG', 0, 0.3], ['LD', 0.08, 0.85], ['MC', 0.42, -0.28], ['VOL', 0.36, 0.26], ['PE', 0.58, -0.85], ['PD', 0.58, 0.85], ['ATA', 0.94, -0.25], ['ATA', 1, 0.25]],
  '4-2-3-1': [['GOL', -1, 0], ['LE', 0.1, -0.85], ['ZAG', 0, -0.3], ['ZAG', 0, 0.3], ['LD', 0.1, 0.85], ['VOL', 0.33, -0.26], ['VOL', 0.33, 0.26], ['PE', 0.74, -0.82], ['MEI', 0.68, 0], ['PD', 0.74, 0.82], ['ATA', 1, 0]],
  '4-1-4-1': [['GOL', -1, 0], ['LE', 0.08, -0.85], ['ZAG', 0, -0.3], ['ZAG', 0, 0.3], ['LD', 0.08, 0.85], ['VOL', 0.28, 0], ['MC', 0.55, -0.35], ['MC', 0.55, 0.35], ['PE', 0.64, -0.85], ['PD', 0.64, 0.85], ['ATA', 1, 0]],
  '3-5-2': [['GOL', -1, 0], ['ZAG', 0.02, -0.52], ['ZAG', 0, 0], ['ZAG', 0.02, 0.52], ['LE', 0.44, -0.92], ['VOL', 0.32, -0.2], ['MC', 0.46, 0.24], ['MEI', 0.68, 0], ['LD', 0.44, 0.92], ['ATA', 0.96, -0.26], ['ATA', 1, 0.26]],
  '3-4-3': [['GOL', -1, 0], ['ZAG', 0.02, -0.52], ['ZAG', 0, 0], ['ZAG', 0.02, 0.52], ['LE', 0.42, -0.9], ['VOL', 0.36, -0.24], ['MC', 0.44, 0.24], ['LD', 0.42, 0.9], ['PE', 0.88, -0.72], ['ATA', 1, 0], ['PD', 0.88, 0.72]],
  '5-3-2': [['GOL', -1, 0], ['LE', 0.12, -0.9], ['ZAG', 0.01, -0.45], ['ZAG', 0, 0], ['ZAG', 0.01, 0.45], ['LD', 0.12, 0.9], ['VOL', 0.36, 0], ['MC', 0.5, -0.44], ['MC', 0.5, 0.44], ['ATA', 0.95, -0.25], ['ATA', 1, 0.25]],
  '4-3-1-2': [['GOL', -1, 0], ['LE', 0.12, -0.85], ['ZAG', 0, -0.3], ['ZAG', 0, 0.3], ['LD', 0.12, 0.85], ['VOL', 0.3, 0], ['MC', 0.44, -0.46], ['MC', 0.44, 0.46], ['MEI', 0.7, 0], ['ATA', 0.96, -0.27], ['ATA', 1, 0.27]],
};
export const FORM_KEYS = Object.keys(FORMATIONS);

export const TACTIC_DEFAULT = { ment: 0, press: 0.5, line: 0.5, width: 0.5, style: 0.5 };
export const MENT_NAME = { '-2': 'Retranca', '-1': 'Defensiva', 0: 'Equilibrada', 1: 'Ofensiva', 2: 'Tudo ao ataque' };

const usable = (p) => !(p.inj > 0) && !(p.sus > 0);

// Rendimento de um jogador numa vaga, já com cansaço, moral e forma.
export function slotScore(p, pos) {
  return effOverall(p, pos) * (0.8 + 0.2 * (p.fit / 100)) + (p.mor - 60) * 0.02 + (p.form - 6.5) * 0.7;
}

// Escolhe os 11 melhores para a formação (guloso, vaga a vaga mais disputada).
export function autoLineup(squad, form) {
  const slots = FORMATIONS[form];
  const pool = squad.filter(usable);
  const out = new Array(11).fill(null);
  const pairs = [];
  slots.forEach((s, i) => pool.forEach((p) => pairs.push([slotScore(p, s[0]) - (s[0] === p.pos ? 0 : 4), i, p])));
  pairs.sort((a, b) => b[0] - a[0]);
  const used = new Set();
  for (const [, i, p] of pairs) {
    if (out[i] || used.has(p.id)) continue;
    out[i] = p.id;
    used.add(p.id);
  }
  // Elenco desfalcado: completa com quem houver.
  for (let i = 0; i < 11; i++) {
    if (out[i]) continue;
    const p = squad.find((q) => !used.has(q.id));
    if (p) {
      out[i] = p.id;
      used.add(p.id);
    }
  }
  return out;
}

export function autoBench(squad, eleven, size = 9) {
  const inn = new Set(eleven);
  const rest = squad.filter((p) => usable(p) && !inn.has(p.id)).sort((a, b) => slotScore(b, b.pos) - slotScore(a, a.pos));
  const gk = rest.find((p) => p.pos === 'GOL');
  const out = gk ? [gk.id] : [];
  for (const p of rest) if (out.length < size && p.pos !== 'GOL') out.push(p.id);
  return out;
}

export function bestFormation(squad) {
  let best = null;
  for (const f of FORM_KEYS) {
    const l = autoLineup(squad, f);
    let s = 0;
    l.forEach((id, i) => {
      const p = squad.find((q) => q.id === id);
      if (p) s += slotScore(p, FORMATIONS[f][i][0]);
    });
    if (!best || s > best[0]) best = [s, f];
  }
  return best[1];
}

export function lineupStrength(squad, eleven, form) {
  const z = { gk: 0, def: 0, mid: 0, att: 0 };
  const n = { gk: 0, def: 0, mid: 0, att: 0 };
  let sum = 0;
  let c = 0;
  eleven.forEach((id, i) => {
    const p = squad.find((q) => q.id === id);
    if (!p) return;
    const [pos, fx] = FORMATIONS[form][i];
    const s = slotScore(p, pos);
    const k = pos === 'GOL' ? 'gk' : fx < 0.25 ? 'def' : fx < 0.72 ? 'mid' : 'att';
    z[k] += s;
    n[k]++;
    sum += s;
    c++;
  });
  const g = (k) => (n[k] ? z[k] / n[k] : 55);
  return { gk: g('gk'), def: g('def'), mid: g('mid'), att: g('att'), all: c ? sum / c : 50 };
}
