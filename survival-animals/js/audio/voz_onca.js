// Voz da onça-pintada, sintetizada amostra por amostra: pulsos graves e irregulares das cordas vocais, com sub-harmônicos (o que dá a
// rouquidão), passando por ressonâncias da garganta que abrem e fecham com a boca, mais o sopro de ar.
const PI2 = Math.PI * 2, lp = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t)), sv = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** curva por pontos [t, v] */
const curva = (P) => (t) => { let i = 0; while (i < P.length - 2 && t > P[i + 1][0]) i++; const [a, x] = P[i], [b, y] = P[i + 1]; return lp(x, y, (t - a) / (b - a)); };
/** soma em `o`, a partir de t0, um som com altura f0(t), volume amp(t), ressonâncias F(t) e quantidade de sopro */
function voz(o, sr, t0, dur, { f0, amp, F, sopro = 0.25, rouco = 0.5, R }) {
  const n = Math.floor(dur * sr), i0 = Math.floor(t0 * sr), z = F(0).map(() => [0, 0]); let ph = 0, jit = 0, ciclo = 0, k = 1, C = null, br = 0, xa = 0;
  for (let i = 0; i < n && i0 + i < o.length; i++) {
    const t = i / sr; if (i % 48 === 0) { jit += (R() - 0.5) * 0.09 - jit * 0.12; C = F(t).map(([f, bw, g]) => { const r = Math.exp(-Math.PI * bw / sr); return [2 * r * Math.cos(PI2 * f / sr), -r * r, (1 - r) * g * 2.4]; }); }
    ph += f0(t) * (1 + jit) / sr; if (ph >= 1) { ph -= 1; ciclo++; k = (ciclo & 1 ? 1 - rouco * (0.35 + 0.5 * R()) : 1) * (0.88 + 0.24 * R()); }
    const gl = ph < 0.42 ? Math.sin(Math.PI * ph / 0.42) ** 2 : -0.55 * Math.exp(-(ph - 0.42) * 9), ar = (R() * 2 - 1); br += (ar - br) * 0.45; const x0 = gl * k * (1 - sopro * 0.5), x = (x0 - 0.93 * xa) * 5 + br * sopro * (ph < 0.5 ? 1.5 : 0.45); xa = x0; /* irradiação pela boca: tira peso do grave puro */ let s = 0; for (let q = 0; q < z.length; q++) { const [a, b, g] = C[q], w = z[q], y = x * g * 10 + a * w[0] + b * w[1]; w[1] = w[0]; w[0] = y; s += y; }
    o[i0 + i] += Math.tanh(s * 0.42) * amp(t);
  }
}
const env = (a, b, dur) => (t) => sv(0, a, t) * (1 - sv(dur - b, dur, t));
/** tipo: 'esturro' (rugido seguido da sequência rouca de serra), 'rugido' (curto, de ataque e ameaça), 'miado' (filhote) */
export function vozOnca(sr, tipo, sem = 1) {
  let q = (sem * 48271) % 2147483647; const R = () => (q = (q * 16807) % 2147483647) / 2147483647, D = { esturro: 3.7, rugido: 1.5, miado: 0.75 }[tipo], o = new Float32Array(Math.floor(D * sr));
  const ruge = (t0, dur, v) => { const e = env(0.10, dur * 0.45, dur), a = curva([[0, 62], [dur * 0.30, 118], [dur * 0.55, 98], [dur, 48]]), F1 = curva([[0, 300], [dur * 0.32, 640], [dur * 0.6, 520], [dur, 260]]), F2 = curva([[0, 820], [dur * 0.32, 1250], [dur * 0.6, 1050], [dur, 700]]); voz(o, sr, t0, dur, { f0: a, amp: (t) => v * e(t) * (0.86 + 0.14 * Math.sin(t * 61)), F: (t) => [[F1(t), 130, 1], [F2(t), 240, 1.15], [2300, 420, 0.45], [150, 90, 0.18]], sopro: 0.34, rouco: 0.62, R }); };
  if (tipo === 'miado') { const f = curva([[0, 520], [0.14, 760], [0.42, 690], [0.62, 470]]); voz(o, sr, 0.02, 0.64, { f0: f, amp: (t) => 0.55 * env(0.05, 0.28, 0.64)(t), F: (t) => [[f(t) * 1.02, 150, 0.9], [1500, 260, 0.5], [2900, 400, 0.25]], sopro: 0.12, rouco: 0.12, R }); }
  else if (tipo === 'rugido') ruge(0.02, 1.35, 0.95);
  else {
    ruge(0.02, 1.02, 0.92); // depois do rugido, os grunhidos no mesmo compasso em que a boca abre
    for (let i = 2; i < 6; i++) { const t0 = 0.055 + i * 0.5464, v = [0, 0, 0.86, 0.80, 0.66, 0.48][i], d = 0.27; voz(o, sr, t0, d, { f0: curva([[0, 84], [0.08, 92], [d, 60]]), amp: (t) => v * env(0.035, 0.14, d)(t), F: (t) => [[lp(470, 300, t / d), 120, 1], [lp(980, 760, t / d), 220, 1.0], [2100, 420, 0.35], [140, 80, 0.2]], sopro: 0.30, rouco: 0.66, R }); voz(o, sr, t0 + 0.30, 0.17, { f0: () => 128, amp: (t) => v * 0.30 * env(0.05, 0.07, 0.17)(t), F: () => [[620, 260, 0.8], [1350, 400, 0.5]], sopro: 0.86, rouco: 0.3, R }); }
  }
  { const k = Math.exp(-PI2 * 38 / sr), c = 1 - Math.exp(-PI2 * (tipo === 'miado' ? 4200 : 1900) / sr); let a = 0, b = 0, g = 0, h = 0; for (let i = 0; i < o.length; i++) { b = k * (b + o[i] - a); a = o[i]; g += (b - g) * c; h += (g - h) * c; o[i] = tipo === 'miado' ? g : 0.45 * g + 0.55 * h; } } // sem o zumbido abaixo do que se ouve e com o agudo abafado do peito
  let m = 0; for (const v of o) m = Math.max(m, Math.abs(v)); for (let i = 0; i < o.length; i++) o[i] *= 0.92 / (m || 1); return o;
}
