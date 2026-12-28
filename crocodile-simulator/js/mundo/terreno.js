// Terreno em blocos com LOD, mistura de materiais (capim, serrapilheira, areia, lama) e faixa úmida nas margens.
import * as THREE from 'three';
import { atmosfera, U } from '../graficos/atmosfera.js';
import { N, MEIO, altura, normais, praia, mata, brejo, cerrado, mangue, amazonia, caatinga, litoral, mar } from './relevo.js';
import { clamp, suave, ruido, lerp } from '../nucleo/util.js';

const LADO = 45, NB = (N - 1) / LADO;

export function texturaAltura() {
  const d = new Uint16Array(N * N); for (let k = 0; k < d.length; k++) d[k] = THREE.DataUtils.toHalfFloat(altura[k]);
  const t = new THREE.DataTexture(d, N, N, THREE.RedFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

/** peso dos biomas novos, um texel a cada 3 m */
export function texturaBiomas() {
  const n = (N - 1) / 3, d = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (3 * j + 1) * N + 3 * i + 1, q = 4 * (j * n + i); d[q] = amazonia[k] * 255; d[q + 1] = caatinga[k] * 255; d[q + 2] = litoral[k] * 255; d[q + 3] = mar[k] * 255; }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

/** pesos: capim, serrapilheira, areia, lama (somam 1; na textura a lama é o que falta e o canal A leva o bioma) */
export function pesosSolo(k, saida) {
  const i = k % N, j = (k / N) | 0, h = altura[k], p = praia[k], x = i - MEIO, z = j - MEIO, n = ruido(x * 0.11, z * 0.11) * 0.5 + 0.5;
  const incl = 1 - normais[3 * k + 1];
  let ar, la, ca, fo;
  if (h < 0) { ar = p * suave(-3.2, -0.5, h) * 1.1 + 0.12 * n; la = 1 - ar * 0.8; ca = fo = 0; } else {
    const beira = 1 - suave(0.25, 1.25 + 0.5 * n, h);
    ar = beira * suave(0.35, 0.7, p + 0.25 * (n - 0.5)); la = beira * (1 - ar) * 0.9 + suave(0.08, 0.22, incl) * 0.8;
    const seco = suave(0.52, 0.8, p) * suave(0.45, 0.75, n) * (1 - mata[k]) * 0.55; ar += seco * (1 - beira);
    fo = mata[k] * (1 - beira * 0.8) * lerp(0.75, 1.25, n); ca = Math.max(0.02, (1 - beira) * (1.05 - fo) + 0.25 * beira * n);
    la += brejo[k] * 0.9; ar *= 1 - brejo[k];
    const ce = cerrado[k], mg = mangue[k]; if (ce > 0) { la += ce * (suave(0.52, 0.78, n) * 0.55 + suave(0.05, 0.16, incl) * 1.6); fo *= 1 - 0.7 * ce; } if (mg > 0) { la = lerp(la, 1.3, mg); ca = lerp(ca, 0.32 * suave(0.45, 0.8, h) + 0.02, mg); fo = lerp(fo, 0.40 * suave(0.3, 0.7, n), mg); ar *= 1 - mg; }
    const am = amazonia[k], cq = caatinga[k], li = litoral[k];
    if (am > 0) { la = lerp(la, 0.75 * beira + 0.30 * suave(0.55, 0.8, n), am); ar *= 1 - 0.85 * am; fo = lerp(fo, 1.15, am); ca = lerp(ca, 0.22 * n * (1 - beira), am); }
    if (cq > 0) { la = lerp(la, 0.62 + 0.6 * suave(0.35, 0.7, n) + suave(0.06, 0.18, incl) * 1.2, cq); ar = lerp(ar, 0.45 + 0.5 * suave(0.6, 0.3, n), cq); ca = lerp(ca, 0.30 * suave(0.5, 0.85, n), cq); fo = lerp(fo, 0.10, cq); }
    if (li > 0) { la *= 1 - li; ar = lerp(ar, 1.3, li); ca = lerp(ca, 0.45 * mata[k], li); fo = lerp(fo, 0.25 * mata[k], li); }
  } if (h < 0 && litoral[k] + mar[k] > 0) { const li = Math.min(1, litoral[k] + mar[k]); ar = lerp(ar, 1.2, li); la *= 1 - 0.92 * li; }
  const s = 1 / (ar + la + ca + fo + 1e-5); saida[0] = ca * s; saida[1] = fo * s; saida[2] = ar * s; saida[3] = la * s; return saida;
}

export class Terreno {
  constructor(tex, q) {
    this.grupo = new THREE.Group(); this.grupo.name = 'terreno'; this.blocos = [];
    const ctl = new Uint8Array(N * N * 4), w = [0, 0, 0, 0];
    for (let k = 0; k < N * N; k++) { pesosSolo(k, w); for (let c = 0; c < 3; c++) ctl[4 * k + c] = clamp(w[c] * 255, 0, 255); ctl[4 * k + 3] = clamp(127.5 + 127.5 * (cerrado[k] - mangue[k]), 0, 255); }
    this.controle = new THREE.DataTexture(ctl, N, N, THREE.RGBAFormat); this.controle.minFilter = this.controle.magFilter = THREE.LinearFilter; this.controle.needsUpdate = true;
    this.tex = tex; this.indices = [1, 3, 5].map((p) => this.#indices(p));
    this.material = null; this.aplicaQualidade(q); this.#blocos(); this.#distantes(); this.#anel();
  }
  #indices(p) {
    const V = LADO + 1, id = [], a = (i, j) => j * V + i;
    for (let j = 0; j < LADO; j += p) for (let i = 0; i < LADO; i += p) { const A = a(i, j), B = a(i + p, j), C = a(i, j + p), D = a(i + p, j + p); if (((i + j) / p) & 1) id.push(A, C, B, B, C, D); else id.push(A, C, D, A, D, B); }
    // saia nas bordas esconde frestas entre níveis de detalhe
    const b = V * V, s = (e, i) => b + e * V + i;
    for (let i = 0; i < LADO; i += p) {
      const lados = [[a(i, 0), a(i + p, 0), s(0, i), s(0, i + p)], [a(i + p, LADO), a(i, LADO), s(1, i + p), s(1, i)], [a(0, i + p), a(0, i), s(2, i + p), s(2, i)], [a(LADO, i), a(LADO, i + p), s(3, i), s(3, i + p)]];
      for (const [A, B, C, D] of lados) id.push(A, B, C, B, D, C);
    }
    return new THREE.BufferAttribute(new Uint16Array(id), 1);
  }
  #blocos() {
    const V = LADO + 1;
    for (let bj = 0; bj < NB; bj++) for (let bi = 0; bi < NB; bi++) {
      const n = V * V + 4 * V, pos = new Float32Array(n * 3), nor = new Int8Array(n * 4); let q = 0;
      const poe = (i, j, dy) => { const I = bi * LADO + i, J = bj * LADO + j, k = J * N + I; pos[3 * q] = I - MEIO; pos[3 * q + 1] = altura[k] + dy; pos[3 * q + 2] = J - MEIO; for (let c = 0; c < 3; c++) nor[4 * q + c] = Math.round(normais[3 * k + c] * 127); q++; };
      for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) poe(i, j, 0);
      for (let i = 0; i < V; i++) poe(i, 0, -0.7); for (let i = 0; i < V; i++) poe(i, LADO, -0.7); for (let i = 0; i < V; i++) poe(0, i, -0.7); for (let i = 0; i < V; i++) poe(LADO, i, -0.7);
      const pa = new THREE.BufferAttribute(pos, 3), na = new THREE.BufferAttribute(nor, 4, true);
      const geos = this.indices.map((ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', pa); g.setAttribute('normal', na); g.setIndex(ix); return g; });
      geos[0].computeBoundingSphere(); geos[1].boundingSphere = geos[2].boundingSphere = geos[0].boundingSphere;
      const m = new THREE.Mesh(geos[0], this.material); m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData = { geos, x: (bi + 0.5) * LADO - MEIO, z: (bj + 0.5) * LADO - MEIO, nivel: 0 };
      this.blocos.push(m); this.grupo.add(m);
    }
  }
  /** longe da câmera, 3 × 3 blocos viram uma peça só (um desenho em vez de nove) */
  #distantes() {
    const G = 3, p = 5, n = LADO * G / p, V = n + 1, id = [], a = (i, j) => j * V + i; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const A = a(i, j), B = a(i + 1, j), C = a(i, j + 1), D = a(i + 1, j + 1); if ((i + j) & 1) id.push(A, C, B, B, C, D); else id.push(A, C, D, A, D, B); }
    const b = V * V, s = (e, i) => b + e * V + i; for (let i = 0; i < n; i++) for (const [A, B, C, D] of [[a(i, 0), a(i + 1, 0), s(0, i), s(0, i + 1)], [a(i + 1, n), a(i, n), s(1, i + 1), s(1, i)], [a(0, i + 1), a(0, i), s(2, i + 1), s(2, i)], [a(n, i), a(n, i + 1), s(3, i), s(3, i + 1)]]) id.push(A, B, C, B, D, C); const ix = new THREE.BufferAttribute(new Uint16Array(id), 1); this.grandes = [];
    for (let gj = 0; gj < NB / G; gj++) for (let gi = 0; gi < NB / G; gi++) {
      const m = V * V + 4 * V, pos = new Float32Array(m * 3), nor = new Int8Array(m * 4); let q = 0; const poe = (i, j, dy) => { const I = Math.min(N - 1, gi * G * LADO + i * p), J = Math.min(N - 1, gj * G * LADO + j * p), k = J * N + I; pos[3 * q] = I - MEIO; pos[3 * q + 1] = altura[k] + dy; pos[3 * q + 2] = J - MEIO; for (let c = 0; c < 3; c++) nor[4 * q + c] = Math.round(normais[3 * k + c] * 127); q++; };
      for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) poe(i, j, 0); for (let i = 0; i < V; i++) poe(i, 0, -1.4); for (let i = 0; i < V; i++) poe(i, n, -1.4); for (let i = 0; i < V; i++) poe(0, i, -1.4); for (let i = 0; i < V; i++) poe(n, i, -1.4);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setIndex(ix); g.computeBoundingSphere(); const M = new THREE.Mesh(g, this.material); M.receiveShadow = false; M.matrixAutoUpdate = false; M.visible = false; M.userData = { x: (gi + 0.5) * G * LADO - MEIO, z: (gj + 0.5) * G * LADO - MEIO, membros: this.blocos.filter((o, k) => Math.floor((k % NB) / G) === gi && Math.floor(Math.floor(k / NB) / G) === gj) }; this.grandes.push(M); this.grupo.add(M);
    }
  }
  /** terra que continua para além do mapa, até a mata do horizonte */
  #anel() {
    const passo = 6, per = [], k = (i, j) => j * N + i;
    for (let i = 0; i < N - 1; i += passo) per.push([i, 0]); for (let j = 0; j < N - 1; j += passo) per.push([N - 1, j]);
    for (let i = N - 1; i > 0; i -= passo) per.push([i, N - 1]); for (let j = N - 1; j > 0; j -= passo) per.push([0, j]);
    const F = [1, 1.07, 1.3, 1.8, 2.7], pos = [], nor = [], id = [], P = per.length;
    F.forEach((f, r) => per.forEach(([i, j]) => { const h = altura[k(i, j)], alvo = h < 0.2 ? h : lerp(h, 4.5, Math.min(1, r / 3)); pos.push((i - MEIO) * f, r === 0 ? h : alvo, (j - MEIO) * f); nor.push(0, 1, 0); }));
    for (let r = 0; r < F.length - 1; r++) for (let a = 0; a < P; a++) { const b = (a + 1) % P, A = r * P + a, B = r * P + b, C = A + P, D = B + P; id.push(A, B, C, B, D, C); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(id);
    this.anel = new THREE.Mesh(g, this.material); this.anel.matrixAutoUpdate = false; this.grupo.add(this.anel);
  }
  aplicaQualidade(q) {
    this.lod = q.terreno; const t = this.tex, std = q.padrao;
    const m = std ? new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, envMapIntensity: 1.2 }) : new THREE.MeshLambertMaterial();
    const u = { tCtl: { value: this.controle }, tG: { value: t.grama }, tF: { value: t.folhas }, tA: { value: t.areia }, tL: { value: t.lama }, tGn: { value: t.grama_n }, tFn: { value: t.folhas_n }, tLn: { value: t.lama_n }, uSombraTex: U.uSombraTex, uFoco: U.uFoco, uBio: U.uBio };
    atmosfera(m, (s) => {
      Object.assign(s.uniforms, u);
      s.fragmentShader = s.fragmentShader.replace('void main() {', /* glsl */`
        uniform sampler2D tCtl, tG, tF, tA, tL, tGn, tFn, tLn, uSombraTex, uBio; uniform vec4 uFoco;
        vec4 gPeso; float gUmido; vec2 gLuz;
        void main() {`)
        .replace('#include <map_fragment>', /* glsl */`
        vec2 sp = vMundo.xz; vec2 dx = dFdx(sp), dy = dFdy(sp);
        vec3 r1 = texture2D(uRuido, sp * 0.0131).rgb, r2 = texture2D(uRuido, sp * 0.093).rgb;
        vec4 w = texture2D(tCtl, UV_ALT(sp)); float cer = clamp(w.a * 2.0 - 1.0, 0.0, 1.0), mng = clamp(1.0 - w.a * 2.0, 0.0, 1.0); w.a = max(0.0, 1.0 - w.r - w.g - w.b);
        w = max(w + (r2.r - 0.5) * 1.15 * w * (1.0 - w) * vec4(1.0, -1.0, 1.0, -1.0) * 2.0, 0.0); w *= w; w /= dot(w, vec4(1.0)) + 1e-4; gPeso = w;
        vec4 bio = texture2D(uBio, UV_BIO(sp)); bio = clamp(bio + (r2.r - 0.5) * 0.7 * bio * (1.0 - bio) * 4.0, 0.0, 1.0); float seco = max(cer, bio.g);
        vec3 c = vec3(0.0);
        if (w.r > 0.02) c += w.r * textureGrad(tG, sp * 0.31, dx * 0.31, dy * 0.31).rgb * mix(mix(vec3(1.18, 1.05, 0.72), vec3(0.72, 0.86, 0.70), smoothstep(0.3, 0.7, r1.r)), mix(vec3(1.75, 1.18, 0.58), vec3(1.30, 0.98, 0.55), r1.g), max(seco, bio.b * 0.7)) * mix(vec3(1.0), vec3(0.80, 0.96, 0.66), bio.r);
        if (w.g > 0.02) c += w.g * textureGrad(tF, sp * 0.36, dx * 0.36, dy * 0.36).rgb * mix(vec3(0.82), vec3(1.10, 0.78, 0.55), cer) * mix(1.0, 0.72, mng) * mix(vec3(1.0), vec3(1.42, 1.34, 1.02), bio.r);
        if (w.b > 0.02) c += w.b * textureGrad(tA, sp * 0.22, dx * 0.22, dy * 0.22).rgb * mix(mix(vec3(0.92, 0.88, 0.80), vec3(1.04, 0.80, 0.58), cer), vec3(1.16, 0.96, 0.76), bio.g) * mix(vec3(1.0), vec3(1.62, 1.82, 2.18), max(bio.b, bio.a));
        if (w.a > 0.02) c += w.a * textureGrad(tL, sp * 0.24, dx * 0.24, dy * 0.24).rgb * mix(mix(vec3(0.98, 0.95, 0.88), vec3(1.95, 0.92, 0.52), cer), vec3(0.74, 0.75, 0.72), mng) * mix(vec3(1.0), vec3(1.0, 0.84, 0.66), bio.r) * mix(vec3(1.0), vec3(2.05, 1.68, 1.28), bio.g);
        c *= mix(0.74, 1.24, r1.r * 0.6 + r2.r * 0.4) * mix(0.9, 1.1, r2.b);
        gUmido = 1.0 - smoothstep(0.03, 0.30 + 0.34 * (r2.r - 0.35), vMundo.y - 0.34 * mng * r1.g - 0.16 * bio.r * r1.g);
        gUmido = max(gUmido, w.a * smoothstep(0.52, 0.75, r2.r) * 0.85 * smoothstep(1.2, 0.4, vMundo.y));
        c *= mix(vec3(1.0), vec3(0.60, 0.565, 0.52), gUmido);
        if (vMundo.y < 0.0) c = mix(c, c * vec3(0.78, 0.86, 0.58), smoothstep(0.0, -1.2, vMundo.y));
        diffuseColor.rgb = c;
        { vec2 uvS = UV_SOM(sp); vec4 sh = texture2D(uSombraTex, uvS); gLuz = sh.rg;
          float longe = smoothstep(uFoco.w * 0.72, uFoco.w * 0.98, distance(sp, uFoco.xz)); gLuz.x = mix(1.0, gLuz.x, longe); }
        `)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.97, 0.52 + 0.25 * r2.b, gUmido * step(0.0, vMundo.y));')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse *= gLuz.x; reflectedLight.directSpecular *= gLuz.x; reflectedLight.indirectDiffuse *= gLuz.y; reflectedLight.indirectSpecular *= gLuz.y * gLuz.y;');
      if (q.relevoNormais) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', /* glsl */`
        { vec2 nn = vec2(0.0); float perto = 1.0 - smoothstep(18.0, 46.0, length(vMundo - cameraPosition));
          if (perto > 0.0) {
            if (gPeso.r > 0.05) nn += gPeso.r * (textureGrad(tGn, sp * 0.31, dx * 0.31, dy * 0.31).rg * 2.0 - 1.0) * 0.8;
            if (gPeso.g > 0.05) nn += gPeso.g * (textureGrad(tFn, sp * 0.36, dx * 0.36, dy * 0.36).rg * 2.0 - 1.0);
            if (gPeso.a + gPeso.b > 0.05) nn += (gPeso.a * 0.9 + gPeso.b * 0.35) * (textureGrad(tLn, sp * 0.24, dx * 0.24, dy * 0.24).rg * 2.0 - 1.0);
            nn *= perto * (1.0 - 0.6 * gUmido);
            normal = normalize(normal + (viewMatrix * vec4(nn.x, 0.0, -nn.y, 0.0)).xyz);
          } }`);
      if (!q.padrao) s.fragmentShader = s.fragmentShader.replace('vec2 sp = vMundo.xz; vec2 dx = dFdx(sp), dy = dFdy(sp);', 'vec2 sp = vMundo.xz; vec2 uG = sp * 0.31, uF = sp * 0.36, uA = sp * 0.22, uL = sp * 0.24;').replace(/textureGrad\(t(\w), sp \* [\d.]+, dx \* [\d.]+, dy \* [\d.]+\)/g, 'texture2D(t$1, u$1)'); // gradiente explícito é caro em GPUs móveis
    }, 'terreno' + (std ? 1 : 0) + (q.relevoNormais ? 1 : 0));
    this.material?.dispose(); this.material = m; for (const b of [...this.blocos, ...(this.grandes ?? [])]) b.material = m; if (this.anel) this.anel.material = m;
  }
  atualiza(cam) {
    for (const M of this.grandes) { const u = M.userData, d = Math.max(Math.abs(cam.x - u.x), Math.abs(cam.z - u.z)) - LADO * 1.5; M.visible = d > this.lod[1] + 40 && d < 430; const perto = !M.visible && d < 430; for (const b of u.membros) b.visible = perto; }
    for (const b of this.blocos) {
      if (!b.visible) continue; const u = b.userData, d = Math.max(Math.abs(cam.x - u.x), Math.abs(cam.z - u.z)) - LADO / 2, n = d < this.lod[0] ? 0 : d < this.lod[1] ? 1 : 2;
      if (n !== u.nivel) { u.nivel = n; b.geometry = u.geos[n]; }
    }
  }
}
