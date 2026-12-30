// Manadas: gazelas na Savana (caça dos leões) e veados-campeiros no Cerrado (caça da onça-parda) e na Serra (caça dos lobos). Não há modelo pronto para elas:
// o corpo é uma malha contínua montada aqui, com pernas, pescoço e cabeça que se movem no shader, e todas saem em um desenho por espécie.
// Vivem em grupo: pastam, andam até outro capinzal, bebem, põem sentinela, percebem o caçador conforme ele se esconde e fogem juntas,
// em zigue-zague e aos saltos. O filhote é o mais lento. Abatidas, viram carcaça, que pode ser comida, arrastada ou levada na boca.
import * as THREE from 'three';
import { clamp, lerp, suave, amortece, anguloCurto, PI2 } from '../nucleo/util.js';
import { alturaEm, margemEm, cerradoEm, savanaEm, serraEm } from '../mundo/relevo.js';
import { atmosfera, U } from '../graficos/atmosfera.js';
import { colide } from '../mundo/colisao.js';
import { lin } from './miudos.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z), emp = { x: 0, z: 0 }, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = v3(0, 0, 0), _s = v3(1, 1, 1), _c = new THREE.Color(), _v = v3(0, 0, 0);
export const TIPOS = {
  gazela: { nome: 'Gazela', bioma: savanaEm, comprimento: 1.25, massa: 9, vida: 52, carne: 5, corre: 9.3, max: 54, cores: ['#a8713a', '#c89a62', '#efe6d4', '#33231a', '#2a221d'], casa: [[-520, 60, 50], [-590, -60, 60], [-492, 214, 45], [-560, -240, 50], [-600, 300, 60], [-540, 140, 60]], n: 9 },
  veado: { nome: 'Veado-campeiro', bioma: (x, z) => Math.max(cerradoEm(x, z), serraEm(x, z)), comprimento: 1.2, massa: 8, vida: 46, carne: 4, corre: 9.0, max: 48, cores: ['#8a5430', '#a97545', '#e6d6b8', '#6b4027', '#8d7452'], casa: [[-300, 60, 60], [470, 290, 50], [-280, -120, 60], [570, 330, 50], [-250, 180, 60], [420, 350, 45], [-340, 90, 50], [-200, -30, 50]], n: 6 },
};

