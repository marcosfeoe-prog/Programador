// O tempo de cada dia: sol, nuvens, chuva, tempestade, neve ou calor com seca. O clima mexe no céu, na luz, no vento, nas ondas,
// no nível dos rios (a terra sobe ou desce em relação à água), no chão (molhado, nevado, rachado) e no corpo dos animais.
import { U } from '../graficos/atmosfera.js';
import { TERRA, serraEm, vulcanicoEm, amazoniaEm, caatingaEm } from './relevo.js';
import { MAR } from './ondas.js';
import { clamp, lerp, amortece, suave, sorteador, ruido } from '../nucleo/util.js';

/** cob nuvens · sol luz direta · amb luz difusa · nevoa · vento · mar altura das ondas · dy terra − água · calor do corpo · graus temperatura média */
export const TEMPOS = {
  sol: { nome: 'Ensolarado', cob: 0.0, sol: 1, amb: [1, 1, 1], nevoa: 0.9, vento: 0.9, mar: 0.16, dy: 0.02, calor: 1, graus: 28 },
  nublado: { nome: 'Nublado', cob: 0.86, sol: 0.30, amb: [0.80, 0.83, 0.88], nevoa: 1.35, vento: 1.25, mar: 0.28, dy: 0, calor: 0.62, graus: 23 },
  chuva: { nome: 'Chuva', cob: 1, sol: 0.10, amb: [0.60, 0.645, 0.70], nevoa: 2.1, vento: 1.5, mar: 0.40, chuva: 0.55, dy: -0.16, calor: 0.36, graus: 20, escuro: 0.30 },
  tempestade: { nome: 'Tempestade forte', cob: 1, sol: 0.05, amb: [0.52, 0.56, 0.62], nevoa: 2.7, vento: 2.8, mar: 0.95, chuva: 1, dy: -0.30, calor: 0.24, graus: 18, escuro: 0.62, raios: 1 },
  neve: { nome: 'Neve', cob: 0.96, sol: 0.24, amb: [0.86, 0.92, 1.0], nevoa: 2.5, vento: 0.8, mar: 0.22, neve: 1, dy: 0, calor: 0.10, graus: -2 },
  calor: { nome: 'Calor intenso', cob: 0, sol: 1.14, amb: [1.06, 1.02, 0.95], nevoa: 1.0, vento: 0.55, mar: 0.10, dy: 1.15, calor: 1.3, graus: 41, seca: 1 },
};
let semente = 0, desvio = 0;
/** cada vida tem a sua sequência de dias de sol, chuva, neve e erupção */
export function semeiaClima(s) { semente = s; desvio = s ? s % 5 : 0; }
/** dias em que Gargantula entra em erupção, em um ciclo de 30 dias */
export const ERUPCOES = [3, 9, 13, 16, 24];
export const diaDoCiclo = (d) => ((d - 1 + desvio) % 30 + 30) % 30 + 1;
export const temErupcao = (d) => ERUPCOES.includes(diaDoCiclo(d));
// os primeiros dias mostram um pouco de tudo, em ordem diferente a cada vida; depois o tempo é sorteado, sempre igual para o mesmo dia
const INICIO = ['sol', 'chuva', 'sol', 'nublado', 'calor', 'tempestade', 'neve', 'sol', 'nublado', 'chuva', 'calor', 'tempestade', 'sol', 'neve'];
const inicial = (d) => (d === 1 ? ['sol', 'sol', 'nublado', 'sol', 'calor'][semente % 5] : INICIO[(d - 1 + (semente % 11)) % INICIO.length]);
const PESOS = [['sol', 0.30], ['nublado', 0.18], ['chuva', 0.20], ['tempestade', 0.11], ['calor', 0.12], ['neve', 0.09]];
export function tempoDoDia(d) { if (d <= INICIO.length) return inicial(Math.max(1, d)); if (temErupcao(d)) return d % 2 ? 'sol' : 'nublado'; let x = sorteador(d * 7919 + 13 + semente * 31)(); for (const [n, p] of PESOS) if ((x -= p) < 0) return n; return 'sol'; }

