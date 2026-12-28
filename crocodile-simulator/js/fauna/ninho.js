// Ninho: monte de lama e folhas com ovos. Os adultos trazem comida para a guarda do ninho; em 100% nasce um filhote.
import * as THREE from 'three';
import { clamp, sorteador, PI2 } from '../nucleo/util.js';
import { atmosfera } from '../graficos/atmosfera.js';
import { alturaEm, margemEm } from '../mundo/relevo.js';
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
const ovo = () => new Forma().bola([0, 0, 0], 0.062, 0.062, 0.092, lin('#efe7d2'), lin('#c9bfa4'), 9, 6).fecha();
const casca = () => { const f = new Forma(), c = lin('#e6ddc6'), r = sorteador(9); for (let k = 0; k < 7; k++) { const a = r() * PI2, d = r() * 0.16, s = 0.03 + r() * 0.035, x = Math.cos(a) * d, z = Math.sin(a) * d; f.folha([[x - s, 0.01, z], [x, 0.03 + r() * 0.03, z - s], [x + s, 0.012, z], [x, 0.0, z + s]], c); } return f.fecha(); };

export class Ninhos {
  constructor(f) {
    this.f = f; this.L = []; const mat = atmosfera(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), () => {}, 'ninho'); this.mat = mat; this.grupo = new THREE.Group(); this.grupo.name = 'ninhos'; const I = (g, n) => { const m = new THREE.InstancedMesh(g, mat, n); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; this.grupo.add(m); return m; }; this.mM = I(monte(), 12); this.mM.castShadow = true; this.mO = I(ovo(), 72); this.mC = I(casca(), 12); this.o = new THREE.Object3D(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.cima = new THREE.Vector3(0, 1, 0); this.sujo = true;
  }
  /** terreno seco, plano, livre e perto da água */
  static serve(x, z, k = 1) { const h = alturaEm(x, z), m = margemEm(x, z); if (h < 0.28 || h > 2.2 || m < 1.2 || m > 16) return false; const d = 1.1 * k, t = Math.max(Math.abs(alturaEm(x + d, z) - alturaEm(x - d, z)), Math.abs(alturaEm(x, z + d) - alturaEm(x, z - d))); return t < 0.55 * k && !colide(x, z, 0.9 * k, h - 0.2, h + 0.8, emp); }
  cria({ x, z, especie, cfg, p = 0, grupo = null, meu = false }) { const k = 0.62 + cfg.comprimento * 0.075, n = { ninho: true, vivo: true, id: 'n' + ++serie, especie, cfg, nome: `Ninho de ${cfg.nome}`, e: { x, y: alturaEm(x, z), z }, S: k, k, p, grupo, meu, comida: [], t: 0, est: 'aberto', gira: (x * 7 + z * 3) % 6.28, dCam: 0 }; n.recebe = (b, de) => this.recebe(n, b, de); this.L.push(n); if (grupo) grupo.ninho = n; this.sujo = true; return n; }
  tira(n) { n.vivo = false; if (n.grupo?.ninho === n) n.grupo.ninho = null; this.L = this.L.filter((x) => x !== n); this.sujo = true; }
  /** quanto uma presa vale para o ninho: espécies grandes precisam de mais comida; nada enche de uma vez */
  static valor(n, b) { return clamp(massaDe(b) / (0.95 * n.cfg.comprimento ** 1.85), 0.08, 0.40); }
  recebe(n, b, de) { if (!n.vivo || n.p >= 1) return 0; const v = Ninhos.valor(n, b); n.comida.push({ b, t: 0, v }); b.reservado = true; this.f.eventos.ninhoComida?.(n, b, v, de); return v; }
  soma(n, v) { const a = n.p; n.p = Math.min(1, n.p + v); if (n.p >= 1 && a < 1) { n.est = 'chocando'; n.t = 0; this.f.eventos.chocando?.(n); } }
  /** ninho em que a boca do animal já alcança */
  perto(x, z, folga = 0) { let m = null; for (const n of this.L) { const d = Math.hypot(n.e.x - x, n.e.z - z); if (d < 1.2 * n.k + folga && (!m || d < m.d)) m = { n, d }; } return m?.n ?? null; }
  atualiza(dt) {
    const f = this.f, P = f.j.cam.pos; for (const n of this.L) {
      n.t += dt; n.dCam = Math.hypot(n.e.x - P.x, n.e.z - P.z); for (const c of n.comida) { c.t += dt; if (c.t > 2.2 && !c.ok) { c.ok = true; if (!c.b.fora) { if (c.b.miudo) c.b.some(); else { c.b.carne = 0; c.b.fora = true; } } c.b.reservado = false; this.soma(n, c.v); } } n.comida = n.comida.filter((c) => !c.ok);
      if (n.est === 'chocando') { if (n.dCam < 40 && (n._o = (n._o ?? 0) - dt) < 0) { n._o = 0.7; f.j.audio.ovo?.(clamp(1 - n.dCam / 40, 0, 1)); } this.sujo = true; if (n.t > 5) { n.est = 'nasceu'; n.t = 0; f.nasceFilhote(n); if (n.grupo?.ninho === n) n.grupo.ninho = null; } } else if (n.est === 'nasceu' && n.t > 60) this.tira(n);
    }
    if (!this.sujo) return; this.sujo = this.L.some((n) => n.est === 'chocando'); const o = this.o; let a = 0, b = 0, c = 0; for (const n of this.L) { const d = 0.9 * n.k; this.v.set(alturaEm(n.e.x - d, n.e.z) - alturaEm(n.e.x + d, n.e.z), 2 * d, alturaEm(n.e.x, n.e.z - d) - alturaEm(n.e.x, n.e.z + d)).normalize(); o.rotation.set(0, n.gira, 0); o.quaternion.premultiply(this.q.setFromUnitVectors(this.cima, this.v)); o.position.set(n.e.x, n.e.y + 0.02, n.e.z); o.scale.setScalar(n.k); o.updateMatrix(); if (a < 12) this.mM.setMatrixAt(a++, o.matrix); if (n.est === 'nasceu') { o.position.y += 0.36 * n.k; o.updateMatrix(); if (c < 12) this.mC.setMatrixAt(c++, o.matrix); } const no = n.est === 'nasceu' ? 4 : 6, tr = n.est === 'chocando' ? 0.10 : 0; for (let i = 0; i < no && b < 72; i++) { const g = i * 2.4 + n.gira, d = 0.17 * Math.sqrt(i / 6 + 0.1) * n.k * 1.5; o.position.set(n.e.x + Math.cos(g) * d, n.e.y + 0.37 * n.k + (i === 0 ? 0.03 : 0), n.e.z + Math.sin(g) * d); o.rotation.set(tr * Math.sin(n.t * 31 + i), i * 1.7 + n.gira, 0.3 + tr * Math.sin(n.t * 27 + i * 2)); o.scale.setScalar(n.k * 0.95); o.updateMatrix(); this.mO.setMatrixAt(b++, o.matrix); } }
    this.mM.count = a; this.mO.count = b; this.mC.count = c; for (const m of [this.mM, this.mO, this.mC]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
  }
}