/** malha contínua: anéis elípticos ao longo de um caminho (z para a frente), com cor por altura do anel */
class Malha {
  constructor() { this.p = []; this.c = []; this.a = []; this.i = []; }
  /** `S` = [x, y, z, rx, ry, parte]; `cor(t, cima, i)` devolve a cor do ponto */
  tubo(S, k, cor) {
    const b = this.p.length / 3; S.forEach((s, j) => { const a = S[Math.max(0, j - 1)], d = S[Math.min(S.length - 1, j + 1)], t = v3(d[0] - a[0], d[1] - a[1], d[2] - a[2]).normalize(), X = v3(1, 0, 0).addScaledVector(t, -t.x).normalize(), Y = t.clone().cross(X); if (Math.abs(t.y) < 0.75 && Y.y < 0) Y.negate(); for (let i = 0; i < k; i++) { const u = i / k * PI2, cx = Math.cos(u), sy = Math.sin(u); this.p.push(s[0] + X.x * cx * s[3] + Y.x * sy * s[4], s[1] + X.y * cx * s[3] + Y.y * sy * s[4], s[2] + X.z * cx * s[3] + Y.z * sy * s[4]); this.c.push(...cor(j / (S.length - 1), sy, j)); this.a.push(s[5]); } });
    for (let j = 0; j < S.length - 1; j++) for (let i = 0; i < k; i++) { const A = b + j * k + i, B = b + j * k + (i + 1) % k, C = A + k, D = B + k; this.i.push(A, B, C, B, D, C); } return this;
  }
  fecha() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(this.a, 1)); g.setIndex(this.i); g.computeVertexNormals(); return g; }
}
/** partes: 0 tronco, 1–4 pernas (frente E, D; trás E, D), 5+peso pescoço, 6 cabeça, 7 chifres, 8 cauda */
function corpo(id) {
  const T = TIPOS[id], [dorso, lado, ventre, faixa, chifre] = T.cores.map(lin), M = new Malha(), mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * clamp(t, 0, 1)), gz = id === 'gazela', casco = lin('#1d1712'), nariz = lin('#1a1411');
  const pelo = (s) => { let c = mix(lado, dorso, (s - 0.25) / 0.5); if (gz) c = mix(c, faixa, 1 - Math.abs(s + 0.18) / 0.17); return mix(c, ventre, (-0.30 - s) / 0.12); };
  M.tubo([[0, 0.735, -0.565, 0.012, 0.012, 0], [0, 0.735, -0.545, 0.075, 0.085, 0], [0, 0.715, -0.48, 0.120, 0.145, 0], [0, 0.695, -0.37, 0.140, 0.168, 0], [0, 0.675, -0.20, 0.140, 0.165, 0], [0, 0.660, -0.02, 0.148, 0.178, 0], [0, 0.668, 0.16, 0.142, 0.188, 0], [0, 0.695, 0.29, 0.120, 0.172, 0], [0, 0.755, 0.385, 0.084, 0.130, 5.05], [0, 0.835, 0.455, 0.062, 0.094, 5.3], [0, 0.935, 0.515, 0.050, 0.070, 5.65], [0, 1.030, 0.560, 0.046, 0.061, 5.9], [0, 1.090, 0.600, 0.050, 0.060, 6], [0, 1.108, 0.650, 0.056, 0.060, 6], [0, 1.090, 0.705, 0.047, 0.051, 6], [0, 1.055, 0.770, 0.031, 0.036, 6], [0, 1.026, 0.825, 0.025, 0.027, 6], [0, 1.012, 0.850, 0.017, 0.018, 6], [0, 1.008, 0.858, 0.003, 0.003, 6]], 12,
    (t, s, j) => (j < 2 ? ventre : j < 8 ? pelo(s) : j < 12 ? mix(mix(lado, dorso, (s + 0.2) / 0.6), ventre, (-0.55 - s) / 0.2) : j > 16 ? nariz : s > 0.55 ? mix(dorso, faixa, j > 13 ? 0.5 : 0) : s < -0.5 ? ventre : gz && s > -0.15 && s < 0.4 && j > 13 ? mix(lado, faixa, 0.75) : mix(lado, ventre, 0.25)));
  const perna = (x, id_, tras) => { const L = tras ? [[x * 0.80, 0.735, -0.400, 0.035, 0.050], [x * 0.98, 0.660, -0.395, 0.066, 0.100], [x * 1.05, 0.555, -0.360, 0.052, 0.078], [x, 0.455, -0.375, 0.033, 0.046], [x * 0.97, 0.345, -0.445, 0.020, 0.027], [x * 0.97, 0.315, -0.448, 0.017, 0.023], [x * 0.97, 0.190, -0.432, 0.0125, 0.0145], [x * 0.97, 0.085, -0.418, 0.0145, 0.0175], [x * 0.97, 0.040, -0.398, 0.0145, 0.020], [x * 0.97, 0.004, -0.385, 0.018, 0.027]] : [[x * 0.72, 0.720, 0.270, 0.035, 0.050], [x * 0.90, 0.620, 0.275, 0.050, 0.074], [x * 0.95, 0.520, 0.262, 0.034, 0.048], [x * 0.95, 0.420, 0.272, 0.022, 0.028], [x * 0.95, 0.335, 0.284, 0.0205, 0.023], [x * 0.95, 0.300, 0.283, 0.0165, 0.018], [x * 0.95, 0.180, 0.280, 0.0120, 0.0135], [x * 0.95, 0.085, 0.284, 0.0145, 0.0170], [x * 0.95, 0.040, 0.300, 0.0145, 0.020], [x * 0.95, 0.004, 0.312, 0.018, 0.027]]; M.tubo(L.map((q) => [...q, id_]), 7, (t, s, j) => (j > 8 ? casco : j === 8 ? mix(casco, lado, 0.4) : j < 2 ? mix(lado, dorso, 0.2) : mix(lado, ventre, 0.15 + 0.05 * j))); };
  perna(0.098, 1, false); perna(-0.098, 2, false); perna(0.104, 3, true); perna(-0.104, 4, true);
  for (const s of [1, -1]) { // orelhas, olhos e chifres
    M.tubo([[s * 0.036, 1.128, 0.612, 0.010, 0.010, 6], [s * 0.066, 1.170, 0.590, 0.026, 0.009, 6], [s * 0.094, 1.210, 0.568, 0.022, 0.007, 6], [s * 0.116, 1.244, 0.552, 0.003, 0.002, 6]], 6, (t, q) => (q > 0.2 ? mix(lado, dorso, 0.4) : mix(ventre, faixa, 0.2))); M.tubo([[s * 0.040, 1.103, 0.690, 0.002, 0.002, 6], [s * 0.046, 1.102, 0.690, 0.013, 0.012, 6], [s * 0.053, 1.101, 0.691, 0.010, 0.009, 6], [s * 0.056, 1.101, 0.691, 0.001, 0.001, 6]], 6, () => lin('#0b0806'));
    if (gz) M.tubo([[s * 0.022, 1.140, 0.655, 0.0135, 0.0135, 7], [s * 0.028, 1.205, 0.632, 0.0130, 0.0130, 7], [s * 0.040, 1.275, 0.592, 0.0110, 0.0110, 7], [s * 0.050, 1.340, 0.556, 0.0090, 0.0090, 7], [s * 0.052, 1.398, 0.545, 0.0065, 0.0065, 7], [s * 0.048, 1.440, 0.556, 0.0015, 0.0015, 7]], 6, (t, q, j) => mix(chifre, [0, 0, 0], j % 2 ? 0.45 : 0)); else { M.tubo([[s * 0.022, 1.145, 0.640, 0.0090, 0.0090, 7], [s * 0.050, 1.220, 0.605, 0.0080, 0.0080, 7], [s * 0.082, 1.310, 0.600, 0.0070, 0.0070, 7], [s * 0.088, 1.390, 0.640, 0.0015, 0.0015, 7]], 5, () => chifre); M.tubo([[s * 0.042, 1.200, 0.612, 0.0060, 0.0060, 7], [s * 0.054, 1.240, 0.670, 0.0050, 0.0050, 7], [s * 0.056, 1.290, 0.690, 0.0012, 0.0012, 7]], 5, () => chifre); M.tubo([[s * 0.080, 1.300, 0.600, 0.0055, 0.0055, 7], [s * 0.098, 1.360, 0.560, 0.0045, 0.0045, 7], [s * 0.100, 1.410, 0.545, 0.0012, 0.0012, 7]], 5, () => chifre); }
  }
  M.tubo([[0, 0.775, -0.535, 0.016, 0.014, 8], [0, 0.720, -0.585, 0.020, 0.014, 8], [0, 0.640, -0.600, 0.018, 0.010, 8], [0, 0.590, -0.598, 0.003, 0.002, 8]], 6, (t, q) => (gz ? faixa : q > 0 ? dorso : ventre)); return M.fecha();
}
/** movimento de cada parte; iP = fase, amplitude do passo, pasto (cabeça no chão), chifres; iR = cauda, dobra das pernas */
const GLSL = /* glsl */`
attribute float aA; attribute vec4 iP; attribute vec2 iR; uniform float uTempo;
void gira(inout vec3 p, inout vec3 n, vec2 pv, float a){ float c = cos(a), s = sin(a); vec2 d = p.yz - pv; p.yz = pv + vec2(d.x * c - d.y * s, d.x * s + d.y * c); n.yz = vec2(n.y * c - n.z * s, n.y * s + n.z * c); }
void anima(inout vec3 p, inout vec3 n){
  float id = floor(aA + 0.001), w = aA - id, gal = smoothstep(0.45, 0.85, iP.y);
  if (id > 0.5 && id < 4.5) { bool fr = id < 2.5; float d = mod(id, 2.0), of = mix(fr ? d * 3.1416 : 1.5708 + d * 3.1416, (fr ? 0.0 : 2.7) + d * 0.55, gal), f = iP.x + of, s = sin(f), up = max(0.0, -cos(f));
    float joelho = fr ? 0.335 : 0.345, zj = fr ? 0.284 : -0.445, dob = iP.y * up * (fr ? 2.0 : 1.35) + iR.y * (fr ? 1.5 : 1.1); if (p.y < joelho + 0.03) gira(p, n, vec2(joelho, zj), (fr ? 1.0 : -0.75) * dob * smoothstep(joelho + 0.03, joelho - 0.05, p.y));
    gira(p, n, vec2(0.66, fr ? 0.275 : -0.385), (s * iP.y * (fr ? 0.80 : 0.86) + dob * (fr ? -0.42 : 0.30)) * smoothstep(0.76, 0.58, p.y)); }
  else if (id > 4.5 && id < 7.5) { float g = iP.z, q = id < 5.5 ? w : 1.0; if (id > 6.5) p = mix(vec3(0.0, 1.13, 0.65), p, iP.w); if (id > 5.5) gira(p, n, vec2(1.05, 0.58), -0.95 * g + 0.10 * sin(iP.x) * iP.y);
    vec2 pv = vec2(0.72, 0.33); p.yz = pv + (p.yz - pv) * (1.0 + 0.30 * g * q); gira(p, n, pv, (2.05 * g + 0.10 * sin(iP.x + 0.6) * iP.y + 0.26 * gal) * smoothstep(0.0, 0.75, q)); }
  else if (id > 7.5) gira(p, n, vec2(0.775, -0.535), iR.x + 0.35 * sin(uTempo * 7.0 + iP.x * 3.0) * step(0.5, fract(uTempo * 0.23 + iP.w * 0.37 + iR.x)) ); }
`;

