// Relógio do mundo: 12 minutos reais de dia (6h às 18h) e 8 de noite (18h às 6h). Define sol, lua, cores, névoa e escuridão.
import * as THREE from 'three';
import { clamp, lerp, suave } from '../nucleo/util.js';
import { U } from '../graficos/atmosfera.js';

export const DIA_S = 12 * 60, NOITE_S = 8 * 60;
const G = Math.PI / 180, TS = 58 * G, TL = 50 * G;
// o sol nasce exatamente no leste (+x) às 6h, passa pelo norte (−z) ao meio-dia e se põe no oeste às 18h
const arco = (o, inc, alvo) => alvo.set(Math.cos(o), Math.sin(o) * Math.sin(inc), -Math.sin(o) * Math.cos(inc));

// paleta por elevação do sol (graus). Cores lineares.
const P = [
  // el    zênite                    horizonte               clarão do sol         luz direta           ambiente (×)            névoa
  [-18, [.0020, .0034, .0085], [.0058, .0082, .0150], [0, 0, 0], [0, 0, 0], [.0180, .0245, .0410], .0042],
  [-11, [.0028, .0048, .0125], [.0100, .0120, .0220], [.012, .006, .004], [0, 0, 0], [.0215, .0280, .0480], .0046],
  [-6, [.0070, .0125, .038], [.044, .034, .056], [.15, .050, .018], [0, 0, 0], [.044, .050, .086], .0054],
  [-3, [.020, .035, .088], [.15, .098, .112], [.74, .21, .055], [.02, .006, .002], [.155, .150, .205], .0064],
  [0, [.042, .073, .16], [.40, .26, .21], [1.85, .60, .15], [.80, .24, .07], [.42, .375, .40], .0074],
  [3, [.058, .104, .21], [.64, .45, .325], [2.10, .92, .31], [2.3, 1.02, .42], [.55, .485, .465], .0072],
  [8, [.068, .125, .245], [.80, .66, .48], [1.75, 1.08, .52], [3.7, 2.2, 1.18], [.80, .75, .70], .0060],
  [16, [.072, .138, .280], [.82, .81, .64], [1.15, .92, .60], [4.6, 3.4, 2.10], [1, 1, 1], .0040],
  [30, [.070, .152, .335], [.76, .87, .84], [.48, .44, .36], [4.6, 3.95, 3.0], [1.02, 1.07, 1.13], .0027],
  [60, [.066, .158, .365], [.70, .87, .96], [.24, .24, .21], [4.4, 4.05, 3.4], [1.00, 1.08, 1.18], .0022],
];
const mix3 = (a, b, t, o) => { for (let i = 0; i < 3; i++) o[i] = a[i] + (b[i] - a[i]) * t; return o; };

export class Tempo {
  constructor(ceu) { this.ceu = ceu; this.h = 6; this.dia = 1; this.sol = new THREE.Vector3(1, 0, 0); this.lua = new THREE.Vector3(); this.luz = new THREE.Vector3(1, .12, 0).normalize(); this.cor = [0, 0, 0]; this.c = [[], [], [], [], []]; this.k = { sol: 1, amb: [1, 1, 1], nevoa: 1, cob: 0, escuro: 0, calor: 1, clarao: 0 }; /* o clima do dia mexe aqui */ this.pal = { zen: [], hor: [], clarao: [], direta: [], amb: [], nevoa: .003 }; this.eventos = {}; this.aplica(true); }
  get texto() { const m = Math.floor(this.h * 60 + 1e-6) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }
  get deDia() { return this.h >= 6 && this.h < 18; }
  /** 0 = dia claro … 1 = noite fechada */
  get escuro() { return 1 - suave(-9, 3, this.el); }
  /** calor do sol 0…1 (pico no começo da tarde) */
  get calor() { return clamp(Math.sin((this.h - 6) / 12 * Math.PI), 0, 1) ** 0.6 * (this.deDia ? 1 : 0) * this.k.calor; }
  define(h, dia) { this.h = ((h % 24) + 24) % 24; if (dia) this.dia = dia; this.aplica(true); }
  atualiza(dt) {
    const a = this.h; this.h += dt * 12 / (this.deDia ? DIA_S : NOITE_S); if (this.h >= 24) { this.h -= 24; } const c = (x) => (a < x && this.h >= x) || (a > this.h && (a < x || this.h >= x));
    if (c(6)) { this.dia++; this.eventos.amanhece?.(this.dia); } if (c(18)) this.eventos.anoitece?.(this.dia); this.aplica(false);
  }
  aplica(ja) {
    const o = (this.h - 6) / 12 * Math.PI, S = arco(o, TS, this.sol), L = arco(o - Math.PI + 0.42, TL, this.lua); const el = this.el = Math.asin(clamp(S.y, -1, 1)) / G, elL = Math.asin(clamp(L.y, -1, 1)) / G;
    let i = 0; while (i < P.length - 2 && el > P[i + 1][0]) i++; const A = P[i], B = P[i + 1], t = clamp((el - A[0]) / (B[0] - A[0]), 0, 1), q = this.pal; mix3(A[1], B[1], t, q.zen); mix3(A[2], B[2], t, q.hor); mix3(A[3], B[3], t, q.clarao); mix3(A[4], B[4], t, q.direta); mix3(A[5], B[5], t, q.amb);
    const manha = this.h < 12 ? 1.25 : 0.8; q.nevoa = lerp(A[6], B[6], t) * (el > -2 && el < 20 ? manha : 1);
    // luar: fraco e azulado; só ilumina de verdade quando a lua está alta
    const fl = suave(-1, 22, elL) * (1 - suave(-6, -1, el)), lua = [0.105 * fl, 0.140 * fl, 0.205 * fl]; q.lua = fl; const deLua = lua[1] > q.direta[1]; const D = deLua ? L : S, cor = deLua ? lua : q.direta;
    // a direção muda em passos pequenos para a sombra não tremer a cada quadro
    const min = Math.sin((deLua ? 14 : 6) * G); _v.copy(D); if (_v.y < min) { const h = Math.hypot(_v.x, _v.z) || 1, k = Math.sqrt(1 - min * min) / h; _v.set(_v.x * k, min, _v.z * k); } _v.normalize(); const mudou = ja || _v.dot(this.luz) < Math.cos(0.20 * G); if (mudou) this.luz.copy(_v);
    const K = this.k; U.uSol.value.copy(this.luz); U.uCorSol.value.setRGB(cor[0] * K.sol, cor[1] * K.sol, cor[2] * K.sol); U.uDia.value.setRGB(...q.amb); if (deLua) U.uDia.value.setRGB(q.amb[0] + lua[0] * .10, q.amb[1] + lua[1] * .10, q.amb[2] + lua[2] * .10); { const d = U.uDia.value, f = K.clarao; d.r = d.r * K.amb[0] + f * 0.85; d.g = d.g * K.amb[1] + f * 0.92; d.b = d.b * K.amb[2] + f * 1.10; } U.uNevoa.value = q.nevoa * U.kNevoa.value * K.nevoa; U.uSolCeu.value.copy(S); U.uLuaCeu.value.copy(L); U.uNoite.value = 1 - suave(-10, -3, el); this.ceu.aplica(this, mudou, ja, o);
  }
}
const _v = new THREE.Vector3();
