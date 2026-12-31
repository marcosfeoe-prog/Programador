// Áudio 100% sintetizado: efeitos calculados amostra a amostra, vozes por
// formantes e músicas originais tocadas por um sequenciador.
import { clamp, pick, rand, sat, TAU } from './util.js';

const SR = 24000, S = Math.sin, E = Math.exp, tri = (p) => 1 - 4 * Math.abs(((p % 1) + 1) % 1 - 0.5), saw = (p) => 2 * (p - Math.floor(p + 0.5)), sq = (p, d = 0.5) => (((p % 1) + 1) % 1 < d ? 1 : -1);
const nz = () => Math.random() * 2 - 1;
// filtro de estado variável: r.lp / r.bp / r.hp
const svf = () => { let l = 0, b = 0; const r = (x, f, q) => { const k = 2 * S(Math.PI * Math.min(f, SR * 0.16) / SR); for (let i = 0; i < 2; i++) { l += k * b * 0.5; const h = x - l - q * b; b += k * h * 0.5; r.hp = h; } r.lp = l; r.bp = b; return r; }; return r; };
const osc = () => { let p = 0; return (f) => (p += f / SR); };
function make(len, f, drive = 1) { const n = (len * SR) | 0, a = new Float32Array(n); let m = 0; for (let i = 0; i < n; i++) { const t = i / SR; let v = f(t, i) * Math.min(1, (n - i) / 200); if (drive !== 1) v = Math.tanh(v * drive); a[i] = v; const q = Math.abs(v); if (q > m) m = q; } if (m > 0) for (let i = 0; i < n; i++) a[i] *= 0.92 / m; return a; }

