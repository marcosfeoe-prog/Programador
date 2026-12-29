// Animação dos peixes gigantes (Tubarão-amarelo e Dangion): a onda do nado nasce no meio do corpo e cresce até a cauda, o corpo se dobra
// e se inclina nas curvas, o focinho sobe quando a boca abre, a mordida sacode a presa e os barbilhões do Dangion balançam na água.
import * as THREE from 'three';
import { clamp, lerp, suave, amortece, Mola, ruido } from '../nucleo/util.js';
import { RagdollPeixe } from './ragdoll_peixe.js';

const G = Math.PI / 180, NC = 8, PI2 = Math.PI * 2, _v = new THREE.Vector3(), T_FECHA = 0.30;
export class AnimadorGigante {
  constructor(modelo) {
    this.m = modelo; const o = (this.o = modelo.ossos), c = (this.cfg = modelo.cfg); o.corpo.position.y = 0; this.S = modelo.escala; this.L = c.comprimento * this.S; this.k = this.L / 2.5; this.cauda = Array.from({ length: NC }, (_, i) => o[`cauda_0${i + 1}`]); this.boca0 = 0; this.mole = null; this.fase = Math.random() * 10; this.tempo = Math.random() * 60; this.tM = -1; this.prendeu = false; this.mo = 0; this.golpeT = 9; this.golpeL = 1; this.golpeF = 0; this.am = 0; this.vMed = 0;
    this.vira = new Mola(0, 3.2); this.pit = new Mola(0, 2.6); this.rol = new Mola(0, 2.4); this.lag = new Mola(0, 2.2); this.zF = modelo.info.focinho[2] * this.S; this.zC = o.corpo.position.z * this.S; this.eventos = {};
    this.barbas = []; for (const [n, q] of [['barba_a', 4], ['barba_b', 3], ['barba_c', 2]]) for (const l of ['E', 'D']) if (o[`${n}_${l}_1`]) this.barbas.push({ l: l === 'E' ? 1 : -1, f: Math.random() * 6, o: Array.from({ length: q }, (_, i) => o[`${n}_${l}_${i + 1}`]) });
    const V = () => new THREE.Vector3(); this.tresPontos = { focinho: V(), boca: V(), cabeca: V(), branquias: V(), meio: V(), caudaMeio: V(), ponta: V() }; for (const b of ['peitoral_E', 'peitoral_D', 'pelvica_E', 'pelvica_D', 'dorsal_1', 'dorsal_2', 'anal']) o[b].rotation.order = 'YXZ';
  }
  get mordendo() { return this.tM >= 0; }
  /** abre a boca e fecha em 0,3 s; `eventos.mordida` dispara no fechamento */
  morder() { if (this.tM >= 0) return false; this.tM = 0; this.prendeu = false; return true; }
  impacto(lado, f) { this.golpeT = 0; this.golpeL = lado; this.golpeF = f; }
  reposiciona() { if (this.mole) { this.mole.solta(); this.mole = null; } this.mo = 0; }
  desossa(e) { if (!this.mole) { this.mole = new RagdollPeixe(this); this.mole.inicia(e); } }
  /** pontos do corpo por conta simples, para quem está fora da tela */
  #simples(e) { const T = this.tresPontos, s = Math.sin(e.rumo), c = Math.cos(e.rumo), em = (v, d) => v.set(e.x + s * d, e.y, e.z + c * d), F = this.zF; em(T.focinho, F); em(T.boca, F * 0.90); em(T.cabeca, F * 0.66); em(T.branquias, F * 0.42); em(T.meio, 0); em(T.caudaMeio, -0.26 * this.L); em(T.ponta, -0.47 * this.L); }
  pausado(e) { this.m.raiz.position.set(e.x, e.y, e.z); this.m.raiz.rotation.set(0, e.rumo, 0); this.#simples(e); if (this.tM >= 0) { const a = this.tM; this.tM += this._dp ?? 0.05; if (a < T_FECHA && this.tM >= T_FECHA) this.eventos.mordida?.(); if (this.tM > 0.8) this.tM = -1; } }

  /** e: x, y, z, rumo, vel, giro, vy, morto, ameaca */
  atualiza(dt, e) {
    const o = this.o, c = this.cfg, t = (this.tempo += dt), v = Math.abs(e.vel), L = this.L, vivo = 1 - this.mo, R = c.nado ?? 1; this.golpeT += dt; this.am = amortece(this.am, e.ameaca ?? 0, 3, dt);
    // onda do nado: a frequência acompanha a velocidade, como nos peixes de verdade (≈ um corpo a cada batida e meia)
    const f = lerp(0.16, 0.24, suave(0, 0.5, v)) * (5 / L) ** 0.4 + v / (0.68 * L), esf = suave(0.35, 1.0, v / L); this.fase = (this.fase + f * dt) % 1000; const w = this.fase * PI2, A = (lerp(1.5, 3.1, suave(0.04, 0.22, v / L)) + 2.4 * esf) * G * R * vivo;
    // mordida
    let ab = 0, sac = 0; if (this.tM >= 0) { const a = this.tM, b = (this.tM += dt), fim = this.prendeu ? 1.35 : 0.80; if (a < T_FECHA && b >= T_FECHA) this.eventos.mordida?.(); ab = suave(0, 0.20, b) * (1 - suave(T_FECHA - 0.05, T_FECHA + 0.02, b)); if (this.prendeu && b > T_FECHA) { const u = (b - T_FECHA) / (fim - T_FECHA); ab = Math.max(ab, 0.22 * (1 - u)); sac = Math.sin(Math.PI * clamp(u, 0, 1)) * Math.sin((b - T_FECHA) * PI2 * (c.sacode ?? 2.6)); } if (b > fim) { this.tM = -1; this.prendeu = false; } }
    const gq = this.golpeF * this.golpeL * Math.exp(-3.2 * this.golpeT) * Math.sin(this.golpeT * 9), vira = this.vira.passo(clamp(e.giro * L * 0.085, -0.8, 0.8), dt), pit = this.pit.passo(clamp(Math.atan2(e.vy, Math.max(v, 0.8)), -0.7, 0.7) * vivo, dt), rol = this.rol.passo(clamp(-e.giro * v * 0.16, -0.62, 0.62), dt), lag = this.lag.passo(e.giro, dt);
    const raiz = this.m.raiz; raiz.position.set(e.x, e.y, e.z); raiz.rotation.set(-pit - ab * 0.10, e.rumo, rol + gq * 0.35 + sac * 0.20); const cab = 0.55 * A;
    o.corpo.rotation.set(0, -cab * Math.sin(w) * 0.9 + vira * 0.10 - sac * 0.16, 0); o.cabeca.rotation.set(-0.19 * ab - 0.05 * this.am + 0.012 * Math.sin(t * 0.7), cab * Math.sin(w - 0.35) + vira * 0.34 + sac * 0.36 + gq * 0.12, 0);
    for (let i = 0; i < NC; i++) { const u = (i + 1) / NC; this.cauda[i].rotation.set(0, A * (0.22 + 1.75 * u ** 1.7) * Math.sin(w - 0.58 * (i + 1)) - vira * lerp(0.10, 0.20, u) + (gq * 0.5 + sac * -0.22) * lerp(1, 0.4, u), 0); }
    // nadadeiras: planam no cruzeiro, freiam e apontam nas curvas e subidas, recolhem no arranque
    const rem = (1 - esf) * vivo, dob = 0.42 * esf, cv = clamp(e.giro * 1.6, -0.5, 0.5), P = (b, l, k) => b.rotation.set(clamp(-pit * 0.6, -0.35, 0.35) + 0.07 * rem * Math.sin(t * 0.8 + l), l * (dob + 0.05 * rem * Math.sin(t * 0.9 + 1.3 * l)) * k, (0.10 * rem * Math.sin(t * 0.75 + (l > 0 ? 0 : 0.5)) + l * (0.05 - 0.20 * this.am) - cv * 0.45 + l * 0.12 * esf) * k); P(o.peitoral_E, 1, 1); P(o.peitoral_D, -1, 1); P(o.pelvica_E, 1, 0.7); P(o.pelvica_D, -1, 0.7);
    o.dorsal_1.rotation.set(0, 0.10 * Math.sin(w - 1.2) * vivo - vira * 0.10, 0.04 * Math.sin(t * 1.1)); o.dorsal_2.rotation.set(0, 0.22 * Math.sin(w - 2.6) * vivo - vira * 0.14, 0); o.anal.rotation.set(0, 0.22 * Math.sin(w - 2.9) * vivo - vira * 0.14, 0);
    const resp = Math.sin(t * lerp(1.1, 3.4, esf)); o.mandibula.rotation.x = (c.respira ?? 0.05) * (0.7 + 0.5 * resp) * (1 - ab) + ab * (c.abre ?? 0.64) + this.am * (0.24 + 0.05 * resp); const br = 1 + 0.05 * Math.max(0, -resp) + 0.08 * ab; o.branquias.scale.set(br, 1, 1);
    // barbilhões: arrastados pela água, com atraso nas curvas
    if (this.barbas.length) { const var_ = clamp(v * 0.17, 0, 0.95); for (const b of this.barbas) b.o.forEach((q, i) => q.rotation.set(0.10 * Math.sin(t * 1.5 + b.f - i * 0.8) * (0.4 + 0.6 * rem) + clamp(e.vy * 0.10, -0.3, 0.3), b.l * var_ * (i ? 0.26 : 0.52) + clamp(lag * 0.30, -0.4, 0.4) + 0.13 * Math.sin(t * 1.15 + b.f * 1.7 - i * 0.7) - b.l * 0.10 * this.am, 0)); }
    raiz.updateMatrixWorld(true); const T = this.tresPontos, H = o.cabeca.matrixWorld, z0 = o.cabeca.position.z + o.corpo.position.z, F = this.m.info.focinho[2]; T.focinho.set(0, 0, F - z0).applyMatrix4(H); T.boca.set(0, -0.10 * (c.comprimento / 10), (F - z0) * 0.86).applyMatrix4(H); T.cabeca.set(0, 0, (F - z0) * 0.42).applyMatrix4(H); T.branquias.setFromMatrixPosition(o.branquias.matrixWorld); T.meio.setFromMatrixPosition(o.corpo.matrixWorld); T.caudaMeio.setFromMatrixPosition(this.cauda[3].matrixWorld); T.ponta.setFromMatrixPosition(this.cauda[7].matrixWorld);
  }
}
