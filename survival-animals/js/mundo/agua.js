// Água: ondas do mar com física de dispersão, ondulação simulada em volta do animal (desacelera no raso, reflete na margem, carrega
// espuma e lodo), correnteza, refração e reflexo da cena, anéis de chuva, arrebentação e a visão por baixo (janela de Snell).
import * as THREE from 'three';
import { U, GLSL_VERT, GLSL_FRAG } from '../graficos/atmosfera.js';
import { GLSL_CEU, uCeuTex, uCeuBor } from './ceu.js';
import { GLSL_UV, FLUXO, marEm } from './relevo.js';
import { GLSL_ONDAS, MAR } from './ondas.js';
import { clamp, lerp } from '../nucleo/util.js';

const QUAD = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** simulação da superfície em volta do animal: equação da onda com velocidade √(g·h) no raso; R altura, G altura anterior, B espuma, A lodo */
class Ondas {
  constructor(renderer, n, area, np) {
    this.r = renderer; this.n = n; this.area = area; this.np = np; const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false }, V4 = () => new THREE.Vector4(9, 9, 1, 0);
    this.a = new THREE.WebGLRenderTarget(n, n, o); this.b = this.a.clone(); this.cx = this.cz = 0; this.fila = []; this.ant = new Map(); this.acum = 0;
    const dx = area / n; this.u = { tP: { value: null }, uDesl: { value: new THREE.Vector2() }, uPx: { value: 1 / n }, uCdt: { value: 1 / 60 / dx }, uNovo: { value: Array.from({ length: np }, V4) }, uVelho: { value: Array.from({ length: np }, V4) }, uLodo: { value: new Float32Array(np) }, uN: { value: 0 }, tAlt: U.uAlturaTex, uTerra: U.uTerra, uC: { value: new THREE.Vector2() }, uChuva: U.uChuva, uSem: { value: 0 }, tFluxo: U.tFluxo };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: QUAD,
      fragmentShader: /* glsl */`${GLSL_UV} varying vec2 vUv; uniform sampler2D tP, tAlt, tFluxo; uniform vec2 uDesl, uC; uniform float uPx, uCdt, uTerra, uChuva, uSem; uniform vec4 uNovo[${np}], uVelho[${np}]; uniform float uLodo[${np}]; uniform int uN;
      float solo(vec2 p){ return texture2D(tAlt, UV_ALT(p)).r + uTerra; }
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      void main(){
        vec2 u = vUv + uDesl, p = (vUv - 0.5) * ${area.toFixed(1)}, w0 = p + uC; float d = ${(area / n).toFixed(5)};
        vec4 c = texture2D(tP, u), e = texture2D(tP, u + vec2(uPx, 0.0)), w = texture2D(tP, u - vec2(uPx, 0.0)), n = texture2D(tP, u + vec2(0.0, uPx)), s = texture2D(tP, u - vec2(0.0, uPx));
        float D = -solo(w0); // a margem reflete: vizinho em terra devolve a própria altura
        float he = -solo(w0 + vec2(d, 0.0)) > 0.0 ? e.r : c.r, hw = -solo(w0 - vec2(d, 0.0)) > 0.0 ? w.r : c.r, hn = -solo(w0 + vec2(0.0, d)) > 0.0 ? n.r : c.r, hs = -solo(w0 - vec2(0.0, d)) > 0.0 ? s.r : c.r;
        float lap = he + hw + hn + hs - 4.0 * c.r, vel = sqrt(9.81 * clamp(D, 0.012, 0.32)), K = vel * uCdt; K = min(K * K, 0.45);
        float h = c.r + (c.r - c.g) * 0.991 + K * lap; h *= mix(0.990, 0.9972, smoothstep(0.02, 0.4, D));
        vec2 fl = texture2D(tFluxo, UV_SOM(w0)).rg; vec2 q = u - fl * ${(1 / 60 / area).toFixed(7)}; vec2 g2 = texture2D(tP, q).ba; // espuma e lodo descem o rio
        float f = mix(g2.x, (e.b + w.b + n.b + s.b) * 0.25, 0.10) * 0.9885 - 0.0008, lo = mix(g2.y, (e.a + w.a + n.a + s.a) * 0.25, 0.05) * 0.9972 - 0.0002;
        for (int i = 0; i < ${np}; i++) { if (i >= uN) break; vec4 a = uNovo[i], b = uVelho[i]; vec2 da = p - a.xy, db = p - b.xy; float g = exp(-dot(da, da) / (a.z * a.z)), k = exp(-dot(db, db) / (b.z * b.z)); h += (g - k) * a.w; f += g * b.w; lo += exp(-dot(da, da) / (a.z * a.z * 3.0)) * uLodo[i]; }
        if (uChuva > 0.02) { vec2 id = floor(vUv * ${Math.round(area * 1.6)}.0), ce = fract(vUv * ${Math.round(area * 1.6)}.0) - 0.5; float k = h21(id + uSem); if (k > 1.0 - uChuva * 0.022) { ce -= (vec2(h21(id + 3.7 + uSem), h21(id + 8.1 - uSem)) - 0.5) * 0.7; h -= 0.030 * exp(-dot(ce, ce) * 90.0); } }
        vec2 bo = smoothstep(vec2(0.0), vec2(0.07), vUv) * smoothstep(vec2(0.0), vec2(0.07), 1.0 - vUv); float m = bo.x * bo.y, seco = smoothstep(0.04, -0.03, D); h *= 1.0 - seco; f *= 1.0 - 0.25 * seco;
        gl_FragColor = vec4(clamp(h, -0.45, 0.45) * m, c.r * m, clamp(f, 0.0, 1.0) * m, clamp(lo, 0.0, 1.0) * m);
      }` });
    this.cena = new THREE.Scene(); this.cena.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat)); this.cam = new THREE.Camera(); this.limpa();
  }
  limpa() { const a = this.r.getRenderTarget(), c = new THREE.Color(), al = this.r.getClearAlpha(); this.r.getClearColor(c); this.r.setClearColor(0, 0); for (const t of [this.a, this.b]) { this.r.setRenderTarget(t); this.r.clear(); } this.r.setRenderTarget(a); this.r.setClearColor(c, al); this.ant.clear(); }
  /** fonte contínua (parte do corpo): id identifica a posição anterior; lodo = quanto barro levanta */
  corpo(id, x, z, raio, forca, espuma, lodo = 0) { this.fila.push({ id, x, z, raio, forca, espuma, lodo }); }
  gota(x, z, raio, forca, espuma = 0, lodo = 0) { this.fila.push({ id: null, x, z, raio, forca, espuma, lodo }); }
  passo(dt, fx, fz) {
    this.acum = Math.min(this.acum + dt * 60, 2.5); let k = Math.floor(this.acum); if (!k) return; this.acum -= k; const A = this.area, px = A / this.n, nx = Math.round(fx / px) * px, nz = Math.round(fz / px) * px; let dx = nx - this.cx, dz = nz - this.cz;
    if (Math.abs(dx) > A * 0.7 || Math.abs(dz) > A * 0.7) { this.limpa(); dx = dz = 0; } this.cx = nx; this.cz = nz; const u = this.u; u.uC.value.set(nx, nz); const rt = this.r.getRenderTarget(), R = A * 0.5;
    const lista = this.fila.splice(0, this.fila.length).filter((f) => Math.abs(f.x - nx) < R && Math.abs(f.z - nz) < R).slice(0, this.np), vistos = new Set();
    for (let s = 0; s < k; s++) {
      u.uDesl.value.set(s ? 0 : dx / A, s ? 0 : dz / A); u.uSem.value = Math.random() * 97; let n = 0; const L = u.uLodo.value;
      for (const f of lista) {
        if (f.id === null) { if (s) continue; L[n] = f.lodo; u.uNovo.value[n].set(f.x - nx, f.z - nz, f.raio, f.forca); u.uVelho.value[n].set(f.x - nx, f.z - nz, f.raio * 1.8, f.espuma); n++; continue; }
        const a = this.ant.get(f.id) ?? f, t0 = s / k, t1 = (s + 1) / k; L[n] = f.lodo; u.uNovo.value[n].set(a.x + (f.x - a.x) * t1 - nx, a.z + (f.z - a.z) * t1 - nz, f.raio, f.forca); u.uVelho.value[n].set(a.x + (f.x - a.x) * t0 - nx, a.z + (f.z - a.z) * t0 - nz, f.raio, f.espuma); n++; vistos.add(f.id);
      }
      u.uN.value = n; u.tP.value = this.a.texture; this.r.setRenderTarget(this.b); this.r.render(this.cena, this.cam); [this.a, this.b] = [this.b, this.a];
    }
    for (const f of lista) if (f.id !== null) this.ant.set(f.id, { x: f.x, z: f.z }); for (const id of this.ant.keys()) if (!vistos.has(id)) this.ant.delete(id); this.r.setRenderTarget(rt);
  }
  descarta() { this.a.dispose(); this.b.dispose(); this.mat.dispose(); }
}

