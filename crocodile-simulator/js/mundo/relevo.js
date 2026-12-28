// Relevo procedural do pantanal: rio sinuoso, lagoas, corixos, brejo, ilhas e pequenas elevações.
// Seis biomas: Pantanal no centro, Cerrado a oeste (chapadas, veredas, terra vermelha), Manguezal a leste (canais de maré),
// Floresta Amazônica ao norte (igapó de água preta), Caatinga ao sul (lajedos, açudes) e Litoral na costa (dunas, praia e mar).
// O nível da água é sempre y = 0. Malha de 1 m cobrindo 810 × 810 m (área jogável: 750 × 750 m).
import { clamp, lerp, suave, ruido, fbm } from '../nucleo/util.js';

export const N = 811, MEIO = 405;
/** conversão de posição do mundo para as texturas de altura/controle (por vértice) e de sombra (por área) */
export const GLSL_UV = `#define UV_ALT(p) (((p) + ${MEIO}.5) / ${N}.0)\n#define UV_SOM(p) (((p) + ${MEIO}.0) / ${2 * MEIO}.0)\n#define UV_BIO(p) (((p) + ${MEIO}.0) / ${2 * MEIO}.0)\n`;
export const altura = new Float32Array(N * N);      // altura do solo (m)
export const margem = new Float32Array(N * N);      // distância com sinal até a água (+ = terra)
export const praia = new Float32Array(N * N);       // 0 barranco lamacento … 1 praia de areia
export const mata = new Float32Array(N * N);        // densidade de floresta 0…1
export const brejo = new Float32Array(N * N);
export const cerrado = new Float32Array(N * N), mangue = new Float32Array(N * N); // peso de cada bioma 0…1 (o resto é Pantanal)
export const amazonia = new Float32Array(N * N), caatinga = new Float32Array(N * N), litoral = new Float32Array(N * N), mar = new Float32Array(N * N);
export const normais = new Float32Array(N * N * 3);

const RIO = [[-520, -30], [-440, 10], [-350, 44], [-290, 92], [-235, 86], [-190, 74], [-146, 40], [-102, 80], [-54, 82], [-36, 28], [-12, -20], [34, -44], [70, -16], [92, 30], [140, 34], [186, -12], [235, -40], [290, -24], [350, -40], [440, -46], [520, -50]];
// rio de água preta da Amazônia e rio raso da Caatinga: [pontos, meia-largura, profundidade]
const RIOS = [[[[-520, -344], [-440, -336], [-380, -318], [-318, -298], [-252, -318], [-184, -344], [-112, -322], [-52, -294], [18, -312], [88, -340], [158, -322], [226, -298], [292, -318], [352, -334], [440, -330], [520, -330]], 8.6, 5.4],
  [[[-520, 306], [-440, 312], [-384, 320], [-318, 300], [-250, 322], [-172, 338], [-102, 314], [-32, 302], [42, 324], [118, 338], [190, 314], [258, 304], [330, 308], [440, 300], [520, 300]], 6.0, 2.9]];
const ALARGA = [[36, -44, 10, 20], [-80, 84, 8.5, 18], [118, 36, 4, 16]];
export const ILHAS = [[37, -45, 11, 6.2, 1.15], [-80, 86, 8.4, 5.4, 0.95], [-103, -72, 6.2, 5.0, 0.8]];
export const LAGOAS = [[-104, -70, 30, 23, 3.4], [84, 96, 25, 19, 2.8], [-34, -122, 16, 13, 2.0], [-128, 134, 13, 11, 1.7],
  [-204, -62, 27, 15, 2.7], [-206, 176, 19, 15, 2.5], [24, -196, 25, 17, 2.9], [-8, 196, 27, 18, 3.0], [204, 34, 33, 25, 3.5], [198, -118, 24, 20, 3.0], [206, 150, 26, 21, 3.1],
  [-206, -276, 28, 19, 3.0], [96, -270, 27, 19, 2.9], [-88, -356, 27, 13, 3.1], [252, -326, 25, 20, 3.4], [-172, 274, 25, 17, 2.7], [82, 276, 27, 18, 2.8], [-336, 348, 19, 13, 2.6], [172, 354, 20, 13, 2.4],
  [296, -204, 21, 15, 2.4], [299, 196, 23, 15, 2.5], [-346, -96, 28, 15, 2.8], [-332, 176, 24, 16, 2.6]];
