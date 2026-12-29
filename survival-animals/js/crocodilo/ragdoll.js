// Corpo sem tônus: quando o crocodilo é abatido, o esqueleto deixa de ser animado e passa a seguir 20 pontos com massa
// (Verlet) ligados por distâncias fixas. O corpo cai, rola na rampa, boia, afunda e reage a puxões de quem o come.
import { TERRA } from '../mundo/relevo.js';
import { ondaEm, correnteEm } from '../mundo/ondas.js';
import * as THREE from 'three';
import { clamp, lerp, suave } from '../nucleo/util.js';
import { colide } from '../mundo/colisao.js';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), _a = V(), _b = V(), _c = V(), _x = V(), _y = V(), _z = V(), _m = new THREE.Matrix4(), _q = Q(), _q1 = Q(), _q2 = Q(), _q3 = Q(), emp = { x: 0, z: 0 };
const _w = { x: 0, z: 0 }, F = 0, C = 1, P = 2, OE = 3, OD = 4, QE = 5, QD = 6, R0 = 7, N = 20;           // focinho, cabeça, pescoço, ombros, quadris, 5 pontos da cauda, 4 × (joelho, tornozelo)
const TRONCO = ['lombar', 'torax_1', 'torax_2', 'peito'], NOS = [3, 7, 11, 15];

