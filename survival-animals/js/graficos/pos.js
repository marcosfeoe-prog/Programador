// Acabamento do gráfico Alto: a cena é desenhada em HDR (luz sem limite de brilho), recebe oclusão de ambiente nos cantos e sob os
// corpos, a água enxerga a cena com a profundidade real, e no fim entram brilho, raios de sol entre as folhas, curva de tom,
// suavização de serrilhado e nitidez.
import * as THREE from 'three';
import { U, GLSL_TOM } from './atmosfera.js';
import { clamp, amortece } from '../nucleo/util.js';

const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', NB = 4;
export class Pos {
  constructor(renderer) {
    this.r = renderer; this.ligado = false; this.pode = !!renderer.capabilities.isWebGL2 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')); this.cam = new THREE.Camera(); this.cena = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.cena.add(this.q); this.sol = new THREE.Vector4(); this.fr = 0; this.op = {};
    const M = (u, fs, extra = {}) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: false, ...extra }), T = () => ({ value: null }), V2 = () => ({ value: new THREE.Vector2(1, 1) });
    // oclusão: 12 direções em espiral no hemisfério da superfície, com raio em metros
    this.mAO = M({ tP: T(), uPr: { value: new THREE.Matrix4() }, uInv: { value: new THREE.Matrix4() }, uPx: V2(), uR: { value: 0.75 } }, /* glsl */`varying vec2 v; uniform sampler2D tP; uniform mat4 uPr, uInv; uniform vec2 uPx; uniform float uR;
      vec3 pos(vec2 u){ vec4 p = uInv * vec4(vec3(u, texture2D(tP, u).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
      float h(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      void main(){
        float d0 = texture2D(tP, v).r; if (d0 >= 0.99999) { gl_FragColor = vec4(1.0, 1.0, 0.0, 1.0); return; } vec3 p = pos(v); if (-p.z > 90.0) { gl_FragColor = vec4(1.0, -p.z / 200.0, 0.0, 1.0); return; }
        vec3 a = pos(v + vec2(uPx.x, 0.0)) - p, b = p - pos(v - vec2(uPx.x, 0.0)), c = pos(v + vec2(0.0, uPx.y)) - p, d = p - pos(v - vec2(0.0, uPx.y)); vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));
        float ang = h(gl_FragCoord.xy) * 6.2832, o = 0.0, R = uR * clamp(-p.z * 0.10, 0.45, 2.6), esc = R * uPr[1][1] * 0.5 / -p.z; esc = min(esc, 0.16);
        for (int i = 0; i < 12; i++) { float r = (float(i) + 0.6) / 12.0, t = ang + float(i) * 2.39996; vec2 u = v + vec2(cos(t) * uPx.x / uPx.y, sin(t)) * r * esc; vec3 q = pos(u) - p; float l = length(q); o += max(dot(n, q) / max(l, 1e-3) - 0.12, 0.0) * smoothstep(R * 1.6, R * 0.25, l); }
        gl_FragColor = vec4(1.0 - min(1.0, o / 12.0 * 2.3) * smoothstep(90.0, 45.0, -p.z), -p.z / 200.0, 0.0, 1.0); }`);
    this.mBor = M({ t: T(), uD: V2() }, `varying vec2 v; uniform sampler2D t; uniform vec2 uD; void main(){ vec2 c = texture2D(t, v).rg; float s = c.r, w = 1.0; for (int i = 1; i < 4; i++) { for (int k = 0; k < 2; k++) { vec2 q = texture2D(t, v + uD * (k == 0 ? float(i) : -float(i))).rg; float g = exp(-abs(q.g - c.g) * 900.0 / (1.0 + c.g * 60.0)) * (1.0 - 0.18 * float(i)); s += q.r * g; w += g; } } gl_FragColor = vec4(s / w, c.g, 0.0, 1.0); }`);
    this.mMul = M({ t: T() }, 'varying vec2 v; uniform sampler2D t; void main(){ float a = texture2D(t, v).r; gl_FragColor = vec4(mix(vec3(0.045, 0.035, 0.03), vec3(1.0), a), 1.0); }', { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    // brilho: só o que passa da luz normal vaza para os lados
    this.mCla = M({ t: T(), uPx: V2(), uL: { value: 1.0 } }, 'varying vec2 v; uniform sampler2D t; uniform vec2 uPx; uniform float uL; vec3 f(vec2 u){ vec3 c = min(texture2D(t, u).rgb, vec3(24.0)); float l = max(c.r, max(c.g, c.b)); return c * (max(l - uL, 0.0) / max(l, 1e-3)) / (1.0 + l * 0.12); } void main(){ gl_FragColor = vec4((f(v + uPx * vec2(-1.0, -1.0)) + f(v + uPx * vec2(1.0, -1.0)) + f(v + uPx * vec2(-1.0, 1.0)) + f(v + uPx)) * 0.25, 1.0); }');
    this.mDes = M({ t: T(), uPx: V2() }, 'varying vec2 v; uniform sampler2D t; uniform vec2 uPx; void main(){ vec3 c = texture2D(t, v).rgb * 4.0; c += texture2D(t, v + uPx).rgb + texture2D(t, v - uPx).rgb + texture2D(t, v + vec2(uPx.x, -uPx.y)).rgb + texture2D(t, v - vec2(uPx.x, -uPx.y)).rgb; gl_FragColor = vec4(c / 8.0, 1.0); }');
    this.mSob = M({ t: T(), uPx: V2(), uG: { value: 1 } }, 'varying vec2 v; uniform sampler2D t; uniform vec2 uPx; uniform float uG; void main(){ vec3 c = vec3(0.0); c += texture2D(t, v + vec2(-uPx.x * 2.0, 0.0)).rgb + texture2D(t, v + vec2(uPx.x * 2.0, 0.0)).rgb + texture2D(t, v + vec2(0.0, uPx.y * 2.0)).rgb + texture2D(t, v - vec2(0.0, uPx.y * 2.0)).rgb; c += 2.0 * (texture2D(t, v + uPx).rgb + texture2D(t, v - uPx).rgb + texture2D(t, v + vec2(uPx.x, -uPx.y)).rgb + texture2D(t, v - vec2(uPx.x, -uPx.y)).rgb); gl_FragColor = vec4(c / 12.0 * uG, 1.0); }', { transparent: true, blending: THREE.AdditiveBlending });
    // raios de sol: o céu claro em volta do sol escorre pelos vãos entre as folhas
    this.mMas = M({ t: T(), uS: { value: this.sol }, uA: { value: 1.7 } }, 'varying vec2 v; uniform sampler2D t; uniform vec4 uS; uniform float uA; void main(){ vec4 c = texture2D(t, v); vec2 d = (v - uS.xy) * vec2(uA, 1.0); float ceu = smoothstep(700.0, 1500.0, c.a) * exp(-dot(d, d) * 5.0); gl_FragColor = vec4(min(c.rgb, vec3(3.0)) * ceu, 1.0); }');
    this.mRai = M({ t: T(), uS: { value: this.sol }, uF: { value: 0 } }, 'varying vec2 v; uniform sampler2D t; uniform vec4 uS; uniform float uF; float h(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); } void main(){ vec2 d = (uS.xy - v) / 22.0 * 0.92, u = v + d * h(gl_FragCoord.xy + uF); vec3 s = vec3(0.0); float k = 1.0; for (int i = 0; i < 22; i++) { s += texture2D(t, clamp(u, 0.0, 1.0)).rgb * k; k *= 0.952; u += d; } gl_FragColor = vec4(s / 22.0, 1.0); }');
    this.mFim = M({ t: T(), tB: T(), tR: T(), uS: { value: this.sol }, uExp: { value: 1.12 }, uB: { value: 0.55 }, uSub: U.uSubmerso, uT: { value: 0 }, uA: { value: 1.7 }, uCalor: { value: 0 } }, /* glsl */`varying vec2 v; uniform sampler2D t, tB, tR; uniform vec4 uS; uniform float uExp, uB, uSub, uT, uA, uCalor; ${GLSL_TOM}
      void main(){ vec2 u = v; if (uSub > 0.5) u += vec2(sin(v.y * 21.0 + uT * 1.7), cos(v.x * 17.0 + uT * 1.4)) * 0.0011; vec2 q = v * 2.0 - 1.0;
        vec4 c0 = texture2D(t, u); if (uCalor > 0.01) { float k = uCalor * smoothstep(25.0, 140.0, c0.a) * smoothstep(-0.30, 0.02, q.y) * smoothstep(0.55, 0.10, q.y); u.x += sin(v.y * 190.0 - uT * 7.0) * 0.0011 * k; u.y += sin(v.x * 60.0 + v.y * 120.0 - uT * 9.0) * 0.0009 * k; c0 = texture2D(t, u); }
        vec3 c = c0.rgb + texture2D(tB, u).rgb * uB + texture2D(tR, u).rgb * uS.w; c *= 1.0 - 0.20 * smoothstep(0.55, 1.75, dot(q, q)); c = tomFilme(c, uExp); c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(vec3(0.0031308), c)); gl_FragColor = vec4(c, dot(c, vec3(0.299, 0.587, 0.114))); }`);
    // suavização de serrilhado (FXAA) e um pouco de nitidez
    this.mAA = M({ t: T(), uPx: V2(), uT: { value: 0 } }, /* glsl */`varying vec2 v; uniform sampler2D t; uniform vec2 uPx; uniform float uT; float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      void main(){ vec4 M = texture2D(t, v); float n = texture2D(t, v + vec2(0.0, uPx.y)).a, s = texture2D(t, v - vec2(0.0, uPx.y)).a, e = texture2D(t, v + vec2(uPx.x, 0.0)).a, w = texture2D(t, v - vec2(uPx.x, 0.0)).a, m = M.a; float mx = max(m, max(max(n, s), max(e, w))), mn = min(m, min(min(n, s), min(e, w))), ct = mx - mn; vec3 c = M.rgb;
        if (ct > max(0.028, mx * 0.10)) { float nw = texture2D(t, v + uPx * vec2(-1.0, 1.0)).a, ne = texture2D(t, v + uPx).a, sw = texture2D(t, v - uPx).a, se = texture2D(t, v + uPx * vec2(1.0, -1.0)).a; vec2 d = vec2(-((nw + ne) - (sw + se)), (nw + sw) - (ne + se)); d.x = -(nw + ne - sw - se); float rd = max((nw + ne + sw + se) * 0.03125, 0.0078); float im = 1.0 / (min(abs(d.x), abs(d.y)) + rd); d = clamp(d * im, -8.0, 8.0) * uPx; vec3 A = 0.5 * (texture2D(t, v + d * (1.0 / 3.0 - 0.5)).rgb + texture2D(t, v + d * (2.0 / 3.0 - 0.5)).rgb), B = A * 0.5 + 0.25 * (texture2D(t, v - d * 0.5).rgb + texture2D(t, v + d * 0.5).rgb); float lb = dot(B, vec3(0.299, 0.587, 0.114)); c = lb < mn || lb > mx ? A : B; }
        else { vec3 viz = texture2D(t, v + vec2(uPx.x, 0.0)).rgb + texture2D(t, v - vec2(uPx.x, 0.0)).rgb + texture2D(t, v + vec2(0.0, uPx.y)).rgb + texture2D(t, v - vec2(0.0, uPx.y)).rgb; c = clamp(c + (c - viz * 0.25) * 0.38, vec3(mn) * 0.6, vec3(1.0)); }
        gl_FragColor = vec4(c + (h(gl_FragCoord.xy + fract(uT * 3.7) * 71.0) - 0.5) / 200.0, 1.0); }`);
  }
  #solta() { for (const k of ['rt', 'ao', 'ao2', 'cla', 'mas', 'rai', 'ldr']) { this[k]?.dispose(); this[k] = null; } this.copia?.dispose(); this.copia = null; for (const b of this.b ?? []) b.dispose(); this.b = null; }
  aplicaQualidade(q, w, h) {
    this.ligado = !!q.hdr && this.pode; if (!this.ligado) { this.#solta(); return; } w = Math.max(2, w); h = Math.max(2, h); if (this.rt && this.rt.width === w && this.rt.height === h) return; this.#solta(); this.w = w; this.h = h;
    const H = THREE.HalfFloatType, L = THREE.LinearFilter, R = (a, b, ex = {}) => new THREE.WebGLRenderTarget(Math.max(1, Math.round(a)), Math.max(1, Math.round(b)), { type: H, minFilter: L, magFilter: L, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, ...ex });
    this.rt = R(w, h, { depthBuffer: true }); this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.rt.depthTexture.minFilter = this.rt.depthTexture.magFilter = THREE.NearestFilter;
    this.ao = R(w / 2, h / 2, { type: THREE.HalfFloatType }); this.ao2 = this.ao.clone(); this.mas = R(w / 4, h / 4); this.rai = R(w / 4, h / 4); this.ldr = R(w, h, { type: THREE.UnsignedByteType }); this.b = []; for (let i = 0; i < NB; i++) this.b.push(R(w / (4 << i), h / (4 << i)));
    this.copia = new THREE.FramebufferTexture(w, h); this.copia.type = H; this.copia.minFilter = this.copia.magFilter = L; this.copia.internalFormat = 'RGBA16F';
  }
  #passe(mat, alvo) { this.q.material = mat; this.r.setRenderTarget(alvo); this.r.render(this.cena, this.cam); }
  /** abre a cena em HDR */
  abre() { this.r.setRenderTarget(this.rt); }
  /** no meio da cena, com tudo o que é opaco pronto: escurece os cantos e tira a cópia que a água enxerga */
  meio(cam) {
    const r = this.r, a = r.autoClear, s = r.shadowMap.enabled; r.autoClear = false; r.shadowMap.enabled = false; const u = this.mAO.uniforms; u.tP.value = this.rt.depthTexture; u.uPr.value.copy(cam.projectionMatrix); u.uInv.value.copy(cam.projectionMatrixInverse); u.uPx.value.set(1 / this.ao.width, 1 / this.ao.height);
    this.#passe(this.mAO, this.ao); const b = this.mBor.uniforms; b.t.value = this.ao.texture; b.uD.value.set(1 / this.ao.width, 0); this.#passe(this.mBor, this.ao2); b.t.value = this.ao2.texture; b.uD.value.set(0, 1 / this.ao.height); this.#passe(this.mBor, this.ao); this.mMul.uniforms.t.value = this.ao.texture; this.#passe(this.mMul, this.rt); r.copyFramebufferToTexture(this.copia); r.autoClear = a; r.shadowMap.enabled = s; return this.copia;
  }
  /** fecha: brilho, raios, tom e suavização, direto para a tela */
  fecha(dt, cam, calor = 0) {
    const r = this.r, a = r.autoClear; r.autoClear = false; const px = (m, t) => { m.uniforms.t.value = t.texture ?? t; m.uniforms.uPx?.value.set(1 / (t.width ?? t.image.width), 1 / (t.height ?? t.image.height)); return m; };
    this.fr = (this.fr + 7.13) % 97; const v = this._v ??= new THREE.Vector3(); v.copy(U.uSolCeu.value).multiplyScalar(1000).add(cam.position).project(cam); const frente = cam.getWorldDirection(this._d ??= new THREE.Vector3()).dot(U.uSolCeu.value), fora = Math.max(Math.abs(v.x), Math.abs(v.y)); const alvo = frente > 0.05 && U.uSubmerso.value < 0.5 ? clamp(1.7 - fora, 0, 1) * clamp(U.uSolCeu.value.y * 6 + 0.6, 0, 1) * clamp((U.uCorSol.value.r) / 3.2, 0, 1) : 0; this.kR = amortece(this.kR ?? 0, alvo, 5, dt || 0.03); this.sol.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, frente, this.kR * 0.55);
    this.#passe(px(this.mCla, this.rt), this.b[0]); for (let i = 1; i < NB; i++) this.#passe(px(this.mDes, this.b[i - 1]), this.b[i]); for (let i = NB - 1; i > 0; i--) { this.mSob.uniforms.uG.value = 0.85; this.#passe(px(this.mSob, this.b[i]), this.b[i - 1]); }
    if (this.kR > 0.02) { this.mMas.uniforms.uA.value = this.w / this.h; this.#passe(px(this.mMas, this.rt), this.mas); this.mRai.uniforms.uF.value = 0; this.#passe(px(this.mRai, this.mas), this.rai); }
    const u = this.mFim.uniforms; u.t.value = this.rt.texture; u.tB.value = this.b[0].texture; u.tR.value = this.rai.texture; u.uExp.value = r.toneMappingExposure * 1.10; u.uT.value = U.uTempo.value % 100; u.uCalor.value = calor; if (this.kR <= 0.02) this.sol.w = 0; this.#passe(this.mFim, this.ldr); this.mAA.uniforms.uT.value = this.fr; this.#passe(px(this.mAA, this.ldr), null); r.autoClear = a;
  }
}
