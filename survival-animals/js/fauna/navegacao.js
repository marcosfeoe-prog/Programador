// Navegação dos animais: grade de 3 m com profundidade, corpos d'água ligados, rotas (A*), poços fundos e pontos de banho de sol.
import { alturaEm, margemEm, praiaEm, mataEm, marEm, savanaEm, serraEm, vulcanicoEm, litoralEm, mangueEm, LIM, TERRA } from '../mundo/relevo.js';
import { colide } from '../mundo/colisao.js';
import { clamp, sorteador } from '../nucleo/util.js';

const C = 3, N = (LIM.x1 - LIM.x0 + 6) / 3, NL = 252, XA = LIM.x0 - 3, ZA = LIM.z0 - 3, i_ = (x) => clamp(Math.floor((x - XA) / C), 0, N - 1), j_ = (z) => clamp(Math.floor((z - ZA) / C), 0, NL - 1), c_ = (i) => i * C + XA + C / 2, l_ = (j) => j * C + ZA + C / 2, TT = N * NL, emp = { x: 0, z: 0 };
export const TERRITORIOS = [
  { nome: 'Poço da Ilha', x: 14, z: -34, r: 26 }, { nome: 'Remanso do Leste', x: 90, z: 16, r: 25, dom: 44 }, { nome: 'Lagoa Grande', x: -104, z: -70, r: 28 }, { nome: 'Volta do Rio', x: -78, z: 82, r: 27 }, { nome: 'Lagoa dos Ipês', x: 84, z: 96, r: 25 }, { nome: 'Lagoa Escondida', x: -34, z: -122, r: 17 },
  { nome: 'Baía do Norte', x: 24, z: -196, r: 24 }, { nome: 'Lagoa do Sul', x: -8, z: 196, r: 26 }, { nome: 'Vereda dos Buritis', x: -204, z: -62, r: 25 }, { nome: 'Rio Vermelho', x: -192, z: 74, r: 27 }, { nome: 'Baía dos Mangues', x: 204, z: 34, r: 31 }, { nome: 'Canal do Caranguejo', x: 198, z: -118, r: 25 }, { nome: 'Boca do Estuário', x: 206, z: 150, r: 26 }, { nome: 'Lagoa do Poente', x: -203, z: 173, r: 20 },
  // Amazônia
  { nome: 'Lago do Igapó', x: -206, z: -276, r: 26 }, { nome: 'Lago das Vitórias', x: 96, z: -270, r: 25 }, { nome: 'Lago do Boto', x: -88, z: -356, r: 25 }, { nome: 'Encontro das Águas', x: 252, z: -326, r: 27 }, { nome: 'Rio Negro', x: -330, z: -302, r: 28 },
  // Caatinga
  { nome: 'Açude Velho', x: -172, z: 274, r: 24 }, { nome: 'Açude do Sertão', x: 82, z: 276, r: 25 }, { nome: 'Poço da Pedra', x: -336, z: 348, r: 20 }, { nome: 'Tanque do Lajedo', x: 172, z: 354, r: 20 },
  // Litoral e Cerrado do oeste
  { nome: 'Lagoa Azul', x: 296, z: -204, r: 21 }, { nome: 'Lagoa das Dunas', x: 299, z: 196, r: 22 }, { nome: 'Vereda Comprida', x: -346, z: -96, r: 25 }, { nome: 'Vereda do Tamanduá', x: -332, z: 176, r: 23 },
  // Terras de Gargantula, Serra das Araucárias e mar
  { nome: 'Lagoa Fervente', x: 592, z: -74, r: 21 }, { nome: 'Lago do Pinhão', x: 500, z: 316, r: 27 }, { nome: 'Lagoa da Geada', x: 612, z: 314, r: 30 }, { nome: 'Olho-d’Água', x: 430, z: 340, r: 17 }, { nome: 'Recife dos Corais', x: 520, z: 34, r: 58, mar: true }, { nome: 'Fossa do Amarelo', x: 792, z: 118, r: 80, mar: true },
  // Savana: águas dos leões, sem crocodilos
  { nome: 'Poço dos Leões', x: -500, z: 112, r: 25, savana: true }, { nome: 'Lagoa das Acácias', x: -566, z: -186, r: 26, savana: true }, { nome: 'Bebedouro do Baobá', x: -600, z: 214, r: 21, savana: true }, { nome: 'Poça das Gazelas', x: -462, z: -232, r: 17, savana: true },
  // a planície abissal, a mais de 1.000 m
  { nome: 'Abismo do Amarelo', x: 1134, z: 36, r: 62, mar: true },
];

