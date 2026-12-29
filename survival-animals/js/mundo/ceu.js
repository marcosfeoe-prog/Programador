// Céu pintado em tempo real: gradiente, clarão do sol, nuvens iluminadas, lua e estrelas. A cor vai para uma textura que é
// refeita em fatias (uma por quadro) e serve ao fundo, à água e à névoa. Também cuida da luz direcional com sombra.
import * as THREE from 'three';
import { U } from '../graficos/atmosfera.js';

export const GLSL_CEU = /* glsl */`
uniform sampler2D tCeu;
vec3 corCeu(vec3 d){ float el = asin(clamp(d.y, 0.0, 1.0)) / 1.5707963; vec2 uv = vec2(atan(d.x, d.z) * 0.15915494, sqrt(el)); uv.y = clamp(uv.y, 0.004, 0.996); return textureLod(tCeu, uv, 0.0).rgb; }`;
export const uCeuTex = { value: null }, uCeuBor = { value: null }; // o segundo é o céu amaciado, para o reflexo na água
const _dk = new THREE.Vector3(), _m4 = new THREE.Matrix4(), _ax = new THREE.Vector3(0, 0.31, 0.95).normalize();

const FATIAS = 12, PINTA = /* glsl */`
varying vec2 vUv; uniform sampler2D tNuv; uniform vec3 uS, uZen, uHor, uClar, uLuzN, uAmbN, uDeck; uniform float uDeriva, uCrep, uCob;
float op(vec2 u){ return texture2D(tNuv, vec2(u.x, (clamp(u.y, 0.004, 0.996) + 2.0) / 3.0)).r; }
void main(){
  #ifdef HORIZONTE
    vec2 q = vec2(vUv.x - 0.5, 0.135);
  #else
    vec2 q = vUv;
  #endif
  float az = q.x * 6.2831853, el = q.y * q.y * 1.5707963; vec3 d = vec3(cos(el) * sin(az), sin(el), cos(el) * cos(az));
  float y = d.y; vec3 c = mix(uZen, uHor, exp(-y * 5.0)); vec2 sh = normalize(uS.xz + 1e-4); float lado = dot(normalize(d.xz + 1e-5), sh) * 0.5 + 0.5, cs = max(dot(d, uS), 0.0);
  c += uClar * (pow(lado, 5.0) * exp(-y * 7.5) * 0.50 + pow(cs, 5.0) * 0.12 + pow(cs, 36.0) * 0.30);
  c += vec3(0.10, 0.045, 0.085) * uCrep * pow(1.0 - lado, 2.0) * exp(-pow((y - 0.16) * 7.0, 2.0));          // faixa rosada oposta ao sol
  vec2 u = vec2(q.x + uDeriva, q.y); float a = op(u), luzT = texture2D(tNuv, vec2(u.x, (clamp(u.y, 0.004, 0.996) + 1.0) / 3.0)).r, ci = texture2D(tNuv, vec2(u.x - uDeriva * 0.4, clamp(u.y, 0.004, 0.996) / 3.0)).r;
  vec2 sv = vec2(atan(uS.x, uS.z) * 0.15915494, sqrt(max(asin(clamp(uS.y, 0.0, 1.0)), 0.0) / 1.5707963)), ds = vec2(sin((sv.x - q.x) * 6.2831853) * 0.18, sv.y - q.y); ds = normalize(ds * vec2(3.5, 1.0) + 1e-4) * vec2(0.286, 1.0) * 0.030;
  float borda = clamp((a - op(u + ds)) * 1.5 + 0.42, 0.0, 1.0), fase = 0.44 + 0.80 * pow(cs, 3.0);
  vec3 ln = uLuzN * fase * (0.10 + 0.50 * luzT + 0.62 * borda) + uLuzN * pow(cs, 10.0) * a * (1.0 - a) * 2.6 + uAmbN * (0.45 + 0.75 * luzT);
  float fc = ci * 0.46 * smoothstep(0.02, 0.22, y); c = mix(c, uLuzN * (0.34 + 0.8 * pow(cs, 6.0)) + uAmbN * 0.9, fc); c = mix(c, ln, a);
  if (uCob > 0.01) { // teto de nuvens: fecha aos poucos, com barrigas escuras e claridade onde o sol está
    float n1 = op(vec2(u.x * 2.0 + uDeriva * 2.0, q.y * 0.75 + 0.12)), n2 = texture2D(tNuv, vec2(u.x * 3.0 - uDeriva * 3.0, (clamp(q.y * 0.9 + 0.05, 0.004, 0.996) + 1.0) / 3.0)).r, n3 = op(vec2(u.x * 5.0 + 0.3, q.y * 1.7)); float t = n1 * 0.55 + n2 * 0.30 + n3 * 0.25;
    vec3 dk = uDeck * (0.62 + 0.62 * t) * mix(1.12, 0.86, smoothstep(0.0, 0.7, y)) + uLuzN * (pow(cs, 5.0) * 0.30 + pow(cs, 30.0) * 0.45) * (1.15 - uCob); float fe = smoothstep(0.05, 0.75, uCob * 1.7 - 0.62 + (t - 0.45) * 1.2 * (1.0 - uCob) + 0.25 * uCob); c = mix(c, dk, fe); a = max(a, fe); }
  gl_FragColor = vec4(c, max(a, fc));
}`;

