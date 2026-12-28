// Peixes do mar: sardinhas em bola, tainhas, budiões do recife, xaréus e arraias. Cada tipo é um único desenho instanciado; os cardumes
// ficam em volta do jogador enquanto ele está no litoral, abrem caminho para quem passa e servem de alimento.
import * as THREE from 'three';
import { clamp, lerp, suave, sorteador, anguloCurto, PI2 } from '../nucleo/util.js';
import { atmosfera, U } from '../graficos/atmosfera.js';
import { alturaEm, marEm, recifeEm } from '../mundo/relevo.js';
import { Forma, lin } from './miudos.js';

const TIPOS = { // n peixes por cardume, d distância entre eles, comp comprimento (m), min tamanho de crocodilo que consegue engolir
  sardinha: { nome: 'Sardinha', n: 26, d: 0.30, comp: 0.21, massa: 0.17, v: 1.0, foge: 4.4, min: 0, y: [0.10, 0.6], cor: ['#ffffff', '#e8f2f6'] },
  tainha: { nome: 'Tainha', n: 9, d: 0.8, comp: 0.46, massa: 0.75, v: 0.8, foge: 3.9, min: 1.0, y: [0.2, 0.7], cor: ['#d9dfda', '#c3ccc8'] },
  budiao: { nome: 'Budião', n: 8, d: 1.0, comp: 0.36, massa: 0.5, v: 0.45, foge: 3.0, min: 0.8, y: [0.03, 0.3], recife: true, cor: ['#2fa7c9', '#e8a72c', '#d9543f', '#7a5bd0', '#3fbf7f', '#f0d23c'] },
  xareu: { nome: 'Xaréu', n: 7, d: 1.5, comp: 0.90, massa: 2.4, v: 1.7, foge: 5.6, min: 3.0, y: [0.25, 0.75], cor: ['#cfd6d8', '#b9c4bf'] },
  arraia: { nome: 'Arraia', n: 1, d: 0, comp: 1.25, massa: 3.4, v: 0.6, foge: 3.0, min: 3.8, y: [0.0, 0.06], cor: ['#8d7a5c', '#6f6653'] },
};
/** peixe de 1 m de comprimento, mais alto ou mais esguio conforme o tipo */
function peixe(alt, larg, dorso, ventre, cauda) { const d = lin(dorso), p = lin(ventre), c = lin(cauda); return new Forma().bola([0, 0, 0.06], larg, alt, 0.40, d, p, 9, 9).folha([[0, 0, -0.30], [0, alt * 1.25, -0.52], [0, alt * 0.12, -0.42], [0, -alt * 1.25, -0.52]], c).folha([[0, alt * 0.92, 0.14], [0, alt * 1.62, 0.0], [0, alt * 1.02, -0.20]], c).folha([[0, -alt * 0.88, -0.02], [0, -alt * 1.5, -0.14], [0, -alt * 0.80, -0.20]], c).folha([[larg * 0.9, -alt * 0.1, 0.20], [larg * 2.8, -alt * 0.45, 0.06], [larg * 0.9, -alt * 0.35, 0.10]], c).folha([[-larg * 0.9, -alt * 0.1, 0.20], [-larg * 2.8, -alt * 0.45, 0.06], [-larg * 0.9, -alt * 0.35, 0.10]], c).bola([larg * 0.80, alt * 0.20, 0.36], 0.010, 0.020, 0.020, lin('#0c0c0a'), lin('#0c0c0a'), 5, 4).bola([-larg * 0.80, alt * 0.20, 0.36], 0.010, 0.020, 0.020, lin('#0c0c0a'), lin('#0c0c0a'), 5, 4).fecha(); }
function arraia() { const d = lin('#d8cdb4'), b = lin('#f2ecdf'), f = new Forma().bola([0, 0.02, 0.05], 0.16, 0.055, 0.30, d, b, 9, 6); for (const s of [1, -1]) f.folha([[s * 0.05, 0.03, 0.34], [s * 0.34, 0.02, 0.18], [s * 0.52, 0.01, -0.02], [s * 0.34, 0.01, -0.14], [s * 0.08, 0.02, -0.24]], d, [0, 0.45, 1, 0.55, 0]); f.tubo([[0, 0.02, -0.2], [0, 0.03, -0.45], [0, 0.01, -0.78]], 0.018, 0.003, d, 4); for (const s of [1, -1]) f.bola([s * 0.07, 0.075, 0.22], 0.018, 0.014, 0.022, lin('#141210'), lin('#141210'), 5, 4); return f.fecha(); }
const FORMA = { sardinha: () => peixe(0.105, 0.052, '#3f5f78', '#eef4f5', '#8fa3a8'), tainha: () => peixe(0.11, 0.075, '#68777a', '#f0f0ea', '#8c9690'), budiao: () => peixe(0.17, 0.075, '#ffffff', '#f7e9d2', '#ffd9b0'), xareu: () => peixe(0.19, 0.065, '#5d7078', '#f1f4f2', '#c9b45a'), arraia };
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _c = new THREE.Color();