/** lista de células com busca por vizinhança (baldes de 36 m) */
class Pontos {
  constructor(L) { this.L = L; this.g = new Map(); for (const _ of this.monta()); }
  *monta() { let n = 0; for (const k of this.L) { if (!(++n & 2047)) yield; const q = Math.floor(c_(k % N) / 36) * 1024 + Math.floor(l_((k / N) | 0) / 36); (this.g.get(q) ?? this.g.set(q, []).get(q)).push(k); } }
  get length() { return this.L.length; }
  qualquer(sorte) { return this.L.length ? this.L[Math.floor(sorte() * this.L.length)] : -1; }
  /** sorteia uma célula dentro do círculo; -1 se não houver */
  perto(sorte, x, z, r, ok = null) { let m = -1, n = 0; const R = r * r; for (let a = Math.floor((x - r) / 36); a <= Math.floor((x + r) / 36); a++) for (let b = Math.floor((z - r) / 36); b <= Math.floor((z + r) / 36); b++) { const L = this.g.get(a * 1024 + b); if (!L) continue; for (const k of L) { const u = c_(k % N) - x, v = l_((k / N) | 0) - z; if (u * u + v * v < R && (!ok || ok(k)) && sorte() * ++n < 1) m = k; } } return m; }
}

export class Navegacao {
  constructor() {
    this.alt0 = new Float32Array(TT); this.alt = new Float32Array(TT); this.corpo = new Int16Array(TT); this.pedra = new Uint8Array(TT); this.leoes = new Uint8Array(TT); /* células da Savana: nenhum crocodilo mora ali */ this.lobos = new Uint8Array(TT); /* células da Serra: terra das alcateias */ this.ehMar = new Uint8Array(TT); const r = sorteador(77);
    for (let j = 0; j < NL; j++) for (let i = 0; i < N; i++) { const x = c_(i), z = l_(j), k = j * N + i; const h = this.alt0[k] = Math.max(alturaEm(x, z), 0.5 * (alturaEm(x + 1, z) + alturaEm(x - 1, z)), 0.5 * (alturaEm(x, z + 1) + alturaEm(x, z - 1))) - TERRA.dy; if (x < -340 && savanaEm(x, z) > 0.3) this.leoes[k] = 1; if (x > 300 && serraEm(x, z) > 0.4) this.lobos[k] = 1; if (marEm(x, z) > 0.5) this.ehMar[k] = margemEm(x, z) < -26 ? 2 : 1; if (h > -1.6 && colide(x, z, 0.7, h + TERRA.dy, h + TERRA.dy + 0.6, emp)) this.pedra[k] = 1; else if (h > 1.5 && Math.max(Math.abs(alturaEm(x + 1, z) - alturaEm(x - 1, z)), Math.abs(alturaEm(x, z + 1) - alturaEm(x, z - 1))) > 2.8) this.pedra[k] = 1; /* paredão */ }
    this.listas();
    // mata fechada em terra firme: morada das onças
    { const L = []; for (let k = 0; k < TT; k += 1) if (this.alt[k] > 0.55 && this.alt[k] < 16 && !this.pedra[k] && mataEm(c_(k % N), l_((k / N) | 0)) > 0.42) L.push(k); this.matas = new Pontos(L); }
    // chão firme e aberto: morada de leões (Savana) e onças-pardas (Cerrado, Caatinga e Serra)
    { const L = []; for (let k = 0; k < TT; k++) if (this.alt[k] > 0.6 && this.alt[k] < 14 && !this.pedra[k]) { const x = c_(k % N), z = l_((k / N) | 0); if (margemEm(x, z) > 3.5 && vulcanicoEm(x, z) + litoralEm(x, z) + mangueEm(x, z) < 0.3) L.push(k); } this.secos = new Pontos(L); }
    // praias boas para tomar sol: baixas, pouco inclinadas, livres e perto da água
    this.praias = []; this.praiasL = []; /* as da Savana são dos leões */ for (let t = 0; t < 120000 && this.praias.length < 1200; t++) {
      const x = LIM.x0 + 8 + r() * (LIM.x1 - LIM.x0 - 16), z = LIM.z0 + 8 + r() * (LIM.z1 - LIM.z0 - 16), mg = margemEm(x, z); if (mg < 2.4 || mg > 6.5) continue; const L = savanaEm(x, z) > 0.3 ? this.praiasL : this.praias; const h = alturaEm(x, z); if (h < 0.32 || h > 1.0 || praiaEm(x, z) < 0.25) continue;
      const gx = margemEm(x + 2, z) - margemEm(x - 2, z), gz = margemEm(x, z + 2) - margemEm(x, z - 2), l = Math.hypot(gx, gz); if (l < 0.8) continue; const ag = [x - gx / l * 9, z - gz / l * 9]; if (alturaEm(ag[0], ag[1]) > (this.ehMar[j_(ag[1]) * N + i_(ag[0])] ? -0.5 : -0.9)) continue; if (colide(x, z, 1.5, h, h + 0.8, emp) || L.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 14)) continue;
      const lado = r() < 0.5 ? 1 : -1, ru = Math.atan2(gx, gz) + lado * (0.6 + r() * 0.8); let livre = true; for (let d = -2.6; d <= 2.6; d += 0.65) if (colide(x + Math.sin(ru) * d, z + Math.cos(ru) * d, 0.5, h - 0.2, h + 0.7, emp)) livre = false; if (livre) L.push({ x, z, rumo: ru, ax: ag[0], az: ag[1], dono: null });
    }
  }
  /** (re)faz o que depende do nível da água: na seca, lagoas rasas e corixos deixam de ser caminho */
  listas() { for (const _ of this.#refaz()); }
  /** o mesmo trabalho em fatias, para não travar nenhum quadro */
  *#refaz() {
    const A = this.alt, dy = (this.dy = TERRA.dy), C2 = (this.corpo2 ??= new Int16Array(TT)); for (let k = 0; k < TT; k++) { A[k] = this.alt0[k] + dy; if ((k & 16383) === 16383) yield; }
    // corpos d'água com fundura para o peixe
    C2.fill(-1); let id = 0, q = 0; const tam = []; for (let s = 0; s < TT; s++) { if ((s & 8191) === 8191) yield; if (A[s] > -1.75 || C2[s] >= 0) continue; const f = [s]; C2[s] = id; let n = 0; while (f.length) { if (!(++q & 4095)) yield; const k = f.pop(); n++; const x = k % N, y = (k / N) | 0; if (x > 0 && A[k - 1] <= -1.75 && C2[k - 1] < 0) { C2[k - 1] = id; f.push(k - 1); } if (x < N - 1 && A[k + 1] <= -1.75 && C2[k + 1] < 0) { C2[k + 1] = id; f.push(k + 1); } if (y > 0 && A[k - N] <= -1.75 && C2[k - N] < 0) { C2[k - N] = id; f.push(k - N); } if (y < NL - 1 && A[k + N] <= -1.75 && C2[k + N] < 0) { C2[k + N] = id; f.push(k + N); } } tam.push(n); id++; }
    const F = [], M = [], L = []; for (let k = 0; k < TT; k++) if ((k & 16383) === 16383) yield; else if (this.ehMar[k]) { if (A[k] < -2.6) M.push(k); } else if (A[k] < -2.3 && tam[C2[k]] > 14 && !this.leoes[k]) F.push(k); const fz = function* (L) { const p = Object.create(Pontos.prototype); p.L = L; p.g = new Map(); yield* p.monta(); return p; }, fu = yield* fz(F), ma = yield* fz(M);
    // toda água em que um crocodilo consegue nadar e mergulhar: lagoas rasas, braços de rio, igarapés e a beira do mar também são lar
    for (let j = 1; j < NL - 1; j++) { if (!(j & 15)) yield; for (let i = 1; i < N - 1; i++) { const k = j * N + i; if (this.ehMar[k] < 2 && !this.leoes[k] && A[k] < -0.95 && A[k - 1] < -0.7 && A[k + 1] < -0.7 && A[k - N] < -0.7 && A[k + N] < -0.7 && !this.pedra[k]) L.push(k); } } const ag = yield* fz(L); this.corpo2 = this.corpo; this.corpo = C2; this.tam = tam; this.fundos = fu; this.mares = ma; this.aguas = ag;
  }
  /** chamado quando o nível da água muda devagar; só refaz as listas de vez em quando */
  nivel() { if (this.obra || Math.abs(TERRA.dy - this.dy) <= 0.22) return false; this.obra = this.#refaz(); return true; }
  /** adianta a obra em andamento por alguns milésimos */
  trabalha(ms = 1.5) { if (!this.obra) return; const t = performance.now(); do if (this.obra.next().done) { this.obra = null; return; } while (performance.now() - t < ms); }
  pos(k) { return { x: c_(k % N), z: l_((k / N) | 0) }; }
  prof(x, z) { return -alturaEm(x, z); }
  corpoEm(x, z) { return this.corpo[j_(z) * N + i_(x)]; }
  /** ponto fundo aleatório, opcionalmente dentro de um círculo ou no mesmo corpo d'água */
  fundo(sorte, { x, z, r, corpo } = {}) { const F = this.fundos, ok = corpo !== undefined && corpo >= 0 ? (k) => this.corpo[k] === corpo : null; let k = -1; if (r) { k = F.perto(sorte, x, z, r, ok); if (k < 0) k = F.perto(sorte, x, z, r * 1.7, ok); } else for (let t = 0; t < 60 && k < 0; t++) { const q = F.qualquer(sorte); if (q >= 0 && (!ok || ok(q))) k = q; } return k < 0 ? null : this.#solta(k, sorte, 2); }
  #solta(k, sorte, d) { return { x: c_(k % N) + (sorte() - 0.5) * d, z: l_((k / N) | 0) + (sorte() - 0.5) * d }; }
  /** ponto do mar com fundura mínima, opcionalmente dentro de um círculo */
  mar(sorte, { x, z, r, prof = 2.6 } = {}) { const ok = prof > 2.6 ? (k) => this.alt[k] < -prof : null; let k = -1; if (r) { k = this.mares.perto(sorte, x, z, r, ok); if (k < 0) k = this.mares.perto(sorte, x, z, r * 1.7, ok); } else for (let t = 0; t < 60 && k < 0; t++) { const q = this.mares.qualquer(sorte); if (q >= 0 && (!ok || ok(q))) k = q; } return k < 0 ? null : this.#solta(k, sorte, 2); }
  /** ponto de água para nadar dentro de um círculo; vale para águas rasas onde não há poço fundo */
  agua(sorte, { x, z, r } = {}) { const A = this.aguas; let k = r ? A.perto(sorte, x, z, r) : A.qualquer(sorte); if (k < 0 && r) k = A.perto(sorte, x, z, r * 1.7); return k < 0 ? null : this.#solta(k, sorte, 1.6); }
  /** ponto de mata dentro de um círculo */
  mato(sorte, { x, z, r = 60 } = {}) { let k = this.matas.perto(sorte, x, z, r); if (k < 0) k = this.matas.perto(sorte, x, z, r * 1.8); return k < 0 ? null : this.#solta(k, sorte, 2); }
  /** ponto de chão firme e aberto dentro de um círculo */
  chao(sorte, { x, z, r = 60 } = {}, ok = null) { let k = this.secos.perto(sorte, x, z, r, ok); if (k < 0) k = this.secos.perto(sorte, x, z, r * 1.8, ok); return k < 0 ? null : this.#solta(k, sorte, 2); }
  naSerra(x, z) { return !!this.lobos[j_(z) * N + i_(x)]; }
  naSavana(x, z) { return !!this.leoes[j_(z) * N + i_(x)]; }
  /** linha reta livre de água funda e de troncos, para quem anda por terra */
  seco(ax, az, bx, bz) { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 1.4); for (let i = 1; i < n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; if (alturaEm(x, z) < -0.42 || this.pedra[j_(z) * N + i_(x)]) return false; } return true; }
  /** o ponto de água mais afastado dos lares já ocupados; `base` limita a busca a um círculo e `nota` dá preferências */
  lar(sorte, lares, base = null, nota = null) {
    let m = null; const passo = base ? 1 : 3; for (let i = Math.floor(sorte() * passo); i < this.aguas.length; i += passo) { const k = this.aguas.L[i], x = c_(k % N), z = l_((k / N) | 0); if (base && (x - base.x) ** 2 + (z - base.z) ** 2 > base.r ** 2) continue; let n = 6400; for (const q of lares) { const d = ((q.x - x) ** 2 + (q.z - z) ** 2) * (q.peso ?? 1); if (d < n) n = d; if (m && n < m.min) break; } n = Math.sqrt(n) * (0.88 + 0.24 * sorte()); if (nota) n += nota(x, z, this.alt[k]); if (!m || n > m.n) m = { x, z, n, min: (n * 0.75) ** 2 * (nota ? 0 : 1) }; } return m;
  }
  praia(x, z, r, sorte, quem, leao = false) { let m = null; for (const p of leao ? this.praiasL : this.praias) { if (p.dono && p.dono !== quem) continue; const d = Math.hypot(p.x - x, p.z - z); if (d > r) continue; const n = d * (0.7 + sorte() * 0.6); if (!m || n < m.n) m = { p, n }; } return m?.p ?? null; }
  /** segmento livre de terra (ou, para `terra`, livre de obstáculos) */
  reta(ax, az, bx, bz, max = -0.5) { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 1.5); for (let i = 1; i < n; i++) if (alturaEm(ax + (bx - ax) * i / n, az + (bz - az) * i / n) > max) return false; return true; }
  /** A* na grade; terra custa caro para crocodilos e é proibida para peixes */
  rota(ax, az, bx, bz, peixe = false) {
    const s = j_(az) * N + i_(ax), t = j_(bz) * N + i_(bx), lim = peixe === true ? -1.6 : peixe ? 40 : 9; if (s === t) return [{ x: bx, z: bz }]; const g = (this._g ??= new Float32Array(TT)).fill(1e9), de = (this._d ??= new Int32Array(TT)).fill(-1), H = []; const tx = t % N, ty = (t / N) | 0, h = (k) => Math.hypot(k % N - tx, ((k / N) | 0) - ty);
    const push = (k, f) => { H.push([f, k]); let i = H.length - 1; while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } }, pop = () => { const r = H[0], u = H.pop(); if (H.length) { H[0] = u; let i = 0; for (;;) { let m = i, a = 2 * i + 1, b = a + 1; if (a < H.length && H[a][0] < H[m][0]) m = a; if (b < H.length && H[b][0] < H[m][0]) m = b; if (m === i) break; [H[m], H[i]] = [H[i], H[m]]; i = m; } } return r; };
    g[s] = 0; push(s, h(s)); let it = 0, ok = false; while (H.length && it++ < 9000) { const [, k] = pop(); if (k === t) { ok = true; break; } const x = k % N, y = (k / N) | 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const u = x + a, v = y + b; if (u < 0 || v < 0 || u >= N || v >= NL) continue; const q = v * N + u, al = this.alt[q]; if (al > lim && q !== t) continue; let c = a && b ? 1.42 : 1; if (this.pedra[q]) c *= 4; if (peixe === 'onca') { c *= al < -0.5 ? 7 : al < 0.1 ? 2 : 1; if (this.pedra[q]) c *= 2; } else if (al > -0.55) c *= al > 1.6 ? 9 : 4.5; const n = g[k] + c; if (n < g[q]) { g[q] = n; de[q] = k; push(q, n + h(q)); } } }
    if (!ok) return null; const p = []; for (let k = t; k !== s && k >= 0; k = de[k]) p.push({ x: c_(k % N), z: l_((k / N) | 0) }); p.reverse(); if (p.length) p[p.length - 1] = { x: bx, z: bz };
    // encurta os trechos em linha reta
    const o = []; let a = { x: ax, z: az }, i = 0; while (i < p.length) { let j = Math.min(p.length - 1, i + 10); while (j > i && !(peixe === 'onca' ? this.seco(a.x, a.z, p[j].x, p[j].z) : this.reta(a.x, a.z, p[j].x, p[j].z, peixe ? -1.5 : -0.45))) j--; o.push(p[j]); a = p[j]; i = j + 1; } return o;
  }
}