let serie = 0;
/** corpo sem ossos: a carcaça cai de lado e pode ser puxada, arrastada ou levada na boca */
class Carcaca {
  constructor(b) { this.b = b; this.p = [0, 1, 2, 3].map(() => v3(0, 0, 0)); this.ant = this.p.map((q) => q.clone()); this.pino = null; this.enc = 1; this.quieto = 0; this.escreve(); }
  escreve() { const T = this.b.anim.tresPontos; [T.quadril, T.meio, T.peito, T.cabeca].forEach((q, i) => { this.p[i].copy(q); this.ant[i].copy(q); }); }
  perto() { return 2; }
  puxa(x, y, z, dx, dy, dz, f) { const b = this.b; b.tr = Math.min(0.5, (b.tr ?? 0) + 0.06 * f); b.e.x += dx * 0.012 * f; b.e.z += dz * 0.012 * f; b.e.rumo += 0.02 * f * (Math.random() - 0.5); }
  passo(dt) { const b = this.b, e = b.e, P = this.pino; if (!P) return; const q = this.p[P.i ?? 2] ?? this.p[2], k = Math.min(1, dt * 14); e.x += (P.x - q.x) * k; e.z += (P.z - q.z) * k; b.alto = Math.max(0, P.y - alturaEm(e.x, e.z) - 0.12); b.pontosAt(); this.escreve(); }
}
class Animal {
  constructor(M, tipo, g, i) {
    const T = (this.t = TIPOS[tipo]), r = M.f.r; this.M = M; this.tp = tipo; this.tipo = 'bicho'; this.manada = g; this.id = 'm' + ++serie; this.nome = T.nome; this.i = i; this.macho = i === 0 || (tipo === 'gazela' && i === 1); this.filhote = i >= g.n - Math.ceil(g.n / 5) && g.n > 2; this.k = (this.filhote ? 0.62 : this.macho ? 1.06 : 0.96) * (0.96 + r() * 0.08); this.comprimento = T.comprimento * this.k; this.S = this.k; this.massa = T.massa * this.k ** 2; this.corpo = 0.42 * this.k; this.dano = 3; this.larg = 0.14 * this.k; this.espessura = 0.26 * this.k; this.vm = T.corre * (this.filhote ? 0.80 : 0.94 + r() * 0.1);
    this.e = { x: 0, y: 0, z: 0, rumo: r() * PI2, vel: 0, vx: 0, vz: 0, nadar: 0, submerso: 0 }; this.anim = { tresPontos: { cabeca: v3(0, 0, 0), focinho: v3(0, 0, 0), peito: v3(0, 0, 0), meio: v3(0, 0, 0), quadril: v3(0, 0, 0) }, mole: null, desossa: () => { this.anim.mole = new Carcaca(this); } }; this.nasce();
  }
  get S_() { return this.k; }
  nasce() { const g = this.manada, r = this.M.f.r, a = r() * PI2, d = 2 + r() * 7; Object.assign(this.e, { x: g.x + Math.cos(a) * d, z: g.z + Math.sin(a) * d, vel: 0, vx: 0, vz: 0 }); this.vivo = true; this.fora = false; this.naBoca = this.reservado = null; this.hpMax = this.hp = Math.round(this.t.vida * this.k); this.carne = this.carneMax = Math.max(1, Math.round(this.t.carne * this.k)); this.sangra = null; this.tMorto = 0; this.anim.mole = null; this.queda = 0; this.pasto = r(); this.fase = r() * PI2; this.am = 0; this.tP = r() * 4; this.dob = 0; this.pulo = 0; this.alto = 0; this.meta = null; this.tr = 0; this.come_ = 0; this.zig = 0; this.pontosAt(); }
  pontosAt() { const e = this.e, k = this.k, T = this.anim.tresPontos, s = Math.sin(e.rumo), c = Math.cos(e.rumo), q = this.queda, h = e.y + (this.vivo ? 0 : this.alto), y = (a) => h + lerp(a, 0.13, q) * k, g = this.vivo ? this.pasto : 0; T.quadril.set(e.x - s * 0.40 * k, y(0.70), e.z - c * 0.40 * k); T.meio.set(e.x, y(0.67), e.z); T.peito.set(e.x + s * 0.28 * k, y(0.68), e.z + c * 0.28 * k); T.cabeca.set(e.x + s * lerp(0.66, 0.74, g) * k, y(lerp(1.08, 0.18, g)), e.z + c * lerp(0.66, 0.74, g) * k); T.focinho.set(e.x + s * 0.82 * k, y(lerp(1.02, 0.05, g)), e.z + c * 0.82 * k); }
  pontos(o) { const T = this.anim.tresPontos, k = this.k; o.length = 0; o.push([T.cabeca, 0.09 * k, 1.4], [T.peito, 0.18 * k, 1.1], [T.meio, 0.18 * k, 1], [T.quadril, 0.17 * k, 0.9]); return o; }
  /** em multiplayer, o rebanho vive no aparelho do anfitrião */
  get fantoche() { return !!this.manada.fantoche; }
  come(eco = true) { if (this.vivo || this.carne <= 0) return 0; if (this.fantoche && eco) this.M.f.rede?.comeManada(this); this.tMorto = Math.min(this.tMorto, 60); this.carne--; this.come_ = 1 - this.carne / this.carneMax; if (this.carne <= 0) this.fora = true; return 1; }
  some() { this.fora = true; }
  distancia(b) { return Math.hypot(b.e.x - this.e.x, b.e.z - this.e.z); }
  fere(d, de) { if (!this.vivo) return; if (this.fantoche) return this.M.f.rede?.fereManada(this, d, de); this.hp -= d; this.manada.assusta(de, true); this.vm *= 0.94; if (this.hp > 0) return; this.hp = 0; this.vivo = false; this.sangra = null; this.tMorto = 0; this.lado = Math.random() < 0.5 ? 1 : -1; this.anim.desossa(); this.M.f.eventos.presaAbatida?.(this, de); }
}

