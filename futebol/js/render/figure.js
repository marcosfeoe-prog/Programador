// Jogador 3D: malha contínua com esqueleto, textura própria (uniforme, nome,
// número, rosto e cabelo) e animação por poses calculadas em tempo real.
import * as THREE from 'three';
import { clamp, lerp, sat, smooth, angDiff, damp } from '../util.js';
import { paintPlayer, UV, clothNormal } from './textures.js';
import { stadPatch } from './shade.js';

// Ossos: índice, pai e posição de repouso (jogador de 1,80 m).
const HIPS = 0, SPINE = 1, CHEST = 2, NECK = 3, HEAD = 4, SHL = 5, ELL = 6, HAL = 7, SHR = 8, ELR = 9, HAR = 10, HPL = 11, KNL = 12, ANL = 13, HPR = 14, KNR = 15, ANR = 16;
const BONES = [
  [-1, 0, 0.96, 0], [0, 0, 1.06, 0], [1, 0, 1.25, 0], [2, 0, 1.5, -0.01], [3, 0, 1.58, 0],
  [2, 0.185, 1.44, 0], [5, 0.2, 1.155, 0], [6, 0.205, 0.9, 0],
  [2, -0.185, 1.44, 0], [8, -0.2, 1.155, 0], [9, -0.205, 0.9, 0],
  [0, 0.095, 0.92, 0], [11, 0.1, 0.5, 0], [12, 0.1, 0.085, 0],
  [0, -0.095, 0.92, 0], [14, -0.1, 0.5, 0], [15, -0.1, 0.085, 0],
];
const NB = BONES.length;
export const POSE = NB * 3 + 3; // ângulos + (altura do quadril, desloc. lateral, desloc. frontal)
const HY = NB * 3;

// ---------- malha ----------
class Builder {
  constructor() {
    this.p = [];
    this.uv = [];
    this.si = [];
    this.sw = [];
    this.ix = [];
    this.seams = [];
  }
  // rings: { y, x, z, rx, rz, w:[[osso,peso]...], e?: expoente }
  tube(rings, seg, a0, rect, o = {}) {
    const base = this.p.length / 3;
    const n = rings.length;
    let len = 0;
    const acc = [0];
    for (let i = 1; i < n; i++) {
      len += Math.hypot(rings[i].y - rings[i - 1].y, (rings[i].x || 0) - (rings[i - 1].x || 0), (rings[i].z || 0) - (rings[i - 1].z || 0)) + 0.35 * Math.abs(rings[i].rx - rings[i - 1].rx);
      acc.push(len);
    }
    rings.forEach((r, i) => {
      for (let j = 0; j <= seg; j++) {
        const a = a0 - (j / seg) * Math.PI * 2;
        const e = r.e || 1;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const ex = Math.sign(c) * Math.pow(Math.abs(c), e) * r.rx;
        const ez = Math.sign(s) * Math.pow(Math.abs(s), e) * r.rz;
        if (o.axisZ) this.p.push((r.x || 0) + ex, r.y + ez, r.z || 0);
        else this.p.push((r.x || 0) + ex, r.y, (r.z || 0) + ez);
        const v = acc[i] / (len || 1);
        this.uv.push(lerp(rect[0], rect[2], j / seg), 1 - lerp(rect[1], rect[3], o.flipV ? v : 1 - v));
        const w = r.w;
        this.si.push(w[0][0], w[1] ? w[1][0] : 0, 0, 0);
        this.sw.push(w[0][1], w[1] ? w[1][1] : 0, 0, 0);
      }
      this.seams.push([base + i * (seg + 1), base + i * (seg + 1) + seg]);
    });
    for (let i = 0; i < n - 1; i++)
      for (let j = 0; j < seg; j++) {
        const a = base + i * (seg + 1) + j;
        const b = a + seg + 1;
        if (o.axisZ) this.ix.push(a, a + 1, b, b, a + 1, b + 1);
        else this.ix.push(a, a + 1, b, b, a + 1, b + 1);
      }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.ix);
    g.computeVertexNormals();
    const N = g.attributes.normal;
    for (const [a, b] of this.seams) {
      const x = N.getX(a) + N.getX(b);
      const y = N.getY(a) + N.getY(b);
      const z = N.getZ(a) + N.getZ(b);
      const l = Math.hypot(x, y, z) || 1;
      N.setXYZ(a, x / l, y / l, z / l);
      N.setXYZ(b, x / l, y / l, z / l);
    }
    return g;
  }
}

