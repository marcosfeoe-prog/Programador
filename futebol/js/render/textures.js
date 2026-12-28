// Texturas desenhadas em canvas: uniformes, rostos, bola, redes, torcida, placas.
import * as THREE from 'three';
import { Rng, TAU, clamp, hashStr } from '../util.js';

// Regiões do atlas do jogador (u0, v0, u1, v1 com v a partir do topo).
const P = 1 / 512;
const rect = (x, y, w, h) => [x * P, y * P, (x + w) * P, (y + h) * P];
export const UV = {
  torso: rect(1, 1, 510, 186),
  shorts: rect(1, 190, 510, 62),
  sleeve: rect(1, 255, 510, 36),
  sock: rect(1, 294, 510, 36),
  head: rect(1, 334, 382, 177),
  hair: rect(388, 336, 58, 58),
  skin: rect(452, 336, 56, 56),
  boot: rect(388, 400, 58, 58),
  glove: rect(452, 400, 56, 56),
};

export const SKIN = ['#f0c6a4', '#e0ab82', '#c98f63', '#a86f45', '#7d4e30', '#553421'];
export const HAIR = ['#17120f', '#33221a', '#5d3d24', '#b78a4a', '#d9d4cc'];
const BOOTS = ['#f2f2f0', '#17181c', '#e8402a', '#2a7de8', '#f2d21f', '#1fc48a', '#e84a9a'];

const hex = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const shadeCol = (h, k) => {
  const c = hex(h).map((v) => clamp(Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k), 0, 255));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
};
const rgba = (h, a) => {
  const c = hex(h);
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
};
export const luma = (h) => {
  const c = hex(h);
  return (c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114) / 255;
};

// Estampa da camisa; também usada nos ícones da interface.
export function paintPattern(g, x, y, w, h, kit, wrap = 1) {
  const [a, b, , , pat] = kit;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = a;
  g.fillRect(x, y, w, h);
  g.fillStyle = b;
  if (pat === 'listras') {
    const n = 7 * wrap;
    for (let i = 0; i < n; i++) g.fillRect(x + ((i + 0.25) * w) / n, y, w / n / 2, h);
  } else if (pat === 'faixas') {
    for (let i = 0; i < 4; i++) g.fillRect(x, y + ((i + 0.55) * h) / 4, w, h / 8.6);
  } else if (pat === 'metade') {
    // Metade por corpo: frente e costas trocam de lado juntas.
    if (wrap === 1) g.fillRect(x + w / 2, y, w / 2, h);
    else g.fillRect(x + w * 0.25, y, w * 0.5, h);
  } else if (pat === 'diagonal') {
    for (let k = 0; k < wrap; k++) {
      const ww = w / wrap;
      const X = x + k * ww;
      g.beginPath();
      g.moveTo(X + ww * 0.12, y);
      g.lineTo(X + ww * 0.36, y);
      g.lineTo(X + ww * 0.88, y + h);
      g.lineTo(X + ww * 0.62, y + h);
      g.fill();
    }
  } else if (pat === 'banda') g.fillRect(x, y + h * 0.34, w, h * 0.2);
  else if (pat === 'ombros') g.fillRect(x, y, w, h * 0.17);
  else if (pat === 'xadrez') {
    const n = 8 * wrap;
    const s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j * s < h; j++) if ((i + j) % 2) g.fillRect(x + i * s, y + j * s, s + 0.4, s + 0.4);
  }
  g.restore();
}

