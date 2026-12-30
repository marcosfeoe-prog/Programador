// Toca das onças: um casal escolhe um canto da mata, arruma um abrigo entre as pedras e o alimenta até 100%, quando nasce o filhote.
// A fêmea fica com a cria; o macho sai para caçar e volta trotando com a comida na boca.
import * as THREE from 'three';
import { clamp, sorteador, PI2 } from '../nucleo/util.js';
import { atmosfera } from '../graficos/atmosfera.js';
import { alturaEm, mataEm, margemEm, savanaEm, cerradoEm, TERRA } from '../mundo/relevo.js';
import { colide } from '../mundo/colisao.js';
import { Forma, lin } from './miudos.js';

const emp = { x: 0, z: 0 }; let serie = 0;
/** abrigo de pedras com entrada escura, raízes e cama de folhas secas */
function abrigo() {
  const r = sorteador(661), f = new Forma(), p1 = lin('#7d7a70'), p2 = lin('#3c3a34'), mu = lin('#5f6b3e'), k = (c, q) => c.map((v) => v * q);
  for (const [x, y, z, a, b, c, q] of [[-0.95, 0.22, 0.05, 0.62, 0.62, 0.72, 1], [0.98, 0.20, 0.02, 0.60, 0.58, 0.70, 0.92], [0.02, 0.30, -0.78, 0.95, 0.72, 0.52, 0.86], [0.0, 0.98, -0.18, 1.20, 0.30, 0.86, 1.06], [-0.62, 0.84, -0.42, 0.55, 0.34, 0.50, 0.95], [0.66, 0.80, -0.46, 0.52, 0.32, 0.48, 1.0], [-1.38, 0.02, 0.50, 0.40, 0.30, 0.42, 0.9], [1.36, 0.0, 0.55, 0.36, 0.26, 0.38, 1.02]]) { const n = f.p.length / 3; f.bola([x, y, z], a, b, c, k(p1, q), k(p2, q), 11, 7); for (let i = n; i < f.p.length / 3; i++) { const X = f.p[3 * i], Y = f.p[3 * i + 1], Z = f.p[3 * i + 2], w = 1 + 0.15 * Math.sin(X * 3.4 + Z * 2.6 + q * 9) + 0.10 * Math.sin(Y * 5.3 - X * 3.1) + 0.05 * Math.sin(Z * 9 + Y * 7); f.p[3 * i] = x + (X - x) * w; f.p[3 * i + 1] = y + (Y - y) * w; f.p[3 * i + 2] = z + (Z - z) * w; } }
  for (const [z, rx, ry, h] of [[0.30, 0.52, 0.40, '#1a1712'], [0.12, 0.48, 0.38, '#0d0b08'], [-0.10, 0.44, 0.34, '#060504']]) f.bola([0, 0.34, z - 0.28], rx, ry, 0.20, lin(h), lin(h), 12, 6);
  for (let i = 0; i < 26; i++) { const a = r() * PI2, d = 0.3 + r() * 0.9; f.bola([Math.cos(a) * d * 1.05, 1.14 + r() * 0.12 - d * 0.16, -0.18 + Math.sin(a) * d * 0.7], 0.10 + 0.12 * r(), 0.03, 0.09 + 0.10 * r(), mu, k(mu, 0.6), 6, 3); } // musgo no teto
  const F = ['#7c6a38', '#8f7a40', '#5e5a2c', '#6f5230'].map(lin); for (let i = 0; i < 120; i++) { const a = r() * PI2, d = Math.sqrt(r()) * 1.15, x = Math.cos(a) * d * 0.9, z = 0.62 + Math.sin(a) * d * 0.7, b = r() * PI2, L = 0.08 + r() * 0.10, w = 0.018 + 0.02 * r(), dx = Math.cos(b), dz = Math.sin(b), y = 0.015 + r() * 0.04; f.folha([[x - dx * L, y, z - dz * L], [x - dz * w, y + 0.012, z + dx * w], [x + dx * L, y, z + dz * L], [x + dz * w, y + 0.006, z - dx * w]], k(F[i % 4], 0.7 + 0.5 * r())); }
  for (const s of [1, -1]) f.tubo([[s * 0.2, 1.22, -0.3], [s * 0.85, 1.02, 0.2], [s * 1.12, 0.45, 0.55], [s * 1.25, -0.05, 0.85]], 0.055, 0.03, lin('#4d3b26'), 5); const g = f.fecha(); g.computeVertexNormals(); return g;
}
function pedaco() { const f = new Forma().bola([0, 0, 0], 0.085, 0.055, 0.12, lin('#5c1c14'), lin('#340b08'), 8, 5).bola([0.03, 0.02, 0.07], 0.05, 0.04, 0.06, lin('#74352a'), lin('#42110c'), 6, 4).tubo([[-0.02, 0, -0.10], [-0.03, 0.01, -0.19]], 0.016, 0.013, lin('#e8dcc4'), 5); return f.fecha(); }