/** correnteza em textura: R e G em m/s */
function texturaFluxo() { const n = FLUXO.nx * FLUXO.nz, d = new Uint16Array(n * 4); for (let k = 0; k < n; k++) { d[4 * k] = THREE.DataUtils.toHalfFloat(FLUXO.v[2 * k]); d[4 * k + 1] = THREE.DataUtils.toHalfFloat(FLUXO.v[2 * k + 1]); } const t = new THREE.DataTexture(d, FLUXO.nx, FLUXO.nz, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }

const GLSL_AGUA = /* glsl */`
uniform sampler2D tNorm, tOnda, tRefl, tAlt, uSombraTex, uBio, tCena, tFluxo; uniform vec4 uOnda; uniform float uOndaPx, uTemRefl, uTemCena, uTerra, uChuva; uniform vec2 uTela; uniform mat4 uVP; uniform vec3 uSol, uCorSol; varying vec4 vRefl; varying vec3 vMar;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
#if DETALHE > 1
uniform sampler2D tCeuB;
/** céu amaciado, com filtro cúbico: a água amplia o reflexo, e as emendas da textura virariam um desenho de curvas de nível */
vec3 ceuLiso(vec3 d){ float el = asin(clamp(d.y, 0.0, 1.0)) / 1.5707963; vec2 T = vec2(512.0, 176.0), p = vec2(atan(d.x, d.z) * 0.15915494, clamp(sqrt(el), 0.006, 0.992)) * T - 0.5, i = floor(p), f = p - i, g = 1.0 - f, w0 = g * g * g / 6.0, w1 = 2.0 / 3.0 - 0.5 * f * f * (2.0 - f), w3 = f * f * f / 6.0, a = w0 + w1, b = 1.0 - a, h0 = (i - 0.5 + w1 / a) / T, h1 = (i + 1.5 + w3 / max(b, 1e-4)) / T;
  return a.y * (a.x * textureLod(tCeuB, h0, 0.0).rgb + b.x * textureLod(tCeuB, vec2(h1.x, h0.y), 0.0).rgb) + b.y * (a.x * textureLod(tCeuB, vec2(h0.x, h1.y), 0.0).rgb + b.x * textureLod(tCeuB, h1, 0.0).rgb); }
#else
#define ceuLiso corCeu
#endif
/** anéis das gotas de chuva: inclinação da superfície em uma grade de gotas aleatórias */
vec2 aneis(vec2 p, float e, float s0){ vec2 g = p * e, id = floor(g), q = fract(g) - 0.5; float a = h21(id + s0), t = fract(uTempo * (0.85 + 0.5 * a) + a * 7.0), viva = step(1.0 - uChuva * 0.95, h21(id + floor(uTempo * (0.85 + 0.5 * a) + a * 7.0) * 1.37 + s0)); q -= (vec2(h21(id + 2.3), h21(id + 5.9)) - 0.5) * 0.45; float r = length(q), x = (r - t * 0.42) * 34.0; return q / max(r, 1e-3) * sin(x) * exp(-x * x * 0.16) * (1.0 - t) * viva; }
float espumaTex(vec2 p){ float a = texture2D(uRuido, p * 0.42).g, b = texture2D(uRuido, p * 1.13 + 0.37).g, c = texture2D(uRuido, p * 0.17 + 0.6).r; return clamp(a * 0.75 + b * 0.55 + (c - 0.5) * 0.9, 0.0, 1.2); }
/** normal miúda levada pela correnteza em duas fases que se revezam, para a textura nunca esticar */
vec2 miuda(vec2 p, vec2 fl, float t, float dist){
  #if DETALHE > 0
    float fv = dot(fl, fl); if (fv > 0.0006 && dist < 24.0) { float T = 3.4, f1 = fract(t / T), f2 = fract(t / T + 0.5), k = abs(1.0 - 2.0 * f1); vec2 a = p - fl * T * (f1 - 0.5), b = p - fl * T * (f2 - 0.5) + 0.37;
      return mix((texture2D(tNorm, a * 0.21).rg - 0.5) * 1.0 + (texture2D(tNorm, a.yx * 0.57).rg - 0.5) * 1.1, (texture2D(tNorm, b * 0.21).rg - 0.5) * 1.0 + (texture2D(tNorm, b.yx * 0.57).rg - 0.5) * 1.1, k) * 1.25; }
  #endif
  return (texture2D(tNorm, p.yx * 0.19 + vec2(-t * 0.016, t * 0.011)).rg - 0.5) * 0.85 + (texture2D(tNorm, p * 0.53 + vec2(t * 0.036, -t * 0.028)).rg - 0.5) * 0.95; }
`;

export class Agua {
  constructor(renderer, tex) {
    this.r = renderer; this.pos = null; this.ondas = null; this.refl = null; this.camR = new THREE.PerspectiveCamera(); this.camR.layers.set(2); this.mR = new THREE.Matrix4(); U.tFluxo.value = texturaFluxo();
    this.u = { ...U, tCeu: uCeuTex, tCeuB: uCeuBor, tNorm: { value: tex.agua_n }, uOndaPx: { value: 1 / 128 }, tRefl: { value: null }, uReflM: { value: this.mR }, uTemRefl: { value: 0 }, uCentro: { value: new THREE.Vector2() }, tAlt: U.uAlturaTex, tCena: { value: null }, uTemCena: { value: 0 }, uTela: { value: new THREE.Vector2(1, 1) }, uVP: { value: new THREE.Matrix4() } };
    this.mat = this.#material({ DETALHE: 1, MARCHA: 0, PASSO: '1.7' });
    this.malha = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.malha.frustumCulled = false; this.malha.matrixAutoUpdate = false; this.malha.renderOrder = 10; this.malha.name = 'agua'; this.tam = new THREE.Vector2();
    // pouco antes de desenhar a água, copia o que já está na tela: é o que se vê através dela, dobrado pelas ondas
    this.malha.onBeforeRender = (r, cena, cam) => { this.u.uTemCena.value = 0; const P = this.pos; if (P?.ligado && r.getRenderTarget() === P.rt) { this.u.tCena.value = P.meio(cam); this.u.uTela.value.set(P.w, P.h); this.u.uTemCena.value = 1; this.mat.uniformsNeedUpdate = true; return; } if (this.semCopia || cam === this.camR || r.getRenderTarget()) return; r.getDrawingBufferSize(this.tam); const { x: w, y: h } = this.tam; if (!this.copia || this.copia.image.width !== w || this.copia.image.height !== h) { this.copia?.dispose(); this.copia = new THREE.FramebufferTexture(w, h); this.copia.minFilter = this.copia.magFilter = THREE.LinearFilter; } r.copyFramebufferToTexture(this.copia); this.u.tCena.value = this.copia; this.u.uTela.value.set(w, h); this.u.uTemCena.value = 1; this.mat.uniformsNeedUpdate = true; };
  }
  #material(def) {
    return new THREE.ShaderMaterial({
      defines: def, uniforms: this.u, transparent: true, depthWrite: true /* a onda da frente esconde a de trás */, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */`${GLSL_VERT}
        uniform vec2 uCentro; uniform float uTempo, uTerra; uniform sampler2D uBio, tOnda, tAlt; uniform vec4 uOnda; uniform mat4 uReflM; varying vec4 vRefl; varying vec3 vMar; ${GLSL_ONDAS}
        void main(){ vec3 p = vec3(position.x + uCentro.x, 0.0, position.z + uCentro.y); float d = length(position.xz);
          float per = smoothstep(34.0, 8.0, d), ad = uMarE.y; p.y = per * ad * (sin(p.x * 1.3 + uTempo * 1.1) + sin(p.z * 1.7 - uTempo * 1.3) + sin((p.x + p.z) * 0.8 + uTempo * 0.7) + 0.7 * sin(p.x * 3.1 - p.z * 1.4 + uTempo * 2.6));
          vMar = vec3(0.0); if (d < 230.0) { float m = texture2D(uBio, UV_BIO(p.xz)).a; if (m > 0.02) { float pr = -(texture2D(tAlt, UV_ALT(p.xz)).r + uTerra), A = cabeOnda(m, pr) * smoothstep(230.0, 120.0, d); vec3 o = ondasMar(p.xz, A); p.y += o.x; vMar = vec3(o.x, A, m); } }
          vec2 uvO = (p.xz - uOnda.xy) / uOnda.z + 0.5; if (uOnda.w > 0.5 && all(greaterThan(uvO, vec2(0.01))) && all(lessThan(uvO, vec2(0.99)))) { float h = texture2D(tOnda, uvO).r * 0.45; p.y += h / (1.0 + abs(h) * 14.0); }
          vMundo = p; vNevoa = nevoaAr(p); vRefl = uReflM * vec4(p.x, 0.0, p.z, 1.0); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: /* glsl */`${GLSL_FRAG} ${GLSL_CEU} ${GLSL_ONDAS} ${GLSL_AGUA}
        /** a cena já desenhada, lida na direção de um ponto do mundo; a = 1 se ele está na tela */
        vec4 naTela(vec3 w){ vec4 c = uVP * vec4(w, 1.0); if (c.w <= 0.1) return vec4(0.0); vec2 u = c.xy / c.w * 0.5 + 0.5; vec2 b = smoothstep(vec2(0.0), vec2(0.06), u) * smoothstep(vec2(0.0), vec2(0.06), 1.0 - u); return vec4(texture2D(tCena, clamp(u, 0.002, 0.998)).rgb, b.x * b.y); }
        void main(){
          vec2 p = vMundo.xz; float prof = -(texture2D(tAlt, UV_ALT(p)).r + uTerra); if (prof + max(vMar.x, 0.0) < -0.10) discard;
          vec3 V = cameraPosition - vMundo; float dist = length(V); V /= dist; float t = uTempo; vec2 fl = texture2D(tFluxo, UV_SOM(p)).rg * (1.0 + 1.2 * uChuva);
          vec2 na = texture2D(tNorm, p * 0.061 + vec2(t * 0.006, t * 0.009)).rg - 0.5; float brisa = texture2D(uRuido, p * 0.0063 + t * 0.0016).r, forte = clamp((uMarE.w - 1.0) * 0.55, 0.0, 1.0), vento = 0.55 + 0.9 * brisa + 1.1 * forte;
          vec2 n = (na * 0.55 + miuda(p, fl, t, dist)) * 0.26 * vento * mix(1.0, 0.30, smoothstep(10.0, 110.0, dist)) * smoothstep(-0.05, 0.6, prof + 0.15) * (1.0 + 0.8 * vMar.z);
          float espuma = 0.0, lodo = 0.0, crista = 0.0;
          if (vMar.y > 0.004) { vec3 o = ondasMar(p, vMar.y); n -= o.yz * mix(0.95, 0.35, smoothstep(40.0, 220.0, dist)); crista = smoothstep(0.50, 0.95, o.x / (vMar.y * 1.15 + 0.02)); }
          if (uChuva > 0.02 && dist < 26.0) { float k = smoothstep(26.0, 8.0, dist); n += (aneis(p, 2.3, 0.0) + aneis(p + 7.7, 3.7, 4.0) * 0.7) * 0.36 * k; } n += (vec2(texture2D(uRuido, p * 3.1 + t * 0.9).r, texture2D(uRuido, p * 2.7 - t * 0.8).b) - 0.5) * 0.16 * uChuva;
          if (uOnda.w > 0.5) { vec2 uo = (p - uOnda.xy) / uOnda.z + 0.5; if (all(greaterThan(uo, vec2(0.01))) && all(lessThan(uo, vec2(0.99)))) {
            vec4 c = texture2D(tOnda, uo); float gx = texture2D(tOnda, uo + vec2(uOndaPx, 0.0)).r - texture2D(tOnda, uo - vec2(uOndaPx, 0.0)).r, gz = texture2D(tOnda, uo + vec2(0.0, uOndaPx)).r - texture2D(tOnda, uo - vec2(0.0, uOndaPx)).r;
            vec2 io = vec2(gx, gz) / (2.0 * uOndaPx * uOnda.z) * 0.85; n -= io / (1.0 + length(io) * 1.4); espuma = c.b; lodo = c.a; } }
          vec3 N = normalize(vec3(n.x, 1.0, n.y));
          if (uSubmerso > 0.5) {                                          // vista por baixo: fora da janela de Snell a superfície vira espelho do fundo
            vec3 I = -V, Nd = normalize(vec3(-n.x * 1.4, -1.0, -n.y * 1.4)); vec3 T = refract(I, Nd, 1.333); vec3 c; vec3 fundo = uAguaCor * (0.85 + clamp((n.x * 0.8 + n.y) * 1.3, -0.30, 0.55) + 0.30 * clamp(causticas(p * 0.9) - 0.25, 0.0, 0.6));
            if (dot(T, T) < 0.01) c = fundo; else { float k = 1.0 - pow(1.0 - max(dot(I, vec3(0.0, 1.0, 0.0)), 0.0), 4.0); vec3 sky = corCeu(normalize(vec3(T.x, max(T.y, 0.02), T.z))); sky = mix(vec3(0.05, 0.07, 0.03) * uDia, sky, smoothstep(0.10, 0.50, T.y + (texture2D(uRuido, p * 0.09).r - 0.5) * 0.35)); float s = max(dot(T, uSol), 0.0); c = mix(fundo, sky * 0.75 + uCorSol * (pow(s, 60.0) * 0.9 + pow(s, 8.0) * 0.12), k); }
            c += (espuma + crista * vMar.y) * vec3(0.25, 0.27, 0.24) * uDia; c = mix(c, vec3(0.10, 0.075, 0.04) * uDia, lodo * 0.6);
            gl_FragColor = vec4(aplicaAr(c, vec3(p.x, -0.002, p.y)), 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            return; }
          float nv = max(dot(N, V), 0.0), F = 0.02 + 0.98 * pow(1.0 - nv, 5.0); F *= 0.94 * (1.0 - 0.72 * clamp(vMar.y * 1.1, 0.0, 1.0) * smoothstep(12.0, 80.0, dist)); // mar agitado, visto rente, reflete menos céu: as faces das ondas olham para quem vê
          // ---- reflexo: plano, ou raio marchado sobre o relevo que busca a cor na própria tela; o resto é céu
          vec3 R = reflect(-V, N); R.y = abs(R.y) + 0.012; R = normalize(R); vec3 refl = ceuLiso(R); float ab = 0.0;
          if (uTemRefl > 0.5) { vec2 ur = vRefl.xy / vRefl.w + n * 0.050 * vec2(1.0, 1.5) * (min(1.0, 9.0 / dist + 0.35) + 3.0 * vMar.y); vec4 q = texture2D(tRefl, clamp(ur, 0.002, 0.998)); refl = mix(refl, q.rgb / max(q.a, 1e-3), clamp(q.a, 0.0, 1.0) * (1.0 - 0.7 * smoothstep(0.12, 0.55, vMar.y))); ab = q.a; }
          vec4 naT = vec4(0.0);
          #if MARCHA > 0
          if (uTemRefl < 0.5 && F > 0.045) { vec3 q = vMundo; float s = 2.4 + dist * 0.04, ok = 0.0, alt = 0.0; for (int i = 0; i < MARCHA; i++) { q = vMundo + R * s; alt = texture2D(tAlt, UV_ALT(q.xz)).r + uTerra; float copa = min(1.0, (1.0 - texture2D(uSombraTex, UV_SOM(q.xz)).g) * 2.6) * 10.5; if (q.y < alt + step(0.0, alt) * copa && alt > 0.02) { ok = 1.0; break; } if (q.y > 45.0) break; s *= PASSO; }
            if (ok > 0.5) { vec3 mata = vec3(0.060, 0.072, 0.034) * uDia * (0.7 + 0.6 * texture2D(uRuido, q.xz * 0.07).r); refl = mix(mata, vNevoa.rgb, 1.0 - exp(-s * 0.0032)); ab = 0.85; if (uTemCena > 0.5) naT = naTela(q); } }
          #endif
          float sol = texture2D(uSombraTex, clamp(UV_SOM(p), 0.0, 1.0)).r;
          // ---- brilho do sol: lóbulo largo mais cintilação das ondinhas
          vec3 H = normalize(uSol + V); vec3 Ne = normalize(vec3(n.x * 1.15, 1.0, n.y * 1.15)); float nh = max(dot(Ne, H), 0.0), br = pow(nh, mix(460.0, 130.0, smoothstep(5.0, 90.0, dist)));
          #if DETALHE > 1
          { vec2 mi = (texture2D(tNorm, p * 1.9 + t * 0.05).rg + texture2D(tNorm, p.yx * 3.3 - t * 0.06).rg - 1.0) * 0.42 * vento; vec3 Nm = normalize(vec3(n.x + mi.x, 1.0, n.y + mi.y)); br += 1.7 * pow(max(dot(Nm, H), 0.0), 900.0) * smoothstep(60.0, 6.0, dist); }
          #endif
          vec3 esp = uCorSol * br * 5.0 * sol * (1.0 - 0.9 * ab);
          // ---- espuma: margem, esteira, cristas e arrebentação
          float linha = prof + vMar.x + 0.020 * sin(t * 0.8 + p.x * 0.7 + p.y * 0.5), nr = linha < 0.08 ? texture2D(uRuido, p * 0.55 + vec2(t * 0.02, -t * 0.013)).r : 0.0, tx = espuma > 0.01 || vMar.z > 0.04 || linha < 0.3 ? espumaTex(p * (1.0 - 0.35 * vMar.z) + vec2(t * 0.03, -t * 0.02) * vMar.z) : 0.5;
          float mg = smoothstep(0.075, 0.0, linha) * smoothstep(-0.03, 0.01, linha) * smoothstep(0.42, 0.66, nr) * 0.42, es = clamp(smoothstep(0.08, 0.70, espuma * (0.40 + tx * 1.05)), 0.0, 1.0) * 0.86; float fo = max(mg, es);
          if (vMar.z > 0.04) { float m = vMar.z, qb = smoothstep(1.35, 0.25, prof) * smoothstep(-0.02, 0.10, prof), f1 = prof * 1.05 + 0.55 * (texture2D(uRuido, p * vec2(0.010, 0.022)).r - 0.5) + t * 0.105, cr = fract(f1), l1 = smoothstep(0.0, 0.05, cr) * smoothstep(0.36, 0.05, cr) * smoothstep(1.9 + uMarE.x * 1.5, 0.15, prof), sw = smoothstep(0.17 + 0.10 * sin(t * 0.66 + p.y * 0.04), 0.0, linha);
            float ca = crista * smoothstep(0.24, 0.75, uMarE.x) * smoothstep(0.42, 0.80, tx + 0.35 * (brisa - 0.4)), que = crista * qb * 1.1; fo = max(fo, m * clamp(max(max(l1 * (0.22 + 0.90 * smoothstep(0.30, 0.72, tx)), sw * smoothstep(0.22, 0.60, tx)), max(ca, que * smoothstep(0.20, 0.55, tx))), 0.0, 0.95)); }
          vec3 cE = (uCorSol * 0.090 * mix(0.35, 1.0, sol) + vec3(0.19, 0.21, 0.22) * uDia + uIV * 0.12 / (1.0 + dist * dist * 0.010));
          // ---- luz que atravessa a crista e o lodo em suspensão
          vec3 c = refl * F + esp; float a = F; { float cx = max(vMar.x, 0.0); cx /= 1.0 + 0.9 * cx; cx *= 0.12 + 0.88 * smoothstep(85.0, 14.0, dist); float atr = pow(max(dot(-V, uSol), 0.0), 3.0) * cx * 1.6 + cx * 0.22; vec3 tl = uAguaCor * 5.0 * atr * vec3(0.7, 1.1, 1.0) * vMar.z; c += tl; a = max(a, min(0.45, dot(tl, vec3(0.5)))); }
          c = mix(c, vNevoa.rgb * F, vNevoa.a); float raso = smoothstep(-0.02, 0.07, prof + max(vMar.x, 0.0)); c *= raso; a *= raso;
          float corpoMar = vMar.z * smoothstep(0.15, 0.02, V.y) * smoothstep(0.1, 0.8, prof + max(vMar.x, 0.0)); // vista de lado, a onda é grossa demais para se ver o que está atrás
          #ifdef TONE_MAPPING
            float lum = dot(c, vec3(0.3, 0.6, 0.1)), ex = min(max(lum - a * 1.5, 0.0), 1.0), A = clamp(pow(max(a, 0.0), 0.62) + ex, 0.0, 1.0); vec3 cc = min(c / max(a + ex, 1e-3), vec3(6.0));
            float lb = lodo * 0.62 * smoothstep(0.03, 0.25, prof); cc = mix(cc, vec3(0.115, 0.088, 0.048) * uDia + uCorSol * 0.012, lb * (1.0 - A)); A = max(A, lb); { float A2 = 1.0 - (1.0 - A) * (1.0 - corpoMar); cc = (cc * A + uAguaCor * (A2 - A)) / max(A2, 1e-3); A = A2; }
            cc = mix(cc, cE, fo * (1.0 - vNevoa.a)); A = max(A, fo); if (vNevoa.a > 0.0) A = mix(A, 1.0, vNevoa.a * 0.35 * step(0.3, prof));
            gl_FragColor = vec4(cc, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            if (naT.a > 0.0) gl_FragColor.rgb = mix(gl_FragColor.rgb, naT.rgb, naT.a * 0.92 * (1.0 - fo) * (1.0 - min(1.0, ex * 2.0)));
            if (uTemCena > 0.5) { vec2 us = gl_FragCoord.xy / uTela, de = clamp(n * vec2(0.085, 0.060) * min(prof, 1.3) / (0.9 + dist * 0.16), -0.030, 0.030) * smoothstep(0.02, 0.20, V.y); vec3 atras;
              #if DETALHE > 1
                atras = vec3(texture2D(tCena, clamp(us + de * 0.98, 0.001, 0.999)).r, texture2D(tCena, clamp(us + de, 0.001, 0.999)).g, texture2D(tCena, clamp(us + de * 1.02, 0.001, 0.999)).b);
              #else
                atras = texture2D(tCena, clamp(us + de, 0.001, 0.999)).rgb;
              #endif
              gl_FragColor = vec4(mix(atras, gl_FragColor.rgb, A), 1.0); } else gl_FragColor = vec4(gl_FragColor.rgb * A, A);
          #else
            vec2 us = gl_FragCoord.xy / uTela, de = clamp(n * vec2(0.085, 0.060) * min(prof, 1.3) / (0.9 + dist * 0.16), -0.030, 0.030) * smoothstep(0.02, 0.20, V.y); vec4 q0 = texture2D(tCena, clamp(us + de, 0.001, 0.999)); if (q0.a < dist * 0.985) q0 = texture2D(tCena, us); vec3 atras = mix(q0.rgb, uAguaCor, corpoMar); float lb = lodo * 0.62 * smoothstep(0.03, 0.25, prof); atras = mix(atras, vec3(0.115, 0.088, 0.048) * uDia + uCorSol * 0.012, lb);
            float toca = 1.0 - smoothstep(0.0, 0.16, (q0.a - dist) * max(V.y, 0.12)); fo = max(fo, toca * smoothstep(0.30, 0.75, tx) * 0.55 * smoothstep(0.05, 0.3, prof));
            vec3 cf = mix(atras * (1.0 - a) + c, cE, fo * (1.0 - vNevoa.a)); cf = mix(cf, vNevoa.rgb, vNevoa.a * 0.55 * step(0.3, prof)); gl_FragColor = vec4(cf, 1.0);
          #endif
        }`,
    });
  }
  #grade(seg, fino, larg, cresce) { const r = [0]; for (let i = 1; i <= fino; i++) r.push(i * larg / fino); let x = larg, k = larg / fino; while (x < 1650) { k *= cresce; x += k; r.push(x); } const pos = [], id = []; r.forEach((R, i) => { for (let a = 0; a < seg; a++) { const t = (a + (i & 1) * 0.5) / seg * Math.PI * 2; pos.push(Math.sin(t) * R, 0, Math.cos(t) * R); } }); for (let i = 0; i < r.length - 1; i++) for (let a = 0; a < seg; a++) { const b = (a + 1) % seg, A = i * seg + a, B = i * seg + b; if (i & 1) id.push(A, A + seg, B + seg, A, B + seg, B); else id.push(A, A + seg, B, B, A + seg, B + seg); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(id); return g; }
  aplicaQualidade(q, w, h) {
    if (this._q !== q) {
      this._q = q; this.malha.geometry.dispose(); this.malha.geometry = this.#grade(...q.gradeAgua); this.mat.dispose(); this.mat = this.#material({ DETALHE: q.aguaDetalhe, MARCHA: q.marcha, PASSO: Math.pow(76, 1 / Math.max(1, q.marcha)).toFixed(3) }); this.malha.material = this.mat;
      if (this.ondas?.n !== q.ondas || this.ondas?.area !== q.ondasArea) { this.ondas?.descarta(); this.ondas = null; try { this.ondas = this.r.capabilities.isWebGL2 && (this.r.extensions.has('EXT_color_buffer_float') || this.r.extensions.has('EXT_color_buffer_half_float')) ? new Ondas(this.r, q.ondas, q.ondasArea, q.ondasFontes) : null; } catch { this.ondas = null; } }
    }
    U.uOnda.value.w = this.ondas ? 1 : 0; this.u.uOndaPx.value = 1 / q.ondas; const rw = Math.round(w * q.reflexo), rh = Math.round(h * q.reflexo);
    if (!q.reflexo) { this.refl?.dispose(); this.refl = null; } else if (!this.refl || Math.abs(this.refl.width - rw) > 24) { this.refl?.dispose(); this.refl = new THREE.WebGLRenderTarget(rw, rh, { type: THREE.HalfFloatType, depthBuffer: true, stencilBuffer: false }); this.u.tRefl.value = this.refl.texture; }
  }
  reflete(cena, cam) {
    this.u.uTemRefl.value = 0; if (!this.refl || cam.position.y <= 0.02) return; const c = this.camR, p = cam.position; c.fov = cam.fov; c.aspect = cam.aspect; c.near = 0.15; c.far = 1600; c.updateProjectionMatrix(); const f = this._f ??= new THREE.Vector3(); cam.getWorldDirection(f);
    c.position.set(p.x, -p.y, p.z); c.up.set(0, 1, 0); c.lookAt(p.x + f.x, -p.y - f.y, p.z + f.z); c.updateMatrixWorld(); this.mR.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    { // plano próximo oblíquo: corta o que está abaixo da água sem usar discard nos materiais
      const pl = (this._pl ??= new THREE.Plane()).set(this._n ??= new THREE.Vector3(0, 1, 0), 0.02); pl.normal.set(0, 1, 0); pl.constant = 0.02; pl.applyMatrix4(c.matrixWorldInverse); const E = c.projectionMatrix.elements, cl = (this._cl ??= new THREE.Vector4()).set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), q = (this._q4 ??= new THREE.Vector4()).set((Math.sign(cl.x) + E[8]) / E[0], (Math.sign(cl.y) + E[9]) / E[5], -1, (1 + E[10]) / E[14]); cl.multiplyScalar(2 / cl.dot(q)); E[2] = cl.x; E[6] = cl.y; E[10] = cl.z + 1; E[14] = cl.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    }
    const r = this.r, rt = r.getRenderTarget(), cor = this._c ??= new THREE.Color(), al = r.getClearAlpha(); r.getClearColor(cor); r.setClearColor(0, 0); U.uEspelho.value = 1; r.setRenderTarget(this.refl); r.clear(); r.render(cena, c); r.setRenderTarget(rt); r.setClearColor(cor, al); U.uEspelho.value = 0; this.u.uTemRefl.value = 1;
  }
  atualiza(dt, foco, cam, cam3) {
    const perto = cam.y < 0 || foco.distanceTo(cam) < 40; this.u.uCentro.value.set(perto ? foco.x : cam.x, perto ? foco.z : cam.z); U.uMarE.value.set(MAR.a, MAR.doce, MAR.pica, U.uVento.value);
    if (cam3) this.u.uVP.value.multiplyMatrices(cam3.projectionMatrix, cam3.matrixWorldInverse);
    if (this.ondas) { this.ondas.passo(dt, foco.x, foco.z); U.tOnda.value = this.ondas.a.texture; U.uOnda.value.set(this.ondas.cx, this.ondas.cz, this.ondas.area, 1); }
  }
}