export class Cardumes {
  constructor(f) {
    this.f = f; this.r = sorteador(5171); this.t = 0; this.grupo = new THREE.Group(); this.grupo.name = 'cardumes'; this.L = []; this.malha = {}; this.perto = 0;
    const mat = (k, v) => atmosfera(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), (s) => { s.uniforms.uTempo = U.uTempo; s.vertexShader = 'attribute float aA, iF; uniform float uTempo; varying vec3 vPe;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPe = vec3(position.zy, iF);' + v); s.fragmentShader = 'varying vec3 vPe;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n { float es = texture2D(uRuido, vPe.xy * vec2(1.7, 2.6) + vPe.z).g; diffuseColor.rgb *= 0.74 + 0.62 * es; }'); }, 'mar' + k), nado = mat('N', 'transformed.x += sin(uTempo * (9.0 + iF * 3.0) + iF * 40.0 - position.z * 5.2) * 0.17 * max(0.0, 0.30 - position.z) * (0.8 + 0.4 * iF) + 0.0 * aA;'), asa = mat('A', 'transformed.y += aA * 0.17 * sin(uTempo * 2.6 + iF * 9.0 - abs(position.x) * 3.0 - position.z * 2.0);');
    for (const k in TIPOS) { const n = { sardinha: 260, tainha: 64, budiao: 64, xareu: 40, arraia: 9 }[k], g = FORMA[k](), I = new THREE.InstancedMesh(g, k === 'arraia' ? asa : nado, n); g.setAttribute('iF', new THREE.InstancedBufferAttribute(new Float32Array(n).map(() => this.r()), 1)); I.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); I.count = 0; I.visible = false; I.frustumCulled = false; I.instanceMatrix.setUsage(THREE.DynamicDrawUsage); I.userData.max = n; this.grupo.add(I); this.malha[k] = I; }
  }
  /** nível de população: quantos cardumes de cada tipo */
  quantidade(k) { this.L = []; const N = { sardinha: Math.round(5 * k), tainha: Math.round(3.4 * k), budiao: Math.round(4 * k), xareu: Math.round(2.6 * k), arraia: Math.round(4 * k) }; for (const t in N) for (let i = 0; i < N[t]; i++) this.L.push(this.#cardume(t)); }
  #cardume(t) { const T = TIPOS[t], r = this.r, g = { t, T, x: 1e6, z: 0, y: -2, rm: r() * PI2, longe: true, tR: r(), fase: r() * 60, peixes: [] }, R = T.d * Math.cbrt(T.n) * 0.62; for (let i = 0; i < T.n; i++) { let a, b, c; do { a = r() * 2 - 1; b = r() * 2 - 1; c = r() * 2 - 1; } while (a * a + b * b + c * c > 1); const cor = _c.set(T.cor[Math.floor(r() * T.cor.length)]); g.peixes.push(this.#peixe(T, { ox: a * R, oy: b * R * 0.55, oz: c * R * 1.6, k: T.comp * (0.82 + r() * 0.4), cor: [cor.r, cor.g, cor.b], w: r() * PI2 })); } return g; }
  #peixe(T, o) { const p = { miudo: true, tipo: 'peixe', nome: T.nome, d: { min: T.min }, massa: T.massa, comprimento: o.k, espessura: 0.16 * o.k, vivo: true, fora: false, e: { x: 0, y: -2, z: 0, rumo: 0, vel: 0 }, vx: 0, vy: 0, vz: 0, volta: 0, ...o }; p.pontos = (L) => { L.length = 0; L.push([p.e, 0.16 * p.k + 0.03, 1]); return L; }; p.some = () => { p.fora = true; p.vivo = true; p.solto = p.naBoca = null; p.enc = 1; p.volta = 16 + 10 * this.r(); }; p.come = () => { p.some(); return 1; }; return p; }
  /** muda o cardume para um lugar novo do mar perto da câmera, fora da vista */
  #poe(g, P) {
    const r = this.r; for (let i = 0; i < 12; i++) { const a = r() * PI2, R = 11 + r() * 34, x = P.x + Math.cos(a) * R, z = P.z + Math.sin(a) * R; if (marEm(x, z) < 0.4) continue; const h = alturaEm(x, z); if (h > -(g.T.comp * 1.5 + 0.7) || (g.T.recife && recifeEm(x, z) < 0.25)) continue; if (R < 30 && this.f._f.containsPoint(_p.set(x, h * 0.5, z))) continue;
      g.x = x; g.z = z; g.y = this.#prof(g, h); g.rm = r() * PI2; g.longe = false; for (const p of g.peixes) { p.fora = false; p.vivo = true; p.naBoca = p.solto = null; p.enc = 1; p.vx = p.vy = p.vz = 0; Object.assign(p.e, { x: x + p.ox, y: Math.max(h + 0.1, g.y + p.oy), z: z + p.oz, rumo: g.rm }); } return true; } return false;
  }
  #prof(g, h) { const [a, b] = g.T.y; return h + clamp(-h * lerp(a, b, 0.5 + 0.5 * Math.sin(this.t * 0.07 + g.fase)), g.T.comp * 0.18 + 0.05, -h - 0.25); }

  atualiza(dt, cam, submersa) {
    const f = this.f, J = f.jogador, P = cam.position; this.t += dt; const perto = marEm(P.x, P.z) > 0.02 || marEm(P.x + 40, P.z) > 0.2 || marEm(P.x - 40, P.z) > 0.2 || marEm(P.x, P.z + 40) > 0.2 || marEm(P.x, P.z - 40) > 0.2; this.grupo.visible = perto; if (!perto) return; const cont = {}, medo = (this._md ??= []); medo.length = 0;
    for (const c of f.crocs) if (c.vivo && Math.abs(c.e.x - P.x) < 70 && Math.abs(c.e.z - P.z) < 70 && c.e.nadar > 0.3) medo.push([c.anim.tresPontos.cabeca, 0.9 + 1.5 * c.corpo, Math.abs(c.e.vel)]); for (const g of f.gigantes) if (g.vivo && Math.abs(g.e.x - P.x) < 80 && Math.abs(g.e.z - P.z) < 80) medo.push([g.anim.tresPontos.cabeca, 2 + 0.55 * g.comprimento, Math.abs(g.e.vel) + 1.5]);
    for (const g of this.L) {
      const T = g.T, dP = Math.hypot(g.x - P.x, g.z - P.z); if (g.longe || dP > 60) { g.longe = true; if ((g.tR -= dt) < 0) { g.tR = 0.4 + 0.3 * this.r(); this.#poe(g, P); } if (g.longe) continue; }
      // o cardume passeia; perto do raso, vira
      g.rm += 0.55 * Math.sin(this.t * 0.23 + g.fase * 3) * dt; if (dP > 26) g.rm += clamp(anguloCurto(Math.atan2(P.x - g.x, P.z - g.z) - g.rm), -1, 1) * 0.6 * dt; /* a vida se concentra onde se pode vê-la */ const s = Math.sin(g.rm), c = Math.cos(g.rm), hx = alturaEm(g.x + s * 5, g.z + c * 5), lim = -(T.comp * 1.4 + 0.6); if (hx > lim || marEm(g.x + s * 5, g.z + c * 5) < 0.3 || (T.recife && recifeEm(g.x + s * 5, g.z + c * 5) < 0.12)) g.rm += 1.9 * dt * (g.fase > 30 ? 1 : -1); else { g.x += s * T.v * dt; g.z += c * T.v * dt; } g.y = lerp(g.y, this.#prof(g, alturaEm(g.x, g.z)), Math.min(1, dt * 0.5));
      const longe = dP > (submersa ? 40 : 26), I = this.malha[g.t], A = I.instanceMatrix.array, C = I.instanceColor.array, gira = T.n > 20 ? this.t * 0.35 + g.fase : 0, cg = Math.cos(gira), sg = Math.sin(gira);
      for (const p of g.peixes) {
        if (p.fora) { if ((p.volta -= dt) < 0 && dP > 18) { p.fora = false; p.enc = 1; p.vx = p.vy = p.vz = 0; Object.assign(p.e, { x: g.x, y: g.y, z: g.z }); } continue; } const e = p.e; if (!p.vivo) { if (p.solto) { const q = p.solto; q.vy -= (e.y > 0 ? 9 : 0.8) * dt; q.vx *= 1 - 2 * dt; q.vz *= 1 - 2 * dt; if (e.y < 0) q.vy *= 1 - 3 * dt; e.x += q.vx * dt; e.y = Math.max(alturaEm(e.x, e.z) + 0.04, e.y + q.vy * dt); e.z += q.vz * dt; if ((p.tS = (p.tS ?? 0) + dt) > 60) { p.some(); continue; } f.miudos.mortos.push(p); } }
        else {
          const ox = p.ox * cg - p.oz * sg * 0.6, oz = p.oz * cg * 0.6 + p.ox * sg + p.oz * 0.4, on = 0.12 * Math.sin(this.t * 1.3 + p.w), tx = g.x + c * ox + s * oz, tz = g.z - s * ox + c * oz, ty = g.y + p.oy + on * T.comp; let ax = (tx - e.x) * 1.5 - p.vx * 1.6 + s * T.v * 0.5, az = (tz - e.z) * 1.5 - p.vz * 1.6 + c * T.v * 0.5, ay = (ty - e.y) * 1.8 - p.vy * 2.2, sus = 0;
          for (const [q, R0, v] of medo) { const dx = e.x - q.x, dy = e.y - q.y, dz = e.z - q.z, R = R0 * lerp(0.45, 1, suave(0.3, 3, v)), d2 = dx * dx + dy * dy + dz * dz; if (d2 < R * R) { const d = Math.sqrt(d2) || 0.01, k = (1 - d / R) * 34; ax += dx / d * k; ay += dy / d * k * 0.5; az += dz / d * k; sus = 1; } }
          p.vx += ax * dt; p.vy += ay * dt; p.vz += az * dt; const v = Math.hypot(p.vx, p.vz), vm = sus ? T.foge : T.v * 2.2; if (v > vm) { p.vx *= vm / v; p.vz *= vm / v; } e.x += p.vx * dt; e.y += p.vy * dt; e.z += p.vz * dt; if (!longe) { const h = alturaEm(e.x, e.z); if (h > -0.3) { e.x -= p.vx * dt * 2; e.z -= p.vz * dt * 2; p.vx *= -0.4; p.vz *= -0.4; } e.y = clamp(e.y, h + 0.10 * p.k + 0.02, -0.10 - 0.1 * p.k); } if (v > 0.05) e.rumo += anguloCurto(Math.atan2(p.vx, p.vz) - e.rumo) * Math.min(1, dt * 8); e.vel = v; if (J.vivo && Math.abs(e.x - J.e.x) < 8 && Math.abs(e.z - J.e.z) < 8) f.miudos.perto.push(p);
        }
        const n = (cont[g.t] ??= 0); if (n >= I.userData.max) continue; _m.compose(_p.set(e.x, e.y, e.z), _q.setFromEuler(_e.set(p.vivo ? clamp(-p.vy * 0.35, -0.6, 0.6) : 0.2, e.rumo, p.vivo ? 0 : 1.5)), _s.setScalar(p.k * (p.enc ?? 1))).toArray(A, 16 * n); C.set(p.cor, 3 * n); cont[g.t]++;
      }
    }
    for (const k in this.malha) { const I = this.malha[k], n = cont[k] ?? 0; I.count = n; I.visible = n > 0; if (n) { I.instanceMatrix.clearUpdateRanges(); I.instanceMatrix.addUpdateRange(0, n * 16); I.instanceMatrix.needsUpdate = true; I.instanceColor.clearUpdateRanges(); I.instanceColor.addUpdateRange(0, n * 3); I.instanceColor.needsUpdate = true; } }
  }
}
