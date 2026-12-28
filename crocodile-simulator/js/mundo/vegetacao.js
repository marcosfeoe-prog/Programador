// Distribuição orgânica da mata, instanciamento por distância/visão (LOD0, LOD1, impostor), capim em volta da câmera,
// sombras pré-calculadas das copas e colisores.
import * as THREE from 'three';
import { atmosfera, U, GLSL_VERT } from '../graficos/atmosfera.js';
import { alturaEm, margemEm, praiaEm, mataEm, brejoEm, cerradoEm, mangueEm, amazoniaEm, caatingaEm, litoralEm, marEm, costaEm, MEIO, LAGOAS, LAJEDOS } from './relevo.js';
import { LINHAS, ESPECIES, PLANTAS, tora, pedra, cupim, seixos } from './arvores.js';
import { LIMITE } from '../config.js';
import { sorteador, clamp, lerp, suave, fbm, ruido, PI2 } from '../nucleo/util.js';
import { adicionaColisor } from './colisao.js';

const uVento = { value: 1 }, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Vector3(), _e = new THREE.Euler(), Y = new THREE.Vector3(0, 1, 0);
const GLSL_VENTO = /* glsl */`
uniform float uTempo, uVento;
vec3 vento(vec3 w, vec2 v, float fase){
  float r = 0.55 + 0.45 * sin(uTempo * 0.31 + w.x * 0.021 + w.z * 0.017);
  float a = sin(uTempo * 1.05 + fase + w.x * 0.10) * 0.6 + sin(uTempo * 2.3 + fase * 1.7 + w.z * 0.16) * 0.25 + 0.35;
  float f = sin(uTempo * 5.2 + w.x * 3.1 + w.y * 2.3 + w.z * 2.7 + fase);
  return vec3(a * 0.85, -abs(a) * 0.08, a * 0.42) * v.x * 0.16 * r * uVento + vec3(f, f * 0.6, -f) * 0.020 * v.y * r * uVento;
}`;

/** material único do atlas; faixa = [entra0, entra1, sai0, sai1] para troca de LOD com pontilhado */
function materialPlanta(tex, faixa, op = {}) {
  const m = new THREE.MeshLambertMaterial({ map: tex, alphaTest: op.corte ?? 0.42, side: THREE.DoubleSide }); if (op.a2c) m.alphaToCoverage = true;
  const uF = { value: faixa }; m.userData.faixa = uF;
  atmosfera(m, (s) => {
    Object.assign(s.uniforms, { uVento, uFaixa: uF, uSombraTex: U.uSombraTex, uFoco: U.uFoco, uCroc: U.uCroc, uCorSol: U.uCorSol, uSolMundo: U.uSol });
    s.vertexShader = 'attribute float aOcl; attribute vec2 aVento; varying float vOcl; varying float vLuz; varying vec2 vDit; varying float vTinta; uniform vec4 uFaixa; uniform sampler2D uSombraTex; uniform vec4 uCroc[7]; uniform vec4 uFoco;\n' + s.vertexShader.replace('void main() {', GLSL_VENTO + '\nvoid main() {').replace(/#include <project_vertex>[\s\S]*?vNevoa = nevoaAr\(vMundo\); }/, /* glsl */`
      //@mundo
      mat4 mInst = instanceMatrix; vec3 raiz = mInst[3].xyz; float fase = fract(raiz.x * 0.137 + raiz.z * 0.311) * 6.2831; vTinta = fract(sin(dot(raiz.xz, vec2(12.9898, 78.233))) * 43758.5453);
      vec3 wP = (mInst * vec4(transformed, 1.0)).xyz; wP += vento(wP, aVento, fase) * ${op.baixa ? '1.0' : 'min(1.6, 0.6 + 0.05 * wP.y)'};
      ${op.baixa ? `for (int i = 0; i < 7; i++) { vec3 dv = wP - uCroc[i].xyz; float dl = length(dv.xz); float k = smoothstep(uCroc[i].w * 1.9, uCroc[i].w * 0.4, dl) * smoothstep(1.4, 0.2, abs(uCroc[i].y - raiz.y)) * aVento.x; wP.xz += normalize(dv.xz + 1e-4) * k * 0.45; wP.y -= k * 0.35 * max(wP.y - raiz.y, 0.0); }` : ''}
      vec4 mvPosition = viewMatrix * vec4(wP, 1.0); gl_Position = projectionMatrix * mvPosition; vMundo = wP; vNevoa = nevoaAr(vMundo);
      vOcl = aOcl; vec4 smb = texture2D(uSombraTex, UV_SOM(raiz.xz)); float dr = distance(raiz.xz, cameraPosition.xz);
      ${op.baixa ? 'vLuz = mix(0.25, 1.0, smb.r); vOcl *= mix(0.55, 1.0, smb.g);' : 'vLuz = mix(0.45, 1.0, smoothstep(0.15, 0.75, aOcl)) * mix(0.55, 1.0, max(0.25 + 0.75 * smb.r, smoothstep(5.0, 9.0, wP.y - raiz.y)));'}
      vDit = vec2(smoothstep(uFaixa.x, uFaixa.y, dr), 1.0 - smoothstep(uFaixa.z, uFaixa.w, dr)); vDit.y *= mix(0.12, 1.0, smoothstep(0.9, 2.6, length(vMundo - cameraPosition)));   // abre a folhagem colada na lente`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying float vOcl, vLuz, vTinta; varying vec2 vDit; uniform vec3 uCorSol, uSolMundo;\nfloat ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }\nvoid main() { if (min(vDit.x, vDit.y) < 0.995) { float g = ign(gl_FragCoord.xy); if (g >= vDit.y || 1.0 - g > vDit.x) discard; }`)
      .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= mix(vec3(0.80, 0.88, 0.74), vec3(1.10, 1.02, 0.86), vTinta) * vec3(1.06, 1.0, 0.92);')
      .replace('#include <alphatest_fragment>', 'diffuseColor.a = clamp((diffuseColor.a - alphaTest) / max(fwidth(diffuseColor.a), 0.08) + 0.5, 0.0, 1.0); if (diffuseColor.a < 0.5) discard; diffuseColor.a = 1.0;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);')
      .replace('#include <lights_fragment_end>', /* glsl */`
        #include <lights_fragment_end>
        { vec3 Vw = normalize(vMundo - cameraPosition); float tr = pow(max(dot(Vw, uSolMundo), 0.0), 3.0) * 0.55 + 0.10;
          reflectedLight.directDiffuse += diffuseColor.rgb * uCorSol * tr * 0.16 * vOcl;       // luz atravessando as folhas
          reflectedLight.directDiffuse *= vLuz; reflectedLight.indirectDiffuse *= vOcl; }`);
  }, 'planta' + (op.baixa ? 1 : 0) + (op.a2c ? 1 : 0));
  return m;
}
/** profundidade para sombra com o mesmo vento */
function materialSombra(tex) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.45, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uVento, uTempo: U.uTempo }); s.vertexShader = 'attribute vec2 aVento;\n' + s.vertexShader.replace('void main() {', GLSL_VENTO + '\nvoid main() {').replace('#include <project_vertex>', 'mat4 mInst = instanceMatrix; vec3 raiz = mInst[3].xyz; vec3 wP = (mInst * vec4(transformed, 1.0)).xyz; wP += vento(wP, aVento, fract(raiz.x * 0.137 + raiz.z * 0.311) * 6.2831) * min(1.6, 0.6 + 0.05 * wP.y); vec4 mvPosition = viewMatrix * vec4(wP, 1.0); gl_Position = projectionMatrix * mvPosition;'); };
  m.customProgramCacheKey = () => 'sombraPlanta'; return m;
}

