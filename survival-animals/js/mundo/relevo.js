// Relevo procedural do mundo: rios, lagoas, serras, litoral, mar aberto e o vulcão Gargantula.
// Nove biomas: Pantanal no centro, Cerrado a oeste (chapadas, veredas, terra vermelha), Savana no extremo oeste (planície dourada, bebedouros e blocos de granito), Manguezal a leste (canais de maré),
// Floresta Amazônica ao norte (igapó de água preta), Caatinga ao sul (lajedos, açudes), Litoral (dunas, praia, recife e mar aberto),
// Terras de Gargantula (ilha vulcânica a nordeste) e Serra das Araucárias (península fria a sudeste).
// O nível da água é sempre y = 0: na seca é a terra que sobe em relação a ela (TERRA.dy). Malha de 1 m, 1890 × 810 m (área jogável: 1830 × 750 m).
// A leste, a plataforma do litoral termina num paredão em degraus que desce até a planície abissal, a mais de 1.000 m de profundidade.
import { clamp, lerp, suave, ruido, fbm } from '../nucleo/util.js';

export const NX = 1891, NZ = 811, X0 = -675, Z0 = -405, X1 = X0 + NX - 1, Z1 = Z0 + NZ - 1, TAM = NX * NZ;
/** área jogável */
export const LIM = { x0: -645, x1: 1185, z0: -375, z1: 375 };
export const dentroDe = (x, z, f = 0) => x > LIM.x0 + f && x < LIM.x1 - f && z > LIM.z0 + f && z < LIM.z1 - f;
/** quanto o ponto passou da área jogável (positivo = fora) */
export const foraDe = (x, z) => Math.max(LIM.x0 - x, x - LIM.x1, LIM.z0 - z, z - LIM.z1);
/** deslocamento da terra em relação à água: > 0 na seca (rios baixam), < 0 na cheia */
export const TERRA = { dy: 0 };
/** conversão de posição do mundo para as texturas de altura/controle (por vértice) e de sombra (por área) */
export const GLSL_UV = `#define UV_ALT(p) (((p) - vec2(${X0}.0, ${Z0}.0) + 0.5) / vec2(${NX}.0, ${NZ}.0))\n#define UV_SOM(p) (((p) - vec2(${X0}.0, ${Z0}.0)) / vec2(${NX - 1}.0, ${NZ - 1}.0))\n#define UV_BIO(p) UV_SOM(p)\n#define ALT(t, uv) dot(texture2D(t, uv).rg, vec2(1.0))\n`; /* a altura vem em dois canais (grosso + fino): meia precisão não basta a 1.000 m */
const f32 = () => new Float32Array(TAM), u8 = () => new Uint8Array(TAM);
export const altura = f32();      // altura do solo (m)
export const margem = f32();      // distância com sinal até a água (+ = terra)
export const normais = new Float32Array(TAM * 3);
// pesos 0…255: praia (0 barranco lamacento … 1 areia), floresta, brejo e cada bioma (o resto é Pantanal)
export const praia = u8(), mata = u8(), brejo = u8(), cerrado = u8(), mangue = u8(), amazonia = u8(), caatinga = u8(), litoral = u8(), mar = u8(), vulcanico = u8(), serra = u8(), recife = u8(), savana = u8();

/* os três primeiros pontos atravessam a Savana; `OESTE` mantém o desenho antigo do resto do rio */
const OESTE = 3, RIO = [[-800, -8], [-700, -46], [-606, -62], [-520, -30], [-440, 10], [-350, 44], [-290, 92], [-235, 86], [-190, 74], [-146, 40], [-102, 80], [-54, 82], [-36, 28], [-12, -20], [34, -44], [70, -16], [92, 30], [140, 34], [186, -12], [235, -40], [290, -24], [350, -40], [400, -44]];
// rio de água preta da Amazônia e rio raso da Caatinga: [pontos, meia-largura, profundidade]
const RIOS = [[[[-800, -286], [-700, -316], [-606, -300], [-520, -344], [-440, -336], [-380, -318], [-318, -298], [-252, -318], [-184, -344], [-112, -322], [-52, -294], [18, -312], [88, -340], [158, -322], [226, -298], [292, -318], [352, -334], [400, -332]], 8.6, 5.4],
  [[[-800, 296], [-700, 326], [-606, 300], [-520, 306], [-440, 312], [-384, 320], [-318, 300], [-250, 322], [-172, 338], [-102, 314], [-32, 302], [42, 324], [118, 338], [190, 314], [258, 304], [330, 308], [384, 296], [440, 306], [500, 318], [556, 300], [612, 316], [660, 330], [706, 322], [770, 316]], 6.0, 2.9]];
const ALARGA = [[36, -44, 10, 20], [-80, 84, 8.5, 18], [118, 36, 4, 16]];
export const ILHAS = [[37, -45, 11, 6.2, 1.15], [-80, 86, 8.4, 5.4, 0.95], [-103, -72, 6.2, 5.0, 0.8]];
export const LAGOAS = [[-104, -70, 30, 23, 3.4], [84, 96, 25, 19, 2.8], [-34, -122, 16, 13, 2.0], [-128, 134, 13, 11, 1.7],
  [-204, -62, 27, 15, 2.7], [-206, 176, 19, 15, 2.5], [24, -196, 25, 17, 2.9], [-8, 196, 27, 18, 3.0], [204, 34, 33, 25, 3.5], [198, -118, 24, 20, 3.0], [206, 150, 26, 21, 3.1],
  [-206, -276, 28, 19, 3.0], [96, -270, 27, 19, 2.9], [-88, -356, 27, 13, 3.1], [252, -326, 25, 20, 3.4], [-172, 274, 25, 17, 2.7], [82, 276, 27, 18, 2.8], [-336, 348, 19, 13, 2.6], [172, 354, 20, 13, 2.4],
  [296, -204, 21, 15, 2.4], [299, 196, 23, 15, 2.5], [-346, -96, 28, 15, 2.8], [-332, 176, 24, 16, 2.6],
  [592, -74, 20, 15, 3.0], [500, 316, 27, 18, 3.4], [612, 314, 31, 19, 3.6], [430, 340, 16, 12, 2.7],
  [-500, 112, 26, 18, 1.5], [-566, -186, 27, 18, 1.7], [-600, 214, 21, 15, 1.4], [-462, -232, 17, 13, 1.1]];
