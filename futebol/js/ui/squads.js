// Elencos fixos para amistosos e fundo do menu (fora da carreira).
import { Rng, hashStr } from '../util.js';
import { CLUBS, pickKits } from '../data/clubs.js';
import { makeSquad } from '../data/players.js';
import { autoLineup, autoBench, bestFormation } from '../sim/tactics.js';
import { rollWeather } from '../sim/env.js';

const cache = new Map();
export function squadOf(club) {
  if (!cache.has(club.id)) cache.set(club.id, makeSquad(new Rng(hashStr(club.id) ^ 77), club));
  return cache.get(club.id);
}
export function teamOf(club, kit, form) {
  const sq = squadOf(club).map((p) => ({ ...p, fit: 100 }));
  const f = form || bestFormation(sq);
  const el = autoLineup(sq, f);
  const by = (id) => sq.find((p) => p.id === id);
  return { club, players: el.map(by), bench: autoBench(sq, el).map(by), form: f, tac: {}, kit };
}
export function demoCfg(club) {
  const rng = new Rng((Math.random() * 1e9) | 0);
  const A = club || rng.pick(CLUBS.filter((c) => c.div === 0));
  const B = rng.pick(CLUBS.filter((c) => c.div === A.div && c !== A));
  const k = pickKits(A, B);
  const hour = rng.pick([16, 16, 18.5, 21.5]);
  let w = rollWeather(rng, A, new Date().getMonth(), hour);
  if (w.k === 'neblina') w = { ...w, k: 'sol' };
  return { teams: [teamOf(A, k[0]), teamOf(B, k[1])], weather: w, alt: A.alt, half: 5, user: -1, autoSub: true, seed: rng.int(1, 1e9) };
}