export class Ceu {
  constructor(renderer, tex) {
    this.r = renderer; tex.colorSpace = THREE.NoColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping; tex.generateMipmaps = false; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
    const V3 = () => ({ value: new THREE.Vector3() }); this.u = { tNuv: { value: tex }, uS: V3(), uZen: V3(), uHor: V3(), uClar: V3(), uLuzN: V3(), uAmbN: V3(), uDeriva: { value: 0 }, uCrep: { value: 0 }, uDeck: V3(), uCob: { value: 0 } }; this.der = 0;
    const quad = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', op = { uniforms: this.u, vertexShader: quad, fragmentShader: PINTA, depthTest: false, depthWrite: false, toneMapped: false };
    this.mP = new THREE.ShaderMaterial(op); this.mH = new THREE.ShaderMaterial({ ...op, defines: { HORIZONTE: 1 } }); this.qd = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mP); this.qd.frustumCulled = false; this.cq = new THREE.Scene(); this.cq.add(this.qd); this.camQ = new THREE.Camera();
    const flut = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'), alvo = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: flut ? THREE.HalfFloatType : THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, wrapS: THREE.RepeatWrapping }); this.alvo2 = alvo; this.A = alvo(1024, 352); this.B = alvo(1024, 352); this.hz = alvo(128, 1); this.fatia = -1; this.bo = alvo(512, 176); uCeuBor.value = this.bo.texture; this.uBor = { value: null };
    this.mB = new THREE.ShaderMaterial({ uniforms: { t: this.uBor }, vertexShader: quad, fragmentShader: 'varying vec2 vUv; uniform sampler2D t; void main(){ vec2 p = vec2(1.5 / 1024.0, 1.5 / 352.0); vec3 c = texture2D(t, vUv).rgb * 4.0; c += 2.0 * (texture2D(t, vUv + vec2(p.x, 0.0)).rgb + texture2D(t, vUv - vec2(p.x, 0.0)).rgb + texture2D(t, vUv + vec2(0.0, p.y)).rgb + texture2D(t, vUv - vec2(0.0, p.y)).rgb); c += texture2D(t, vUv + p).rgb + texture2D(t, vUv - p).rgb + texture2D(t, vUv + vec2(p.x, -p.y)).rgb + texture2D(t, vUv - vec2(p.x, -p.y)).rgb; gl_FragColor = vec4(c / 16.0, 1.0); }', depthTest: false, depthWrite: false, toneMapped: false }); U.uHorizonte.value = this.hz.texture; uCeuTex.value = this.A.texture;
    // cúpula
    this.uG = { value: new THREE.Matrix3() }; this.uniforms = { tCeu: uCeuTex, uSolCeu: U.uSolCeu, uLuaCeu: U.uLuaCeu, uNoite: U.uNoite, uCorDisco: { value: new THREE.Vector3() }, uSubmerso: U.uSubmerso, uBreu: U.uBreu, uAguaCor: U.uAguaCor, uTempo: U.uTempo, uRuido: U.uRuido, uG: this.uG, uDisco: { value: 1 }, uLuaF: { value: 1 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, side: THREE.BackSide, depthWrite: false, depthTest: true, toneMapped: true,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `#ifdef TONE_MAPPING
#define LONGE 1.0
#else
#define LONGE 4000.0
#endif
 varying vec3 vD; uniform vec3 uSolCeu, uLuaCeu, uCorDisco, uAguaCor; uniform vec4 uBreu; uniform float uDisco, uSubmerso, uNoite, uTempo, uLuaF; uniform mat3 uG; uniform sampler2D uRuido, tCeu;
        float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        vec3 estrelas(vec3 d){ vec3 a = abs(d); vec2 p; float f; if (a.x > a.y && a.x > a.z) { p = d.yz / a.x; f = d.x > 0.0 ? 0.0 : 1.0; } else if (a.y > a.z) { p = d.xz / a.y; f = d.y > 0.0 ? 2.0 : 3.0; } else { p = d.xy / a.z; f = d.z > 0.0 ? 4.0 : 5.0; }
          vec3 s = vec3(0.0); for (int k = 0; k < 2; k++) { float E = k == 0 ? 34.0 : 78.0; vec2 q = p * E + f * 17.3 + float(k) * 7.7, id = floor(q); float r = h21(id); if (r > (k == 0 ? 0.62 : 0.70)) { vec2 c = vec2(h21(id + 3.1), h21(id + 9.7)) * 0.7 + 0.15; float m = length(fract(q) - c), b = pow(h21(id + 5.5), 5.0) * (k == 0 ? 1.5 : 0.45) + 0.05, tw = 0.8 + 0.2 * sin(uTempo * (2.0 + 5.0 * r) + r * 90.0); s += mix(vec3(1.0, 0.84, 0.68), vec3(0.72, 0.84, 1.0), h21(id + 1.3)) * b * tw * smoothstep(k == 0 ? 0.060 : 0.085, 0.0, m); } }
          float vl = exp(-pow(dot(d, vec3(0.36, 0.52, 0.775)) * 3.4, 2.0)), n = texture2D(uRuido, p * 0.21 + f * 0.13).r * 0.6 + texture2D(uRuido, p * 0.67 - f * 0.21).b * 0.4; return s + vec3(0.62, 0.70, 0.95) * vl * smoothstep(0.30, 0.85, n) * 0.024; }
        void main(){ vec3 d = normalize(vD); vec3 c;
          if (uSubmerso > 0.5) { c = uAguaCor * (exp(-max(-(cameraPosition.y + d.y * 6.0), 0.0) * uBreu.x) + uBreu.y); gl_FragColor = vec4(c, LONGE);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          return; }
          float el = asin(clamp(d.y, 0.0, 1.0)) / 1.5707963; vec4 t = textureLod(tCeu, vec2(atan(d.x, d.z) * 0.15915494, clamp(sqrt(el), 0.004, 0.996)), 0.0); c = t.rgb; float limpo = 1.0 - clamp(t.a * 1.25, 0.0, 1.0);
          if (uDisco > 0.5) {
            if (uNoite > 0.01 && d.y > -0.02) c += estrelas(uG * d) * uNoite * limpo * smoothstep(0.0, 0.16, d.y);
            float s = dot(d, uSolCeu); if (s > 0.99) c += uCorDisco * (smoothstep(0.99980, 0.99992, s) * 9.0 + pow(max(s, 0.0), 1400.0) * 0.9) * (0.25 + 0.75 * limpo);
            float l = dot(d, uLuaCeu); if (l > 0.995 && uLuaF > 0.001) { vec3 ux = normalize(cross(vec3(0.0, 1.0, 0.0), uLuaCeu)), uy = cross(uLuaCeu, ux); vec2 p = vec2(dot(d, ux), dot(d, uy)) / 0.0195; float r2 = dot(p, p);
              if (r2 < 1.0) { vec3 n = vec3(p, sqrt(1.0 - r2)); float luz = smoothstep(-0.04, 0.30, dot(n, normalize(vec3(0.74, 0.22, 0.46)))), mar = texture2D(uRuido, p * 0.11 + 0.37).r * 0.62 + texture2D(uRuido, p * 0.33 + 0.1).g * 0.38; c = mix(c, vec3(1.0, 0.97, 0.90) * (luz * mix(0.34, 1.02, smoothstep(0.28, 0.62, mar)) + 0.012), uLuaF * smoothstep(1.0, 0.93, r2) * (0.2 + 0.8 * limpo)); }
              c += vec3(0.10, 0.12, 0.16) * exp(-max(sqrt(r2) - 0.9, 0.0) * 1.1) * uLuaF * 0.35; } }
          gl_FragColor = vec4(c, LONGE);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.malha = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), mat); this.malha.frustumCulled = false; this.malha.renderOrder = 5; this.malha.name = 'ceu';
    this.luz = new THREE.DirectionalLight(0xffffff, 1); this.luz.castShadow = true; const s = this.luz.shadow; s.camera.near = 1; s.camera.far = 150; s.bias = -0.0006; s.normalBias = 0.035; s.radius = 2.2; this.alvo = this.luz.target; this._r = new THREE.Vector3(1, 0, 0); this._u = new THREE.Vector3(0, 0, 1); this.alcance = 20;
  }
  /** ambiente PBR neutro (fim de tarde sem clarão); a hora do dia entra depois, multiplicando por uDia */
  assaAmbiente() {
    const cena = new THREE.Scene(), g = new THREE.Mesh(this.malha.geometry, this.malha.material), r = this.r; cena.add(g); const chao = new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.10, 0.095, 0.05) })); chao.rotation.x = -Math.PI / 2; chao.position.y = -0.8; cena.add(chao);
    this.uniforms.uDisco.value = 0; const pm = new THREE.PMREMGenerator(r), tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping; this.ambiente = pm.fromScene(cena, 0.02, 0.1, 50).texture; r.toneMapping = tm; pm.dispose(); this.uniforms.uDisco.value = 1; return this.ambiente;
  }
  aplica(T, mudou, ja, ang) {
    const p = T.pal, u = this.uniforms; if (mudou) { const d = T.luz; this._r.crossVectors(this._r.set(0, 1, 0), d).normalize(); this._u.crossVectors(d, this._r); } this.luz.color.copy(U.uCorSol.value); u.uCorDisco.value.set(...p.direta).multiplyScalar(1.1 * T.k.sol); u.uLuaF.value = Math.min(1, Math.max(0.12, U.uNoite.value)) * (T.lua.y > -0.03 ? 1 : 0);
this.uG.value.setFromMatrix4(_m4.makeRotationAxis(_ax, ang)); // o céu gira em torno do polo
    this.T = T; if (ja) this.pintaJa();
  }
  #foto() { const p = this.T.pal, u = this.u, a = p.amb, d = p.direta, l = p.lua * 0.050; u.uS.value.copy(this.T.sol); u.uZen.value.set(...p.zen); u.uHor.value.set(...p.hor); u.uClar.value.set(...p.clarao); u.uLuzN.value.set(d[0] * .40 + p.clarao[0] * .16 + l * .7, d[1] * .40 + p.clarao[1] * .13 + l * .85, d[2] * .40 + p.clarao[2] * .13 + l); u.uAmbN.value.set(a[0] * .30, a[1] * .335, a[2] * .40); { const K = this.T.k, s = K.sol, e = 1 - 0.80 * K.escuro, gr = (a[0] * .30 + a[1] * .59 + a[2] * .11) * 0.62 * e, cz = K.cob * 0.85; u.uCob.value = K.cob; u.uDeck.value.set(gr * 0.93, gr * 0.99, gr * 1.08); if (K.cinza) u.uDeck.value.lerp(_dk.set(gr * 0.62, gr * 0.50, gr * 0.44), K.cinza); for (const v of [u.uZen.value, u.uHor.value]) { const l = (v.x * .3 + v.y * .59 + v.z * .11) * (v === u.uHor.value ? 0.92 : 1.6) * e; v.set(v.x + (l * 0.95 - v.x) * cz, v.y + (l - v.y) * cz, v.z + (l * 1.06 - v.z) * cz); if (K.cinza) v.lerp(_dk, K.cinza * 0.6); } u.uClar.value.multiplyScalar(1 - 0.92 * K.cob); u.uLuzN.value.multiplyScalar(0.25 + 0.75 * s); if (K.clarao > 0) { u.uDeck.value.addScalar(K.clarao * 0.9); } } this.der += (this.T.k.vento ?? 1) * 0.0010; u.uDeriva.value = this.der * 0.06; u.uCrep.value = Math.exp(-(((this.T.el + 0.5) / 4.5) ** 2)); }
  #passe(mat, rt, y0 = 0, y1 = rt.height) { const r = this.r, ant = r.getRenderTarget(), ac = r.autoClear, info = r.info.autoReset; this.qd.material = mat; r.autoClear = false; rt.scissorTest = y0 > 0 || y1 < rt.height; rt.scissor.set(0, y0, rt.width, y1 - y0); r.setRenderTarget(rt); r.render(this.cq, this.camQ); rt.scissorTest = false; r.setRenderTarget(ant); r.autoClear = ac; }
  /** céu amaciado para o reflexo: só no gráfico que o usa */
  #borra() { if (!this.liso) return; this.uBor.value = this.A.texture; this.#passe(this.mB, this.bo); }
  pintaJa() { this.#foto(); this.#passe(this.mP, this.A); this.#passe(this.mH, this.hz); uCeuTex.value = this.A.texture; this.fatia = -1; this.#borra(); }
  /** uma fatia por quadro; ao terminar, a textura nova entra no lugar da antiga */
  atualiza() { if (this.fatia < 0) { this.#foto(); this.fatia = 0; } const H = this.B.height, n = Math.ceil(H / FATIAS), y = this.fatia * n; this.#passe(this.mP, this.B, y, Math.min(H, y + n)); if (++this.fatia >= FATIAS) { this.fatia = -1; [this.A, this.B] = [this.B, this.A]; uCeuTex.value = this.A.texture; this.#passe(this.mH, this.hz); this.#borra(); } }
  configuraSombra(q) {
    { const l = q.aguaDetalhe > 1; if (l && !this.liso) { this.liso = true; if (this.T) this.#borra(); } this.liso = l; }
    const s = this.luz.shadow, a = q.alcanceSombra; Object.assign(s.camera, { left: -a, right: a, top: a, bottom: -a }); s.camera.updateProjectionMatrix();
    if (s.mapSize.x !== q.sombra) { s.mapSize.set(q.sombra, q.sombra); s.map?.dispose(); s.map = null; }
    this.alcance = a; s.normalBias = a / q.sombra * 1.6; U.uFoco.value.w = a;
  }
  /** segue o foco em passos do texel da sombra, evitando cintilação */
  segue(p) {
    const d = U.uSol.value, passo = (2 * this.alcance) / this.luz.shadow.mapSize.x, r = Math.round(p.dot(this._r) / passo) * passo, u = Math.round(p.dot(this._u) / passo) * passo, w = p.dot(d);
    this.alvo.position.set(0, 0, 0).addScaledVector(this._r, r).addScaledVector(this._u, u).addScaledVector(d, w); this.luz.position.copy(this.alvo.position).addScaledVector(d, 90); this.alvo.updateMatrixWorld(); this.luz.updateMatrixWorld(); U.uFoco.value.set(p.x, p.y, p.z, this.alcance);
  }
}
