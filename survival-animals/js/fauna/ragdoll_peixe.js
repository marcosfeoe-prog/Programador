// Corpo mole dos peixes: seis pontos com massa ao longo da espinha. Boia de barriga para cima, cai e se dobra em terra,
// pende dos dois lados da boca de quem o carrega e é puxado por quem o come.
import { TERRA } from '../mundo/relevo.js';
import * as THREE from 'three';
import { clamp, lerp, suave, amortece } from '../nucleo/util.js';
import { ondaEm, correnteEm } from '../mundo/ondas.js';

const _w = { x: 0, z: 0 }, V = () => new THREE.Vector3(), _x = V(), _y = V(), _z = V(), _a = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), N = 6;

export class RagdollPeixe {
  constructor(anim) {
    this.a = anim; this.o = anim.o; const o = this.o, S = (this.S = anim.S), L = anim.m.info.focinho[2] - o.corpo.position.z, z = [L, o.cabeca.position.z, 0]; let q = 0; for (let i = 0; i < 8; i++) { q += anim.cauda[i].position.z; if (i === 2 || i === 5) z.push(q); } z.push(q + anim.cauda[7].position.z * 1.6); // focinho, cabeça, corpo, cauda 3, cauda 6, ponta
    this.z = z.map((v) => v * S); this.p = Array.from({ length: N }, V); this.ant = Array.from({ length: N }, V); this.w = [1.2, 0.6, 0.45, 0.6, 0.9, 1.6]; const k = anim.k; this.r = [0.10, 0.20, 0.24, 0.17, 0.10, 0.05].map((v) => Math.max(0.02, v * k * 0.62)); this.sol = new Float32Array(N); this.cima = V().set(0, 1, 0); this.pino = null; this.enc = 1; this.acum = 0; this.quieto = 0; this.nv = this.vx = this.vz = 0; this.dorme = false; this.toca = 0; this.t = 0; this.lado = Math.random() < 0.5 ? 1 : -1;
  }
  inicia(e) { const s = Math.sin(e.rumo), c = Math.cos(e.rumo); { const z = this.o.corpo.position.z * this.S; _a.set(e.x + s * z, e.y, e.z + c * z); } for (let i = 0; i < N; i++) { this.p[i].set(_a.x + s * this.z[i], _a.y, _a.z + c * this.z[i]); this.ant[i].copy(this.p[i]).add(_x.set(-(e.vx ?? 0) / 60, 0, -(e.vz ?? 0) / 60)); } }
  solta() { for (const n in this.o) if (n !== 'boca') this.o[n].quaternion.identity(); }
  perto(x, y, z) { let m = 0, d = 1e9; for (let i = 0; i < N; i++) { const q = (this.p[i].x - x) ** 2 + (this.p[i].y - y) ** 2 + (this.p[i].z - z) ** 2; if (q < d) { d = q; m = i; } } return m; }
  puxa(x, y, z, dx, dy, dz, f) { const m = this.p[this.perto(x, y, z)]; for (let i = 0; i < N; i++) { const k = Math.exp(-this.p[i].distanceToSquared(m) / (0.5 * this.a.k * this.a.k + 0.02)) * f / 60; this.ant[i].x -= dx * k; this.ant[i].y -= dy * k; this.ant[i].z -= dz * k; } this.quieto = 0; }
  #fisica(h) {
    const p = this.p, ant = this.ant, P = this.pino; let mv = 0, nt = 0;
    for (let i = 0; i < N; i++) { const q = p[i], a = ant[i]; let vx = q.x - a.x, vy = q.y - a.y, vz = q.z - a.z; mv = Math.max(mv, Math.abs(vx) + Math.abs(vy) + Math.abs(vz)); const ag = this.sol[i] < 0 ? suave(0.02, -0.12, q.y - this.nv + this.r[i] * 0.4) : 0, k = Math.exp(-lerp(0.3, 3.0, ag) * h); vx *= k; vy *= k; vz *= k; vy -= 9.8 * (1 - ag * 1.022) * h * h; a.copy(q); if (ag > 0) { vx += this.vx * 3 * ag; vz += this.vz * 3 * ag; } q.x += clamp(vx, -0.25, 0.25); q.y += clamp(vy, -0.25, 0.25); q.z += clamp(vz, -0.25, 0.25); }
    for (let it = 0; it < 6; it++) {
      for (let i = 0; i < N - 1; i++) this.#liga(i, i + 1, (this.z[i] - this.z[i + 1]) * this.enc, 1, false); for (let i = 0; i < N - 2; i++) this.#liga(i, i + 2, (this.z[i] - this.z[i + 2]) * this.enc * (i > 1 ? 0.80 : 0.93), 0.7, true);
      if (P) { const q = p[P.i]; q.x += (P.x - q.x) * P.f; q.y += (P.y - q.y) * P.f; q.z += (P.z - q.z) * P.f; }
      for (let i = 0; i < N; i++) { const g = this.sol[i] + this.r[i]; if (p[i].y < g) { p[i].y = g; if (!it) nt++; } }
    }
    for (let i = 0; i < N; i++) if (p[i].y <= this.sol[i] + this.r[i] + 1e-4) { const f = this.sol[i] < -0.2 ? 0.12 : 0.45; ant[i].x += (p[i].x - ant[i].x) * f; ant[i].z += (p[i].z - ant[i].z) * f; if (p[i].y > ant[i].y) ant[i].y = p[i].y; } this.toca = nt; return mv;
  }
  #mar() { const p = this.p[2]; if (this.sol[2] < -0.2 && !this.pino) { this.nv = ondaEm(p.x, p.z); correnteEm(p.x, p.z, _w); this.vx = _w.x / 3600; this.vz = _w.z / 3600; } else this.nv = this.vx = this.vz = 0; }
  #liga(i, j, d, k, min) { const a = this.p[i], b = this.p[j], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-5; if (min && l >= d) return; const f = (l - d) / l * k / (this.w[i] + this.w[j]), fa = f * this.w[i], fb = f * this.w[j]; a.x += dx * fa; a.y += dy * fa; a.z += dz * fa; b.x -= dx * fb; b.y -= dy * fb; b.z -= dz * fb; }
  passo(dt, e, chao) {
    this.t += dt; if (this.pino) this.quieto = 0; if (Math.abs(TERRA.dy - (this.dyA ?? TERRA.dy)) > 0.02) this.quieto = 0; this.dyA = TERRA.dy; if (this.quieto > 1.5) { this.dorme = true; return; } this.#mar(); this.dorme = false; for (let i = 0; i < N; i++) this.sol[i] = chao(this.p[i].x, this.p[i].z); this.acum = Math.min(this.acum + dt, 0.1); let mv = 0, n = 0; while (this.acum >= 1 / 60) { this.acum -= 1 / 60; mv = this.#fisica(1 / 60); n++; } if (n) this.quieto = mv < 0.0015 && this.toca > 1 ? this.quieto + dt : 0; this.escreve(e, dt);
  }
  #quadro(f, alvo) { _z.copy(f).normalize(); _x.crossVectors(this.cima, _z); if (_x.lengthSq() < 1e-4) _x.set(1, 0, 0); _x.normalize(); _y.crossVectors(_z, _x); return alvo.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); }
  escreve(e, dt = 0) {
    const p = this.p, o = this.o, A = this.a, S = this.S * this.enc, R = A.m.raiz, d = _a.copy(p[1]).sub(p[3]).normalize().clone(), agua = this.sol[2] < -0.25 && p[2].y > this.sol[2] + this.r[2] * 1.6 && !this.pino; // boiando: barriga para cima; em terra ou na boca: de lado
    const al = agua ? _y.set(0.25 * Math.sin(this.t * 0.7), -1, 0.1) : _y.set(d.z * this.lado, 0.12, -d.x * this.lado); al.addScaledVector(d, -al.dot(d)).normalize(); this.cima.lerp(al, 1 - Math.exp(-(agua ? 1.6 : 7) * dt)); this.cima.addScaledVector(d, -this.cima.dot(d)); if (this.cima.lengthSq() < 1e-3) this.cima.copy(al); this.cima.normalize();
    R.scale.setScalar(S * (A.m.kCarne ?? 1)); R.rotation.set(0, 0, 0); R.position.copy(p[2]).addScaledVector(o.corpo.position, -R.scale.x); const Q = this.#quadro(d, _q); o.corpo.quaternion.copy(Q); const inv = _q2.copy(Q).invert().clone(); o.cabeca.quaternion.copy(inv).multiply(this.#quadro(_a.copy(p[0]).sub(p[1]).multiplyScalar(0.5).add(d.clone().multiplyScalar(p[0].distanceTo(p[1]) * 0.5)), new THREE.Quaternion()));
    let pai = Q.clone(); const D = [_a.copy(p[2]).sub(p[3]).clone(), _a.copy(p[3]).sub(p[4]).clone(), _a.copy(p[4]).sub(p[5]).clone()].map((v) => v.normalize()); for (let i = 0; i < 8; i++) { const u = clamp((i + 0.5) / 8 * 3 - 0.5, 0, 2), j = Math.min(1, Math.floor(u)), q = this.#quadro(_a.copy(D[j]).lerp(D[j + 1], u - j).clone(), new THREE.Quaternion()); A.cauda[i].quaternion.copy(pai).invert().multiply(q); pai = q; }
    o.mandibula.rotation.set(0.22 - A.boca0, 0, 0); o.peitoral_E?.rotation.set(-0.1, 0.5, 0.35); o.peitoral_D?.rotation.set(-0.1, -0.5, -0.35); R.updateMatrixWorld(true); const T = A.tresPontos; T.focinho.copy(p[0]); T.cabeca.copy(p[1]); T.meio.copy(p[2]); T.caudaMeio.copy(p[3]); T.ponta.copy(p[5]); e.x = p[2].x; e.y = p[2].y; e.z = p[2].z; e.rumo = Math.atan2(d.x, d.z); e.vel = e.giro = e.vx = e.vz = e.vy = 0;
  }
}
