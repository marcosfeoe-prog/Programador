// Texturas pintadas à mão (procedurais) reunidas numa única texture array:
// o mapa inteiro é desenhado com um só material. O canal alfa diz quanto da
// cor do vértice tinge a pintura (0 = cor própria do desenho).
import * as THREE from 'three';
import { rng, TAU } from '../core/util.js';

export const PAT = { BRUSH: 0, BRICK: 1, PLANK: 2, ROOF: 3, STONE: 4, GRASS: 5, SAND: 6, ASPHALT: 7, STUCCO: 8, METAL: 9, STRIPE: 10, CHECK: 11, SPRINKLE: 12, SESAME: 13, WAFFLE: 14, POOL: 15, LEAF: 16, DIRT: 17, WALLP: 18, SIDEWALK: 19 };
const N = 20;

function paint(id, S) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const c = cv.getContext('2d', { willReadFrequently: true }), k = S / 256;
  const alpha = new Uint8Array(S * S).fill(255); let mask = null;
  c.scale(k, k);
  const wrap = (fn, seed) => { for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { c.save(); c.translate(x * 256, y * 256); fn(rng(seed)); c.restore(); } };
  const fill = (v) => { c.fillStyle = v; c.fillRect(-1, -1, 258, 258); };
  const strokes = (n, col, w, len, seed, ang = 0.2) => wrap((r) => { c.lineCap = 'round'; for (let i = 0; i < n; i++) { c.strokeStyle = r.pick(col); c.lineWidth = r.r(w[0], w[1]); const x = r() * 256, y = r() * 256, a = ang + r.r(-0.35, 0.35), l = r.r(len[0], len[1]); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + r.r(-6, 6), y + Math.sin(a) * l * 0.5 + r.r(-6, 6), x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } }, seed);
  const rr = (x, y, w, h, q) => { c.beginPath(); c.roundRect(x, y, w, h, q); };
  // desenha na máscara de tingimento (cor própria)
  const own = (fn) => { if (!mask) { mask = document.createElement('canvas'); mask.width = mask.height = S; const m = mask.getContext('2d', { willReadFrequently: true }); m.scale(k, k); m.fillStyle = '#fff'; m.fillRect(0, 0, 256, 256); } fn(c, false); const m = mask.getContext('2d'); fn(m, true); };
  const soft = ['rgba(120,90,160,.10)', 'rgba(255,255,255,.35)', 'rgba(150,110,170,.08)', 'rgba(255,250,235,.4)'];
  switch (id) {
    case PAT.BRUSH: fill('#f4f1f6'); strokes(46, soft, [8, 24], [40, 120], 3); break;
    case PAT.STUCCO: fill('#f5f1f3'); strokes(60, soft, [10, 26], [20, 70], 9, 1.2);
      wrap((r) => { for (let i = 0; i < 16; i++) { c.fillStyle = 'rgba(110,80,130,.16)'; const x = r() * 256, y = r() * 256; c.beginPath(); c.ellipse(x, y, r.r(2, 5), r.r(1, 2.4), r() * 3, 0, TAU); c.fill(); } }, 4); break;
    case PAT.BRICK: fill('#b9a3b4');
      wrap((r) => { for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) { const v = r.r(-16, 14), x = i * 64 + (j % 2) * 32, y = j * 32; c.fillStyle = `rgb(${238 + v},${232 + v},${236 + v})`; rr(x + 3, y + 3, 58, 26, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.5)'; rr(x + 8, y + 6, r.r(14, 34), 4, 2); c.fill(); c.fillStyle = 'rgba(90,50,100,.2)'; rr(x + 6, y + 24, 52, 4, 2); c.fill(); } }, 7); break;
    case PAT.PLANK: fill('#a58a96');
      for (let i = 0; i < 4; i++) { const r = rng(i + 20), v = r.r(-14, 12); c.fillStyle = `rgb(${240 + v},${233 + v},${230 + v})`; rr(i * 64 + 2, -8, 60, 272, 3); c.fill(); }
      wrap((r) => { c.strokeStyle = 'rgba(100,55,60,.30)'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.lineWidth = r.r(1.5, 3); const x = i * 64 + 10 + j * 13, y = r() * 256, l = r.r(40, 120); c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + r.r(-5, 5), y + l * 0.3, x + r.r(-5, 5), y + l * 0.6, x, y + l); c.stroke(); }
        for (let i = 0; i < 4; i++) { const x = i * 64 + r.r(22, 42), y = r() * 256; c.lineWidth = 2; for (const q of [4, 8]) { c.beginPath(); c.ellipse(x, y, q * 0.7, q, 0, 0, TAU); c.stroke(); } } }, 12); break;
    case PAT.ROOF: fill('#8d7596');
      wrap((r) => { for (let j = 8; j >= 0; j--) for (let i = 0; i < 6; i++) { const w = 256 / 6, x = (i + (j % 2) * 0.5) * w, y = j * 32, v = r.r(-20, 14); c.fillStyle = `rgb(${236 + v},${230 + v},${234 + v})`; c.beginPath(); c.moveTo(x + 1.5, y - 12); c.lineTo(x + w - 1.5, y - 12); c.lineTo(x + w - 1.5, y + 14); c.arc(x + w / 2, y + 14, w / 2 - 1.5, 0, Math.PI); c.closePath(); c.fill(); c.strokeStyle = 'rgba(80,45,95,.55)'; c.lineWidth = 2.5; c.beginPath(); c.arc(x + w / 2, y + 14, w / 2 - 1.5, 0, Math.PI); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; c.beginPath(); c.arc(x + w / 2, y + 12, w / 2 - 8, 1.7, 2.7); c.stroke(); } }, 5); break;
    case PAT.STONE: fill('#a898ae');
      wrap((r) => { for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { const w = 256 / 6, x = i * w + (j % 2) * w * 0.5, y = j * w, v = r.r(-18, 14), q = r.r(-3, 3); c.fillStyle = `rgb(${238 + v},${232 + v},${236 + v})`; rr(x + 2.5, y + 2.5, w - 5 + q * 0.4, w - 5, 11); c.fill(); c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.ellipse(x + w * 0.38, y + w * 0.3, 8, 4, -0.4, 0, TAU); c.fill(); c.strokeStyle = 'rgba(90,60,110,.18)'; c.lineWidth = 3; c.beginPath(); c.arc(x + w / 2, y + w / 2, w * 0.36, 0.3, 1.6); c.stroke(); } }, 8); break;
    case PAT.GRASS: fill('#eef0e2'); strokes(30, ['rgba(60,110,40,.16)', 'rgba(255,255,190,.28)'], [18, 40], [30, 90], 2);
      wrap((r) => { c.lineCap = 'round'; for (let i = 0; i < 70; i++) { const x = r() * 256, y = r() * 256; c.strokeStyle = r() > 0.5 ? 'rgba(40,95,50,.35)' : 'rgba(255,255,200,.5)'; c.lineWidth = 3; for (const a of [-0.5, 0, 0.5]) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + a * 4, y - 7, x + a * 14, y - 11); c.stroke(); } } }, 6);
      own((g, m) => { const r = rng(61); for (let i = 0; i < 9; i++) { const x = r.r(16, 240), y = r.r(16, 240), col = r.pick(['#ffffff', '#ffd94a', '#ff9ac4']); for (let a = 0; a < 5; a++) { g.fillStyle = m ? '#000' : col; g.beginPath(); g.arc(x + Math.cos(a * 1.257) * 4.5, y + Math.sin(a * 1.257) * 4.5, 3.4, 0, TAU); g.fill(); } g.fillStyle = m ? '#000' : '#ffb020'; g.beginPath(); g.arc(x, y, 3, 0, TAU); g.fill(); } }); break;
    case PAT.SAND: fill('#f8f3ea');
      wrap((r) => { c.lineCap = 'round'; for (let i = 0; i < 16; i++) { const x = r() * 256, y = r() * 256; c.strokeStyle = 'rgba(170,110,60,.22)'; c.lineWidth = 4; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 14, y - 8, x + 28, y); c.quadraticCurveTo(x + 42, y + 8, x + 56, y); c.stroke(); } for (let i = 0; i < 90; i++) { c.fillStyle = r() > 0.5 ? 'rgba(160,100,50,.28)' : 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(r() * 256, r() * 256, r.r(1, 2.4), 0, TAU); c.fill(); } }, 14); break;
    case PAT.ASPHALT: fill('#efeaf2'); strokes(26, ['rgba(70,50,110,.12)', 'rgba(255,255,255,.18)'], [16, 38], [40, 110], 15);
      wrap((r) => { for (let i = 0; i < 110; i++) { c.fillStyle = r() > 0.5 ? 'rgba(60,40,90,.24)' : 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(r() * 256, r() * 256, r.r(1, 2.6), 0, TAU); c.fill(); } c.strokeStyle = 'rgba(50,30,80,.30)'; c.lineWidth = 2.5; c.lineJoin = 'round'; for (let i = 0; i < 2; i++) { let x = r() * 256, y = r() * 256; c.beginPath(); c.moveTo(x, y); for (let q = 0; q < 4; q++) c.lineTo((x += r.r(4, 20)), (y += r.r(-14, 14))); c.stroke(); } }, 16); break;
    case PAT.METAL: fill('#f0eff6'); strokes(14, ['rgba(255,255,255,.6)', 'rgba(90,80,140,.10)'], [8, 20], [80, 200], 17, 0.7); c.strokeStyle = 'rgba(60,40,90,.45)'; c.lineWidth = 3; c.strokeRect(0, 0, 256, 256); c.strokeRect(0, 128, 256, 0.1);
      for (const [x, y] of [[14, 14], [242, 14], [14, 114], [242, 114], [14, 142], [242, 142], [14, 242], [242, 242]]) { c.fillStyle = 'rgba(60,40,90,.5)'; c.beginPath(); c.arc(x, y, 5, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(x - 1.4, y - 1.4, 2, 0, TAU); c.fill(); } break;
    case PAT.STRIPE: fill('#fff'); own((g, m) => { g.fillStyle = m ? '#000' : '#fff8ee'; g.fillRect(0, 0, 64, 256); g.fillRect(128, 0, 64, 256); }); strokes(20, ['rgba(120,80,150,.12)', 'rgba(255,255,255,.25)'], [6, 14], [40, 120], 18, 1.5); break;
    case PAT.CHECK: fill('#fff'); own((g, m) => { g.fillStyle = m ? '#000' : '#fffaf2'; for (const [x, y] of [[0, 0], [128, 128]]) { g.fillRect(x, y, 128, 128); } }); c.strokeStyle = 'rgba(80,50,100,.28)'; c.lineWidth = 3; for (let i = 0; i <= 2; i++) { c.beginPath(); c.moveTo(i * 128, 0); c.lineTo(i * 128, 256); c.moveTo(0, i * 128); c.lineTo(256, i * 128); c.stroke(); }
      c.fillStyle = 'rgba(255,255,255,.35)'; for (const [x, y] of [[12, 12], [140, 12], [12, 140], [140, 140]]) { rr(x, y, 50, 10, 5); c.fill(); } break;
    case PAT.SPRINKLE: fill('#f7f0f4'); strokes(20, soft, [14, 26], [30, 80], 19);
      own((g, m) => { const r = rng(77); g.lineCap = 'round'; for (let i = 0; i < 34; i++) { const x = r.r(12, 244), y = r.r(12, 244), a = r() * TAU; g.strokeStyle = m ? '#000' : r.pick(['#ff4f8b', '#35c9ff', '#ffd43b', '#6ee05c', '#ffffff', '#a06bff']); g.lineWidth = 7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 11, y + Math.sin(a) * 11); g.stroke(); } }); break;
    case PAT.SESAME: fill('#f6efe6'); strokes(26, ['rgba(160,80,20,.14)', 'rgba(255,240,200,.35)'], [14, 30], [30, 90], 21);
      own((g, m) => { const r = rng(88); for (let i = 0; i < 12; i++) { const x = r.r(14, 242), y = r.r(14, 242), a = r() * 3; g.fillStyle = m ? '#000' : '#7a3d10'; g.beginPath(); g.ellipse(x + 1.5, y + 2.5, 10, 6, a, 0, TAU); g.fill(); g.fillStyle = m ? '#000' : '#fff2c9'; g.beginPath(); g.ellipse(x, y, 9.5, 5.5, a, 0, TAU); g.fill(); } }); break;
    case PAT.WAFFLE: fill('#f3e6d6'); c.strokeStyle = 'rgba(140,65,15,.55)'; c.lineWidth = 9; for (let i = -4; i < 9; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64 + 256, 256); c.moveTo(i * 64, 0); c.lineTo(i * 64 - 256, 256); c.stroke(); } c.strokeStyle = 'rgba(255,240,200,.6)'; c.lineWidth = 3; for (let i = -4; i < 9; i++) { c.beginPath(); c.moveTo(i * 64 + 7, 0); c.lineTo(i * 64 + 263, 256); c.stroke(); } break;
    case PAT.POOL: fill('#cfe6ee'); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const v = ((i * 7 + j * 13) % 5) * 6; c.fillStyle = `rgb(${226 + v},${240 + v / 2},250)`; rr(i * 32 + 1.5, j * 32 + 1.5, 29, 29, 5); c.fill(); c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(i * 32 + 6, j * 32 + 6, 11, 3.5); } break;
    case PAT.LEAF: fill('#e9efe0');
      wrap((r) => { for (let i = 0; i < 60; i++) { const x = r() * 256, y = r() * 256, a = r() * TAU, s = r.r(9, 17); c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = r() > 0.45 ? 'rgba(30,90,60,.24)' : 'rgba(255,255,190,.42)'; c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s * 0.75, 0, 0, s); c.quadraticCurveTo(-s * 0.75, 0, 0, -s); c.fill(); c.restore(); } }, 23); break;
    case PAT.DIRT: fill('#f3ebe2'); strokes(44, ['rgba(130,70,30,.16)', 'rgba(255,240,210,.4)'], [10, 26], [20, 70], 25);
      wrap((r) => { for (let i = 0; i < 22; i++) { const x = r() * 256, y = r() * 256, q = r.r(4, 9); c.fillStyle = 'rgba(110,60,40,.35)'; c.beginPath(); c.ellipse(x + 1, y + 2, q, q * 0.7, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,250,235,.85)'; c.beginPath(); c.ellipse(x, y, q * 0.85, q * 0.55, 0, 0, TAU); c.fill(); } }, 26); break;
    case PAT.WALLP: fill('#f7f3f6'); c.fillStyle = 'rgba(120,70,130,.10)'; for (let i = 0; i < 4; i++) c.fillRect(i * 64, 0, 32, 256);
      wrap(() => { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * 64 + 48, y = j * 64 + (i % 2) * 32 + 16; c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); for (let a = 0; a < 10; a++) { const q = a % 2 ? 4 : 10, t = (a / 10) * TAU - 1.57; c.lineTo(x + Math.cos(t) * q, y + Math.sin(t) * q); } c.fill(); } }, 1); break;
    case PAT.SIDEWALK: fill('#b7a9bd'); wrap((r) => { for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const v = r.r(-9, 9); c.fillStyle = `rgb(${240 + v},${235 + v},${239 + v})`; rr(i * 128 + 3, j * 128 + 3, 122, 122, 10); c.fill(); c.fillStyle = 'rgba(255,255,255,.55)'; rr(i * 128 + 14, j * 128 + 12, 60, 6, 3); c.fill(); } }, 30); strokes(18, ['rgba(110,80,140,.10)', 'rgba(255,255,255,.25)'], [10, 22], [30, 80], 31); break;
  }
  const d = c.getImageData(0, 0, S, S).data;
  if (mask) { const m = mask.getContext('2d').getImageData(0, 0, S, S).data; for (let i = 0; i < S * S; i++) alpha[i] = m[i * 4]; }
  // linhas invertidas: v cresce para cima no mundo
  const out = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = (y * S + x) * 4, b = ((S - 1 - y) * S + x) * 4; out[b] = d[a]; out[b + 1] = d[a + 1]; out[b + 2] = d[a + 2]; out[b + 3] = alpha[a / 4]; }
  return out;
}

export function buildPatterns(S = 256, aniso = 4) {
  const data = new Uint8Array(S * S * 4 * N);
  for (let i = 0; i < N; i++) data.set(paint(i, S), i * S * S * 4);
  const t = new THREE.DataArrayTexture(data, S, S, N);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
}
