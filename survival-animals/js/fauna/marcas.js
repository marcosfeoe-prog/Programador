// Arranhões que as onças deixam nos troncos: quatro sulcos claros na casca, que marcam o território e ficam no mundo.
import * as THREE from 'three';
import { atmosfera } from '../graficos/atmosfera.js';
import { sorteador } from '../nucleo/util.js';

const MAX = 48, CIMA = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _d = new THREE.Vector3();
export class Marcas {
  constructor() {
    const c = document.createElement('canvas'); c.width = 96; c.height = 160; const x = c.getContext('2d'), r = sorteador(91); for (let i = 0; i < 4; i++) { const X = 17 + i * 20, y0 = 14 + r() * 18, y1 = 128 + r() * 22; for (const [w, cor] of [[9, '#2a1a0f'], [5.2, '#b98d5e'], [2, '#e0bd8c']]) { x.strokeStyle = cor; x.lineCap = 'round'; x.lineWidth = w; x.beginPath(); x.moveTo(X + 3, y0 + w); x.quadraticCurveTo(X - 3 + r() * 5, (y0 + y1) / 2, X - 2 + r() * 3, y1 - w * 1.5); x.stroke(); } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const g = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true, -0.55, 1.1), m = atmosfera(new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.35, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), (s) => { s.vertexShader = s.vertexShader.replace(/}\s*$/, '{ vec4 v2 = mvPosition; v2.xyz *= 1.0 - 0.10 / max(0.6, length(v2.xyz)); vec4 c2 = projectionMatrix * v2; gl_Position.z = c2.z / c2.w * gl_Position.w; }\n}'); }, 'marcas') /* os troncos afinam e se inclinam: o decalque fica por dentro e vence a casca na profundidade */;
    this.malha = new THREE.InstancedMesh(g, m, MAX); this.malha.name = 'marcas'; this.malha.frustumCulled = false; this.malha.count = 0; this.L = []; this.i = 0; this.o = new THREE.Object3D();
  }
  /** T tronco {x,z,r}; `an` lado em que a onça está; `y` altura do golpe */
  poe(T, an, y, S) {
    const k = `${T.x.toFixed(1)},${T.z.toFixed(1)}`, L = this.L; if (L.some((q) => q.k === k && Math.abs(q.y - y) < 0.16 * S && Math.abs(q.an - an) < 0.4) || L.filter((q) => q.k === k).length > 3) return; const n = this.i; this.i = (this.i + 1) % MAX; L[n] = { k, y, an }; const o = this.o, q = T.inclina, h = y - 0.16 * S, dy = q ? h - q.y : 0, R = Math.max(0.05, T.r + (q ? q.kr * dy : 0)) * 0.99; o.position.set(T.x + (q ? q.kx * dy : 0), h, T.z + (q ? q.kz * dy : 0)); o.quaternion.setFromAxisAngle(CIMA, an); if (q) o.quaternion.premultiply(_q.setFromUnitVectors(CIMA, _d.set(q.kx, 1, q.kz).normalize())); o.scale.set(R, 0.46 * S, R); o.updateMatrix(); this.malha.setMatrixAt(n, o.matrix); this.malha.count = Math.max(this.malha.count, n + 1); this.malha.instanceMatrix.needsUpdate = true;
  }
}