export class Vegetacao {
  constructor(renderer, tex, q) { this.r = renderer; this.tex = tex; this.grupo = new THREE.Group(); this.grupo.name = 'vegetacao'; this.arv = []; this.plantas = {}; this.malhas = []; this.ultima = new THREE.Vector3(1e9, 0, 0); this.ultYaw = 9; this.tex.vegetacao.anisotropy = 2; }

  // ------------------------------------------------------------------ distribuição
  planta(inicio) {
    const r = sorteador(4242), A = this.arv, livre = (x, z, d) => Math.hypot(x - inicio.x, z - inicio.z) > d; const E = Object.fromEntries(ESPECIES.map((e, i) => [e.nome, i]));
    const poe = (t, x, z, s) => { const h = alturaEm(x, z); A.push({ t, x, y: h - 0.05, z, s, g: r() * PI2, e: s * r.entre(0.9, 1.12) }); };
    const P = 5.2, B0 = MEIO - 2; for (let gz = -B0; gz < B0; gz += P) for (let gx = -B0; gx < B0; gx += P) {
      const x = gx + r() * P, z = gz + r() * P, h = alturaEm(x, z), m = mataEm(x, z), mg = margemEm(x, z), bj = brejoEm(x, z), k = r(), ce = cerradoEm(x, z), mn = mangueEm(x, z); if (Math.abs(x) > MEIO - 1 || Math.abs(z) > MEIO - 1) continue;
      const cap = suave(-0.12, 0.30, fbm(x * 0.045 + 9, z * 0.045 + 4, 2)); if (mn > 0.5) { if (h > -0.62 && h < 1.4 && k < 0.13 + 0.40 * cap) poe(E.mangue, x, z, r.entre(0.72, 1.22)); else if (h > 0.3 && k > 0.985) poe(E.seca, x, z, r.entre(0.6, 0.9)); continue; }
      const am = amazoniaEm(x, z), ca = caatingaEm(x, z), li = litoralEm(x, z);
      if (am > 0.5) { // mata alta e fechada; no igapó as árvores ficam com o pé na água
        if (h < -0.45) continue; const q = r(); if (k < 0.17 + 0.29 * m) poe(h < 0.16 ? (q < 0.36 ? E.acai : q < 0.62 ? E.figueira2 : q < 0.82 ? E.embauba : E.cambara) : q < 0.07 ? E.sumauma : q < 0.33 ? E.castanheira : q < 0.41 ? E.figueira : q < 0.48 ? E.figueira2 : q < 0.63 ? E.cambara : q < 0.84 ? E.acai : q < 0.94 ? E.embauba : E.acuri, x, z, r.entre(0.85, 1.28)); continue; }
      if (ca > 0.5) { if (h < 0.22) continue; const q = r(); if (mg < 8) { if (k < 0.17) poe(q < 0.55 ? E.juazeiro : E.caranda, x, z, r.entre(0.75, 1.15)); } else if (h < 5 && k < 0.075 + 0.13 * cap) poe(q < 0.42 ? E.catingueira : q < 0.70 ? E.mandacaru : q < 0.79 ? E.seca : q < 0.94 ? E.juazeiro : E['ipe-amarelo'], x, z, r.entre(0.7, 1.3)); continue; }
      if (li > 0.5) { if (h < 0.5) continue; const q = r(), dc = costaEm(z) - x; if (dc > 8 && dc < 40 ? k < 0.10 : mg < 12 && k < 0.13) poe(q < 0.86 ? E.coqueiro : E.cajueiro, x, z, r.entre(0.8, 1.25)); else if (x < 306 && h < 3.5 && k < 0.04 + 0.16 * cap * m * 2) poe(q < 0.72 ? E.cajueiro : E.acuri, x, z, r.entre(0.7, 1.15)); continue; }
      if (ce > 0.5) { if (h < 0.15 || !livre(x, z, 8.5)) continue; const q = r(); if (mg < 11) { if (k < 0.24) poe(q < 0.62 ? E.buriti : q < 0.82 ? E.figueira2 : E.cambara, x, z, r.entre(0.75, 1.15)); } else if (k < 0.055 + 0.13 * cap) poe(q < 0.84 ? E.pautorto : q < 0.90 ? E['ipe-amarelo'] : q < 0.95 ? E.seca : E.caranda, x, z, r.entre(0.75, 1.3)); continue; }
      if (h < 0.10) { if (bj > 0.6 && h > -0.45 && k < 0.05) poe(E.seca, x, z, r.entre(0.7, 1.1)); continue; } if (!livre(x, z, 8.5)) continue;
      const borda = Math.max(Math.abs(x), Math.abs(z)) > LIMITE + 4, dens = m * 0.58 + (borda ? 0.3 : 0); const q = r();
      if (k < dens) { let t; if (mg < 9 && q < 0.34) t = q < 0.17 ? E.figueira : E.figueira2; else if (q < 0.10) t = E.figueira; else if (q < 0.24) t = E.figueira2; else if (q < 0.47) t = E.cambara; else if (q < 0.65) t = E.cambara2; else if (q < 0.82) t = E.acuri; else if (q < 0.90) t = E.embauba; else if (q < 0.935) t = E['ipe-amarelo']; else if (q < 0.965) t = E['ipe-rosa']; else t = E.caranda; poe(t, x, z, r.entre(0.78, 1.22)); } else if (h > 0.45) { // campo aberto: indivíduos e pequenos capões
        const cp = suave(0.16, 0.34, fbm(x * 0.05 + 70, z * 0.05, 2)); if (k > 0.955 - 0.10 * cp) { const t = q < 0.40 ? E.caranda : q < 0.55 ? E['ipe-amarelo'] : q < 0.68 ? E['ipe-rosa'] : q < 0.82 ? E.cambara2 : q < 0.93 ? E.acuri : E.seca; poe(t, x, z, r.entre(0.75, 1.15)); } else if (mg < 6 && k > 0.91) poe(q < 0.5 ? E.embauba : E.figueira2, x, z, r.entre(0.8, 1.1)); }
    }
    this.nInterna = A.length;
    for (let k = 0; k < 3000; k++) { // mata do horizonte
      const a = r() * PI2, u = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), f = 1.01 + Math.pow(r(), 1.3) * 0.62, d = MEIO / u * f, x = Math.cos(a) * d, z = Math.sin(a) * d, cx = clamp(x / f, 1 - MEIO, MEIO - 1), cz = clamp(z / f, 1 - MEIO, MEIO - 1), h = alturaEm(cx, cz); if (h < 0.25) continue; const q = r(), ce = cerradoEm(cx, cz) > 0.5, mn = mangueEm(cx, cz) > 0.5; const cq = caatingaEm(cx, cz) > 0.5, fl = amazoniaEm(cx, cz) > 0.5; if (litoralEm(cx, cz) > 0.4 || (ce && r() < 0.5) || (cq && r() < 0.6)) continue; A.push({ t: fl ? (q < 0.10 ? E.sumauma : q < 0.45 ? E.castanheira : q < 0.75 ? E.figueira : E.acai) : cq ? (q < 0.45 ? E.juazeiro : q < 0.8 ? E.catingueira : E.mandacaru) : mn ? E.mangue : ce ? (q < 0.7 ? E.pautorto : q < 0.85 ? E.cambara2 : E.buriti) : q < 0.4 ? E.figueira : q < 0.62 ? E.cambara : q < 0.8 ? E.figueira2 : q < 0.9 ? E.caranda : q < 0.95 ? E['ipe-amarelo'] : E['ipe-rosa'], x, y: lerp(h, 4.5, clamp((f - 1) * 1.7, 0, 1)) - 0.4, z, s: r.entre(1.0, 1.7), g: r() * PI2, e: r.entre(1.0, 1.65), longe: true });
    }
    for (const a of A) if (!a.longe) adicionaColisor(a.x, a.z, ESPECIES[a.t].r * a.s, a.y - 2, a.y + 6);
    // plantas baixas, conforme o bioma
    const L = this.plantas; for (const k in PLANTAS) L[k] = []; L.tora = []; L.tora2 = []; for (const k of ['pedra0', 'pedra1', 'pedra2', 'cupim', 'seixos']) L[k] = [];
    const add = (k, x, y, z, s, sy = s, nor = null, g = r() * PI2, inc = 0) => L[k].push({ x, y, z, s, sy, g, n: nor, inc });
    const G = 2.3, B1 = LIMITE + 14; for (let gz = -B1; gz < B1; gz += G) for (let gx = -B1; gx < B1; gx += G) {
      const x = gx + r() * G, z = gz + r() * G, h = alturaEm(x, z), m = mataEm(x, z), mg = margemEm(x, z), pr = praiaEm(x, z), bj = brejoEm(x, z), k = r(), ag = ruido(x * 0.08 + 20, z * 0.08) * 0.5 + 0.5, li = livre(x, z, 5), ce = cerradoEm(x, z), mn = mangueEm(x, z);
      if (mn > 0.5) { if (h > -0.42 && h < 0.75) { if (k < 0.20 + 0.42 * suave(0.42, 0.68, ag)) add('pneuma', x, h, z, r.entre(0.7, 1.35), r.entre(0.7, 1.4)); else if (k > 0.965) add('gravetos', x, h, z, r.entre(0.7, 1.2)); else if (h > 0.35 && k > 0.93) add('arbusto', x, h - 0.05, z, r.entre(0.45, 0.8)); } else if (h < -0.9 && k > 0.90) add('alga', x, h - 0.05, z, r.entre(0.7, 1.4), r.entre(0.5, 0.9)); continue; }
      const am = amazoniaEm(x, z), ca = caatingaEm(x, z), lt = litoralEm(x, z), ma = marEm(x, z);
      if (lt > 0.5 || ma > 0.3) { if (h > 0.4) { const dc = costaEm(z) - x; if (dc < 30 && dc > 7 && k < 0.10) add('salsa', x, h + 0.02, z, r.entre(0.7, 1.5)); else if (k > 0.985 - 0.05 * suave(0.5, 0.75, ag) - 0.05 * m) add(r() < 0.6 ? 'capimOuro' : 'capimAlto', x, h - 0.03, z, r.entre(0.5, 1.0)); else if (x < 300 && k > 0.945 && k < 0.945 + 0.03 * m * 2) add('arbusto', x, h - 0.05, z, r.entre(0.5, 1.0)); } else if (h < -1.2 && h > -5.5 && k > 0.95) add('alga', x, h - 0.05, z, r.entre(0.6, 1.3), r.entre(0.4, 0.8)); continue; }
      if (ca > 0.5 && h > 0.25) { if (k < 0.055 * suave(0.35, 0.6, ag) + 0.02) add('galhoseco', x, h - 0.04, z, r.entre(0.55, 1.2)); else if (k > 0.985) add('xique', x, h - 0.02, z, r.entre(0.8, 1.7)); else if (k > 0.968) add('seixos', x, h, z, r.entre(0.8, 1.9)); else if (k > 0.90 && ag > 0.5) add('capimOuro', x, h - 0.03, z, r.entre(0.45, 0.95)); else if (k > 0.895) add('gravetos', x, h, z, r.entre(0.7, 1.2)); else if (mg < 5 && k > 0.86) add('capimAlto', x, h - 0.03, z, r.entre(0.6, 1)); continue; }
      if (am > 0.5 && h > -0.36) { if (h > 0.10 && k < 0.055 + 0.07 * suave(0.45, 0.7, ag)) add('heliconia', x, h - 0.05, z, r.entre(0.6, 1.2)); else if (h > 0.10 && k < 0.27) add('samambaia', x, h - 0.02, z, r.entre(0.7, 1.35)); else if (k < 0.33) add(r() < 0.5 ? 'arbusto' : 'arbusto2', x, h - 0.05, z, r.entre(0.5, 1.2)); else if (h > 0.15 && k < 0.365) add('bromelia', x, h - 0.01, z, r.entre(0.7, 1.3)); else if (h > 0.05 && k < 0.40) add('gravetos', x, h, z, r.entre(0.7, 1.3)); else if (h < 0.05 && k > 0.94) add('taboa', x, h - 0.05, z, r.entre(0.7, 1.0)); continue; }
      if (ce > 0.5 && h > 0.25) { if (!li) continue; if (k < 0.12 + 0.44 * suave(0.30, 0.62, ag)) add('capimOuro', x, h - 0.03, z, r.entre(0.7, 1.45)); else if (k > 0.985) add('florAmarela', x, h - 0.02, z, r.entre(0.6, 1.1)); else if (k > 0.972) add('arbusto2', x, h - 0.05, z, r.entre(0.4, 0.85)); else if (k > 0.960) add('gravetos', x, h, z, r.entre(0.7, 1.3)); else if (mg < 5 && k > 0.93) add('seixos', x, h, z, r.entre(0.8, 1.8)); continue; }
      if (h > 0.25) { if (!li) continue; if (k < 0.055 + 0.20 * m) add(r() < 0.62 ? 'arbusto' : 'arbusto2', x, h - 0.05, z, r.entre(0.55, 1.25)); else if (k < 0.055 + 0.42 * m) add('samambaia', x, h - 0.02, z, r.entre(0.6, 1.2)); else if (k < 0.055 + 0.50 * m) add(r() < 0.55 ? 'gravetos' : 'bromelia', x, h - 0.01, z, r.entre(0.7, 1.25)); else if (k > 0.86 - 0.16 * ag * (1 - m) && (pr < 0.62 || h > 1.1)) add('capimAlto', x, h - 0.03, z, r.entre(0.6, 1.15)); else if (m < 0.35 && h > 0.7 && k > 0.70 - 0.03 * suave(0.55, 0.8, ag) && k < 0.71 + 0.03 * suave(0.5, 0.8, ag)) add(ruido(x * 0.03, z * 0.03 + 50) > 0 ? 'florAmarela' : 'florRosa', x, h - 0.02, z, r.entre(0.6, 1.15)); else if (mg < 6 && pr > 0.45 && k > 0.60 && k < 0.635) add('seixos', x, h, z, r.entre(0.7, 1.7)); } else if (h > -0.5) { const beira = (1 - pr) * 0.62 + bj * 0.5; if (li && k < beira * suave(0.38, 0.62, ag) * 0.95 && h > -0.42) add('taboa', x, h - 0.05, z, r.entre(0.75, 1.2)); else if (li && k > 0.80 && h > -0.05 && pr < 0.6) add('capimAlto', x, h - 0.03, z, r.entre(0.6, 1.1)); }
      if (h < -0.30 && h > -2.2) { const par = suave(0.60, 0.76, ruido(x * 0.055 + 5, z * 0.055 + 9) * 0.5 + 0.5); if (li && k < par * 0.85 && mg > -9) add('aguape', x, -0.045, z, r.entre(0.8, 1.6)); }
      if (h < -0.7 && h > -5.5 && k > 0.86) add('alga', x, h - 0.05, z, r.entre(0.7, 1.6), r.entre(0.6, 1.1) * Math.min(1.1, -h * 0.55));
    }
    // cipós pendurados nas figueiras perto da água, cupinzeiros, ninhos e ossadas
    for (const a of A) if (!a.longe && (a.t === E.figueira || a.t === E.figueira2) && margemEm(a.x, a.z) < 16 && r() < 0.62) { const n = 1 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const g = r() * PI2, d = r.entre(1.6, 3.4) * a.s; add('cipo', a.x + Math.cos(g) * d, a.y + (a.t === E.figueira ? 5.6 : 5.2) * a.e, a.z + Math.sin(g) * d, r.entre(0.8, 1.15)); } }
    for (let k = 0, n = 0; k < 3600 && n < 270; k++) { const x = r.entre(-B1, -110), z = r.entre(-B1, B1), h = alturaEm(x, z); if (cerradoEm(x, z) < 0.7 || h < 0.7 || margemEm(x, z) < 9) continue; const s = r.entre(0.35, 1.05); add('cupim', x, h - 0.08, z, s * r.entre(0.55, 0.8), s); if (s > 0.4) adicionaColisor(x, z, s * 0.5, h - 1, h + s * 1.5); n++; }
    for (let k = 0, n = 0; k < 4000 && n < 24; k++) { const x = r.entre(-LIMITE, LIMITE), z = r.entre(-LIMITE, LIMITE), h = alturaEm(x, z), mg = margemEm(x, z); if (h < 0.45 || h > 1.6 || mg < 4 || mg > 11 || mangueEm(x, z) > 0.4 || litoralEm(x, z) > 0.3 || !livre(x, z, 14) || L.ninho.some((p) => Math.hypot(p.x - x, p.z - z) < 40)) continue; add('ninho', x, h - 0.03, z, r.entre(0.95, 1.2)); n++; }
    for (let k = 0, n = 0; k < 4000 && n < 34; k++) { const x = r.entre(-LIMITE, LIMITE), z = r.entre(-LIMITE, LIMITE), h = alturaEm(x, z); if (h < 0.2 || h > 2.5 || mataEm(x, z) > 0.6 || !livre(x, z, 12) || L.ossada.some((p) => Math.hypot(p.x - x, p.z - z) < 45)) continue; add('ossada', x, h - 0.03, z, r.entre(0.8, 1.25)); n++; }
    for (const [lx, lz, ra, rb] of LAGOAS) for (let k = 0; k < 46; k++) { const a = r() * PI2, d = Math.sqrt(r()) * 0.86, x = lx + Math.cos(a) * d * ra, z = lz + Math.sin(a) * d * rb, h = alturaEm(x, z); if (h < -0.45 && mangueEm(x, z) < 0.3 && litoralEm(x, z) < 0.3 && caatingaEm(x, z) < 0.4 && ruido(x * 0.12, z * 0.12 + 40) > -0.05) add('regia', x, 0.0, z, r.entre(0.7, 1.25)); }
    // pedras: grupos irregulares de tamanhos variados, em terra e no leito
    for (let k = 0; k < 800; k++) { const x0 = r.entre(-LIMITE, LIMITE), z0 = r.entre(-LIMITE, LIMITE), h0 = alturaEm(x0, z0), pr = (h0 < 0 ? 0.75 : margemEm(x0, z0) < 7 ? 0.8 : cerradoEm(x0, z0) > 0.5 ? 0.85 : 0.30) * (mangueEm(x0, z0) > 0.5 ? 0.12 : litoralEm(x0, z0) > 0.4 ? 0.07 : amazoniaEm(x0, z0) > 0.5 ? 0.4 : caatingaEm(x0, z0) > 0.5 ? 1.15 : 1); if (r() > pr || !livre(x0, z0, 7)) continue; const n = 1 + Math.floor(r() * r() * 7), S = r.entre(0.25, 1.35) * (r() < 0.12 ? 1.7 : 1); for (let i = 0; i < n; i++) { const s = S * (i ? r.entre(0.16, 0.6) : 1), d = i ? S * r.entre(0.8, 2.3) : 0, a = r() * PI2, x = x0 + Math.cos(a) * d, z = z0 + Math.sin(a) * d, h = alturaEm(x, z); add('pedra' + Math.floor(r() * 3), x, h - s * 0.22, z, s, s * r.entre(0.8, 1.15)); if (s > 0.30) adicionaColisor(x, z, s * 0.93, h - 1, h + s * 0.42); } }
    for (const [lx, lz, R] of LAJEDOS) for (let i = 0, n = 9 + Math.floor(r() * 9); i < n; i++) { const a = r() * PI2, d = R * (0.25 + 0.85 * r()), x = lx + Math.cos(a) * d, z = lz + Math.sin(a) * d, h = alturaEm(x, z), s = r.entre(0.5, 2.1) * (r() < 0.2 ? 1.5 : 1); if (h < 0.4) continue; add('pedra' + Math.floor(r() * 3), x, h - s * 0.24, z, s, s * r.entre(0.7, 1.2)); adicionaColisor(x, z, s * 0.93, h - 1, h + s * 0.42); }
    // toras caídas, algumas meio submersas na margem
    for (let k = 0, n = 0; k < 5200 && n < 280; k++) { const x = r.entre(-LIMITE, LIMITE), z = r.entre(-LIMITE, LIMITE), h = alturaEm(x, z), mg = margemEm(x, z); if (litoralEm(x, z) > 0.5 || !livre(x, z, 8) || !(mg > -5 && (mg < 5 || mataEm(x, z) > 0.5)) || h < -1.8) continue; const g = r() * PI2, s = r.entre(0.7, 1.25), L2 = 2.6 * s, dx = Math.sin(g) * L2 * 0.8, dz = Math.cos(g) * L2 * 0.8, a = alturaEm(x + dx, z + dz), b = alturaEm(x - dx, z - dz), inc = Math.atan2(a - b, L2 * 1.6); if (Math.abs(inc) > 0.35) continue; const y = (a + b) / 2 + 0.20 * s; add(r() < 0.5 ? 'tora' : 'tora2', x, y, z, s, s, null, g, -inc); n++; for (let i = -2; i <= 2; i++) { const t = i / 2 * L2 * 0.92, cx = x + Math.sin(g) * t, cz = z + Math.cos(g) * t, cy = y + Math.sin(inc) * t; adicionaColisor(cx, cz, 0.30 * s, cy - 0.35, cy + 0.26 * s); } }
  }

  /** prepara as manchas das copas: a sombra projetada é refeita na placa de vídeo sempre que o sol muda de lugar */
  sombraPrepara(tam) {
    const L = this.arv.filter((a) => !a.longe || Math.max(Math.abs(a.x), Math.abs(a.z)) < MEIO + 40), arb = [...this.plantas.arbusto, ...this.plantas.arbusto2], n = L.length + arb.length, A = new Float32Array(n * 4), B = new Float32Array(n * 4); let i = 0;
    for (const a of L) { const e = this.dim[a.t]; A.set([a.x, a.z, e.r * a.s, e.h * a.e], 4 * i); B.set([e.h0 * a.e, e.dens, ESPECIES[a.t].r * a.s, 1], 4 * i); i++; } const nA = i; for (const p of arb) { A.set([p.x, p.z, p.s * 0.8, 0], 4 * i); B.set([0, 0.8, 0, 0], 4 * i); i++; }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    const uS = { value: new THREE.Vector3(1, 0, 1) }, uM = { value: 0 }, alvo = (T, mip) => new THREE.WebGLRenderTarget(T, T, { depthBuffer: false, stencilBuffer: false, generateMipmaps: mip, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace });
    const mat = new THREE.ShaderMaterial({ uniforms: { uS, uM }, depthTest: false, depthWrite: false, toneMapped: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
      vertexShader: `attribute vec4 iA, iB; uniform vec3 uS; uniform float uM; varying vec2 vQ; varying float vD; void main(){ vQ = position.xy; vD = iB.y; vec2 c = iA.xy, d = uS.xy, l = vec2(-d.y, d.x); float a, b;
        if (uM < 0.5) { a = b = iA.z * 1.25; vD *= 0.62; } else if (uM < 1.5) { float m = (iB.x + iA.w) * 0.5 * uS.z; c += d * m; a = (iA.w - iB.x) * 0.5 * uS.z * 0.86 + iA.z * 0.7; b = iA.z; if (iB.w < 0.5) a = b = 0.0; } else { a = iB.x * uS.z * 0.5; c += d * a; b = max(iB.z, 0.22); if (iB.w < 0.5) a = b = 0.0; }
        gl_Position = vec4((c + d * position.x * a + l * position.y * b) / ${MEIO}.0, 0.0, 1.0); }`,
      fragmentShader: 'varying vec2 vQ; varying float vD; uniform float uM; void main(){ float r = length(vQ), a = uM > 1.5 ? 0.6 : (r < 0.62 ? mix(0.80, 0.62, r / 0.62) : 0.62 * clamp(1.0 - (r - 0.62) / 0.38, 0.0, 1.0)) * vD; gl_FragColor = uM < 0.5 ? vec4(vec3(1.0 - a), 1.0) : vec4(1.0 - a, 1.0, 1.0, 1.0); }' });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'varying vec2 u; uniform sampler2D t; void main(){ gl_FragColor = vec4(1.0, 0.48 + 0.52 * texture2D(t, u).g, 1.0, 1.0); }' })), man = new THREE.Mesh(g, mat); quad.frustumCulled = man.frustumCulled = false; const cq = new THREE.Scene(), cm = new THREE.Scene(); cq.add(quad); cm.add(man);
    this.sb = { rt: alvo(tam, true), ao: alvo(512, false), uS, uM, quad, cq, cm, cam: new THREE.Camera(), nA, n, g }; const R = this.r, S = this.sb, ant = R.getRenderTarget(), cor = new THREE.Color(), al = R.getClearAlpha(); R.getClearColor(cor); R.setClearColor(0xffffff, 1); uM.value = 0; R.setRenderTarget(S.ao); R.clear(); const ac = R.autoClear; R.autoClear = false; R.render(cm, S.cam); R.autoClear = ac; R.setRenderTarget(ant); R.setClearColor(cor, al); quad.material.uniforms.t.value = S.ao.texture; U.uSombraTex.value = S.rt.texture; this.sDir = new THREE.Vector3(0, -1, 0);
  }
  /** R: luz direta que chega ao chão; G: oclusão do céu sob as copas */
  sombraBase(d) { const S = this.sb; if (!S || this.sDir.dot(d) > 0.99978) return false; this.sDir.copy(d); const R = this.r, L = Math.hypot(d.x, d.z) || 1e-3, ant = R.getRenderTarget(), ac = R.autoClear; S.uS.value.set(-d.x / L, -d.z / L, Math.min(L / d.y, 3.4)); R.autoClear = false; R.setRenderTarget(S.rt); S.g.instanceCount = S.nA; R.render(S.cq, S.cam); S.uM.value = 1; R.render(S.cm, S.cam); S.uM.value = 2; R.render(S.cm, S.cam); R.setRenderTarget(ant); R.autoClear = ac; return true; }

  // ------------------------------------------------------------------ geometria e materiais
  constroi() {
    this.geo = ESPECIES.map((e) => [e.gera(0), e.gera(1)]); this.dim = this.geo.map(([g], i) => { const b = g.boundingBox, w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z), n = ESPECIES[i].nome, cp = /caranda|acai|coqueiro/.test(n) ? 0.80 : n === 'acuri' ? 0.45 : /seca|mandacaru/.test(n) ? 0.2 : /sumauma|castanheira/.test(n) ? 0.5 : 0.36; return { r: w * (n === 'caranda' || n === 'acuri' ? 0.42 : 0.44), h: b.max.y, h0: b.max.y * cp, dens: /seca|catingueira|mandacaru/.test(n) ? 0.28 : /embauba|caranda|acuri|acai|coqueiro/.test(n) ? 0.72 : 1, w, alto: b.max.y + 0.5 }; });
    this.geoP = Object.fromEntries(Object.entries(PLANTAS).map(([k, f]) => [k, f()])); this.geoP.tora = tora(5, 5.2, 0.27); this.geoP.tora2 = tora(8, 5.4, 0.22); for (let k = 0; k < 3; k++) this.geoP['pedra' + k] = pedra(k * 7 + 3, 3); this.geoP.cupim = cupim(5); this.geoP.seixos = seixos(3);
  }
  /** assa cada árvore em um atlas de impostores (cor + oclusão) */
  assa() {
    const cel = 256, col = 5, lin = Math.ceil(ESPECIES.length / col), rt = new THREE.WebGLRenderTarget(cel * col, cel * lin, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace });
    const mat = new THREE.ShaderMaterial({ uniforms: { t: { value: this.tex.vegetacao } }, side: THREE.DoubleSide, toneMapped: false, vertexShader: 'attribute float aOcl; varying vec2 vUv; varying float o; void main(){ vUv = uv; o = aOcl; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform sampler2D t; varying vec2 vUv; varying float o; void main(){ vec4 c = texture2D(t, vUv); if (c.a < 0.4) discard; gl_FragColor = vec4(pow(c.rgb, vec3(1.0 / 2.2)) * mix(0.42, 1.0, o), 1.0); }' });
    const cena = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -40, 40), r = this.r, cor = new THREE.Color(), al = r.getClearAlpha(), ant = r.getRenderTarget(); r.getClearColor(cor); r.setRenderTarget(rt); r.setClearColor(new THREE.Color(0.20, 0.235, 0.11).convertSRGBToLinear(), 0); r.setScissorTest(false); r.clear(); const ac = r.autoClear; r.autoClear = false; const pr = r.getPixelRatio();
    this.geo.forEach(([g], i) => { const m = new THREE.Mesh(g, mat), d = this.dim[i], L = Math.max(d.w * 1.02, d.alto) / 2; d.L = L; cena.add(m); cam.left = -L; cam.right = L; cam.bottom = -0.5; cam.top = 2 * L - 0.5; cam.updateProjectionMatrix(); rt.viewport.set((i % col) * cel, Math.floor(i / col) * cel, cel, cel); rt.scissor.copy(rt.viewport); rt.scissorTest = true; r.setRenderTarget(rt); r.render(cena, cam); cena.remove(m); });
    rt.scissorTest = false; rt.viewport.set(0, 0, rt.width, rt.height); r.autoClear = ac; r.setRenderTarget(ant); r.setClearColor(cor, al); mat.dispose(); this.impTex = rt.texture; this.impCol = col; this.impLin = lin;
  }
  #malha(g, mat, n, op = {}) { const m = new THREE.InstancedMesh(g, mat, n); m.count = 0; if (mat.alphaTest > 0) m.renderOrder = 2; // folhagem recortada depois do que é opaco
    m.visible = false; m.frustumCulled = false; m.matrixAutoUpdate = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.receiveShadow = !!op.recebe; m.castShadow = !!op.lanca; if (op.camada) m.layers.set(op.camada); if (op.reflete) m.layers.enable(2); this.grupo.add(m); this.malhas.push(m); return m; }

  aplicaQualidade(q) {
    this.q = q; for (const m of this.malhas) { m.removeFromParent(); m.dispose(); } this.malhas = []; this.mats?.forEach((m) => m.dispose()); const T = this.tex.vegetacao, d0 = q.lod0, d1 = q.lod1, b0 = 2.2, b1 = 7, op = { a2c: false };
    T.anisotropy = q.aniso; const m0 = materialPlanta(T, new THREE.Vector4(-2, -1, d0, d0 + b0), op), m1 = materialPlanta(T, new THREE.Vector4(d0, d0 + b0, d1, d1 + b1), op), mp = materialPlanta(T, new THREE.Vector4(-2, -1, q.arbustos * 0.8, q.arbustos), { baixa: true, corte: 0.40 }), ms = materialSombra(T); this.mats = [m0, m1, mp, ms];
    this.d = { d0: d0 + b0, d1: d1 + b1, i0: d1, p: q.arbustos }; const cont = ESPECIES.map((_, i) => this.arv.reduce((a, x) => a + (x.t === i), 0));
    this.lod = this.geo.map(([a, b], i) => [this.#malha(a, m0, Math.min(cont[i], 90), { recebe: q.receberSombra }), this.#malha(b, m1, Math.min(cont[i], 260), { reflete: true }), Object.assign(this.#malha(b, m1, Math.min(cont[i], 110), { lanca: true, camada: 1 }), { customDepthMaterial: ms })]);
    // impostor: um único desenho para toda a mata distante
    const qg = new THREE.InstancedBufferGeometry(); qg.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); qg.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); qg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); qg.setIndex([0, 1, 2, 2, 1, 3]); const NI = this.arv.length; this.iA = new THREE.InstancedBufferAttribute(new Float32Array(NI * 4), 4).setUsage(THREE.DynamicDrawUsage); this.iB = new THREE.InstancedBufferAttribute(new Float32Array(NI * 4), 4).setUsage(THREE.DynamicDrawUsage); qg.setAttribute('iA', this.iA); qg.setAttribute('iB', this.iB); qg.instanceCount = 0; qg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    const mi = new THREE.MeshLambertMaterial({ map: this.impTex }); const uF = { value: new THREE.Vector2(d1, d1 + b1) }, uC = { value: new THREE.Vector2(this.impCol, this.impLin) };
    atmosfera(mi, (s) => {
      Object.assign(s.uniforms, { uFx: uF, uCel: uC, uCorSol: U.uCorSol, uSolMundo: U.uSol });
      s.vertexShader = 'attribute vec4 iA, iB; varying vec2 vC; varying float vDit; varying float vTi; varying vec3 vDirB; uniform vec2 uFx, uCel;\n' + s.vertexShader.replace(/#include <project_vertex>[\s\S]*?vNevoa = nevoaAr\(vMundo\); }/, /* glsl */`
        //@mundo
        vec2 dc = cameraPosition.xz - iA.xz; float dd = length(dc); dc /= max(dd, 1e-3); vec3 lado = vec3(dc.y, 0.0, -dc.x);
        vec3 wP = iA.xyz + lado * position.x * iB.y + vec3(0.0, position.y * iB.z, 0.0); wP.y -= 0.5 * iA.w;
        vec4 mvPosition = viewMatrix * vec4(wP, 1.0); gl_Position = projectionMatrix * mvPosition; vMundo = wP; vNevoa = nevoaAr(vMundo);
        float fl = iB.w > 0.0 ? uv.x : 1.0 - uv.x; vC = vec2(fl, uv.y); vMapUv = (vec2(mod(iB.x, uCel.x), floor(iB.x / uCel.x)) + vec2(mix(0.01, 0.99, fl), mix(0.004, 0.99, uv.y))) / uCel; vC.x = uv.x;
        vDit = smoothstep(uFx.x, uFx.y, dd); vTi = fract(iA.x * 0.71 + iA.z * 0.37); vDirB = vec3(dc.x, 0.0, dc.y);`);
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec2 vC; varying float vDit, vTi; varying vec3 vDirB; uniform vec3 uCorSol, uSolMundo; uniform vec2 uCel;\nfloat ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }\nvoid main() { if (vDit < 0.995 && 1.0 - ign(gl_FragCoord.xy) > vDit) discard;')
        .replace('#include <map_fragment>', 'vec4 tx = texture2D(map, vMapUv, -0.6); float lod = clamp(length(fwidth(vMapUv * uCel)) * 256.0 / 4.0, 0.0, 1.0); if (tx.a < mix(0.42, 0.28, lod)) discard; diffuseColor.rgb = pow(tx.rgb / max(tx.a, 0.35), vec3(2.2)) * mix(vec3(0.80, 0.88, 0.74), vec3(1.10, 1.02, 0.86), vTi) * 1.1;')
        .replace('#include <normal_fragment_begin>', /* glsl */`
          vec3 lad = vec3(vDirB.z, 0.0, -vDirB.x); vec3 nW = normalize(lad * (vC.x * 2.0 - 1.0) * 0.95 + vec3(0.0, 1.0, 0.0) * (vC.y * 1.5 - 0.55) + vDirB * 0.62);
          vec3 normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz); vec3 nonPerturbedNormal = normal;`)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n { vec3 Vw = normalize(vMundo - cameraPosition); float tr = pow(max(dot(Vw, uSolMundo), 0.0), 3.0); float b = smoothstep(0.05, 0.55, vC.y); reflectedLight.directDiffuse *= mix(0.35, 1.0, b); reflectedLight.directDiffuse += diffuseColor.rgb * uCorSol * tr * 0.10 * b; reflectedLight.indirectDiffuse *= mix(0.45, 1.0, b); }');
    }, 'impostor'); mi.side = THREE.DoubleSide; this.mats.push(mi); const im = new THREE.Mesh(qg, mi); im.frustumCulled = false; im.matrixAutoUpdate = false; im.layers.enable(2); im.name = 'impostores'; im.renderOrder = 3; im.isInst = true; im.dispose = () => qg.dispose(); this.imp = im; this.grupo.add(im); this.malhas.push(im);
    // plantas baixas, toras e pedras
    this.mP = {}; for (const k in PLANTAS) this.mP[k] = this.#malha(this.geoP[k], mp, Math.min(this.plantas[k].length, 900), { recebe: q.receberSombra, reflete: k === 'taboa' });
    const mt = materialPlanta(T, new THREE.Vector4(-2, -1, 400, 500), op); this.mats.push(mt); for (const k of ['tora', 'tora2']) { const m = this.mP[k] = this.#malha(this.geoP[k], mt, this.plantas[k].length, { recebe: true, lanca: true, reflete: true }); m.customDepthMaterial = ms; }
    const mr = q.padrao ? new THREE.MeshStandardMaterial({ roughness: 0.92, envMapIntensity: 0.9 }) : new THREE.MeshLambertMaterial(); const tP = { value: this.tex.pedra };
    atmosfera(mr, (s) => { Object.assign(s.uniforms, { tP, uSombraTex: U.uSombraTex, uFoco: U.uFoco }); s.vertexShader = 'varying vec3 vNW;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vNW = mat3(instanceMatrix) * objectNormal;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vNW; uniform sampler2D tP, uSombraTex; uniform vec4 uFoco; float gU;\nvoid main() {').replace('#include <map_fragment>', /* glsl */`
        vec3 nw = normalize(vNW), w3 = pow(abs(nw), vec3(4.0)); w3 /= w3.x + w3.y + w3.z; vec3 q3 = vMundo * 0.55;
        vec3 cp = texture2D(tP, q3.zy).rgb * w3.x + texture2D(tP, q3.xz).rgb * w3.y + texture2D(tP, q3.xy).rgb * w3.z; float nr = texture2D(uRuido, vMundo.xz * 0.3 + vMundo.y * 0.2).r;
        gU = 1.0 - smoothstep(0.03, 0.16 + 0.12 * nr, vMundo.y); cp *= mix(0.95, 0.45, gU); cp *= mix(vec3(1.0), vec3(1.42, 0.84, 0.56), smoothstep(-135.0, -165.0, vMundo.x) * smoothstep(262.0, 238.0, abs(vMundo.z))); cp *= mix(vec3(1.0), vec3(1.34, 1.16, 0.94), smoothstep(240.0, 262.0, vMundo.z)); if (vMundo.y < 0.0) cp *= vec3(0.75, 0.85, 0.55); diffuseColor.rgb = cp * 0.92;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.94, 0.35, gU * step(0.0, vMundo.y));').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n { vec4 sb = texture2D(uSombraTex, UV_SOM(vMundo.xz)); float lg = smoothstep(uFoco.w * 0.72, uFoco.w * 0.98, distance(vMundo.xz, uFoco.xz)); reflectedLight.directDiffuse *= mix(1.0, sb.r, lg); reflectedLight.indirectDiffuse *= sb.g; }'); }, 'pedra' + (q.padrao ? 1 : 0));
    this.mats.push(mr); for (const k of ['pedra0', 'pedra1', 'pedra2', 'cupim', 'seixos']) this.mP[k] = this.#malha(this.geoP[k], mr, Math.min(700, this.plantas[k].length), { recebe: true, lanca: k !== 'seixos', reflete: k !== 'seixos' });
    this.#capim(q); this.ultima.x = 1e9; this.#cache();
  }
  #cache() { // matrizes prontas e grade de células para a busca por distância
    if (this.gA) return; const C = this.CEL = 30, NC = this.NC = Math.ceil((2 * MEIO + 2 * C) / C), cel = (x) => clamp(Math.floor((x + MEIO + C) / C), 0, NC - 1), grade = (L) => { const g = new Map(); for (const p of L) { const k = cel(p.z) * NC + cel(p.x); (g.get(k) ?? g.set(k, []).get(k)).push(p); } return g; }; this.cel = cel;
    for (const a of this.arv) if (!a.m) a.m = new Float32Array(_m.compose(_p.set(a.x, a.y, a.z), _q.setFromAxisAngle(Y, a.g), _s.set(a.s, a.e, a.s)).elements);
    this.gA = grade(this.arv.filter((a) => !a.longe)); this.longe = this.arv.filter((a) => a.longe); this.gP = Object.fromEntries(Object.entries(this.plantas).map(([k, L]) => [k, grade(L)]));
    for (const k in this.plantas) for (const p of this.plantas[k]) if (!p.m) { _q.setFromAxisAngle(Y, p.g); if (p.inc) _q.multiply(_q2.setFromEuler(_e.set(p.inc, 0, 0))); p.m = new Float32Array(_m.compose(_p.set(p.x, p.y, p.z), _q, _s.set(p.s, p.sy, p.s)).elements); }
  }
  /** capim: um único desenho; a posição é "enrolada" ao redor da câmera na GPU */
  #capim(q) {
    const g0 = new THREE.InstancedBufferGeometry(), pos = [], uv = [], id = []; const cel = (c, u, v) => [((c % 4) + lerp(0.004, 0.996, u)) / 4, 1 - (Math.floor(c / 4) + 1 - lerp(0.004, 0.97, v)) / LINHAS];
    [0, 1.05, 2.1].forEach((a, k) => { const b = pos.length / 3, c = Math.cos(a) * 0.5, s = Math.sin(a) * 0.5; for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { pos.push((u * 2 - 1) * c, v, (u * 2 - 1) * s); uv.push(...cel(9, u, v)); } id.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); });
    g0.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g0.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g0.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g0.setIndex(id); const n = q.grama, r = sorteador(99), d = new Float32Array(n * 4); for (let i = 0; i < n; i++) { d[4 * i] = r() * q.areaGrama; d[4 * i + 1] = r() * q.areaGrama; d[4 * i + 2] = r(); d[4 * i + 3] = r() * PI2; } g0.setAttribute('iG', new THREE.InstancedBufferAttribute(d, 4)); g0.instanceCount = n;
    const m = new THREE.MeshLambertMaterial({ map: this.tex.vegetacao, alphaTest: 0.36, side: THREE.DoubleSide });
    atmosfera(m, (s) => {
      Object.assign(s.uniforms, { uVento, uAlturaTex: U.uAlturaTex, tCtl: { value: this.controle }, uSombraTex: U.uSombraTex, uBio: U.uBio, uArea: { value: q.areaGrama }, uCroc: U.uCroc });
      s.vertexShader = 'attribute vec4 iG; varying float vA; varying float vL; varying vec3 vT; uniform sampler2D uAlturaTex, tCtl, uSombraTex, uBio; uniform float uArea; uniform vec4 uCroc[7];\n' + s.vertexShader.replace('void main() {', GLSL_VENTO + '\nvoid main() {').replace(/#include <project_vertex>[\s\S]*?vNevoa = nevoaAr\(vMundo\); }/, /* glsl */`
        //@mundo
        vec2 c0 = cameraPosition.xz - uArea * 0.5; vec2 P = c0 + mod(iG.xy - c0, uArea); vec2 uvA = UV_ALT(P); float hh = texture2D(uAlturaTex, uvA).r; vec4 ct = texture2D(tCtl, uvA); float cer = clamp(ct.a * 2.0 - 1.0, 0.0, 1.0); ct.a = 1.0 - ct.r - ct.g - ct.b;
        vec2 id2 = floor((iG.xy - c0) / uArea); float rr = fract(iG.z + dot(id2, vec2(0.37, 0.71)));
        float den = ct.r * 1.25 + ct.g * 0.16 + ct.a * 0.20 * step(0.12, hh); vec4 bio = texture2D(uBio, UV_BIO(P)); den *= 1.0 - 0.72 * bio.r - 0.62 * bio.g - 0.80 * bio.b; float viva = step(rr, den) * step(0.06, hh); float dc = distance(P, cameraPosition.xz); float fim = 1.0 - smoothstep(uArea * 0.33, uArea * 0.49, dc);
        float esc = viva * fim * mix(0.55, 1.15, fract(rr * 7.3)) * mix(0.55, 1.0, ct.r); float ca = cos(iG.w), sa = sin(iG.w);
        vec3 wP = vec3(P.x, hh - 0.04, P.y) + vec3(position.x * ca - position.z * sa, position.y * mix(0.62, 0.80, cer), position.x * sa + position.z * ca) * esc * vec3(1.05, 1.0, 1.05); vA = position.y;
        wP += vento(wP, vec2(position.y * 1.1, position.y * 0.5), iG.w);
        for (int i = 0; i < 7; i++) { vec2 dv = wP.xz - uCroc[i].xz; float k = smoothstep(uCroc[i].w * 1.7, uCroc[i].w * 0.6, length(dv)) * step(abs(uCroc[i].y - hh), 1.2); wP.xz += normalize(dv + 1e-4) * k * 0.30 * position.y; wP.y -= k * position.y * 0.42 * esc; }
        vec4 mvPosition = viewMatrix * vec4(wP, 1.0); gl_Position = projectionMatrix * mvPosition; if (esc < 0.03) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vMundo = wP; vNevoa = nevoaAr(vMundo); vec4 sm = texture2D(uSombraTex, UV_SOM(P)); vL = sm.r; vT = mix(vec3(0.66, 0.80, 0.52), vec3(1.12, 1.0, 0.66), fract(rr * 3.7) * 0.6 + 0.4 * ct.b) * mix(0.62, 1.0, sm.g); vT *= mix(vec3(1.0), vec3(1.46, 1.12, 0.62), max(cer, max(bio.g, bio.b * 0.8))) * mix(vec3(1.0), vec3(0.62, 0.80, 0.60), bio.r);`);
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vA; varying float vL; varying vec3 vT;\nvoid main() {').replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= vT * mix(0.45, 1.12, vA);').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse *= mix(0.12, 1.55, vL);').replace('#include <alphatest_fragment>', 'if (diffuseColor.a < alphaTest) discard; diffuseColor.a = 1.0;');
    }, 'capim'); this.mats.push(m); this.capim = new THREE.Mesh(g0, m); this.capim.frustumCulled = false; this.capim.matrixAutoUpdate = false; this.capim.name = 'capim'; this.capim.renderOrder = 2; this.capim.dispose = () => g0.dispose(); this.grupo.add(this.capim); this.malhas.push(this.capim);
  }

  // ------------------------------------------------------------------ atualização por visão
  atualiza(cam, dir, fov, aspecto, foco) {
    const yaw = Math.atan2(dir.x, dir.z); let dy = Math.abs(yaw - this.ultYaw); if (dy > Math.PI) dy = PI2 - dy; if (this.ultima.distanceToSquared(cam) < 2.2 && dy < 0.07 && Math.abs(dir.y - this.ultPit) < 0.08) return; this.ultima.copy(cam); this.ultYaw = yaw; this.ultPit = dir.y;
    const meio = Math.atan(Math.tan(fov * Math.PI / 360) * aspecto) * (1 + Math.abs(dir.y) * 0.8) + 0.16, tudo = dir.y < -0.62 || meio > 1.5, cs = Math.cos(meio), l = Math.hypot(dir.x, dir.z) || 1, fx = dir.x / l, fz = dir.z / l, D = this.d; const vis = (x, z, r) => { if (tudo) return true; const dx = x - cam.x, dz = z - cam.z, d = Math.hypot(dx, dz); return d < r + 3 || (dx * fx + dz * fz) / d > cs - r / d * 0.9; };
    const n0 = new Array(ESPECIES.length).fill(0), n1 = n0.slice(), n2 = n0.slice(); let ni = 0; const A = this.iA.array, B = this.iB.array, so = U.uSol.value, sl = Math.hypot(so.x, so.z), ux = so.x / sl, uz = so.z / sl, alc = this.q.alcanceSombra;
    const C = this.CEL, NC = this.NC, LA = []; // só as células que podem aparecer ou lançar sombra perto do foco
    for (const [k, L] of this.gA) { const x = (k % NC + 0.5) * C - MEIO - C, z = (Math.floor(k / NC) + 0.5) * C - MEIO - C, d = Math.abs(x - foco.x) + Math.abs(z - foco.z); if (d < 110 || (Math.hypot(x - cam.x, z - cam.z) < 380 && vis(x, z, 29))) LA.push(L); } const lgE = Math.max(Math.abs(cam.x), Math.abs(cam.z)) > 150; if (lgE) LA.push(this.longe);
    for (const Lc of LA) for (const a of Lc) {
      const dx = a.x - cam.x, dz = a.z - cam.z, d = Math.hypot(dx, dz), e = this.dim[a.t], L = this.lod[a.t]; if (d > 440) continue;
      if (!a.longe) { // projetores de sombra: também os que estão fora do quadro, na direção do sol
        const ex = a.x - foco.x, ez = a.z - foco.z, s = ex * ux + ez * uz, t = Math.abs(ex * uz - ez * ux); if (t < alc + e.r && s > -alc - e.r && s < alc + e.h * 3.4 && n2[a.t] < L[2].instanceMatrix.count) L[2].instanceMatrix.array.set(a.m, 16 * n2[a.t]++); }
      if (!vis(a.x, a.z, e.r * a.s)) continue;
      if (!a.longe && d < D.d0 && n0[a.t] < L[0].instanceMatrix.count) L[0].instanceMatrix.array.set(a.m, 16 * n0[a.t]++); if (!a.longe && d > D.d0 - 5 && d < D.d1 && n1[a.t] < L[1].instanceMatrix.count) L[1].instanceMatrix.array.set(a.m, 16 * n1[a.t]++);
      if (d > D.i0 - 1 || a.longe) { A[4 * ni] = a.x; A[4 * ni + 1] = a.y; A[4 * ni + 2] = a.z; A[4 * ni + 3] = a.e; B[4 * ni] = a.t; B[4 * ni + 1] = e.L * a.s; B[4 * ni + 2] = 2 * e.L * a.e; B[4 * ni + 3] = a.g > 3 ? 1 : -1; ni++; }
    }
    const poe = (m, n) => { m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true; } }; this.lod.forEach((L, i) => { poe(L[0], n0[i]); poe(L[1], n1[i]); poe(L[2], n2[i]); });
    this.imp.geometry.instanceCount = ni; this.imp.visible = ni > 0; for (const b of [this.iA, this.iB]) { b.clearUpdateRanges(); b.addUpdateRange(0, ni * 4); b.needsUpdate = true; }
    for (const k in this.mP) { const m = this.mP[k], R = /pedra|tora|cupim|ossada|ninho/.test(k) ? D.p * 1.9 : /cipo/.test(k) ? D.p * 1.4 : D.p, G = this.gP[k]; let n = 0; const mx = m.instanceMatrix.count, i0 = this.cel(cam.x - R), i1 = this.cel(cam.x + R), j0 = this.cel(cam.z - R), j1 = this.cel(cam.z + R);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const L = G.get(j * NC + i); if (!L) continue; for (const p of L) { const dx = p.x - cam.x, dz = p.z - cam.z; if (dx * dx + dz * dz > R * R || n >= mx || !vis(p.x, p.z, 2.4 * p.s)) continue; m.instanceMatrix.array.set(p.m, 16 * n++); } } poe(m, n); }
    this.estat = { arvores: n0.reduce((a, b) => a + b, 0) + n1.reduce((a, b) => a + b, 0), impostores: ni };
  }
}