const CANAIS = [[[-82, -58], [-62, -34], [-44, -14], [-24, 6]], [[84, 80], [90, 62], [84, 46], [88, 26]], [[104, -78], [88, -58], [70, -48], [60, -32]],
  [[-204, -56], [-198, -20], [-206, 16], [-198, 52], [-202, 84]], [[-34, -124], [-10, -150], [8, -176], [22, -190]], [[24, -184], [40, -150], [34, -110], [44, -76], [40, -52]], [[-8, 184], [4, 150], [30, 122], [62, 104]],
  [[186, -14], [196, 8], [202, 28]], [[204, 50], [196, 80], [214, 112], [206, 140]], [[196, -104], [182, -74], [196, -46], [190, -18]], [[232, -36], [226, -76], [212, -110]], [[222, 38], [236, 74], [228, 120], [216, 146]],
  [[24, -206], [12, -238], [32, -268], [18, -304]], [[200, -132], [216, -178], [206, -232], [224, -290]], [[-206, -262], [-190, -226], [-206, -180], [-196, -120], [-204, -76]], [[96, -284], [104, -306], [92, -332]],
  [[-8, 210], [-22, 240], [-4, 272], [-28, 298]], [[206, 166], [222, 206], [210, 250], [236, 298]], [[-172, 286], [-190, 306], [-176, 330]], [[82, 288], [70, 304], [80, 326]],
  [[-226, -64], [-262, -82], [-306, -66], [-330, -92]], [[-218, 182], [-258, 200], [-296, 184], [-316, 176]], [[-336, 186], [-352, 226], [-338, 270], [-350, 306]]];
export const BREJO = [112, -96, 46, 40];
const MORROS = [[-118, 6, 27, 4.6], [36, 62, 30, 4.2], [-40, -72, 25, 3.4], [130, -30, 22, 3.4], [-52, 136, 32, 4.6], [26, -122, 27, 4.0], [140, 72, 26, 4.2], [-150, -130, 30, 4.5],
  [78, -196, 30, 4.6], [-84, -190, 32, 4.4], [96, 186, 32, 4.6], [-92, 200, 30, 4.2],
  [-130, -262, 30, 4.0], [20, -362, 30, 4.4], [172, -368, 28, 4.0], [-300, -362, 32, 4.6], [150, -250, 24, 3.4], [-40, 356, 30, 4.4], [-240, 366, 28, 4.6], [210, 264, 24, 3.6]];
// chapadas do Cerrado: topo plano e encosta íngreme [x, z, raio, altura]
const CHAPADAS = [[-226, -150, 30, 9.5], [-172, -196, 22, 7.0], [-246, 18, 20, 8.0], [-168, 22, 13, 4.6], [-240, 128, 21, 7.5], [-166, 142, 15, 5.0], [-228, 226, 26, 8.5], [-300, -10, 28, 9.0], [-352, 20, 20, 7.0], [-286, -176, 26, 10.0], [-356, -200, 30, 11.0], [-290, 112, 22, 7.5], [-366, 236, 24, 8.5]];
// lajedos da Caatinga: lajes de rocha arredondadas; os maiores são serrotes [x, z, raio, altura]
export const LAJEDOS = [[-290, 262, 20, 3.2], [-120, 258, 17, 2.6], [-60, 270, 13, 2.0], [22, 268, 18, 3.0], [142, 280, 19, 3.2], [-210, 356, 22, 5.5], [-110, 362, 19, 4.6], [64, 362, 26, 10.5], [-292, 372, 26, 9.0], [230, 350, 22, 6.5], [0, 344, 14, 2.6], [-380, 262, 20, 6.0]];

