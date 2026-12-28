// Céu de fim de tarde: cúpula com textura própria, disco solar, luz direcional com sombra que segue o animal.
import * as THREE from 'three';
import { U } from '../graficos/atmosfera.js';
import { SOL } from '../config.js';

export const GLSL_CEU = /* glsl */`
uniform sampler2D tCeu;
vec3 corCeu(vec3 d){
  float el = asin(clamp(d.y, 0.0, 1.0)) / 1.5707963;
  vec2 uv = vec2(atan(d.x, d.z) * 0.15915494, sqrt(el));
  uv.y = clamp(uv.y, 0.0016, 0.998);
  vec3 c = textureLod(tCeu, uv, 0.0).rgb;
  return pow(c, vec3(2.2)) * 3.0;
}`;

export class Ceu {
  constructor(renderer, tex) {
    tex.colorSpace = THREE.NoColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping; tex.generateMipmaps = false; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
    this.tex = tex; this.uniforms = { tCeu: { value: tex }, uSol: U.uSol, uCorSol: U.uCorSol, uSubmerso: U.uSubmerso, uAguaCor: U.uAguaCor, uDisco: { value: 1 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, side: THREE.BackSide, depthWrite: false, depthTest: true, toneMapped: true,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 vD; uniform vec3 uSol, uCorSol; uniform float uDisco, uSubmerso; uniform vec3 uAguaCor; ${GLSL_CEU}
        void main(){ vec3 d = normalize(vD); vec3 c;
          if (uSubmerso > 0.5) { c = uAguaCor * exp(-max(-(cameraPosition.y + d.y * 6.0), 0.0) * 0.16); gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          return; }
          c = corCeu(d);
          float s = max(dot(d, uSol), 0.0);
          c += uCorSol * (pow(s, 900.0) * 0.8 + pow(s, 90.0) * 0.07 + pow(s, 14.0) * 0.028);
          c += uCorSol * 7.0 * smoothstep(0.99985, 0.99994, s) * uDisco;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.malha = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), mat); this.malha.frustumCulled = false; this.malha.renderOrder = 5; this.malha.name = 'ceu';
    // cor do horizonte por azimute (a névoa se funde ao céu)
    const L = 128, cv = document.createElement('canvas'); cv.width = L; cv.height = 1; const cx = cv.getContext('2d', { willReadFrequently: true });
    const im = tex.image, fy = Math.round(im.height * 0.08); cx.imageSmoothingQuality = 'high'; cx.drawImage(im, 0, fy, im.width, Math.round(im.height * 0.08), 0, 0, L, 1);
    const px = cx.getImageData(0, 0, L, 1).data, hf = new Uint16Array(L * 4);
    for (let i = 0; i < L; i++) { const src = (i + L / 2) % L; for (let c = 0; c < 3; c++) hf[4 * i + c] = THREE.DataUtils.toHalfFloat(Math.pow(px[4 * src + c] / 255, 2.2) * 3); hf[4 * i + 3] = THREE.DataUtils.toHalfFloat(1); }
    const h = new THREE.DataTexture(hf, L, 1, THREE.RGBAFormat, THREE.HalfFloatType); h.wrapS = THREE.RepeatWrapping; h.minFilter = h.magFilter = THREE.LinearFilter; h.needsUpdate = true; U.uHorizonte.value = h;

    this.luz = new THREE.DirectionalLight(new THREE.Color(...SOL.cor), SOL.forca); this.luz.castShadow = true; const s = this.luz.shadow; s.camera.near = 1; s.camera.far = 150; s.bias = -0.0006; s.normalBias = 0.035; s.radius = 2.2;
    this.alvo = this.luz.target;
    // ambiente PBR derivado do próprio céu
    const cena = new THREE.Scene(), g = new THREE.Mesh(this.malha.geometry, mat); cena.add(g);
    const chao = new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.10, 0.095, 0.05) })); chao.rotation.x = -Math.PI / 2; chao.position.y = -0.8; cena.add(chao);
    this.uniforms.uDisco.value = 0; const pm = new THREE.PMREMGenerator(renderer), tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; this.ambiente = pm.fromScene(cena, 0.02, 0.1, 50).texture; renderer.toneMapping = tm; pm.dispose(); this.uniforms.uDisco.value = 1;
  }
  configuraSombra(q) {
    const s = this.luz.shadow, a = q.alcanceSombra; Object.assign(s.camera, { left: -a, right: a, top: a, bottom: -a }); s.camera.updateProjectionMatrix();
    if (s.mapSize.x !== q.sombra) { s.mapSize.set(q.sombra, q.sombra); s.map?.dispose(); s.map = null; }
    this.alcance = a; s.normalBias = a / q.sombra * 1.6; U.uFoco.value.w = a;
  }
  /** segue o foco em passos do texel da sombra, evitando cintilação */
  segue(p) {
    const d = U.uSol.value, passo = (2 * this.alcance) / this.luz.shadow.mapSize.x; const c = this.luz.shadow.camera;
    this._r ??= new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), d).normalize(); this._u ??= new THREE.Vector3().crossVectors(d, this._r);
    const r = Math.round(p.dot(this._r) / passo) * passo, u = Math.round(p.dot(this._u) / passo) * passo, w = p.dot(d);
    this.alvo.position.set(0, 0, 0).addScaledVector(this._r, r).addScaledVector(this._u, u).addScaledVector(d, w); this.luz.position.copy(this.alvo.position).addScaledVector(d, 90); this.alvo.updateMatrixWorld(); this.luz.updateMatrixWorld(); U.uFoco.value.set(p.x, p.y, p.z, this.alcance);
  }
}