const SFX = {
  // ── armas: cada uma com timbre próprio ──
  shot_pop: () => { const o = osc(), F = svf(), G = svf(); return make(0.26, (t) => { const n = nz(); return S(TAU * o(150 + 620 * E(-t * 70))) * E(-t * 24) * 1.1 + F(n, 2600 * E(-t * 14) + 500, 0.7).bp * E(-t * 26) * 1.1 + G(n, 5200, 0.6).hp * E(-t * 90) * 0.5 + tri(t * 210) * E(-t * 40) * 0.3; }, 1.9); },
  shot_bubble: () => { const o = osc(), F = svf(); return make(0.17, (t) => S(TAU * o(420 + 900 * E(-((t - 0.035) ** 2) * 1800))) * E(-t * 26) + F(nz(), 3400, 0.35).bp * E(-t * 60) * 0.7 + S(TAU * t * 190) * E(-t * 50) * 0.7, 1.5); },
  shot_boom: () => { const o = osc(), F = svf(), G = svf(); return make(0.75, (t) => { const n = nz(); return S(TAU * o(48 + 230 * E(-t * 26))) * E(-t * 7.5) * 1.5 + F(n, 1700 * E(-t * 9) + 180, 0.6).lp * E(-t * 8) * 1.5 + G(n, 3800, 0.5).bp * E(-t * 45) * 0.8; }, 2.3); },
  shot_zoom: () => { const o = osc(), p = osc(), F = svf(); return make(1.0, (t) => { const n = nz(); return S(TAU * o(70 + 900 * E(-t * 48))) * E(-t * 9) * 1.2 + F(n, 4800 * E(-t * 7) + 300, 0.5).bp * E(-t * 11) + S(TAU * p(2300 * E(-t * 5) + 200)) * E(-t * 9) * 0.28 * (t > 0.02) + (t > 0.17 ? F.lp * E(-(t - 0.17) * 7) * 0.4 : 0); }, 2.1); },
  shot_cherry: () => { const o = osc(), F = svf(); return make(0.3, (t) => S(TAU * o(230 + 1200 * E(-t * 60))) * E(-t * 22) + F(nz(), 3300 * E(-t * 18) + 700, 0.5).bp * E(-t * 30) + S(TAU * t * 1320) * E(-t * 26) * 0.16, 2); },
  dry: () => make(0.07, (t) => sq(t * 1700) * E(-t * 120) + nz() * E(-t * 200)),
  rl_out: () => { const F = svf(); return make(0.2, (t) => F(nz(), 1500 + 5000 * t, 0.25).bp * E(-t * 34) + (t > 0.08 ? S(TAU * t * 340) * E(-(t - 0.08) * 50) * 0.8 : 0)); },
  rl_in: () => { const F = svf(); return make(0.2, (t) => (t < 0.05 ? F(nz(), 2200, 0.3).bp * 0.4 : 0) + (t > 0.05 ? S(TAU * t * 190) * E(-(t - 0.05) * 42) * 1.3 + nz() * E(-(t - 0.05) * 130) : 0), 1.4); },
  rl_bolt: () => { const F = svf(); return make(0.2, (t) => F(nz(), 3000, 0.15).bp * (E(-t * 90) + (t > 0.085 ? E(-(t - 0.085) * 70) * 1.3 : 0)) + sq(t * 900) * (t > 0.085 ? E(-(t - 0.085) * 90) * 0.3 : 0)); },
  shell: () => make(0.13, (t) => S(TAU * t * (520 + t * 900)) * E(-t * 48) + nz() * E(-t * 150) * 0.7, 1.4),
  pump: () => { const F = svf(); return make(0.3, (t) => F(nz(), 1500 + (t > 0.13 ? 900 : 0), 0.22).bp * (E(-t * 38) + (t > 0.14 ? E(-(t - 0.14) * 40) * 1.4 : 0)) + S(TAU * t * 150) * (t > 0.14 ? E(-(t - 0.14) * 50) : 0), 1.4); },
  switch: () => { const F = svf(); return make(0.18, (t) => F(nz(), 900 + 3400 * S(t * 17), 0.4).bp * S(sat(t / 0.18) * Math.PI) + (t > 0.13 ? sq(t * 1100) * E(-(t - 0.13) * 160) * 0.3 : 0)); },
  // ── corpo ──
  step: () => { const F = svf(); return make(0.1, (t) => F(nz(), 620, 0.8).lp * E(-t * 55) * 1.5 + S(TAU * t * 95) * E(-t * 60)); },
  splash: () => { const F = svf(), o = osc(); return make(0.32, (t) => F(nz(), 1900 - t * 2600, 0.5).bp * E(-t * 13) + S(TAU * o(500 + 900 * t)) * E(-t * 22) * 0.3); },
  jump: () => { const o = osc(); return make(0.2, (t) => tri(o(240 + 1700 * t)) * E(-t * 13) * S(sat(t * 30) * 1.57)); },
  land: () => { const o = osc(), F = svf(); return make(0.2, (t) => S(TAU * o(140 * E(-t * 12) + 40)) * E(-t * 18) + F(nz(), 800, 0.8).lp * E(-t * 30)); },
  // ── acertos ──
  hit_wall: () => { const F = svf(), o = osc(); return make(0.14, (t) => F(nz(), 1700, 0.35).bp * E(-t * 55) + S(TAU * o(700 * E(-t * 30) + 180)) * E(-t * 45) * 0.6); },
  hit_metal: () => make(0.3, (t) => (S(TAU * t * 870) + S(TAU * t * 1423) * 0.7 + S(TAU * t * 2310) * 0.4) * E(-t * 17) + nz() * E(-t * 150)),
  clang: () => make(0.8, (t) => (S(TAU * t * 420) + S(TAU * t * 653) * 0.8 + S(TAU * t * 1171) * 0.6 + S(TAU * t * 1790) * 0.3) * E(-t * 6) * (1 + 0.3 * S(t * 60)) + nz() * E(-t * 90) * 0.6),
  crate: () => { const F = svf(); return make(0.45, (t) => { let v = S(TAU * t * 120) * E(-t * 22) * 1.2; for (const [a, f] of [[0, 900], [0.04, 1400], [0.09, 700], [0.15, 1900], [0.23, 1100]]) if (t > a) v += F(nz(), f, 0.25).bp * E(-(t - a) * 42) * (1 - a * 2); return v; }, 1.5); },
  boom: () => { const o = osc(), F = svf(); return make(1.5, (t) => S(TAU * o(34 + 130 * E(-t * 9))) * E(-t * 3.2) * 1.5 + F(nz(), 2200 * E(-t * 4) + 120, 0.6).lp * E(-t * 3.6) * 1.6 + (t > 0.05 ? S(TAU * t * 480 * E(-t * 2.4)) * E(-t * 9) * 0.3 : 0), 2.4); },
  poof: () => { const F = svf(), o = osc(); return make(0.4, (t) => F(nz(), 700 + 2600 * t, 0.7).bp * S(sat(t * 12) * 1.57) * E(-t * 9) + S(TAU * o(300 + 1800 * t)) * E(-t * 14) * 0.45); },
  kill_dragon: () => { const F = svf(), p = osc(); return make(1.1, (t) => (F(nz(), 500 + 1500 * S(t * 3), 0.4).bp + saw(p(90 + 60 * S(t * 9))) * 0.6 * (0.6 + 0.4 * S(t * 170))) * S(sat(t / 1.1) * Math.PI), 1.8); },
  kill_galaxy: () => { const o = osc(), q = osc(); return make(1.2, (t) => (S(TAU * o(1200 * E(-t * 2.6) + 90 + 30 * S(t * 46))) + S(TAU * q(1810 * E(-t * 2.2) + 120)) * 0.5) * E(-t * 2.4)); },
  kill_lava: () => { const F = svf(), o = osc(); return make(1.0, (t) => S(TAU * o(60 + 40 * S(t * 38))) * E(-t * 4) + F(nz(), 900, 0.35).bp * E(-t * 4) * (0.6 + 0.4 * sq(t * 21)), 1.6); },
  kill_ice: () => make(1.1, (t) => { let v = nz() * E(-t * 60) * 0.6; for (let i = 0; i < 9; i++) { const a = i * 0.055; if (t > a) v += S(TAU * (t - a) * (1900 + ((i * 577) % 1900))) * E(-(t - a) * 11) * 0.4; } return v; }),
  kill_gold: () => make(1.2, (t) => { let v = 0; for (let i = 0; i < 8; i++) { const a = i * 0.07; if (t > a) v += (S(TAU * (t - a) * (1318 + (i % 3) * 330)) + S(TAU * (t - a) * (2637 + (i % 3) * 660)) * 0.5) * E(-(t - a) * 12) * 0.5; } return v; }),
  // ── interface ──
  hitmark: () => make(0.08, (t) => S(TAU * t * 1650) * E(-t * 70) + sq(t * 820) * E(-t * 130) * 0.4),
  headshot: () => make(0.32, (t) => (S(TAU * t * 1975) + S(TAU * t * 2960) * 0.6) * E(-t * 15) + nz() * E(-t * 180) * 0.6),
  kill: () => make(0.42, (t) => { let v = 0; for (const [a, f] of [[0, 784], [0.065, 1046], [0.13, 1568]]) if (t > a) v += (tri((t - a) * f) + S(TAU * (t - a) * f * 2) * 0.3) * E(-(t - a) * 13); return v; }),
  assist: () => make(0.25, (t) => { let v = 0; for (const [a, f] of [[0, 880], [0.07, 1108]]) if (t > a) v += tri((t - a) * f) * E(-(t - a) * 20); return v; }),
  ouch: () => { const o = osc(), F = svf(); return make(0.2, (t) => S(TAU * o(300 * E(-t * 14) + 70)) * E(-t * 16) + F(nz(), 900, 0.6).bp * E(-t * 36), 1.6); },
  shield: () => make(0.2, (t) => S(TAU * t * (900 + 300 * S(t * 90))) * E(-t * 20)),
  hover: () => make(0.05, (t) => S(TAU * t * 900) * E(-t * 90)),
  click: () => { const o = osc(); return make(0.13, (t) => S(TAU * o(460 + 760 * E(-((t - 0.03) ** 2) * 2400))) * E(-t * 32)); },
  back: () => { const o = osc(); return make(0.14, (t) => S(TAU * o(760 - 3200 * t)) * E(-t * 26)); },
  tab: () => { const o = osc(); return make(0.1, (t) => tri(o(620 + 2200 * t)) * E(-t * 36)); },
  whoosh: () => { const F = svf(); return make(0.38, (t) => F(nz(), 400 + 3600 * S(sat(t / 0.38) * 2.6), 0.5).bp * S(sat(t / 0.38) * Math.PI)); },
  buy: () => make(0.9, (t) => { let v = nz() * E(-t * 80) * 0.5; for (const [a, f] of [[0, 1046], [0.08, 1318], [0.16, 1568], [0.24, 2093], [0.34, 2637]]) if (t > a) v += (S(TAU * (t - a) * f) + S(TAU * (t - a) * f * 2.01) * 0.4) * E(-(t - a) * 8) * 0.7; return v; }),
  equip: () => { const F = svf(); return make(0.24, (t) => F(nz(), 2400, 0.2).bp * (E(-t * 70) + (t > 0.09 ? E(-(t - 0.09) * 60) : 0)) + (t > 0.09 ? tri((t - 0.09) * 660) * E(-(t - 0.09) * 24) * 0.8 : 0)); },
  deny: () => make(0.26, (t) => sq((t % 0.13) * 170, 0.3) * E(-(t % 0.13) * 18) * 0.7),
  coin: () => make(0.3, (t) => (S(TAU * t * (t < 0.06 ? 988 : 1318)) + S(TAU * t * (t < 0.06 ? 1976 : 2637)) * 0.3) * E(-Math.max(0, t - 0.05) * 13)),
  tick: () => make(0.05, (t) => sq(t * 1200) * E(-t * 110)),
  count: () => make(0.22, (t) => (sq(t * 440, 0.3) * 0.5 + S(TAU * t * 880)) * E(-t * 16)),
  go: () => make(0.7, (t) => (sq(t * 659, 0.3) * 0.4 + sq(t * 988, 0.3) * 0.4 + S(TAU * t * 1318)) * E(-t * 5.5)),
  level: () => make(1.1, (t) => { let v = 0; for (const [a, f] of [[0, 523], [0.1, 659], [0.2, 784], [0.3, 1046], [0.42, 1318]]) if (t > a) v += (tri((t - a) * f) + sq((t - a) * f, 0.25) * 0.25) * E(-(t - a) * 6); return v; }),
  streak: () => make(0.6, (t) => { let v = 0; for (const [a, f] of [[0, 392], [0.08, 523], [0.16, 784]]) if (t > a) v += (saw((t - a) * f) * 0.5 + sq((t - a) * f * 1.005, 0.4) * 0.4) * E(-(t - a) * 7); return v; }),
  respawn: () => { const o = osc(); return make(0.5, (t) => (S(TAU * o(330 + 1300 * t * t * 2)) + S(TAU * t * 1760) * 0.25 * S(t * 60)) * S(sat(t * 2) * Math.PI)); },
  // ── instrumentos ──
  i_kick: () => { const o = osc(); return make(0.32, (t) => S(TAU * o(46 + 190 * E(-t * 34))) * E(-t * 11) + nz() * E(-t * 260) * 0.3, 1.7); },
  i_snare: () => { const F = svf(); return make(0.24, (t) => F(nz(), 2600, 0.6).hp * E(-t * 20) * 0.7 + S(TAU * t * 195) * E(-t * 30), 1.3); },
  i_hat: () => { const F = svf(); return make(0.07, (t) => F(nz(), 3700, 0.5).hp * E(-t * 75)); },
  i_open: () => { const F = svf(); return make(0.24, (t) => F(nz(), 3600, 0.5).hp * E(-t * 16)); },
  i_clap: () => { const F = svf(); return make(0.2, (t) => F(nz(), 1700, 0.35).bp * (E(-t * 90) + (t > 0.012 ? E(-(t - 0.012) * 90) : 0) + (t > 0.026 ? E(-(t - 0.026) * 22) : 0))); },
  i_cow: () => make(0.18, (t) => (sq(t * 562) + sq(t * 845)) * E(-t * 24)),
  // notas em C4 (261,63 Hz)
  n_bass: () => { const F = svf(); return make(0.55, (t) => F(saw(t * 261.63) * 0.7 + sq(t * 130.8) * 0.3, 700 + 2600 * E(-t * 16), 0.5).lp * E(-t * 4.5), 1.6); },
  n_mar: () => make(0.6, (t) => (S(TAU * t * 261.63) + S(TAU * t * 261.63 * 3.93) * 0.35 * E(-t * 18) + S(TAU * t * 261.63 * 9.2) * 0.12 * E(-t * 50)) * E(-t * 8)),
  n_skank: () => { const F = svf(); return make(0.2, (t) => F(saw(t * 261.63) + saw(t * 262.9) * 0.7 + sq(t * 523.3, 0.3) * 0.3, 2600, 0.4).bp * E(-t * 21)); },
  n_brass: () => { const F = svf(); return make(0.8, (t) => F(saw(t * 261.63 + S(t * 34) * 0.02) + saw(t * 263.2) * 0.7 + saw(t * 260.1) * 0.5, 600 + 3000 * sat(t * 24) * E(-t * 3.4), 0.55).lp * sat(t * 90) * E(-t * 3.2), 1.3); },
  n_lead: () => { const F = svf(); return make(0.9, (t) => F(sq(t * 261.63 + S(TAU * 5.6 * t) * 0.045 * sat(t * 4), 0.35) + tri(t * 261.63) * 0.8, 3000, 0.6).lp * sat(t * 120) * E(-t * 2.6)); },
  n_whis: () => make(0.9, (t) => (S(TAU * (t * 523.26 + S(TAU * 6 * t) * 0.05 * sat(t * 5))) + nz() * 0.05) * sat(t * 60) * E(-t * 2.4)),
  n_pluck: () => { const n = Math.round(SR / 261.63), b = new Float32Array(n).map(nz); let i = 0; return make(0.8, () => { const j = (i + 1) % n, v = b[i]; b[i] = (b[i] + b[j]) * 0.497; i = j; return v; }); },
};

