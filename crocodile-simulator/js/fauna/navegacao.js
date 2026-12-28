// Navegação dos animais: grade de 3 m com profundidade, corpos d'água ligados, rotas (A*), poços fundos e pontos de banho de sol.
import { alturaEm, margemEm, praiaEm, mataEm } from '../mundo/relevo.js';
import { colide } from '../mundo/colisao.js';
import { clamp, sorteador } from '../nucleo/util.js';
import { LIMITE } from '../config.js';

const C = 3, N = 252, M = N * C / 2, i_ = (x) => clamp(Math.floor((x + M) / C), 0, N - 1), c_ = (i) => i * C - M + C / 2, emp = { x: 0, z: 0 };
export const TERRITORIOS = [
  { nome: 'Poço da Ilha', x: 14, z: -34, r: 26 }, { nome: 'Remanso do Leste', x: 90, z: 16, r: 25, dom: 44 }, { nome: 'Lagoa Grande', x: -104, z: -70, r: 28 }, { nome: 'Volta do Rio', x: -78, z: 82, r: 27 }, { nome: 'Lagoa dos Ipês', x: 84, z: 96, r: 25 }, { nome: 'Lagoa Escondida', x: -34, z: -122, r: 17 },
  { nome: 'Baía do Norte', x: 24, z: -196, r: 24 }, { nome: 'Lagoa do Sul', x: -8, z: 196, r: 26 }, { nome: 'Vereda dos Buritis', x: -204, z: -62, r: 25 }, { nome: 'Rio Vermelho', x: -192, z: 74, r: 27 }, { nome: 'Baía dos Mangues', x: 204, z: 34, r: 31 }, { nome: 'Canal do Caranguejo', x: 198, z: -118, r: 25 }, { nome: 'Boca do Estuário', x: 206, z: 150, r: 26 }, { nome: 'Lagoa do Poente', x: -203, z: 173, r: 20 },
  // Amazônia
  { nome: 'Lago do Igapó', x: -206, z: -276, r: 26 }, { nome: 'Lago das Vitórias', x: 96, z: -270, r: 25 }, { nome: 'Lago do Boto', x: -88, z: -356, r: 25 }, { nome: 'Encontro das Águas', x: 252, z: -326, r: 27 }, { nome: 'Rio Negro', x: -330, z: -302, r: 28 },
  // Caatinga
  { nome: 'Açude Velho', x: -172, z: 274, r: 24 }, { nome: 'Açude do Sertão', x: 82, z: 276, r: 25 }, { nome: 'Poço da Pedra', x: -336, z: 348, r: 20 }, { nome: 'Tanque do Lajedo', x: 172, z: 354, r: 20 },
  // Litoral e Cerrado do oeste
  { nome: 'Lagoa Azul', x: 296, z: -204, r: 21 }, { nome: 'Lagoa das Dunas', x: 299, z: 196, r: 22 }, { nome: 'Vereda Comprida', x: -346, z: -96, r: 25 }, { nome: 'Vereda do Tamanduá', x: -332, z: 176, r: 23 },
];