export class Tocas {
  constructor(f, mat) { this.f = f; this.L = []; this.grupo = new THREE.Group(); this.grupo.name = 'tocas'; const I = (g, n) => { const m = new THREE.InstancedMesh(g, mat, n); m.count = 0; m.frustumCulled = false; m.receiveShadow = m.castShadow = true; this.grupo.add(m); return m; }; const pedra = atmosfera(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), (s) => { s.uniforms.tPe = { value: f.j.tex?.pedra ?? null }; s.vertexShader = 'varying vec3 vPd, vNd;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPd = position; vNd = normal;'); s.fragmentShader = 'uniform sampler2D tPe; varying vec3 vPd, vNd;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n { vec3 a = abs(normalize(vNd)); a = pow(a, vec3(3.0)); a /= a.x + a.y + a.z; vec3 t = texture2D(tPe, vPd.zy * 0.55).rgb * a.x + texture2D(tPe, vPd.xz * 0.55).rgb * a.y + texture2D(tPe, vPd.xy * 0.55).rgb * a.z; float cl = dot(diffuseColor.rgb, vec3(0.33)); float pd = smoothstep(0.025, 0.06, cl); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * t * 6.2, pd * step(diffuseColor.r, diffuseColor.g * 1.16)); }'); }, 'toca'); this.mT = I(abrigo(), 8); this.mT.material = pedra; this.mC = I(pedaco(), 24); this.o = new THREE.Object3D(); this.sujo = true; this.t = 3; }
  /** canto seco e plano da mata, longe da água e de troncos */
  static serve(x, z) { const h = alturaEm(x, z); if (h < 0.7 || h > 14 || margemEm(x, z) < 9 || (mataEm(x, z) < 0.22 && savanaEm(x, z) + cerradoEm(x, z) < 0.5)) return false; const d = 1.6, t = Math.max(Math.abs(alturaEm(x + d, z) - alturaEm(x - d, z)), Math.abs(alturaEm(x, z + d) - alturaEm(x, z - d))); return t < 0.75 && !colide(x, z, 1.7, h - 0.2, h + 1, emp); }
  lugar(x, z, r = 34) { const f = this.f; for (let i = 0; i < 60; i++) { const a = f.r() * PI2, d = Math.sqrt(f.r()) * r, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (Tocas.serve(X, Z)) return { x: X, z: Z }; } return null; }
  cria(pai, mae, { x, z, p = 0.04, meu = false }) { const t = { toca: true, id: 't' + ++serie, vivo: true, x, z, e: { x, y: alturaEm(x, z), z }, p, pai, mae, filhotes: [], est: 'aberta', t: 0, meu, comida: 0, gira: this.f.r() * PI2, dCam: 99, k: 1 }; for (const o of [pai, mae]) if (o) { o.toca = t; o.lar = { x, z, r: o === mae ? 13 : 62 }; } this.L.push(t); this.sujo = true; return t; }
  tira(t) { t.vivo = false; for (const o of [t.pai, t.mae, ...t.filhotes]) if (o?.toca === t) o.toca = null; this.L = this.L.filter((q) => q !== t); this.sujo = true; }
  soma(t, v) { if (t.est !== 'aberta') { for (const c of t.filhotes) if (c.vivo) c.fome = Math.max(0, c.fome - v * 1.6); return; } const a = t.p; t.p = Math.min(1, t.p + v); if (t.p >= 1 && a < 1) { t.est = 'nascendo'; t.t = 0; this.f.eventos.tocaCheia?.(t); } }
  /** comida entregue na porta da toca */
  recebe(t, v, de) { t.comida = Math.min(5, t.comida + 1); t.tc = 0; this.sujo = true; this.soma(t, v); this.f.eventos.tocaComida?.(t, v, de); }

  atualiza(dt) {
    const f = this.f, P = f.j.cam.pos; if (TERRA.dy !== this.dyA) { this.dyA = TERRA.dy; for (const t of this.L) t.e.y = alturaEm(t.x, t.z); this.sujo = true; } for (const t of this.L) {
      t.t += dt; t.dCam = Math.hypot(t.x - P.x, t.z - P.z); if (t.est === 'aberta' && t.dCam > 75 && t.pai?.vivo && !t.meu) this.soma(t, dt / 460); // longe dos olhos, o macho segue caçando
      if (t.comida > 0 && (t.tc = (t.tc ?? 0) + dt) > 7) { t.tc = 0; t.comida--; this.sujo = true; } if (t.est === 'nascendo' && t.t > 4) { t.est = 'nasceu'; t.t = 0; f.nasceOncinha(t); } if (!t.mae?.vivo && !t.pai?.vivo && !t.filhotes.some((c) => c.vivo)) this.tira(t); else if (t.est === 'nasceu' && t.t > 60 && !t.filhotes.some((c) => c.vivo && c.filhote)) this.tira(t); // a cria cresceu e foi embora
    }
    if ((this.t -= dt) < 0) { this.t = 1; this.#casais(); } if (this.sujo) this.#desenha();
  }
  /** solitárias que se encontram podem formar casal; casal sem toca procura um lugar para fazer uma */
  #casais() {
    const f = this.f, L = f.oncas.filter((o) => o.vivo && !o.fora && !o.fantoche && o.fase > 3 && !o.humano && !(o.grupo && o.grupo.lider !== o)), calma = (o) => ['ronda', 'junto', 'descansa'].includes(o.estado); for (const m of L) {
      if (m.sexo !== 'M') continue; if (!m.par?.vivo) { m.par = null; const q = L.find((x) => x.sexo === 'F' && x.especie === m.especie && !x.par?.vivo && calma(x) && calma(m) && x.distancia(m) < 18); if (q && f.r() < 0.05 && L.filter((x) => x.par).length < L.length * 0.6) { m.par = q; q.par = m; q.lar = m.lar; f.eventos.casalOnca?.(m, q); } continue; }
      const q = m.par; if (m.toca || q.toca || (m.tToca ?? 0) > f.t || !calma(m) || !calma(q) || m.distancia(q) > 40) continue; m.tToca = f.t + 40; const p = this.lugar(m.lar.x, m.lar.z); if (!p) continue; m.tToca = f.t + 500; m.muda('faztoca'); q.muda('faztoca'); m.obra = q.obra = { ...p, t: 0 }; }
  }
  #desenha() {
    this.sujo = false; const o = this.o; let n = 0, c = 0; for (const t of this.L) { if (n >= 8) break; o.position.set(t.x, t.e.y - 0.08, t.z); o.rotation.set(0, t.gira, 0); o.scale.setScalar(1.05); o.updateMatrix(); this.mT.setMatrixAt(n++, o.matrix); for (let i = 0; i < t.comida && c < 24; i++) { const a = t.gira + 0.35 * (i - 2), d = 1.35 + 0.22 * (i % 2), x = t.x + Math.sin(a) * d, z = t.z + Math.cos(a) * d; o.position.set(x, alturaEm(x, z) + 0.05, z); o.rotation.set(0.3, a + i * 1.9, 0.2); o.scale.setScalar(1.25); o.updateMatrix(); this.mC.setMatrixAt(c++, o.matrix); } }
    this.nC = c; this.mT.count = n; this.mT.instanceMatrix.needsUpdate = true; this.carnes([]);
  }
  /** pedaços de carne que as onças levam na boca */
  carnes(L = this.f.oncas) { let c = this.nC ?? 0; const o = this.o; for (const q of L) { if (!q.carne_ || !q.vivo || !q.m.raiz.visible || c >= 24) continue; const F = q.anim.tresPontos.focinho; o.position.set(F.x, F.y - 0.03 * q.S, F.z); o.rotation.set(0.1, q.e.rumo + 1.5, 0.25); o.scale.setScalar(1.15 * Math.max(0.5, q.S)); o.updateMatrix(); this.mC.setMatrixAt(c++, o.matrix); } this.mC.count = c; this.mC.visible = c > 0; if (c) this.mC.instanceMatrix.needsUpdate = true; }
}