// ── vozes: fonte glotal + formantes de vogais ──
const VOW = { a: [820, 1250, 2600], e: [480, 1950, 2600], i: [300, 2300, 3000], o: [480, 860, 2400], u: [320, 720, 2300] };
const VC = { max: { f: 215, k: 1.1, br: 0.05 }, luna: { f: 330, k: 1.22, br: 0.07 }, brutus: { f: 98, k: 0.84, br: 0.09 }, bolt: { f: 180, k: 1, robot: true }, ziggy: { f: 400, k: 1.4, br: 0.12, rasp: 0.35 } };
const LINES = { die: [['a', 0.1, 1.5], ['a', 0.2, 1.7], ['o', 0.3, 0.55]], hurt: [['o', 0.05, 1.25], ['u', 0.13, 0.95]], taunt: [['a', 0.09, 1.1], ['a', 0.09, 1.35], ['i', 0.09, 1.1], ['a', 0.18, 1.5]], spot: [['e', 0.1, 1.2], ['i', 0.18, 1.6]], win: [['i', 0.1, 1.1], ['u', 0.12, 1.4], ['u', 0.4, 1.9]], sel: [['o', 0.09, 1], ['i', 0.22, 1.35]] };
function voiceBuf(ch, kind) {
  const c = VC[ch], L = LINES[kind], tot = L.reduce((a, l) => a + l[1], 0) + 0.06, o = osc(), F = [svf(), svf(), svf()];
  return make(tot, (t) => {
    let k = 0, a = 0; while (k < L.length - 1 && t > a + L[k][1]) a += L[k++][1]; const l = L[k], nx = L[Math.min(k + 1, L.length - 1)], u = sat((t - a) / l[1]), m = u * u, f0 = c.f * (l[2] + (nx[2] - l[2]) * m) * (1 + 0.02 * S(t * 40)), env = sat(t * 60) * sat((tot - t) * 14) * (0.75 + 0.25 * S(u * Math.PI));
    if (c.robot) { const q = Math.round(l[2] * 6 + (u > 0.5 ? 2 : 0)); return (sq(o(260 * Math.pow(2, q / 5)), 0.3) * 0.5 + S(TAU * t * 90) * 0.1) * env * (0.7 + 0.3 * sq(t * 45)); }
    let g = saw(o(f0)) * (1 - (c.br || 0)) + nz() * (c.br || 0) * 2; if (c.rasp) g *= 1 - c.rasp * (0.5 + 0.5 * sq(t * 62)); let v = 0; for (let i = 0; i < 3; i++) { const A = VOW[l[0]][i], B = VOW[nx[0]][i]; v += F[i](g, (A + (B - A) * m) * c.k, 0.14 + i * 0.05).bp * [1, 0.75, 0.3][i]; } return v * env;
  }, 1.4);
}