const CAMPOS = ['cob', 'sol', 'nevoa', 'vento', 'mar', 'chuva', 'neve', 'dy', 'calor', 'graus', 'escuro', 'raios', 'seca'];
export class Clima {
  constructor(jogo) { this.j = jogo; this.tipo = 'sol'; this.v = this.#alvo('sol'); this.v.amb = [1, 1, 1]; this.molha = 0; this.neve = 0; this.seca = 0; this.clarao = 0; this.tRaio = 9; this.cinza = 0; this.aviso = null; this.aplica(0, true); }
  get def() { return TEMPOS[this.tipo]; }
  get nome() { return this.def.nome; }
  get graus() { const J = this.j.ctl?.e, h = this.j.tempo?.h ?? 12, dia = Math.cos((h - 14.5) / 24 * Math.PI * 2); let g = this.v.graus + dia * (this.v.cob > 0.5 ? 2.5 : 6); if (J) g += -9 * serraEm(J.x, J.z) + 7 * vulcanicoEm(J.x, J.z) + 1.5 * amazoniaEm(J.x, J.z) + 3 * caatingaEm(J.x, J.z); return Math.round(g); }
  #alvo(t) { const d = TEMPOS[t], o = {}; for (const k of CAMPOS) o[k] = d[k] ?? 0; o.amb = d.amb; return o; }
  /** troca o tempo; `ja` aplica sem transição (carga, testes, volta ao menu) */
  define(tipo, ja = false) { if (!TEMPOS[tipo]) return; const mudou = this.tipo !== tipo; this.tipo = tipo; if (ja) { this.v = this.#alvo(tipo); this.v.amb = [...TEMPOS[tipo].amb]; this.molha = clamp(this.v.chuva * 1.6, 0, 1); this.neve = this.v.neve; this.seca = this.v.seca; this.aplica(0, true); } if (mudou) this.eventos?.mudou?.(tipo, TEMPOS[tipo]); }
  /** novo dia: o tempo vira devagar, do amanhecer em diante */
  novoDia(d, ja = false) { this.define(tempoDoDia(d), ja); }
  atualiza(dt) {
    const A = this.#alvo(this.tipo), v = this.v, h = this.j.tempo.h, t = U.uTempo.value; // a chuva vem em pancadas e a neve cai mais de manhã
    const onda = 0.5 + 0.5 * ruido(t * 0.013, 4.4); if (A.chuva) A.chuva = clamp(A.chuva * lerp(this.tipo === 'chuva' ? 0.35 : 0.75, 1.25, onda), 0, 1); if (A.neve) A.neve *= lerp(0.45, 1, onda); if (A.vento > 1.4) A.vento *= lerp(0.7, 1.2, 0.5 + 0.5 * ruido(t * 0.05, 9.1));
    for (const k of CAMPOS) { const r = k === 'dy' ? 0.016 : k === 'mar' ? 0.045 : k === 'graus' ? 0.03 : 0.055; v[k] = amortece(v[k], A[k], r, dt); } for (let i = 0; i < 3; i++) v.amb[i] = amortece(v.amb[i], A.amb[i], 0.055, dt);
    this.molha = clamp(amortece(this.molha, v.chuva > 0.08 ? Math.min(1, 0.35 + v.chuva) : 0, v.chuva > 0.08 ? 0.09 : 0.014 * (1 + 2 * v.calor * this.v.sol), dt), 0, 1);
    this.neve = clamp(this.neve + dt * (v.neve * 0.013 - (v.graus > 3 ? 0.0045 * (1 + 0.05 * Math.max(0, v.graus)) : 0) - v.chuva * 0.02), 0, 1); this.seca = amortece(this.seca, v.seca, 0.02, dt);
    // raios: clarão que pisca, risco no céu e trovão que chega depois
    this.clarao = Math.max(0, this.clarao - dt * 5.5); if (v.raios > 0.35 && (this.tRaio -= dt) < 0) { this.tRaio = 5 + Math.random() * 13; this.raio(); } if (this.pisca > 0) { this.pisca -= dt; if (Math.random() < dt * 14) this.clarao = 0.35 + Math.random() * 0.5; }
    this.aplica(dt);
  }
  raio(x, z) { const J = this.j.ctl.e, a = Math.random() * 6.28, d = 60 + Math.random() * 320; x ??= J.x + Math.sin(a) * d; z ??= J.z + Math.cos(a) * d; const dist = Math.hypot(x - J.x, z - J.z); this.clarao = lerp(1.0, 0.45, clamp(dist / 380, 0, 1)); this.pisca = 0.34; this.j.precip?.risca(x, z); this.eventos?.raio?.(x, z, dist); }
  aplica(dt, ja) {
    const v = this.v, k = this.j.tempo?.k; if (k) { const cz = this.cinza; k.sol = v.sol * (1 - 0.72 * cz); k.cob = Math.max(v.cob, cz * 0.92); k.nevoa = v.nevoa * (1 + 0.9 * cz); k.calor = v.calor; k.escuro = Math.max(v.escuro, cz * 0.45); k.vento = v.vento; k.clarao = this.clarao * 1.15; k.cinza = cz; for (let i = 0; i < 3; i++) k.amb[i] = v.amb[i] * lerp(1, [0.62, 0.52, 0.47][i], cz); }
    U.uChuva.value = v.chuva; U.uVento.value = v.vento; U.uClima.value.set(this.molha, clamp(this.neve, 0, 1), this.seca, cz_(this.cinza, this.cinzaChao ?? 0)); MAR.a = v.mar; MAR.pica = clamp((v.vento - 1.3) / 1.4, 0, 1); MAR.doce = 0.007 + 0.010 * v.vento;
    const dy = Math.round(v.dy * 500) / 500; if (dy !== TERRA.dy) { TERRA.dy = dy; U.uTerra.value = dy; this.aoNivel?.(dy); }
  }
}
const cz_ = (a, b) => clamp(Math.max(a * 0.5, b), 0, 1);
