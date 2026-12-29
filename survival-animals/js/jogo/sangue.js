// Sangramento, igual para o jogador e para a fauna. A gravidade depende do tamanho de quem fere em relação à vítima: a mordida de um
// crocodilo bem maior abre uma ferida que sangra muito. Correr piora, a água atrapalha a cicatrização, repouso estanca. O sangue pinga
// no chão, forma nuvem na água e atrai quem está com fome. O Orodormeu Giganteus abre a pior ferida do jogo: a hemorragia sangra o dobro
// e demora mais para fechar.
import * as THREE from 'three';
import { clamp, suave } from '../nucleo/util.js';
import { atmosfera } from '../graficos/atmosfera.js';
import { alturaEm, normalEm } from '../mundo/relevo.js';

/** abre (ou agrava) a ferida; garras rasgam mais, em relação ao dano, do que a mordida */
export function fere(vit, at, dano, garra = false) {
  if (!vit.vivo || vit.miudo || vit.imune || !(vit.hpMax > 0)) return; const q = clamp((at?.comprimento ?? 1.5) / Math.max(0.4, vit.comprimento), 0.3, 2.4), h = at?.m?.cfg.hemorragia ?? 1, g = clamp(1.05 * (dano / vit.hpMax) * q ** 1.15 * (garra ? 1.7 : 1) * h, 0, h > 1 ? 0.95 : 0.55); if (g < 0.018) return; const s = (vit.sangra ??= { n: 0, de: at, g: 0, t: 0 }); s.n = Math.min(1, s.n + g); s.de = at ?? s.de; s.t = 0; s.k = Math.max(s.k ?? 1, h);
}
export const GRAVE = (n, k = 1) => (n > 0.35 && k > 1.3 ? 'hemorragia' : n > 0.5 ? 'grave' : n > 0.2 ? 'moderado' : 'leve');
/** passo do sangramento; devolve falso se o animal morreu dele */
export function passo(a, dt, f) {
  const s = a.sangra; if (!s) return true; s.t += dt; const e = a.e, v = Math.abs(e.vel ?? 0), deita = (a.anim?.deitar ?? 0) > 0.7 || e.deita ? 1.6 : 1, k = (e.nadar > 0.5 ? 0.72 : 1) * (v < 0.3 ? 2.1 : v > 2.6 ? 0.42 : 1) * deita; s.n -= dt * (0.0065 + 0.021 * s.n) * k / Math.sqrt(s.k ?? 1); if (s.n <= 0.012) { a.sangra = null; return true; }
  a.hp -= a.hpMax * s.n * 0.0105 * (s.k ?? 1) * (v > 2.6 ? 1.35 : 1) * dt; if ((s.g += dt * (1.2 + 11 * s.n)) > 1) { s.g = 0; f?.rastro?.pinga(a, s.n); }
  if (a.hp < 1) { const de = s.de; a.hp = 1; a.sangra = null; a.fere(2, de, 1); return a.vivo; } return true;
}

/** gotas de sangue no chão, que escurecem e somem; na água viram uma nuvem */
export class Rastro {
  constructor(f) {
    this.f = f; this.n = 0; const N = (this.N = 110), g = new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2); this.uT = { value: 0 }; g.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(N).fill(-999), 1)); const m = atmosfera(new THREE.MeshLambertMaterial({ color: 0x3a0705, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), (s) => { s.uniforms.uT = this.uT; s.vertexShader = 'attribute float aT; uniform float uT; varying float vI; varying vec2 vQ;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vI = uT - aT; vQ = position.xz + aT;'); s.fragmentShader = 'varying float vI; varying vec2 vQ;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(1.25, 0.42, smoothstep(0.0, 25.0, vI)); diffuseColor.a = 0.86 * smoothstep(60.0, 38.0, vI) * smoothstep(0.30, 0.42, texture2D(uRuido, vQ * 0.23).r + 0.12);'); }, 'rastro');
    this.I = new THREE.InstancedMesh(g, m, N); this.I.frustumCulled = false; this.I.renderOrder = 3; this.I.receiveShadow = true; this.I.count = 0; this.m = new THREE.Matrix4(); this.p = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.s = new THREE.Vector3(); this.u = new THREE.Vector3(0, 1, 0); this.nm = new THREE.Vector3(); this.i = 0;
  }
  pinga(a, n) {
    const e = a.e, P = this.f.j.cam.pos; if (Math.abs(e.x - P.x) > 55 || Math.abs(e.z - P.z) > 55) return; const R = Math.random, c = a.corpo ?? 0.5, T = a.anim?.tresPontos?.meio ?? e, x = T.x + (R() - 0.5) * 0.6 * c, z = T.z + (R() - 0.5) * 0.6 * c, h = alturaEm(x, z), y = T.y ?? e.y; if (h < 0.02) { this.f.j.part?.sangue(x, Math.min(y, -0.05), z, 1 + Math.round(4 * n)); return; }
    const r = (0.035 + 0.10 * R() * (0.5 + n)) * Math.min(1.6, 0.45 + 0.6 * c); this.p.set(x, h + 0.012, z); this.q.setFromUnitVectors(this.u, normalEm(x, z, this.nm)); this.s.set(r * (0.8 + 0.5 * R()), 1, r); this.m.compose(this.p, this.q, this.s); this.I.setMatrixAt(this.i, this.m); this.I.geometry.attributes.aT.setX(this.i, this.uT.value); this.i = (this.i + 1) % this.N; this.I.count = Math.min(this.N, this.I.count + 1); this.I.instanceMatrix.needsUpdate = this.I.geometry.attributes.aT.needsUpdate = true;
  }
  atualiza(dt) { this.uT.value += dt; this.I.visible = this.I.count > 0; }
}