// ── músicas originais ── cada letra = um semicolcheia; notas em semitons a partir de C4
const N = (s) => s.trim().split(/\s+/).map((x) => (x === '.' ? null : x === '-' ? '-' : +x));
const SONGS = {
  menu: { bpm: 126, sw: 0.12, bars: 8, // ska ensolarado em Dó: C  Am  F  G | C  E7  F  G
    ch: [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2], [0, 4, 7], [-8, -4, 2], [-7, -3, 0], [-5, -1, 5]], root: [0, -3, -7, -5, 0, -8, -7, -5],
    drums: { i_kick: 'x.....x.x.....x.', i_snare: '....x.......x..o', i_hat: 'x.x.x.x.x.x.x.xx', i_cow: '......o.........' },
    bass: [0, null, null, 7, null, null, 12, null, 0, null, 7, null, 4, null, 7, null], skank: '..x...x...x...x.', mar: '0.2.1.2.0.2.1.2.',
    lead: ['n_whis', N(`7 - . 4 . 7 . 9  . 7 . 4 . . 2 .   0 - . 0 . 4 . 7  . 4 . 0 . . -3 .   5 - . 5 . 9 . 12  . 9 . 5 . 7 . 9   11 - . 9 . 7 . 5  . 2 . . . . . .
      7 - . 4 . 7 . 12  . 11 . 12 . . 14 .   16 - . 14 . 12 . 11  . 8 . 11 . . . .   9 - . 12 . 9 . 5  . 7 . 9 . 12 . .   14 - . 11 . 7 . 11  14 . 11 . 7 . . .`)],
    stab: ['n_brass', '................................................x..x..x.........................................................x..x..x.x.x.x.'] },
  battle: { bpm: 148, sw: 0, bars: 8, // surf funk em Lá menor: Am  Am  F  G | Am  C  Dm  E
    ch: [[-3, 0, 4], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2], [-3, 0, 4], [0, 4, 7], [2, 5, 9], [-8, -4, -1]], root: [-3, -3, -7, -5, -3, 0, 2, -8],
    drums: { i_kick: 'x..x..x.x..x....', i_snare: '....x..o....x..o', i_hat: 'xxoxxxoxxxoxxxox', i_open: '..............x.', i_clap: '....x.......x...' },
    bass: [0, null, 0, null, 12, null, 0, 7, null, 0, null, 10, 12, null, 7, null], skank: '..x..x....x..x..', mar: '................',
    lead: ['n_pluck', N(`9 . 9 12 . 9 . 7  4 . 7 . 9 . . .   9 . 9 12 . 16 . 14  12 . 9 . 7 . . .   5 . 5 9 . 12 . 9  5 . 9 . 12 . . .   7 . 7 11 . 14 . 11  7 . 11 . 14 . 11 .
      9 . 9 12 . 9 . 7  4 . 7 . 9 . . .   12 . 12 16 . 19 . 16  12 . 16 . 19 . . .   14 . 14 17 . 21 . 17  14 . 17 . 21 . 17 .   20 . 16 . 11 . 16 .  20 . 23 . 20 . 16 .`)],
    stab: ['n_brass', 'x.....x.........................x.....x.........x.....x.........x.....x.........x.....x.........x.....x.........x..x..x..x..x.x.'] },
};
const JING = { win: [[0, 0, 0.5], [0.13, 4, 0.5], [0.26, 7, 0.5], [0.39, 12, 0.8], [0.7, 9, 0.5], [0.83, 12, 0.5], [0.96, 16, 1], [1.25, 19, 1.4]], lose: [[0, 7, 0.6], [0.28, 6, 0.6], [0.56, 5, 0.6], [0.84, 4, 1.6]] };

