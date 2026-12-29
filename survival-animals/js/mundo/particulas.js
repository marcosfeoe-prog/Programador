// Partículas: respingos, bolhas, sedimento em suspensão, poeira/insetos na luz e feixes de luz subaquáticos.
import * as THREE from 'three';
import { U, GLSL_VERT, GLSL_FRAG } from '../graficos/atmosfera.js';
import { alturaEm } from './relevo.js';
import { sorteador, clamp } from '../nucleo/util.js';

const TIPO = { gota: 0, bolha: 1, lama: 2, nevoa: 3, sangue: 4, fumo: 5, brasa: 6, lasca: 7, po: 8 };

export class Particulas {
  constructor(q) {
    this.grupo = new THREE.Group(); this.grupo.name = 'particulas'; const M = this.M = 900; this.p = new Float32Array(M * 3); this.d = new Float32Array(M * 4); this.v = new Float32Array(M * 3); this.vida = new Float32Array(M); this.max = new Float32Array(M); this.tam = new Float32Array(M); this.tipo = new Uint8Array(M); this.i = 0; this.vivos = 0;
    const g = new THREE.BufferGeometry(); this.ap = new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage); this.ad = new THREE.BufferAttribute(this.d, 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.ap); g.setAttribute('aD', this.ad); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); this.p.fill(-99);
    this.uAlt = { value: 500 };
    const m = new THREE.ShaderMaterial({ uniforms: { ...U, uAlt: this.uAlt }, transparent: true, depthWrite: false,
      vertexShader: `${GLSL_VERT} attribute vec4 aD; uniform float uAlt; varying vec4 vD; void main(){ vD = aD; vMundo = position; vNevoa = nevoaAr(position); vec4 mv = viewMatrix * vec4(aparente(position), 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aD.w <= 0.0 ? 0.0 : clamp(aD.x * uAlt * projectionMatrix[1][1] / max(0.2, -mv.z), 1.0, 180.0); if (aD.w <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: `${GLSL_FRAG} varying vec4 vD; uniform vec3 uCorSol, uSol; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q); if (r > 1.0) discard; vec3 c; float a; vec3 lz = uDia + uIV * 0.5;
        vec3 V = normalize(vMundo - cameraPosition); float co = pow(max(dot(V, uSol), 0.0), 4.0);
        if (vD.y < 0.5) { a = (1.0 - r) * 0.75; c = vec3(0.34, 0.37, 0.36) * lz + uCorSol * (0.045 + 0.20 * co); }
        else if (vD.y < 1.5) { float b = smoothstep(0.45, 0.95, r) * (1.0 - smoothstep(0.92, 1.0, r)); float br = smoothstep(0.22, 0.0, length(q - vec2(-0.35, -0.4))); a = b * 0.55 + br * 0.85 + 0.05; c = (vec3(0.42, 0.50, 0.40) + br * 0.8) * lz; }
        else if (vD.y < 2.5) { a = exp(-r * 3.0) * 0.45; c = vec3(0.12, 0.092, 0.050) * lz; }
        else if (vD.y > 7.5) { a = exp(-r * 2.2) * 0.34; c = mix(vec3(0.20, 0.175, 0.145), vec3(0.075, 0.070, 0.068), smoothstep(0.5, 3.0, vMundo.y)) * (lz + uCorSol * 0.10); }
        else if (vD.y > 6.5) { a = step(abs(q.y + q.x * 0.6), 0.42); c = vec3(0.24, 0.155, 0.085) * (lz + uCorSol * 0.12); }
        else if (vD.y > 5.5) { a = 1.0 - r; c = vec3(4.2, 1.1, 0.14) * vD.z; }
        else if (vD.y > 4.5) { a = exp(-r * 2.4) * 0.40; c = mix(vec3(0.075, 0.068, 0.066) * (lz + uCorSol * 0.06), vec3(1.8, 0.45, 0.07), smoothstep(0.80, 1.0, vD.z)); }
        else if (vD.y > 3.5) { a = exp(-r * 2.6) * 0.42; c = vec3(0.13, 0.020, 0.013) * lz; }
        else { a = exp(-r * 3.2) * 0.20 * (vD.x > 1.0 ? 0.45 : 1.0); c = vec3(0.40, 0.42, 0.40) * lz + uCorSol * (0.05 + 0.12 * co); }
        gl_FragColor = vec4(aplicaAr(c, vMundo), a * vD.w * clamp(vD.z, 0.0, 1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    this.malha = new THREE.Points(g, m); this.malha.renderOrder = 12; this.malha.frustumCulled = false; this.grupo.add(this.malha);
    // sedimento em suspensão (debaixo d'água) e partículas no ar iluminadas pelo sol, "enroladas" em volta da câmera
    this.susp = this.#nuvem(700, 11, true); this.ar = this.#nuvem(160, 16, false); this.raios = this.#raios(); this.aplicaQualidade(q);
  }
  #nuvem(n, L, agua) {
    const r = sorteador(agua ? 7 : 8), p = new Float32Array(n * 3); for (let i = 0; i < p.length; i++) p[i] = r() * L; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.ShaderMaterial({ uniforms: { ...U, uAlt: this.uAlt }, transparent: true, depthWrite: false, blending: agua ? THREE.NormalBlending : THREE.AdditiveBlending,
      vertexShader: `${GLSL_VERT} uniform float uTempo, uAlt; varying float vA; void main(){ float L = ${L.toFixed(1)}; vec3 f = vec3(fract(position.x * 7.13), fract(position.y * 5.7), fract(position.z * 3.9)); vec3 d = ${agua ? 'vec3(uTempo * 0.05, -uTempo * 0.018, uTempo * 0.03) * (0.5 + f)' : 'vec3(uTempo * 0.22, 0.0, uTempo * 0.13)'} + vec3(sin(uTempo * (0.3 + f.x * ${agua ? '0.3' : '1.7'}) + f.y * 6.3), sin(uTempo * (0.25 + f.y * ${agua ? '0.3' : '2.1'}) + f.z * 6.3), cos(uTempo * (0.3 + f.z * ${agua ? '0.2' : '1.5'}) + f.x * 6.3)) * ${agua ? '0.12' : '0.35'}; vec3 c0 = cameraPosition - L * 0.5; vec3 w = c0 + mod(position + d - c0, L); vMundo = w; vNevoa = vec4(0.0); vec4 mv = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * mv; float ds = length(w - cameraPosition); vA = smoothstep(L * 0.5, L * 0.25, ds) * smoothstep(0.25, 0.8, ds) * ${agua ? 'smoothstep(0.0, -0.12, w.y)' : 'smoothstep(0.1, 0.4, w.y)'}; gl_PointSize = clamp((${agua ? '0.006 + 0.016 * f.x * f.x' : '0.010 + 0.008 * f.x'}) * uAlt * projectionMatrix[1][1] / max(0.3, -mv.z), 1.0, 26.0); }`,
      fragmentShader: `${GLSL_FRAG} varying float vA; uniform vec3 uSol, uCorSol; void main(){ float r = length(gl_PointCoord * 2.0 - 1.0); float a = smoothstep(1.0, 0.1, r) * vA; if (a < 0.004) discard; ${agua ? 'gl_FragColor = vec4((uAguaCor * 2.6 + vec3(0.05, 0.055, 0.03) * uDia) * min(uBreu.z, 1.0), a * 0.5);' : 'float s = pow(max(dot(normalize(vMundo - cameraPosition), uSol), 0.0), 3.0); gl_FragColor = vec4(uCorSol * 0.35, a * (0.05 + 0.55 * s));'}
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }); const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 13; o.visible = false; o.userData.n = n; this.grupo.add(o); return o;
  }
  #raios() {
    const n = 16, r = sorteador(5), pos = [], uv = [], cen = [], id = []; for (let i = 0; i < n; i++) { const a = r() * 6.28, d = 2 + Math.sqrt(r()) * 9, b = i * 4; for (const [x, y] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { pos.push(x, y, r()); uv.push(x * 0.5 + 0.5, y); cen.push(Math.cos(a) * d, Math.sin(a) * d, 0.35 + r() * 0.8); } id.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aC', new THREE.Float32BufferAttribute(cen, 3)); g.setIndex(id);
    const m = new THREE.ShaderMaterial({ uniforms: { uTempo: U.uTempo, uSol: U.uSol, uForca: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'attribute vec3 aC; varying vec2 vU; varying float vA; uniform float uTempo; uniform vec3 uSol; void main(){ vec2 L = vec2(24.0); vec2 c0 = cameraPosition.xz - 12.0; vec2 p = c0 + mod(aC.xy * 3.1 - c0, L); vec3 d = normalize(vec3(uSol.x * 0.45, 1.0, uSol.z * 0.45)); vec3 w = vec3(p.x, 0.0, p.y) - d * (1.0 - position.y) * 6.5; vec3 v = normalize(w - cameraPosition), l = normalize(cross(v, d)); w += l * position.x * aC.z * mix(1.7, 0.7, position.y); vU = uv; float ds = distance(p, cameraPosition.xz); vA = (0.45 + 0.55 * sin(uTempo * 0.6 + aC.x * 3.0)) * smoothstep(12.0, 7.0, ds) * smoothstep(1.0, 3.5, ds); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }',
      fragmentShader: 'varying vec2 vU; varying float vA; uniform float uForca; void main(){ float x = 1.0 - abs(vU.x * 2.0 - 1.0); float a = x * x * vU.y * smoothstep(1.0, 0.85, vU.y) * vA * uForca; gl_FragColor = vec4(vec3(0.62, 0.66, 0.36) * a, 1.0); }' });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 11; o.visible = false; this.grupo.add(o); return o;
  }
  aplicaQualidade(q) { this.fator = q.particulas; for (const o of [this.susp, this.ar]) o.geometry.setDrawRange(0, Math.round(o.userData.n * q.particulas)); this.temRaios = q.raios; }
  emite(t, x, y, z, vx, vy, vz, tam, vida) { const i = this.i; this.i = (i + 1) % this.M; this.p[3 * i] = x; this.p[3 * i + 1] = y; this.p[3 * i + 2] = z; this.v[3 * i] = vx; this.v[3 * i + 1] = vy; this.v[3 * i + 2] = vz; this.tam[i] = tam; this.vida[i] = this.max[i] = vida; this.tipo[i] = TIPO[t]; }
  respingo(x, z, f) { const R = Math.random, n = Math.round((26 + 80 * f) * this.fator); for (let i = 0; i < n; i++) { const a = R() * 6.283, s = (0.4 + R() * 1.5) * (0.5 + f), r = R() * 0.45; this.emite('gota', x + Math.cos(a) * r, 0.02, z + Math.sin(a) * r, Math.cos(a) * s, (1.0 + R() * 2.7) * (0.45 + 0.75 * f), Math.sin(a) * s, 0.016 + R() * 0.035, 1.3); } for (let i = 0; i < 9 * this.fator; i++) { const a = R() * 6.283; this.emite('nevoa', x + Math.cos(a) * 0.3, 0.12, z + Math.sin(a) * 0.3, Math.cos(a) * 0.7, 0.5 + R() * f, Math.sin(a) * 0.7, 0.35 + R() * 0.45, 0.7 + R() * 0.4); } }
  borrifo(x, z, vx, vz, f) { const R = Math.random; this.emite('gota', x + (R() - 0.5) * 0.2, 0.02, z + (R() - 0.5) * 0.2, vx + (R() - 0.5) * 1.2, 0.5 + R() * 1.5 * f, vz + (R() - 0.5) * 1.2, 0.012 + R() * 0.022, 0.8); }
  /** lascas de casca arrancadas do tronco */
  lascas(x, y, z, n, sx, sz) { const R = Math.random; for (let i = 0; i < n * this.fator + 1; i++) this.emite('lasca', x, y + (R() - 0.5) * 0.2, z, -sx * (0.3 + R() * 1.1) + (R() - 0.5) * 0.9, 0.4 + R() * 1.4, -sz * (0.3 + R() * 1.1) + (R() - 0.5) * 0.9, 0.014 + R() * 0.026, 0.9 + R() * 0.5); }
  bolhas(x, y, z, n, esp = 0.12) { const R = Math.random; for (let i = 0; i < n * this.fator; i++) this.emite('bolha', x + (R() - 0.5) * esp * 2, y + (R() - 0.5) * esp, z + (R() - 0.5) * esp * 2, (R() - 0.5) * 0.3, 0.35 + R() * 0.5, (R() - 0.5) * 0.3, 0.010 + R() * R() * 0.045, 6); }
  sangue(x, y, z, n) { const R = Math.random, ag = alturaEm(x, z) < -0.05; for (let i = 0; i < n * this.fator; i++) this.emite('sangue', x + (R() - 0.5) * 0.25, y + (R() - 0.5) * 0.15, z + (R() - 0.5) * 0.25, (R() - 0.5) * 0.7, (R() - 0.3) * 0.4, (R() - 0.5) * 0.7, ag ? 0.16 + R() * 0.26 : 0.07 + R() * 0.08, ag ? 1.8 + R() * 1.8 : 0.5); }
  /** "dança da água": o rugido faz as gotas saltarem sobre o dorso */
  danca(T, S) { const R = Math.random; for (let i = 0; i < 90 * this.fator; i++) { const u = R(), a = u < 0.5 ? T.peito : T.meio, b = u < 0.5 ? T.meio : T.quadril, k = R(), x = a.x + (b.x - a.x) * k + (R() - 0.5) * 0.7 * S, z = a.z + (b.z - a.z) * k + (R() - 0.5) * 0.7 * S; this.emite('gota', x, 0.03, z, (R() - 0.5) * 0.4, (0.9 + R() * 1.5) * Math.sqrt(S), (R() - 0.5) * 0.4, 0.012 + R() * 0.016, 0.9); } }
  /** rastro de fumaça e brasas das bombas do vulcão, e o estouro delas no chão ou na água */
  fumo(x, y, z, k) { const R = Math.random; this.emite('fumo', x, y, z, (R() - 0.5) * 1.2, 0.4 + R(), (R() - 0.5) * 1.2, (0.55 + R() * 0.5) * k * 1.7, 1.6 + R() * 1.3); }
  explode(x, y, z, k, agua) { const R = Math.random, n = Math.round((34 + 40 * k) * this.fator); for (let i = 0; i < n; i++) { const a = R() * 6.283, s = 2 + R() * 7 * k; this.emite(agua ? 'gota' : 'brasa', x, y + 0.15, z, Math.cos(a) * s, 2.5 + R() * 7.5 * k, Math.sin(a) * s, agua ? 0.03 + R() * 0.06 : 0.035 + R() * 0.07, 1.3 + R()); } for (let i = 0; i < 16 * this.fator; i++) { const a = R() * 6.283, s = 1 + R() * 3; this.emite(agua ? 'nevoa' : 'fumo', x + Math.cos(a) * 0.5, y + 0.3, z + Math.sin(a) * 0.5, Math.cos(a) * s, 1 + R() * 3, Math.sin(a) * s, (0.9 + R() * 1.1) * (0.6 + k), 1.4 + R() * 1.5); } }
  /** poeira levantada por um passo ou um tombo muito pesado */
  poeira(x, y, z, n, r) { const R = Math.random; for (let i = 0; i < n * (0.4 + 0.6 * this.fator); i++) { const a = R() * 6.283, s = (0.7 + R() * 1.3) * (0.5 + r); this.emite('po', x + Math.cos(a) * r * 0.5, y + R() * 0.12, z + Math.sin(a) * r * 0.5, Math.cos(a) * s, 0.25 + R() * 0.5, Math.sin(a) * s, (0.7 + R() * 0.8) * (0.4 + 0.6 * r), 1.1 + R() * 1.1); } }
  /** fio de vapor que escapa de uma rachadura */
  vapor(x, y, z) { const R = Math.random; for (let i = 0; i < 3; i++) this.emite('nevoa', x + (R() - 0.5) * 1.6, y + 0.2 + R() * 0.8, z + (R() - 0.5) * 1.6, (R() - 0.5) * 0.4, 0.5 + R() * 0.7, (R() - 0.5) * 0.4, 1.1 + R() * 1.1, 1.8 + R() * 1.6); }
  /** bafo quente que sai das narinas de um gigante */
  bafo(x, y, z, dx, dz, k) { const R = Math.random; for (let i = 0; i < 2 + 5 * k; i++) this.emite('nevoa', x + (R() - 0.5) * 0.4, y, z + (R() - 0.5) * 0.4, dx * (0.8 + R() * 1.4) * k + (R() - 0.5) * 0.3, 0.15 + R() * 0.35, dz * (0.8 + R() * 1.4) * k + (R() - 0.5) * 0.3, (0.5 + R() * 0.7) * k, 1.0 + R() * 0.9); }
  lodo(x, y, z, n) { const R = Math.random; for (let i = 0; i < n * this.fator; i++) this.emite('lama', x + (R() - 0.5) * 0.3, y + 0.04, z + (R() - 0.5) * 0.3, (R() - 0.5) * 0.35, 0.05 + R() * 0.16, (R() - 0.5) * 0.35, 0.22 + R() * 0.35, 1.5 + R() * 1.6); }
  atualiza(dt, submersa, prof, alt) {
    this.uAlt.value = alt * 0.5; const { p, v, d, vida, max, tipo, tam } = this; let n = 0;
    for (let i = 0; i < this.M; i++) {
      if (vida[i] <= 0) { d[4 * i + 3] = 0; continue; } n++; const k = 3 * i, t = tipo[i]; vida[i] -= dt; let y = p[k + 1];
      if (t === 0 || t === 6 || t === 7) { v[k + 1] -= 9.2 * dt; if (y < 0 && v[k + 1] < 0) { if (alturaEm(p[k], p[k + 2]) < 0 && this.aoCair && Math.random() < 0.12) this.aoCair(p[k], p[k + 2]); vida[i] = 0; } else if (t >= 6 && y < alturaEm(p[k], p[k + 2]) + 0.03) { v[k] = v[k + 1] = v[k + 2] = 0; p[k + 1] = alturaEm(p[k], p[k + 2]) + 0.03; } } else if (t === 1) { const w = Math.sin(vida[i] * 9 + i) * 0.35 * dt; p[k] += w; p[k + 2] += w * 0.7; v[k + 1] += (0.55 + tam[i] * 9 - v[k + 1]) * dt * 2; if (y > -0.015) { vida[i] = 0; if (this.aoCair && Math.random() < 0.3) this.aoCair(p[k], p[k + 2]); } } else { const f = Math.exp(-dt * 2.2); v[k] *= f; v[k + 1] *= f; v[k + 2] *= f; if (t === 2 && y > -0.03) p[k + 1] = -0.03; if (t === 4 && alturaEm(p[k], p[k + 2]) < 0 && y > -0.02) p[k + 1] = -0.02; }
      p[k] += v[k] * dt; p[k + 1] += v[k + 1] * dt; p[k + 2] += v[k + 2] * dt; const f = vida[i] / max[i]; d[4 * i] = tam[i] * (t === 6 || t === 7 ? 1 : t >= 2 ? 1 + (1 - f) * 1.8 : 1); d[4 * i + 1] = t; d[4 * i + 2] = t >= 2 ? Math.min(1, f * 1.6) : Math.min(1, f * 5); d[4 * i + 3] = vida[i] > 0 ? 1 : 0;
    }
    if (n || this.vivos) { this.ap.needsUpdate = this.ad.needsUpdate = true; } this.vivos = n; this.malha.visible = n > 0; this.susp.visible = submersa; this.ar.visible = !submersa; this.raios.visible = submersa && this.temRaios; this.raios.material.uniforms.uForca.value = 0.045 * Math.min(4.6, U.uCorSol.value.g) * Math.exp(-Math.max(0, prof) * 0.20);
  }
}
