// Mapa do mundo: relevo pintado a partir dos dados do terreno, áreas ainda não exploradas encobertas, donos de cada água,
// jogador, grupo e um marcador que o jogador põe com um toque.
import { N, MEIO, altura, normais, praia, mata, cerrado, mangue } from '../mundo/relevo.js';
import { LIMITE } from '../config.js';
import { clamp } from '../nucleo/util.js';

const NC = 18, CEL = 2 * MEIO / NC, V = MEIO / (LIMITE + 8), $ = (s) => document.querySelector(s); // V: o mapa mostra a área jogável com uma borda pequena
export class Mapa {
  constructor(est) { this.est = est; this.cv = $('#mapa canvas'); this.marca = null; this.vis = new Uint8Array(NC * NC); const t = est.expl; if (typeof t === 'string' && t.length === NC * NC) for (let i = 0; i < t.length; i++) this.vis[i] = +t[i]; this.t = 0; this.cv.addEventListener('pointerdown', (e) => { const r = this.cv.getBoundingClientRect(), u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height, x = (u - 0.5) * 2 * MEIO / V, z = (v - 0.5) * 2 * MEIO / V; this.marca = this.marca && Math.hypot(this.marca.x - x, this.marca.z - z) < 14 ? null : { x: clamp(x, -LIMITE, LIMITE), z: clamp(z, -LIMITE, LIMITE) }; this.desenha(); this.aoMarcar?.(this.marca); }); }
  get explorado() { let n = 0, t = 0; for (let j = 1; j < NC - 1; j++) for (let i = 1; i < NC - 1; i++) { t++; n += this.vis[j * NC + i]; } return n / t; }
  viu(x, z) { return !!this.vis[clamp(Math.floor((z + MEIO) / CEL), 0, NC - 1) * NC + clamp(Math.floor((x + MEIO) / CEL), 0, NC - 1)]; }
  /** revela as células em volta do jogador */
  anda(dt, x, z, raio = 40) { if ((this.t -= dt) > 0) return; this.t = 0.7; let m = false; for (let j = 0; j < NC; j++) for (let i = 0; i < NC; i++) { const k = j * NC + i; if (this.vis[k]) continue; const cx = (i + 0.5) * CEL - MEIO, cz = (j + 0.5) * CEL - MEIO; if (Math.hypot(cx - x, cz - z) < raio) { this.vis[k] = 1; m = true; } } if (m) this.est.expl = this.vis.join(''); return m; }
  #base() {
    if (this.b) return; const c = (this.b = document.createElement('canvas')); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N), D = im.data;
    for (let k = 0; k < N * N; k++) { const h = altura[k], ce = cerrado[k], mg = mangue[k]; let r, gg, b; if (h < 0) { const d = Math.min(1, -h / 3.6); r = 92 - 50 * d; gg = 128 - 58 * d; b = 122 - 34 * d; if (mg > 0.5) { r += 4; gg += 4; b -= 14; } } else { const f = mata[k] * (1 - 0.5 * ce), a = praia[k] * Math.exp(-h * 1.1), l = clamp(0.62 + (normais[3 * k] * 0.62 + normais[3 * k + 1] * 0.62 + normais[3 * k + 2] * 0.40) * 0.55, 0.45, 1.25), q = 1 + Math.min(0.12, h * 0.012); r = (128 - 58 * f + 58 * a + 52 * ce - 52 * mg) * l * q; gg = (132 - 44 * f + 34 * a - 12 * ce - 22 * mg) * l * q; b = (84 - 38 * f + 40 * a - 14 * ce - 4 * mg) * l * q; if (h < 0.12) { r *= 0.8; gg *= 0.8; b *= 0.8; } } D[4 * k] = r; D[4 * k + 1] = gg; D[4 * k + 2] = b; D[4 * k + 3] = 255; }
    g.putImageData(im, 0, 0);
  }
  abre(d) { this.d = d; this.#base(); const r = Math.min(devicePixelRatio || 1, 2), L = Math.round(this.cv.clientWidth * r) || 640; this.cv.width = this.cv.height = L; this.desenha(); }
  desenha() {
    const d = this.d, c = this.cv, g = c.getContext('2d'), L = c.width, u = L / 380, X = (x) => (x * V / (2 * MEIO) + 0.5) * L, esc = V / (2 * MEIO) * L; if (!d) return; g.clearRect(0, 0, L, L); g.imageSmoothingQuality = 'high'; const m = N * (1 - 1 / V) / 2; g.drawImage(this.b, m, m, N - 2 * m, N - 2 * m, 0, 0, L, L);
    // territórios
    g.font = `600 ${10.5 * u}px system-ui, sans-serif`; g.textAlign = 'center'; const rot = [];
    for (const o of d.aguas) { const T = o.T, x = X(T.x), z = X(T.z), sei = this.viu(T.x, T.z); if (!sei) continue; if (o.meu || o.dono) { g.beginPath(); g.arc(x, z, (o.meu ? T.r + 6 : 64) * esc, 0, 7); g.fillStyle = o.meu ? 'rgba(127,196,120,.20)' : 'rgba(217,120,50,.16)'; g.fill(); g.lineWidth = 1.2 * u; g.setLineDash([4 * u, 3 * u]); g.strokeStyle = o.meu ? 'rgba(160,226,150,.9)' : 'rgba(240,160,80,.85)'; g.stroke(); g.setLineDash([]); } rot.push([x, z, T.nome, o.meu ? 'seu território' : o.dono ? `dominante: ${o.dono}` : o.alfa ? `alfa: ${o.alfa}` : '', o.meu ? '#bff0b4' : o.dono ? '#ffc48a' : '#bfe6dc']); }
    // névoa do que ainda não foi explorado
    const f = (this.fv ??= document.createElement('canvas')); f.width = f.height = NC; const fg = f.getContext('2d'), fi = fg.createImageData(NC, NC); for (let k = 0; k < NC * NC; k++) { fi.data[4 * k] = 17; fi.data[4 * k + 1] = 21; fi.data[4 * k + 2] = 14; fi.data[4 * k + 3] = this.vis[k] ? 0 : 226; } fg.putImageData(fi, 0, 0); const mf = NC * (1 - 1 / V) / 2; g.drawImage(f, mf, mf, NC - 2 * mf, NC - 2 * mf, 0, 0, L, L);
    g.fillStyle = 'rgba(236,231,214,.60)'; g.font = `500 ${10 * u}px system-ui, sans-serif`; for (const [x, z, t] of [[-196, -218, 'Cerrado'], [0, -218, 'Pantanal'], [196, -218, 'Manguezal']]) g.fillText(t, X(x), X(z));
    const txt = (t, x, y, cor, tam, peso = 600) => { g.font = `${peso} ${tam * u}px system-ui, sans-serif`; const w = g.measureText(t).width / 2; x = clamp(x, w + 4 * u, L - w - 4 * u); g.lineWidth = 3 * u; g.strokeStyle = 'rgba(12,15,9,.80)'; g.lineJoin = 'round'; g.strokeText(t, x, y); g.fillStyle = cor; g.fillText(t, x, y); }; for (const [x, z, n, s, cor] of rot) { txt(n, x, z, '#f3efdf', 10.5); if (s) txt(s, x, z + 11 * u, cor, 9, 500); }
    const ponto = (x, z, r, cor) => { g.beginPath(); g.arc(X(x), X(z), r * u, 0, 7); g.fillStyle = cor; g.fill(); g.lineWidth = 1 * u; g.strokeStyle = 'rgba(12,15,9,.85)'; g.stroke(); };
    ponto(d.toca.x, d.toca.z, 3.2, '#e8dfc4'); for (const a of d.grupo) ponto(a.x, a.z, 3.2, '#9fe08c'); for (const a of d.perto) ponto(a.x, a.z, 2.8, a.cor);
    if (d.alvo) { ponto(d.alvo.x, d.alvo.z, 4.2, '#d9a441'); } if (this.marca) { const x = X(this.marca.x), z = X(this.marca.z); g.beginPath(); g.moveTo(x, z); g.lineTo(x - 5 * u, z - 12 * u); g.arc(x, z - 13 * u, 5.4 * u, Math.PI, 0); g.lineTo(x, z); g.closePath(); g.fillStyle = '#e2603a'; g.fill(); g.lineWidth = 1.2 * u; g.strokeStyle = '#1a120c'; g.stroke(); }
    g.save(); g.translate(X(d.eu.x), X(d.eu.z)); g.rotate(-d.eu.rumo + Math.PI); g.beginPath(); g.moveTo(0, -9 * u); g.lineTo(6 * u, 7 * u); g.lineTo(0, 3.5 * u); g.lineTo(-6 * u, 7 * u); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.6 * u; g.strokeStyle = '#1a1d12'; g.stroke(); g.restore();
  }
}
