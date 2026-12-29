// Câmera em terceira pessoa: órbita livre, zoom, colisão com o relevo, transição ar/água e modo cinematográfico.
import * as THREE from 'three';
import { clamp, lerp, suave, amortece, anguloCurto, Mola, ruido } from './util.js';
import { alturaEm } from '../mundo/relevo.js';
import { ondaEm } from '../mundo/ondas.js';
import { colide } from '../mundo/colisao.js';

export const MODOS = [
  { id: 'perseguicao', nome: 'Perseguição', dist: 5.4, incl: 0.24, alto: 0.42, fov: 56 },
  { id: 'rasante', nome: 'Rasante', dist: 3.9, incl: 0.075, alto: 0.26, fov: 66 },
  { id: 'frontal', nome: 'Frontal', dist: 3.7, incl: 0.12, alto: 0.22, fov: 48, frente: true },
  { id: 'aerea', nome: 'Aérea', dist: 11, incl: 0.72, alto: 0.2, fov: 50 },
  { id: 'cinema', nome: 'Cinematográfica', dist: 6, incl: 0.16, alto: 0.3, fov: 38, cinema: true },
];
const emp = { x: 0, z: 0 };

export class CameraJogo {
  constructor(aspecto) {
    this.cam = new THREE.PerspectiveCamera(56, aspecto, 0.12, 1700); this.cam.rotation.order = 'YXZ';
    this.modo = 0; this.yaw = 0; this.pitch = 0.24; this.dist = 5.4; this.distA = 5.4; this.alvo = new THREE.Vector3(); this.pos = new THREE.Vector3(); this.livre = 0; this.tempo = 0; this.plano = 0; this.tPlano = 0; this.lado = 1; this.fov = 56; this.dReal = 5.4; this.vAlvo = new THREE.Vector3(); this.trem = 0; this.sobe = new Mola(0, 9); this.pronta = false; this._a = new THREE.Vector3(); this.yawS = 0; this.pitchS = 0.24;
  }
  get def() { return MODOS[this.modo]; }
  muda(n = (this.modo + 1) % MODOS.length, rumo) { this.modo = n; const d = this.def; this.dist = d.dist; this.pitch = d.incl; if (d.frente) this.yaw = rumo + Math.PI + 0.35; else if (!d.cinema) this.yaw = rumo; this.livre = 0; this.tPlano = 0; return d; }
  alinha(rumo) { this.yaw = this.yawS = rumo; this.pronta = false; }
  treme(f) { this.trem = Math.max(this.trem, f); }