const CANAIS = [[[-82, -58], [-62, -34], [-44, -14], [-24, 6]], [[84, 80], [90, 62], [84, 46], [88, 26]], [[104, -78], [88, -58], [70, -48], [60, -32]],
  [[-204, -56], [-198, -20], [-206, 16], [-198, 52], [-202, 84]], [[-34, -124], [-10, -150], [8, -176], [22, -190]], [[24, -184], [40, -150], [34, -110], [44, -76], [40, -52]], [[-8, 184], [4, 150], [30, 122], [62, 104]],
  [[186, -14], [196, 8], [202, 28]], [[204, 50], [196, 80], [214, 112], [206, 140]], [[196, -104], [182, -74], [196, -46], [190, -18]], [[232, -36], [226, -76], [212, -110]], [[222, 38], [236, 74], [228, 120], [216, 146]],
  [[24, -206], [12, -238], [32, -268], [18, -304]], [[200, -132], [216, -178], [206, -232], [224, -290]], [[-206, -262], [-190, -226], [-206, -180], [-196, -120], [-204, -76]], [[96, -284], [104, -306], [92, -332]],
  [[-8, 210], [-22, 240], [-4, 272], [-28, 298]], [[206, 166], [222, 206], [210, 250], [236, 298]], [[-172, 286], [-190, 306], [-176, 330]], [[82, 288], [70, 304], [80, 326]],
  [[-226, -64], [-262, -82], [-306, -66], [-330, -92]], [[-218, 182], [-258, 200], [-296, 184], [-316, 176]], [[-336, 186], [-352, 226], [-338, 270], [-350, 306]],
  [[592, -74], [574, -62], [556, -46], [534, -28]], [[430, 336], [436, 320], [440, 306]]];
export const BREJO = [112, -96, 46, 40];
const MORROS = [[-118, 6, 27, 4.6], [36, 62, 30, 4.2], [-40, -72, 25, 3.4], [130, -30, 22, 3.4], [-52, 136, 32, 4.6], [26, -122, 27, 4.0], [140, 72, 26, 4.2], [-150, -130, 30, 4.5],
  [78, -196, 30, 4.6], [-84, -190, 32, 4.4], [96, 186, 32, 4.6], [-92, 200, 30, 4.2],
  [-130, -262, 30, 4.0], [20, -362, 30, 4.4], [172, -368, 28, 4.0], [-300, -362, 32, 4.6], [150, -250, 24, 3.4], [-40, 356, 30, 4.4], [-240, 366, 28, 4.6], [210, 264, 24, 3.6]];
// chapadas do Cerrado: topo plano e encosta íngreme [x, z, raio, altura]
const CHAPADAS = [[-226, -150, 30, 9.5], [-172, -196, 22, 7.0], [-246, 18, 20, 8.0], [-168, 22, 13, 4.6], [-240, 128, 21, 7.5], [-166, 142, 15, 5.0], [-228, 226, 26, 8.5], [-300, -10, 28, 9.0], [-352, 20, 20, 7.0], [-286, -176, 26, 10.0], [-356, -200, 30, 11.0], [-290, 112, 22, 7.5], [-366, 236, 24, 8.5]];
// lajedos da Caatinga: lajes de rocha arredondadas; os maiores são serrotes [x, z, raio, altura]
export const LAJEDOS = [[-290, 262, 20, 3.2], [-120, 258, 17, 2.6], [-60, 270, 13, 2.0], [22, 268, 18, 3.0], [142, 280, 19, 3.2], [-210, 356, 22, 5.5], [-110, 362, 19, 4.6], [64, 362, 26, 10.5], [-292, 372, 26, 9.0], [230, 350, 22, 6.5], [0, 344, 14, 2.6], [-380, 262, 20, 6.0]];

/** blocos de granito da Savana: outeiros arredondados [x, z, raio, altura] */
export const OUTEIROS = [[-470, -118, 15, 4.6], [-614, -122, 18, 6.2], [-626, 118, 14, 4.2], [-452, 256, 15, 5.0], [-548, -262, 14, 4.6], [-612, 318, 16, 5.4], [-436, 26, 12, 3.4]];
/** Pedra do Rei: laje inclinada que sobe de costas para a planície e termina num mirante sobre o Poço dos Leões; `a` = para onde o mirante aponta */
export const PEDRA_REI = { nome: 'Pedra do Rei', x: -536, z: 166, r: 25, h: 8.6, a: Math.atan2(-500 + 536, 112 - 166) };
/** ilha de Gargantula: centro, raio da costa, raio do cone, altura da borda da cratera e raio da boca */
export const VULCAO = { nome: 'Gargantula', x: 700, z: -165, r: 205, cone: 176, alto: 132, boca: 25, fundo: 114, lava: 117.5 };
/** correntes de lava: ângulo na boca, serpenteio, fase e meia-largura */
export const LAVAS = [[2.88, 0.30, 0.6, 5.0], [1.35, 0.34, 2.1, 4.2], [-0.95, 0.30, 4.0, 4.4]];
/** caldeiras velhas na encosta, com o chão plano e a parede de cima quase a pique: [x, z, raio, altura do chão, rumo da saída] */
export const COVIS = [[-2.356, 'Caldeira do Poente'], [-0.035, 'Caldeira do Nascente'], [0.611, 'Caldeira do Sul']].map(([a, nome]) => ({ nome, a, x: 700 + 140 * Math.cos(a), z: -165 + 140 * Math.sin(a), r: 21, y: 12.5 }));
/** dentro de uma caldeira velha? (nada nasce ali) */
export const noCovil = (x, z, m = 4) => x > 560 && COVIS.some((c) => (x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + m) ** 2);
export const anguloLava = (L, d) => L[0] + L[1] * Math.sin(d * 0.030 + L[2]) * suave(14, 60, d) + 0.10 * Math.sin(d * 0.083 + L[2] * 2);
/** ilhotas de coqueiros do arquipélago [x, z, raio, altura] */
export const ILHOTAS = [[468, -18, 17, 3.0], [500, 88, 14, 2.4], [560, 48, 20, 3.8], [610, 112, 12, 2.2], [434, 114, 12, 2.2], [846, 262, 19, 3.6], [786, 312, 13, 2.4]];
/** recifes de coral [x, z, meio-eixo x, meio-eixo z] */
export const RECIFES = [[534, 40, 92, 62], [430, 60, 46, 74], [812, 284, 66, 48]];
/** fossa do Tubarão-amarelo: um poço azul no meio da plataforma */
export const FOSSA = { x: 792, z: 118, rx: 118, rz: 86, prof: 165 };
/** o talude começa em x0 (com reentrâncias) e desce `prof` metros até x1; a fossa abissal corre no meio da planície */
export const ABISMO = { nome: 'Abismo do Amarelo', x0: 872, x1: 1084, prof: 1012, x: 1134, z: 36, rx: 34, rz: 215, fossa: 96 };

