// Gargantula: lago de lava na cratera, fumaça constante e, nos dias marcados, erupção com tremores, coluna de cinza, fonte de lava,
// correntes que descem as calhas até o mar, bombas incandescentes e vapor onde a lava encontra a água.
import * as THREE from 'three';
import { U, GLSL_VERT, GLSL_FRAG } from '../graficos/atmosfera.js';
import { VULCAO as V, LAVAS, anguloLava, alturaEm, TERRA } from './relevo.js';
import { temErupcao } from './clima.js';
import { sorteador, clamp, lerp, amortece, suave, ruido } from '../nucleo/util.js';

const TREME = 8.35, COMECA = 9.5, ACABA = 16.6, FRENTE_S = 165; // horas do jogo e segundos que a lava leva até o mar
/** ponto de cada calha a uma distância da cratera */
const naCalha = (L, r) => { const a = anguloLava(L, r); return [V.x + Math.cos(a) * r, V.z + Math.sin(a) * r]; };
const FOZ = LAVAS.map((L) => naCalha(L, V.r - 2)), FUMAROLAS = [[-9, 3], [6, -5], [12, 6], [-3, 9], [2, -11], [34, -22], [-93, -103], [120, 84]].map(([x, z], i) => (i < 6 ? [592 + x, -74 + z] : [V.x + x, V.z + z]));

