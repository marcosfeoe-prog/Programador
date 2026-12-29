// Ninho: monte de lama e folhas com ovos, ou uma toca escavada (asiático e pampa) que esconde e protege os ovos dos ladrões. Os adultos trazem comida para a guarda do ninho; em 100% nasce um filhote.
import * as THREE from 'three';
import { clamp, sorteador, PI2 } from '../nucleo/util.js';
import { atmosfera } from '../graficos/atmosfera.js';
import { alturaEm, margemEm, TERRA } from '../mundo/relevo.js';
import { colide } from '../mundo/colisao.js';
import { Forma, lin } from './miudos.js';
import { massaDe } from './boca.js';

const emp = { x: 0, z: 0 }; let serie = 0;
/** monte: lama, folhas secas e gravetos, com uma cova no meio */
function monte() {
  const r = sorteador(4127), f = new Forma(), lama = lin('#4a3a26'), barro = lin('#6b5638'), F = ['#7c6a38', '#8f7a40', '#5e5a2c', '#6f5230', '#a08a4e'].map(lin); f.bola([0, -0.10, 0], 0.98, 0.42, 0.98, barro, lama, 14, 6);
  const Y = (x, z) => { const d = Math.hypot(x, z); return 0.42 * Math.sqrt(Math.max(0, 1 - (d / 0.98) ** 2)) - 0.10 + (d < 0.30 ? 0.05 : 0); }; { const p = f.p; for (let q = 0; q < p.length; q += 3) { const a = Math.atan2(p[q + 2], p[q]), w = 1 + 0.06 * Math.sin(a * 5 + 1) + 0.04 * Math.sin(a * 11); p[q] *= w; p[q + 2] *= w; } } // contorno irregular
  for (let k = 0; k < 270; k++) { const a = k * 2.39996, d = 0.22 + 0.84 * Math.sqrt((k + 0.5) / 270), L = 0.15 + r() * 0.24, b = a + 1.57 + (r() - 0.5) * 2.2, w = 0.020 + r() * 0.030, x = Math.cos(a) * d, z = Math.sin(a) * d, dx = Math.cos(b), dz = Math.sin(b), sobe = 0.012 + r() * 0.045, q = (u, v) => { const X = x + dx * u + dz * v, Z = z + dz * u - dx * v; return [X, Math.max(0, Y(X, Z)) + sobe + (u ? (r() - 0.35) * 0.05 : 0.012), Z]; }; f.folha([q(-L * 0.5, 0), q(0, w), q(L * 0.5, 0), q(0, -w)], F[k % 5].map((c) => c * (0.62 + 0.5 * r()))); }
  for (let k = 0; k < 22; k++) { const a = r() * PI2, d = 0.45 + r() * 0.5, b = a + 1.57 + (r() - 0.5), L = 0.25 + r() * 0.3, y = Math.max(0, Y(Math.cos(a) * d, Math.sin(a) * d)) + 0.035; f.tubo([[Math.cos(a) * d - Math.cos(b) * L / 2, y, Math.sin(a) * d - Math.sin(b) * L / 2], [Math.cos(a) * d, y + 0.05, Math.sin(a) * d], [Math.cos(a) * d + Math.cos(b) * L / 2, y - 0.01, Math.sin(a) * d + Math.sin(b) * L / 2]], 0.012, 0.007, lin('#54422c'), 3); } return f.fecha();
}
/** toca: terra revirada em volta de uma boca escura, com o monte escavado atrás */
function toca() {
  const r = sorteador(811), f = new Forma(), cor = (h, k) => lin(h).map((q) => q * k), t1 = lin('#7d6244'), t2 = lin('#3a2a1b');
  // monte: várias porções de terra sobrepostas, mais altas atrás da entrada
  for (const [x, y, z, a, b, c, k] of [[0, -0.20, -0.36, 0.98, 0.56, 0.66, 1], [-0.42, -0.14, -0.10, 0.52, 0.38, 0.50, 0.9], [0.44, -0.15, -0.08, 0.50, 0.37, 0.52, 0.95], [-0.16, -0.06, -0.52, 0.50, 0.42, 0.40, 1.08], [0.30, -0.08, -0.46, 0.46, 0.40, 0.42, 1.0], [-0.66, -0.10, 0.22, 0.30, 0.20, 0.34, 0.88], [0.68, -0.10, 0.24, 0.29, 0.20, 0.33, 0.92]]) f.bola([x, y, z], a, b, c, t1.map((q) => q * k), t2, 11, 6);
  // entrada: da terra úmida ao escuro, em camadas, sob o beiral do monte
  for (const [z, rx, ry, rz, y, h] of [[0.36, 0.52, 0.055, 0.40, 0.015, '#4a3421'], [0.33, 0.44, 0.060, 0.33, 0.020, '#2f2014'], [0.27, 0.37, 0.062, 0.26, 0.026, '#1b120a'], [0.20, 0.31, 0.066, 0.20, 0.030, '#0c0805']]) f.bola([0, y, z], rx, ry, rz, lin(h), lin(h), 14, 4);
  f.bola([0, 0.06, 0.10], 0.33, 0.17, 0.12, lin('#090604'), lin('#090604'), 10, 4); f.tubo(Array.from({ length: 9 }, (_, k) => { const a = Math.PI * k / 8; return [Math.cos(a) * 0.42, 0.015 + Math.sin(a) * 0.205 + 0.012 * Math.sin(k * 2.3), 0.13 + 0.02 * Math.sin(k * 1.7)]; }), 0.085, 0.085, cor('#5f4830', 1), 7);
  // crosta quebrada sobre o monte
  for (let k = 0; k < 64; k++) { const a = r() * PI2, d = Math.sqrt(r()) * 0.92, x = Math.cos(a) * d * 0.9, z = -0.30 + Math.sin(a) * d * 0.62, y = -0.20 + 0.56 * Math.sqrt(Math.max(0, 1 - (x / 0.98) ** 2 - ((z + 0.36) / 0.66) ** 2)); if (y < 0) continue; const c = 0.035 + 0.05 * r(); f.bola([x, y, z], c * (1 + r()), c * 0.5, c * (1 + 0.8 * r()), cor('#7d6244', 0.72 + 0.5 * r()), t2, 6, 3); }
  // torrões e terra solta jogada para os lados e para a frente
  for (let k = 0; k < 96; k++) { const a = r() * PI2, d = 0.72 + 0.62 * r() ** 1.6, x = Math.cos(a) * d, z = 0.08 + Math.sin(a) * d * 0.92, c = 0.014 + 0.045 * r() ** 2.2; if (Math.abs(x) < 0.34 && z > 0.2) continue; f.bola([x, c * 0.15, z], c * (0.9 + r()), c * (0.45 + 0.3 * r()), c * (0.9 + 0.8 * r()), cor('#76603f', 0.62 + 0.55 * r()), t2, 5, 3); }
  for (let k = 0; k < 9; k++) { const a = r() * PI2, d = 0.55 + r() * 0.5, y = d < 0.8 ? 0.16 : 0.03; f.tubo([[Math.cos(a) * d, y, Math.sin(a) * d - 0.2], [Math.cos(a) * d + 0.10, y + 0.05, Math.sin(a) * d - 0.12], [Math.cos(a) * d + 0.24, y - 0.05, Math.sin(a) * d - 0.05]], 0.009, 0.004, lin('#4d3b26'), 3); } return f.fecha();
}
const OVOS = 6;
const ovo = () => new Forma().bola([0, 0, 0], 0.062, 0.062, 0.092, lin('#efe7d2'), lin('#c9bfa4'), 9, 6).fecha();
const casca = () => { const f = new Forma(), c = lin('#e6ddc6'), r = sorteador(9); for (let k = 0; k < 7; k++) { const a = r() * PI2, d = r() * 0.16, s = 0.03 + r() * 0.035, x = Math.cos(a) * d, z = Math.sin(a) * d; f.folha([[x - s, 0.01, z], [x, 0.03 + r() * 0.03, z - s], [x + s, 0.012, z], [x, 0.0, z + s]], c); } return f.fecha(); };