/** linha da costa do continente: x em que a terra acaba, para cada z (a baía dos mangues recua) */
export const costaEm = (z) => { const b = 1 - suave(112, 168, Math.abs(z + 10)); return lerp(334 + 8 * Math.sin(z * 0.013 + 0.6) + 6 * ruido(z * 0.028, 3.3), 252 + 13 * ruido(z * 0.021, 8.8), b); };
/** distância com sinal até a costa da Serra das Araucárias (+ = dentro); o recorte fino só é calculado perto da costa */
const costaSerra = (x, z) => { let a = z - 240, b = 694 - x; const f = suave(-95, -40, Math.min(a, b)); if (f > 0) { a -= f * (12 * ruido(x * 0.021 + 7, 4.4) + 5 * ruido(x * 0.07, z * 0.07 + 5)); b += f * (15 * ruido(z * 0.026, 9.1) + 5 * ruido(x * 0.06, z * 0.06)); } return a < 0 && b < 0 ? -Math.sqrt(a * a + b * b) : Math.min(a, b); };
const costaVulcao = (x, z, d) => { const b = VULCAO.r - d; return b < -95 ? b : b + suave(-95, -40, b) * (15 * ruido(x * 0.018 + 4, z * 0.018) + 5 * ruido(x * 0.06, z * 0.06 + 3)); };
const costaIlhotas = (x, z) => { let m = -1e9; for (const q of ILHOTAS) { const dx = x - q[0], dz = z - q[1], b = q[2] - Math.sqrt(dx * dx + dz * dz); if (b > m) m = b; } return m < -34 ? m : m + suave(-34, -12, m) * 3.4 * ruido(x * 0.09, z * 0.09); };
/** máximo suave: as rampas de duas ilhas vizinhas se fundem sem quina */
const junta = (a, b, k = 34) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
const spline = (p, i, t) => { const a = p[Math.max(i - 1, 0)], b = p[i], c = p[i + 1], d = p[Math.min(i + 2, p.length - 1)]; return [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)); };
export const eixoRio = [];
/** correnteza: direção e força da água em cada célula de 6 m (rios correm para o mar) */
export const FLUXO = { C: 6, nx: Math.ceil((NX - 1) / 6), nz: Math.ceil((NZ - 1) / 6), v: null };