/** linha da costa: x em que a terra acaba, para cada z (a baía dos mangues recua) */
export const costaEm = (z) => { const b = 1 - suave(112, 168, Math.abs(z + 10)); return lerp(334 + 8 * Math.sin(z * 0.013 + 0.6) + 6 * ruido(z * 0.028, 3.3), 252 + 13 * ruido(z * 0.021, 8.8), b); };
const spline = (p, i, t) => { const a = p[Math.max(i - 1, 0)], b = p[i], c = p[i + 1], d = p[Math.min(i + 2, p.length - 1)]; return [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)); };
export const eixoRio = [];

/** `prog(f)` é chamado entre faixas de linhas para a tela de carregamento continuar viva */
export async function geraRelevo(prog) {
  const sdRio = new Float32Array(N * N).fill(60), fundo = new Float32Array(N * N).fill(6), sdCanal = new Float32Array(N * N).fill(60);
  const pincel = (alvo, x, z, w, extra) => {
    const R = w + 34, x0 = Math.max(0, Math.ceil(x + MEIO - R)), x1 = Math.min(N - 1, Math.floor(x + MEIO + R)), z0 = Math.max(0, Math.ceil(z + MEIO - R)), z1 = Math.min(N - 1, Math.floor(z + MEIO + R));
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const ux = i - MEIO - x, uz = j - MEIO - z, d = Math.sqrt(ux * ux + uz * uz) - w, k = j * N + i; if (d < alvo[k]) { alvo[k] = d; if (extra) fundo[k] = extra; } }
  };
  for (let s = 0; s < RIO.length - 1; s++) for (let q = 0; q < 64; q++) {
    const f = q / 64, [x, z] = spline(RIO, s, f); if (q % 4 === 0 && Math.abs(x) < MEIO) eixoRio.push([x, z]);
    if (Math.abs(x) > MEIO + 40 || q % 2) continue;
    let w = 10.5 + 2.6 * Math.sin((s + f) * 2.1) + 2.2 * ruido((s + f) * 1.7, 3.1);
    for (const [ax, az, aw, ar] of ALARGA) w += aw * Math.exp(-((x - ax) ** 2 + (z - az) ** 2) / (ar * ar));
    pincel(sdRio, x, z, w, 6.6 + 1.7 * Math.sin((s + f) * 2.1 + 0.6));
  }
  for (const [P, w0, pr] of RIOS) for (let s = 0; s < P.length - 1; s++) for (let q = 0; q < 56; q += 2) { const f = q / 56, [x, z] = spline(P, s, f); if (Math.abs(x) > MEIO + 40) continue; pincel(sdRio, x, z, w0 * (1 + 0.20 * Math.sin((s + f) * 2.3) + 0.22 * ruido((s + f) * 1.6, w0)), pr * (1 + 0.16 * Math.sin((s + f) * 1.7))); }
  for (const c of CANAIS) for (let s = 0; s < c.length - 1; s++) for (let q = 0; q < 40; q++) { const [x, z] = spline(c, s, q / 40); pincel(sdCanal, x, z, 2.7 + 0.7 * Math.sin(s * 3 + q * 0.2)); }

  // cada faixa de linhas só examina os morros, lagoas e chapadas que a alcançam
  for (let j = 0; j < N; j++) {
    if (prog && j % 45 === 44) await prog(j / N); const z = j - MEIO, perto = (L, f) => L.filter((q) => Math.abs(z - q[1]) < f(q));
    linha(j, z, { sdRio, fundo, sdCanal, mo: perto(MORROS, (q) => 3 * q[2]), ch: perto(CHAPADAS, (q) => 1.7 * q[2]), lj: perto(LAJEDOS, (q) => 1.6 * q[2]), la: perto(LAGOAS, (q) => 5.1 * q[3]), il: perto(ILHAS, (q) => 5.6 * q[3]) });
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = altura[j * N + Math.max(i - 1, 0)], b = altura[j * N + Math.min(i + 1, N - 1)], c = altura[Math.max(j - 1, 0) * N + i], d = altura[Math.min(j + 1, N - 1) * N + i];
    let nx = (a - b) / 2, nz = (c - d) / 2; const l = 1 / Math.sqrt(nx * nx + 1 + nz * nz), k = 3 * (j * N + i); normais[k] = nx * l; normais[k + 1] = l; normais[k + 2] = nz * l;
  }
}
/** perfil da margem: praia suave ou barranco em terra, fundo que desce até a profundidade */
function perf(d, prof, larg, areia) { return d > 0 ? lerp(0.13, 0.052, areia) * d + 0.0065 * d * d + (1 - areia) * 0.62 * suave(0.2, 1.7, d) : -prof * (1 - Math.exp(-Math.pow(-d / larg, 1.75))) - 0.02 * Math.min(-d, 2); }
function linha(j, z, { sdRio, fundo, sdCanal, mo, ch, lj, la, il }) {
  const costa = costaEm(z); for (let i = 0; i < N; i++) {
    const x = i - MEIO, k = j * N + i;
    const nb = fbm(x * 0.045 + 7, z * 0.045 - 3, 3), nf = ruido(x * 0.21, z * 0.21), bx = Math.max(Math.abs(x), Math.abs(z));
    const larg = Math.abs(x) > 85 ? 46 * ruido(5.3, z * 0.0105 - 8) + 17 * ruido(x * 0.03 + 5, z * 0.03 - 8) : 0, onda = Math.abs(z) > 170 ? 30 * ruido(x * 0.012 + 3, z > 0 ? 7.7 : 2.2) + 12 * ruido(x * 0.036, z * 0.036 + 9) : 0;
    const li = suave(258, 286, x + 0.25 * larg + 17 * ruido(z * 0.026, 5.1) + 7 * ruido(x * 0.05, z * 0.05 + 3)), am = suave(-232, -262, z + onda) * (1 - li), ca = suave(234, 264, z + onda) * (1 - li), resto = (1 - am) * (1 - ca), ce = suave(-142, -170, x + larg) * resto, mg_ = suave(154, 178, x + larg) * resto * (1 - li); cerrado[k] = ce; mangue[k] = mg_; amazonia[k] = am; caatinga[k] = ca; litoral[k] = li;
    const serr = nb * 9.5 + nf * 0.8;                                     // recorte orgânico das margens
    const areia = clamp(suave(-0.10, 0.28, fbm(x * 0.022 - 11, z * 0.022 + 5, 2)) + 0.45 * ce + 0.5 * ca + li - 0.8 * am - mg_, 0, 1);
    // terra firme
    let terra = 1.55 + 1.5 * fbm(x * 0.017, z * 0.017, 4) + 0.35 * nb;
    for (let a = 0; a < mo.length; a++) { const m = mo[a], dx = x - m[0], dz = z - m[1], q = (dx * dx + dz * dz) / (m[2] * m[2]); if (q < 9) terra += m[3] * Math.exp(-q) * (0.85 + 0.5 * nb); }
    terra += suave(367, 403, bx) * (4.2 + 4.5 * ruido(x * 0.03 + 40, z * 0.03)) * (1 - mg_) * (1 - li);
    if (ce > 0) { terra += ce * (0.7 + 0.9 * fbm(x * 0.03 - 4, z * 0.03 + 6, 3)); for (let a = 0; a < ch.length; a++) { const m = ch[a], dx = x - m[0], dz = z - m[1], d = Math.sqrt(dx * dx + dz * dz) / m[2] + 0.30 * nb + 0.10 * nf; if (d > 1.16) continue; terra += m[3] * ce * (0.40 * (1 - suave(0.44, 0.76, d)) + 0.60 * (1 - suave(0.76, 1.16, d))); } }
    if (am > 0) { // terra firme ondulada e igapó: mata baixa que alaga perto do rio
      const dr = Math.min(sdRio[k], 60), ig = 1 - suave(10, 34, dr + 14 * nb), alto = 1.5 + 2.1 * fbm(x * 0.019 + 8, z * 0.019, 3), baixo = 0.20 + 0.75 * fbm(x * 0.05 - 6, z * 0.05 + 2, 3) + 0.05 * nf; let q = lerp(alto, baixo, ig); for (let a = 0; a < mo.length; a++) { const m = mo[a]; if (m[1] > -240) continue; const dx = x - m[0], dz = z - m[1], e = (dx * dx + dz * dz) / (m[2] * m[2]); if (e < 9) q += m[3] * 0.7 * Math.exp(-e); } terra = lerp(terra, q + suave(367, 403, bx) * 5, am); }
    if (ca > 0) { // chão pedregoso e seco, com lajes de rocha
      let q = 1.35 + 1.3 * fbm(x * 0.015 + 2, z * 0.015 - 5, 3) + 0.30 * nb; for (let a = 0; a < lj.length; a++) { const m = lj[a], h = m[3], dx = x - m[0], dz = z - m[1], d = Math.sqrt(dx * dx + dz * dz) / m[2] + 0.26 * nb + 0.12 * nf; if (d < 1.12) q += h * (1 - suave(h > 5 ? 0.10 : 0.45, 1.12, d)) * (1 + 0.10 * nf); } terra = lerp(terra, q + suave(367, 403, bx) * 6, ca); }
    let dm = 1e9; if (x > 226) dm = costa - x; // distância até o mar (negativa dentro dele)
    if (li > 0) { // dunas alongadas pelo vento, depois a praia
      const w = z * 0.030 + 1.1 * ruido(x * 0.012, z * 0.012) + 0.010 * x, cr = 1 - Math.abs(((w % 1) + 1) % 1 * 2 - 1), du = Math.pow(cr, 1.5) * (0.55 + 0.75 * suave(-0.35, 0.5, ruido(x * 0.021 + 6, z * 0.016))), q = 0.95 + 5.2 * du * suave(6, 34, dm) * suave(258, 284, x) + 0.25 * nb; terra = lerp(terra, q, li); }
    if (mg_ > 0) { // lamaçal rente à água, cortado por canais de maré
      const cn = Math.abs(ruido(x * 0.0155 + 1.2 * nb, z * 0.0155 + 11)), lama = 0.34 + 0.30 * fbm(x * 0.028 + 1, z * 0.028, 2) + 0.05 * nf - 1.75 * (1 - suave(0.0, 0.165, cn)); terra = lerp(terra, lama, mg_); }
    // corpos d'água: distância com sinal → perfil
    let sd = sdRio[k] + serr, D = fundo[k], perfil = 1e9;
    perfil = perf(sd, D, 7.2, areia);
    for (let a = 0; a < la.length; a++) { const L = la[a], ra = L[2], rb = L[3], ex = (x - L[0]) / ra, ez = (z - L[1]) / rb; if (ex * ex + ez * ez > 26) continue; const e = Math.sqrt(ex * ex + ez * ez), d = (e - 1) * Math.min(ra, rb) + serr * 1.25; if (d < 40) { perfil = Math.min(perfil, perf(d, L[4], 7.5, areia)); sd = Math.min(sd, d); } }
    { const d = sdCanal[k] + serr * 0.25; perfil = Math.min(perfil, perf(d, 1.5, 2.2, areia)); sd = Math.min(sd, d); }
    let h; { const K = 0.5, q = Math.max(K - Math.abs(terra - perfil), 0) / K; h = Math.min(terra, perfil) - q * q * K * 0.25; }
    // brejo: terreno alagadiço com poças rasas
    const eb = Math.sqrt(((x - BREJO[0]) / BREJO[2]) ** 2 + ((z - BREJO[1]) / BREJO[3]) ** 2) + nb * 0.35, mb = 1 - suave(0.72, 1.12, eb);
    brejo[k] = mb;
    if (mb > 0) h = lerp(h, Math.min(h, 0.10 + 1.15 * fbm(x * 0.075 + 3, z * 0.075, 3) - 0.16 * mb), mb);
    // ilhas
    for (let a = 0; a < il.length; a++) { const [ix, iz, ra, rb, alt] = il[a], e = Math.sqrt(((x - ix) / ra) ** 2 + ((z - iz) / rb) ** 2) + nb * 0.55; if (e < 4) { const c = alt * (1 - e * e * 0.95); const K = 0.4, q = Math.max(K - Math.abs(h - c), 0) / K; h = Math.max(h, c) + q * q * K * 0.25; sd = Math.max(sd, (1 - e) * rb); } }
    // microrrelevo
    h += (h > 0 ? 0.10 * suave(0.1, 1.2, h) : 0.22 * suave(0.6, 2.5, -h)) * ruido(x * 0.17 + 9, z * 0.17 - 2) + 0.035 * ruido(x * 0.43, z * 0.43) * suave(0.05, 0.5, Math.abs(h));
    if (mg_ > 0 || (li > 0 && x < 300)) { const es = suave(222, 262, x + 0.6 * larg) * (1 - suave(120, 175, Math.abs(z + 10))) * (1 - suave(268, 300, x)); if (es > 0) { h = lerp(h, Math.min(h, -3.4), es); sd = Math.min(sd, lerp(sd, -9, es)); } } // a leste o mangue se abre para o estuário
    if (dm < 40) { // praia de areia que entra no mar aos poucos
      const dn = dm + 2.2 * nb, q = dn > 0 ? 0.045 * dn + 0.0016 * dn * dn : -6.8 * (1 - Math.exp(dn * 0.021)) - 0.25 * (1 - Math.exp(dn * 0.35)), kk = li > 0 ? Math.max(li, suave(0, -20, dn)) : suave(0, -26, dn); h = lerp(h, Math.min(h, q), kk); if (dn < sd) sd = lerp(sd, dn, kk); mar[k] = suave(9, -3, dn) * kk; }
    altura[k] = Math.max(h, -8);
    margem[k] = sd; praia[k] = areia;
    mata[k] = clamp(suave(-0.16, 0.30, fbm(x * 0.026 + 31, z * 0.026 - 17, 3) + 0.10) * suave(2.5, 9, sd) + suave(371, 389, bx) * suave(1, 5, sd), 0, 1) * (1 - 0.75 * mb) * (1 - 0.72 * ce * suave(6, 14, sd)) * (1 - 0.8 * mg_);
    if (am > 0) mata[k] = lerp(mata[k], clamp(0.80 + 0.55 * fbm(x * 0.03 - 9, z * 0.03 + 4, 2), 0.25, 1) * suave(-0.5, 2.5, sd + 2 * (h > -0.35 ? 1 : 0)), am); if (ca > 0) mata[k] = lerp(mata[k], clamp(0.16 + 0.42 * fbm(x * 0.028 + 3, z * 0.028, 2), 0, 0.5) * suave(3, 10, sd), ca); if (li > 0) mata[k] = lerp(mata[k], clamp(0.30 * suave(300, 268, x) + 0.3 * fbm(x * 0.04, z * 0.04, 2), 0, 0.5) * suave(3, 9, sd), li);
  }
}

