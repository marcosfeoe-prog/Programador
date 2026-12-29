// Corpo mole da onça: doze pontos com massa (cabeça, ombros, quadris, patas e cauda) ligados por distâncias. Ela tomba de lado e serve de alimento.
import { TERRA } from '../mundo/relevo.js';
import { ondaEm } from '../mundo/ondas.js';
import * as THREE from 'three';
import { clamp, suave } from '../nucleo/util.js';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), _x = V(), _y = V(), _z = V(), _a = V(), _b = V(), _c = V(), _m = new THREE.Matrix4(), _q = Q(), _qi = Q(), ID = Q();
// 0 cabeça · 1-2 ombros (E, D) · 3-4 quadris (E, D) · 5-6 mãos · 7-8 pés · 9-10 cauda · 11 focinho
const RAIO = [0.10, 0.13, 0.13, 0.13, 0.13, 0.045, 0.045, 0.045, 0.045, 0.045, 0.035, 0.06], PESO = [1, 0.35, 0.35, 0.35, 0.35, 1.6, 1.6, 1.6, 1.6, 2, 2.4, 1.6], N = 12;

export class RagdollOnca {
  constructor(anim) { this.a = anim; this.o = anim.o; this.S = anim.S; this.p = Array.from({ length: N }, V); this.ant = Array.from({ length: N }, V); this.sol = new Float32Array(N); this.pino = null; this.enc = 1; this.acum = 0; this.quieto = 0; this.dorme = false; this.t = 0; this.toca = 0; }
  inicia(e, chao, imp) {
    const o = this.o, S = this.S, P = this.p, L = anim => anim, pt = (b) => V().setFromMatrixPosition(b.matrixWorld); this.a.m.raiz.updateMatrixWorld(true); const [TE, FE, TD, FD] = this.a.patas;
    P[0].copy(pt(o.cabeca)); P[1].copy(pt(FE.a)); P[2].copy(pt(FD.a)); P[3].copy(pt(TE.a)); P[4].copy(pt(TD.a)); P[5].copy(pt(FE.d)); P[6].copy(pt(FD.d)); P[7].copy(pt(TE.d)); P[8].copy(pt(TD.d)); P[9].copy(pt(this.a.cauda[4])); P[10].copy(pt(this.a.cauda[7])); P[11].copy(this.a.tresPontos.focinho);
    const D = (i, j) => P[i].distanceTo(P[j]), g = [[1, 2, 1], [3, 4, 1], [1, 3, 1], [2, 4, 1], [1, 4, 1], [2, 3, 1], [0, 1, 1], [0, 2, 1], [0, 11, 1]].map(([i, j]) => [i, j, D(i, j), 1, false]); const c = this.a.patas; for (const [i, j, l] of [[1, 5, FE], [2, 6, FD], [3, 7, TE], [4, 8, TD]]) g.push([i, j, (l.La + l.Lb + l.Lc) * S * 0.95, 1, 'max'], [i, j, 0.20 * S, 0.6, 'min']); void c;
    for (const h of [3, 4]) g.push([h, 9, D(h, 9), 0.8, 'max']); g.push([9, 10, D(9, 10), 1, false], [0, 3, D(0, 3) * 0.72, 0.6, 'min'], [0, 4, D(0, 4) * 0.72, 0.6, 'min'], [11, 1, 0.22 * S, 0.5, 'min'], [11, 2, 0.22 * S, 0.5, 'min'], [5, 6, 0.10 * S, 0.5, 'min'], [7, 8, 0.10 * S, 0.5, 'min']); this.lig = g;
    // cai para o lado oposto ao golpe: ombros e quadris recebem um giro
    const s = Math.sin(e.rumo), k = Math.cos(e.rumo), lado = imp?.lado ?? 1, f = imp?.f ?? 1, vx = (e.vx ?? 0) / 60, vz = (e.vz ?? 0) / 60; for (let i = 0; i < N; i++) { const alto = (P[i].y - e.y) / (0.7 * S), q = lado * 0.022 * f * alto; this.ant[i].copy(P[i]); this.ant[i].x -= vx * 0.6 + k * q + (imp?.x ?? 0) * 0.008; this.ant[i].z -= vz * 0.6 - s * q + (imp?.z ?? 0) * 0.008; }
    this.chao = chao;
  }
  solta() { for (const n in this.o) if (n !== 'boca') { this.o[n].quaternion.identity(); } this.o.quadril.position.copy(this.a.q0); }
  perto(x, y, z) { let m = 0, d = 1e9; for (let i = 0; i < N; i++) { const q = (this.p[i].x - x) ** 2 + (this.p[i].y - y) ** 2 + (this.p[i].z - z) ** 2; if (q < d) { d = q; m = i; } } return m; }
  puxa(x, y, z, dx, dy, dz, f) { const m = this.p[this.perto(x, y, z)]; for (let i = 0; i < N; i++) { const k = Math.exp(-this.p[i].distanceToSquared(m) / (0.18 * this.S * this.S)) * f / 60; this.ant[i].x -= dx * k; this.ant[i].y -= dy * k; this.ant[i].z -= dz * k; } this.quieto = 0; }
  #fisica(h) {
    const p = this.p, ant = this.ant; let mv = 0, nt = 0; const S = this.S;
    for (let i = 0; i < N; i++) { const q = p[i], a = ant[i]; let vx = q.x - a.x, vy = q.y - a.y, vz = q.z - a.z; mv = Math.max(mv, Math.abs(vx) + Math.abs(vy) + Math.abs(vz)); const ag = this.sol[i] < 0 ? suave(0.02, -0.14, q.y - (this.nv ?? 0) + RAIO[i] * S * 0.4) : 0, k = Math.exp(-(0.4 + 3 * ag) * h); a.copy(q); q.x += clamp(vx * k, -0.25, 0.25); q.y += clamp(vy * k - 9.8 * (1 - ag * 1.02) * h * h, -0.25, 0.25); q.z += clamp(vz * k, -0.25, 0.25); }
    for (let it = 0; it < 8; it++) {
      for (const [i, j, d, k, tp] of this.lig) { const a = p[i], b = p[j], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-5; if ((tp === 'min' && l >= d) || (tp === 'max' && l <= d)) continue; const f = (l - d) / l * k / (PESO[i] + PESO[j]), fa = f * PESO[i], fb = f * PESO[j]; a.x += dx * fa; a.y += dy * fa; a.z += dz * fa; b.x -= dx * fb; b.y -= dy * fb; b.z -= dz * fb; }
      for (let i = 0; i < N; i++) { const g = this.sol[i] + RAIO[i] * S * (i > 0 && i < 5 ? 0.62 : 1); if (p[i].y < g) { p[i].y = g; if (!it) nt++; } }
    }
    for (let i = 0; i < N; i++) if (p[i].y <= this.sol[i] + RAIO[i] * S + 1e-4) { const f = this.sol[i] < -0.2 ? 0.12 : 0.42; ant[i].x += (p[i].x - ant[i].x) * f; ant[i].z += (p[i].z - ant[i].z) * f; if (p[i].y > ant[i].y) ant[i].y = p[i].y; } this.toca = nt; return mv;
  }
  passo(dt, e, chao) { this.t += dt; if (Math.abs(TERRA.dy - (this.dyA ?? TERRA.dy)) > 0.02) this.quieto = 0; this.dyA = TERRA.dy; if (this.quieto > 1.5) { this.dorme = true; return; } this.dorme = false; this.nv = ondaEm(this.p[1].x, this.p[1].z); for (let i = 0; i < N; i++) this.sol[i] = chao(this.p[i].x, this.p[i].z); this.acum = Math.min(this.acum + dt, 0.1); let mv = 0, n = 0; while (this.acum >= 1 / 60) { this.acum -= 1 / 60; mv = this.#fisica(1 / 60); n++; } if (n) this.quieto = mv < 0.0018 && this.toca > 3 ? this.quieto + dt : 0; this.escreve(e); }
  escreve(e) {
    const p = this.p, o = this.o, A = this.a, S = this.S * (A.m.kCarne ?? 1), R = A.m.raiz, pe = _a.addVectors(p[1], p[2]).multiplyScalar(0.5).clone(), qd = _b.addVectors(p[3], p[4]).multiplyScalar(0.5).clone(); _z.subVectors(pe, qd).normalize(); _x.subVectors(p[3], p[4]).add(_c.subVectors(p[1], p[2])); _x.addScaledVector(_z, -_x.dot(_z)).normalize(); _y.crossVectors(_z, _x);
    const Qc = _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)).clone(), cima = _y.clone(), inv = Qc.clone().invert(); R.rotation.set(0, 0, 0); R.scale.setScalar(S); R.position.set(0, 0, 0); const jT = _c.copy(A.patas[0].junta).add(A.patas[2].junta).multiplyScalar(0.5).sub(A.q0).multiplyScalar(S).applyQuaternion(Qc); R.position.copy(qd).sub(jT); o.quadril.position.set(0, 0, 0); o.quadril.quaternion.copy(Qc); for (const n of ['lombar', 'torax', 'peito']) o[n].quaternion.identity();
    const dir = (b, alvo, pai, rep) => { _qi.copy(pai).invert(); b.quaternion.setFromUnitVectors(rep, _c.copy(alvo).normalize().applyQuaternion(_qi)); return pai.clone().multiply(b.quaternion); };
    const pesc = p[0].clone().sub(pe), q1 = dir(o.pescoco_1, pesc.clone().normalize().lerp(_z.clone(), 0.35), Qc, V().set(0, 0.16, 1).normalize()); o.pescoco_2.quaternion.identity(); dir(o.cabeca, p[11].clone().sub(p[0]), q1, A.focinho.clone().normalize()); o.mandibula.rotation.set(-0.02, 0, 0); void cima;
    let pai = Qc.clone(); const c1 = p[9].clone().sub(qd).normalize(), c2 = p[10].clone().sub(p[9]).normalize(); for (let i = 0; i < 8; i++) { const c = A.cauda[i], rep = (i < 7 ? A.cauda[i + 1].position.clone() : V().set(0, 0, -1)).normalize(), k = clamp((i - 1.5) / 4, 0, 1); pai = dir(c, c1.clone().lerp(c2, k), pai, rep); }
    R.updateMatrixWorld(true); const alvos = [p[7], p[5], p[8], p[6]]; A.patas.forEach((l, i) => { // pata mole: dobra o que faltar para alcançar o ponto
      if (l.esc) { l.esc.quaternion.identity(); l.esc.position.copy(A.esc0[l.lado > 0 ? 'E' : 'D']); l.esc.updateMatrixWorld(true); } const Qp = Q().setFromRotationMatrix(l.pai.matrixWorld).normalize(), s = V().setFromMatrixPosition(l.a.matrixWorld), w = alvos[i].clone().sub(s), La = l.La * S, Lb = (l.Lb + l.Lc * 0.92) * S, D = clamp(w.length(), 0.08, (La + Lb) * 0.985); w.normalize(); const d1 = (La * La - Lb * Lb + D * D) / (2 * D), h = Math.sqrt(Math.max(0, La * La - d1 * d1)), po = _z.clone().multiplyScalar(l.tras ? 1 : -1); po.addScaledVector(w, -po.dot(w)).normalize(); const E = w.clone().multiplyScalar(d1).addScaledVector(po, h), Qa = dir(l.a, E, Qp, l.a0), Bv = w.clone().multiplyScalar(D).sub(E), Qb = dir(l.b, Bv, Qa, l.b0), Qm = dir(l.c, Bv.clone().normalize().addScaledVector(_z, 0.25), Qb, l.c0); dir(l.d, Bv.clone().normalize().addScaledVector(_z, 0.6), Qm, l.d0); l.mb.quaternion.slerpQuaternions(ID, l.b.quaternion, 0.5); l.mc.quaternion.slerpQuaternions(ID, l.c.quaternion, 0.5); });
    R.updateMatrixWorld(true); const T = A.tresPontos; T.focinho.copy(p[11]); T.cabeca.copy(p[0]); T.peito.copy(pe); T.meio.copy(pe).lerp(qd, 0.5); T.quadril.copy(qd); T.caudaMeio.copy(p[9]); T.ponta.copy(p[10]); for (let i = 0; i < 4; i++) A.pernas[i].copy(p[[7, 5, 8, 6][i]]); e.x = T.meio.x; e.y = T.meio.y; e.z = T.meio.z; e.rumo = Math.atan2(_z.x, _z.z); e.vel = e.giro = e.vx = e.vz = 0;
  }
}