export class Audio {
  constructor(set) { this.set = set; this.buf = {}; this.ctx = null; this.lx = this.ly = this.lz = 0; this.rx = 1; this.rz = 0; this.live = 0; this.song = null; this.last = {}; this.duck = 1; }
  // precisa de um gesto do usuário
  unlock() { if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { this.ctx = new C({ latencyHint: 'interactive' }); } catch { return; } const c = this.ctx, m = (this.master = c.createGain()), k = c.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 5; k.attack.value = 0.003; k.release.value = 0.16; m.connect(k); k.connect(c.destination); this.gs = c.createGain(); this.gm = c.createGain(); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.gs.connect(m); this.gm.connect(this.lp); this.lp.connect(m); this.vol(); if (this.want) this.music(this.want); } if (this.ctx.state === 'suspended') this.ctx.resume?.().catch(() => {}); }
  vol() { if (!this.ctx) return; const s = this.set, t = this.ctx.currentTime; this.master.gain.setTargetAtTime(s.mute ? 0 : s.master, t, 0.03); this.gs.gain.setTargetAtTime(s.sfx, t, 0.03); this.gm.gain.setTargetAtTime(s.music * 0.5 * this.duck, t, 0.12); }
  muffle(on) { if (this.ctx) this.lp.frequency.setTargetAtTime(on ? 500 : 18000, this.ctx.currentTime, 0.12); }
  sleep(on) { if (!this.ctx) return; (on ? this.ctx.suspend?.() : this.ctx.resume?.())?.catch?.(() => {}); }
  b(n) { let b = this.buf[n]; if (!b) { const a = SFX[n] ? SFX[n]() : n.startsWith('v_') ? voiceBuf(...n.slice(2).split('_')) : null; if (!a) return null; b = this.buf[n] = this.ctx.createBuffer(1, a.length, SR); b.getChannelData(0).set(a); } return b; }
  *warm(chars) { if (!this.ctx) return; for (const n in SFX) { this.b(n); yield; } for (const c of chars) for (const k in LINES) { this.b(`v_${c}_${k}`); yield; } }
  play(n, vol = 1, rate = 1, pan = 0, when = 0, bus) { const c = this.ctx; if (!c || c.state !== 'running') return; const b = this.b(n); if (!b || (this.live > 34 && !bus)) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); p.connect(bus || this.gs); } else g.connect(bus || this.gs); if (!bus) { this.live++; s.onended = () => { this.live--; g.disconnect(); }; } s.start(when); return s; }
  ui(n, v = 1) { this.play(n, 0.42 * v, rand(0.97, 1.03)); }
  listen(p, yaw) { this.lx = p.x; this.ly = p.y; this.lz = p.z; this.rx = -Math.cos(yaw); this.rz = Math.sin(yaw); }
  pos(n, x, y, z, v = 1, rate = rand(0.93, 1.07), ref = 7) { const dx = x - this.lx, dy = y - this.ly, dz = z - this.lz, d = Math.hypot(dx, dy, dz), g = v / (1 + (d / ref) ** 1.6); if (!(g >= 0.012)) return; const nm = this.ctx?.currentTime || 0; if (nm - (this.last[n] || 0) < 0.022) return; this.last[n] = nm; this.play(n, g * 0.75, rate, d > 0.5 ? ((dx * this.rx + dz * this.rz) / d) * 0.8 : 0); }
  at(n, a, v = 1) { a.human ? this.play(n, 0.4 * v, rand(0.94, 1.06)) : this.pos(n, a.x, a.y + 1, a.z, v * (n === 'step' ? 0.85 : 0.7), undefined, n === 'step' ? 4 : 6); }
  shot(w, a, own) { own ? this.play('shot_' + w, w === 'boom' || w === 'zoom' ? 0.72 : 0.5, rand(0.96, 1.05)) : this.pos('shot_' + w, a.x, a.y + 1.3, a.z, 0.95, rand(0.92, 1.05), 13); }
  voice(c, k, a) { if (!this.ctx) return; const n = `v_${c}_${k}`; a ? (a.human ? this.play(n, 0.34, rand(0.97, 1.05)) : this.pos(n, a.x, a.y + 1.5, a.z, 0.8, rand(0.94, 1.07), 8)) : this.play(n, 0.45, rand(0.98, 1.04)); }
  jingle(k) { const c = this.ctx; if (!c) return; const t = c.currentTime + 0.05; for (const [a, n, l] of JING[k]) { this.play('n_brass', 0.4 * Math.min(1, l + 0.3), 2 ** (n / 12), 0, t + a, this.gs); this.play('n_mar', 0.4, 2 ** ((n + 12) / 12), 0, t + a, this.gs); if (k === 'win') this.play('n_bass', 0.3, 2 ** ((n - 24) / 12), 0, t + a, this.gs); } if (k === 'win') for (let i = 0; i < 6; i++) this.play('i_snare', 0.2 + i * 0.03, 1, 0, t + 0.96 + i * 0.05, this.gs); }
  music(n) { this.want = n; if (!this.ctx) return; if (this.song === n) return; this.song = n; this.stepN = 0; this.nextT = this.ctx.currentTime + 0.12; this.hot = false; }
  // chamado a cada quadro: agenda ~0,25 s de música à frente
  tick() {
    const c = this.ctx; if (!c || c.state !== 'running' || !this.song || this.set.music <= 0) { if (c) this.nextT = Math.max(this.nextT || 0, c.currentTime + 0.05); return; } const G = SONGS[this.song], d = 60 / G.bpm / 4 / (this.hot ? 1.07 : 1); if (this.nextT < c.currentTime - 0.3) this.nextT = c.currentTime + 0.05;
    while (this.nextT < c.currentTime + 0.25) {
      const n = this.stepN++, s = n % 16, bar = ((n / 16) | 0) % G.bars, pass = (n / 16 / G.bars) | 0, t = this.nextT + (s % 2 ? d * G.sw : 0), bus = this.gm, P = (nm, st, v, pan = 0) => this.play(nm, v, 2 ** (st / 12), pan, t, bus), C = G.ch[bar];
      const fill = bar === G.bars - 1 && s > 11, thin = this.song === 'menu' && pass % 4 === 3 && bar < 4;
      if (!thin) for (const k in G.drums) { const h = G.drums[k][s]; if (h !== '.') this.play(k, (k === 'i_kick' ? 0.75 : k === 'i_snare' ? 0.5 : k === 'i_cow' ? 0.12 : k === 'i_clap' ? 0.3 : 0.16) * (h === 'o' ? 0.4 : 1), 1, k === 'i_hat' ? 0.25 : 0, t, bus); } if (fill) this.play('i_snare', 0.28 + (s - 11) * 0.06, 1, 0, t, bus);
      const b = G.bass[s]; if (b !== null) P('n_bass', G.root[bar] - 24 + b, 0.62); if (G.skank[s] === 'x') C.forEach((q, i) => P('n_skank', q + 12, 0.17, -0.3 + i * 0.1)); const m = G.mar[s]; if (m !== '.') P('n_mar', C[+m] + 12, thin ? 0.3 : 0.17, 0.35);
      if (pass % 3 !== 2 || this.song === 'battle') { const L = G.lead[1][(bar * 16 + s) % G.lead[1].length]; if (typeof L === 'number') { P(G.lead[0], L, this.song === 'menu' ? 0.26 : 0.4, -0.1); if (pass % 2) P('n_mar', L + 12, 0.2, 0.2); if (this.song === 'battle' && pass % 2) P('n_lead', L, 0.12, 0.2); } } if (G.stab[1][(bar * 16 + s) % G.stab[1].length] === 'x') C.forEach((q) => P('n_brass', q + 12, 0.14, 0.15)); this.nextT += d;
    }
  }
}
void pick;