const amostra = (m) => (x, z) => {
  const u = clamp(x + MEIO, 0, N - 1.001), v = clamp(z + MEIO, 0, N - 1.001), i = u | 0, j = v | 0, fx = u - i, fz = v - j, k = j * N + i;
  return (m[k] * (1 - fx) + m[k + 1] * fx) * (1 - fz) + (m[k + N] * (1 - fx) + m[k + N + 1] * fx) * fz;
};
/** altura interpolada do solo (m) */
export const alturaEm = amostra(altura);
export const cerradoEm = amostra(cerrado), mangueEm = amostra(mangue), amazoniaEm = amostra(amazonia), caatingaEm = amostra(caatinga), litoralEm = amostra(litoral), marEm = amostra(mar);
/** nome do bioma neste ponto */
export function biomaEm(x, z) { let m = 'Pantanal', p = 0.5; for (const [n, f] of [['Cerrado', cerradoEm], ['Manguezal', mangueEm], ['Floresta Amazônica', amazoniaEm], ['Caatinga', caatingaEm], ['Litoral', litoralEm]]) { const v = f(x, z); if (v > p) { p = v; m = n; } } return m; }
export const margemEm = amostra(margem), praiaEm = amostra(praia), mataEm = amostra(mata), brejoEm = amostra(brejo);
export function normalEm(x, z, alvo, e = 0.45) {
  const nx = alturaEm(x - e, z) - alturaEm(x + e, z), nz = alturaEm(x, z - e) - alturaEm(x, z + e);
  return alvo.set(nx, 2 * e, nz).normalize();
}