/** `prog(f)` é chamado entre faixas de linhas para a tela de carregamento continuar viva */
// O relevo sai sempre igual das mesmas contas. Depois da primeira vez ele fica guardado no aparelho (IndexedDB) e as próximas aberturas
// pulam essa etapa. Sem permissão para guardar, o jogo apenas calcula de novo.
const VERSAO_MAPA = '1.4-a', tudo = () => ({ altura, margem, normais, praia, mata, brejo, cerrado, mangue, amazonia, caatinga, litoral, mar, vulcanico, serra, recife, savana }); let doCache = false;
const banco = () => new Promise((ok, no) => { const r = indexedDB.open('survival-animals', 1); r.onupgradeneeded = () => r.result.createObjectStore('mapa'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); });
async function leCache() {
  const db = await banco(); try { const v = await new Promise((ok, no) => { const q = db.transaction('mapa').objectStore('mapa').get(VERSAO_MAPA); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); if (!v?.fluxo) return false; const T = tudo(); for (const k in T) if (v[k]?.length !== T[k].length) return false; for (const k in T) T[k].set(v[k]); FLUXO.v = v.fluxo; return true; } finally { db.close(); }
}
/** guarda o relevo pronto; chamado com o jogo já aberto, para não atrasar a carga */
export async function guardaRelevo() { if (doCache) return; try { const db = await banco(); await new Promise((ok, no) => { const t = db.transaction('mapa', 'readwrite'), o = t.objectStore('mapa'); o.clear(); o.put({ ...tudo(), fluxo: FLUXO.v }, VERSAO_MAPA); t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }); db.close(); } catch { /* sem espaço ou sem permissão: segue sem guardar */ } }
export async function geraRelevo(prog) {
  try { doCache = await Promise.race([leCache(), new Promise((r) => setTimeout(() => r(false), 2500))]); } catch { doCache = false; } if (doCache) { await prog?.(1); return; }
  const sdRio = f32().fill(60), fundo = f32().fill(6), sdCanal = f32().fill(60), F = FLUXO, fx = new Float32Array(F.nx * F.nz), fz = new Float32Array(F.nx * F.nz), fw = new Float32Array(F.nx * F.nz);
  const pincel = (alvo, x, z, w, extra) => {
    const R = w + 34, x0 = Math.max(0, Math.ceil(x - X0 - R)), x1 = Math.min(NX - 1, Math.floor(x - X0 + R)), z0 = Math.max(0, Math.ceil(z - Z0 - R)), z1 = Math.min(NZ - 1, Math.floor(z - Z0 + R));
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const ux = i + X0 - x, uz = j + Z0 - z, d = Math.sqrt(ux * ux + uz * uz) - w, k = j * NX + i; if (d < alvo[k]) { alvo[k] = d; if (extra) fundo[k] = extra; } }
  };
  const corre = (x, z, dx, dz, w, v) => { // espalha a direção do rio nas células próximas
    const l = Math.hypot(dx, dz) || 1, R = Math.ceil((w + 8) / F.C), ci = Math.floor((x - X0) / F.C), cj = Math.floor((z - Z0) / F.C); for (let j = Math.max(0, cj - R); j <= Math.min(F.nz - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(F.nx - 1, ci + R); i++) { const d = Math.hypot((i + 0.5) * F.C + X0 - x, (j + 0.5) * F.C + Z0 - z), p = suave(w + 6, w * 0.3, d); if (p <= 0) continue; const k = j * F.nx + i; fx[k] += dx / l * p * v; fz[k] += dz / l * p * v; fw[k] += p; }
  };
  const seca = (x) => suave(-372, -436, x); /* 1 na Savana: ali os rios são estreitos e rasos */
  for (let s = 0; s < RIO.length - 1; s++) { let a = spline(RIO, s, 0); const S = s - OESTE; for (let q = 0; q < 64; q++) {
    const f = q / 64, [x, z] = spline(RIO, s, f); if (q % 4 === 0 && x > X0) eixoRio.push([x, z]);
    if (x < X0 - 40 || q % 2) continue;
    let w = 10.5 + 2.6 * Math.sin((S + f) * 2.1) + 2.2 * ruido((S + f) * 1.7, 3.1); const sv = seca(x), vau = Math.exp(-(((x + 566) / 13) ** 2)); w *= 1 - 0.32 * sv;
    for (const [ax, az, aw, ar] of ALARGA) w += aw * Math.exp(-((x - ax) ** 2 + (z - az) ** 2) / (ar * ar));
    pincel(sdRio, x, z, w, (6.6 + 1.7 * Math.sin((S + f) * 2.1 + 0.6)) * (1 - 0.52 * sv) * (1 - 0.86 * vau)); if (q % 8 === 0) { const b = spline(RIO, s, Math.min(1, f + 0.06)); corre(x, z, b[0] - x, b[1] - z, w, 0.55 * 12 / w); } a = [x, z];
  } }
  for (const [P, w0, pr] of RIOS) for (let s = 0; s < P.length - 1; s++) for (let q = 0; q < 56; q += 2) { const f = q / 56, [x, z] = spline(P, s, f), S = s - OESTE, sv = seca(x); if (x < X0 - 40) continue; const w = w0 * (1 + 0.20 * Math.sin((S + f) * 2.3) + 0.22 * ruido((S + f) * 1.6, w0)) * (1 - 0.42 * sv); pincel(sdRio, x, z, w, pr * (1 + 0.16 * Math.sin((S + f) * 1.7)) * (1 - 0.66 * sv)); if (q % 8 === 0) { const b = spline(P, s, Math.min(1, f + 0.06)); corre(x, z, b[0] - x, b[1] - z, w, 0.48); } }
  for (const c of CANAIS) for (let s = 0; s < c.length - 1; s++) for (let q = 0; q < 40; q++) { const [x, z] = spline(c, s, q / 40); pincel(sdCanal, x, z, 2.7 + 0.7 * Math.sin(s * 3 + q * 0.2)); }
  F.v = new Float32Array(F.nx * F.nz * 2); for (let k = 0; k < fw.length; k++) if (fw[k] > 0.02) { const n = Math.max(1, fw[k]); F.v[2 * k] = fx[k] / n; F.v[2 * k + 1] = fz[k] / n; }

  // cada faixa de linhas só examina os morros, lagoas e chapadas que a alcançam
  for (let j = 0; j < NZ; j++) {
    if (prog && j % 45 === 44) await prog(j / NZ); const z = j + Z0, perto = (L, f) => L.filter((q) => Math.abs(z - q[1]) < f(q));
    linha(j, z, { sdRio, fundo, sdCanal, mo: perto(MORROS, (q) => 3 * q[2]), ch: perto(CHAPADAS, (q) => 1.7 * q[2]), lj: perto(LAJEDOS, (q) => 1.6 * q[2]), la: perto(LAGOAS, (q) => 5.1 * q[3]), il: perto(ILHAS, (q) => 5.6 * q[3]), ot: perto(OUTEIROS, (q) => 1.5 * q[2]) });
  }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const a = altura[j * NX + Math.max(i - 1, 0)], b = altura[j * NX + Math.min(i + 1, NX - 1)], c = altura[Math.max(j - 1, 0) * NX + i], d = altura[Math.min(j + 1, NZ - 1) * NX + i];
    let nx = (a - b) / 2, nz = (c - d) / 2; const l = 1 / Math.sqrt(nx * nx + 1 + nz * nz), k = 3 * (j * NX + i); normais[k] = nx * l; normais[k + 1] = l; normais[k + 2] = nz * l;
  }
}
/** perfil da margem: praia suave ou barranco em terra, fundo que desce até a profundidade */
function perf(d, prof, larg, areia) { return d > 0 ? lerp(0.13, 0.052, areia) * d + 0.0065 * d * d + (1 - areia) * 0.62 * suave(0.2, 1.7, d) : -prof * (1 - Math.exp(-Math.pow(-d / larg, 1.75))) - 0.02 * Math.min(-d, 2); }
/** praia em terra (d > 0) e fundo do mar, que desce devagar, forma a plataforma e cai na fossa (d < 0) */
function fundoMar(d, x, z) { if (d > 0) return 0.045 * d + 0.0016 * d * d + (d > 22 ? (d - 22) * (d - 22) * 0.06 : 0); let h = -6.8 * (1 - Math.exp(d * 0.021)) - 0.25 * (1 - Math.exp(d * 0.35)); if (d < -40) { h -= 27 * suave(-40, -190, d); const ex = (x - FOSSA.x) / FOSSA.rx, ez = (z - FOSSA.z) / FOSSA.rz, e = ex * ex + ez * ez; if (e < 4) h -= FOSSA.prof * (0.35 * Math.exp(-e * 1.5) + 0.65 * suave(0.95, 0.28, e + 0.16 * ruido(x * 0.05, z * 0.05))) * suave(-45, -95, d); } return h; }
/** paredão do talude: degraus, cânions e, embaixo, a planície abissal com a fossa */
function talude(h, d, x, z, beira) {
  const A = ABISMO, t = clamp((x - beira - 9 * ruido(x * 0.045, z * 0.045)) / (A.x1 - A.x0), 0, 1); if (t <= 0) return h; const k = suave(-36, -105, d), meio = 4 * t * (1 - t), c = 1 - Math.abs(ruido(z * 0.017 + 3, x * 0.004)) * 2.1;
  const q = clamp(Math.pow(t, 1.18) + 0.030 * Math.sin(t * 31.4 + 1.3 * ruido(z * 0.02, 9)) * suave(0, 0.08, t) * suave(1, 0.92, t), 0, 1.02); let g = h - A.prof * q - meio * (46 * Math.max(0, c) - 26 * fbm(x * 0.028 + 6, z * 0.028, 3)) + suave(0.02, 0.2, t) * (3.4 * ruido(x * 0.09, z * 0.09 + 5) + 1.2 * ruido(x * 0.27 + 2, z * 0.27));
  if (t > 0.9) { const ex = (x - A.x - 14 * ruido(z * 0.012, 4)) / A.rx, ez = (z - A.z) / A.rz, e = ex * ex + ez * ez; g -= A.fossa * Math.exp(-e * 1.5) * suave(0.9, 1, t); g += 7 * fbm(x * 0.021 + 1, z * 0.021 + 8, 3) * suave(0.9, 1, t); } return lerp(h, g, k);
}
function cone(x, z, d, dv) { // encosta côncava com ravinas, cratera e calhas por onde a lava desce
  const V = VULCAO, q0 = clamp((V.cone - d) / (V.cone - V.boca), 0, 1), q = q0 * q0 * 1.12 / (q0 + 0.12), a = Math.atan2(z - V.z, x - V.x), rav = 1 - Math.abs(ruido(Math.cos(a) * 4.2 + 9, Math.sin(a) * 4.2)) * 1.7, meio = q * (1 - q) * 4; let h = 0.050 * dv + 0.0006 * dv * dv + (V.alto - 28) * (Math.exp(0.92 * q) - 1) / 1.5093;
  h += meio * (7 * fbm(x * 0.022 + 3, z * 0.022, 3) - 4.2 * clamp(rav, 0, 1)) + 1.6 * fbm(x * 0.07, z * 0.07 + 8, 2) * suave(4, 30, dv);
  h += suave(26, 44, dv) * suave(0.32, 0.05, q) * 1.5 * (1 - Math.abs(ruido(x * 0.05 + 2, z * 0.05)) * 2.2) ; /* campos de lava antiga, em cordões */
  if (d < V.boca + 6) { const c = d / V.boca + 0.10 * ruido(x * 0.12, z * 0.12); h = lerp(h, V.alto + 2.5 * ruido(x * 0.10 + 5, z * 0.10), suave(1.24, 0.98, c)); h = lerp(h, V.fundo + 1.5 * ruido(x * 0.2, z * 0.2), 1 - suave(0.52, 1.0, c)); }
  if (d > 16) for (const L of LAVAS) { let u = a - anguloLava(L, d); u = Math.atan2(Math.sin(u), Math.cos(u)); const lat = Math.abs(u * d), w = L[3] * (0.75 + 0.55 * d / V.r); if (lat < w * 2.6) h -= (0.6 + 1.5 * suave(20, 60, d)) * Math.exp(-((lat / w) ** 2) * 1.5) * suave(6, 26, dv); }
  if (d > 100 && d < 186) for (const c of COVIS) { const dx = x - c.x, dz = z - c.z, r2 = dx * dx + dz * dz; if (r2 > 2100) continue; const r = Math.sqrt(r2), fora = (dx * Math.cos(c.a) + dz * Math.sin(c.a)) / Math.max(r, 1), bor = c.r + 2.6 * ruido(x * 0.09 + 3, z * 0.09), t = 1 - suave(bor, bor + lerp(8, 21, suave(-0.1, 0.7, fora)), r); h = lerp(h, c.y + 0.55 * fbm(x * 0.06 + 2, z * 0.06, 2) + 0.12 * Math.max(0, r - 12) * (1 - suave(-0.3, 0.3, fora)) - 1.6 * suave(8, 24, r) * suave(0.3, 0.9, fora), t); }
  return h;
}
const LAGOS_SERRA = LAGOAS.filter((l) => l[0] > 380 && l[1] > 200);
function linha(j, z, { sdRio, fundo, sdCanal, mo, ch, lj, la, il, ot }) {
  const costa = costaEm(z), beira = ABISMO.x0 + 30 * ruido(z * 0.0105, 5.5) + 10 * ruido(z * 0.034, 2.7); for (let i = 0; i < NX; i++) {
    const x = i + X0, k = j * NX + i; let vu = 0, se = 0, dv = -1e9, ds = -1e9, di = -1e9, dV = 1e9, rf = 0;
    if (x > 296) { // mar, ilhas e península
      { const vx = x - VULCAO.x, vz = z - VULCAO.z, d2 = vx * vx + vz * vz; if (d2 < 176400) { dV = Math.sqrt(d2); dv = costaVulcao(x, z, dV); vu = suave(-14, 4, dv); } }
      ds = costaSerra(x, z); if (ds > -8) se = suave(-6, 8, ds) * suave(302, 346, x + 13 * ruido(z * 0.03, 2.2) + 7 * ruido(x * 0.05 + 9, z * 0.05)); di = costaIlhotas(x, z);
      for (const q of RECIFES) { const ex = (x - q[0]) / q[2], ez = (z - q[1]) / q[3], e = Math.sqrt(ex * ex + ez * ez); if (e < 1.35) rf = Math.max(rf, suave(1.05, 0.62, e + 0.42 * fbm(x * 0.022 + 5, z * 0.022, 2))); }
      let m = Math.max(costa - x, dv, ds, di); if (x > 356 && m < -16) { m = Math.min(junta(junta(costa - x, dv), junta(ds, di)), -14); // só água: caminho curto
        let h = fundoMar(m, x, z) + 0.55 * ruido(x * 0.021 + 3, z * 0.021) + 0.10 * ruido(x * 0.13, z * 0.13); if (rf > 0) h = lerp(h, Math.max(h, -3.0 - 1.1 * ruido(x * 0.035, z * 0.035) + 1.25 * Math.max(0, ruido(x * 0.17 + 4, z * 0.17)) + 0.4 * ruido(x * 0.4, z * 0.4)), rf); if (x > 830) h = talude(h, m, x, z, beira); altura[k] = Math.max(Math.min(h, -1.1), -1240); margem[k] = m; praia[k] = 255; litoral[k] = mar[k] = 255; recife[k] = rf * 255; if (rf > 0) mata[k] = 0; continue; }
    }
    const nb = fbm(x * 0.045 + 7, z * 0.045 - 3, 3), nf = ruido(x * 0.21, z * 0.21), borda = 375 + foraDe(x, z);
    const larg = Math.abs(x) > 85 ? 46 * ruido(5.3, z * 0.0105 - 8) + 17 * ruido(x * 0.03 + 5, z * 0.03 - 8) : 0, onda = Math.abs(z) > 170 ? 30 * ruido(x * 0.012 + 3, z > 0 ? 7.7 : 2.2) + 12 * ruido(x * 0.036, z * 0.036 + 9) : 0;
    const l0 = suave(258, 286, x + 0.25 * larg + 17 * ruido(z * 0.026, 5.1) + 7 * ruido(x * 0.05, z * 0.05 + 3)), li = l0 * (1 - se) * (1 - vu), sv = x > -340 ? 0 : suave(-388, -418, x + 24 * ruido(z * 0.013, 21.3) + 9 * ruido(x * 0.045, z * 0.045 + 3)), am = suave(-232, -262, z + onda) * (1 - l0) * (1 - sv), ca = suave(234, 264, z + onda) * (1 - l0) * (1 - sv), resto = (1 - am) * (1 - ca) * (1 - sv), ce = suave(-142, -170, x + larg) * resto, mg_ = suave(154, 178, x + larg) * resto * (1 - l0); savana[k] = sv * 255; cerrado[k] = ce * 255; mangue[k] = mg_ * 255; amazonia[k] = am * 255; caatinga[k] = ca * 255; litoral[k] = li * 255; vulcanico[k] = vu * 255; serra[k] = se * 255; recife[k] = rf * 255;
    const serr = nb * 9.5 + nf * 0.8;                                     // recorte orgânico das margens
    const areia = clamp(suave(-0.10, 0.28, fbm(x * 0.022 - 11, z * 0.022 + 5, 2)) + 0.45 * ce + 0.42 * sv + 0.5 * ca + li + vu - 0.8 * am - mg_ - 0.25 * se, 0, 1);
    // terra firme
    let terra = 1.55 + 1.5 * fbm(x * 0.017, z * 0.017, 4) + 0.35 * nb;
    for (let a = 0; a < mo.length; a++) { const m = mo[a], dx = x - m[0], dz = z - m[1], q = (dx * dx + dz * dz) / (m[2] * m[2]); if (q < 9) terra += m[3] * Math.exp(-q) * (0.85 + 0.5 * nb); }
    terra += suave(367, 403, borda) * (4.2 + 4.5 * ruido(x * 0.03 + 40, z * 0.03)) * (1 - mg_) * (1 - li) * (1 - vu);
    if (ce > 0) { terra += ce * (0.7 + 0.9 * fbm(x * 0.03 - 4, z * 0.03 + 6, 3)); for (let a = 0; a < ch.length; a++) { const m = ch[a], dx = x - m[0], dz = z - m[1], d = Math.sqrt(dx * dx + dz * dz) / m[2] + 0.30 * nb + 0.10 * nf; if (d > 1.16) continue; terra += m[3] * ce * (0.40 * (1 - suave(0.44, 0.76, d)) + 0.60 * (1 - suave(0.76, 1.16, d))); } }
    if (am > 0) { // terra firme ondulada e igapó: mata baixa que alaga perto do rio
      const dr = Math.min(sdRio[k], 60), ig = 1 - suave(10, 34, dr + 14 * nb), alto = 1.5 + 2.1 * fbm(x * 0.019 + 8, z * 0.019, 3), baixo = 0.20 + 0.75 * fbm(x * 0.05 - 6, z * 0.05 + 2, 3) + 0.05 * nf; let q = lerp(alto, baixo, ig); for (let a = 0; a < mo.length; a++) { const m = mo[a]; if (m[1] > -240) continue; const dx = x - m[0], dz = z - m[1], e = (dx * dx + dz * dz) / (m[2] * m[2]); if (e < 9) q += m[3] * 0.7 * Math.exp(-e); } terra = lerp(terra, q + suave(367, 403, borda) * 5, am); }
    if (ca > 0) { // chão pedregoso e seco, com lajes de rocha
      let q = 1.35 + 1.3 * fbm(x * 0.015 + 2, z * 0.015 - 5, 3) + 0.30 * nb; for (let a = 0; a < lj.length; a++) { const m = lj[a], h = m[3], dx = x - m[0], dz = z - m[1], d = Math.sqrt(dx * dx + dz * dz) / m[2] + 0.26 * nb + 0.12 * nf; if (d < 1.12) q += h * (1 - suave(h > 5 ? 0.10 : 0.45, 1.12, d)) * (1 + 0.10 * nf); } terra = lerp(terra, q + suave(367, 403, borda) * 6, ca); }
    if (sv > 0) { // planície ondulada, outeiros de granito e a Pedra do Rei
      let q = 1.75 + 1.35 * fbm(x * 0.0105 + 14, z * 0.0105 - 3, 3) + 0.16 * nb; for (let a = 0; a < ot.length; a++) { const m = ot[a], dx = x - m[0], dz = z - m[1], d = Math.sqrt(dx * dx + dz * dz) / m[2] + 0.22 * nb + 0.10 * nf; if (d < 1.1) q += m[3] * (1 - suave(0.28, 1.1, d)) * (1 + 0.12 * nf); }
      { const P = PEDRA_REI, dx = x - P.x, dz = z - P.z; if (dx * dx + dz * dz < P.r * P.r * 2.2) { const u = (dx * Math.sin(P.a) + dz * Math.cos(P.a)) / P.r, l = Math.abs(dx * Math.cos(P.a) - dz * Math.sin(P.a)) / P.r + 0.34 * ruido(x * 0.085 + 5, z * 0.085) + 0.10 * ruido(x * 0.27, z * 0.27 + 4), w = lerp(0.60, 0.36, suave(-1, 0.6, u)), uu = u + 0.26 * ruido(x * 0.10, z * 0.10 + 9) + 0.07 * ruido(x * 0.31 + 2, z * 0.31), ram = suave(-1.18, 0.42, u); q += P.h * (ram + 0.05 * ram * Math.sin(ram * 19)) * (0.62 * (1 - suave(0.72, 0.86, uu)) + 0.38 * (1 - suave(0.80, 1.04, uu))) * (0.6 * (1 - suave(w, w + 0.12, l)) + 0.4 * (1 - suave(w + 0.08, w + 0.42, l))) + 0.5 * ram * ruido(x * 0.19 + 3, z * 0.19) * (1 - suave(0.7, 1, Math.max(uu, l))); } }
      terra = lerp(terra, q + suave(367, 403, borda) * (3.4 + 3.6 * ruido(x * 0.03 + 40, z * 0.03)), sv); }
    let dm = 1e9; if (x > 226) dm = Math.max(costa - x, dv, ds, di); // distância até o mar (negativa dentro dele)
    if (li > 0) { // dunas alongadas pelo vento, depois a praia
      const w = z * 0.030 + 1.1 * ruido(x * 0.012, z * 0.012) + 0.010 * x, cr = 1 - Math.abs(((w % 1) + 1) % 1 * 2 - 1), du = Math.pow(cr, 1.5) * (0.55 + 0.75 * suave(-0.35, 0.5, ruido(x * 0.021 + 6, z * 0.016))), q = di > -20 ? 0.5 + 3.4 * (1 - Math.exp(-Math.max(0, di) / 9)) + 0.3 * nb : 0.95 + 5.2 * du * suave(6, 34, dm) * suave(258, 284, x) + 0.25 * nb; terra = lerp(terra, q, li); }
    if (se > 0) { // coxilhas e serras frias; o vale do rio e a beira dos lagos ficam baixos
      const n1 = fbm(x * 0.0125 + 21, z * 0.0125 + 3, 3) * 0.5 + 0.5, n2 = fbm(x * 0.034 - 3, z * 0.034 + 12, 3); let sa = sdRio[k]; for (const L of LAGOS_SERRA) { const ex = (x - L[0]) / L[2], ez = (z - L[1]) / L[3]; sa = Math.min(sa, (Math.sqrt(ex * ex + ez * ez) - 1) * Math.min(L[2], L[3])); }
      const vale = 1 - Math.exp(-((Math.max(0, sa - 1 + 5 * nb) / 15) ** 2)), q = 1.5 + 0.5 * nb + vale * (3.0 + 34 * Math.pow(clamp(n1 * 1.08, 0, 1), 1.9) + 5.0 * n2) * suave(0, 34, ds) + suave(4, 13, ds + 5 * nf) * 2.6 * suave(-0.1, 0.25, ruido(x * 0.019 + 3, z * 0.019 + 1.7)); terra = lerp(terra, q + suave(367, 403, borda) * 9, se); }
    if (vu > 0) terra = lerp(terra, cone(x, z, dV, dv), vu);
    if (mg_ > 0) { // lamaçal rente à água, cortado por canais de maré
      const cn = Math.abs(ruido(x * 0.0155 + 1.2 * nb, z * 0.0155 + 11)), lama = 0.34 + 0.30 * fbm(x * 0.028 + 1, z * 0.028, 2) + 0.05 * nf - 1.75 * (1 - suave(0.0, 0.165, cn)); terra = lerp(terra, lama, mg_); }
    // corpos d'água: distância com sinal → perfil
    let sd = sdRio[k] + serr, D = fundo[k], perfil = 1e9;
    perfil = perf(sd, D, 7.2, areia) + (sd > 44 ? 400 : sd > 26 ? (sd - 26) * 1.5 : 0) + (se > 0 && sd > 5 ? (sd - 5) * 2 * se : 0);
    for (let a = 0; a < la.length; a++) { const L = la[a], ra = L[2], rb = L[3], ex = (x - L[0]) / ra, ez = (z - L[1]) / rb; if (ex * ex + ez * ez > 26) continue; const e = Math.sqrt(ex * ex + ez * ez), d = (e - 1) * Math.min(ra, rb) + serr * 1.25; if (d < 60) { perfil = Math.min(perfil, perf(d, L[4], 7.5, areia) + (d > 24 ? (d - 24) * 3 : 0) + (se > 0 && d > 5 ? (d - 5) * 2 * se : 0)); sd = Math.min(sd, d); } }
    { const d = sdCanal[k] + serr * 0.25; perfil = Math.min(perfil, perf(d, 1.5, 2.2, areia) + (d > 20 ? (d - 20) * 6 : 0)); sd = Math.min(sd, d); }
    let h; { const K = 0.5, q = Math.max(K - Math.abs(terra - perfil), 0) / K; h = Math.min(terra, perfil) - q * q * K * 0.25; }
    // brejo: terreno alagadiço com poças rasas
    const eb = Math.sqrt(((x - BREJO[0]) / BREJO[2]) ** 2 + ((z - BREJO[1]) / BREJO[3]) ** 2) + nb * 0.35, mb = 1 - suave(0.72, 1.12, eb);
    brejo[k] = mb * 255;
    if (mb > 0) h = lerp(h, Math.min(h, 0.10 + 1.15 * fbm(x * 0.075 + 3, z * 0.075, 3) - 0.16 * mb), mb);
    // ilhas
    for (let a = 0; a < il.length; a++) { const [ix, iz, ra, rb, alt] = il[a], e = Math.sqrt(((x - ix) / ra) ** 2 + ((z - iz) / rb) ** 2) + nb * 0.55; if (e < 4) { const c = alt * (1 - e * e * 0.95); const K = 0.4, q = Math.max(K - Math.abs(h - c), 0) / K; h = Math.max(h, c) + q * q * K * 0.25; sd = Math.max(sd, (1 - e) * rb); } }
    // microrrelevo
    h += (h > 0 ? 0.10 * suave(0.1, 1.2, h) : 0.22 * suave(0.6, 2.5, -h)) * ruido(x * 0.17 + 9, z * 0.17 - 2) + 0.035 * ruido(x * 0.43, z * 0.43) * suave(0.05, 0.5, Math.abs(h));
    if (mg_ > 0 || (li > 0 && x < 300)) { const es = suave(222, 262, x + 0.6 * larg) * (1 - suave(120, 175, Math.abs(z + 10))) * (1 - suave(268, 300, x)); if (es > 0) { h = lerp(h, Math.min(h, -3.4), es); sd = Math.min(sd, lerp(sd, -9, es)); } } // a leste o mangue se abre para o estuário
    let mr = 0; if (dm < 40) { // praia que entra no mar aos poucos; na serra há trechos de falésia
      const dn = dm + 2.2 * nb, fal = se * suave(-0.14, 0.24, ruido(x * 0.019 + 3, z * 0.019 + 1.7)), q = dn > 0 && fal > 0 ? lerp(fundoMar(dn, x, z), 0.55 * dn + 0.05 * dn * dn, fal) : fundoMar(dn, x, z), kk = li + se + vu > 0 ? Math.max(li, se, vu, suave(0, -20, dn)) : suave(0, -26, dn); h = lerp(h, Math.min(h, q), kk); if (dn < sd) sd = lerp(sd, dn, kk); mr = suave(9, -3, dn) * kk; mar[k] = mr * 255; }
    if (x > 830 && dm < 0) h = talude(h, dm, x, z, beira); altura[k] = Math.max(h, -1240);
    margem[k] = sd; praia[k] = areia * 255;
    let mt = clamp(suave(-0.16, 0.30, fbm(x * 0.026 + 31, z * 0.026 - 17, 3) + 0.10) * suave(2.5, 9, sd) + suave(371, 389, borda) * suave(1, 5, sd), 0, 1) * (1 - 0.75 * mb) * (1 - 0.72 * ce * suave(6, 14, sd)) * (1 - 0.8 * mg_);
    if (am > 0) mt = lerp(mt, clamp(0.80 + 0.55 * fbm(x * 0.03 - 9, z * 0.03 + 4, 2), 0.25, 1) * suave(-0.5, 2.5, sd + 2 * (h > -0.35 ? 1 : 0)), am); if (ca > 0) mt = lerp(mt, clamp(0.16 + 0.42 * fbm(x * 0.028 + 3, z * 0.028, 2), 0, 0.5) * suave(3, 10, sd), ca); if (li > 0) mt = lerp(mt, clamp(0.30 * suave(300, 268, x) + (di > 0 ? 0.35 : 0) + 0.3 * fbm(x * 0.04, z * 0.04, 2), 0, 0.5) * suave(3, 9, sd), li);
    if (sv > 0) mt = lerp(mt, clamp(0.10 + 0.34 * fbm(x * 0.024 + 60, z * 0.024 - 8, 2) + 0.35 * suave(9, 3, sd), 0, 0.42) * suave(1.5, 5, sd), sv);
    if (se > 0) mt = lerp(mt, clamp(0.44 + 0.95 * fbm(x * 0.021 + 2, z * 0.021 - 6, 3), 0, 1) * suave(3, 10, sd), se); if (vu > 0) mt = lerp(mt, clamp(0.10 + 0.5 * fbm(x * 0.03, z * 0.03 + 6, 2), 0, 0.35) * suave(5, 16, sd) * suave(60, 34, dv), vu); mata[k] = mt * 255;
  }
}

