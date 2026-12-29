// Física da superfície: ondas do mar com a relação de dispersão da água (ω² = g·k), que crescem com o vento, ficam menores no raso
// e quebram na praia. A mesma soma de ondas roda na placa de vídeo (o que se vê) e aqui (o que faz os animais subirem e descerem).
import { U } from '../graficos/atmosfera.js';
import { alturaEm, marEm, FLUXO, fluxoEm } from './relevo.js';
import { clamp, suave } from '../nucleo/util.js';

const G = 9.81;
/** [direção x, direção z, comprimento (m), amplitude relativa, fase] — a maioria anda para a praia (oeste) */
export const ONDAS = [[-0.96, 0.28, 27, 0.46, 0.0], [-0.86, -0.51, 16, 0.27, 1.9], [-0.995, 0.10, 9.4, 0.16, 4.1], [-0.60, 0.80, 5.6, 0.085, 0.7], [-0.75, -0.66, 3.3, 0.050, 2.6]].map(([x, z, L, a, f]) => { const k = 2 * Math.PI / L; return { x, z, k, a, f, w: Math.sqrt(G * k) }; });
/** estado do mar: a = altura das ondas (m), doce = agitação de rios e lagos (m), pica = quanto o vento encurta e empina as ondas (0…1) */
export const MAR = { a: 0.16, doce: 0.010, pica: 0 };
const CURTAS = [0, 0.25, 0.8, 1.7, 2.6]; // ganho de cada onda com o vento

/** quanto a onda cabe neste ponto: cheia no fundo, limitada pela profundidade perto da praia (critério de quebra) */
const cabe = (m, prof) => m * Math.min(MAR.a * (0.14 + 0.86 * suave(0, 3, prof)), 0.035 + 0.40 * Math.max(0, prof));
/** altura da superfície em relação ao nível médio (m) */
export function ondaEm(x, z) { const m = marEm(x, z); if (m < 0.02 || MAR.a < 0.004) return 0; const A = cabe(m, -alturaEm(x, z)), t = U.uTempo.value; let h = 0; for (let i = 0; i < ONDAS.length; i++) { const o = ONDAS[i]; h += o.a * (1 + CURTAS[i] * MAR.pica) * (Math.exp(Math.sin(o.k * (o.x * x + o.z * z) - o.w * t + o.f) - 1) * 1.72 - 0.80); } return h * A * 1.6; }
/** inclinação da superfície (para o animal balançar com a onda) */
export function inclinacaoEm(x, z, o) { const e = 0.9; o.x = (ondaEm(x + e, z) - ondaEm(x - e, z)) / (2 * e); o.z = (ondaEm(x, z + e) - ondaEm(x, z - e)) / (2 * e); return o; }
const _f = { x: 0, z: 0 };
/** velocidade da água (m/s): correnteza dos rios (mais forte na cheia) e puxo das ondas na arrebentação */
export function correnteEm(x, z, o) { fluxoEm(x, z, _f); const k = 1 + 1.4 * (U.uChuva.value ?? 0); o.x = _f.x * k; o.z = _f.z * k; const m = marEm(x, z); if (m > 0.05) { const p = -alturaEm(x, z), r = m * MAR.a * suave(2.6, 0.5, p) * suave(0, 0.3, p) * 1.6; o.x += r * Math.sin(U.uTempo.value * 1.13 + z * 0.05); } return o; }

const f3 = (v) => { const s = v.toFixed(4); return s.includes('.') ? s : s + '.0'; };
export const GLSL_ONDAS = /* glsl */`
uniform vec4 uMarE; // x altura das ondas do mar, y agitação da água doce, z ondas picadas pelo vento 0…1, w vento
float cabeOnda(float m, float prof){ return m * min(uMarE.x * (0.14 + 0.86 * smoothstep(0.0, 3.0, prof)), 0.035 + 0.40 * max(prof, 0.0)); }
/** x altura, yz inclinação */
vec3 ondasMar(vec2 p, float A){ vec3 s = vec3(0.0); float f, e;
  ${ONDAS.map((o, i) => `f = ${f3(o.k * o.x)} * p.x + ${f3(o.k * o.z)} * p.y - ${f3(o.w)} * uTempo + ${f3(o.f)}; e = exp(sin(f) - 1.0) * ${f3(1.72 * o.a)}; s += vec3(e - ${f3(0.80 * o.a)}, e * cos(f) * vec2(${f3(o.k * o.x)}, ${f3(o.k * o.z)})) * (1.0 + ${f3(CURTAS[i])} * uMarE.z);`).join('\n  ')}
  return s * A * 1.6; }
`;
