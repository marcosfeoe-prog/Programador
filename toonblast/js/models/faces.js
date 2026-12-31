// Rostos desenhados em 2D (estilo animação) com oito expressões por personagem,
// além dos emblemas das roupas. Coordenadas em radianos na superfície da cabeça.
import * as THREE from 'three';
import { TAU } from '../core/util.js';

export const EXPR = { NEUTRAL: 0, BLINK: 1, ANGRY: 2, HURT: 3, HAPPY: 4, KO: 5, SHOCK: 6, SMUG: 7 };
const INK = '#1a1026';
const ANG = { max: [2.0, 1.3], luna: [2.0, 1.3], brutus: [2.0, 1.35], bolt: [1.85, 1.3], ziggy: [2.15, 1.25] };
const LOOK = {
  max: { iris: ['#1c6fe8', '#7fd4ff'], ex: 0.375, ey: 0.1, ew: 0.232, eh: 0.285, brow: '#2560d8', bw: 0.062, my: -0.29 },
  luna: { iris: ['#8a2be2', '#ff8be8'], ex: 0.385, ey: 0.07, ew: 0.24, eh: 0.295, brow: '#d93a8e', bw: 0.04, my: -0.33, lash: true, blush: '#ff7aa8' },
  brutus: { iris: ['#5b3a1c', '#c98a45'], ex: 0.36, ey: 0.19, ew: 0.19, eh: 0.2, brow: '#5a2a10', bw: 0.105, my: -0.44, mono: true },
  ziggy: { iris: ['#d98a00', '#ffe25a'], ex: 0.4, ey: 0.14, ew: 0.215, eh: 0.235, brow: '#f6ecdf', bw: 0.055, my: -0.38, mask: '#3d3658' },
};