const amostra = (m, f = 1) => (x, z) => {
  const u = clamp(x - X0, 0, NX - 1.001), v = clamp(z - Z0, 0, NZ - 1.001), i = u | 0, j = v | 0, fx = u - i, fz = v - j, k = j * NX + i;
  return ((m[k] * (1 - fx) + m[k + 1] * fx) * (1 - fz) + (m[k + NX] * (1 - fx) + m[k + NX + 1] * fx) * fz) * f;
};
const P8 = 1 / 255, crua = amostra(altura);
/** altura interpolada do solo em relação à água (m) */
export const alturaEm = (x, z) => crua(x, z) + TERRA.dy;
export const cerradoEm = amostra(cerrado, P8), mangueEm = amostra(mangue, P8), amazoniaEm = amostra(amazonia, P8), caatingaEm = amostra(caatinga, P8), litoralEm = amostra(litoral, P8), marEm = amostra(mar, P8), vulcanicoEm = amostra(vulcanico, P8), serraEm = amostra(serra, P8), recifeEm = amostra(recife, P8), savanaEm = amostra(savana, P8);
const BIO = [['Savana', savanaEm], ['Cerrado', cerradoEm], ['Manguezal', mangueEm], ['Floresta Amazônica', amazoniaEm], ['Caatinga', caatingaEm], ['Litoral', litoralEm], ['Terras de Gargantula', vulcanicoEm], ['Serra das Araucárias', serraEm]];
export const BIOMAS = ['Pantanal', ...BIO.map((b) => b[0])];
/** nome do bioma neste ponto */
export function biomaEm(x, z) { let m = 'Pantanal', p = 0.5; for (const [n, f] of BIO) { const v = f(x, z); if (v > p) { p = v; m = n; } } return m; }
export const margemEm = amostra(margem), praiaEm = amostra(praia, P8), mataEm = amostra(mata, P8), brejoEm = amostra(brejo, P8);
export function normalEm(x, z, alvo, e = 0.45) {
  const nx = alturaEm(x - e, z) - alturaEm(x + e, z), nz = alturaEm(x, z - e) - alturaEm(x, z + e);
  return alvo.set(nx, 2 * e, nz).normalize();
}
/** correnteza no ponto (m/s) */
export function fluxoEm(x, z, o) { const F = FLUXO, u = clamp((x - X0) / F.C - 0.5, 0, F.nx - 1.001), v = clamp((z - Z0) / F.C - 0.5, 0, F.nz - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = 2 * (j * F.nx + i), V = F.v, m = 2 * F.nx, w = [(1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b]; o.x = V[k] * w[0] + V[k + 2] * w[1] + V[k + m] * w[2] + V[k + m + 2] * w[3]; o.z = V[k + 1] * w[0] + V[k + 3] * w[1] + V[k + m + 1] * w[2] + V[k + m + 3] * w[3]; return o; }
/** prende uma posição à área jogável */
export function prende(e) { e.x = clamp(e.x, LIM.x0, LIM.x1); e.z = clamp(e.z, LIM.z0, LIM.z1); return e; }