class Manada {
  constructor(M, tipo, i) { this.M = M; this.tp = tipo; const T = (this.t = TIPOS[tipo]), c = T.casa[(i * (T.casa.length === 6 ? 5 : 3) + (M.f.mundo?.manadas[tipo] ?? 0)) % T.casa.length].map((v, k) => (k < 2 ? v + (M.f.r() - 0.5) * 44 : v)); this.casa = { x: c[0], z: c[1], r: c[2] }; this.n = T.n; this.x = c[0]; this.z = c[1]; this.estado = 'pasta'; this.te = 5 + M.f.r() * 20; this.medo = null; this.tv = 0; this.#lugar(); this.L = Array.from({ length: this.n }, (_, k) => new Animal(M, tipo, this, k)); }
  /** capinzal novo dentro da área da manada: seco, plano e longe de caçadores */
  #lugar() { const f = this.M.f, N = f.nav, ok = (k) => this.t.bioma(...Object.values(N.pos(k))) > 0.6; let m = null; for (let k = 0; k < 5; k++) { const p = N.chao(f.r, this.casa, ok); if (!p) break; const h = alturaEm(p.x, p.z); let n = f.r() * 20 - (h > 4 ? 30 : 0); for (const o of f.oncas) if (o.vivo && !o.fora) n += Math.min(40, Math.hypot(o.e.x - p.x, o.e.z - p.z)); if (!m || n > m.n) m = { ...p, n }; } if (m) { this.x = m.x; this.z = m.z; } }
  assusta(de, ferida = false) { if (!de?.e) return; if (this.estado !== 'foge') for (const b of this.L) b.tr = this.M.f.r() * (ferida ? 0.15 : 0.45); this.estado = 'foge'; this.medo = de; this.te = 6 + this.M.f.r() * 4; }
  /** alguém da manada vê o caçador? Agachado no capim ele chega bem mais perto */
  #vigia() {
    const f = this.M.f; let m = null; const ver = (o, base) => { for (const b of this.L) { if (!b.vivo || b.fora) continue; const d = b.distancia(o), al = base * (b.pasto > 0.5 ? 0.82 : 1); if (d < al && (!m || d / al < m.q)) m = { o, q: d / al, d }; } };
    for (const o of f.oncas) { if (!o.vivo || o.fora || o.fase === 0 || Math.abs(o.e.x - this.x) > 70 || Math.abs(o.e.z - this.z) > 70) continue; const calmo = ['descansa', 'come', 'mastiga', 'rola', 'cuida'].includes(o.estado); ver(o, calmo ? 7 : lerp(25, 6.2, o.furtiva) * (0.75 + 0.25 * Math.min(1, o.R ?? 1))); }
    for (const c of f.crocs) if (c.vivo && !c.imune && c.e.nadar < 0.5 && c.comprimento > 1.4 && Math.abs(c.e.x - this.x) < 50 && Math.abs(c.e.z - this.z) < 50) ver(c, 8 + 2 * c.corpo); return m;
  }
  atualiza(dt) {
    const f = this.M.f, r = f.r; this.te -= dt; if ((this.tv -= dt) < 0) { this.tv = 0.2; const m = this.#vigia(); if (m) { if (m.q < 0.62 || (this.estado === 'alerta' && this.medo === m.o && Math.abs(m.o.e.vel ?? 0) > 3.2)) this.assusta(m.o); else if (this.estado !== 'foge') { if (this.estado !== 'alerta') this.te = 5 + r() * 4; this.estado = 'alerta'; this.medo = m.o; } else { this.te = Math.max(this.te, 2.5); this.medo = m.o; } } }
    if (this.te < 0) { if (this.estado === 'pasta') { this.estado = r() < 0.6 ? 'anda' : 'pasta'; this.te = 25 + r() * 30; if (this.estado === 'anda') this.#lugar(); } else if (this.estado === 'foge') { this.estado = 'alerta'; this.te = 7 + r() * 6; let x = 0, z = 0, n = 0; for (const b of this.L) if (b.vivo && !b.fora) { x += b.e.x; z += b.e.z; n++; } if (n) { this.x = x / n; this.z = z / n; } } else { if (this.estado === 'alerta' && Math.hypot(this.x - this.casa.x, this.z - this.casa.z) > this.casa.r * 1.6) this.#lugar(); this.estado = 'pasta'; this.te = 20 + r() * 30; this.medo = null; } }
    for (const b of this.L) if (!b.fora) b.vivo ? this.#membro(b, dt) : this.#morto(b, dt);
  }
  /** convidado: as posições vêm do anfitrião; aqui só o corpo se anima */
  anima(dt) { const N = this.M.f.rede; for (const b of this.L) { if (b.fora) continue; const e = b.e, x0 = e.x, z0 = e.z; if (!N?.moveManada(b, dt)) continue; if (!b.vivo) { this.#morto(b, dt); continue; } b.pasto = amortece(b.pasto, this.estado === 'pasta' && e.vel < 0.1 ? 1 : 0, 2.6, dt); this.#corpo(b, dt, x0, z0); } }
  #membro(b, dt) {
    const e = b.e, r = this.M.f.r, s = this.estado; let q = 0, ru = null, pasto = 0; b.tP -= dt; if (b.tr > 0 && s === 'foge') { b.tr -= dt; ru = null; q = 0; } else if (s === 'foge' && this.medo?.e) {
      const m = this.medo.e, dx = e.x - m.x, dz = e.z - m.z, d = Math.hypot(dx, dz) || 1; let ax = dx / d, az = dz / d, cx = 0, cz = 0, n = 0; for (const o of this.L) { if (o === b || !o.vivo || o.fora) continue; const ox = o.e.x - e.x, oz = o.e.z - e.z, k = Math.hypot(ox, oz) || 0.1; if (k < 1.5) { ax -= ox / k * (1.5 - k) * 1.2; az -= oz / k * (1.5 - k) * 1.2; } cx += Math.sin(o.e.rumo); cz += Math.cos(o.e.rumo); n++; } if (n) { ax += cx / n * 0.55; az += cz / n * 0.55; } if (d < 7 && b.tP < 0) { b.tP = 0.5 + r() * 0.7; b.zig = (r() - 0.5) * 2.2; } if (d > 9) b.zig *= 0.95; ru = Math.atan2(ax, az) + b.zig; q = b.vm * (d > 30 ? 0.62 : 1) * (0.55 + 0.45 * b.hp / b.hpMax); if (d > 8 && !b.pulo && r() < dt * 0.35) b.pulo = 0.001;
    } else if (s === 'alerta') { if (this.medo?.e && b.tP < 0) { ru = Math.atan2(this.medo.e.x - e.x, this.medo.e.z - e.z); if (Math.abs(anguloCurto(ru - e.rumo)) < 0.1) b.tP = 1.5 + r() * 2; } } else {
      const a = b.i * 2.4, R = 2.4 + 1.5 * Math.sqrt(b.i), X = this.x + Math.cos(a) * R, Z = this.z + Math.sin(a) * R, anda = s === 'anda'; if (b.tP < 0) { b.tP = anda ? 1 + r() * 2 : 4 + r() * 9; const k = r(); b.meta = anda || Math.hypot(X - e.x, Z - e.z) > 9 ? { x: X, z: Z } : k < 0.45 ? { x: e.x + (r() - 0.5) * 5, z: e.z + (r() - 0.5) * 5 } : null; b.olhando = !b.meta && k > 0.86; }
      if (b.meta) { const d = Math.hypot(b.meta.x - e.x, b.meta.z - e.z); if (d < 0.6) b.meta = null; else { ru = Math.atan2(b.meta.x - e.x, b.meta.z - e.z); q = d > 16 ? 3.4 : d > 6 ? 1.3 : 0.7; } } else pasto = b.olhando ? 0 : 1; }
    b.pasto = amortece(b.pasto, pasto, 2.6, dt); if (ru !== null) { for (const k of [0, 0.7, -0.7, 1.4, -1.4, 2.4]) { const x = e.x + Math.sin(ru + k) * 2.6, z = e.z + Math.cos(ru + k) * 2.6, h = alturaEm(x, z); if (h > 0.16 && h - e.y < 2.2 && !colide(x, z, 0.3, h, h + 0.8, emp)) { ru += k; break; } } const gm = q > 4 ? 5.2 : 2.6; e.rumo += clamp(anguloCurto(ru - e.rumo) * 6, -gm, gm) * dt; } e.vel += clamp(q - e.vel, -9 * dt, 8 * dt); const x0 = e.x, z0 = e.z; e.x += Math.sin(e.rumo) * e.vel * dt; e.z += Math.cos(e.rumo) * e.vel * dt; let h = alturaEm(e.x, e.z); if (h < 0.05) { e.x = x0; e.z = z0; h = alturaEm(x0, z0); e.vel *= 0.4; e.rumo += dt * 4; } const c = colide(e.x, e.z, 0.24 * b.k, h, h + 0.7, emp); if (c) { e.x += c.x; e.z += c.z; }
    this.#corpo(b, dt, x0, z0);
  }
  #corpo(b, dt, x0, z0) {
    const e = b.e; e.vx = (e.x - x0) / dt; e.vz = (e.z - z0) / dt; let y = 0; if (b.pulo) { b.pulo += dt / 0.52; if (b.pulo >= 1) b.pulo = 0; else y = Math.sin(b.pulo * Math.PI) * 0.62; } const v = Math.abs(e.vel), gal = suave(2.6, 5, v); b.am = amortece(b.am, v < 0.08 ? 0 : lerp(0.36, 0.98, gal), 8, dt); b.fase = (b.fase + dt * (v < 0.08 ? 0 : v < 3 ? v * 4.6 + 1 : 9 + v * 0.95) / Math.sqrt(b.k)) % PI2; y += 0.09 * gal * Math.max(0, Math.sin(b.fase + 0.6)); b.dob = amortece(b.dob, b.pulo ? 1 : 0, 14, dt); b.pit = gal * 0.11 * Math.cos(b.fase + 0.4); e.y = amortece(e.y, alturaEm(e.x, e.z), 18, dt); b.y = y; b.pontosAt(); if (b.sangra) this.M.sangra(b, dt, this.M.f);
  }
  #morto(b, dt) { const e = b.e; b.tMorto += dt; e.vel = amortece(e.vel, 0, 3.5, dt); e.x += Math.sin(e.rumo) * e.vel * dt; e.z += Math.cos(e.rumo) * e.vel * dt; b.queda = Math.min(1, b.queda + dt * 2.6); b.pasto = amortece(b.pasto, 0, 4, dt); b.am = amortece(b.am, 0, 5, dt); b.dob = amortece(b.dob, 0.22, 4, dt); b.y = 0; b.pit = 0; if (!b.naBoca && !b.anim.mole?.pino) { b.alto = amortece(b.alto, 0, 9, dt); e.y = amortece(e.y, Math.max(alturaEm(e.x, e.z), -0.1), 14, dt); } else { b.anim.mole.passo(dt); e.y = alturaEm(e.x, e.z); } b.tr = Math.max(0, (b.tr ?? 0) - dt * 2); b.pontosAt(); b.anim.mole?.escreve(); if (b.tMorto > 150) b.fora = true; }
}

export class Manadas {
  constructor(f, sangra) {
    this.f = f; this.sangra = sangra; this.grupo = new THREE.Group(); this.grupo.name = 'manadas'; this.L = []; this.mortos = []; this.manadas = []; this.I = {}; this.t = 0;
    for (const id in TIPOS) {
      const n = TIPOS[id].max, g = corpo(id); this[id + 'P'] = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); this[id + 'R'] = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', this[id + 'P']); g.setAttribute('iR', this[id + 'R']);
      const poe = (s) => { s.uniforms.uTempo = U.uTempo; s.vertexShader = GLSL + s.vertexShader; }, m = atmosfera(new THREE.MeshLambertMaterial({ vertexColors: true }), (s) => { poe(s); s.vertexShader = 'varying vec3 vPl;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'vPl = position; vec3 pA = position, objectNormal = normal; anima(pA, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = pA;'); s.fragmentShader = 'varying vec3 vPl;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n { float p1 = texture2D(uRuido, vPl.zy * vec2(2.3, 5.0) + vPl.x * 1.3).r, p2 = texture2D(uRuido, vPl.zy * vec2(0.7, 0.9) + 0.3).g; diffuseColor.rgb *= (0.70 + 0.44 * p1) * (0.84 + 0.30 * p2); } /* pelo */'); }, 'manada'), I = new THREE.InstancedMesh(g, m, n);
      const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.onBeforeCompile = (s) => { poe(s); s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position, nA = vec3(0.0, 1.0, 0.0); anima(transformed, nA);'); }; d.customProgramCacheKey = () => 'sombraManada'; I.customDepthMaterial = d;
      I.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); I.count = 0; I.frustumCulled = false; I.castShadow = I.receiveShadow = true; I.instanceMatrix.setUsage(THREE.DynamicDrawUsage); I.name = id; this.grupo.add(I); this.I[id] = I;
    }
  }
  /** `k` 0…1: quantas manadas existem na qualidade atual */
  quantidade(k) { for (const id in TIPOS) { const n = Math.max(2, Math.round(TIPOS[id].casa.length * k)), A = this.manadas.filter((g) => g.tp === id); for (let i = A.length; i < n; i++) this.manadas.push(new Manada(this, id, i)); for (const g of A.slice(n)) this.manadas.splice(this.manadas.indexOf(g), 1); } this.L = this.manadas.flatMap((g) => g.L); }
  atualiza(dt, submersa) {
    const f = this.f, P = f.j.cam.pos, q = f.q; this.mortos.length = 0; const n = { gazela: 0, veado: 0 }, al = Math.min(170, (q?.distAnimais ?? 80) * 1.55);
    for (const g of this.manadas) {
      const d = Math.hypot(g.x - P.x, g.z - P.z); g.ac = (g.ac ?? 0) + dt; if (d < 95 || g.ac > (d < 260 ? 0.1 : 0.5)) { const h = Math.min(0.12, g.ac); g.ac = 0; if (g.fantoche) g.anima(h); else g.atualiza(h); }
      for (const b of g.L) { const dC = (b.dCam = Math.hypot(b.e.x - P.x, b.e.z - P.z)); if (b.fora) { if (g.fantoche) continue; b.volta = (b.volta ?? 60 + 60 * f.r()) - dt; if (b.volta < 0 && (f.rede ? f.longeDeTodos(g.x, g.z, 75) : Math.hypot(g.x - P.x, g.z - P.z) > 75) && g.estado === 'pasta') { b.volta = undefined; b.nasce(); } continue; } if (!b.vivo) this.mortos.push(b); if (submersa || dC > al) continue; f._e.center.set(b.e.x, b.e.y + 0.6, b.e.z); f._e.radius = 1.1; if (dC > 14 && !f._f.intersectsSphere(f._e)) continue; this.#desenha(b, n); }
    }
    for (const id in this.I) { const I = this.I[id], c = n[id]; I.count = c; I.visible = c > 0; if (!c) continue; for (const a of [I.instanceMatrix, I.instanceColor, this[id + 'P'], this[id + 'R']]) { a.clearUpdateRanges(); a.addUpdateRange(0, c * a.itemSize); a.needsUpdate = true; } }
  }
  #desenha(b, n) {
    const I = this.I[b.tp], i = n[b.tp]; if (i >= I.instanceMatrix.count) return; n[b.tp]++; const e = b.e, q = b.queda, s = q * q * (3 - 2 * q), rz = s * (b.lado ?? 1) * 1.5; _e.set((b.pit ?? 0) + (b.vivo ? this.#inclina(b) : 0), e.rumo, rz + (b.tr ?? 0) * (b.vivo ? 0 : 0.3)); _q.setFromEuler(_e); _p.set(e.x, e.y + (b.y ?? 0) + s * 0.115 * b.k + (b.vivo ? 0 : b.alto), e.z); _v.set(0, -0.62 * s * b.k, 0).applyQuaternion(_q); _p.x += _v.x; _p.z += _v.z; /* o tronco fica no lugar quando ela tomba */
    I.setMatrixAt(i, _m.compose(_p, _q, _s.setScalar(b.k))); this[b.tp + 'P'].setXYZW(i, b.fase, b.am, b.pasto, b.macho ? 1 : b.filhote ? 0 : b.tp === 'gazela' ? 0.55 : 0); this[b.tp + 'R'].setXY(i, b.manada.estado === 'foge' && b.vivo ? 1.5 : 0, b.dob); const c = b.come_, v = 0.9 + 0.2 * ((b.i * 0.37) % 1); _c.setRGB(v, v * (1 - 0.62 * c), v * (1 - 0.68 * c)); I.setColorAt(i, _c);
  }
  #inclina(b) { const e = b.e, s = Math.sin(e.rumo) * 0.35, c = Math.cos(e.rumo) * 0.35; return -Math.atan2(alturaEm(e.x + s, e.z + c) - alturaEm(e.x - s, e.z - c), 0.7) * 0.8; }
}
