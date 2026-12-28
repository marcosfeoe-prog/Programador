// Água: superfície com reflexos, espuma de margem, simulação de ondas (esteira em V) e visão por baixo (janela de Snell).
import * as THREE from 'three';
import { U, GLSL_VERT, GLSL_FRAG } from '../graficos/atmosfera.js';
import { GLSL_CEU, uCeuTex } from './ceu.js';
import { N, MEIO } from './relevo.js';
import { clamp } from '../nucleo/util.js';

const AREA = 22, NP = 14, CEL = 1.35; // metros cobertos, fontes por quadro, velocidade da onda (m/s)

class Ondas {
  constructor(renderer, n) {
    this.r = renderer; this.n = n; const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false };
    this.a = new THREE.WebGLRenderTarget(n, n, o); this.b = this.a.clone(); this.cx = this.cz = 0; this.fila = []; this.ant = new Map(); this.acum = 0;
    const dx = AREA / n; this.u = { tP: { value: null }, uDesl: { value: new THREE.Vector2() }, uPx: { value: 1 / n }, uK: { value: Math.min(0.4, (CEL / 60 / dx) ** 2) }, uNovo: { value: Array.from({ length: NP }, () => new THREE.Vector4(9, 9, 1, 0)) }, uVelho: { value: Array.from({ length: NP }, () => new THREE.Vector4(9, 9, 1, 0)) }, uN: { value: 0 }, tAlt: U.uAlturaTex, uC: { value: new THREE.Vector2() } };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */`varying vec2 vUv; uniform sampler2D tP, tAlt; uniform vec2 uDesl, uC; uniform float uPx, uK; uniform vec4 uNovo[${NP}], uVelho[${NP}]; uniform int uN;
      void main(){
        vec2 u = vUv + uDesl; vec4 c = texture2D(tP, u);
        vec4 e = texture2D(tP, u + vec2(uPx, 0.0)), w = texture2D(tP, u - vec2(uPx, 0.0)), n = texture2D(tP, u + vec2(0.0, uPx)), s = texture2D(tP, u - vec2(0.0, uPx));
        float lap = e.r + w.r + n.r + s.r - 4.0 * c.r;
        float h = c.r + (c.r - c.g) * 0.990 + uK * lap; h *= 0.9965;
        float f = mix(c.b, (e.b + w.b + n.b + s.b) * 0.25, 0.12) * 0.988 - 0.0009;
        vec2 p = (vUv - 0.5) * ${AREA.toFixed(1)};
        for (int i = 0; i < ${NP}; i++) { if (i >= uN) break; vec4 a = uNovo[i], b = uVelho[i]; vec2 da = p - a.xy, db = p - b.xy; float g = exp(-dot(da, da) / (a.z * a.z)), q = exp(-dot(db, db) / (b.z * b.z)); h += (g - q) * a.w; f += g * b.w; }
        vec2 borda = smoothstep(vec2(0.0), vec2(0.06), vUv) * smoothstep(vec2(0.0), vec2(0.06), 1.0 - vUv); float m = borda.x * borda.y;
        float solo = texture2D(tAlt, (p + uC + ${MEIO}.5) / ${N}.0).r; float terra = smoothstep(-0.02, 0.05, solo); h *= 1.0 - 0.35 * terra; f *= 1.0 - 0.2 * terra;
        gl_FragColor = vec4(clamp(h, -0.35, 0.35) * m, c.r * m, clamp(f, 0.0, 1.0) * m, 1.0);
      }` });
    this.cena = new THREE.Scene(); this.cena.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat)); this.cam = new THREE.Camera(); this.limpa();
  }
  limpa() { const a = this.r.getRenderTarget(), c = new THREE.Color(), al = this.r.getClearAlpha(); this.r.getClearColor(c); this.r.setClearColor(0, 0); for (const t of [this.a, this.b]) { this.r.setRenderTarget(t); this.r.clear(); } this.r.setRenderTarget(a); this.r.setClearColor(c, al); this.ant.clear(); }
  /** fonte contínua (parte do corpo): id identifica a posição anterior */
  corpo(id, x, z, raio, forca, espuma) { this.fila.push({ id, x, z, raio, forca, espuma }); }
  gota(x, z, raio, forca, espuma = 0) { this.fila.push({ id: null, x, z, raio, forca, espuma }); }
  passo(dt, fx, fz) {
    this.acum = Math.min(this.acum + dt * 60, 2.5); let k = Math.floor(this.acum); if (!k) return; this.acum -= k; const px = AREA / this.n, nx = Math.round(fx / px) * px, nz = Math.round(fz / px) * px; let dx = nx - this.cx, dz = nz - this.cz;
    if (Math.abs(dx) > AREA * 0.7 || Math.abs(dz) > AREA * 0.7) { this.limpa(); dx = dz = 0; } this.cx = nx; this.cz = nz; const u = this.u; u.uC.value.set(nx, nz); const rt = this.r.getRenderTarget();
    const lista = this.fila.splice(0, this.fila.length).slice(0, NP); const vistos = new Set();
    for (let s = 0; s < k; s++) {
      u.uDesl.value.set(s ? 0 : dx / AREA, s ? 0 : dz / AREA); let n = 0;
      for (const f of lista) {
        if (f.id === null) { if (s) continue; u.uNovo.value[n].set(f.x - nx, f.z - nz, f.raio, f.forca); u.uVelho.value[n].set(f.x - nx, f.z - nz, f.raio * 1.8, f.espuma); n++; continue; }
        const a = this.ant.get(f.id) ?? f, t0 = s / k, t1 = (s + 1) / k; u.uNovo.value[n].set(a.x + (f.x - a.x) * t1 - nx, a.z + (f.z - a.z) * t1 - nz, f.raio, f.forca); u.uVelho.value[n].set(a.x + (f.x - a.x) * t0 - nx, a.z + (f.z - a.z) * t0 - nz, f.raio, f.espuma); n++; vistos.add(f.id);
      }
      u.uN.value = n; u.tP.value = this.a.texture; this.r.setRenderTarget(this.b); this.r.render(this.cena, this.cam); [this.a, this.b] = [this.b, this.a];
    }
    for (const f of lista) if (f.id !== null) this.ant.set(f.id, { x: f.x, z: f.z }); for (const id of this.ant.keys()) if (!vistos.has(id)) this.ant.delete(id); this.r.setRenderTarget(rt);
  }
  descarta() { this.a.dispose(); this.b.dispose(); this.mat.dispose(); }
}