export class Ragdoll {
  constructor(anim) {
    this.a = anim; this.o = anim.o; const S = this.S = anim.S, inf = anim.info; this.p = Array.from({ length: N }, V); this.ant = Array.from({ length: N }, V); this.w = new Float32Array(N); this.r = new Float32Array(N); this.b = new Float32Array(N); this.toca = new Uint8Array(N); this.liga = []; this.acum = 0; this.t = 0; this.quieto = 0; this.tremor = 0;
    const o = this.o, rv = inf.raio_ventral, set = (i, w, r, b) => { this.w[i] = w; this.r[i] = r * S; this.b[i] = b; };
    set(F, 0.8, 0.05, 0.97); set(C, 0.55, (rv.pescoco_2 ?? 0.14) * 0.75, 0.99); set(P, 0.45, (rv.pescoco_1 ?? 0.16) * 0.85, 1.02); for (const i of [OE, OD]) set(i, 0.28, inf.ventre * 0.72, 1.05); for (const i of [QE, QD]) set(i, 0.28, inf.ventre * 0.72, 1.05);
    NOS.forEach((n, k) => set(R0 + k, 0.5 + 0.12 * k, (rv[`cauda_${String(n + 1).padStart(2, '0')}`] ?? 0.1) * 0.9, 0.995)); set(R0 + 4, 1.1, 0.02, 0.99); for (let k = 0; k < 4; k++) { set(12 + 2 * k, 1.3, 0.05 * (anim.m.tam ?? 1) ** 1.6, 0.98); set(13 + 2 * k, 1.7, Math.max(0.03, 0.62 * anim.patas[k].rS), 0.97); }
    this.offQ = o.coxa_E.position.clone().add(o.coxa_D.position).multiplyScalar(0.5); this.offP = o.braco_E.position.clone().add(o.braco_D.position).multiplyScalar(0.5);
    this.qH = Q(); this.qP = Q(); this.qN = Q(); this.wq = {}; for (const n of ['quadril', ...TRONCO, 'pescoco_1', 'pescoco_2', 'cabeca']) this.wq[n] = Q(); this.dir = Array.from({ length: 5 }, V); this.meio = V(); this.mand = 0.10; this.vMand = 0; this.pino = null; this.enc = 1;
  }
  inicia(e, chao, golpe) {
    const o = this.o, p = this.p, A = this.a; A.m.raiz.updateMatrixWorld(true); const pos = (i, b) => p[i].setFromMatrixPosition(b.matrixWorld); p[F].copy(A.tresPontos.focinho); if (p[F].distanceTo(_a.setFromMatrixPosition(o.cabeca.matrixWorld)) > 2 * this.S) p[F].copy(_a); pos(C, o.cabeca); pos(P, o.pescoco_1); pos(OE, o.braco_E); pos(OD, o.braco_D); pos(QE, o.coxa_E); pos(QD, o.coxa_D);
    NOS.forEach((n, k) => pos(R0 + k, A.cauda[n])); p[R0 + 4].set(0, 0, 0).setFromMatrixPosition(A.cauda[17].matrixWorld).addScaledVector(_a.setFromMatrixPosition(A.cauda[17].matrixWorld).sub(_b.setFromMatrixPosition(A.cauda[16].matrixWorld)), 1); A.patas.forEach((l, k) => { pos(12 + 2 * k, l.b); pos(13 + 2 * k, l.c); });
    // comprimentos de repouso (somas ao longo dos ossos, sem esticar nada)
    const S = this.S, z = (...n) => n.reduce((s, k) => s + o[k].position.length(), 0) * S, D = (i, j, d, k = 1) => this.liga.push([i, j, d, k, 0]), min = (i, j, d) => this.liga.push([i, j, d, 0.6, 1]), T = A.segCauda, soma = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += T[i]; return s; };
    const cE = o.coxa_E.position, cD = o.coxa_D.position, bE = o.braco_E.position, bD = o.braco_D.position, zT = A.tronco0, d3 = (dx, dy, dz) => Math.hypot(dx, dy, dz) * S, lig = (a, b) => d3(a.x - b.x, a.y - b.y, zT + a.z - b.z), larH = d3(cE.x - cD.x, cE.y - cD.y, cE.z - cD.z), larO = d3(bE.x - bD.x, bE.y - bD.y, bE.z - bD.z);
    D(QE, QD, larH); D(OE, OD, larO); D(QE, OE, lig(bE, cE), 0.9); D(QD, OD, lig(bD, cD), 0.9); D(QE, OD, lig(bD, cE), 0.35); D(QD, OE, lig(bE, cD), 0.35);
    const p1 = o.pescoco_1.position; D(P, OE, d3(p1.x - bE.x, p1.y - bE.y, p1.z - bE.z)); D(P, OD, d3(p1.x - bD.x, p1.y - bD.y, p1.z - bD.z)); min(P, QE, lig(p1, cE) * 0.95); min(P, QD, lig(p1, cD) * 0.95);
    const cp = z('pescoco_2', 'cabeca'), cf = A.focinhoZ * S * 0.98 * (1 + 0.26 * (A.m.infantil ?? 0)); D(C, P, cp); D(F, C, cf); min(C, OE, Math.hypot(cp, larO / 2) * 0.86); min(C, OD, Math.hypot(cp, larO / 2) * 0.86); min(F, P, (cp + cf) * 0.86);
    const t4 = soma(0, 3) + 0.0; D(R0, QE, Math.hypot(t4 + cE.z * S, larH / 2)); D(R0, QD, Math.hypot(t4 + cD.z * S, larH / 2)); min(R0, OE, (t4 + A.tronco) * 0.90); min(R0, OD, (t4 + A.tronco) * 0.90); const s1 = soma(3, 7), s2 = soma(7, 11), s3 = soma(11, 15), s4 = soma(15, 18); D(R0, R0 + 1, s1); D(R0 + 1, R0 + 2, s2); D(R0 + 2, R0 + 3, s3); D(R0 + 3, R0 + 4, s4); min(QE, R0 + 1, (t4 + s1) * 0.86); min(QD, R0 + 1, (t4 + s1) * 0.86); min(R0, R0 + 2, (s1 + s2) * 0.80); min(R0 + 1, R0 + 3, (s2 + s3) * 0.76); min(R0 + 2, R0 + 4, (s3 + s4) * 0.72);
    A.patas.forEach((l, k) => { const j = 12 + 2 * k, h = [QE, QD, OE, OD][k], op = [QD, QE, OD, OE][k]; D(h, j, l.l1); D(j, j + 1, l.l2); min(h, j + 1, l.L * 0.5); min(op, j, (l.tras ? larH : larO) * 0.95 + l.l1 * 0.25); min(op, j + 1, (l.tras ? larH : larO) * 1.05); });
    // velocidade herdada do corpo + golpe
    const g = golpe ?? { x: 0, z: 0, f: 0, lado: 1 }, rl = g.lado ?? 1; for (let i = 0; i < N; i++) { const q = this.ant[i].copy(p[i]), f = i >= OE && i <= QD ? 1 : 0.6; q.x -= (e.vx + g.x * g.f * f) / 60; q.z -= (e.vz + g.z * g.f * f) / 60; q.y -= ((i === (rl > 0 ? OD : OE) || i === (rl > 0 ? QD : QE)) ? 1.5 * g.f : 0.1) * Math.sqrt(S) / 60; } this.escreve(e, chao);
  }
  solta() { const o = this.o; o.quadril.rotation.set(0, 0, 0); for (const l of this.a.patas) l.pronto = false; }
  /** índice do ponto mais próximo que serve de pega (pescoço, ombros, quadris e cauda) */
  perto(x, y, z, L = [P, OE, OD, QE, QD, R0, R0 + 1]) { let m = L[0], d = 1e9; for (const i of L) { const q = this.p[i].distanceToSquared(_a.set(x, y, z)); if (q < d) { d = q; m = i; } } return m; }
  /** puxão no ponto mais próximo (mordida em quem já está caído) */
  puxa(x, y, z, dx, dy, dz, f) { let m = 0, d = 1e9; for (let i = 0; i < N; i++) { const q = this.p[i].distanceToSquared(_a.set(x, y, z)); if (q < d) { d = q; m = i; } } for (let i = 0; i < N; i++) { const k = Math.exp(-this.p[i].distanceToSquared(this.p[m]) / (0.35 * this.S * this.S)) * f / 60; this.ant[i].x -= dx * k; this.ant[i].y -= dy * k; this.ant[i].z -= dz * k; } this.quieto = 0; this.vMand += 1.5 * f; }

  #fisica(h, chao) {
    const p = this.p, ant = this.ant, S = this.S, w = this.w; let mv = 0;
    for (let i = 0; i < N; i++) {
      const q = p[i], a = ant[i]; let vx = q.x - a.x, vy = q.y - a.y, vz = q.z - a.z; const m = Math.abs(vx) + Math.abs(vy) + Math.abs(vz); if (m > mv) mv = m; const fundo = this.sol[i] < 0 ? suave(0.09 * S, -0.16 * S, q.y - this.nv) : 0, k = Math.exp(-lerp(0.25, 2.6, fundo) * h); vx *= k; vy *= k; vz *= k; vy -= 9.8 * (1 - fundo * (this.b[i] - this.murcha)) * h * h;
      a.copy(q); if (fundo > 0) { vx += this.cx * 2.6 * fundo; vz += this.cz * 2.6 * fundo; } const lim = 0.25; q.x += clamp(vx, -lim, lim); q.y += clamp(vy, -lim, lim); q.z += clamp(vz, -lim, lim); this.toca[i] = 0;
    }
    for (let it = 0; it < 5; it++) {
      for (const [i, j, d0, k, min] of this.liga) { const d = d0 * this.enc, a = p[i], b = p[j], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-5; if (min && l >= d) continue; const f = (l - d) / l * k / (w[i] + w[j]), fa = f * w[i], fb = f * w[j]; a.x += dx * fa; a.y += dy * fa; a.z += dz * fa; b.x -= dx * fb; b.y -= dy * fb; b.z -= dz * fb; }
      for (let k = 0; k < 4; k++) { // a pata não atravessa o tronco: fica sempre do seu lado do corpo
        const E = k < 2 ? QE : OE, a = p[E], b = p[E + 1], h = k % 2 ? b : a, l = k % 2 ? -1 : 1; let ux = a.x - b.x, uy = a.y - b.y, uz = a.z - b.z; const n = l / (Math.hypot(ux, uy, uz) || 1); ux *= n; uy *= n; uz *= n;
        for (const [j, m] of [[12 + 2 * k, 0.10], [13 + 2 * k, 0.06]]) { const q = p[j], d = (q.x - h.x) * ux + (q.y - h.y) * uy + (q.z - h.z) * uz, f = m * S - d; if (f > 0) { q.x += ux * f * 0.85; q.y += uy * f * 0.85; q.z += uz * f * 0.85; h.x -= ux * f * 0.15; h.y -= uy * f * 0.15; h.z -= uz * f * 0.15; } }
      }
      if (this.pino) { const u = this.pino, q = p[u.i]; q.x += (u.x - q.x) * u.f; q.y += (u.y - q.y) * u.f; q.z += (u.z - q.z) * u.f; }
      for (let i = 0; i < N; i++) { const q = p[i], g = this.sol[i] + this.gx[i] * (q.x - this.sx[i]) + this.gz[i] * (q.z - this.sz[i]) + this.r[i]; if (q.y < g) { q.y = g; this.toca[i] = 1; } }
    }
    for (let i = 0; i < N; i++) if (this.toca[i]) { const q = p[i], a = ant[i], f = this.sol[i] < -0.3 ? 0.10 : 0.42; a.x += (q.x - a.x) * f; a.z += (q.z - a.z) * f; if (q.y - a.y > 0) a.y = q.y - (q.y - a.y) * 0.2; }
    return mv;
  }
  passo(dt, e, chao) {
    this.t += dt; if (this.pino) this.quieto = 0; if (Math.abs(TERRA.dy - (this.dyA ?? TERRA.dy)) > 0.02) this.quieto = 0; this.dyA = TERRA.dy; if (this.quieto > 1.2) { this.dorme = true; return; } this.dorme = false; const p = this.p; this.sol ??= new Float32Array(N); this.gx ??= new Float32Array(N); this.gz ??= new Float32Array(N); this.sx ??= new Float32Array(N); this.sz ??= new Float32Array(N); this.murcha = this.a.m.murcha ?? 0;
    for (let i = 0; i < N; i++) { const x = p[i].x, z = p[i].z, d = 0.12, g = chao(x, z); this.sol[i] = g; this.sx[i] = x; this.sz[i] = z; this.gx[i] = (chao(x + d, z) - g) / d; this.gz[i] = (chao(x, z + d) - g) / d; }
    if (this.sol[P] < -0.2 && !this.pino) { this.nv = ondaEm(p[P].x, p[P].z); correnteEm(p[P].x, p[P].z, _w); this.cx = _w.x / 3600; this.cz = _w.z / 3600; } else this.nv = this.cx = this.cz = 0;
    for (const i of [F, C, OE, OD, QE, QD, R0 + 1, R0 + 3]) { const q = p[i]; if (colide(q.x, q.z, 0.16 * this.S, q.y - 0.1, q.y + 0.1, emp)) { q.x += emp.x; q.z += emp.z; } }
    this.acum = Math.min(this.acum + dt, 0.1); let mv = 0; while (this.acum >= 1 / 60) { this.acum -= 1 / 60; mv = this.#fisica(1 / 60, chao); } if (mv) { let seco = 0; for (let i = 0; i < N; i++) seco += this.toca[i]; if (mv < 0.0016 * Math.max(0.4, this.S) && seco > 6) this.quieto += dt; else this.quieto = 0; }
    this.vMand += (0.16 - this.mand) * 40 * dt; this.vMand *= Math.exp(-5 * dt); this.mand = clamp(this.mand + this.vMand * dt, 0, 0.5); this.escreve(e, chao);
  }
  #quadro(x, z, alvo) { _z.copy(z).normalize(); _x.copy(x).addScaledVector(_z, -x.dot(_z)).normalize(); _y.crossVectors(_z, _x); return alvo.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); }
  #local(b, pai, mundo) { b.quaternion.copy(pai).invert().multiply(mundo); }
  /** gira o quadro `q0` pelo menor caminho até que seu eixo `eixo` aponte para `d` */
  #aponta(q0, eixo, d, alvo) { _c.copy(eixo).applyQuaternion(q0); return alvo.setFromUnitVectors(_c, _b.copy(d).normalize()).multiply(q0); }
  escreve(e, chao) {
    const p = this.p, o = this.o, A = this.a, S = this.S * this.enc, raiz = A.m.raiz, W = this.wq; const Qc = _a.copy(p[QE]).add(p[QD]).multiplyScalar(0.5).clone(), Oc = _b.copy(p[OE]).add(p[OD]).multiplyScalar(0.5).clone(), eixo = Oc.clone().sub(Qc), zP = p[P].clone().sub(Oc).normalize().multiplyScalar(0.5).add(eixo.clone().normalize());
    this.#quadro(_a.copy(p[QE]).sub(p[QD]).clone(), eixo, this.qH); this.#quadro(_a.copy(p[OE]).sub(p[OD]).clone(), zP, this.qP); if (this.qH.dot(this.qP) < 0) this.qP.set(-this.qP.x, -this.qP.y, -this.qP.z, -this.qP.w);
    const org = this.offQ.clone().multiplyScalar(-S).applyQuaternion(this.qH).add(Qc); raiz.scale.setScalar(S); raiz.position.copy(org); raiz.rotation.set(0, 0, 0); o.quadril.position.set(0, 0, 0); o.quadril.quaternion.copy(this.qH); let pai = this.qH;
    TRONCO.forEach((n, i) => { const q = W[n].slerpQuaternions(this.qH, this.qP, (i + 1) / 4); this.#local(o[n], pai, q); pai = q; });
    // pescoço, cabeça e mandíbula solta
    const dn = p[C].clone().sub(p[P]).normalize(), dc = p[F].clone().sub(p[C]).normalize(), dz = _a.set(0, 0, 1).clone(); this.#aponta(W.peito, dz, dn.clone().multiplyScalar(0.6).add(_a.set(0, 0, 1).applyQuaternion(W.peito).multiplyScalar(0.4)), W.pescoco_1); this.#local(o.pescoco_1, W.peito, W.pescoco_1); this.#aponta(W.pescoco_1, dz, dn, W.pescoco_2); this.#local(o.pescoco_2, W.pescoco_1, W.pescoco_2); this.#aponta(W.pescoco_2, dz, dc, W.cabeca); this.#local(o.cabeca, W.pescoco_2, W.cabeca); o.mandibula.rotation.set(this.mand - A.boca0, 0, 0); o.caixa_toracica.scale.set(1, 1, 1);
    // cauda
    const D = this.dir; D[0].copy(p[R0]).sub(org); for (let k = 1; k < 5; k++) D[k].copy(p[R0 + k]).sub(p[R0 + k - 1]); for (const d of D) d.normalize(); const mz = _a.set(0, 0, -1).clone(); let ant = _q3.copy(this.qH);
    for (let i = 0; i < 18; i++) { const s = i < 3 ? 0 : 1 + Math.min(3, Math.floor((i - 3) / 4)), f = i < 3 ? (i + 0.5) / 3 : ((i - 3) % 4 + 0.5) / 4, v = f < 0.5 ? Math.max(0, s - 1) : Math.min(4, s + 1), d = _y.copy(D[s]).lerp(D[v], Math.abs(f - 0.5) * 0.9).clone(); const q = this.#aponta(ant, mz, d, _q1); A.cauda[i].quaternion.copy(ant).invert().multiply(q); ant.copy(q); }
    // patas
    A.patas.forEach((l, k) => { const j = 12 + 2 * k, h = p[[QE, QD, OE, OD][k]], base = l.tras ? this.qH : W.peito; const qa = this.#aponta(base, l.dB, _x.copy(p[j]).sub(h).clone(), _q1); this.#local(l.a, base, qa); const qb = this.#aponta(qa, l.dC, _x.copy(p[j + 1]).sub(p[j]).clone(), _q2); this.#local(l.b, qa, qb); l.c.quaternion.slerp(_q.identity(), 0.2); l.d.quaternion.setFromAxisAngle(l.eixoPe, l.dedos0 * 0.5 + 0.2); });
    for (const [m, j] of A.meias) m.quaternion.identity().slerp(j.quaternion, 0.5);
    raiz.updateMatrixWorld(true); const T = A.tresPontos; T.cabeca.copy(p[C]); T.focinho.copy(p[F]); T.peito.copy(Oc); T.quadril.copy(Qc); T.meio.copy(Qc).add(Oc).multiplyScalar(0.5); T.caudaMeio.copy(p[R0 + 1]); T.ponta.copy(p[R0 + 4]);
    e.x = T.meio.x; e.y = T.meio.y; e.z = T.meio.z; e.rumo = Math.atan2(eixo.x, eixo.z); e.vel = e.giro = e.vx = e.vz = e.vy = 0;
  }
}
