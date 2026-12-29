// Terreno em blocos com LOD: mistura de solos por bioma, rocha nas encostas, lava, e as marcas do tempo (chuva, poças, neve, seca e cinza).
import * as THREE from 'three';
import { atmosfera, U } from '../graficos/atmosfera.js';
import { NX, NZ, X0, Z0, TAM, VULCAO, LAVAS, altura, normais, praia, mata, brejo, cerrado, mangue, amazonia, caatinga, litoral, mar, vulcanico, serra, recife, savana } from './relevo.js';
import { clamp, suave, ruido, lerp } from '../nucleo/util.js';

const LADO = 45, NBX = (NX - 1) / LADO, NBZ = (NZ - 1) / LADO, P8 = 1 / 255;

export function texturaAltura() {
  const d = new Uint16Array(TAM * 2), H = THREE.DataUtils.toHalfFloat; for (let k = 0; k < TAM; k++) { const g = altura[k] < -24 ? Math.round(altura[k] / 32) * 32 : 0; d[2 * k] = H(g); d[2 * k + 1] = H(altura[k] - g); }
  const t = new THREE.DataTexture(d, NX, NZ, THREE.RGFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

/** peso dos biomas, um texel a cada 3 m: [Amazônia, Caatinga, Litoral, mar] e [vulcânico, serra, recife, savana] */
export function texturaBiomas() {
  const n = (NX - 1) / 3, m = (NZ - 1) / 3, faz = (...c) => { const d = new Uint8Array(n * m * 4); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = (3 * j + 1) * NX + 3 * i + 1, q = 4 * (j * n + i); c.forEach((v, a) => (d[q + a] = v ? v[k] : 255)); } const t = new THREE.DataTexture(d, n, m, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  return [faz(amazonia, caatinga, litoral, mar), faz(vulcanico, serra, recife, savana)];
}

/** pesos: capim, serrapilheira, areia, lama (somam 1; na textura a lama é o que falta e o canal A leva o bioma) */
export function pesosSolo(k, saida) {
  const i = k % NX, j = (k / NX) | 0, h = altura[k], p = praia[k] * P8, mt = mata[k] * P8, bj = brejo[k] * P8, x = i + X0, z = j + Z0, n = ruido(x * 0.11, z * 0.11) * 0.5 + 0.5, incl = 1 - normais[3 * k + 1];
  let ar, la, ca, fo;
  if (h < 0) { ar = p * suave(-3.2, -0.5, h) * 1.1 + 0.12 * n; la = 1 - ar * 0.8; ca = fo = 0; } else {
    const beira = 1 - suave(0.25, 1.25 + 0.5 * n, h);
    ar = beira * suave(0.35, 0.7, p + 0.25 * (n - 0.5)); la = beira * (1 - ar) * 0.9 + suave(0.08, 0.22, incl) * 0.8;
    const seco = suave(0.52, 0.8, p) * suave(0.45, 0.75, n) * (1 - mt) * 0.55; ar += seco * (1 - beira);
    fo = mt * (1 - beira * 0.8) * lerp(0.75, 1.25, n); ca = Math.max(0.02, (1 - beira) * (1.05 - fo) + 0.25 * beira * n);
    la += bj * 0.9; ar *= 1 - bj;
    const ce = cerrado[k] * P8, mg = mangue[k] * P8; if (ce > 0) { la += ce * (suave(0.52, 0.78, n) * 0.55 + suave(0.05, 0.16, incl) * 1.6); fo *= 1 - 0.7 * ce; } if (mg > 0) { la = lerp(la, 1.3, mg); ca = lerp(ca, 0.32 * suave(0.45, 0.8, h) + 0.02, mg); fo = lerp(fo, 0.40 * suave(0.3, 0.7, n), mg); ar *= 1 - mg; }
    const am = amazonia[k] * P8, cq = caatinga[k] * P8, li = litoral[k] * P8, vu = vulcanico[k] * P8, se = serra[k] * P8;
    if (am > 0) { la = lerp(la, 0.75 * beira + 0.30 * suave(0.55, 0.8, n), am); ar *= 1 - 0.85 * am; fo = lerp(fo, 1.15, am); ca = lerp(ca, 0.22 * n * (1 - beira), am); }
    if (cq > 0) { la = lerp(la, 0.62 + 0.6 * suave(0.35, 0.7, n) + suave(0.06, 0.18, incl) * 1.2, cq); ar = lerp(ar, 0.45 + 0.5 * suave(0.6, 0.3, n), cq); ca = lerp(ca, 0.30 * suave(0.5, 0.85, n), cq); fo = lerp(fo, 0.10, cq); }
    const sv = savana[k] * P8; if (sv > 0) { la = lerp(la, 0.70 * beira * (1 - p) + 0.62 * suave(0.60, 0.86, n) + suave(0.08, 0.22, incl) * 1.2, sv); ar = lerp(ar, 0.9 * beira * suave(0.3, 0.7, p) + 0.22 * suave(0.35, 0.15, n), sv); ca = lerp(ca, (1 - beira) * 1.15, sv); fo = lerp(fo, 0.35 * mt * n, sv); }
    if (li > 0) { la *= 1 - li; ar = lerp(ar, 1.3, li); ca = lerp(ca, 0.45 * mt, li); fo = lerp(fo, 0.25 * mt, li); }
    if (se > 0) { ca = lerp(ca, (1 - 0.55 * mt) * (1.1 - 0.8 * beira), se); fo = lerp(fo, 1.1 * mt * (1 - beira), se); la = lerp(la, 0.55 * beira + 0.25 * suave(0.6, 0.85, n) + suave(0.16, 0.34, incl) * 1.3, se); ar = lerp(ar, 0.7 * beira * suave(0.4, 0.7, n), se); }
    if (vu > 0) { ca = lerp(ca, 0.30 * suave(0.10, 0.3, mt) * suave(0.45, 0.7, n), vu); fo = lerp(fo, 0.02, vu); ar = lerp(ar, 1.2 * (1 - suave(0.8, 2.6, h)), vu); la = lerp(la, 1, vu); }
  } if (h < 0 && litoral[k] + mar[k] > 0) { const li = Math.min(1, (litoral[k] + mar[k]) * P8); ar = lerp(ar, 1.2, li); la *= 1 - 0.92 * li; }
  const s = 1 / (ar + la + ca + fo + 1e-5); saida[0] = ca * s; saida[1] = fo * s; saida[2] = ar * s; saida[3] = la * s; return saida;
}

/** marcas do tempo sobre o chão, compartilhadas com a vegetação e as pedras */
export const GLSL_TEMPO = /* glsl */`
uniform vec4 uClima; // x molhado, y neve, z seca, w cinza
float cobreNeve(float n, float ny, float y, float frio){ float q = max(uClima.y * 1.25, frio * uClima.y * 1.6 + frio * smoothstep(17.0, 30.0, y) * 0.55); return smoothstep(0.30, 0.62, q * 1.15 - 0.42 * n - (1.0 - ny) * 0.9) * smoothstep(0.02, 0.22, y); }
`;
const GLSL_LAVA = /* glsl */`
uniform vec4 uLava; // x frente da corrente 0…1, y brilho, z tempo próprio, w crosta
/** x: 0 fora … 1 no meio da calha; y: distância ao longo da corrente; z: posição na calha (m) */
vec3 calha(vec2 p){ vec2 d = p - vec2(${VULCAO.x}.0, ${VULCAO.z}.0); float r = length(d); vec3 m = vec3(0.0, (r - 16.0) / ${(VULCAO.r - 12).toFixed(1)}, 0.0); if (r > ${(VULCAO.r + 12).toFixed(1)} || r < 14.0) return m; float a = atan(d.y, d.x);
  ${LAVAS.map(([a0, am, f, w]) => `{ float u = a - (${a0.toFixed(3)} + ${am.toFixed(3)} * sin(r * 0.030 + ${f.toFixed(2)}) * smoothstep(14.0, 60.0, r) + 0.10 * sin(r * 0.083 + ${(f * 2).toFixed(2)})); u = atan(sin(u), cos(u)) * r; float w = ${w.toFixed(2)} * (0.75 + 0.55 * r / ${VULCAO.r}.0), k = 1.0 - abs(u) / w; if (k > m.x) { m.x = k; m.z = u; } }`).join('\n  ')}
  return m; }
/** cor emitida pela lava: placas escuras que se partem sobre o fundo incandescente */
vec3 corLava(float q){ return vec3(2.30, 0.42, 0.030) * smoothstep(0.16, 0.80, q) + vec3(1.70, 0.95, 0.16) * smoothstep(0.74, 1.10, q) + vec3(0.42, 0.022, 0.0) * smoothstep(0.02, 0.32, q); }
`;

const GLSL_FINO = /* glsl */`
float lumi(vec3 c){ return dot(c, vec3(0.3, 0.6, 0.1)); }
float hf(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
/** seixos: um por célula, com forma, cor e inclinação próprias; xy inclinação, z tom, w luz (0 = sem pedra) */
vec4 seixos(vec2 g, float qt){ vec2 id = floor(g), f = fract(g) - 0.5; float a = hf(id); if (a > qt * 0.55) return vec4(0.0); f -= (vec2(hf(id + 1.7), hf(id + 4.3)) - 0.5) * 0.44; float an = a * 97.0, cs = cos(an), sn = sin(an); vec2 q = vec2(cs * f.x + sn * f.y, -sn * f.x + cs * f.y); float R = 0.10 + 0.14 * hf(id + 9.1); q /= vec2(R, R * (0.55 + 0.35 * hf(id + 6.2))); float r = dot(q, q); if (r > 1.0) return vec4(0.0); return vec4(normalize(f + 1e-4) * r * r * 0.9, hf(id + 2.9), 0.55 + 0.5 * sqrt(1.0 - r)); }
`;

export class Terreno {
  constructor(tex, q) {
    this.grupo = new THREE.Group(); this.grupo.name = 'terreno'; this.blocos = [];
    const ctl = new Uint8Array(TAM * 4), w = [0, 0, 0, 0];
    for (let k = 0; k < TAM; k++) { pesosSolo(k, w); for (let c = 0; c < 3; c++) ctl[4 * k + c] = clamp(w[c] * 255, 0, 255); ctl[4 * k + 3] = clamp(127.5 + 0.5 * (cerrado[k] - mangue[k]), 0, 255); }
    this.controle = new THREE.DataTexture(ctl, NX, NZ, THREE.RGBAFormat); this.controle.minFilter = this.controle.magFilter = THREE.LinearFilter; this.controle.needsUpdate = true;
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
    for (let bj = 0; bj < NBZ; bj++) for (let bi = 0; bi < NBX; bi++) {
      const n = V * V + 4 * V, pos = new Float32Array(n * 3), nor = new Int8Array(n * 4); let q = 0;
      const poe = (i, j, dy) => { const I = bi * LADO + i, J = bj * LADO + j, k = J * NX + I; pos[3 * q] = I + X0; pos[3 * q + 1] = altura[k] + dy; pos[3 * q + 2] = J + Z0; for (let c = 0; c < 3; c++) nor[4 * q + c] = Math.round(normais[3 * k + c] * 127); q++; };
      for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) poe(i, j, 0);
      const sa = Math.min(...[0, LADO].flatMap((i) => [0, LADO].map((j) => altura[(bj * LADO + j) * NX + bi * LADO + i]))) < -30 ? -9 : -0.7; /* no paredão as frestas entre níveis são maiores */ for (let i = 0; i < V; i++) poe(i, 0, sa); for (let i = 0; i < V; i++) poe(i, LADO, sa); for (let i = 0; i < V; i++) poe(0, i, sa); for (let i = 0; i < V; i++) poe(LADO, i, sa);
      const pa = new THREE.BufferAttribute(pos, 3), na = new THREE.BufferAttribute(nor, 4, true);
      const geos = this.indices.map((ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', pa); g.setAttribute('normal', na); g.setIndex(ix); return g; });
      geos[0].computeBoundingSphere(); geos[0].boundingSphere.radius += 2; geos[1].boundingSphere = geos[2].boundingSphere = geos[0].boundingSphere;
      const m = new THREE.Mesh(geos[0], this.material); m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData = { geos, x: (bi + 0.5) * LADO + X0, z: (bj + 0.5) * LADO + Z0, nivel: 0 };
      this.blocos.push(m); this.grupo.add(m);
    }
  }
  /** longe da câmera, 3 × 3 blocos viram uma peça só (um desenho em vez de nove); as do vulcão são vistas do mapa inteiro */
  #distantes() {
    const G = 3, p = 5, n = LADO * G / p, V = n + 1, id = [], a = (i, j) => j * V + i; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const A = a(i, j), B = a(i + 1, j), C = a(i, j + 1), D = a(i + 1, j + 1); if ((i + j) & 1) id.push(A, C, B, B, C, D); else id.push(A, C, D, A, D, B); }
    const b = V * V, s = (e, i) => b + e * V + i; for (let i = 0; i < n; i++) for (const [A, B, C, D] of [[a(i, 0), a(i + 1, 0), s(0, i), s(0, i + 1)], [a(i + 1, n), a(i, n), s(1, i + 1), s(1, i)], [a(0, i + 1), a(0, i), s(2, i + 1), s(2, i)], [a(n, i), a(n, i + 1), s(3, i), s(3, i + 1)]]) id.push(A, B, C, B, D, C); const ix = new THREE.BufferAttribute(new Uint16Array(id), 1); this.grandes = [];
    for (let gj = 0; gj < NBZ / G; gj++) for (let gi = 0; gi < NBX / G; gi++) {
      const m = V * V + 4 * V, pos = new Float32Array(m * 3), nor = new Int8Array(m * 4); let q = 0, seco = false; const poe = (i, j, dy) => { const I = Math.min(NX - 1, gi * G * LADO + i * p), J = Math.min(NZ - 1, gj * G * LADO + j * p), k = J * NX + I; if (altura[k] > -1) seco = true; pos[3 * q] = I + X0; pos[3 * q + 1] = altura[k] + dy; pos[3 * q + 2] = J + Z0; for (let c = 0; c < 3; c++) nor[4 * q + c] = Math.round(normais[3 * k + c] * 127); q++; };
      for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) poe(i, j, 0); for (let i = 0; i < V; i++) poe(i, 0, -1.4); for (let i = 0; i < V; i++) poe(i, n, -1.4); for (let i = 0; i < V; i++) poe(0, i, -1.4); for (let i = 0; i < V; i++) poe(n, i, -1.4);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setIndex(ix); g.computeBoundingSphere(); const M = new THREE.Mesh(g, this.material), x = (gi + 0.5) * G * LADO + X0, z = (gj + 0.5) * G * LADO + Z0; M.receiveShadow = false; M.matrixAutoUpdate = false; M.visible = false;
      M.userData = { x, z, seco, vulcao: Math.hypot(Math.max(0, Math.abs(x - VULCAO.x) - 67.5), Math.max(0, Math.abs(z - VULCAO.z) - 67.5)) < VULCAO.r, membros: this.blocos.filter((o, k) => Math.floor((k % NBX) / G) === gi && Math.floor(Math.floor(k / NBX) / G) === gj) }; this.grandes.push(M); this.grupo.add(M);
    }
  }
  /** terra que continua para além do mapa, até a mata do horizonte */
  #anel() {
    const passo = 6, per = [], k = (i, j) => j * NX + i, cx = X0 + (NX - 1) / 2, cz = Z0 + (NZ - 1) / 2;
    for (let i = 0; i < NX - 1; i += passo) per.push([i, 0]); for (let j = 0; j < NZ - 1; j += passo) per.push([NX - 1, j]);
    for (let i = NX - 1; i > 0; i -= passo) per.push([i, NZ - 1]); for (let j = NZ - 1; j > 0; j -= passo) per.push([0, j]);
    const F = [0, 26, 110, 290, 620], pos = [], nor = [], id = [], P = per.length;
    F.forEach((f, r) => per.forEach(([i, j]) => { const h = altura[k(i, j)], x = i + X0, z = j + Z0, alvo = h < 0.2 ? h : lerp(h, 4.5, Math.min(1, r / 3)), l = Math.hypot(x - cx, (z - cz) * 1.6) || 1; pos.push(x + (x - cx) / l * f, r === 0 ? h : alvo, z + (z - cz) * 1.6 / l * f); nor.push(0, 1, 0); }));
    for (let r = 0; r < F.length - 1; r++) for (let a = 0; a < P; a++) { const b = (a + 1) % P, A = r * P + a, B = r * P + b, C = A + P, D = B + P; id.push(A, B, C, B, D, C); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(id);
    this.anel = new THREE.Mesh(g, this.material); this.anel.matrixAutoUpdate = false; this.grupo.add(this.anel);
  }
  aplicaQualidade(q) {
    this.lod = q.terreno; const t = this.tex, std = q.padrao, hd = !!q.detalheChao;
    const m = std ? new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, envMapIntensity: 1.2 }) : new THREE.MeshLambertMaterial();
    const u = { tCtl: { value: this.controle }, tG: { value: t.grama }, tF: { value: t.folhas }, tA: { value: t.areia }, tL: { value: t.lama }, tP: { value: t.pedra }, tGn: { value: t.grama_n }, tFn: { value: t.folhas_n }, tLn: { value: t.lama_n }, uSombraTex: U.uSombraTex, uFoco: U.uFoco, uBio: U.uBio, uBio2: U.uBio2, uClima: U.uClima, uLava: U.uLava, uTerra: U.uTerra };
    atmosfera(m, (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = 'uniform float uTerra; varying vec3 vNM;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y += uTerra; vNM = normal;')
        .replace('/*@fim*/', 'nevoaVulcao(vMundo);');
      s.fragmentShader = s.fragmentShader.replace('void main() {', /* glsl */`
        uniform sampler2D tCtl, tG, tF, tA, tL, tP, tGn, tFn, tLn, uSombraTex, uBio, uBio2; uniform vec4 uFoco; uniform float uTerra; varying vec3 vNM;
        vec4 gPeso; float gUmido, gNeve, gPoca, gRocha, gSeixo; vec2 gLuz, gFino; vec3 gEmite;
        ${hd ? GLSL_FINO : ''}
        ${GLSL_TEMPO} ${GLSL_LAVA}
        void main() {`)
        .replace('#include <map_fragment>', /* glsl */`
        if (vMundo.y < -0.3 && uSubmerso < 0.5 && uEspelho < 0.5) { // fundo que a água já escondeu por completo: só a cor da água, sem o resto da conta
          vec3 vf = vMundo - cameraPosition; float uw = -vMundo.y / sqrt(1.0 - (1.0 - vf.y * vf.y / dot(vf, vf)) / 1.777); if (uw * min(uAguaExt.r, min(uAguaExt.g, uAguaExt.b)) > 4.2) {
            gl_FragColor = vec4(mix(uAguaCor, vNevoa.rgb, vNevoa.a), 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            #if defined(OPAQUE) && !defined(TONE_MAPPING)
              gl_FragColor.a = length(vf);
            #endif
            return; } }
        vec2 sp = vMundo.xz; vec2 dx = dFdx(sp), dy = dFdy(sp); vec2 sq = sp; vec3 nM = normalize(vNM); float incl = 1.0 - nM.y;
        ${hd ? '' : 'if (false)'} if (vMundo.y < -0.02 && uSubmerso < 0.5) { vec2 rz = texture2D(uRuido, sp * 0.21 + uTempo * vec2(0.052, 0.034)).rg - texture2D(uRuido, sp.yx * 0.26 - uTempo * vec2(0.041, 0.055)).rg; sp += rz * 0.34 * min(-vMundo.y, 1.4); } /* o fundo treme com a luz desviada pelas ondas */
        vec3 r1 = texture2D(uRuido, sp * 0.0131).rgb, r2 = texture2D(uRuido, sp * 0.093).rgb;
        vec4 w = texture2D(tCtl, UV_ALT(sq)); float cer = clamp(w.a * 2.0 - 1.0, 0.0, 1.0), mng = clamp(1.0 - w.a * 2.0, 0.0, 1.0); w.a = max(0.0, 1.0 - w.r - w.g - w.b);
        w = max(w + (r2.r - 0.5) * 1.15 * w * (1.0 - w) * vec4(1.0, -1.0, 1.0, -1.0) * 2.0, 0.0); w *= w; w /= dot(w, vec4(1.0)) + 1e-4; gPeso = w;
        vec4 bio = texture2D(uBio, UV_BIO(sq)), bi2 = texture2D(uBio2, UV_BIO(sq)); bio = clamp(bio + (r2.r - 0.5) * 0.7 * bio * (1.0 - bio) * 4.0, 0.0, 1.0); bi2 = clamp(bi2 + (r2.g - 0.4) * 0.6 * bi2 * (1.0 - bi2) * 4.0, 0.0, 1.0); float sav = bi2.a, seco = max(max(cer, bio.g), sav), vul = bi2.r, ser = bi2.g;
        vec3 c = vec3(0.0); float amar = uClima.z * (1.0 - vul);
        if (w.r > 0.02) c += w.r * textureGrad(tG, sp * 0.31, dx * 0.31, dy * 0.31).rgb * mix(mix(vec3(1.18, 1.05, 0.72), vec3(0.72, 0.86, 0.70), smoothstep(0.3, 0.7, r1.r)), mix(vec3(1.75, 1.18, 0.58), vec3(1.30, 0.98, 0.55), r1.g), clamp(max(seco, bio.b * 0.7) + amar * (0.45 + 0.4 * r1.b), 0.0, 1.0)) * mix(vec3(1.0), vec3(0.80, 0.96, 0.66), bio.r) * mix(vec3(1.0), vec3(0.88, 0.98, 0.98), ser) * mix(vec3(1.0), mix(vec3(2.05, 1.72, 1.10), vec3(1.55, 1.40, 0.98), r1.b), sav);
        if (w.g > 0.02) c += w.g * textureGrad(tF, sp * 0.36, dx * 0.36, dy * 0.36).rgb * mix(vec3(0.82), vec3(1.10, 0.78, 0.55), cer) * mix(1.0, 0.72, mng) * mix(vec3(1.0), vec3(1.42, 1.34, 1.02), bio.r) * mix(vec3(1.0), vec3(1.05, 0.90, 0.78), ser);
        if (w.b > 0.02) c += w.b * textureGrad(tA, sp * 0.22, dx * 0.22, dy * 0.22).rgb * mix(mix(vec3(0.92, 0.88, 0.80), vec3(1.04, 0.80, 0.58), cer), vec3(1.16, 0.96, 0.76), bio.g) * mix(vec3(1.0), vec3(1.62, 1.82, 2.18), max(bio.b, bio.a) * (1.0 - vul));
        if (w.a > 0.02) c += w.a * textureGrad(tL, sp * 0.24, dx * 0.24, dy * 0.24).rgb * mix(mix(vec3(0.98, 0.95, 0.88), vec3(1.95, 0.92, 0.52), cer), vec3(0.74, 0.75, 0.72), mng) * mix(vec3(1.0), vec3(1.0, 0.84, 0.66), bio.r) * mix(vec3(1.0), vec3(2.05, 1.68, 1.28), bio.g) * mix(vec3(1.0), vec3(2.05, 1.36, 0.86), sav);
        gRocha = 0.0; gEmite = vec3(0.0);
        if (vul > 0.01) { // cinza, areia preta e escória avermelhada
          float l = dot(c, vec3(0.3, 0.6, 0.1)); vec3 cv = mix(vec3(0.42, 0.40, 0.41), vec3(1.05, 0.52, 0.36), smoothstep(0.52, 0.74, r1.g + 0.25 * r2.r) * smoothstep(6.0, 40.0, vMundo.y)) * (l * 0.62 + 0.012); c = mix(c, mix(cv, c * vec3(0.62, 0.70, 0.52), w.r * w.r), vul); }
        float par = bio.a * smoothstep(-16.0, -30.0, vMundo.y); if (vul + ser + sav + par > 0.01) { float alto = smoothstep(4.0, 5.2, vMundo.y - uTerra + (r2.g - 0.5) * 1.6) * sav; /* granito dos outeiros */ gRocha = max(smoothstep(0.17, 0.36, incl + (r2.r - 0.5) * 0.22) * max(max(max(vul * 0.85, ser), sav), par), alto * 0.92);
          if (gRocha > 0.01) { vec3 an = abs(nM); vec2 ul = an.x > an.z ? vMundo.zy : vMundo.xy; vec3 cr = mix(texture2D(tP, ul * vec2(0.13, 0.17)).rgb * mix(1.0, 0.70 + 0.75 * texture2D(tP, ul * vec2(0.031, 0.022)).g * 4.0, par), texture2D(tP, sp * 0.14).rgb, smoothstep(0.62, 0.86, an.y)); float ve = texture2D(uRuido, vec2(vMundo.y * 0.11, (ul.x) * 0.012)).r; cr *= mix(0.72, 1.18, ve); cr = mix(cr * vec3(0.86, 0.84, 0.80), vec3(dot(cr, vec3(0.33))) * mix(vec3(0.40, 0.37, 0.37), vec3(0.78, 0.44, 0.33), smoothstep(0.5, 0.75, r1.g)), vul); cr = mix(cr, cr * mix(vec3(1.42, 1.14, 0.86), vec3(1.20, 1.06, 0.92), r1.b), sav); c = mix(c, cr, gRocha); } }
        c *= mix(0.74, 1.24, r1.r * 0.6 + r2.r * 0.4) * mix(0.9, 1.1, r2.b);
        gFino = vec2(0.0); gSeixo = 0.0; ${hd ? `{ float dc = length(vMundo - cameraPosition), kd = 1.0 - smoothstep(${(q.detalheChao * 0.35).toFixed(1)}, ${q.detalheChao.toFixed(1)}, dc); if (kd > 0.0) { // de perto: grão, folhas e seixos em escala real
          float lf = w.r * lumi(texture2D(tG, sp.yx * 1.37 + 0.31).rgb) * 11.0 + w.g * lumi(texture2D(tF, sp.yx * 1.51 + 0.17).rgb) * 15.0 + w.b * lumi(texture2D(tA, sp.yx * 1.13 + 0.43).rgb) * 3.6 + w.a * lumi(texture2D(tL, sp.yx * 1.23 + 0.29).rgb) * 9.0; c *= mix(1.0, clamp(0.42 + 0.58 * lf, 0.45, 1.75), kd * (1.0 - 0.8 * gRocha));
          float ms = smoothstep(0.50, 0.66, r2.g * 0.6 + r1.r * 0.4) * (w.b * 0.9 + w.a * 0.7) * (1.0 - uClima.y) * kd * smoothstep(9.0, 4.0, dc * 0.45); if (ms > 0.02) { vec4 a = seixos(sp * 4.7, ms), b = seixos(sp.yx * 9.3 + 3.7, ms); vec4 s = a.w > 0.0 ? a : b; if (s.w > 0.0) { c = mix(c, s.w * mix(vec3(0.21, 0.19, 0.16), vec3(0.36, 0.30, 0.23), s.z), 0.88); gFino = s.xy * 0.9; gSeixo = 1.0; } } } }` : ''}
        float yT = vMundo.y - uTerra; if (uTerra > 0.05 && vMundo.y > 0.0 && yT < 0.12) { // leito exposto pela seca: lama rachada
          float ex = smoothstep(0.12, -0.10, yT) * smoothstep(0.02, 0.16, vMundo.y); vec3 cl = texture2D(tL, sp * 0.115).rgb; c = mix(c, cl * mix(vec3(1.85, 1.62, 1.32), vec3(0.7), vul) * mix(0.75, 1.1, r2.r), ex * 0.85 * (1.0 - max(bio.b, bio.a) * 0.8)); }
        gUmido = 1.0 - smoothstep(0.03, 0.30 + 0.34 * (r2.r - 0.35), vMundo.y - 0.34 * mng * r1.g - 0.16 * bio.r * r1.g);
        gUmido = max(gUmido, w.a * smoothstep(0.52, 0.75, r2.r) * 0.85 * smoothstep(1.2, 0.4, vMundo.y) * (1.0 - uClima.z));
        c *= mix(vec3(1.0), vec3(0.60, 0.565, 0.52), gUmido);
        gPoca = 0.0; if (uClima.x > 0.01 && vMundo.y > 0.0) { float mo = uClima.x; gPoca = smoothstep(0.60, 0.42, r2.r * 0.55 + r1.b * 0.45 + incl * 7.0 + (1.0 - mo) * 0.35) * mo * (1.0 - w.b * 0.7) * (1.0 - 0.7 * w.g); c *= mix(vec3(1.0), vec3(0.62, 0.60, 0.57), max(mo * 0.75, gPoca)); gUmido = max(gUmido, max(mo * 0.62, gPoca)); }
        if (vMundo.y < 0.0) c = mix(c, c * mix(vec3(0.78, 0.86, 0.58), vec3(0.92, 0.98, 0.96), max(bio.a, bio.b)), smoothstep(0.0, -1.2, vMundo.y));
        if (bi2.b > 0.02 && vMundo.y < -0.5) { vec3 k1 = texture2D(uRuido, sp * 0.31).rgb, k2 = texture2D(uRuido, sp * 0.047 + 0.4).rgb; float vv = smoothstep(0.44, 0.62, k2.r + 0.22 * (k1.r - 0.5)) * bi2.b; vec3 co = mix(mix(vec3(0.34, 0.13, 0.17), vec3(0.42, 0.24, 0.07), smoothstep(0.35, 0.65, k2.g)), vec3(0.16, 0.24, 0.12), smoothstep(0.45, 0.7, k2.b)); c = mix(c, co * (0.45 + 1.1 * k1.r), vv * 0.88); } // recife: crosta de corais e algas
        gNeve = 0.0; if (uClima.y > 0.004 || ser > 0.4) { gNeve = cobreNeve(r2.r * 0.6 + r1.r * 0.4, nM.y, vMundo.y, ser); c = mix(c, vec3(0.74, 0.80, 0.90) * (0.92 + 0.12 * r2.b), gNeve); }
        if (uClima.w > 0.01) { float cz = clamp(uClima.w * smoothstep(620.0, 120.0, distance(sq, vec2(${VULCAO.x}.0, ${VULCAO.z}.0))) * nM.y * smoothstep(0.0, 0.2, vMundo.y) * (0.75 + 0.5 * r2.r), 0.0, 0.85); c = mix(c, vec3(0.115, 0.108, 0.104), cz); }
        if (vul > 0.05) { vec3 cl = calha(sq); if (cl.x > 0.0) { float n1 = texture2D(uRuido, vec2(cl.z * 0.085, cl.y * 6.0 - uLava.z * 0.55)).r, n2 = texture2D(uRuido, vec2(cl.z * 0.19 + 0.3, cl.y * 13.0 - uLava.z * 0.9)).g, bo = smoothstep(0.0, 0.42, cl.x + (n1 - 0.5) * 0.35); float fr = smoothstep(uLava.x + 0.015, uLava.x - 0.05, cl.y + (n1 - 0.5) * 0.05); c = mix(c, vec3(0.022, 0.019, 0.019) * (0.6 + 1.4 * n1), bo * max(fr, 0.55)); float ver = texture2D(uRuido, vec2(cl.z * 0.040 + 0.6, cl.y * 9.0 - uLava.z * 0.40)).g; float q = bo * fr * uLava.y * clamp(0.98 - uLava.w * 0.85 + 0.75 * (n2 - 0.35) - 0.55 * (1.0 - cl.x) - (0.34 + 0.40 * uLava.w) * smoothstep(0.62, 0.46, n1) - 0.30 * smoothstep(0.42, 0.24, ver), 0.0, 1.10); gEmite += corLava(q); } }
        diffuseColor.rgb = c;
        { vec2 uvS = UV_SOM(sq); vec4 sh = texture2D(uSombraTex, uvS); gLuz = sh.rg;
          float longe = smoothstep(uFoco.w * 0.72, uFoco.w * 0.98, distance(sq, uFoco.xz)); gLuz.x = mix(1.0, gLuz.x, longe);
          ${q.padrao ? 'gLuz.x *= 1.0 - 0.48 * smoothstep(0.57, 0.72, texture2D(uRuido, sq * 0.0017 + uTempo * vec2(0.0016, -0.0007)).r); /* sombra das nuvens que passam */' : ''} }
        `)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.97, 0.52 + 0.25 * r2.b, gUmido * step(0.0, vMundo.y)); roughnessFactor = mix(roughnessFactor, 0.05, gPoca * (1.0 - gNeve)); roughnessFactor = mix(roughnessFactor, 0.55, gNeve);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += gEmite;')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse *= gLuz.x; reflectedLight.directSpecular *= gLuz.x; reflectedLight.indirectDiffuse *= gLuz.y; reflectedLight.indirectSpecular *= gLuz.y * gLuz.y;');
      if (q.relevoNormais) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', /* glsl */`
        { vec2 nn = vec2(0.0); float perto = 1.0 - smoothstep(${q.detalheChao ?? 18}.0, ${(q.detalheChao ?? 18) * 2.6}, length(vMundo - cameraPosition));
          if (perto > 0.0) {
            if (gPeso.r > 0.05) nn += gPeso.r * (textureGrad(tGn, sp * 0.31, dx * 0.31, dy * 0.31).rg * 2.0 - 1.0) * 0.8;
            if (gPeso.g > 0.05) nn += gPeso.g * (textureGrad(tFn, sp * 0.36, dx * 0.36, dy * 0.36).rg * 2.0 - 1.0);
            if (gPeso.a + gPeso.b > 0.05) nn += (gPeso.a * 0.9 + gPeso.b * 0.35) * (textureGrad(tLn, sp * 0.24, dx * 0.24, dy * 0.24).rg * 2.0 - 1.0);
            ${hd ? `{ float kd = 1.0 - smoothstep(${(q.detalheChao * 0.3).toFixed(1)}, ${(q.detalheChao * 0.8).toFixed(1)}, length(vMundo - cameraPosition)); if (kd > 0.0) { nn = gSeixo > 0.5 ? gFino * 1.8 : nn + kd * (gPeso.r * 0.55 * (texture2D(tGn, sp.yx * 1.37 + 0.31).gr * 2.0 - 1.0) + gPeso.g * 0.75 * (texture2D(tFn, sp.yx * 1.51 + 0.17).gr * 2.0 - 1.0) + (gPeso.a * 0.75 + gPeso.b * 0.55) * (texture2D(tLn, sp.yx * 1.23 + 0.29).gr * 2.0 - 1.0)); } }` : ''}
            nn *= perto * (1.0 - 0.6 * gUmido) * (1.0 - gPoca) * (1.0 - 0.75 * gNeve);
            normal = normalize(normal + (viewMatrix * vec4(nn.x, 0.0, -nn.y, 0.0)).xyz);
          } }`);
      if (!hd) s.fragmentShader = s.fragmentShader.replace(/textureGrad\(t(\w+), sp \* ([\d.]+), dx \* [\d.]+, dy \* [\d.]+\)/g, 'texture2D(t$1, sp * $2)').replace('vec2 dx = dFdx(sp), dy = dFdy(sp);', ''); // gradiente explícito é caro em GPUs móveis
    }, 'terreno' + (std ? 1 : 0) + (q.relevoNormais ? 1 : 0) + (q.detalheChao ?? ''));
    this.material?.dispose(); this.material = m; for (const b of [...this.blocos, ...(this.grandes ?? [])]) b.material = m; if (this.anel) this.anel.material = m;
  }
  atualiza(cam) {
    for (const M of this.grandes) { const u = M.userData, d = Math.max(Math.abs(cam.x - u.x), Math.abs(cam.z - u.z)) - LADO * 1.5; M.visible = d > this.lod[1] + 40 && (d < 430 || u.vulcao); const perto = !M.visible && d < 430; for (const b of u.membros) b.visible = perto; }
    for (const b of this.blocos) {
      if (!b.visible) continue; const u = b.userData, d = Math.max(Math.abs(cam.x - u.x), Math.abs(cam.z - u.z)) - LADO / 2, n = d < this.lod[0] ? 0 : d < this.lod[1] ? 1 : 2;
      if (n !== u.nivel) { u.nivel = n; b.geometry = u.geos[n]; }
    }
  }
}
