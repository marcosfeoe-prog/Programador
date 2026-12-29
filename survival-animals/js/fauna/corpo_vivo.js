// O que separa um boneco de um bicho: peso, inércia e o corpo que responde a cada pisada. Usado pelo lobo e pela onça-parda.
//  · arranque: a garupa se firma e o peito sobe; freada: o peito mergulha, as mãos vão à frente e o corpo assenta depois de parar;
//  · alcance: quando uma perna apoiada não alcança mais o chão, é o tronco que abaixa, e não a pata que escorrega;
//  · pisada: ombro e quadril cedem um pouco a cada toque; · cabeça: firme na corrida, os olhos não acompanham o sobe e desce;
//  · cauda: oito pêndulos em fila, com peso, atraso e sobra de movimento; · parado: o peso passa de uma perna para a outra.
import { Vector3 } from 'three';
import { clamp, amortece, suave } from '../nucleo/util.js';

/** mola que passa do ponto e volta: recebe pancadas em `d` */
class Sobra {
  constructor(w, z) { this.w = w; this.z = z; this.v = this.d = 0; }
  passo(alvo, dt) { const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { this.d += ((alvo - this.v) * this.w * this.w - 2 * this.z * this.w * this.d) * h; this.v += this.d * h; } return this.v; }
}
export class CorpoVivo {
  /** `n` ossos na cauda; `solta` 0…1: cauda leve e felpuda (0) ou longa e pesada (1) */
  constructor(n, solta = 0.5) { this.n = n; this.solta = solta; this.vA = 0; this.ac = 0; this.arranca = this.freia = 0; this.F = this.T = 0; this.mF = new Sobra(13, 0.34); this.mT = new Sobra(12, 0.34); this.pit = new Sobra(8.5, 0.36); this.x = new Float32Array(n); this.y = new Float32Array(n); this.vx = new Float32Array(n); this.vy = new Float32Array(n); this.rA = 0; this.gA = 0; this.hM = null; this.fixa = 0; this.lado = 1; this.tL = 2; this.peso = new Sobra(2.6, 0.9); this.novo = true; }
  zera() { this.novo = true; }
  /** `v` velocidade filtrada, `parado` 0…1 de pé e à toa */
  passo(dt, v, parado) {
    if (this.novo) { this.vA = v; this.ac = this.F = this.T = this.pF = this.pT = this.fixa = 0; this.hM = null; for (const m of [this.mF, this.mT, this.pit, this.peso]) m.v = m.d = 0; } const a = clamp((v - this.vA) / Math.max(dt, 1e-3), -16, 16) / 9; this.vA = v; this.ac = amortece(this.ac, a, 8, dt); this.arranca = clamp(this.ac, 0, 1); this.freia = clamp(-this.ac, 0, 1);
    this.pitch = this.pit.passo(0.095 * this.arranca - 0.120 * this.freia, dt); this.dF = this.mF.passo(0, dt); this.dT = this.mT.passo(0, dt); if ((this.tL -= dt) < 0) { this.tL = 2.5 + 4.5 * Math.random(); this.lado = -this.lado; } this.ginga = this.peso.passo(parado * this.lado, dt);
  }
  /** a pata tocou o chão com esta velocidade */
  pisou(tras, v) { const f = clamp(0.030 + v * 0.010, 0.03, 0.12) * (1 - 0.72 * suave(1.4, 2.6, v) * (1 - suave(4.5, 6.5, v))); /* no trote as patas pisam em par e o corpo quase não sente */ (tras ? this.mT : this.mF).d += f; }
  /** quanto falta para cada par de pernas alcançar o chão (frações do corpo); o tronco cobre a diferença */
  alcance(dt, faltaF, faltaT) { const um = (a, q) => (q > 0.0015 ? clamp(a + q, 0, 0.14) : a * Math.exp(-0.9 * dt)); this.pF = um(this.pF ?? 0, faltaF * 0.35); this.pT = um(this.pT ?? 0, faltaT * 0.35); this.F = amortece(this.F, this.pF, 9, dt); this.T = amortece(this.T, this.pT, 9, dt); }
  /** correção do pescoço que mantém a cabeça na mesma altura durante a corrida */
  cabeca(dt, y, k) { if (this.hM === null) this.hM = y; this.hM = amortece(this.hM, y, 3.2, dt); this.fixa = amortece(this.fixa, clamp((y - this.hM) * 1.1 * k, -0.18, 0.18), 13, dt); return this.fixa; }
  /** a cauda persegue a pose pedida com massa própria: `giro` do corpo, `vy` do quadril */
  cauda(dt, ossos, giro, sobe) {
    const n = this.n, S = this.solta; if (this.novo) { for (let i = 0; i < n; i++) { this.x[i] = ossos[i].rotation.x; this.y[i] = ossos[i].rotation.y; this.vx[i] = this.vy[i] = 0; } this.gA = giro; } const ag = clamp((giro - this.gA) / Math.max(dt, 1e-3), -30, 30); this.gA = giro;
    const p = Math.max(1, Math.ceil(dt / 0.011)), h = dt / p; for (let q = 0; q < p; q++) for (let i = 0; i < n; i++) { const u = i / (n - 1), w = 21 - (7 + 5 * S) * u, z = 0.42 - 0.14 * S * u, r = ossos[i].rotation, puxaY = i ? this.vy[i - 1] * 0.32 : 0, puxaX = i ? this.vx[i - 1] * 0.30 : 0; this.vy[i] += ((r.y - this.y[i]) * w * w - 2 * z * w * (this.vy[i] - puxaY) - ag * (0.42 + 0.5 * S) * (0.4 + 0.6 * u)) * h; this.vx[i] += ((r.x - this.x[i]) * w * w - 2 * z * w * (this.vx[i] - puxaX) + clamp(sobe, -30, 30) * 0.55 * (0.3 + 0.7 * u)) * h; this.y[i] += this.vy[i] * h; this.x[i] += this.vx[i] * h; }
    for (let i = 0; i < n; i++) { const r = ossos[i].rotation, lim = 0.62; this.y[i] = clamp(this.y[i], r.y - lim, r.y + lim); this.x[i] = clamp(this.x[i], r.x - lim, r.x + lim); r.x = this.x[i]; r.y = this.y[i]; }
  }
  /** o chão segura a cauda: o que ele levantou passa a valer para a física, que para de empurrar para baixo */
  pousa(ossos) { for (let i = 0; i < this.n; i++) if (ossos[i].rotation.x > this.x[i] + 1e-4) { this.x[i] = ossos[i].rotation.x; if (this.vx[i] < 0) this.vx[i] = 0; } }
  fim() { this.novo = false; }
}
const _p = new Vector3(), _q = new Vector3();
/** a ponta da cauda (depois do último osso) também não atravessa o chão */
export function pontaNoChao(ossos, chao, S) {
  const n = ossos.length, c = ossos[n - 1], b = ossos[n - 2]; b.updateMatrixWorld(true); _p.setFromMatrixPosition(c.matrixWorld); _q.copy(c.position).applyMatrix4(c.matrixWorld); const L = _p.distanceTo(_q), y = chao(_q.x, _q.z) + 0.035 * S; if (_q.y < y) { c.rotation.x += clamp((y - _q.y) / L, 0, 0.7); c.updateMatrixWorld(true); }
}
/** a pata no ar anda junto com o corpo: sai de trás do quadril, passa por baixo dele e chega à frente, sem ficar para trás do animal */
export function voaComOCorpo(l, s, e, sn, cs, cx, cz, meia, tw, S) {
  const v = Math.abs(e.vel); if (!l.r0 || l.novoR) { const dx = l.ini.x - e.x, dz = l.ini.z - e.z; l.r0 = { f: sn * dx + cs * dz, l: cs * dx - sn * dz }; l.novoR = false; } const f1 = cz + v * meia, m = s * s * (3 - 2 * s), c = -Math.min(v * tw, 0.34 * S), f = l.r0.f + (f1 - l.r0.f) * m + c * s * (1 - s) * (1 - s) - c * s * s * (1 - s), t = l.r0.l + (cx - l.r0.l) * m;
  l.p.x = e.x + sn * f + cs * t; l.p.z = e.z + cs * f - sn * t;
}
/** giro do pulso ou do jarrete durante o passo: uma curva só, sem quinas. `a` ao sair, `d` mais dobrado, `b` ao pousar */
export const dobraNoAr = (s, a, d, b) => { const m = suave(0.06, 0.96, s), q = Math.sin(Math.PI * Math.pow(s, 0.86)); return a + (b - a) * m + (d - (a + (b - a) * 0.38)) * q * q * (1.0 - 0.10 * s); };