export class Agua {
  constructor(renderer, tex) {
    this.r = renderer; this.ondas = null; this.refl = null; this.camR = new THREE.PerspectiveCamera(); this.camR.layers.set(2); this.mR = new THREE.Matrix4();
    this.u = { ...U, tCeu: uCeuTex, tNorm: { value: tex.agua_n }, tOnda: { value: null }, uOnda: { value: new THREE.Vector4(0, 0, AREA, 0) }, uOndaPx: { value: 1 / 128 }, tRefl: { value: null }, uReflM: { value: this.mR }, uTemRefl: { value: 0 }, uCentro: { value: new THREE.Vector2() }, tAlt: U.uAlturaTex, uMar: { value: 0 } };
    this.mat = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */`${GLSL_VERT}
        uniform vec2 uCentro; uniform float uTempo, uMar; uniform sampler2D uBio; uniform sampler2D tOnda; uniform vec4 uOnda; uniform mat4 uReflM; varying vec4 vRefl;
        void main(){ vec3 p = vec3(position.x + uCentro.x, 0.0, position.z + uCentro.y); float d = length(position.xz);
          float per = smoothstep(26.0, 6.0, d); p.y = per * 0.009 * (sin(p.x * 1.3 + uTempo * 1.1) + sin(p.z * 1.7 - uTempo * 1.3) + sin((p.x + p.z) * 0.8 + uTempo * 0.7));
          if (uMar > 0.02) { float m = texture2D(uBio, UV_BIO(p.xz)).a * uMar * smoothstep(120.0, 30.0, d); p.y += m * 0.075 * (sin(p.x * 0.42 + uTempo * 1.05 + 0.6 * sin(p.z * 0.09)) + 0.5 * sin(p.x * 0.95 + p.z * 0.22 + uTempo * 1.7)); }
          vec2 uvO = (p.xz - uOnda.xy) / uOnda.z + 0.5; if (uOnda.w > 0.5 && all(greaterThan(uvO, vec2(0.01))) && all(lessThan(uvO, vec2(0.99)))) { float h = texture2D(tOnda, uvO).r * 0.45; p.y += h / (1.0 + abs(h) * 16.0); }
          vMundo = p; vNevoa = nevoaAr(p); vRefl = uReflM * vec4(p.x, 0.0, p.z, 1.0); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: /* glsl */`${GLSL_FRAG} ${GLSL_CEU}
        uniform sampler2D tNorm, tOnda, tRefl, tAlt, uSombraTex; uniform vec4 uOnda; uniform float uOndaPx, uTemRefl, uMar; uniform sampler2D uBio; uniform vec3 uSol, uCorSol; varying vec4 vRefl;
        void main(){
          vec2 p = vMundo.xz; float prof = -texture2D(tAlt, UV_ALT(p)).r; if (prof < -0.10) discard;
          vec3 V = cameraPosition - vMundo; float dist = length(V); V /= dist; float t = uTempo;
          vec2 na = texture2D(tNorm, p * 0.061 + vec2(t * 0.006, t * 0.009)).rg, nb = texture2D(tNorm, p.yx * 0.19 + vec2(-t * 0.016, t * 0.011)).rg, nc = texture2D(tNorm, p * 0.53 + vec2(t * 0.036, -t * 0.028)).rg;
          vec2 n = (na * 0.55 + nb * 0.8 + nc * 0.9 - 1.125) * 0.26; float vento = 0.55 + 0.9 * texture2D(uRuido, p * 0.0063 + t * 0.0016).r;   // manchas de brisa
          n *= vento * mix(1.0, 0.30, smoothstep(10.0, 110.0, dist)) * smoothstep(-0.05, 0.6, prof + 0.15);
          float espuma = 0.0;
          if (uOnda.w > 0.5) { vec2 uo = (p - uOnda.xy) / uOnda.z + 0.5; if (all(greaterThan(uo, vec2(0.01))) && all(lessThan(uo, vec2(0.99)))) {
            vec4 c = texture2D(tOnda, uo); float gx = texture2D(tOnda, uo + vec2(uOndaPx, 0.0)).r - texture2D(tOnda, uo - vec2(uOndaPx, 0.0)).r, gz = texture2D(tOnda, uo + vec2(0.0, uOndaPx)).r - texture2D(tOnda, uo - vec2(0.0, uOndaPx)).r;
            vec2 io = vec2(gx, gz) / (2.0 * uOndaPx * uOnda.z) * 0.75; n -= io / (1.0 + length(io) * 1.6); espuma = c.b; } }
          vec3 N = normalize(vec3(n.x, 1.0, n.y));
          if (cameraPosition.y < 0.0) {                                   // vista por baixo
            vec3 I = -V, Nd = normalize(vec3(-n.x * 1.4, -1.0, -n.y * 1.4)); vec3 T = refract(I, Nd, 1.333); vec3 c;
            vec3 fundo = uAguaCor * 0.85;
            if (dot(T, T) < 0.01) c = fundo; else { float k = 1.0 - pow(1.0 - max(dot(I, vec3(0.0, 1.0, 0.0)), 0.0), 4.0); vec3 sky = corCeu(normalize(vec3(T.x, max(T.y, 0.02), T.z))); sky = mix(vec3(0.05, 0.07, 0.03) * uDia, sky, smoothstep(0.10, 0.50, T.y + (texture2D(uRuido, p * 0.09).r - 0.5) * 0.35)); float s = max(dot(T, uSol), 0.0); c = mix(fundo, sky * 0.75 + uCorSol * (pow(s, 60.0) * 0.8 + pow(s, 8.0) * 0.10), k); }
            c += espuma * vec3(0.25, 0.26, 0.20) * uDia;
            gl_FragColor = vec4(aplicaAr(c, vec3(p.x, -0.002, p.y)), 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            return; }
          float nv = max(dot(N, V), 0.0), F = 0.02 + 0.98 * pow(1.0 - nv, 5.0); F *= 0.94;
          vec3 R = reflect(-V, N); R.y = abs(R.y) + 0.015; vec3 refl = corCeu(normalize(R));
          float ab = 0.0; if (uTemRefl > 0.5) { vec2 ur = vRefl.xy / vRefl.w + n * 0.050 * vec2(1.0, 1.5) * min(1.0, 9.0 / dist + 0.35); vec4 q = texture2D(tRefl, clamp(ur, 0.002, 0.998)); refl = mix(refl, q.rgb / max(q.a, 1e-3), clamp(q.a, 0.0, 1.0)); ab = q.a; }
          else { // sem reflexo planar: silhueta suave da mata
            float el = R.y; float mata = 1.0 - smoothstep(0.05, 0.17, el + (texture2D(uRuido, vec2(atan(R.x, R.z) * 1.6, 0.3)).r - 0.5) * 0.12); refl = mix(refl, vec3(0.055, 0.068, 0.030) * uDia, mata * 0.82); }
          float sol = texture2D(uSombraTex, clamp(UV_SOM(p), 0.0, 1.0)).r;
          vec3 H = normalize(uSol + V); vec3 Ne = normalize(vec3(n.x * 1.15, 1.0, n.y * 1.15)); float br = pow(max(dot(Ne, H), 0.0), mix(420.0, 140.0, smoothstep(5.0, 90.0, dist))); vec3 esp = uCorSol * br * 5.0 * sol * (1.0 - 0.9 * ab);
          // espuma discreta: margem e esteira
          float nr = texture2D(uRuido, p * 0.55 + vec2(t * 0.02, -t * 0.013)).r, nb2 = texture2D(uRuido, p * 1.9 - t * 0.02).b; float linha = prof + 0.020 * sin(t * 0.8 + p.x * 0.7 + p.y * 0.5);
          float mg = smoothstep(0.075, 0.0, linha) * smoothstep(-0.03, 0.01, linha) * smoothstep(0.42, 0.66, nr) * 0.42; float es = clamp(smoothstep(0.10, 0.75, espuma * (0.45 + nr * 0.95 + nb2 * 0.35)), 0.0, 1.0) * 0.80; float fo = max(mg, es);
          if (uMar > 0.02) { // arrebentação: linhas de espuma que correm para a praia
            float m = texture2D(uBio, UV_BIO(p)).a * uMar; if (m > 0.05) { float f1 = prof * 1.15 + 0.55 * (texture2D(uRuido, p * vec2(0.010, 0.022)).r - 0.5) + t * 0.105, cr = fract(f1), l1 = smoothstep(0.0, 0.05, cr) * smoothstep(0.34, 0.05, cr) * smoothstep(1.9, 0.15, prof), sw = smoothstep(0.16 + 0.10 * sin(t * 0.66 + p.y * 0.04), 0.0, prof); float tx = smoothstep(0.30, 0.62, nr * 0.65 + nb2 * 0.35); fo = max(fo, m * max(l1 * (0.35 + 0.65 * tx), sw * tx) * 0.92); } }
          vec3 cE = (uCorSol * 0.085 * mix(0.35, 1.0, sol) + vec3(0.17, 0.19, 0.20) * uDia + uIV * 0.12 / (1.0 + dist * dist * 0.010));
          vec3 c = refl * F + esp; float a = F; c = mix(c, vNevoa.rgb * F, vNevoa.a);
          float raso = smoothstep(-0.02, 0.07, prof); c *= raso; a *= raso; float lum = dot(c, vec3(0.3, 0.6, 0.1));
          float A = clamp(pow(max(a, 0.0), 0.62) + min(max(lum - a * 1.5, 0.0), 1.0), 0.0, 1.0); vec3 cc = c / max(a + min(max(lum - a * 1.5, 0.0), 1.0), 1e-3); cc = min(cc, vec3(6.0));
          cc = mix(cc, cE, fo * (1.0 - vNevoa.a)); A = max(A, fo); if (vNevoa.a > 0.0) A = mix(A, 1.0, vNevoa.a * 0.35 * step(0.3, prof));
          gl_FragColor = vec4(cc, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * A, A);
        }`,
    });
    this.malha = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.malha.frustumCulled = false; this.malha.matrixAutoUpdate = false; this.malha.renderOrder = 10; this.malha.name = 'agua'; this.w = new THREE.Vector4();
  }
  #grade(seg, fino, larg) { const r = [0]; for (let i = 1; i <= fino; i++) r.push(i * larg / fino); let x = larg, k = larg / fino; while (x < 620) { k *= 1.32; x += k; r.push(x); } const pos = [], id = []; r.forEach((R) => { for (let a = 0; a < seg; a++) { const t = a / seg * Math.PI * 2; pos.push(Math.sin(t) * R, 0, Math.cos(t) * R); } }); for (let i = 0; i < r.length - 1; i++) for (let a = 0; a < seg; a++) { const b = (a + 1) % seg, A = i * seg + a, B = i * seg + b; id.push(A, A + seg, B, B, A + seg, B + seg); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(id); return g; }
  aplicaQualidade(q, w, h) {
    if (this._q !== q) { this._q = q; this.malha.geometry.dispose(); this.malha.geometry = q.ondas > 128 ? this.#grade(96, q.ondas > 192 ? 60 : 42, 10) : this.#grade(56, 16, 9); if (this.ondas?.n !== q.ondas) { this.ondas?.descarta(); this.ondas = null; try { this.ondas = this.r.capabilities.isWebGL2 && (this.r.extensions.has('EXT_color_buffer_float') || this.r.extensions.has('EXT_color_buffer_half_float')) ? new Ondas(this.r, q.ondas) : null; } catch { this.ondas = null; } } }
    this.u.uOnda.value.w = this.ondas ? 1 : 0; this.u.uOndaPx.value = 1 / q.ondas; const rw = Math.round(w * q.reflexo), rh = Math.round(h * q.reflexo);
    if (!q.reflexo) { this.refl?.dispose(); this.refl = null; } else if (!this.refl || Math.abs(this.refl.width - rw) > 24) { this.refl?.dispose(); this.refl = new THREE.WebGLRenderTarget(rw, rh, { type: THREE.HalfFloatType, depthBuffer: true, stencilBuffer: false }); this.u.tRefl.value = this.refl.texture; }
  }
  reflete(cena, cam) {
    this.u.uTemRefl.value = 0; if (!this.refl || cam.position.y <= 0.02) return; const c = this.camR, p = cam.position; c.fov = cam.fov; c.aspect = cam.aspect; c.near = 0.15; c.far = 420; c.updateProjectionMatrix(); const f = this._f ??= new THREE.Vector3(); cam.getWorldDirection(f);
    c.position.set(p.x, -p.y, p.z); c.up.set(0, 1, 0); c.lookAt(p.x + f.x, -p.y - f.y, p.z + f.z); c.updateMatrixWorld(); this.mR.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    { // plano próximo oblíquo: corta o que está abaixo da água sem usar discard nos materiais
      const pl = (this._pl ??= new THREE.Plane()).set(this._n ??= new THREE.Vector3(0, 1, 0), 0.02); pl.normal.set(0, 1, 0); pl.constant = 0.02; pl.applyMatrix4(c.matrixWorldInverse); const E = c.projectionMatrix.elements, cl = (this._cl ??= new THREE.Vector4()).set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), q = (this._q4 ??= new THREE.Vector4()).set((Math.sign(cl.x) + E[8]) / E[0], (Math.sign(cl.y) + E[9]) / E[5], -1, (1 + E[10]) / E[14]); cl.multiplyScalar(2 / cl.dot(q)); E[2] = cl.x; E[6] = cl.y; E[10] = cl.z + 1; E[14] = cl.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    }
    const r = this.r, rt = r.getRenderTarget(), cor = this._c ??= new THREE.Color(), al = r.getClearAlpha(); r.getClearColor(cor); r.setClearColor(0, 0); U.uEspelho.value = 1; r.setRenderTarget(this.refl); r.clear(); r.render(cena, c); r.setRenderTarget(rt); r.setClearColor(cor, al); U.uEspelho.value = 0; this.u.uTemRefl.value = 1;
  }
  atualiza(dt, foco, cam) { this.u.uCentro.value.set(cam.y < 0 || foco.distanceTo(cam) < 30 ? foco.x : cam.x, cam.y < 0 || foco.distanceTo(cam) < 30 ? foco.z : cam.z); if (this.ondas) { this.ondas.passo(dt, foco.x, foco.z); this.u.tOnda.value = this.ondas.a.texture; this.u.uOnda.value.set(this.ondas.cx, this.ondas.cz, AREA, 1); } }
}