// Desenha todo o atlas do jogador.
export function paintPlayer(canvas, L) {
  const S = canvas.width / 512;
  const g = canvas.getContext('2d');
  g.setTransform(S, 0, 0, S, 0, 0);
  const kit = L.kit;
  const [c1, c2, short, sock, pat, numCol] = kit;
  const skin = SKIN[L.skin];
  const rng = new Rng(hashStr(L.name || 'x') + (L.num || 0));
  g.fillStyle = skin;
  g.fillRect(0, 0, 512, 512);

  // --- Camisa --- (costas centradas em u=.25, frente em u=.75)
  paintPattern(g, 0, 0, 512, 188, kit, 2);
  const front = 384;
  const back = 128;
  // sombreado sutil de volume e barra
  const v = g.createLinearGradient(0, 0, 0, 188);
  v.addColorStop(0, 'rgba(255,255,255,.07)');
  v.addColorStop(0.55, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,.16)');
  g.fillStyle = v;
  g.fillRect(0, 0, 512, 188);
  for (const x of [0, 256, 512]) {
    const s = g.createLinearGradient(x - 34, 0, x + 34, 0);
    s.addColorStop(0, 'rgba(0,0,0,0)');
    s.addColorStop(0.5, 'rgba(0,0,0,.2)');
    s.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = s;
    g.fillRect(x - 34, 0, 68, 188);
  }
  g.fillStyle = pat === 'liso' ? shadeCol(c1, -0.25) : c2;
  g.fillRect(0, 0, 512, 7); // gola
  g.fillRect(0, 181, 512, 4);
  const out = luma(numCol) > 0.55 ? 'rgba(0,0,0,.55)' : 'rgba(255,255,255,.55)';
  const busy = ['listras', 'xadrez', 'faixas', 'metade', 'diagonal'].includes(pat);
  if (!L.ref) {
    if (busy) {
      // Área lisa atrás do número para leitura
      g.fillStyle = rgba(c1, 0.82);
      g.fillRect(back - 46, 40, 92, 104);
    }
    g.textAlign = 'center';
    g.lineJoin = 'round';
    g.fillStyle = numCol;
    g.strokeStyle = out;
    g.font = '600 19px "Barlow Condensed", "Arial Narrow", sans-serif';
    const nm = (L.shirt || '').toUpperCase().slice(0, 12);
    g.lineWidth = 2.4;
    g.save();
    g.translate(back, 38);
    g.scale(1.25, 1);
    g.strokeText(nm, 0, 0);
    g.fillText(nm, 0, 0);
    g.restore();
    g.font = '700 98px "Barlow Condensed", "Arial Narrow", sans-serif';
    g.lineWidth = 5;
    g.save();
    g.translate(back, 128);
    g.scale(1.35, 1);
    g.strokeText(L.num, 0, 0);
    g.fillText(L.num, 0, 0);
    g.restore();
    // Frente: número pequeno, escudo e patrocínio
    g.font = '700 26px "Barlow Condensed", "Arial Narrow", sans-serif';
    g.lineWidth = 3;
    g.strokeText(L.num, front - 34, 62);
    g.fillText(L.num, front - 34, 62);
    g.save();
    g.translate(front + 38, 52);
    crestPath(g, 11);
    g.fillStyle = c2 === '#ffffff' ? '#f4f4f0' : c2;
    g.fill();
    g.strokeStyle = shadeCol(c1, -0.4);
    g.lineWidth = 2;
    g.stroke();
    g.restore();
    if (L.sponsor) {
      g.font = '700 27px "Barlow Condensed", "Arial Narrow", sans-serif';
      g.lineWidth = 3;
      g.fillStyle = numCol;
      g.strokeStyle = out;
      g.save();
      g.translate(front, 102);
      g.scale(1.25, 1);
      if (busy) g.strokeText(L.sponsor, 0, 0);
      g.fillText(L.sponsor, 0, 0);
      g.restore();
    }
  } else {
    g.fillStyle = '#e9e9e4';
    g.fillRect(front + 26, 44, 20, 22);
  }

  // --- Mangas ---
  g.fillStyle = pat === 'mangas' ? c2 : c1;
  g.fillRect(0, 253, 512, 39);
  if (pat === 'listras' || pat === 'faixas' || pat === 'xadrez') {
    g.fillStyle = c2;
    for (let i = 0; i < 2; i++) g.fillRect(0, 262 + i * 13, 512, 5);
  }
  g.fillStyle = pat === 'mangas' ? c1 : pat === 'liso' ? shadeCol(c1, -0.25) : c2;
  g.fillRect(0, 286, 512, 6);

  // --- Calção ---
  g.fillStyle = short;
  g.fillRect(0, 188, 512, 65);
  const sg = g.createLinearGradient(0, 188, 0, 253);
  sg.addColorStop(0, 'rgba(0,0,0,.18)');
  sg.addColorStop(0.4, 'rgba(0,0,0,0)');
  sg.addColorStop(1, 'rgba(0,0,0,.12)');
  g.fillStyle = sg;
  g.fillRect(0, 188, 512, 65);
  const trim = short === c1 ? c2 : c1;
  g.fillStyle = trim;
  g.fillRect(0, 188, 7, 65);
  g.fillRect(249, 188, 7, 65);
  g.fillRect(377, 188, 9, 65);
  g.fillStyle = luma(short) > 0.55 ? '#22252b' : '#f4f4f0';
  g.font = '700 27px "Barlow Condensed", "Arial Narrow", sans-serif';
  g.textAlign = 'center';
  if (!L.ref) g.fillText(L.num, 448, 238);

  // --- Meião ---
  g.fillStyle = sock;
  g.fillRect(0, 292, 512, 40);
  g.fillStyle = sock === c1 ? c2 : c1;
  g.fillRect(0, 296, 512, 4);
  g.fillRect(0, 303, 512, 2);

  // --- Pele, cabelo, chuteira, luvas ---
  g.fillStyle = skin;
  g.fillRect(448, 332, 64, 64);
  noise(g, rng, 448, 332, 64, 64, 0.05, 60);
  const hc = HAIR[L.hc] || HAIR[0];
  g.fillStyle = hc;
  g.fillRect(384, 332, 64, 64);
  for (let i = 0; i < 150; i++) {
    g.fillStyle = rng.chance(0.5) ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.2)';
    g.fillRect(384 + rng.next() * 64, 332 + rng.next() * 64, 1.2, 3 + rng.next() * 8);
  }
  const boot = L.ref ? '#17181c' : rng.pick(BOOTS);
  g.fillStyle = boot;
  g.fillRect(384, 396, 64, 64);
  g.fillStyle = luma(boot) > 0.5 ? '#1b1d22' : '#f1f1ee';
  g.fillRect(384, 440, 64, 5);
  g.fillRect(396, 402, 5, 36);
  g.fillRect(424, 402, 5, 36);
  g.fillStyle = '#e8ece8';
  g.fillRect(448, 396, 64, 64);
  g.fillStyle = c1;
  g.fillRect(448, 420, 64, 14);

  face(g, L, skin, hc, rng);
}