  atualiza(dt, ctl, ent, escala = 1) {
    const e = ctl.e, d = this.def, a = ctl.a; this.tempo += dt; const mexeu = Math.abs(ent.dx) + Math.abs(ent.dy) > 1e-4;
    this.yaw -= ent.dx; this.pitch = clamp(this.pitch + ent.dy, -0.62, 1.35); if (mexeu) this.livre = 1.6; else this.livre = Math.max(0, this.livre - dt); if (ent.zoom) this.dist = clamp(this.dist * Math.exp(ent.zoom * 0.35), 2.2, 16);
    // volta suave para trás do animal quando ele avança
    if (!d.cinema && this.livre <= 0 && e.vel > 0.3) { const alvo = d.frente ? e.rumo + Math.PI + 0.35 : e.rumo, er = anguloCurto(alvo - this.yaw), k = d.frente ? 1.6 : lerp(0.35, 1.05, suave(0.4, 3.2, e.vel)) * (Math.abs(er) > 2.4 ? 0.25 : 1); this.yaw += er * (1 - Math.exp(-k * dt)); if (!d.frente) this.pitch = amortece(this.pitch, d.incl + clamp(-e.vy * 0.16, -0.2, 0.25) * e.submerso, 0.45, dt); }
    const kc = clamp(ctl.a.S * (ctl.m.cfg.comprimento ?? 4.5) / 4.5, 0.18, 2.8), pq = Math.min(1, kc); let dist = this.dist * escala * lerp(1, kc, kc < 1 ? 0.87 : 0.7), yaw = this.yaw, pit = this.pitch, alto = d.alto * lerp(0.35, 1, pq) * (1 + 0.7 * Math.max(0, kc - 1)), fovA = d.fov, foco = 0;
    if (d.cinema) { // planos automáticos, como em um documentário
      this.tPlano -= dt; if (mexeu) { this.tPlano = Math.max(this.tPlano, 4); this.offY = (this.offY ?? 0) - ent.dx; } if (this.tPlano <= 0) { this.plano = (this.plano + 1) % 5; this.tPlano = 9 + 4 * Math.abs(ruido(this.tempo, 3)); this.lado = -this.lado; this.t0 = this.tempo; this.offY = 0; this.pronta = false; }
      const q = this.tempo - (this.t0 ?? 0), L = this.lado; const P = [[e.rumo + Math.PI * 0.80 * L + q * 0.022 * L, 0.10, 4.6, 34, 0.7], [e.rumo + Math.PI * 0.5 * L + q * 0.030, 0.05, 6.4, 32, 0], [e.rumo + 0.45 * L - q * 0.02 * L, 0.20, 7.5, 40, 0], [e.rumo + Math.PI * 0.93 * L, 0.03, 3.6 + q * 0.08, 30, 0.9], [e.rumo + Math.PI * 0.6 * L + q * 0.045, 0.52, 11, 36, 0]][this.plano];
      yaw = P[0] + (this.offY ?? 0); pit = P[1]; dist = P[2] * (this.dist / 6); fovA = P[3]; foco = P[4]; this.yaw = yaw;
    }
    const kr = d.cinema ? 3 : 13; this.yawS += anguloCurto(yaw - this.yawS) * (1 - Math.exp(-kr * dt)); this.pitchS = amortece(this.pitchS, pit, kr, dt); this.distA = amortece(this.distA, dist, 7, dt); if (d.cinema && !this.pronta) { this.yawS = yaw; this.pitchS = pit; this.distA = dist; }
    // alvo: meio do tronco, um pouco à frente em alta velocidade
    const av = suave(0.8, 4.5, e.vel), fr = (lerp(0.18, 0.55, av) + foco * 1.1) * pq, T = this._a.set(e.x + Math.sin(e.rumo) * fr, e.y + alto, e.z + Math.cos(e.rumo) * fr); if (d.frente || foco) T.lerp(a.tresPontos.cabeca, d.frente ? 0.6 : 0.5).setY(T.y);
    if (!this.pronta) { this.alvo.copy(T); this.pronta = true; this._novo = true; } const kx = 1 - Math.exp(-9 * dt), ky = 1 - Math.exp(-5.5 * dt); this.alvo.x += (T.x - this.alvo.x) * kx; this.alvo.z += (T.z - this.alvo.z) * kx; this.alvo.y += (T.y - this.alvo.y) * ky;
    const cp = Math.cos(this.pitchS), dx = -Math.sin(this.yawS) * cp, dz = -Math.cos(this.yawS) * cp, dy = Math.sin(this.pitchS); const A = this.alvo;
    // colisão com relevo e troncos ao longo do braço da câmera
    let dl = this.distA, erg = 0; const n = 9; for (let i = 2; i <= n; i++) { const s = this.distA * i / n, x = A.x + dx * s, z = A.z + dz * s, y = A.y + dy * s, g = alturaEm(x, z) + lerp(0.16, 0.30, pq); if (y < g) erg = Math.max(erg, (g - y) * n / i); if (i > 2 && s > 1.4 * pq && colide(x, z, 0.12, y, y, emp)) { dl = Math.min(dl, s - this.distA / n * 0.8); break; } }
    this.dReal = dl < this.dReal ? amortece(this.dReal, dl, 14, dt) : amortece(this.dReal, dl, 2.6, dt); this.sobe.passo(Math.min(erg, 3.5), dt, 10);
    const s = Math.max(1.3 * lerp(0.45, 1, pq), this.dReal); let x = A.x + dx * s, z = A.z + dz * s, y = A.y + dy * s + this.sobe.v; y = Math.max(y, alturaEm(x, z) + lerp(0.15, 0.24, pq));
    // evita ficar exatamente na lâmina d'água
    const agua = alturaEm(x, z) < 0.05, on = agua ? ondaEm(x, z) : 0; y -= on; const quer = e.submerso > 0.55 ? y < 0.10 : false; const m = 0.17; if (agua && y < m && y > -m * 1.6) { const sub = quer && alturaEm(x, z) < -0.7; this.lamina = amortece(this.lamina ?? y, sub ? -m * 1.6 : m, 12, dt); if (Math.abs(this.lamina) < 0.10) this.lamina = sub ? -0.10 : 0.10; y = this.lamina; } else { if (agua && y <= -m && !quer) y = m; this.lamina = y; }
    if (quer && y < 0 && alturaEm(x, z) > -0.5) y = Math.max(y, m); if (agua) y = y >= 0 ? Math.max(y + on, 0.07) : Math.min(y + on, -0.07);
    this.trem = Math.max(0, this.trem - dt * 1.8); const tr = this.trem * this.trem * 0.05, vt = this.tempo * 34;
    this.pos.set(x + ruido(vt, 1) * tr, y + ruido(vt, 5) * tr, z + ruido(vt, 9) * tr); const C = this.cam; if (this.lateral) { const rx = Math.cos(this.yawS) * this.lateral, rz = -Math.sin(this.yawS) * this.lateral; this.pos.x += rx; this.pos.z += rz; C.position.copy(this.pos); C.lookAt(A.x + rx, A.y + this.sobe.v * 0.25, A.z + rz); } else { C.position.copy(this.pos); C.lookAt(A.x, A.y + this.sobe.v * 0.25, A.z); }
    this.fov = amortece(this.fov, fovA + (d.cinema ? 0 : 8 * suave(1.6, 5, e.vel) + 5 * (this.tensao ?? 0) * suave(1, 3.5, e.vel)), 3, dt); if (Math.abs(C.fov - this.fov) > 0.02) { C.fov = this.fov; C.updateProjectionMatrix(); } C.updateMatrixWorld();
    this.submersa = this.pos.y < 0;
  }
}