export class Ninhos {
  constructor(f) {
    this.f = f; this.L = []; const mat = atmosfera(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), () => {}, 'ninho'); this.mat = mat; this.grupo = new THREE.Group(); this.grupo.name = 'ninhos'; const I = (g, n) => { const m = new THREE.InstancedMesh(g, mat, n); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; this.grupo.add(m); return m; }; this.mM = I(monte(), 14); this.mM.castShadow = true; this.mT = I(toca(), 10); this.mT.castShadow = true; this.soltos = []; this.mO = I(ovo(), 96); this.mC = I(casca(), 12); this.o = new THREE.Object3D(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.cima = new THREE.Vector3(0, 1, 0); this.sujo = true;
  }
  /** terreno seco, plano, livre e perto da água */
  static serve(x, z, k = 1) { const h = alturaEm(x, z), m = margemEm(x, z); if (h < 0.28 || h > 2.2 || m < 1.2 || m > 16) return false; const d = 1.1 * k, t = Math.max(Math.abs(alturaEm(x + d, z) - alturaEm(x - d, z)), Math.abs(alturaEm(x, z + d) - alturaEm(x, z - d))); return t < 0.55 * k && !colide(x, z, 0.9 * k, h - 0.2, h + 0.8, emp); }
  cria({ x, z, especie, cfg, p = 0, grupo = null, meu = false, aberto = false }) { const k = 0.62 + cfg.comprimento * 0.075, sub = !!cfg.escava && !aberto, n = { ninho: true, vivo: true, sub, ovos: OVOS, id: 'n' + ++serie, especie, cfg, nome: `${sub ? 'Toca' : 'Ninho'} de ${cfg.curto ?? cfg.nome}`, e: { x, y: alturaEm(x, z), z }, S: k, k, p, grupo, meu, comida: [], t: 0, est: 'aberto', gira: (x * 7 + z * 3) % 6.28, dCam: 0 }; n.recebe = (b, de) => this.recebe(n, b, de); this.L.push(n); if (grupo) grupo.ninho = n; this.sujo = true; return n; }
  tira(n) { n.vivo = false; if (n.grupo?.ninho === n) n.grupo.ninho = null; this.L = this.L.filter((x) => x !== n); this.sujo = true; }
  /** um ladrão tira um ovo; sem ovos, o ninho se perde */
  tiraOvo(n, ladrao) {
    if (!n.vivo || n.est !== 'aberto' || n.ovos < 1) return null; n.ovos--; n.p = Math.max(0, n.p - 0.10); this.sujo = true; ladrao.rouba = this.f.t + 6; const S = this, k = n.k * 0.95, o = { miudo: true, ovo: true, tipo: 'ovo', nome: 'Ovo', massa: clamp(0.11 * n.cfg.comprimento ** 1.5, 0.5, 3.2), comprimento: 0.18 * k, espessura: 0.09 * k, vivo: false, fora: false, k, enc: 1, e: { x: n.e.x, y: n.e.y + 0.3, z: n.e.z, rumo: 0, vel: 0 }, t: 0 }; o.pontos = (L) => { L.length = 0; L.push([o.e, 0.07 * k, 1]); return L; }; o.some = () => { o.fora = true; o.naBoca = o.solto = null; }; o.come = () => { o.some(); return 1; }; this.soltos.push(o);
    this.f.eventos.roubo?.(n, ladrao, n.ovos); for (const c of this.f.npcs) if (c.vivo && c !== ladrao && c.fase > 2 && !['luta', 'fuga', 'investe'].includes(c.estado) && (n.meu ? c.grupo?.jogador : c.grupo && c.grupo === n.grupo) && Math.hypot(c.e.x - n.e.x, c.e.z - n.e.z) < 55) c.muda('investe', ladrao); if (n.ovos < 1) { this.f.eventos.ninhoPerdido?.(n, ladrao); this.tira(n); } return o;
  }
  /** quanto uma presa vale para o ninho: espécies grandes precisam de mais comida; nada enche de uma vez */
  static valor(n, b) { return clamp(massaDe(b) / (0.95 * n.cfg.comprimento ** 1.85), 0.08, 0.40); }
  recebe(n, b, de) { if (!n.vivo || n.p >= 1) return 0; const v = Ninhos.valor(n, b); n.comida.push({ b, t: 0, v }); b.reservado = true; this.f.eventos.ninhoComida?.(n, b, v, de); return v; }
  soma(n, v) { const a = n.p; n.p = Math.min(1, n.p + v); if (n.p >= 1 && a < 1) { n.est = 'chocando'; n.t = 0; this.f.eventos.chocando?.(n); } }
  /** ninho em que a boca do animal já alcança */
  perto(x, z, folga = 0) { let m = null; for (const n of this.L) { const d = Math.hypot(n.e.x - x, n.e.z - z); if (d < 1.2 * n.k + folga && (!m || d < m.d)) m = { n, d }; } return m?.n ?? null; }
  atualiza(dt) {
    if (TERRA.dy !== this.dyA) { this.dyA = TERRA.dy; for (const n of this.L) n.e.y = alturaEm(n.e.x, n.e.z); this.sujo = true; } /* a terra subiu ou desceu em relação à água */
    const f = this.f, P = f.j.cam.pos; for (const n of this.L) {
      n.t += dt; n.dCam = Math.hypot(n.e.x - P.x, n.e.z - P.z); for (const c of n.comida) { c.t += dt; if (c.t > 2.2 && !c.ok) { c.ok = true; if (!c.b.fora) { if (c.b.miudo) c.b.some(); else { c.b.carne = 0; c.b.fora = true; } } c.b.reservado = false; this.soma(n, c.v); } } n.comida = n.comida.filter((c) => !c.ok);
      if (n.est === 'chocando') { if (n.dCam < 40 && (n._o = (n._o ?? 0) - dt) < 0) { n._o = 0.7; f.j.audio.ovo?.(clamp(1 - n.dCam / 40, 0, 1)); } this.sujo = true; if (n.t > 5) { n.est = 'nasceu'; n.t = 0; f.nasceFilhote(n); if (n.grupo?.ninho === n) n.grupo.ninho = null; } } else if (n.est === 'nasceu' && n.t > 60) this.tira(n);
    }
    for (const o of this.soltos) { if (o.fora) continue; o.t += dt; if (o.naBoca) { this.sujo = true; continue; } const s = o.solto; if (s) { this.sujo = true; const g = Math.max(alturaEm(o.e.x, o.e.z), -0.05) + 0.055 * o.k; s.vy -= 9.8 * dt; o.e.x += s.vx * dt; o.e.z += s.vz * dt; o.e.y += s.vy * dt; if (o.e.y < g) { o.e.y = g; s.vx *= 0.5; s.vz *= 0.5; s.vy = 0; } } if (o.t > 70) o.fora = true; } if (this.soltos.some((o) => o.fora)) { this.soltos = this.soltos.filter((o) => !o.fora); this.sujo = true; }
    if (!this.sujo) return; this.sujo = this.L.some((n) => n.est === 'chocando'); const o = this.o; let a = 0, b = 0, c = 0, tc = 0; for (const n of this.L) { const d = 0.9 * n.k; this.v.set(alturaEm(n.e.x - d, n.e.z) - alturaEm(n.e.x + d, n.e.z), 2 * d, alturaEm(n.e.x, n.e.z - d) - alturaEm(n.e.x, n.e.z + d)).normalize(); o.rotation.set(0, n.gira, 0); o.quaternion.premultiply(this.q.setFromUnitVectors(this.cima, this.v)); o.position.set(n.e.x, n.e.y + 0.02, n.e.z); o.scale.setScalar(n.k); o.updateMatrix(); if (n.sub) { if (tc < 10) this.mT.setMatrixAt(tc++, o.matrix); } else if (a < 14) this.mM.setMatrixAt(a++, o.matrix); if (n.est === 'nasceu') { o.position.y += 0.36 * n.k; o.updateMatrix(); if (c < 12) this.mC.setMatrixAt(c++, o.matrix); } const no = n.sub && n.est === 'aberto' ? 0 : n.est === 'nasceu' ? Math.min(4, n.ovos - 1) : n.ovos, tr = n.est === 'chocando' ? 0.10 : 0; const fx = n.sub ? Math.sin(n.gira) * 0.42 * n.k : 0, fz = n.sub ? Math.cos(n.gira) * 0.42 * n.k : 0, fy = n.sub ? 0.12 : 0.37; for (let i = 0; i < no && b < 90; i++) { const g = i * 2.4 + n.gira, d = 0.17 * Math.sqrt(i / 6 + 0.1) * n.k * 1.5; o.position.set(n.e.x + fx + Math.cos(g) * d, n.e.y + fy * n.k + (i === 0 ? 0.03 : 0), n.e.z + fz + Math.sin(g) * d); o.rotation.set(tr * Math.sin(n.t * 31 + i), i * 1.7 + n.gira, 0.3 + tr * Math.sin(n.t * 27 + i * 2)); o.scale.setScalar(n.k * 0.95); o.updateMatrix(); this.mO.setMatrixAt(b++, o.matrix); } }
    for (const q of this.soltos) if (!q.fora && b < 96) { o.position.set(q.e.x, q.e.y, q.e.z); o.rotation.set(0.4, q.e.rumo, 0.3); o.scale.setScalar(q.k * q.enc); o.updateMatrix(); this.mO.setMatrixAt(b++, o.matrix); }
    this.mM.count = a; this.mO.count = b; this.mC.count = c; this.mT.count = tc; for (const m of [this.mM, this.mO, this.mC, this.mT]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
  }
}
