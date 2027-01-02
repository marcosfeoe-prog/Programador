// Malhas de personagens: carrega corpo, cabeça com expressões e versão simplificada; envia ossos por textura.
import * as THREE from '../../../vendor/three/three.module.min.js';
import * as SH from '../engine/shaders.js';
import { bin, imagem } from '../engine/mundo.js';
import { lerBin, lerModelos } from '../world/build.js';
import { Corpo } from './corpo.js';
export class Elenco {
  constructor(motor, mundo, max = 24) { this.mo = motor; this.mu = mundo; this.max = max; this.ossos = 56; this.d = new Float32Array(56 * 3 * 4 * max); const t = this.t = new THREE.DataTexture(this.d, 56 * 3, max, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; motor.U.tOss.value = t; this.base = {}; this.gente = []; this.livre = Array.from({ length: max }, (_, i) => max - 1 - i); this.o = new Float32Array(6); }
  async carrega(ids, prog) { let k = 0; await Promise.all(ids.map(async id => { const lo = this.mo.q.tex <= 512 ? '_lo' : '', [b, c, n] = await Promise.all([bin(`pers/${id}.bin`), imagem(`pers/${id}_c${lo}.webp`, { mip: 1, srgb: 1, an: 4 }), imagem(`pers/${id}_n${lo}.webp`, { mip: 1, an: 2 })]), { meta, a } = lerBin(b), g = {}; for (const p of ['cabeca', 'corpo', 'lod1']) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(a[p + '.p'], 3, true)); q.setAttribute('normal', new THREE.BufferAttribute(a[p + '.n'], 3, true)); q.setAttribute('uv', new THREE.BufferAttribute(a[p + '.u'], 2, true)); q.setAttribute('si', new THREE.BufferAttribute(a[p + '.si'], 4)); q.setAttribute('sw', new THREE.BufferAttribute(a[p + '.sw'], 4, true)); q.setIndex(new THREE.BufferAttribute(a[p + '.i'], 1)); if (p === 'cabeca') ['piscar', 'boca', 'medo', 'raiva'].forEach((e, i) => q.setAttribute('m' + i, new THREE.BufferAttribute(a['cabeca.m_' + e], 3, true))); q.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); g[p] = q; } this.base[id] = { meta, g, c, n }; prog?.(++k / ids.length); })); }
  cria(id, o = {}) {
    const b = this.base[id], p = new Pessoa(this, b, id, o); this.gente.push(p); return p;
  }
  remove(p) { const i = this.gente.indexOf(p); if (i >= 0) this.gente.splice(i, 1); p.grupo.forEach(m => { this.mo.cena.remove(m); m.material.dispose(); }); this.livre.push(p.lin); }
  envia(cam, dt) { const q = this.mo.q; for (const p of this.gente) p.envia(cam, q); this.t.needsUpdate = true; }
}
export class Pessoa {
  constructor(el, b, id, o) {
    this.el = el; this.id = id; this.corpo = new Corpo(b.meta, o.semente || Math.random() * 99); this.lin = el.livre.pop(); const u = this.u = { tC: { value: b.c }, tN: { value: b.n }, uLin: { value: this.lin }, uE0: { value: new THREE.Vector3(.1, .1, .1) }, uE1: { value: new THREE.Vector3() }, uRoupa: { value: new THREE.Vector3(...(o.roupa || [1, 1, 1])) }, uSangue: { value: 0 }, uMolha: { value: 0 }, uFer: { value: new THREE.Vector3(0, -9, 0) }, uInfla: { value: 0 }, uMorfo: { value: new THREE.Vector4() } }; const mk = (g, d) => { const m = new THREE.Mesh(g, el.mo.cria(SH.persV, SH.persF, el.mo.defs(d), {}, u, 0)); m.frustumCulled = false; m.matrixAutoUpdate = false; el.mo.cena.add(m); return m; };
    this.cab = mk(b.g.cabeca, { MORFO: 1 }); this.cor = mk(b.g.corpo, {}); this.lod = mk(b.g.lod1, {}); this.grupo = [this.cab, this.cor, this.lod]; this.semCabeca = !!o.semCabeca; this.visivel = true; this.e = new Float32Array([.1, .1, .1, 0, 0, 0]); this.ini = 0;
  }
  envia(cam, q) {
    const c = this.corpo, P = c.q.P, i = c.q.I.chest * 3, dx = P[i] - cam[0], dy = P[i + 1] - cam[1], dz = P[i + 2] - cam[2], d = this.dist = Math.hypot(dx, dy, dz), per = d < q.lodP || this.semCabeca; let v = this.visivel && d < 110; if (v && !this.semCabeca && d > 2.5) { const f = this.el.mo.frente; if (f && dx * f[0] + dy * f[1] + dz * f[2] < -1.2) v = false; } this.v = v; this.cab.visible = v && per && !this.semCabeca; this.cor.visible = v && per; this.lod.visible = v && !per; if (!v) return; c.q.grava(this.el.d, this.lin * 56 * 12); const o = this.el.o; this.el.mu.sonda(P[i], P[i + 1], P[i + 2], o); const k = this.ini ? .12 : 1; this.ini = 1; for (let j = 0; j < 6; j++) this.e[j] += (o[j] - this.e[j]) * k; this.u.uE0.value.set(this.e[0], this.e[1], this.e[2]); this.u.uE1.value.set(this.e[3], this.e[4], this.e[5]); this.u.uMorfo.value.fromArray(c.morfo);
  }
}