function eye(c, L, s, ex, look) {
  const x = s * L.ex, y = L.ey; let w = L.ew, h = L.eh;
  c.lineCap = c.lineJoin = 'round';
  const line = (lw, fn, col = INK) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); fn(); c.stroke(); };
  if (ex === EXPR.BLINK || (ex === EXPR.SMUG && s < 0)) { line(0.05, () => { c.moveTo(x - w, y - 0.02); c.quadraticCurveTo(x, y - 0.13, x + w, y - 0.02); }); if (L.lash) for (const q of [0.6, 1]) line(0.028, () => { c.moveTo(x + s * w * q, y - 0.04); c.lineTo(x + s * (w * q + 0.05), y - 0.1); }); return; }
  if (ex === EXPR.HAPPY) { line(0.062, () => { c.moveTo(x - w * 0.95, y - 0.05); c.quadraticCurveTo(x, y + 0.2, x + w * 0.95, y - 0.05); }); return; }
  if (ex === EXPR.HURT) { line(0.06, () => { c.moveTo(x - s * w * 0.7, y); c.lineTo(x + s * w * 0.7, y + 0.12); c.moveTo(x - s * w * 0.7, y); c.lineTo(x + s * w * 0.7, y - 0.11); }); return; }
  if (ex === EXPR.KO) { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x, y, w, h * 0.95, 0, 0, TAU); c.fill(); line(0.034, () => c.ellipse(x, y, w, h * 0.95, 0, 0, TAU)); line(0.032, () => { for (let a = 0; a < 15; a += 0.25) { const r = a * 0.0098; c.lineTo(x + Math.cos(a) * r * s, y + Math.sin(a) * r); } }); return; }
  if (ex === EXPR.SHOCK) { w *= 1.12; h *= 1.18; }
  c.save();
  c.beginPath(); c.ellipse(x, y, w, h, 0, 0, TAU); c.fillStyle = '#ffffff'; c.fill(); c.save(); c.clip();
  c.fillStyle = 'rgba(120,110,190,.32)'; c.beginPath(); c.ellipse(x, y + h * 0.95, w * 1.2, h * 0.6, 0, 0, TAU); c.fill();
  const k = ex === EXPR.SHOCK ? 0.42 : 0.78, ix = x - s * 0.03 + look[0], iy = y - 0.012 + look[1], ir = w * k;
  const g = c.createLinearGradient(0, iy - ir, 0, iy + ir * 1.1); g.addColorStop(0, L.iris[1]); g.addColorStop(1, L.iris[0]);
  c.fillStyle = g; c.beginPath(); c.ellipse(ix, iy, ir, ir * 1.16, 0, 0, TAU); c.fill(); line(0.02, () => c.ellipse(ix, iy, ir, ir * 1.16, 0, 0, TAU));
  c.fillStyle = INK; c.beginPath(); c.ellipse(ix, iy, ir * 0.55, ir * 0.66, 0, 0, TAU); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.ellipse(ix - ir * 0.32, iy + ir * 0.46, ir * 0.32, ir * 0.36, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(ix + ir * 0.4, iy - ir * 0.42, ir * 0.15, 0, TAU); c.fill();
  // pálpebra
  if (ex === EXPR.ANGRY || ex === EXPR.SMUG) { c.fillStyle = L.mask || (L === LOOK.brutus ? '#d98858' : '#efb084'); c.beginPath(); const a = ex === EXPR.ANGRY ? 0.12 : 0.0, yy = y + h * (ex === EXPR.ANGRY ? 0.42 : 0.28); c.moveTo(x - s * 1, yy - a * 4); c.lineTo(x + s * 1, yy + a * 4); c.lineTo(x + s * 1, y + 1); c.lineTo(x - s * 1, y + 1); c.fill(); line(0.045, () => { c.moveTo(x - s * w, yy - a * w * 4); c.lineTo(x + s * w, yy + a * w * 4); }); }
  c.restore();
  line(0.03, () => c.ellipse(x, y, w, h, 0, 0, TAU));
  if (ex !== EXPR.ANGRY) line(0.062, () => c.ellipse(x, y, w, h, 0, 0.35, Math.PI - 0.35));
  if (L.lash) for (const [a, l] of [[0.75, 0.085], [0.35, 0.09]]) { const q = s > 0 ? a : Math.PI - a; line(0.036, () => { c.moveTo(x + Math.cos(q) * w, y + Math.sin(q) * h); c.lineTo(x + Math.cos(q) * (w + l), y + Math.sin(q) * (h + l * 0.6)); }); }
  c.restore();
}
function brows(c, L, ex) {
  const up = { [EXPR.NEUTRAL]: 0.06, [EXPR.BLINK]: 0.05, [EXPR.ANGRY]: -0.03, [EXPR.HURT]: 0.02, [EXPR.HAPPY]: 0.1, [EXPR.KO]: 0.09, [EXPR.SHOCK]: 0.15, [EXPR.SMUG]: 0.04 }[ex];
  const tilt = { [EXPR.ANGRY]: 0.11, [EXPR.HURT]: 0.08, [EXPR.KO]: -0.08, [EXPR.SHOCK]: -0.05, [EXPR.NEUTRAL]: 0.015 }[ex] || 0;
  c.lineCap = c.lineJoin = 'round';
  for (const s of [-1, 1]) {
    const lift = ex === EXPR.SMUG && s > 0 ? 0.1 : 0, x = s * L.ex, y = Math.min(0.54, L.ey + L.eh + up + lift), w = L.ew * 0.95;
    for (const [col, lw] of [[INK, L.bw + 0.036], [L.brow, L.bw]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(x - s * w, y - tilt); c.quadraticCurveTo(x, y + 0.055 - tilt * 0.2, x + s * w, y - 0.01 + tilt); c.stroke(); }
  }
  if (L.mono) { const y = L.ey + L.eh + up; c.strokeStyle = L.brow; c.lineWidth = L.bw * 0.85; c.beginPath(); c.moveTo(-L.ex * 0.6, y - tilt * 0.8); c.lineTo(L.ex * 0.6, y - tilt * 0.8); c.stroke(); }
}
function mouth(c, L, ex, id) {
  const y = L.my, w = id === 'ziggy' ? 0.19 : 0.24; c.lineCap = c.lineJoin = 'round';
  const ink = (lw = 0.034) => { c.strokeStyle = INK; c.lineWidth = lw; c.stroke(); };
  const open = (W, H, tongue = true, teeth = true, dy = 0) => {
    const path = () => { c.beginPath(); c.moveTo(-W, y + dy); c.quadraticCurveTo(0, y + dy - 0.035, W, y + dy); c.bezierCurveTo(W * 0.95, y + dy - H * 1.35, -W * 0.95, y + dy - H * 1.35, -W, y + dy); c.closePath(); };
    path(); c.fillStyle = '#7a1230'; c.fill(); c.save(); c.clip();
    if (tongue) { c.fillStyle = '#ff6f7f'; c.beginPath(); c.ellipse(0, y + dy - H * 1.02, W * 0.6, H * 0.4, 0, 0, TAU); c.fill(); }
    if (teeth) { c.fillStyle = '#fff'; c.fillRect(-W, y + dy - H * 0.3, W * 2, H * 0.5); }
    c.restore(); path(); ink(0.036);
  };
  switch (ex) {
    case EXPR.NEUTRAL: case EXPR.BLINK: if (id === 'max') open(w * 0.8, 0.17, true, true, 0.02); else { c.beginPath(); c.moveTo(-w, y + 0.03); c.quadraticCurveTo(0, y - 0.1, w, y + 0.03); ink(); if (id === 'ziggy') { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(w * 0.35, y - 0.03); c.lineTo(w * 0.55, y - 0.085); c.lineTo(w * 0.75, y - 0.015); c.closePath(); c.fill(); ink(0.02); } } break;
    case EXPR.ANGRY: c.beginPath(); c.roundRect(-w * 0.95, y - 0.09, w * 1.9, 0.13, 0.05); c.fillStyle = '#fff'; c.fill(); ink(); c.beginPath(); for (let i = -2; i <= 2; i++) { c.moveTo(i * w * 0.36, y - 0.085); c.lineTo(i * w * 0.36, y + 0.035); } c.moveTo(-w * 0.9, y - 0.025); c.lineTo(w * 0.9, y - 0.025); ink(0.018); break;
    case EXPR.HURT: c.beginPath(); c.moveTo(-w * 0.8, y - 0.05); for (let i = 1; i <= 6; i++) c.lineTo(-w * 0.8 + (i / 6) * w * 1.6, y - 0.05 + (i % 2 ? 0.055 : 0)); ink(0.04); break;
    case EXPR.HAPPY: open(w * 1.15, 0.21, true, true, 0.03); break;
    case EXPR.KO: c.beginPath(); c.moveTo(-w * 0.7, y); c.quadraticCurveTo(-w * 0.3, y + 0.06, 0, y); c.quadraticCurveTo(w * 0.3, y - 0.06, w * 0.7, y); ink(); c.beginPath(); c.ellipse(w * 0.35, y - 0.075, 0.05, 0.075, 0, 0, TAU); c.fillStyle = '#ff6f7f'; c.fill(); ink(0.022); break;
    case EXPR.SHOCK: c.beginPath(); c.ellipse(0, y - 0.05, 0.085, 0.115, 0, 0, TAU); c.fillStyle = '#7a1230'; c.fill(); ink(); break;
    case EXPR.SMUG: c.beginPath(); c.moveTo(-w * 0.6, y - 0.03); c.quadraticCurveTo(w * 0.4, y - 0.1, w, y + 0.06); ink(0.04); break;
  }
}
function robot(c, ex) { // olhos digitais do Bolt
  const cy = '#5cf6ff', red = '#ff5d6c', pk = '#ffd84a'; const col = ex === EXPR.ANGRY || ex === EXPR.HURT ? red : ex === EXPR.HAPPY ? pk : cy;
  c.fillStyle = c.strokeStyle = col; c.lineCap = c.lineJoin = 'round'; c.shadowColor = col; c.shadowBlur = 14;
  const rr = (x, y, w, h, r) => { c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, r); c.fill(); };
  const L = (lw, p) => { c.lineWidth = lw; c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.stroke(); };
  for (const s of [-1, 1]) {
    const x = s * 0.33, y = 0.09;
    if (ex === EXPR.NEUTRAL) rr(x, y, 0.2, 0.32, 0.09); else if (ex === EXPR.BLINK) rr(x, y - 0.03, 0.24, 0.05, 0.02);
    else if (ex === EXPR.ANGRY) { c.beginPath(); c.moveTo(x - s * 0.13, y - 0.02); c.lineTo(x + s * 0.15, y + 0.15); c.lineTo(x + s * 0.15, y - 0.12); c.lineTo(x - s * 0.13, y - 0.12); c.closePath(); c.fill(); }
    else if (ex === EXPR.HURT) L(0.06, [[x + s * 0.12, y + 0.12], [x - s * 0.1, y], [x + s * 0.12, y - 0.12]]);
    else if (ex === EXPR.HAPPY) { c.lineWidth = 0.07; c.beginPath(); c.arc(x, y - 0.05, 0.13, 0.15, Math.PI - 0.15); c.stroke(); }
    else if (ex === EXPR.KO) { L(0.062, [[x - 0.11, y - 0.11], [x + 0.11, y + 0.11]]); L(0.062, [[x - 0.11, y + 0.11], [x + 0.11, y - 0.11]]); }
    else if (ex === EXPR.SHOCK) { c.lineWidth = 0.05; c.beginPath(); c.arc(x, y, 0.145, 0, TAU); c.stroke(); rr(x, y, 0.08, 0.08, 0.04); }
    else if (s > 0) rr(x, y, 0.2, 0.32, 0.09); else L(0.06, [[x - 0.12, y - 0.02], [x, y + 0.04], [x + 0.12, y - 0.02]]);
  }
  const m = -0.27;
  if (ex === EXPR.NEUTRAL || ex === EXPR.BLINK || ex === EXPR.SMUG) { c.lineWidth = 0.045; c.beginPath(); c.arc(0, m + 0.12, 0.15, Math.PI + 0.5, TAU - 0.5); c.stroke(); }
  else if (ex === EXPR.HAPPY) { c.beginPath(); c.arc(0, m + 0.07, 0.15, Math.PI, TAU); c.fill(); }
  else if (ex === EXPR.SHOCK) rr(0, m, 0.1, 0.13, 0.05);
  else L(0.042, [[-0.17, m], [-0.1, m + 0.06], [-0.03, m - 0.03], [0.04, m + 0.06], [0.11, m - 0.03], [0.17, m + 0.03]]);
  c.shadowBlur = 0; c.fillStyle = 'rgba(29,21,71,.30)'; for (let y = -0.65; y < 0.65; y += 0.045) c.fillRect(-1, y, 2, 0.014);
}
export function faceAtlas(id, S = 256) {
  const cv = document.createElement('canvas'); cv.width = S * 4; cv.height = S * 2; const c = cv.getContext('2d'), A = ANG[id], L = LOOK[id];
  for (let e = 0; e < 8; e++) {
    c.save(); c.beginPath(); c.rect((e % 4) * S + 1, ((e / 4) | 0) * S + 1, S - 2, S - 2); c.clip();
    c.translate(((e % 4) + 0.5) * S, (((e / 4) | 0) + 0.5) * S); c.scale(S / A[0], -S / A[1]);
    if (id === 'bolt') { robot(c, e); c.restore(); continue; }
    if (L.mask) { // máscara do guaxinim
      c.fillStyle = '#f6ecdf'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 0.44, 0.42, 0.34, 0.12, -s * 0.2, 0, TAU); c.fill(); }
      c.fillStyle = L.mask; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 0.46, 0.12, 0.4, 0.3, s * 0.28, 0, TAU); c.fill(); c.beginPath(); c.moveTo(s * 0.6, 0.16); c.quadraticCurveTo(s * 0.95, 0.02, s * 1.0, -0.2); c.quadraticCurveTo(s * 0.7, -0.14, s * 0.5, -0.08); c.fill(); }
      c.beginPath(); c.ellipse(0, 0.32, 0.085, 0.2, 0, 0, TAU); c.fill();
    }
    if (L.blush || id === 'max') { c.fillStyle = L.blush ? 'rgba(255,90,140,.38)' : 'rgba(255,120,80,.30)'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 0.52, -0.13, 0.12, 0.065, 0, 0, TAU); c.fill(); } }
    if (id === 'max') { c.fillStyle = 'rgba(200,100,50,.7)'; for (const s of [-1, 1]) for (const [x, y] of [[0.44, -0.08], [0.52, -0.12], [0.6, -0.07]]) { c.beginPath(); c.arc(s * x, y, 0.014, 0, TAU); c.fill(); } }
    if (id === 'brutus') { c.strokeStyle = 'rgba(150,70,40,.65)'; c.lineWidth = 0.02; c.lineCap = 'round'; c.beginPath(); c.moveTo(0.5, 0.02); c.lineTo(0.68, -0.13); for (const q of [0.25, 0.5, 0.75]) { c.moveTo(0.5 + 0.18 * q - 0.03, 0.02 - 0.15 * q - 0.035); c.lineTo(0.5 + 0.18 * q + 0.03, 0.02 - 0.15 * q + 0.035); } c.stroke(); c.fillStyle = 'rgba(110,53,20,.22)'; c.beginPath(); c.ellipse(0, -0.5, 0.42, 0.2, 0, 0, TAU); c.fill(); }
    if (e === EXPR.HURT && id !== 'bolt') { c.fillStyle = '#7fe0ff'; c.beginPath(); c.ellipse(0.62, 0.12, 0.04, 0.07, 0, 0, TAU); c.fill(); }
    for (const s of [-1, 1]) eye(c, L, s, e, [0, 0]);
    brows(c, L, e); mouth(c, L, e, id); c.restore();
  }
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t;
}
export function emblem(id, S = 256) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'); c.scale(S / 256, S / 256); c.lineJoin = c.lineCap = 'round';
  const poly = (p, f, lw = 12, st = INK) => { c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.closePath(); if (lw) { c.lineWidth = lw; c.strokeStyle = st; c.stroke(); } c.fillStyle = f; c.fill(); };
  const star = (x, y, R, r, f, lw) => poly(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU - Math.PI / 2, q = i % 2 ? r : R; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), f, lw);
  if (id === 'max') { c.beginPath(); c.arc(128, 128, 104, 0, TAU); c.fillStyle = '#ff7a1f'; c.fill(); c.lineWidth = 12; c.strokeStyle = INK; c.stroke(); poly([[150, 38], [78, 140], [122, 140], [102, 222], [184, 108], [136, 108]], '#fff36b', 14); }
  if (id === 'luna') { c.beginPath(); c.arc(128, 128, 86, 0.75, 5.0); c.quadraticCurveTo(80, 120, 191, 187); c.closePath(); c.lineWidth = 14; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#45f0ff'; c.fill(); star(178, 88, 40, 18, '#ffe14a', 10); }
  if (id === 'brutus') { star(128, 134, 112, 52, '#ffc928', 18); star(128, 134, 60, 28, '#ffffff', 0); }
  if (id === 'bolt') { c.fillStyle = '#1d1547'; c.beginPath(); c.roundRect(18, 26, 130, 88, 16); c.fill(); c.strokeStyle = '#5cf6ff'; c.lineWidth = 9; c.beginPath(); c.moveTo(30, 74); c.lineTo(58, 74); c.lineTo(72, 44); c.lineTo(90, 100); c.lineTo(104, 74); c.lineTo(136, 74); c.stroke(); for (const [x, y, f] of [[184, 52, '#ff4f6d'], [222, 52, '#6ee05c'], [184, 92, '#ffd43b'], [222, 92, '#35c9ff']]) { c.beginPath(); c.arc(x, y, 14, 0, TAU); c.fillStyle = f; c.fill(); c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); } c.fillStyle = '#c9cbe6'; c.beginPath(); c.roundRect(18, 140, 220, 88, 14); c.fill(); c.lineWidth = 8; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(40, 160 + i * 17); c.lineTo(216, 160 + i * 17); c.stroke(); } }
  if (id === 'ziggy') { c.beginPath(); c.arc(128, 128, 96, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 14; c.strokeStyle = INK; c.stroke(); c.lineWidth = 34; c.beginPath(); c.moveTo(84, 82); c.lineTo(172, 82); c.lineTo(84, 174); c.lineTo(172, 174); c.stroke(); c.strokeStyle = '#ff3d3d'; c.lineWidth = 20; c.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t;
}