function noise(g, rng, x, y, w, h, a, n) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${rng.chance(0.5) ? '255,220,190' : '60,20,10'},${a * rng.next()})`;
    g.beginPath();
    g.arc(x + rng.next() * w, y + rng.next() * h, 1 + rng.next() * 5, 0, TAU);
    g.fill();
  }
}

// Rosto na região da cabeça (centro em x=192; topo do crânio em y=334).
function face(g, L, skin, hc, rng) {
  const X = 192;
  const dark = shadeCol(skin, -0.32);
  const deep = shadeCol(skin, -0.6);
  g.save();
  g.beginPath();
  g.rect(0, 332, 384, 180);
  g.clip();
  g.fillStyle = skin;
  g.fillRect(0, 332, 384, 180);
  noise(g, rng, 100, 380, 184, 130, 0.05, 120);
  // Alturas conforme a malha (queixo ~505, boca ~470, nariz ~455, olhos ~433)
  const yE = 434;
  const yN = 456;
  const yM = 471;
  // sombras: têmporas, órbitas, sob o lábio e maxilar
  const sh = (x, y, rx, ry, a) => {
    const r = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    r.addColorStop(0, `rgba(60,22,10,${a})`);
    r.addColorStop(1, 'rgba(60,22,10,0)');
    g.save();
    g.translate(x, y);
    g.scale(rx, ry);
    g.fillStyle = r;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  };
  for (const s of [-1, 1]) {
    sh(X + s * 22, yE, 17, 11, 0.3);
    sh(X + s * 44, yM - 4, 20, 26, 0.16);
    sh(X + s * 7, yN + 2, 6, 5, 0.34);
  }
  sh(X, yM + 11, 16, 6, 0.24);
  sh(X, yN + 5, 10, 4, 0.28);
  // olhos
  for (const s of [-1, 1]) {
    const x = X + s * 20.5;
    g.save();
    g.beginPath();
    g.ellipse(x, yE, 8, 3.5, s * 0.06, 0, TAU);
    g.clip();
    g.fillStyle = '#e6dfd6';
    g.fillRect(x - 12, yE - 8, 24, 16);
    g.fillStyle = ['#2a1a10', '#3b2616', '#4a5b46', '#33516e'][L.skin < 2 ? rng.int(0, 3) : rng.int(0, 1)];
    g.beginPath();
    g.arc(x, yE - 0.4, 4, 0, TAU);
    g.fill();
    g.fillStyle = '#080605';
    g.beginPath();
    g.arc(x, yE - 0.4, 2, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(30,12,6,.42)'; // sombra da pálpebra
    g.fillRect(x - 12, yE - 8, 24, 6);
    g.restore();
    g.strokeStyle = deep;
    g.lineWidth = 1.7;
    g.beginPath();
    g.ellipse(x, yE + 0.6, 9, 4.6, s * 0.06, Math.PI * 1.04, Math.PI * 1.96);
    g.stroke();
    g.strokeStyle = dark;
    g.lineWidth = 0.9;
    g.beginPath();
    g.ellipse(x, yE, 8.6, 4.4, 0, Math.PI * 0.12, Math.PI * 0.88);
    g.stroke();
    g.beginPath();
    g.ellipse(x, yE - 1.5, 9.6, 5.8, 0, Math.PI * 1.15, Math.PI * 1.85);
    g.stroke();
    // sobrancelha
    g.strokeStyle = L.hc === 4 ? '#8d877e' : shadeCol(hc, -0.1);
    g.lineWidth = 2.8 + rng.next() * 1.4;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x - s * 9, yE - 9.5);
    g.quadraticCurveTo(x + s * 2, yE - 13.5, x + s * 12, yE - 8.5);
    g.stroke();
  }
  // nariz
  g.strokeStyle = dark;
  g.lineWidth = 1.8;
  g.beginPath();
  g.moveTo(X - 9, yN + 1);
  g.quadraticCurveTo(X, yN + 6, X + 9, yN + 1);
  g.stroke();
  g.fillStyle = 'rgba(255,235,215,.16)';
  g.fillRect(X - 3, yE + 2, 6, 18);
  // barba
  const b = L.beard;
  if (b) {
    const col = L.hc === 4 ? 'rgba(150,145,138,' : `rgba(${hex(hc).join(',')},`;
    const dots = b === 1 ? 700 : b === 2 ? 1700 : 2300;
    for (let i = 0; i < dots; i++) {
      const a = (rng.next() - 0.5) * 2;
      const x = X + a * (b === 3 ? 17 : 62);
      const y0 = b === 3 ? yM - 8 : yM - 6 - Math.abs(a) * Math.abs(a) * 34;
      const y = y0 + rng.next() * (508 - y0);
      if (Math.abs(x - X) < 13 && Math.abs(y - yM) < 5) continue;
      if (b !== 3 && Math.abs(x - X) < 16 && y < yM - 9) continue;
      g.fillStyle = `${col}${b === 1 ? 0.24 : 0.5})`;
      g.fillRect(x, y, 1.7, 2.2);
    }
    if (b > 1) {
      g.fillStyle = `${col}.62)`;
      g.fillRect(X - 14, yM - 9, 28, 4);
    }
  }
  // boca
  g.fillStyle = L.skin > 3 ? '#6b3a33' : '#a85f55';
  g.beginPath();
  g.ellipse(X, yM, 13, 4, 0, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(50,14,10,.75)';
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(X - 13, yM);
  g.quadraticCurveTo(X, yM + 2, X + 13, yM);
  g.stroke();
  // couro cabeludo pintado sob a malha do cabelo
  if (L.hair !== 6) {
    g.fillStyle = rgba(HAIR[L.hc] || HAIR[0], L.hair === 0 || L.hair === 5 ? 0.62 : 0.96);
    g.beginPath();
    g.moveTo(0, 332);
    g.lineTo(384, 332);
    g.lineTo(384, 470);
    g.lineTo(306, 470);
    g.lineTo(290, 440);
    g.lineTo(284, 402);
    g.quadraticCurveTo(250, 378, X, 382);
    g.quadraticCurveTo(134, 378, 100, 402);
    g.lineTo(94, 440);
    g.lineTo(78, 470);
    g.lineTo(0, 470);
    g.fill();
  }
  g.restore();
}

export function crestPath(g, r) {
  g.beginPath();
  g.moveTo(-r, -r);
  g.lineTo(r, -r);
  g.lineTo(r, r * 0.25);
  g.quadraticCurveTo(r * 0.8, r * 1.05, 0, r * 1.4);
  g.quadraticCurveTo(-r * 0.8, r * 1.05, -r, r * 0.25);
  g.closePath();
}

// Relevo de dobras do tecido, compartilhado por todos.
let cloth = null;
export function clothNormal() {
  if (cloth) return cloth;
  const N = 256;
  const h = new Float32Array(N * N);
  const rng = new Rng(9);
  const folds = [];
  for (let i = 0; i < 90; i++) folds.push([rng.next() * N, rng.next() * 125, rng.range(-0.7, 0.7) + (rng.chance(0.4) ? 1.57 : 0), rng.range(10, 34), rng.range(2, 5), rng.range(0.4, 1)]);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let v = 0;
      if (y < 146)
        for (const [fx, fy, a, l, w, k] of folds) {
          let dx = x - fx;
          if (dx > N / 2) dx -= N;
          if (dx < -N / 2) dx += N;
          const dy = y - fy;
          const u = dx * Math.cos(a) + dy * Math.sin(a);
          const t = -dx * Math.sin(a) + dy * Math.cos(a);
          v += k * Math.exp(-(u * u) / (l * l) - (t * t) / (w * w));
        }
      h[y * N + x] = v;
    }
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  const im = g.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)];
      const dy = h[Math.min(N - 1, y + 1) * N + x] - h[Math.max(0, y - 1) * N + x];
      const nx = -dx * 1.3;
      const ny = dy * 1.3;
      const l = Math.hypot(nx, ny, 1);
      const i = (y * N + x) * 4;
      im.data[i] = (nx / l) * 127 + 128;
      im.data[i + 1] = (ny / l) * 127 + 128;
      im.data[i + 2] = (1 / l) * 127 + 128;
      im.data[i + 3] = 255;
    }
  g.putImageData(im, 0, 0);
  cloth = new THREE.CanvasTexture(c);
  return cloth;
}

// Bola clássica: 12 pentágonos e costuras (projeção equirretangular).
export function ballTexture(snow) {
  const W = 512;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const im = g.createImageData(W, H);
  const ph = (1 + Math.sqrt(5)) / 2;
  const V = [];
  for (const a of [-1, 1]) for (const b of [-ph, ph]) V.push([0, a, b], [a, b, 0], [b, 0, a]);
  V.forEach((v) => {
    const l = Math.hypot(...v);
    v[0] /= l;
    v[1] /= l;
    v[2] /= l;
  });
  // Centros dos hexágonos: faces do icosaedro
  const Hx = [];
  for (let i = 0; i < 12; i++)
    for (let j = i + 1; j < 12; j++)
      for (let k = j + 1; k < 12; k++) {
        const d = (a, b) => V[a][0] * V[b][0] + V[a][1] * V[b][1] + V[a][2] * V[b][2];
        if (d(i, j) > 0.4 && d(j, k) > 0.4 && d(i, k) > 0.4) {
          const m = [0, 1, 2].map((q) => V[i][q] + V[j][q] + V[k][q]);
          const l = Math.hypot(...m);
          Hx.push(m.map((q) => q / l));
        }
      }
  const base = snow ? [244, 120, 30] : [246, 246, 243];
  const pent = snow ? [60, 26, 10] : [24, 27, 34];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const t = (y / H) * Math.PI;
      const p = (x / W) * TAU;
      const n = [Math.sin(t) * Math.cos(p), Math.cos(t), Math.sin(t) * Math.sin(p)];
      let a = -1;
      let b = -1;
      let isP = false;
      for (const v of V) {
        const d = n[0] * v[0] + n[1] * v[1] + n[2] * v[2] + 0.0105;
        if (d > a) {
          b = a;
          a = d;
          isP = true;
        } else if (d > b) b = d;
      }
      for (const v of Hx) {
        const d = n[0] * v[0] + n[1] * v[1] + n[2] * v[2];
        if (d > a) {
          b = a;
          a = d;
          isP = false;
        } else if (d > b) b = d;
      }
      const seam = a - b < 0.011 ? 0.62 : 1;
      const col = isP ? pent : base;
      const i = (y * W + x) * 4;
      for (let q = 0; q < 3; q++) im.data[i + q] = col[q] * (isP ? 1 : seam);
      im.data[i + 3] = 255;
    }
  g.putImageData(im, 0, 0);
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  tx.anisotropy = 4;
  return tx;
}

export function netTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 7;
  g.strokeRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// Atlas da torcida: R = luz, G = máscara de camisa, B = máscara de pele.
// 4 grupos de torcedores × 2 estados (assistindo, vibrando).
export function crowdTexture() {
  const W = 1024;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  const rng = new Rng(77);
  const px = (l, s, k) => `rgb(${Math.round(l * 255)},${s ? 255 : 0},${k ? 255 : 0})`;
  for (let v = 0; v < 4; v++)
    for (let st = 0; st < 2; st++) {
      const ox = v * 256;
      const oy = st * 256;
      const r2 = new Rng(100 + v);
      for (let i = 0; i < 3; i++) {
        const cx = ox + 44 + i * 84 + r2.range(-8, 8);
        const top = oy + 78 + r2.range(-14, 16);
        const lum = r2.range(0.72, 1);
        const armUp = st === 1 && r2.next() < 0.8;
        const armC = st === 1 && !armUp;
        // tronco
        g.fillStyle = px(lum * 0.92, 1, 0);
        g.beginPath();
        g.moveTo(cx - 30, oy + 256);
        g.lineTo(cx - 34, top + 62);
        g.quadraticCurveTo(cx - 30, top + 42, cx - 10, top + 38);
        g.lineTo(cx + 10, top + 38);
        g.quadraticCurveTo(cx + 30, top + 42, cx + 34, top + 62);
        g.lineTo(cx + 30, oy + 256);
        g.fill();
        g.fillStyle = px(lum * 0.62, 1, 0);
        g.fillRect(cx + 12, top + 50, 18, 200);
        // braços
        g.lineCap = 'round';
        g.lineWidth = 15;
        const arm = (s) => {
          if (armUp) {
            g.strokeStyle = px(lum * 0.86, 1, 0);
            g.beginPath();
            g.moveTo(cx + s * 27, top + 54);
            g.lineTo(cx + s * 36, top + 22);
            g.stroke();
            g.strokeStyle = px(0.88, 0, 1);
            g.lineWidth = 12;
            g.beginPath();
            g.moveTo(cx + s * 36, top + 18);
            g.lineTo(cx + s * r2.range(24, 38), top - 34);
            g.stroke();
            g.lineWidth = 15;
          } else {
            g.strokeStyle = px(lum * 0.74, 1, 0);
            g.beginPath();
            g.moveTo(cx + s * 30, top + 58);
            g.lineTo(cx + s * 33, top + 110);
            g.stroke();
            g.strokeStyle = px(0.8, 0, 1);
            g.lineWidth = 11;
            g.beginPath();
            g.moveTo(cx + s * 33, top + 112);
            g.lineTo(cx + s * (armC ? 4 : 12), top + (armC ? 84 : 126));
            g.stroke();
            g.lineWidth = 15;
          }
        };
        arm(-1);
        arm(1);
        // cabeça e cabelo
        g.fillStyle = px(0.8, 0, 1);
        g.fillRect(cx - 7, top + 26, 14, 16);
        g.fillStyle = px(0.96, 0, 1);
        g.beginPath();
        g.ellipse(cx, top + 14, 15, 19, 0, 0, TAU);
        g.fill();
        g.fillStyle = px(r2.range(0.05, 0.2), 0, 0);
        g.beginPath();
        g.ellipse(cx, top + 6, 17, 14, 0, Math.PI, TAU);
        g.fill();
        g.fillRect(cx - 17, top + 2, 5, 12);
        g.fillRect(cx + 12, top + 2, 5, 12);
        g.fillStyle = px(0.25, 0, 1);
        g.fillRect(cx - 8, top + 13, 4, 3);
        g.fillRect(cx + 4, top + 13, 4, 3);
        if (st) {
          g.beginPath();
          g.ellipse(cx, top + 24, 5, 4, 0, 0, TAU);
          g.fill();
        }
      }
      rng.next();
    }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 2;
  return t;
}

const ADS = [
  ['CAFÉ SERRA AZUL', '#5b2412', '#f6e7cf'], ['GUARANÁ TUPI', '#0c6b3c', '#fdf06a'], ['BANCO ALVORADA', '#10357a', '#ffffff'], ['LÍDER PNEUS', '#1a1b1f', '#f2c230'],
  ['REDE HORIZONTE', '#c4231f', '#ffffff'], ['SOL TINTAS', '#f28a1c', '#28130a'], ['VOA NORTE', '#e9f3fb', '#0f5fa8'], ['PADARIA DO ZÉ', '#fbe3b3', '#8a3410'],
  ['TELE SUL FIBRA', '#6a1f8a', '#ffffff'], ['FARMÁCIA VIDA', '#ffffff', '#0b8a5a'],
];
export const SPONSORS = ADS.map((a) => a[0].split(' ').slice(0, 2).join(' ')).map((s) => (s.length > 13 ? s.split(' ')[0] : s));

export function adsTexture(seed, club) {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 64;
  const g = c.getContext('2d');
  const rng = new Rng(seed);
  const list = rng.shuffle(ADS.slice()).slice(0, 5);
  list.push([club.name.toUpperCase(), club.home[0], club.home[5]]);
  const w = 2048 / list.length;
  list.forEach(([t, bg, fg], i) => {
    g.fillStyle = bg;
    g.fillRect(i * w, 0, w + 1, 64);
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let s = 50;
    do {
      g.font = `700 ${s}px "Barlow Condensed", "Arial Narrow", sans-serif`;
      s -= 2;
    } while (g.measureText(t).width > w - 40);
    g.fillText(t, i * w + w / 2, 35);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// Fileiras de assentos: cor principal com faixas da cor secundária.
export function seatTexture(club) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#8c8f92';
  g.fillRect(0, 0, 512, 256);
  const rng = new Rng(5);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 32; x++) {
      const alt = Math.floor((x + (y >> 1)) / 8) % 4 === 3;
      g.fillStyle = shadeCol(alt ? club.home[1] : club.home[0], -0.1 - rng.next() * 0.16);
      g.fillRect(x * 16 + 2, y * 16 + 2, 12, 9);
      g.fillStyle = 'rgba(0,0,0,.28)';
      g.fillRect(x * 16 + 2, y * 16 + 9, 12, 3);
    }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// Ruído ladrilhável para grama (R fino, G médio, B grande).
export function noiseTexture() {
  const N = 256;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  const im = g.createImageData(N, N);
  const rng = new Rng(31);
  const lat = (n) => {
    const a = new Float32Array(n * n);
    for (let i = 0; i < a.length; i++) a[i] = rng.next();
    return (x, y) => {
      const u = (x / N) * n;
      const v = (y / N) * n;
      const i = Math.floor(u);
      const j = Math.floor(v);
      const fu = u - i;
      const fv = v - j;
      const su = fu * fu * (3 - 2 * fu);
      const sv = fv * fv * (3 - 2 * fv);
      const q = (p, r) => a[((r + n) % n) * n + ((p + n) % n)];
      return (q(i, j) * (1 - su) + q(i + 1, j) * su) * (1 - sv) + (q(i, j + 1) * (1 - su) + q(i + 1, j + 1) * su) * sv;
    };
  };
  const L = [4, 8, 16, 32, 64, 128].map(lat);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      const n = L.map((f) => f(x, y));
      im.data[i] = (rng.next() * 0.45 + n[5] * 0.55) * 255;
      im.data[i + 1] = (n[2] * 0.4 + n[3] * 0.35 + n[4] * 0.25) * 255;
      im.data[i + 2] = (n[0] * 0.55 + n[1] * 0.3 + n[2] * 0.15) * 255;
      im.data[i + 3] = 255;
    }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// Horizonte ao redor do estádio conforme a região.
export function skylineTexture(clima, night, haze) {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 256;
  const g = c.getContext('2d');
  const rng = new Rng(hashStr(clima));
  const hill = { litoral: 150, serra: 170, serraminas: 160, sudeste: 60, sul: 80, nordeste: 30, amazonia: 40, cerrado: 46, sertao: 40, pantanal: 26 }[clima] || 60;
  const urban = { sudeste: 1, litoral: 0.6, sul: 0.6, nordeste: 0.6, cerrado: 0.4 }[clima] || 0.25;
  const mix = (a, b, t) => {
    const x = hex(a);
    const y = hex(b);
    return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`;
  };
  const ridge = (h, col, f, rough) => {
    const ph = [0, 0, 0, 0].map(() => rng.next() * TAU);
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, 256);
    for (let x = 0; x <= 2048; x += 4) {
      const a = (x / 2048) * TAU;
      let y = Math.sin(a * f + ph[0]) * 0.5 + Math.sin(a * f * 2 + ph[1]) * 0.28 + Math.sin(a * f * 5 + ph[2]) * 0.14 * rough + Math.sin(a * f * 11 + ph[3]) * 0.06 * rough;
      y = 0.45 + y * 0.55;
      g.lineTo(x, 256 - 14 - Math.max(0, y) * h);
    }
    g.lineTo(2048, 256);
    g.fill();
  };
  const land = night ? '#0b1220' : clima === 'sertao' || clima === 'cerrado' ? '#7a7148' : '#3f6a45';
  ridge(hill, mix(land, haze, 0.72), 3, 1);
  ridge(hill * 0.6, mix(land, haze, 0.5), 4, 1.4);
  const n = Math.round(150 * urban);
  for (let i = 0; i < n; i++) {
    const w = rng.range(14, 38);
    const h = rng.range(20, 60 + 90 * urban) * (rng.chance(0.2) ? 1.3 : 1);
    const x = rng.next() * 2048;
    const t = rng.range(0.2, 0.55);
    g.fillStyle = mix(night ? '#121a2a' : rng.pick(['#b9b4aa', '#8f979e', '#c9c1b2', '#7d868f']), haze, t);
    g.fillRect(x, 256 - h, w, h);
    for (let y = 256 - h + 5; y < 250; y += 7)
      for (let q = x + 3; q < x + w - 3; q += 6) {
        if (night) {
          if (rng.chance(0.42)) {
            g.fillStyle = rng.chance(0.75) ? 'rgba(255,214,140,.85)' : 'rgba(200,225,255,.8)';
            g.fillRect(q, y, 2.4, 3);
          }
        } else {
          g.fillStyle = 'rgba(40,55,70,.3)';
          g.fillRect(q, y, 3, 3.4);
        }
      }
  }
  g.fillStyle = mix(night ? '#0a1512' : '#35592f', haze, 0.22);
  for (let i = 0; i < 420; i++) {
    const x = rng.next() * 2048;
    const r = rng.range(5, 13);
    g.beginPath();
    g.ellipse(x, 256 - r * 0.5, r, r * 1.2, 0, 0, TAU);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

export function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.12, 'rgba(255,255,255,.75)');
  r.addColorStop(0.35, 'rgba(235,243,255,.2)');
  r.addColorStop(1, 'rgba(220,235,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// Faixas da torcida penduradas nos anéis
export function bannerTexture(club) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d');
  const lines = [`TORCIDA ${club.abbr}`, club.name.toUpperCase(), `${club.city.toUpperCase()} É ${club.abbr}`, 'RAÇA AMOR E PAIXÃO'];
  lines.forEach((t, i) => {
    const inv = i % 2;
    g.fillStyle = inv ? club.home[1] : club.home[0];
    g.fillRect(0, i * 64, 1024, 64);
    let fg = inv ? club.home[0] : club.home[1];
    if (Math.abs(luma(fg) - luma(inv ? club.home[1] : club.home[0])) < 0.18) fg = luma(inv ? club.home[1] : club.home[0]) > 0.5 ? '#14161a' : '#ffffff';
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let s = 54;
    do {
      g.font = `700 ${s}px "Barlow Condensed", "Arial Narrow", sans-serif`;
      s -= 2;
    } while (g.measureText(t).width > 980);
    g.fillText(t, 512, i * 64 + 35);
  });
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  return tx;
}