const geoCache = new Map();
function bodyGeometry(hair, seg, long) {
  const key = `${hair}|${seg}|${long}`;
  if (geoCache.has(key)) return geoCache.get(key);
  const B = new Builder();
  const r = (y, x, z, rx, rz, ...w) => ({ y, x, z, rx, rz, w: w.length === 1 ? [[w[0], 1]] : [[w[0], w[1]], [w[2], 1 - w[1]]] });
  // Camisa
  B.tube([
    r(0.868, 0, 0, 0.16, 0.11, HIPS), r(0.862, 0, 0, 0.197, 0.146, HIPS), r(0.96, 0, 0, 0.181, 0.13, HIPS, 0.75, SPINE), r(1.06, 0, 0.002, 0.165, 0.114, SPINE, 0.8, HIPS),
    r(1.16, 0, 0.004, 0.165, 0.112, SPINE, 0.6, CHEST), r(1.26, 0, 0.006, 0.18, 0.119, CHEST), r(1.35, 0, 0.004, 0.192, 0.121, CHEST), r(1.42, 0, 0, 0.19, 0.11, CHEST),
    r(1.458, 0, -0.003, 0.168, 0.095, CHEST), r(1.486, 0, -0.005, 0.12, 0.081, CHEST), r(1.5, 0, -0.006, 0.09, 0.074, CHEST), r(1.512, 0, -0.006, 0.071, 0.07, CHEST, 0.7, NECK), r(1.508, 0, -0.006, 0.058, 0.06, CHEST, 0.6, NECK),
  ], seg + 4, 0, UV.torso);
  for (const s of [1, -1]) {
    const [SH, EL, HA, HP, KN, AN] = s > 0 ? [SHL, ELL, HAL, HPL, KNL, ANL] : [SHR, ELR, HAR, HPR, KNR, ANR];
    const half = (R) => (s > 0 ? [R[0], R[1], (R[0] + R[2]) / 2, R[3]] : [(R[0] + R[2]) / 2, R[1], R[2], R[3]]);
    // Manga
    const end = long ? 0.93 : 1.215;
    const sl = [r(1.488, s * 0.1, -0.003, 0.02, 0.045, CHEST), r(1.482, s * 0.135, -0.002, 0.042, 0.06, CHEST, 0.75, SH), r(1.462, s * 0.166, 0, 0.056, 0.067, CHEST, 0.45, SH), r(1.43, s * 0.184, 0, 0.063, 0.07, SH, 0.8, CHEST), r(1.38, s * 0.193, 0, 0.061, 0.067, SH), r(1.3, s * 0.197, 0, 0.058, 0.064, SH)];
    if (long) sl.push(r(1.2, s * 0.199, 0, 0.05, 0.054, SH, 0.7, EL), r(1.13, s * 0.201, 0, 0.048, 0.052, EL, 0.75, SH), r(1.03, s * 0.203, 0, 0.043, 0.047, EL));
    sl.push(r(end, s * 0.2, 0, long ? 0.037 : 0.06, long ? 0.04 : 0.066, long ? EL : SH), r(end + 0.004, s * 0.2, 0, 0.03, 0.03, long ? EL : SH));
    B.tube(sl.reverse(), seg - 4, 0, half(UV.sleeve));
    // Braço e mão
    const glove = long ? 1.28 : 1;
    B.tube([
      r(0.715, s * 0.205, 0.012, 0.005, 0.008, HA), r(0.735, s * 0.206, 0.01, 0.015 * glove, 0.026 * glove, HA), r(0.79, s * 0.207, 0.008, 0.02 * glove, 0.039 * glove, HA), r(0.845, s * 0.206, 0.006, 0.023 * glove, 0.041 * glove, HA), r(0.885, s * 0.205, 0, 0.025, 0.032, HA, 0.6, EL),
    ], seg - 6, 0, long ? UV.glove : UV.skin);
    if (!long) B.tube([
      r(0.885, s * 0.205, 0, 0.025, 0.031, HA, 0.6, EL), r(0.97, s * 0.204, 0, 0.032, 0.036, EL), r(1.06, s * 0.202, 0, 0.04, 0.044, EL), r(1.13, s * 0.2, 0, 0.04, 0.043, EL, 0.7, SH), r(1.18, s * 0.199, 0, 0.042, 0.045, SH, 0.65, EL), r(1.27, s * 0.197, 0, 0.047, 0.05, SH),
    ], seg - 6, 0, UV.skin);
    // Calção
    B.tube([
      r(0.625, s * 0.1, 0, 0.075, 0.08, HP), r(0.618, s * 0.1, 0.002, 0.103, 0.114, HP), r(0.7, s * 0.1, 0.002, 0.103, 0.114, HP), r(0.8, s * 0.097, -0.004, 0.101, 0.118, HP), r(0.885, s * 0.084, -0.008, 0.102, 0.124, HP, 0.5, HIPS), r(0.95, s * 0.066, -0.006, 0.106, 0.12, HIPS, 0.8, HP), r(1.0, s * 0.05, 0, 0.108, 0.11, HIPS),
    ], seg, 0, half(UV.shorts));
    // Coxa e joelho
    B.tube([
      r(0.425, s * 0.1, -0.004, 0.05, 0.054, KN), r(0.47, s * 0.1, 0.004, 0.053, 0.058, KN, 0.75, HP), r(0.51, s * 0.1, 0.008, 0.056, 0.062, HP, 0.55, KN), r(0.56, s * 0.1, 0.006, 0.062, 0.068, HP, 0.85, KN), r(0.66, s * 0.1, 0.002, 0.076, 0.084, HP), r(0.74, s * 0.099, 0, 0.082, 0.092, HP),
    ], seg - 4, 0, UV.skin);
    // Meião com panturrilha
    B.tube([
      r(0.075, s * 0.1, -0.012, 0.036, 0.044, AN), r(0.12, s * 0.1, -0.008, 0.036, 0.04, AN, 0.55, KN), r(0.19, s * 0.1, -0.008, 0.041, 0.045, KN), r(0.28, s * 0.1, -0.014, 0.051, 0.058, KN), r(0.36, s * 0.1, -0.014, 0.056, 0.063, KN), r(0.43, s * 0.1, -0.006, 0.055, 0.06, KN), r(0.452, s * 0.1, -0.002, 0.056, 0.061, KN), r(0.45, s * 0.1, -0.002, 0.048, 0.052, KN),
    ], seg - 4, 0, half(UV.sock));
    // Chuteira
    const f = (z, y, rx, ry) => ({ y, x: s * 0.1, z, rx, rz: ry, w: [[AN, 1]] });
    B.tube([f(-0.078, 0.045, 0.006, 0.01), f(-0.07, 0.05, 0.028, 0.036), f(-0.035, 0.056, 0.038, 0.05), f(0.02, 0.054, 0.04, 0.048), f(0.075, 0.045, 0.043, 0.037), f(0.125, 0.036, 0.044, 0.028), f(0.17, 0.03, 0.034, 0.021), f(0.195, 0.028, 0.006, 0.006)], seg - 6, 0, UV.boot, { axisZ: true });
  }
  // Pescoço
  B.tube([r(1.45, 0, -0.008, 0.066, 0.064, CHEST), r(1.52, 0, -0.008, 0.053, 0.056, NECK), r(1.565, 0, -0.004, 0.051, 0.056, NECK, 0.6, HEAD), r(1.61, 0, -0.012, 0.05, 0.056, HEAD)], seg - 2, 0, UV.skin);
  // Cabeça
  const h0 = B.p.length / 3;
  const headRings = [
    r(1.572, 0, 0.05, 0.008, 0.01, HEAD), r(1.576, 0, 0.044, 0.028, 0.03, HEAD), r(1.592, 0, 0.03, 0.045, 0.054, HEAD), r(1.615, 0, 0.018, 0.057, 0.072, HEAD), r(1.64, 0, 0.011, 0.065, 0.083, HEAD), r(1.662, 0, 0.007, 0.069, 0.089, HEAD), r(1.684, 0, 0.004, 0.072, 0.093, HEAD),
    r(1.705, 0, 0.002, 0.0735, 0.095, HEAD), r(1.728, 0, 0, 0.0745, 0.097, HEAD), r(1.755, 0, -0.003, 0.073, 0.095, HEAD), r(1.782, 0, -0.005, 0.066, 0.086, HEAD), r(1.803, 0, -0.006, 0.053, 0.069, HEAD), r(1.817, 0, -0.006, 0.033, 0.044, HEAD), r(1.822, 0, -0.006, 0.004, 0.005, HEAD),
  ];
  const hs = seg + 8;
  B.tube(headRings, hs, -Math.PI / 2, UV.head);
  for (let i = h0; i < B.p.length / 3; i++) {
    const x = B.p[i * 3];
    const y = B.p[i * 3 + 1];
    const z = B.p[i * 3 + 2];
    if (z < 0.05) continue;
    const g = (cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
    B.p[i * 3 + 2] += 0.021 * g(0, 1.672, 0.013, 0.017) + 0.008 * g(0, 1.695, 0.01, 0.02) - 0.008 * (g(0.031, 1.703, 0.017, 0.012) + g(-0.031, 1.703, 0.017, 0.012)) + 0.005 * g(0, 1.638, 0.022, 0.009) + 0.004 * g(0, 1.722, 0.05, 0.01);
  }
  for (const s of [1, -1]) B.tube([r(1.66, s * 0.07, -0.008, 0.003, 0.006, HEAD), r(1.668, s * 0.076, -0.008, 0.007, 0.014, HEAD), r(1.69, s * 0.079, -0.011, 0.008, 0.019, HEAD), r(1.708, s * 0.078, -0.013, 0.006, 0.014, HEAD), r(1.714, s * 0.075, -0.013, 0.002, 0.004, HEAD)], 8, 0, UV.skin);
  // Cabelo
  const cap = (t, low, puff = 0, top = 0) => {
    const k = (y, z, rx, rz) => r(y + top * sat((y - 1.72) * 12), 0, z - 0.004, rx + t, rz + t, HEAD);
    B.tube([
      k(low, -0.034, 0.05, 0.062), k(low + 0.005, -0.032, 0.066 + puff * 0.4, 0.066 + puff * 0.4), k(1.69, -0.024, 0.0725 + puff * 0.7, 0.072 + puff * 0.7), k(1.72, -0.017, 0.0745 + puff, 0.081 + puff), k(1.748, -0.008, 0.074 + puff, 0.09 + puff), k(1.768, -0.004, 0.0705 + puff, 0.092 + puff),
      k(1.79, -0.005, 0.062 + puff, 0.081 + puff * 0.9), k(1.808 + puff * 0.4, -0.006, 0.048 + puff * 0.8, 0.062 + puff * 0.7), k(1.821 + puff * 0.7, -0.006, 0.026 + puff * 0.45, 0.034 + puff * 0.4), k(1.826 + puff * 0.8, -0.006, 0.003, 0.003),
    ], seg, -Math.PI / 2, UV.hair);
  };
  if (hair === 0) cap(0.002, 1.655);
  else if (hair === 1) cap(0.007, 1.65, 0, 0.006);
  else if (hair === 2) cap(0.011, 1.645, 0.002, 0.014);
  else if (hair === 3) cap(0.012, 1.65, 0.034, 0.012);
  else if (hair === 4) {
    cap(0.009, 1.635, 0, 0.004);
    B.tube([r(1.73, 0, -0.115, 0.004, 0.004, HEAD), r(1.738, 0, -0.118, 0.026, 0.026, HEAD), r(1.762, 0, -0.121, 0.033, 0.033, HEAD), r(1.786, 0, -0.118, 0.026, 0.026, HEAD), r(1.794, 0, -0.114, 0.004, 0.004, HEAD)], 10, 0, UV.hair);
  } else if (hair === 5) {
    cap(0.0015, 1.66);
    B.tube([r(1.74, 0, -0.012, 0.024, 0.098, HEAD), r(1.8, 0, -0.008, 0.026, 0.092, HEAD), r(1.835, 0, -0.008, 0.02, 0.072, HEAD), r(1.846, 0, -0.008, 0.004, 0.04, HEAD)], 14, 0, UV.hair);
  }
  // Proporção final da cabeça: um pouco mais larga e curta.
  for (let i = h0; i < B.p.length / 3; i++) {
    B.p[i * 3] *= 1.075;
    B.p[i * 3 + 1] = 1.556 + (B.p[i * 3 + 1] - 1.572) * 0.95;
  }
  const g = B.build();
  geoCache.set(key, g);
  return g;
}

// ---------- ciclos de corrida (graus; + = perna à frente / joelho dobrado) ----------
const CYC = {
  walkH: [26, 20, 10, 0, -10, -14, 0, 18, 28, 28], walkK: [5, 14, 14, 8, 6, 28, 56, 50, 22, 5],
  jogH: [28, 22, 8, -8, -15, -4, 18, 36, 42, 36], jogK: [14, 32, 34, 22, 30, 62, 84, 72, 42, 16],
  runH: [34, 24, 6, -12, -19, -6, 28, 57, 68, 54], runK: [20, 32, 30, 18, 46, 98, 118, 96, 56, 22],
};
function cyc(tab, f) {
  const x = (f - Math.floor(f)) * 10;
  const i = Math.floor(x);
  const t = x - i;
  const p0 = tab[(i + 9) % 10];
  const p1 = tab[i % 10];
  const p2 = tab[(i + 1) % 10];
  const p3 = tab[(i + 2) % 10];
  return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
}
const D = Math.PI / 180;

// Escreve em `o` a pose para o estado do jogador.
const tmp = new Float32Array(POSE);
function setJ(o, j, x, y = 0, z = 0) {
  o[j * 3] = x * D;
  o[j * 3 + 1] = y * D;
  o[j * 3 + 2] = z * D;
}

function legs(o, hl, kl, hr, kr, al, ar) {
  setJ(o, HPL, -hl, 0, 2);
  setJ(o, KNL, kl);
  setJ(o, ANL, al === undefined ? clamp(hl - kl, -25, 25) * 0.7 : al);
  setJ(o, HPR, -hr, 0, -2);
  setJ(o, KNR, kr);
  setJ(o, ANR, ar === undefined ? clamp(hr - kr, -25, 25) * 0.7 : ar);
}
// Altura do quadril para o pé mais baixo tocar o chão.
function hipHeight(o, pitch = 0) {
  const f = (h, k) => 0.42 * Math.cos(o[h * 3] + pitch) * Math.cos(o[h * 3 + 2]) + 0.415 * Math.cos(o[h * 3] + o[k * 3] + pitch) + 0.125;
  return Math.max(f(HPL, KNL), f(HPR, KNR));
}

export function locomotion(o, st) {
  const { sp, phase, lean, bank, t, seed, gk, ready, tired } = st;
  const w = 1 - smooth(1.7, 3, sp);
  const j = sp < 5 ? 1 - w : 1 - smooth(5, 7.6, sp);
  const r = 1 - w - j;
  const mix = (a, b, c, f) => w * cyc(a, f) + j * cyc(b, f) + r * cyc(c, f);
  const amp = smooth(0.15, 1.3, sp);
  const f1 = phase;
  const f2 = phase + 0.5;
  const idle = 1 - amp;
  const breath = Math.sin(t * (1.6 + tired * 1.6) + seed);
  let hl = mix(CYC.walkH, CYC.jogH, CYC.runH, f1) * amp;
  let kl = mix(CYC.walkK, CYC.jogK, CYC.runK, f1) * amp;
  let hr = mix(CYC.walkH, CYC.jogH, CYC.runH, f2) * amp;
  let kr = mix(CYC.walkK, CYC.jogK, CYC.runK, f2) * amp;
  // Postura de espera
  const st0 = ready ? 1 : 0;
  hl += idle * lerp(3, 26, st0);
  hr += idle * lerp(-2, 26, st0);
  kl += idle * lerp(6, 44, st0);
  kr += idle * lerp(5, 44, st0);
  if (st.back) {
    // Andando de costas: ciclo mais curto
    hl *= 0.6;
    hr *= 0.6;
  }
  legs(o, hl, kl, hr, kr);
  if (st0 || st.side) {
    const ab = 9 * Math.max(st0 * idle, st.side || 0);
    o[HPL * 3 + 2] += ab * D;
    o[HPR * 3 + 2] -= ab * D;
  }
  const c = Math.cos((phase - 0.02) * Math.PI * 2);
  const armA = (w * 22 + j * 30 + r * 46) * amp;
  const el = w * 18 + j * 78 + r * 92;
  const el0 = lerp(12, el, amp);
  const out = lerp(5, 9, j + r) + (ready ? 16 * idle : 0);
  setJ(o, SHL, c * armA - (j + r) * 6 * amp - (ready ? 34 * idle : 0) + breath * 1.2 * idle, 0, out);
  setJ(o, SHR, -c * armA - (j + r) * 6 * amp - (ready ? 34 * idle : 0) + breath * 1.2 * idle, 0, -out);
  setJ(o, ELL, -el0 - (ready ? 50 * idle : 0) - Math.max(0, -c) * 16 * amp, 0, 0);
  setJ(o, ELR, -el0 - (ready ? 50 * idle : 0) - Math.max(0, c) * 16 * amp, 0, 0);
  setJ(o, HAL, -6);
  setJ(o, HAR, -6);
  const tw = c * (w * 5 + j * 8 + r * 11) * amp;
  setJ(o, HIPS, lean * 0.45, tw * 0.5, bank);
  setJ(o, SPINE, lean * 0.3 + 2 + st0 * idle * 14, -tw * 0.6, -bank * 0.3);
  setJ(o, CHEST, lean * 0.25 + breath * 1.1 * idle + st0 * idle * 8, -tw * 0.9, -bank * 0.2);
  setJ(o, NECK, -lean * 0.4 - st0 * idle * 10, tw * 0.5, -bank * 0.2);
  setJ(o, HEAD, -lean * 0.4 - st0 * idle * 8, tw * 0.5, 0);
  // Cansado e parado: mãos na cintura
  if (tired > 0.45 && !gk && idle > 0.6 && !ready) {
    const k = sat((tired - 0.45) * 4) * sat((idle - 0.6) * 4);
    const q = [[SHL, 14, 0, 38], [ELL, -30, 0, -78], [SHR, 14, 0, -38], [ELR, -30, 0, 78]];
    for (const [b, x, y, z] of q) {
      o[b * 3] = lerp(o[b * 3], x * D, k);
      o[b * 3 + 1] = lerp(o[b * 3 + 1], y * D, k);
      o[b * 3 + 2] = lerp(o[b * 3 + 2], z * D, k);
    }
    o[CHEST * 3] += 8 * k * D;
  }
  const flight = (j * 0.035 + r * 0.05) * amp * Math.max(0, Math.sin((phase * 2 + 0.28) * Math.PI * 2));
  o[HY] = hipHeight(o, o[0]) + flight;
  o[HY + 1] = 0;
  o[HY + 2] = 0;
}

// Quadros-chave: [t, { osso: [x,y,z], hy, hx, hz }]
function keys(o, list, t) {
  let i = 0;
  while (i < list.length - 2 && t > list[i + 1][0]) i++;
  const [t0, a] = list[i];
  const [t1, b] = list[Math.min(i + 1, list.length - 1)];
  const u = t1 > t0 ? smooth(0, 1, (t - t0) / (t1 - t0)) : 1;
  for (const k in b) {
    if (k === 'hy') o[HY] = lerp(a.hy === undefined ? o[HY] : a.hy, b.hy, u);
    else {
      const j = +k;
      const pa = a[k] || [0, 0, 0];
      const pb = b[k];
      for (let c = 0; c < 3; c++) o[j * 3 + c] = lerp(pa[c], pb[c], u) * D;
    }
  }
}

function mirror(o) {
  const sw = (a, b) => {
    for (let c = 0; c < 3; c++) {
      const s = c === 0 ? 1 : -1;
      const x = o[a * 3 + c];
      o[a * 3 + c] = o[b * 3 + c] * s;
      o[b * 3 + c] = x * s;
    }
  };
  sw(SHL, SHR);
  sw(ELL, ELR);
  sw(HAL, HAR);
  sw(HPL, HPR);
  sw(KNL, KNR);
  sw(ANL, ANR);
  for (const j of [HIPS, SPINE, CHEST, NECK, HEAD]) {
    o[j * 3 + 1] *= -1;
    o[j * 3 + 2] *= -1;
  }
}

// Poses de ação sobre a corrida. Devolve o peso com que substituem a base.
function action(o, p, a, t, seed) {
  const k = a.k;
  const left = p.rec && p.rec.foot === 'E';
  if (k === 'kick') {
    const run = a.runup || 0;
    if (a.t < run) return -1; // ainda na corrida até a bola
    const c = a.c - run;
    const x = a.t - run;
    const big = a.kind === 'shot' || a.kind === 'lob' || a.kind === 'cross' || a.kind === 'clear' ? 1 : 0.55;
    const wu = c * 0.55;
    keys(o, [
      [0, { [HPR]: [8, 0, -4], [KNR]: [30, 0, 0], [ANR]: [20, 0, 0], [HPL]: [-12, 0, 2], [KNL]: [16, 0, 0], [ANL]: [0, 0, 0], [SHL]: [-10, 0, 30], [SHR]: [10, 0, -14], [ELL]: [-30, 0, 0], [ELR]: [-40, 0, 0], [HIPS]: [0, 0, 0], [SPINE]: [4, 0, 0], [CHEST]: [2, 0, 0], [HEAD]: [12, 0, 0] }],
      [wu, { [HPR]: [46 * big, 0, -10], [KNR]: [96 * big, 0, 0], [ANR]: [30, 0, 0], [HPL]: [-20, 0, 6], [KNL]: [24, 0, 0], [ANL]: [0, 0, 0], [SHL]: [-34 * big, 0, 66 * big + 10], [SHR]: [34 * big, 0, -26], [ELL]: [-34, 0, 0], [ELR]: [-50, 0, 0], [HIPS]: [-4, 14 * big, 6 * big], [SPINE]: [2, -10 * big, 0], [CHEST]: [-4, -12 * big, 0], [HEAD]: [18, 0, 0] }],
      [c, { [HPR]: [-24, 0, -12], [KNR]: [16, 0, 0], [ANR]: [38, 0, 0], [HPL]: [-6, 0, 8], [KNL]: [20, 0, 0], [ANL]: [0, 0, 0], [SHL]: [10, 0, 58 * big + 8], [SHR]: [20, 0, -34], [ELL]: [-26, 0, 0], [ELR]: [-34, 0, 0], [HIPS]: [-8 * big, -10 * big, 8 * big], [SPINE]: [8, 4, 0], [CHEST]: [8, 8 * big, 0], [HEAD]: [20, 0, 0] }],
      [c + 0.13, { [HPR]: [-78 * big, 0, -4], [KNR]: [12, 0, 0], [ANR]: [24, 0, 0], [HPL]: [4, 0, 6], [KNL]: [12, 0, 0], [ANL]: [8, 0, 0], [SHL]: [-34 * big, 0, 26], [SHR]: [30 * big, 0, -40 * big], [ELL]: [-34, 0, 0], [ELR]: [-22, 0, 0], [HIPS]: [-8 * big, -20 * big, 4 * big], [SPINE]: [12, 8, 0], [CHEST]: [12, 14 * big, 0], [HEAD]: [2, 0, 0] }],
      [c + 0.36, { [HPR]: [-24, 0, 0], [KNR]: [26, 0, 0], [ANR]: [0, 0, 0], [HPL]: [-6, 0, 2], [KNL]: [14, 0, 0], [ANL]: [0, 0, 0], [SHL]: [0, 0, 16], [SHR]: [4, 0, -16], [ELL]: [-40, 0, 0], [ELR]: [-40, 0, 0], [HIPS]: [0, 0, 0], [SPINE]: [6, 0, 0], [CHEST]: [4, 0, 0], [HEAD]: [0, 0, 0] }],
    ], x);
    if (left) mirror(o);
    o[HY] = hipHeight(o, o[0]);
    return 1 - smooth(c + 0.2, c + 0.4, x);
  }
  if (k === 'tackle') {
    keys(o, [
      [0, { [HPR]: [-20, 0, -4], [KNR]: [30, 0, 0], [HPL]: [-10, 0, 4], [KNL]: [30, 0, 0], [SHL]: [0, 0, 24], [SHR]: [0, 0, -24], [ELL]: [-50, 0, 0], [ELR]: [-50, 0, 0], [HIPS]: [4, 0, 0], [SPINE]: [10, 0, 0], [CHEST]: [8, 0, 0], [ANR]: [0, 0, 0], [ANL]: [0, 0, 0] }],
      [0.13, { [HPR]: [-58, 0, -10], [KNR]: [18, 0, 0], [HPL]: [8, 0, 8], [KNL]: [58, 0, 0], [SHL]: [-20, 0, 54], [SHR]: [30, 0, -44], [ELL]: [-30, 0, 0], [ELR]: [-40, 0, 0], [HIPS]: [-6, 12, 0], [SPINE]: [14, -6, 0], [CHEST]: [10, -6, 0], [ANR]: [-20, 0, 0], [ANL]: [20, 0, 0] }],
      [0.46, { [HPR]: [-20, 0, -4], [KNR]: [24, 0, 0], [HPL]: [-6, 0, 4], [KNL]: [24, 0, 0], [SHL]: [0, 0, 20], [SHR]: [0, 0, -20], [ELL]: [-50, 0, 0], [ELR]: [-50, 0, 0], [HIPS]: [4, 0, 0], [SPINE]: [8, 0, 0], [CHEST]: [6, 0, 0], [ANR]: [0, 0, 0], [ANL]: [0, 0, 0] }],
    ], a.t);
    o[HY] = hipHeight(o, o[0]);
    return 1 - smooth(0.3, 0.46, a.t);
  }
  if (k === 'slide') {
    const base = { [HPR]: [-34, 0, -4], [KNR]: [12, 0, 0], [HPL]: [-36, 0, 34], [KNL]: [152, 0, 0], [SHL]: [48, 0, 46], [SHR]: [-20, 0, -40], [ELL]: [-24, 0, 0], [ELR]: [-40, 0, 0], [HIPS]: [-62, 10, 10], [SPINE]: [18, 0, 0], [CHEST]: [18, 0, 0], [NECK]: [14, 0, 0], [HEAD]: [16, 0, 0], [ANR]: [-10, 0, 0], [ANL]: [20, 0, 0], hy: 0.24 };
    const up = { [HPR]: [-50, 0, -4], [KNR]: [80, 0, 0], [HPL]: [-20, 0, 6], [KNL]: [100, 0, 0], [SHL]: [20, 0, 30], [SHR]: [-20, 0, -30], [ELL]: [-40, 0, 0], [ELR]: [-40, 0, 0], [HIPS]: [12, 0, 0], [SPINE]: [18, 0, 0], [CHEST]: [10, 0, 0], [NECK]: [0, 0, 0], [HEAD]: [0, 0, 0], [ANR]: [0, 0, 0], [ANL]: [20, 0, 0], hy: 0.58 };
    keys(o, [[0, { ...up, hy: 0.86 }], [0.16, base], [0.82, base], [1.2, up], [1.4, up]], a.t);
    return Math.min(smooth(0, 0.08, a.t), 1 - smooth(1.15, 1.35, a.t));
  }
  if (k === 'fall') {
    const s = seed % 2 > 1 ? 1 : -1;
    const down = { [HPR]: [-30, 0, -8], [KNR]: [50, 0, 0], [HPL]: [-8, 0, 6], [KNL]: [18, 0, 0], [SHL]: [-120, 0, 30], [SHR]: [-100, 0, -36], [ELL]: [-50, 0, 0], [ELR]: [-60, 0, 0], [HIPS]: [84, 0, 24 * s], [SPINE]: [-4, 0, 0], [CHEST]: [-6, 0, 0], [NECK]: [-16, 20 * s, 0], [HEAD]: [-10, 10 * s, 0], [ANR]: [30, 0, 0], [ANL]: [30, 0, 0], hy: 0.16 };
    const knee = { [HPR]: [-80, 0, -6], [KNR]: [90, 0, 0], [HPL]: [-10, 0, 6], [KNL]: [100, 0, 0], [SHL]: [-50, 0, 14], [SHR]: [-50, 0, -14], [ELL]: [-20, 0, 0], [ELR]: [-20, 0, 0], [HIPS]: [24, 0, 0], [SPINE]: [20, 0, 0], [CHEST]: [14, 0, 0], [NECK]: [0, 0, 0], [HEAD]: [0, 0, 0], [ANR]: [0, 0, 0], [ANL]: [30, 0, 0], hy: 0.53 };
    const st = { [HPR]: [-14, 0, -2], [KNR]: [20, 0, 0], [HPL]: [-8, 0, 2], [KNL]: [16, 0, 0], [SHL]: [0, 0, 12], [SHR]: [0, 0, -12], [ELL]: [-40, 0, 0], [ELR]: [-40, 0, 0], [HIPS]: [14, 0, 0], [SPINE]: [8, 0, 0], [CHEST]: [4, 0, 0], [NECK]: [0, 0, 0], [HEAD]: [0, 0, 0], [ANR]: [0, 0, 0], [ANL]: [0, 0, 0], hy: 0.93 };
    const d = a.d;
    keys(o, [[0, st], [0.3, down], [d - 0.75, down], [d - 0.38, knee], [d, st]], a.t);
    return Math.min(smooth(0, 0.1, a.t), 1 - smooth(d - 0.12, d, a.t));
  }
  if (k === 'jump' || k === 'head' || k === 'claim') {
    const claim = k === 'claim';
    const g = k === 'head' ? sat(a.t / 0.12) : 1;
    const x = k === 'head' ? 0.26 + a.t : a.t;
    keys(o, [
      [0, { [HPR]: [-30, 0, -4], [KNR]: [50, 0, 0], [HPL]: [-30, 0, 4], [KNL]: [50, 0, 0], [SHL]: [30, 0, 24], [SHR]: [30, 0, -24], [ELL]: [-60, 0, 0], [ELR]: [-60, 0, 0], [SPINE]: [12, 0, 0], [CHEST]: [8, 0, 0], [NECK]: [-10, 0, 0], [HEAD]: [-10, 0, 0] }],
      [0.24, { [HPR]: [22, 0, -6], [KNR]: [44, 0, 0], [HPL]: [14, 0, 6], [KNL]: [34, 0, 0], [SHL]: claim ? [-168, 0, 8] : [-46, 0, 62], [SHR]: claim ? [-168, 0, -8] : [-46, 0, -62], [ELL]: claim ? [-14, 0, 0] : [-70, 0, 0], [ELR]: claim ? [-14, 0, 0] : [-70, 0, 0], [SPINE]: [-16, 0, 0], [CHEST]: [-14, 0, 0], [NECK]: [-14, 0, 0], [HEAD]: [-16, 0, 0] }],
      [0.36, { [HPR]: [-20, 0, -4], [KNR]: [30, 0, 0], [HPL]: [-24, 0, 4], [KNL]: [28, 0, 0], [SHL]: claim ? [-150, 0, 6] : [20, 0, 50], [SHR]: claim ? [-150, 0, -6] : [20, 0, -50], [ELL]: [-50, 0, 0], [ELR]: [-50, 0, 0], [SPINE]: [18, 0, 0], [CHEST]: [18, 0, 0], [NECK]: [16, 0, 0], [HEAD]: [12, 0, 0] }],
      [0.62, { [HPR]: [-20, 0, -4], [KNR]: [36, 0, 0], [HPL]: [-20, 0, 4], [KNL]: [36, 0, 0], [SHL]: claim ? [-60, 0, 10] : [0, 0, 24], [SHR]: claim ? [-60, 0, -10] : [0, 0, -24], [ELL]: [-60, 0, 0], [ELR]: [-60, 0, 0], [SPINE]: [10, 0, 0], [CHEST]: [6, 0, 0], [NECK]: [0, 0, 0], [HEAD]: [0, 0, 0] }],
    ], x);
    if (k === 'head' && p.y <= 0.02) return Math.min(g, 1 - smooth(0.25, 0.4, a.t)) * 0.75;
    o[HY] = 0.93;
    return k === 'head' ? g * (1 - smooth(0.25, 0.4, a.t)) : 1 - smooth(0.5, 0.62, a.t) * (p.y > 0.02 ? 0 : 1);
  }
  if (k === 'dive') {
    const s = a.side * (p.mirrorDive || 1);
    const low = a.low || a.h < 0.7;
    const roll = low ? 84 : 72;
    const e1 = { [HPR]: [-24, 0, -8], [KNR]: [44, 0, 0], [HPL]: [-10, 0, 8], [KNL]: [18, 0, 0], [SHL]: [-164, 0, 12], [SHR]: [-160, 0, -12], [ELL]: [-12, 0, 0], [ELR]: [-14, 0, 0], [HIPS]: [6, 0, -roll], [SPINE]: [-4, 0, -6], [CHEST]: [-4, 0, -6], [NECK]: [-14, 0, 0], [HEAD]: [-10, 0, 0], [ANR]: [30, 0, 0], [ANL]: [30, 0, 0] };
    const e0 = { [HPR]: [-40, 0, -10], [KNR]: [70, 0, 0], [HPL]: [-20, 0, 10], [KNL]: [50, 0, 0], [SHL]: [-50, 0, 30], [SHR]: [-50, 0, -30], [ELL]: [-60, 0, 0], [ELR]: [-60, 0, 0], [HIPS]: [14, 0, -14], [SPINE]: [10, 0, 0], [CHEST]: [6, 0, 0], [NECK]: [0, 0, 0], [HEAD]: [0, 0, 0], [ANR]: [0, 0, 0], [ANL]: [0, 0, 0] };
    const e2 = { ...e1, [HPR]: [-60, 0, -8], [KNR]: [90, 0, 0], [HPL]: [-50, 0, 8], [KNL]: [80, 0, 0], [SHL]: [-110, 0, 10], [SHR]: [-110, 0, -10], [ELL]: [-60, 0, 0], [ELR]: [-60, 0, 0], [HIPS]: [6, 0, -84] };
    const e3 = { ...e0, [HIPS]: [30, 0, -8], [HPR]: [-90, 0, -6], [KNR]: [100, 0, 0], [HPL]: [-30, 0, 6], [KNL]: [110, 0, 0] };
    keys(o, [[0, e0], [0.24, e1], [0.62, e1], [0.85, e2], [1.15, e3], [1.5, e0]], a.t);
    if (s < 0) mirror(o);
    const body = smooth(0, 0.24, a.t) * (1 - smooth(0.9, 1.3, a.t));
    const air = clamp((a.h - 0.3) * 0.72, 0, 1.25) * Math.sin(sat(a.t / 0.62) * Math.PI);
    o[HY] = lerp(0.72, 0.17, body) + air - p.y;
    return Math.min(smooth(0, 0.06, a.t), 1 - smooth(1.2, a.d, a.t));
  }
  if (k === 'catch' || k === 'scoop') {
    const low = k === 'scoop';
    keys(o, [
      [0, { [HPR]: [-26, 0, -8], [KNR]: [44, 0, 0], [HPL]: [-26, 0, 8], [KNL]: [44, 0, 0], [SHL]: [-34, 0, 14], [SHR]: [-34, 0, -14], [ELL]: [-50, 0, 0], [ELR]: [-50, 0, 0], [SPINE]: [12, 0, 0], [CHEST]: [8, 0, 0], [HEAD]: [0, 0, 0] }],
      [0.2, low ? { [HPR]: [-70, 0, -6], [KNR]: [96, 0, 0], [HPL]: [-30, 0, 8], [KNL]: [104, 0, 0], [SHL]: [-52, 0, 4], [SHR]: [-52, 0, -4], [ELL]: [-10, 0, 0], [ELR]: [-10, 0, 0], [SPINE]: [34, 0, 0], [CHEST]: [24, 0, 0], [HEAD]: [-20, 0, 0] } : { [HPR]: [-14, 0, -6], [KNR]: [22, 0, 0], [HPL]: [-14, 0, 6], [KNL]: [22, 0, 0], [SHL]: [clamp(-50 - (a.h - 0.8) * 78, -165, -40), 0, 2], [SHR]: [clamp(-50 - (a.h - 0.8) * 78, -165, -40), 0, -2], [ELL]: [-34, 0, 0], [ELR]: [-34, 0, 0], [SPINE]: [4, 0, 0], [CHEST]: [4, 0, 0], [HEAD]: [0, 0, 0] }],
      [0.6, { [HPR]: [-12, 0, -4], [KNR]: [20, 0, 0], [HPL]: [-12, 0, 4], [KNL]: [20, 0, 0], [SHL]: [-40, 0, 0], [SHR]: [-40, 0, 0], [ELL]: [-86, 0, 0], [ELR]: [-86, 0, 0], [SPINE]: [10, 0, 0], [CHEST]: [6, 0, 0], [HEAD]: [0, 0, 0] }],
    ], a.t);
    o[HY] = hipHeight(o, o[0]);
    return 1 - smooth(0.45, 0.6, a.t);
  }
  if (k === 'throw' || k === 'gkthrow') {
    if (k === 'gkthrow') {
      keys(o, [
        [0, { [SHR]: [-40, 0, -10], [ELR]: [-80, 0, 0], [SHL]: [-40, 0, 10], [ELL]: [-80, 0, 0], [HPR]: [0, 0, -2], [KNR]: [20, 0, 0], [HPL]: [-10, 0, 2], [KNL]: [14, 0, 0], [SPINE]: [2, 0, 0], [CHEST]: [2, 0, 0] }],
        [0.18, { [SHR]: [60, 0, -30], [ELR]: [-20, 0, 0], [SHL]: [-70, 0, 14], [ELL]: [-20, 0, 0], [HPR]: [20, 0, -2], [KNR]: [40, 0, 0], [HPL]: [-46, 0, 2], [KNL]: [40, 0, 0], [SPINE]: [10, -20, 0], [CHEST]: [10, -20, 0] }],
        [0.34, { [SHR]: [-70, 0, -8], [ELR]: [-8, 0, 0], [SHL]: [20, 0, 20], [ELL]: [-40, 0, 0], [HPR]: [26, 0, -2], [KNR]: [50, 0, 0], [HPL]: [-56, 0, 2], [KNL]: [60, 0, 0], [SPINE]: [24, 10, 0], [CHEST]: [16, 12, 0] }],
        [0.75, { [SHR]: [-10, 0, -10], [ELR]: [-30, 0, 0], [SHL]: [0, 0, 10], [ELL]: [-30, 0, 0], [HPR]: [0, 0, -2], [KNR]: [14, 0, 0], [HPL]: [-6, 0, 2], [KNL]: [12, 0, 0], [SPINE]: [4, 0, 0], [CHEST]: [2, 0, 0] }],
      ], a.t);
    } else {
      const hold = { [SHL]: [-172, 0, 6], [SHR]: [-172, 0, -6], [ELL]: [-44, 0, -10], [ELR]: [-44, 0, 10], [SPINE]: [-8, 0, 0], [CHEST]: [-6, 0, 0], [HPR]: [10, 0, -3], [KNR]: [14, 0, 0], [HPL]: [-14, 0, 3], [KNL]: [12, 0, 0], [HEAD]: [4, 0, 0] };
      if (a.idle) keys(o, [[0, hold], [1, hold]], 0.5);
      else keys(o, [[0, hold], [0.13, { ...hold, [ELL]: [-88, 0, -6], [ELR]: [-88, 0, 6], [SPINE]: [-18, 0, 0], [CHEST]: [-14, 0, 0] }], [0.25, { ...hold, [SHL]: [-130, 0, 6], [SHR]: [-130, 0, -6], [ELL]: [-14, 0, 0], [ELR]: [-14, 0, 0], [SPINE]: [16, 0, 0], [CHEST]: [14, 0, 0] }], [0.55, { ...hold, [SHL]: [-50, 0, 8], [SHR]: [-50, 0, -8], [ELL]: [-20, 0, 0], [ELR]: [-20, 0, 0], [SPINE]: [14, 0, 0], [CHEST]: [8, 0, 0] }]], a.t);
    }
    o[HY] = hipHeight(o, o[0]);
    return a.idle ? 1 : 1 - smooth(a.d - 0.16, a.d, a.t);
  }
  if (k === 'punt') return action(o, p, { ...a, k: 'kick', c: 0.3, runup: 0, kind: 'lob' }, t, seed);
  if (k === 'skill') {
    const q = Math.sin(sat(a.t / a.d) * Math.PI);
    locomotion(o, { sp: 4, phase: t * 2.2, lean: 8, bank: a.side * 16 * q, t, seed, tired: 0 });
    setJ(o, SHL, -20, 0, 20 + 30 * q);
    setJ(o, SHR, -20, 0, -20 - 30 * q);
    return q;
  }
  if (k === 'celebrate') {
    const v = a.v;
    const up = Math.abs(Math.sin(t * 5 + seed));
    if (v === 0) {
      // Braços abertos
      keys(o, [[0, { [SHL]: [-10, 0, 92], [SHR]: [-10, 0, -92], [ELL]: [-8, 0, 0], [ELR]: [-8, 0, 0], [SPINE]: [-8, 0, 0], [CHEST]: [-10, 0, 0], [HEAD]: [-16, 0, 0], [HPL]: [-8, 0, 6], [KNL]: [12, 0, 0], [HPR]: [-2, 0, -6], [KNR]: [8, 0, 0] }], [1, { [SHL]: [-10, 0, 96], [SHR]: [-10, 0, -96], [ELL]: [-8, 0, 0], [ELR]: [-8, 0, 0], [SPINE]: [-8, 0, 0], [CHEST]: [-10, 0, 0], [HEAD]: [-16, 0, 0], [HPL]: [-8, 0, 6], [KNL]: [12, 0, 0], [HPR]: [-2, 0, -6], [KNR]: [8, 0, 0] }]], up);
      o[HY] = hipHeight(o, o[0]);
    } else if (v === 1) {
      // De joelhos
      keys(o, [[0, { [HPL]: [-10, 0, 8], [KNL]: [100, 0, 0], [HPR]: [-10, 0, -8], [KNR]: [100, 0, 0], [SHL]: [-150, 0, 40], [SHR]: [-150, 0, -40], [ELL]: [-30, 0, 0], [ELR]: [-30, 0, 0], [SPINE]: [-14, 0, 0], [CHEST]: [-12, 0, 0], [HEAD]: [-18, 0, 0] }], [1, { [HPL]: [-10, 0, 8], [KNL]: [100, 0, 0], [HPR]: [-10, 0, -8], [KNR]: [100, 0, 0], [SHL]: [-164, 0, 34], [SHR]: [-164, 0, -34], [ELL]: [-20, 0, 0], [ELR]: [-20, 0, 0], [SPINE]: [-14, 0, 0], [CHEST]: [-12, 0, 0], [HEAD]: [-18, 0, 0] }]], up);
      o[HY] = 0.49;
    } else {
      // Pulos com soco no ar
      keys(o, [[0, { [HPL]: [-20, 0, 4], [KNL]: [34, 0, 0], [HPR]: [-20, 0, -4], [KNR]: [34, 0, 0], [SHL]: [-40, 0, 20], [SHR]: [-120, 0, -20], [ELL]: [-80, 0, 0], [ELR]: [-70, 0, 0], [SPINE]: [6, 0, 0], [CHEST]: [0, 0, 0], [HEAD]: [-10, 0, 0] }], [1, { [HPL]: [6, 0, 4], [KNL]: [40, 0, 0], [HPR]: [0, 0, -4], [KNR]: [20, 0, 0], [SHL]: [-50, 0, 20], [SHR]: [-172, 0, -10], [ELL]: [-80, 0, 0], [ELR]: [-10, 0, 0], [SPINE]: [-4, 0, 0], [CHEST]: [-6, 0, 0], [HEAD]: [-14, 0, 0] }]], up);
      o[HY] = hipHeight(o, o[0]) + up * up * 0.24;
    }
    return smooth(0, 0.25, a.t);
  }
  return 0;
}

// ---------- figura ----------
export class Figure {
  constructor(quality) {
    this.q = quality;
    this.seg = quality.seg;
    const bones = BONES.map(() => new THREE.Bone());
    BONES.forEach(([pa, x, y, z], i) => {
      if (pa < 0) bones[i].position.set(x, y, z);
      else {
        const q = BONES[pa];
        bones[i].position.set(x - q[1], y - q[2], z - q[3]);
        bones[pa].add(bones[i]);
      }
    });
    this.bones = bones;
    this.root = new THREE.Group();
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = quality.tex;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    this.mat = new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.74, metalness: 0, normalMap: clothNormal(), normalScale: new THREE.Vector2(0.55, 0.55), envMapIntensity: 0.75 });
    stadPatch(this.mat);
    this.mesh = new THREE.SkinnedMesh(bodyGeometry(1, this.seg, false), this.mat);
    this.mesh.add(bones[0]);
    this.mesh.bind(new THREE.Skeleton(bones));
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = false;
    this.mesh.frustumCulled = false;
    this.root.add(this.mesh);
    this.pose = new Float32Array(POSE);
    this.out = new Float32Array(POSE);
    this.phase = Math.random();
    this.lean = 0;
    this.bank = 0;
    this.w = 0;
    this.pv = { x: 0, z: 0 };
    this.x = 0;
    this.z = 0;
    this.y = 0;
    this.face = 0;
  }
  // look: { kit, num, name, skin, hair, hc, beard, gk, h, ref }
  dress(look) {
    this.look = look;
    paintPlayer(this.canvas, look);
    this.tex.needsUpdate = true;
    this.mesh.geometry = bodyGeometry(look.hair, this.seg, !!look.gk);
    const s = look.h / 180;
    this.mesh.scale.set(s * (look.wide || 1), s, s * (look.wide || 1));
  }
  // Calcula a pose a partir do estado da simulação.
  update(p, dt, t, ball) {
    const vx = p.vx || 0;
    const vz = p.vz || 0;
    const sp = Math.hypot(vx, vz);
    const dir = Math.atan2(vx, vz);
    const rel = sp > 0.4 ? angDiff(p.face, dir) : 0;
    const back = Math.abs(rel) > 1.9;
    const side = Math.abs(rel) > 0.8 && !back ? 1 : 0;
    const cl = 0.95 + 0.39 * sp; // comprimento do ciclo (duas passadas)
    this.phase += (dt * sp * (back ? -1 : 1)) / cl;
    const ax = (vx - this.pv.x) / Math.max(dt, 1e-3);
    const az = (vz - this.pv.z) / Math.max(dt, 1e-3);
    this.pv.x = vx;
    this.pv.z = vz;
    const s = Math.sin(p.face);
    const c = Math.cos(p.face);
    const fwd = clamp(ax * s + az * c, -9, 9);
    const lat = clamp(ax * c - az * s, -9, 9);
    this.lean = damp(this.lean, fwd * 2.2 + sp * 1.3 * (back ? -0.6 : 1), 7, dt);
    this.bank = damp(this.bank, -lat * 2.4, 7, dt);
    const o = this.out;
    const a = p.act;
    locomotion(o, {
      sp, phase: this.phase, lean: this.lean, bank: this.bank, t, seed: p.seed || 0, back, side, gk: p.gk,
      ready: p.gk && !p.hold && sp < 2.5 && p.alert, tired: p.en === undefined ? 0 : 1 - p.en,
    });
    if (p.hold) {
      // Goleiro com a bola nas mãos
      setJ(o, SHL, -34, 0, -2);
      setJ(o, SHR, -34, 0, 2);
      setJ(o, ELL, -78, 0, -14);
      setJ(o, ELR, -78, 0, 14);
    }
    if (p.sig === 'flag') {
      setJ(o, SHR, -176, 0, -6);
      setJ(o, ELR, -4);
    } else if (p.sig === 'card') {
      setJ(o, SHR, -170, 0, -10);
      setJ(o, ELR, -10);
    } else if (p.sig === 'point') {
      setJ(o, SHR, -88, 0, -10);
      setJ(o, ELR, -4);
    }
    if (p.sad) {
      setJ(o, HEAD, 26);
      o[NECK * 3] += 14 * D;
      setJ(o, SHL, 14, 0, 38);
      setJ(o, ELL, -30, 0, -78);
      setJ(o, SHR, 14, 0, -38);
      setJ(o, ELR, -30, 0, 78);
    }
    // A cabeça acompanha a bola.
    if (ball && !a) {
      const d = angDiff(p.face, Math.atan2(ball.x - p.x, ball.z - p.z));
      if (Math.abs(d) < 2) this.hy = damp(this.hy || 0, clamp(d, -1.1, 1.1), 6, dt);
      else this.hy = damp(this.hy || 0, 0, 6, dt);
      o[HEAD * 3 + 1] += this.hy * 0.6;
      o[NECK * 3 + 1] += this.hy * 0.35;
    }
    let w = 0;
    if (a) {
      tmp.set(o);
      w = action(tmp, p, a, t, p.seed || 0);
      if (w > 0) for (let i = 0; i < POSE; i++) o[i] = lerp(o[i], tmp[i], w);
    }
    // Suaviza transições entre ações.
    const k = 1 - Math.exp(-dt * (a ? 34 : 20));
    for (let i = 0; i < POSE; i++) this.pose[i] += (o[i] - this.pose[i]) * k;
    this.x = p.x;
    this.y = p.y || 0;
    this.z = p.z;
    this.face = p.face;
    this.apply();
  }
  apply() {
    const q = this.pose;
    const B = this.bones;
    for (let i = 0; i < NB; i++) B[i].rotation.set(q[i * 3], q[i * 3 + 1], q[i * 3 + 2], i === 0 ? 'YXZ' : 'XYZ');
    B[0].position.set(q[HY + 1], q[HY], q[HY + 2]);
    this.root.position.set(this.x, this.y, this.z);
    this.root.rotation.y = this.face;
  }
  dispose() {
    this.tex.dispose();
    this.mat.dispose();
    this.mesh.skeleton.dispose();
  }
}