export class Navegacao {
  constructor() {
    this.alt = new Float32Array(N * N); this.corpo = new Int16Array(N * N).fill(-1); this.pedra = new Uint8Array(N * N); const r = sorteador(77);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = c_(i), z = c_(j), k = j * N + i; this.alt[k] = Math.max(alturaEm(x, z), 0.5 * (alturaEm(x + 1, z) + alturaEm(x - 1, z)), 0.5 * (alturaEm(x, z + 1) + alturaEm(x, z - 1))); if (colide(x, z, 0.7, this.alt[k], this.alt[k] + 0.6, emp)) this.pedra[k] = 1; }
    // corpos d'água com fundura para o peixe
    let id = 0; this.tam = []; for (let s = 0; s < N * N; s++) { if (this.alt[s] > -1.75 || this.corpo[s] >= 0) continue; const f = [s]; this.corpo[s] = id; let n = 0; while (f.length) { const k = f.pop(); n++; const x = k % N, y = (k / N) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + a, v = y + b; if (u < 0 || v < 0 || u >= N || v >= N) continue; const q = v * N + u; if (this.alt[q] <= -1.75 && this.corpo[q] < 0) { this.corpo[q] = id; f.push(q); } } } this.tam.push(n); id++; }
    this.fundos = []; for (let k = 0; k < N * N; k++) if (this.alt[k] < -2.3 && this.tam[this.corpo[k]] > 14) this.fundos.push(k);
    // toda água em que um crocodilo consegue nadar e mergulhar: lagoas rasas, braços de rio e igarapés também são lar
    this.aguas = []; for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i; if (this.alt[k] < -0.95 && this.alt[k - 1] < -0.7 && this.alt[k + 1] < -0.7 && this.alt[k - N] < -0.7 && this.alt[k + N] < -0.7 && !this.pedra[k]) this.aguas.push(k); }
    // mata fechada em terra firme: morada das onças
    this.matas = []; for (let k = 0; k < N * N; k += 1) if (this.alt[k] > 0.55 && this.alt[k] < 9 && !this.pedra[k] && mataEm(c_(k % N), c_((k / N) | 0)) > 0.42) this.matas.push(k);
    // praias boas para tomar sol: baixas, pouco inclinadas, livres e perto da água
    this.praias = []; for (let t = 0; t < 60000 && this.praias.length < 820; t++) {
      const x = (r() - 0.5) * 2 * (LIMITE - 8), z = (r() - 0.5) * 2 * (LIMITE - 8), h = alturaEm(x, z), mg = margemEm(x, z); if (h < 0.32 || h > 1.0 || mg < 2.4 || mg > 6.5 || praiaEm(x, z) < 0.25) continue;
      const gx = margemEm(x + 2, z) - margemEm(x - 2, z), gz = margemEm(x, z + 2) - margemEm(x, z - 2), l = Math.hypot(gx, gz); if (l < 0.8) continue; const ag = [x - gx / l * 9, z - gz / l * 9]; if (alturaEm(ag[0], ag[1]) > -0.9) continue; if (colide(x, z, 1.5, h, h + 0.8, emp) || this.praias.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 14)) continue;
      const lado = r() < 0.5 ? 1 : -1, ru = Math.atan2(gx, gz) + lado * (0.6 + r() * 0.8); let livre = true; for (let d = -2.6; d <= 2.6; d += 0.65) if (colide(x + Math.sin(ru) * d, z + Math.cos(ru) * d, 0.5, h - 0.2, h + 0.7, emp)) livre = false; if (livre) this.praias.push({ x, z, rumo: ru, ax: ag[0], az: ag[1], dono: null });
    }
  }
  pos(k) { return { x: c_(k % N), z: c_((k / N) | 0) }; }
  prof(x, z) { return -alturaEm(x, z); }
  corpoEm(x, z) { return this.corpo[i_(z) * N + i_(x)]; }
  /** ponto fundo aleatório, opcionalmente dentro de um círculo ou no mesmo corpo d'água */
  fundo(sorte, { x, z, r, corpo } = {}) { for (let t = 0; t < 60; t++) { const k = this.fundos[Math.floor(sorte() * this.fundos.length)], px = c_(k % N), pz = c_((k / N) | 0); if (r && Math.hypot(px - x, pz - z) > r * (1 + t * 0.012)) continue; if (corpo !== undefined && corpo >= 0 && this.corpo[k] !== corpo) continue; return { x: px + (sorte() - 0.5) * 2, z: pz + (sorte() - 0.5) * 2 }; } return null; }
  /** ponto de água para nadar dentro de um círculo; vale para águas rasas onde não há poço fundo */
  agua(sorte, { x, z, r } = {}) {
    const A = this.aguas; let k = -1, n = 0; if (!r) k = A[Math.floor(sorte() * A.length)]; else for (const f of [1, 1.7]) { const R = r * r * f * f; for (const q of A) { const a = c_(q % N) - x, b = c_((q / N) | 0) - z; if (a * a + b * b < R && sorte() * ++n < 1) k = q; } if (k >= 0) break; }
    return k < 0 ? null : { x: c_(k % N) + (sorte() - 0.5) * 1.6, z: c_((k / N) | 0) + (sorte() - 0.5) * 1.6 };
  }
  /** ponto de mata dentro de um círculo */
  mato(sorte, { x, z, r = 60 } = {}) { let k = -1, n = 0; for (const f of [1, 1.8]) { const R = (r * f) ** 2; for (const q of this.matas) { const a = c_(q % N) - x, b = c_((q / N) | 0) - z; if (a * a + b * b < R && sorte() * ++n < 1) k = q; } if (k >= 0) break; } return k < 0 ? null : { x: c_(k % N) + (sorte() - 0.5) * 2, z: c_((k / N) | 0) + (sorte() - 0.5) * 2 }; }
  /** linha reta livre de água funda e de troncos, para quem anda por terra */
  seco(ax, az, bx, bz) { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 1.4); for (let i = 1; i < n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; if (alturaEm(x, z) < -0.42 || this.pedra[i_(z) * N + i_(x)]) return false; } return true; }
  /** o ponto de água mais afastado dos lares já ocupados; `base` limita a busca a um círculo e `nota` dá preferências */
  lar(sorte, lares, base = null, nota = null) {
    let m = null; const passo = base ? 1 : 3; for (let i = Math.floor(sorte() * passo); i < this.aguas.length; i += passo) { const k = this.aguas[i], x = c_(k % N), z = c_((k / N) | 0); if (base && (x - base.x) ** 2 + (z - base.z) ** 2 > base.r ** 2) continue; let n = 6400; for (const q of lares) { const d = ((q.x - x) ** 2 + (q.z - z) ** 2) * (q.peso ?? 1); if (d < n) n = d; if (m && n < m.min) break; } n = Math.sqrt(n) * (0.88 + 0.24 * sorte()); if (nota) n += nota(x, z, this.alt[k]); if (!m || n > m.n) m = { x, z, n, min: (n * 0.75) ** 2 * (nota ? 0 : 1) }; } return m;
  }
  praia(x, z, r, sorte, quem) { let m = null; for (const p of this.praias) { if (p.dono && p.dono !== quem) continue; const d = Math.hypot(p.x - x, p.z - z); if (d > r) continue; const n = d * (0.7 + sorte() * 0.6); if (!m || n < m.n) m = { p, n }; } return m?.p ?? null; }
  /** segmento livre de terra (ou, para `terra`, livre de obstáculos) */
  reta(ax, az, bx, bz, max = -0.5) { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 1.5); for (let i = 1; i < n; i++) if (alturaEm(ax + (bx - ax) * i / n, az + (bz - az) * i / n) > max) return false; return true; }
  /** A* na grade; terra custa caro para crocodilos e é proibida para peixes */
  rota(ax, az, bx, bz, peixe = false) {
    const s = i_(az) * N + i_(ax), t = i_(bz) * N + i_(bx), lim = peixe === true ? -1.6 : peixe ? 40 : 9; if (s === t) return [{ x: bx, z: bz }]; const g = (this._g ??= new Float32Array(N * N)).fill(1e9), de = (this._d ??= new Int32Array(N * N)).fill(-1), H = []; const tx = t % N, ty = (t / N) | 0, h = (k) => Math.hypot(k % N - tx, ((k / N) | 0) - ty);
    const push = (k, f) => { H.push([f, k]); let i = H.length - 1; while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } }, pop = () => { const r = H[0], u = H.pop(); if (H.length) { H[0] = u; let i = 0; for (;;) { let m = i, a = 2 * i + 1, b = a + 1; if (a < H.length && H[a][0] < H[m][0]) m = a; if (b < H.length && H[b][0] < H[m][0]) m = b; if (m === i) break; [H[m], H[i]] = [H[i], H[m]]; i = m; } } return r; };
    g[s] = 0; push(s, h(s)); let it = 0, ok = false; while (H.length && it++ < 9000) { const [, k] = pop(); if (k === t) { ok = true; break; } const x = k % N, y = (k / N) | 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const u = x + a, v = y + b; if (u < 0 || v < 0 || u >= N || v >= N) continue; const q = v * N + u, al = this.alt[q]; if (al > lim && q !== t) continue; let c = a && b ? 1.42 : 1; if (this.pedra[q]) c *= 4; if (peixe === 'onca') { c *= al < -0.5 ? 7 : al < 0.1 ? 2 : 1; if (this.pedra[q]) c *= 2; } else if (al > -0.55) c *= al > 1.6 ? 9 : 4.5; const n = g[k] + c; if (n < g[q]) { g[q] = n; de[q] = k; push(q, n + h(q)); } } }
    if (!ok) return null; const p = []; for (let k = t; k !== s && k >= 0; k = de[k]) p.push({ x: c_(k % N), z: c_((k / N) | 0) }); p.reverse(); if (p.length) p[p.length - 1] = { x: bx, z: bz };
    // encurta os trechos em linha reta
    const o = []; let a = { x: ax, z: az }, i = 0; while (i < p.length) { let j = Math.min(p.length - 1, i + 10); while (j > i && !(peixe === 'onca' ? this.seco(a.x, a.z, p[j].x, p[j].z) : this.reta(a.x, a.z, p[j].x, p[j].z, peixe ? -1.5 : -0.45))) j--; o.push(p[j]); a = p[j]; i = j + 1; } return o;
  }
}