export class Vulcao {
  constructor(jogo, q) {
    this.j = jogo; this.grupo = new THREE.Group(); this.grupo.name = 'vulcao'; this.F = 0.10; this.estado = 'dorme'; this.hoje = false; this.bombas = []; this.tB = 3; this.tT = 6; this.pulso = 0; this.vistas = 0; this.uF = { value: 0.1 }; this.uO = { value: Array.from({ length: 12 }, () => new THREE.Vector4()) }; this.uBr = { value: 0 }; this.u = { ...U, uF: this.uF, uO: this.uO, uBr: this.uBr };
    this.#lago(); this.#brilho(); { const g = new THREE.IcosahedronGeometry(1, 1), m = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 0.75, 0.10) }); this.mB = new THREE.InstancedMesh(g, m, 14); this.mB.frustumCulled = false; this.mB.count = 0; this.grupo.add(this.mB); } this._m = new THREE.Matrix4(); this.aplicaQualidade(q); U.uLava.value.set(0, 0, 0, 1);
  }
  get ativo() { return this.estado === 'erupcao'; }
  #lago() {
    const g = new THREE.CircleGeometry(V.boca * 0.80, 40).rotateX(-Math.PI / 2), m = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: `${GLSL_VERT} uniform float uTerra; void main(){ vec3 w = (modelMatrix * vec4(position, 1.0)).xyz; w.y += uTerra; vMundo = w; vNevoa = nevoaAr(w); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
      fragmentShader: `${GLSL_FRAG} uniform float uF; void main(){ vec2 p = vMundo.xz * 0.055; float t = uTempo; vec2 d = vec2(texture2D(uRuido, p * 0.5 + t * 0.010).r, texture2D(uRuido, p.yx * 0.5 - t * 0.008).r) * 0.5; float a = texture2D(uRuido, p + d + vec2(t * 0.012, 0.0)).g, b = texture2D(uRuido, p * 2.3 - d * 1.4 - t * 0.02).g; float q = clamp(a * 0.95 + b * 0.5 + (uF - 0.35) * 0.55, 0.0, 1.15); vec3 c = vec3(0.05, 0.012, 0.006) + vec3(2.6, 0.50, 0.04) * smoothstep(0.18, 0.80, q) + vec3(1.9, 1.05, 0.18) * smoothstep(0.72, 1.08, q); gl_FragColor = vec4(mix(c, vNevoa.rgb, vNevoa.a * 0.35), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }); const o = this.lago = new THREE.Mesh(g, m); o.position.set(V.x, V.lava, V.z); o.updateMatrix(); o.matrixAutoUpdate = false; this.grupo.add(o);
  }
  /** clarão da lava nas nuvens e na fumaça, forte à noite */
  #brilho() {
    const g = new THREE.PlaneGeometry(2, 2), m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `varying vec2 v; uniform float uTerra; void main(){ v = position.xy; vec4 c = viewMatrix * vec4(${V.x}.0, ${V.alto + 14}.0 + uTerra, ${V.z}.0, 1.0); c.xy += position.xy * vec2(95.0, 80.0); gl_Position = projectionMatrix * c; }`, fragmentShader: 'varying vec2 v; uniform float uBr; void main(){ float r = length(v); if (r > 1.0) discard; float a = pow(1.0 - r, 2.6) * uBr; gl_FragColor = vec4(vec3(1.0, 0.30, 0.06) * a, 1.0); }' }); const o = this.halo = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 9; this.grupo.add(o);
  }
  aplicaQualidade(q) {
    for (const o of [this.fumo, this.fonte]) if (o) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); } const n = q.fumaca ?? 90, nv = Math.round(n * 0.55), r = sorteador(77), quad = (N, ex) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); const d = new Float32Array(N * 4), e = new Float32Array(N); for (let i = 0; i < N * 4; i++) d[i] = r(); for (let i = 0; i < N; i++) e[i] = ex(i); g.setAttribute('aS', new THREE.InstancedBufferAttribute(d, 4)); g.setAttribute('aG', new THREE.InstancedBufferAttribute(e, 1)); g.instanceCount = N; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); return g; };
    // grupos: 0 cratera, 1–3 foz das correntes, 4–11 fumarolas da lagoa e das encostas
    const m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: /* glsl */`${GLSL_VERT} attribute vec4 aS; attribute float aG; uniform float uTempo, uF, uVento, uTerra; uniform vec4 uO[12]; varying vec4 vI; varying vec3 vC; varying float vG;
        void main(){ int k = int(aG + 0.5); vec4 o = uO[k]; float cra = k == 0 ? 1.0 : 0.0, T = cra > 0.5 ? mix(46.0, 34.0, uF) : 9.5, x = uTempo / T + aS.x, t = fract(x), id = t * T; vec2 vd = vec2(-0.90, 0.44) * uVento; vec3 w = o.xyz; w.y += uTerra; float ang = aS.y * 6.2832 + floor(x) * 2.4, d = aS.z;
          if (cra > 0.5) { float sobe = mix(4.2, 13.5, uF) * (0.75 + 0.5 * aS.w); w.y += sobe * id * (1.0 - 0.42 * t) - 6.0; float ab = 6.0 + id * mix(0.55, 2.1, uF) + smoothstep(0.45, 1.0, t) * 85.0 * uF; w.xz += vec2(cos(ang), sin(ang)) * ab * sqrt(d) + vd * id * (0.8 + id * 0.085); }
          else { w.y += id * (1.0 + 0.8 * aS.w) * mix(0.8, 1.6, o.w); w.xz += vec2(cos(ang), sin(ang)) * (0.8 + id * 0.32) * sqrt(d) * mix(1.0, 3.2, step(k < 4 ? 0.0 : 1.0, 0.5)) + vd * id * 0.42; }
          float s = cra > 0.5 ? mix(12.0, 62.0, sqrt(t)) * (0.65 + 0.7 * aS.w) * mix(0.50, 1.35, uF) : mix(0.8, 4.6, t) * (0.6 + 0.8 * aS.w) * (k < 4 ? 2.6 : 1.0); float liga = cra > 0.5 ? step(aS.w, 0.35 + uF * 0.9) : step(0.02, o.w);
          float g = ang + id * 0.05 * (aS.y - 0.5) * (cra > 0.5 ? 1.0 : 6.0), cs = cos(g), sn = sin(g); vec2 q = vec2(position.x * cs - position.y * sn, position.x * sn + position.y * cs); vec4 mv = viewMatrix * vec4(w, 1.0); float ds = -mv.z; mv.xy += q * s; vMundo = w; vNevoa = nevoaAr(w); vI = vec4(position.xy, t, liga * smoothstep(0.0, 0.07, t) * smoothstep(1.0, 0.5, t) * (cra > 0.5 ? mix(0.30, 0.86, uF) : 0.30 * min(1.0, o.w * 1.3)) * smoothstep(s * 0.35, s * 1.1, ds)); vG = cra;
          vec3 Nv = normalize(vec3(q, 0.65)); vec3 L = normalize((viewMatrix * vec4(uSol, 0.0)).xyz); vC = vec3(max(dot(Nv, L), 0.0), aS.y, q.y); gl_Position = vI.w > 0.004 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: /* glsl */`${GLSL_FRAG} varying vec4 vI; varying vec3 vC; varying float vG; uniform vec3 uCorSol; uniform float uF; void main(){ float r = length(vI.xy); if (r > 1.0) discard; float n1 = texture2D(uRuido, vI.xy * 0.16 + vC.y * 3.7).r, n2 = texture2D(uRuido, vI.xy * 0.42 + vC.y * 1.9 + vI.z * 0.12).r; float de = smoothstep(1.0, 0.25, r + (0.5 - n1) * 0.75) * (0.45 + 0.75 * n2); float a = de * vI.w; if (a < 0.006) discard;
        vec3 cz = mix(vec3(0.70, 0.72, 0.74), mix(vec3(0.34, 0.33, 0.33), vec3(0.085, 0.078, 0.076), uF), vG) * mix(0.75, 1.2, n2); vec3 c = cz * (uDia * 0.80 + uCorSol * (0.035 + 0.20 * vC.x) + uIV * 0.1); c += vec3(2.6, 0.62, 0.08) * vG * smoothstep(0.17, 0.0, vI.z) * (0.15 + uF) * smoothstep(0.4, -0.7, vC.z) * n1; gl_FragColor = vec4(mix(c, vNevoa.rgb, vNevoa.a * mix(0.85, 0.35, vG)), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }); const o = this.fumo = new THREE.Mesh(quad(n + nv, (i) => (i < n ? 0 : 1 + (i % 11))), m); o.frustumCulled = false; o.renderOrder = 8; o.matrixAutoUpdate = false; this.grupo.add(o);
    // fonte de lava: projéteis em parábola, esticados na direção do movimento
    const mf = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: /* glsl */`attribute vec4 aS; uniform float uTempo, uF, uTerra; varying vec3 vI; void main(){ float T = 4.6, x = uTempo / T + aS.x, t = fract(x) * T, h = fract(aS.w * 7.31 + floor(x) * 0.618), a = aS.y * 6.2832 + floor(x) * 2.4; float fo = clamp((uF - 0.35) * 1.6, 0.0, 1.0); vec3 v0 = vec3(cos(a) * (2.0 + 11.0 * aS.z), (17.0 + 31.0 * h) * (0.45 + 0.65 * fo), sin(a) * (2.0 + 11.0 * aS.z)); vec3 w = vec3(${V.x}.0, ${V.lava.toFixed(1)} + uTerra, ${V.z}.0) + v0 * t - vec3(0.0, 4.9 * t * t, 0.0); vec3 v = v0 - vec3(0.0, 9.8 * t, 0.0); vec4 A = viewMatrix * vec4(w, 1.0), D = viewMatrix * vec4(v, 0.0); vec2 d = normalize(D.xy + 1e-4), l = vec2(d.y, -d.x); float s = mix(0.45, 1.5, aS.z * aS.w); A.xy += d * position.y * s * (1.0 + length(v) * 0.07) + l * position.x * s; float viva = step(aS.w, fo) * step(${(V.lava - 4).toFixed(1)}, w.y - uTerra); vI = vec3(position.xy, viva * smoothstep(T, T * 0.4, t)); gl_Position = viva > 0.0 ? projectionMatrix * A : vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: 'varying vec3 vI; void main(){ float r = length(vI.xy); if (r > 1.0) discard; float a = pow(1.0 - r, 1.5); gl_FragColor = vec4((vec3(3.4, 0.85, 0.10) + vec3(2.0, 1.6, 0.7) * a * a) * a * vI.z, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }); const f = this.fonte = new THREE.Mesh(quad(Math.round(n * 2.4), () => 0), mf); f.frustumCulled = false; f.renderOrder = 9; f.matrixAutoUpdate = false; this.grupo.add(f);
  }
  /** agenda do dia */
  novoDia(d, h = 6) { this.dia = d; this.hoje = temErupcao(d); this.avisou = h > TREME; if (!this.hoje && this.estado !== 'dorme') this.#termina(); }
  para() { this.estado = 'dorme'; this.hoje = false; this.F = 0.1; this.bombas = []; this.mB.count = 0; U.uLava.value.set(0, 0, 0, 1); const c = this.j.clima; if (c) { c.cinza = 0; c.cinzaChao = 0; } }
  comeca() { if (this.estado === 'erupcao') return; this.estado = 'erupcao'; const L = U.uLava.value; L.x = 0; L.y = 1; L.w = 0.15; this.pulso = 1; this.tB = 2; this.#estoura(1); this.eventos?.erupcao?.(true); }
  #termina() { if (this.estado === 'erupcao') this.eventos?.erupcao?.(false); this.estado = 'dorme'; }
  #dist() { const c = this.j.cam.pos; return Math.hypot(c.x - V.x, c.z - V.z); }
  #estoura(f) { const d = this.#dist(), v = f * clamp(1.2 - d / 900, 0.08, 1); this.pulso = Math.max(this.pulso, f); this.j.audio.explosao?.(v, d); this.j.cam.treme(clamp(f * 2.4 * (1 - d / 900), 0, 2.2)); }
  /** calor da lava neste ponto: 0 frio … 1 mortal */
  quente(x, z) { const L = U.uLava.value, dx = x - V.x, dz = z - V.z, r = Math.hypot(dx, dz); if (r > V.r + 6) return 0; if (r < V.boca * 0.78) return 1; if (r < 16 || L.y < 0.12 || (r - 16) / (V.r - 12) > L.x - 0.03) return 0; const a = Math.atan2(dz, dx); let k = 0; for (const c of LAVAS) { let u = a - anguloLava(c, r); u = Math.atan2(Math.sin(u), Math.cos(u)) * r; k = Math.max(k, 1 - Math.abs(u) / (c[3] * (0.75 + 0.55 * r / V.r))); } return k > 0.2 ? Math.min(1, L.y * 1.3) * (1 - 0.5 * L.w) : 0; }
  #bomba() {
    const J = this.j.ctl.e, R = Math.random, dj = Math.hypot(J.x - V.x, J.z - V.z); let x, z; if (dj < 380 && R() < 0.42) { const a = R() * 6.28, d = 9 + R() * 34; x = J.x + Math.cos(a) * d; z = J.z + Math.sin(a) * d; } else { const a = R() * 6.28, d = 70 + R() * 250; x = V.x + Math.cos(a) * d; z = V.z + Math.sin(a) * d; }
    const y0 = V.alto - 4, y1 = Math.max(0, alturaEm(x, z)), T = 5.2 + R() * 2.6; if (this.bombas.length < 14) this.bombas.push({ p: new THREE.Vector3(V.x, y0, V.z), v: new THREE.Vector3((x - V.x) / T, (y1 - y0 + 4.9 * T * T) / T, (z - V.z) / T), k: 0.35 + R() * 0.75, t: 0, T, g: R() * 6 });
  }
  atualiza(dt, jogando) {
    const h = this.j.tempo.h, L = U.uLava.value, c = this.j.clima, d = this.#dist(); if (jogando && this.hoje) {
      if (!this.avisou && h >= TREME && h < COMECA) { this.avisou = true; this.eventos?.tremor?.(); this.j.audio.explosao?.(0.35 * clamp(1.2 - d / 900, 0.15, 1), d); } if (h >= TREME && h < COMECA && (this.tT -= dt) < 0) { this.tT = 6 + Math.random() * 9; this.j.cam.treme(clamp(1.5 * (1.15 - d / 800), 0.25, 1.4)); this.j.audio.ronco?.(clamp(1.1 - d / 900, 0.12, 0.8)); }
      if (h >= COMECA && h < ACABA && this.estado !== 'erupcao') this.comeca(); if ((h >= ACABA || h < 6) && this.estado === 'erupcao') this.#termina(); }
    const er = this.ativo; this.pulso = Math.max(0, this.pulso - dt * 0.55); const alvo = er ? 0.80 + 0.20 * ruido(U.uTempo.value * 0.21, 3) + 0.35 * this.pulso : 0.10; this.F = amortece(this.F, alvo, er ? 0.5 : 0.10, dt); this.uF.value = clamp(this.F, 0, 1.2);
    // correntes
    L.z += dt * (0.25 + 0.75 * L.y); if (er) { L.x = Math.min(1.06, L.x + dt / FRENTE_S); L.y = amortece(L.y, 1, 0.5, dt); L.w = amortece(L.w, 0.22, 0.2, dt); } else if (L.x > 0) { L.y = amortece(L.y, 0, 0.0085, dt); L.w = amortece(L.w, 1, 0.012, dt); if (L.y < 0.015) L.x = 0; }
    // fumaça: origem e força de cada grupo
    const O = this.uO.value; O[0].set(V.x, V.alto - 4, V.z, 1); for (let i = 0; i < 3; i++) O[1 + i].set(FOZ[i][0], 0, FOZ[i][1], L.x > 0.97 ? L.y : 0); for (let i = 0; i < 8; i++) { const [x, z] = FUMAROLAS[i]; O[4 + i].set(x, Math.max(0, alturaEm(x, z) - TERRA.dy), z, 0.55 + 0.45 * this.F); }
    const noite = 1 - clamp(U.uDia.value.g * 1.4, 0, 1); this.uBr.value = (0.05 + 0.50 * noite) * (0.35 + 1.3 * this.F) + this.pulso * 0.35 * (er ? 1 : 0); this.fonte.visible = this.F > 0.36; this.halo.visible = this.uBr.value > 0.03; this.lago.visible = d < 900;
    if (jogando) {
      if (er) { if ((this.tB -= dt) < 0) { this.tB = 0.9 + Math.random() * 3.0; const n = Math.random() < 0.25 ? 3 : 1; for (let i = 0; i < n; i++) this.#bomba(); if (Math.random() < 0.35) this.#estoura(0.4 + 0.5 * Math.random()); } if (d < 700) this.j.cam.treme(0.32 * (1 - d / 700) * this.F); }
      if (c) { c.cinza = amortece(c.cinza, er ? this.F * lerp(0.22, 0.90, 1 - suave(160, 640, d)) : 0, er ? 0.12 : 0.035, dt); c.cinzaChao = clamp((c.cinzaChao ?? 0) + dt * (er ? 0.0065 : -0.0016 - 0.02 * U.uChuva.value), 0, 1); }
    }
    this.j.audio.vulcao?.(clamp(this.F * 1.1 - 0.05, 0, 1) * clamp(1.15 - d / 950, 0, 1));
    // bombas incandescentes
    let n = 0; const P = this.j.part, cam = this.j.cam.pos; for (const b of this.bombas) {
      b.t += dt; b.v.y -= 9.8 * dt; b.p.addScaledVector(b.v, dt); const chao = Math.max(0, alturaEm(b.p.x, b.p.z)), dc = b.p.distanceTo(cam); if (dc < 230 && P?.fumo && Math.random() < dt * 34) P.fumo(b.p.x, b.p.y, b.p.z, b.k); if (b.t > 0.8 && b.p.y < chao + b.k * 0.4) { b.fim = true; const ag = alturaEm(b.p.x, b.p.z) < -0.1; P?.explode?.(b.p.x, chao, b.p.z, b.k, ag); this.j.audio.impacto?.(clamp(1 - dc / 260, 0, 1) * (0.5 + b.k * 0.5), ag); if (dc < 90) this.j.cam.treme(1.7 * (1 - dc / 90)); if (ag) this.j.agua.ondas?.gota(b.p.x, b.p.z, 0.9, -0.35, 1); this.j.fauna?.impacto?.(b.p.x, b.p.z, 3.2 + 3.4 * b.k, 70 + 90 * b.k); continue; }
      const e = b.k; b.g += dt * 5; this._m.makeRotationY(b.g).scale(_e.set(e, e * 0.8, e)).setPosition(b.p); this.mB.setMatrixAt(n++, this._m); }
    if (this.bombas.some((b) => b.fim)) this.bombas = this.bombas.filter((b) => !b.fim); if (n || this.mB.count) { this.mB.count = n; this.mB.instanceMatrix.needsUpdate = true; } this.mB.visible = n > 0;
  }
}
const _e = new THREE.Vector3();
