// Visão noturna: imita um tubo intensificador de imagem. Um iluminador infravermelho (uIV) clareia o que está perto da câmera e um
// passe final converte a cena em fósforo verde, com ganho automático, brilho vazado, granulação da falta de luz e bordas escuras.
import * as THREE from 'three';
import { U } from './atmosfera.js';
import { amortece, clamp } from '../nucleo/util.js';

export class VisaoNoturna {
  constructor(renderer) {
    this.r = renderer; this.ligada = false; this.f = 0; this.u = { t: { value: null }, uPx: { value: new THREE.Vector2(1, 1) }, uT: { value: 0 }, uF: { value: 0 }, uG: { value: 1 }, uAsp: { value: 1.7 } };
    const m = new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */`varying vec2 v; uniform sampler2D t; uniform vec2 uPx; uniform float uT, uF, uG, uAsp;
        float L(vec2 u){ return dot(texture2D(t, u).rgb, vec3(0.34, 0.50, 0.16)); }
        float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        void main(){
          vec3 orig = texture2D(t, v).rgb; vec2 q = v * 2.0 - 1.0; float s = L(v) * 0.40 + 0.15 * (L(v + uPx * vec2(1.0, 0.0)) + L(v - uPx * vec2(1.0, 0.0)) + L(v + uPx * vec2(0.0, 1.0)) + L(v - uPx * vec2(0.0, 1.0)));
          float b = 0.0; for (int i = 0; i < 8; i++) { float a = float(i) * 0.7853982 + 0.3; vec2 d = vec2(cos(a), sin(a)); float x = L(v + d * uPx * 5.0), y = L(v + d * uPx * 13.0); b += x * x + y * y * 0.6; } b *= 0.0781;   // halo em volta do que brilha
          float l = 1.0 - exp(-(s * 1.15 + b * 0.75) * uG * 2.1); vec2 g = floor(v / uPx / 1.5); float n = h(g + fract(uT * 7.13) * 91.7) + h(g * 1.7 + fract(uT * 5.31) * 57.3) - 1.0, cint = step(0.9975, h(g * 0.7 + fract(uT * 3.7) * 33.1));
          l += n * mix(0.115, 0.030, l) + cint * 0.30 * (1.0 - l); l *= 1.0 + 0.012 * sin(uT * 47.0); l = clamp(l, 0.0, 1.0);
          vec3 c = mix(vec3(0.004, 0.022, 0.012), vec3(0.085, 0.60, 0.235), smoothstep(0.0, 0.62, l)); c = mix(c, vec3(0.74, 1.0, 0.80), smoothstep(0.55, 1.0, l));
          float r = length(q * vec2(min(uAsp, 1.9) / 1.9, 1.0)); c *= smoothstep(1.32, 0.62, r) * 0.93 + 0.07; float abre = smoothstep(uF * 1.7 - 0.25, uF * 1.7 - 0.02, abs(q.y)); gl_FragColor = vec4(mix(c * (0.55 + 0.45 * uF), orig * (1.0 - smoothstep(0.0, 0.25, uF)), abre), 1.0);
        }` });
    this.cena = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; this.cena.add(q); this.cam = new THREE.Camera(); this.v = new THREE.Vector2(); this.#tex(4, 4);
  }
  #tex(w, h) { this.tex?.dispose(); this.tex = new THREE.FramebufferTexture(w, h); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.u.t.value = this.tex; this.w = w; this.h = h; }
  alterna(v = !this.ligada) { this.ligada = v; return v; }
  /** antes de desenhar a cena: intensidade do iluminador e do ganho conforme a luz do ambiente */
  prepara(dt) { this.f = amortece(this.f, this.ligada ? 1 : 0, this.ligada ? 7 : 12, dt); if (!this.ligada && this.f < 0.01) this.f = 0; const claro = clamp(U.uDia.value.g * 2.2 + U.uCorSol.value.g * 0.1, 0, 1), E = 13 * (1 - claro) ** 3 + 0.42 * claro; // ganho automático: abre no escuro, fecha de dia
    this.r.toneMappingExposure = 1.12 * (1 + 0.7 * (1 - Math.min(1, claro * 6)) * (1 - this.f) + (E - 1) * this.f); // sem o tubo, o olho se acostuma só um pouco ao escuro
    U.uIV.value = this.f * 0.56 / Math.max(E, 1) * (1 - 0.9 * claro); this.u.uG.value = 1.15; }
  /** depois da cena: copia a tela e aplica o tubo */
  aplica(dt, forca = false) {
    if (this.f <= 0 && !forca) return; const r = this.r; r.getDrawingBufferSize(this.v); if (this.v.x !== this.w || this.v.y !== this.h) this.#tex(this.v.x, this.v.y); r.copyFramebufferToTexture(this.tex); this.u.uPx.value.set(1 / this.w, 1 / this.h); this.u.uAsp.value = this.w / this.h; this.u.uT.value = (this.u.uT.value + dt) % 100; this.u.uF.value = this.f; const a = r.autoClear; r.autoClear = false; r.render(this.cena, this.cam); r.autoClear = a;
  }
}
