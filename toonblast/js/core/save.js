// Salvamento local permanente: moedas, skins, estatísticas, nível e ajustes.
import { CHAR_IDS, PRIMARY, SKIN, WEAPONS, levelXp } from './config.js';
const KEY = 'toonblast.v1';
const touch = typeof navigator !== 'undefined' && (navigator.maxTouchPoints > 1 || 'ontouchstart' in window) && !matchMedia('(any-pointer: fine)').matches;
const fresh = () => ({ v: 1, name: 'Jogador', coins: 1000, xp: 0, level: 1, char: 'max', weapon: 'pop', owned: [], equip: {}, fav: [], seen: [], diff: 'normal',
  stats: { games: 0, wins: 0, losses: 0, draws: 0, k: 0, d: 0, a: 0, head: 0, best: 0, mvp: 0, time: 0, dmg: 0, shots: 0, hits: 0, coins: 0, chars: {}, weapons: {} }, hist: [],
  set: { quality: '', sens: 1, adsSens: 0.75, tsens: 1, invY: false, fov: 90, assist: touch ? 0.6 : 0, auto: false, fps: 0, dyn: true, shake: true, bob: true, showFps: false, dmgNum: true, master: 0.8, music: 0.55, sfx: 0.9, mute: false, cross: 0, btn: 1, left: false } });
const merge = (a, b) => { for (const k in a) if (b && b[k] !== undefined && b[k] !== null) { if (a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) { if (typeof b[k] === 'object') { const e = Object.keys(a[k]).length === 0; if (e) a[k] = { ...b[k] }; else merge(a[k], b[k]); } } else if (typeof a[k] === typeof b[k] && Array.isArray(a[k]) === Array.isArray(b[k])) a[k] = b[k]; } return a; };

export class Save {
  constructor() { this.ok = true; this.d = fresh(); this.touch = touch; try { const s = localStorage.getItem(KEY); if (s) merge(this.d, JSON.parse(s)); } catch { this.ok = false; } this.fix(); }
  fix() { const d = this.d; d.owned = [...new Set(d.owned.filter((i) => SKIN[i]))]; d.fav = d.fav.filter((i) => SKIN[i]); for (const w in d.equip) if (!WEAPONS[w] || !d.owned.includes(d.equip[w])) delete d.equip[w]; if (!CHAR_IDS.includes(d.char)) d.char = 'max'; if (!PRIMARY.includes(d.weapon)) d.weapon = 'pop'; for (const k of ['coins', 'xp', 'level']) if (!(d[k] >= 0)) d[k] = k === 'level' ? 1 : 0; d.name = String(d.name).slice(0, 14) || 'Jogador'; }
  write() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); this.ok = true; } catch { this.ok = false; } return this.ok; }
  reset() { this.d = Object.assign(fresh(), { set: this.d.set }); this.write(); }
  has(id) { return this.d.owned.includes(id); }
  // compra: devolve '' se deu certo ou o motivo
  buy(id) { const s = SKIN[id], d = this.d; if (!s || this.has(id)) return 'tem'; if (d.coins < s.price) return 'moedas'; d.coins -= s.price; d.owned.push(id); this.write(); return ''; }
  equip(id) { const s = SKIN[id]; if (!s || !this.has(id)) return false; const e = this.d.equip; if (e[s.w] === id) delete e[s.w]; else e[s.w] = id; this.write(); return true; }
  fav(id) { const f = this.d.fav, i = f.indexOf(id); i < 0 ? f.push(id) : f.splice(i, 1); this.write(); return i < 0; }
  addXp(n) { const d = this.d; let up = 0; d.xp += n; while (d.xp >= levelXp(d.level)) { d.xp -= levelXp(d.level); d.level++; up++; } return up; }
  // fim de partida
  finish(r, char, weapon) {
    const d = this.d, s = d.stats, k = r.stats; d.coins += r.total; s.coins += r.total; s.games++; r.draw ? s.draws++ : r.won ? s.wins++ : s.losses++; for (const q of ['k', 'd', 'a', 'head', 'dmg', 'shots', 'hits']) s[q] += k[q]; s.best = Math.max(s.best, k.best); s.time += r.time; if (r.mvp.human) s.mvp++;
    s.chars[char] = (s.chars[char] || 0) + 1; s.weapons[weapon] = (s.weapons[weapon] || 0) + k.k; d.hist.unshift({ w: r.draw ? 0 : r.won ? 1 : -1, s: [r.score.blue, r.score.red], k: k.k, d: k.d, a: k.a, c: char, m: r.mvp.human ? 1 : 0 }); d.hist.length = Math.min(d.hist.length, 12); const before = { level: d.level, xp: d.xp }, up = this.addXp(r.xp); this.write(); return { before, up };
  }
}
