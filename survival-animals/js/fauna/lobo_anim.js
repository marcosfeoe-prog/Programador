// Animação do lobo, escrita do zero para um canídeo: nenhum clipe gravado e nenhuma passada aproveitada dos felinos (deles só vem a conta que dobra
// as pernas até o ponto pedido). Passo em quatro tempos com a pata de trás na pegada da da frente, trote de fila única que ele aguenta por
// quilômetros, galope rotatório com duas fases no ar, uivo de focinho para o céu, faro rente ao chão, sacudida que corre da cabeça à cauda, convite para
// brincar, cavar, dentada de lado, mordida que sacode a presa, sono enrolado com a cauda no focinho e a cauda que diz a posição na alcateia.
import * as THREE from 'three';
import { AnimadorOnca } from './onca_anim.js';
import { clamp, lerp, suave, amortece, Mola, ruido, fract, anguloCurto } from '../nucleo/util.js';

const V = () => new THREE.Vector3(), PI2 = Math.PI * 2, NC = 8, _a = V(), _b = V(), _p = V(), _j = V(), _fr = V(), _lt = V(), _q = new THREE.Quaternion();
// ordem das patas: traseira esquerda, dianteira esquerda, traseira direita, dianteira direita — em que ponto do ciclo cada uma pisa
const PASSO = [0, 0.23, 0.5, 0.73], TROTE = [0, 0.5, 0.5, 1], GALOPE = [0, 0.62, 0.12, 0.49];
const DUR = { uivo: 6.4, sacode: 1.75, convite: 3.4 };

export class AnimadorLobo extends AnimadorOnca {
  constructor(m) {
    super(m); this.uivoT = -1; this.sacodeT = -1; this.conviteT = -1; this.H = this.q0.y; this.L = this.patas[1].junta.z - this.patas[0].junta.z; this.fareja = 0; this.sub = 0; this.abana = 0; this.alfa = 0; this.cava = new Mola(0, 5); this.rabo = new Mola(0, 5); this.enrola = 0; this.susto = 0;
  }
  esturra() { if (this.uivoT >= 0 || this.mole) return false; this.uivoT = 0; this.rolaT = this.sacodeT = this.conviteT = -1; this.eventos.esturro?.(); return true; }
  /** sacode o corpo inteiro: ao sair da água, ao acordar e quando dá vontade */
  sacode() { if (this.sacodeT >= 0 || this.mole || this.rolaT >= 0 || this.uivoT >= 0) return false; this.sacodeT = 0; this.eventos.sacode?.(); return true; }
  /** peito no chão, garupa para cima, cauda abanando: quer brincar */
  convida() { if (this.conviteT >= 0 || this.mole || this.rolaT >= 0 || this.uivoT >= 0) return false; this.conviteT = 0; return true; }
  get ocupada() { return super.ocupada || this.sacodeT >= 0 || this.conviteT >= 0; }
  reposiciona() { super.reposiciona(); this.uivoT = this.sacodeT = this.conviteT = -1; }

  atualiza(dt, e, chao) {
    const o = this.o, S = this.S, R = this.m.raiz, J = this.jt, FECHA = this.fecha, t = (this.tempo += dt), v = Math.abs(e.vel), sn = Math.sin(e.rumo), cs = Math.cos(e.rumo), P = this.patas, H = this.H, primeira = this.reinicia;
    const rumoA = (a, b, k) => a + clamp(b - a, -k * dt, k * dt), cam = (k, alvo, r) => (this[k] = primeira ? alvo : amortece(this[k], alvo, r, dt));
    // ---- que marcha é esta: tudo muda aos poucos
    const vs = cam('vs', v, 10); this.wt = primeira ? suave(1.7, 2.5, vs) : rumoA(this.wt, suave(1.7, 2.5, vs), 2.8); this.wg = primeira ? suave(4.7, 6.3, vs) : rumoA(this.wg, suave(4.7, 6.3, vs), 2.8); const wt = this.wt, wg = this.wg, rolando = this.rolaT >= 0;
    const u = e.voo ?? 0, sen = clamp(this.senta.passo(rolando ? 0 : e.senta ?? 0, dt), 0, 1), ag = this.agacha.passo(u > 0 ? 0 : e.agacha ?? 0, dt), de = clamp(this.deita.passo(rolando && this.rolaT < 5.6 ? 1 : e.deita ?? 0, dt, rolando ? 5 : undefined), 0, 1.02), cava = clamp(this.cava.passo(e.arranha ?? 0, dt), 0, 1), na = cam('nado', e.nadar ?? 0, 5), am = cam('am', e.ameaca ?? 0, 7), co = cam('come', e.come || e.bebe ? 1 : 0, 4), mini = cam('mini', e.mini ?? 0, 5), far = cam('fareja', e.fareja ?? 0, 3), sub = cam('sub', e.submisso ?? 0, 4), abana = cam('abana', e.abana ?? 0, 4), alfa = cam('alfa', e.alfa ?? 0, 2);
    this.sono = amortece(this.sono, e.dorme ?? 0, 1.1, dt); this.lambe = amortece(this.lambe, e.lambe ?? 0, 3, dt); this.enrola = rumoA(this.enrola, de > 0.8 && !rolando ? this.sono : 0, 0.55); const enr = suave(0, 1, this.enrola) * (this.ladoD ?? 1); this.arfa = clamp(this.arfa + dt * (v > 5 ? 0.09 : -0.04), 0, 1);
    // pulo: sai do lugar com as patas de trás e pousa com as da frente
    if (u > 0 && !(this._u > 0)) for (const l of P) { l.sal.copy(l.p); l.no = false; } if (this._u > 0 && !(u > 0)) { this.pousoT = 0; for (const l of P) { l.p.copy(l.ini); l.p.y = chao(l.p.x, l.p.z); if (l.tras) { l.no = false; l.s = 0.35; l.tw = 0.22; l.ini.y += 0.10 * S; l.alvo.copy(l.ini); } else { l.no = true; l.s = 0.15; } } } this._u = u; this.pousoT += dt; const w = u > 0 ? u : 1, ar = (this.voo = amortece(this.voo, u > 0 ? 1 : 0, u > 0 ? 24 : 13, dt)), pouso = Math.sin(Math.min(1, this.pousoT / 0.32) * Math.PI) * Math.exp(-this.pousoT * 2.4);
    this.golpeT += dt; const gq = this.golpeF * this.golpeL * Math.exp(-4.5 * this.golpeT) * Math.sin(Math.min(this.golpeT, 1) * 13);

    // ---- gestos de uma vez só
    const jan = (q, fim, a, b) => q < 0 ? 0 : suave(0, a, q) * (1 - suave(fim - b, fim, q)), conta = (k, fim) => { if (this[k] < 0) return -1; this[k] += dt; if (this[k] > fim) this[k] = -1; return this[k]; };
    const uT = conta('uivoT', DUR.uivo), sT = conta('sacodeT', DUR.sacode), cT = conta('conviteT', DUR.convite), ui = jan(uT, DUR.uivo, 0.75, 0.9), sa = jan(sT, DUR.sacode, 0.22, 0.45), cv = jan(cT, DUR.convite, 0.35, 0.45), OS = PI2 * 4.7 * Math.max(sT, 0), sac = (atraso) => sa * Math.sin(OS - atraso);
    const puxaAr = uT < 0 ? 0 : suave(0.1, 0.65, uT) * (1 - suave(0.75, 1.1, uT)), sopra = uT < 0 ? 0 : suave(0.8, 1.15, uT) * (1 - suave(5.0, 5.6, uT)); // enche o peito, depois solta a voz
    const mt = this.tM >= 0 ? this.tM : 9, bote = suave(0.10, 0.23, mt) * (1 - suave(0.40, 0.62, mt)), arma = suave(0, 0.10, mt) * (1 - suave(0.10, 0.21, mt)), prende = suave(0.24, 0.28, mt) * (1 - suave(0.50, 0.62, mt));
    if (this.tM >= 0) { this.tM += dt / Math.max(0.8, Math.sqrt(S)); if (mt > 0.235 && !this._mordeu) { this._mordeu = true; this.eventos.mordida?.(); } if (this.tM > 0.62) this.tM = -1; }
    // dentada de lado: o lobo não bate com a pata; corta de raspão com a boca, girando ombros e pescoço
    const gt = this.garraT, gL = this.garraL; if (gt >= 0) { this.garraT += dt / Math.max(0.85, Math.sqrt(S)); if (gt > 0.20 && !this._bateu) { this._bateu = true; this.eventos.garra?.(gL); } if (this.garraT > 0.58) this.garraT = -1; } const gA = gt < 0 ? 0 : suave(0, 0.13, gt) * (1 - suave(0.13, 0.22, gt)), gV = gt < 0 ? 0 : suave(0.13, 0.23, gt) * (1 - suave(0.32, 0.58, gt)), corte = gV - gA * 0.8;
    let fi = 0, esf = 0; if (rolando) { const q = (this.rolaT += dt); fi = this.ladoR * (suave(0.8, 1.8, q) - suave(4.6, 5.6, q)) * 2.95; esf = suave(1.6, 2.1, q) * (1 - suave(4.2, 4.7, q)); fi += esf * 0.36 * Math.sin((q - 1.8) * 5.6); if (q > 6.3) this.rolaT = -1; }
    this.giroMax = (24 + 3.6 * v) * dt;

    // ---- ritmo: passada, tempo de apoio e fase
    const mix = (a, b, c) => lerp(lerp(a, b, wt), c, wg), preso = Math.max(sen, cava, cv, sa, rolando ? 1 : 0), solto = Math.max(ar, na, de > 0.25 ? 1 : 0, preso > 0.3 ? 1 : 0), mov = (this.mv = amortece(this.mv ?? 0, v + Math.abs(e.giro) * 0.22 > 0.12 && solto < 0.5 ? 1 : 0, 12, dt));
    const lam = mix(lerp(0.70, 1.12, suave(0.3, 1.6, vs)), lerp(1.45, 2.05, suave(2, 4.6, vs)), lerp(2.7, 4.3, suave(5.5, 12, vs))) * S * J.passada * (1 - 0.2 * ag * (1 - wg)), f = clamp(Math.max(vs / lam, Math.abs(e.giro) * 0.32), 0.35, 3.3), duty = mix(lerp(0.63, 0.72, ag), 0.42, 0.21), Tst = duty / f; if (mov > 0.3) this.fase = (this.fase + f * dt) % 1000; const g = this.fase * PI2, tr = wt * (1 - wg) * mov * (1 - ar) * (1 - na), ps = (1 - wt) * mov;

    // ---- altura do peito e da garupa
    const zF = P[1].junta.z * S, zT = P[0].junta.z * S, noChao = na < 0.4 && !(u > 0), hF = noChao ? chao(e.x + sn * zF, e.z + cs * zF) : e.y, hT = noChao ? chao(e.x + sn * zT, e.z + cs * zT) : e.y, base = e.y, bebe = e.bebe && !e.come, comeB = co * (bebe ? 0 : 1) * (1 - de), prep = e.prep ?? 0;
    const puxo = comeB > 0.05 ? this.#puxao(dt) : 0, deitado = H - 0.262, sentado = H - 0.205, cai = 0.018 + 0.016 * wt + 0.045 * wg, bob = 0.007 * Math.cos(2 * g + 0.5) * ps - 0.017 * Math.cos(2 * g - PI2 * 0.42) * tr + (0.026 * Math.cos(2 * g - 2.4) + 0.016 * Math.cos(g - 5.4)) * wg * mov;
    const dF = cai + 0.17 * ag + deitado * de * (1 - sen) + 0.13 * co * (1 - de) + 0.05 * am - 0.03 * arma + 0.05 * bote + 0.05 * prep + 0.08 * pouso + 0.05 * far + 0.19 * (this.desc ?? 0) + 0.30 * cv + 0.15 * cava + 0.10 * sub + 0.07 * gV - 0.02 * ui, dT = cai + 0.13 * ag + deitado * de * (1 - sen) + sentado * sen * (1 - de) + 0.17 * prep + 0.04 * pouso + 0.02 * far + 0.05 * comeB * puxo - 0.01 * cv + 0.10 * sub + 0.05 * ui + 0.05 * cava;
    const yT = (hT - base) / S - dT + bob, yF = (hF - base) / S - dF + bob, pk = this.pit.passo(Math.atan2(yF - yT, this.L) * (1 - ar) + ar * lerp(0.52, -0.34, suave(0.08, 0.92, w)) + na * 0.14, dt, u > 0 ? 17 : 14) + wg * mov * 0.075 * Math.sin(g + 0.9) + 0.008 * tr * Math.sin(2 * g - 1);
    R.position.set(e.x, e.y, e.z); R.rotation.set(0, e.rumo, 0); R.scale.setScalar(S * (this.m.kCarne ?? 1)); const vira = this.vira.passo(clamp(e.giro * lerp(0.24, 0.14, wg), -0.5, 0.5), dt), bal = (1 - wg) * mov, resp = Math.sin(t * lerp(1.8, 9.5, this.arfa)) * (1 - this.sono * 0.35);
    o.quadril.position.set(this.q0.x + 0.009 * Math.sin(g) * bal, H + yT * (1 - ar * 0.6) + 0.12 * ar * suave(0.45, 0.95, w), this.q0.z + 0.14 * bote - 0.05 * arma - 0.08 * prep - 0.03 * sen - 0.07 * comeB * puxo - 0.03 * gA + 0.08 * gV - 0.06 * cv - 0.02 * ui);
    // a coluna do lobo é mais firme que a dos felinos: dobra e estica pouco, mesmo no galope
    const arco = wg * mov * 0.21 * Math.cos(g + 0.55) + 0.02 * tr - ar * lerp(0.34, -0.42, suave(0.22, 0.85, w)) + 0.16 * prep + 0.06 * de + 0.14 * pouso + 0.16 * sen + 0.08 * esf - 0.20 * cv - 0.12 * ui * (1 - sen) + 0.12 * sub, ond = esf * 0.30 * Math.sin(this.rolaT * 5.6 + 0.8), abR = abana * 0.05 * Math.sin(t * 19);
    o.quadril.rotation.set(-pk - arco * 0.5, 0.040 * Math.sin(g) * bal * (1 - 0.4 * tr) - vira * 0.30 + prep * 0.03 * Math.sin(t * 19) + gL * (0.08 * gA - 0.12 * gV) + abR, 0.030 * Math.sin(g + 0.8) * bal - clamp(e.giro * v * 0.02, -0.18, 0.18) + gq * 0.10 + de * 0.10 * (1 - sen) * (this.ladoD ?? 1) * (rolando ? 0 : 1) + 0.13 * sac(2.3));
    o.lombar.rotation.set(arco * 0.55, vira * 0.38 - 0.028 * Math.sin(g) * bal + gq * 0.10 + gL * (0.10 * gA - 0.15 * gV) + ond + enr * 0.42 - abR, 0.10 * sac(1.8)); o.torax.rotation.set(arco * 0.45, vira * 0.40 - 0.032 * Math.sin(g + 0.4) * bal + gq * 0.08 + gL * (0.12 * gA - 0.18 * gV) + ond + enr * 0.46, 0.10 * sac(1.3)); o.peito.rotation.set(-arco * 0.20, vira * 0.30 + ond * 0.7 + gL * (0.10 * gA - 0.14 * gV) + enr * 0.40, 0.10 * sac(0.8));
    const inc = 1 + (0.016 + 0.034 * this.arfa) * resp + 0.05 * puxaAr - 0.03 * sopra; o.caixa_toracica.scale.set(inc, inc, 1);

    // ---- para onde olha
    let oy = 0, op = 0; if (e.olha && de < 2) { const dx = e.olha.x - e.x, dz = e.olha.z - e.z, d = Math.hypot(dx, dz), a = anguloCurto(Math.atan2(dx, dz) - e.rumo); oy = Math.abs(a) > 2.4 ? 0 : clamp(a, -1.25, 1.25); op = clamp(-Math.atan2((e.olha.y ?? 0) + 0.2 - (e.y + 0.75 * S), Math.max(d, 0.6)), -0.5, 0.6); } else { const q = suave(0.2, 0.6, ruido(t * 0.16, 2.9)) * (1 - this.sono); oy = 0.7 * ruido(t * 0.23, 7.7) * q * (1 - 0.75 * wg); op = 0.10 * ruido(t * 0.3, 4.2) * q; }
    const quieto = (1 - co) * (1 - esf) * (1 - ui) * (1 - sa) * (1 - this.sono), iy = this.olhaY.passo(oy * quieto, dt), ip = this.olhaP.passo(op * quieto, dt);
    // `p1` e `p2` baixam (+) ou erguem (−) o pescoço; `alvo` é a inclinação final do focinho em relação ao horizonte
    let p1 = mix(-0.16 * (1 - mov) + 0.17 * mov, 0.20, 0.26) - 0.10 * alfa * (1 - wg) + 0.30 * ag + 0.24 * am + 0.24 * sub - 0.42 * na - 0.06 * de - 0.10 * sen + J.pescoco + tr * bob * 1.4, p2 = mix(-0.10 * (1 - mov) + 0.06 * mov, 0.08, 0.10) - 0.05 * alfa + 0.14 * ag + 0.10 * am + 0.06 * sub - 0.12 * na, alvo = J.cabeca + ip + 0.05 * wt + 0.08 * am - 0.14 * na + 0.10 * sub, torce = 0, ab = FECHA + 0.02, ma = 0;
    if (far > 0.01) { const b = Math.sin(t * 2.1) * far; p1 = lerp(p1, 0.66, far); p2 = lerp(p2, 0.44, far); alvo = lerp(alvo, 0.80 + 0.06 * Math.sin(t * 7.3), far); ma += 0.26 * b; } // faro: o nariz varre o chão de um lado para o outro
    p1 += -0.20 * arma + 0.20 * bote - 0.10 * ar + 0.12 * pouso + 0.05 * gA; p2 += -0.12 * arma + 0.12 * bote; alvo += -0.34 * arma + 0.12 * bote - 0.05 * ar;
    if (this.tM >= 0) ab = lerp(FECHA, 0.34, suave(0.02, 0.17, mt)) - suave(0.21, 0.27, mt) * (0.30 - FECHA); torce += 0.34 * Math.sin((mt - 0.24) * 44) * prende; ma += 0.20 * Math.sin((mt - 0.24) * 44 + 0.6) * prende; // morde e sacode
    ma += gL * 0.46 * corte; torce -= gL * 0.40 * gV; ab = Math.max(ab, FECHA + (0.62 * gA + 0.62 * suave(0.10, 0.18, gt) * (1 - suave(0.20, 0.25, gt))) * (gt >= 0 ? 1 : 0)); alvo -= 0.10 * gA;
    let segura = 0; if (co > 0.02) {
      if (bebe) { const l = Math.sin(t * 19); p1 = lerp(p1, 0.72, co); p2 = lerp(p2, 0.50, co); alvo = lerp(alvo, 0.86 + 0.05 * l, co); ab = lerp(ab, FECHA + 0.15 + 0.10 * l, co); }
      else { const q = this.tU, alt = clamp((e.prato ?? 0.12) - 0.12, -0.1, 0.5), vig = suave(6.2, 6.6, q) * (1 - suave(8.2, 8.6, q)), mast = suave(4.6, 4.9, q) * (1 - suave(6.1, 6.4, q)), sc = puxo * Math.sin(q * 21); // arranca aos trancos, engole quase sem mastigar e ergue a cabeça para vigiar
        p1 = lerp(p1, lerp(0.66, -0.08, vig) - 0.22 * puxo - 0.5 * alt, co); p2 = lerp(p2, lerp(0.40, 0, vig) - 0.10 * puxo - 0.15 * alt, co); alvo = lerp(alvo, lerp(0.82, 0.02, vig) - 0.30 * puxo - 0.35 * mast * Math.max(0, Math.sin(q * 6)), co); torce += co * 0.30 * sc; ma += co * (0.20 * sc + 0.30 * vig * Math.sin(q * 1.7)); ab = lerp(ab, puxo > 0.05 ? FECHA + 0.05 : FECHA + 0.05 + (mast > 0 ? 0.26 : 0.40) * Math.max(0, Math.sin(q * (mast > 0 ? 12 : 9.4))) * (1 - 0.6 * vig), co); segura = co * 0.25; }
    }
    if (mini > 0.02) { p1 = lerp(p1, 0.50, mini); p2 = lerp(p2, 0.34, mini); alvo = lerp(alvo, 0.66 + 0.12 * Math.sin(t * 7), mini); torce += 0.26 * mini * Math.sin(t * 2.3); ab = Math.max(ab, FECHA + mini * (0.18 + 0.18 * Math.sin(t * 13))); segura = Math.max(segura, mini * de); }
    if (this.lambe > 0.02) { const k = this.lambe, c = Math.sin(t * 6); p1 = lerp(p1, 0.20 + 0.03 * c, k); p2 = lerp(p2, 0.24, k); alvo = lerp(alvo, 0.72 + 0.10 * c, k); ab = Math.max(ab, FECHA + k * (0.10 + 0.07 * c)); }
    if (cava > 0.02) { p1 = lerp(p1, 0.52, cava); p2 = lerp(p2, 0.34, cava); alvo = lerp(alvo, 0.72, cava); ab = Math.max(ab, FECHA + 0.10 * cava); } if (cv > 0.01) { p1 = lerp(p1, -0.42, cv); p2 = lerp(p2, -0.26, cv); alvo = lerp(alvo, -0.10 + 0.08 * Math.sin(t * 8), cv); ab = Math.max(ab, FECHA + 0.22 * cv); ma += 0.16 * cv * Math.sin(t * 3.1); }
    if (this.sono * de > 0.02) { const k = suave(0, 1, this.sono) * suave(0.7, 1, de); p1 = lerp(p1, 0.62, k); p2 = lerp(p2, 0.46, k); alvo = lerp(alvo, 0.34, k); }
    if (ui > 0.005) { const tre = sopra * (0.022 * Math.sin(t * 27) + 0.05 * Math.sin(t * 2.3)), fim = suave(4.4, 5.6, uT); /* uivo: abaixa um pouco, enche o peito e aponta o focinho para o céu, com a boca em “o” */ const k = ui * (1 - 0.35 * puxaAr); p1 = lerp(p1, -0.50 + 0.12 * fim, k); p2 = lerp(p2, -0.40 + 0.10 * fim, k); alvo = lerp(alvo, -0.92 + 0.22 * fim + tre, k); ab = Math.max(ab, lerp(ab, FECHA + 0.10 * puxaAr + (0.27 + 0.05 * Math.sin(t * 2.3)) * sopra, ui)); this.arfaV = 0.35 * sopra; }
    const inv = suave(0.7, 1.7, Math.abs(fi)); if (inv > 0) { p1 = lerp(p1, 0.44, inv); p2 = lerp(p2, 0.34, inv); ab = Math.max(ab, FECHA + 0.30 * esf); } // de costas, encolhe o pescoço para não bater a cabeça
    ab = Math.max(ab, FECHA + 0.24 * this.arfa * (1 - wg * 0.4) * (0.8 + 0.2 * resp) + am * (0.17 + 0.05 * Math.sin(t * 23)) + ar * 0.20 * (1 - suave(0.9, 1, w))); o.mandibula.rotation.x = this.boca.passo(ab, dt, this.tM >= 0 || gt >= 0 ? 44 : 20);
    { // a boca vai até a comida, a água ou o rastro, na altura em que estiverem
      const alvoY = this.focoY = Math.max(comeB * (1 - 0.9 * suave(6.2, 6.6, this.tU) * (1 - suave(8.2, 8.6, this.tU))) * (1 - 0.7 * puxo), bebe ? co : 0, far, cava * 0.8) * (1 - de); this.desc = alvoY > 0.4 ? clamp((this.desc ?? 0) + clamp(this.focoD ?? 0, -0.15, 0.3) * 7 * dt * alvoY, 0, 1.25) : amortece(this.desc ?? 0, 0, 5, dt); p1 += this.desc * 0.26; p2 += this.desc * 0.06; }
    if (this.erg > 0.001) { p1 -= this.erg * 0.55; p2 -= this.erg * 0.45; }
    o.pescoco_1.rotation.set(p1, iy * 0.30 + ma * 0.8 + vira * 0.2 + ond + enr * 0.40, 0.16 * sac(0.4)); o.pescoco_2.rotation.set(p2, iy * 0.30 + ma + enr * 0.34, torce * 0.3 + 0.24 * sac(0.2)); const acima = o.quadril.rotation.x + o.lombar.rotation.x + o.torax.rotation.x + o.peito.rotation.x + p1 + p2; o.cabeca.rotation.set(lerp(alvo - acima * 0.94 + this.erg * 0.30, 0.05, inv), iy * 0.42 - o.quadril.rotation.y * 0.8 + ma * 0.4 + gq * 0.3 + enr * 0.18, torce + 0.62 * sac(0) + 0.05 * Math.sin(t * 0.37) * quieto);
    // orelhas: em pé e viradas para o som; para trás no medo, no uivo e na mordida
    const tras = clamp(Math.max(sub, ui, bote, arma, gA + gV, ar * 0.7, 0.6 * wg, am * (1 - alfa) * 0.8, this.sono * 0.4, 0.5 * cv), 0, 1); this.orelha = amortece(this.orelha, tras, 9, dt); for (const [k, l] of [['E', 1], ['D', -1]]) { const tq = Math.max(0, Math.sin(t * 0.8 + l * 1.7) - 0.94) * 8; o['orelha_' + k].rotation.set(lerp(0.42, -0.10, this.orelha) + 0.30 * sac(l), l * (0.20 * this.orelha + 0.30 * tq * Math.sin(t * 34)) + 0.4 * sac(0.5), l * (0.10 - 0.25 * this.orelha) + 0.35 * sac(0.3)); }

    // ---- cauda: alta no alfa e na ameaça, solta no trote, entre as pernas no medo, abanando na festa
    const porte = this.rabo.passo(0.85 * alfa * (1 - wg) * (1 - 0.6 * ag) + 0.55 * am * (1 - sub) - 0.50 * sub + 0.62 * wg + 0.20 * tr + 0.95 * cv + 0.55 * cava + 0.30 * abana + 0.55 * na + ar * lerp(0.2, 0.9, Math.sin(Math.PI * w)) + 0.60 * de * (1 - sen) + 0.42 * sen + 0.28 * ui, dt), fest = clamp(abana + 0.9 * cv + 0.4 * cava, 0, 1.1); for (let i = 0; i < NC; i++) { const q = i / (NC - 1), c = this.cauda[i];
      c.rotation.set((i < 4 ? [0.46, 0.24, 0.16, 0.10][i] * porte : 0.03 * porte - 0.05 * sub) + J.cauda * (i === 0 ? 1 : 0.1) + 0.016 * tr * Math.sin(2 * g - i * 0.6) + 0.035 * wg * Math.sin(g - i * 0.6) + 0.022 * Math.sin(t * 1.0 - i * 0.5) * (1 - de), 0.03 * Math.sin(t * 0.9 - i * 0.45) + 0.035 * Math.sin(g - i * 0.4) * bal - vira * (0.16 + 0.18 * wg) + fest * (0.20 + 0.10 * q) * Math.sin(t * 19 - i * 0.55) - enr * (i === 0 ? 0.55 : 0.34) + (de + sen) * 0.12 * (this.ladoD ?? 1) * (1 - Math.abs(enr)) * (rolando ? 0.3 : 1) + 0.30 * sac(3 + i * 0.35) - ond * 0.5 + gL * 0.06 * corte, 0); }
    for (let i = 1; i < 4; i += 2) { const l = P[i], k = l.lado > 0 ? 'E' : 'D', b = this.esc0[k], ap = l.no ? Math.sin(Math.PI * clamp(l.s, 0, 1)) : 0; l.esc.position.set(b.x, b.y + 0.008 * (l.ap = amortece(l.ap ?? 0, ap, 20, dt)) * mov * (1 - wg) + 0.02 * ag + 0.03 * de, b.z); }
    R.updateMatrixWorld(true);

    // ---- patas
    const cE = [], yawF = enr * 1.75, frente = _fr.set(sn, 0, cs), anda = mov > 0.45; if (anda && !this.movia) P.forEach((l, i) => { if (l.no) { const a = fract(this.fase + mix(PASSO[i], TROTE[i], GALOPE[i])); l.s = a < duty ? a / duty : 1; } }); this.movia = anda; let noAr = 0; for (const l of P) if (!l.no) noAr++;
    for (let i = 0; i < 4; i++) {
      const l = P[i], T = l.tras, des = mix(PASSO[i], TROTE[i], GALOPE[i]), larg = lerp(1, 0.52, Math.max(wt * 0.85, wg, 0.35 * ps)) + 0.12 * sa, cx = l.casa.x * larg * S, cz = (l.casa.z + (T ? 0.05 * ps + 0.03 * tr + 0.03 * prep : 0.03 * mov - 0.02 * ag + 0.04 * am)) * S, nx = e.x + cs * cx + sn * cz, nz = e.z - sn * cx + cs * cz; let psi = l.psi0, teta = 0;
      if (primeira || Math.hypot(l.p.x - nx, l.p.z - nz) > 1.9 * S) { l.p.set(nx, chao(nx, nz), nz); l.no = true; l.s = 0.4; l.ini.copy(l.p); l.alvo.copy(l.p); l.psi = psi; l.teta = 0; }
      if (solto < 0.5) this.#ciclo(l, i, { dt, e, chao, anda, noAr, f, duty, des, Tst, cx, cz, nx, nz, v, ag });
      if (l._dNo) { noAr += l._dNo; l._dNo = 0; } if (anda && solto < 0.5) { psi = l.psiA; teta = l.tetaA; }
      l.psi = amortece(l.psi, psi, 34, dt); l.teta = amortece(l.teta, teta, 34, dt); psi = l.psi; teta = l.teta; let px = l.p.x, py = l.p.y + (l.casa.y + 0.004) * S, pz = l.p.z;
      // poses do corpo: em volta de onde o ombro ou o quadril está de fato, no referencial do lobo
      _j.setFromMatrixPosition(l.a.matrixWorld); const dx = _j.x - e.x, dz = _j.z - e.z, jx = (cs * dx - sn * dz) / S, jz = (sn * dx + cs * dz) / S, jy = (_j.y - base) / S, L1 = l.La + l.Lb, cy = Math.cos(T ? 0 : yawF), sy = Math.sin(T ? 0 : yawF), solo = l.casa.y + 0.004;
      const piso = (x, z) => (chao(e.x + (cs * x + sn * z) * S, e.z + (-sn * x + cs * z) * S) - base) / S, solta = (k, x, y, z, qs, qt = 0) => { if (k < 0.004) return; const X = jx + cy * x + sy * z, Z = jz - sy * x + cy * z, wx = e.x + (cs * X + sn * Z) * S, wz = e.z + (-sn * X + cs * Z) * S; px = lerp(px, wx, k); py = lerp(py, base + y * S, k); pz = lerp(pz, wz, k); psi = lerp(psi, qs, k); teta = lerp(teta, qt, k); if (k > 0.9) { l.p.set(wx, chao(wx, wz), wz); l.ini.copy(l.p); l.alvo.copy(l.p); l.no = true; l.s = 0.4; } }, pe = (x, z) => solo + piso(jx + cy * x + sy * z, jz - sy * x + cy * z);
      if (T) { const kd = suave(0.05, 0.65, de), xd = l.lado * 0.035 + 0.05 * enr, zd = 0.15 + 0.05 * Math.abs(enr); solta(kd * (1 - sen), xd, pe(xd, zd) - 0.012, zd, 1.45); const xs = l.lado * 0.045; solta(suave(0.05, 0.75, sen), xs, pe(xs, 0.17) - 0.008, 0.17, 1.32); }
      else { const lb = this.lambe * (l.lado === (this.ladoD ?? 1) ? 1 : 0), xd = -l.lado * lerp(0.005, 0.05, lb) + 0.02 * enr, zd = l.Lb + l.Lc * 0.8 - 0.03 + 0.03 * l.lado - 0.05 * Math.abs(enr); solta(suave(0.05, 0.65, de) * (1 - sen), xd, pe(xd, zd) + 0.10 * lb - 0.01, zd, 1.42, 0.05 * lb); solta(suave(0.2, 0.9, sen), -l.lado * 0.01, pe(0, 0.02), 0.02, l.psi0);
        if (cv > 0.004) { const x = l.lado * 0.02, z = 0.36; solta(cv, x, pe(x, z), z, 1.35); }
        if (cava > 0.004) { const c = fract(t * 2.3 + (l.lado > 0 ? 0 : 0.5)), pu = c < 0.55 ? suave(0, 0.55, c) : 1 - suave(0.55, 1, c), alto = c < 0.55 ? 0 : Math.sin((c - 0.55) / 0.45 * Math.PI), z = lerp(0.25, -0.10, pu); if (c < (l.cc ?? 0) && cava > 0.7) this.eventos.arranha?.(l.lado); l.cc = c; solta(cava, -l.lado * 0.05, pe(-l.lado * 0.05, z) + 0.12 * alto, z, lerp(0.85, -0.55, pu) - 0.5 * alto, -0.3 * alto); }
        if (segura > 0.02) { const x = -l.lado * 0.02, z = 0.26 + 0.03 * l.lado; solta(segura * 0.9, x, pe(x, z) + 0.02, z, 1.0, 0.1); } }
      if (ar > 0.004) { if (T) { const k = suave(0.28, 0.86, w), em = 1 - suave(0.10, 0.24, w); solta(ar, -l.lado * 0.015, jy - lerp(L1 * 0.98, L1 * 0.72, Math.sin(Math.PI * clamp(k * 1.1, 0, 1)) * 0.8 + 0.2 * k) - 0.08, lerp(-0.42, 0.26, k), lerp(-0.95, 0.55, k), lerp(-1.25, 0, k)); if (em > 0) { px = lerp(px, l.sal.x, em * ar); pz = lerp(pz, l.sal.z, em * ar); py = lerp(py, l.sal.y + 0.06 * S, em * ar); psi = lerp(psi, -0.7, em * ar); } }
        else { const k = suave(0.46, 0.90, w - (l.lado > 0 ? 0 : 0.06)), do_ = suave(0.02, 0.20, w); solta(ar, -l.lado * 0.012, jy - lerp(lerp(0.34, 0.24, do_), 0.54, k), lerp(lerp(0.10, 0.20, do_), 0.26, k), lerp(lerp(0.5, -0.85, do_), 0.45, k), lerp(lerp(-0.2, -1.1, do_), -0.08, k)); } } // recolhe as mãos sob o peito e as estende para pousar
      if (na > 0.004) { const c = t * 8.2 + (T ? 1.5 : 0) + (l.lado > 0 ? 0 : Math.PI); solta(na, -l.lado * 0.02, jy - (T ? 0.44 : 0.40) + 0.08 * Math.sin(c), (T ? -0.08 : 0.10) + 0.16 * Math.cos(c), lerp(-0.9, 0.6, 0.5 + 0.5 * Math.cos(c)), -0.5); }
      if (rolando) { const q = this.rolaT, k = suave(0.25, 0.9, q) * (1 - suave(5.4, 6.1, q)), c = q * 5.2 + (T ? 1.3 : 0) + (l.lado > 0 ? 0 : 2.2), m = suave(1.2, 1.9, q) * (1 - suave(4.4, 5.0, q)); solta(k, l.lado * 0.02, jy - (T ? 0.30 : 0.27) + 0.05 * m * Math.sin(c * 1.2), (T ? 0.12 : 0.17) + 0.05 * m * Math.cos(c), T ? 0.70 : -0.35, T ? -0.45 : -1.0); }
      _fr.set(sn * cy + cs * sy, 0, cs * cy - sn * sy); _lt.set(_fr.z, 0, -_fr.x); this._pata(l, _p.set(px, py, pz), psi, teta, _fr, _lt, S);
    }
    if (rolando) { const cy = 0.245 * S, qr = _q.setFromAxisAngle(_a.set(0, 0, 1), fi), h = lerp(cy, 0.215 * S, Math.min(1, Math.abs(fi))); R.quaternion.setFromAxisAngle(_a.set(0, 1, 0), e.rumo).multiply(qr); _b.set(0, cy, 0).applyQuaternion(R.quaternion); R.position.set(e.x - _b.x, base + h - _b.y, e.z - _b.z); R.updateMatrixWorld(true); }
    let falta = 0; if (rolando || de > 0.3) for (const l of P) for (const j of [l.b, l.c, l.d]) { _a.setFromMatrixPosition(j.matrixWorld); falta = Math.max(falta, chao(_a.x, _a.z) + 0.038 * S - _a.y); } this.lev = amortece(this.lev, falta, falta > this.lev ? 30 : 8, dt); if (this.lev > 0.002) { R.position.y += this.lev; R.updateMatrixWorld(true); }
    if (this.focoY > 0.4) { _a.copy(this.focinho).applyMatrix4(o.cabeca.matrixWorld); this.focoD = (_a.y - (bebe ? Math.max(base - 0.02, chao(_a.x, _a.z)) : chao(_a.x, _a.z) + (far > co ? 0.07 : Math.max(0.05, (e.prato ?? 0.12) - 0.03))) ) / S; } else this.focoD = 0;
    this._cabecaNoChao(dt, chao, Math.max(co, far)); this.reinicia = false;
    if (na < 0.4 && ar < 0.5) for (let vez = 0; vez < 2; vez++) for (let i = 1; i < NC; i++) { const c = this.cauda[i - 1], p = _a.setFromMatrixPosition(this.cauda[i].matrixWorld), y = chao(p.x, p.z) + 0.06 * S, pousa = !rolando && Math.max(sen, de) > 0.5 && i > 1 && p.y < y + 0.3 * S; if (p.y < y || pousa) { c.rotation.x += (rolando && Math.abs(fi) > 1.6 ? -1 : 1) * clamp((y - p.y) / (this.cauda[i].position.length() * S), pousa ? -0.6 : 0, 0.7); c.updateMatrixWorld(true); } }
    for (const c of this.cauda) { const x = c.rotation.x; c.rotation.x = c._x = primeira || c._x === undefined ? x : c._x + clamp(x - c._x, -7 * dt, 24 * dt); } this.cauda[0].updateMatrixWorld(true);
    this._pontos();
  }

  /** cada pata: apoio firme no chão, depois o passo até onde o corpo vai estar */
  #ciclo(l, i, k) {
    const { dt, e, chao, anda, f, duty, Tst } = k, S = this.S, wt = this.wt, wg = this.wg, T = l.tras, cur = l.no ? Math.min(l.s, 1) * duty : duty + l.s * (1 - duty); let er = fract(this.fase + k.des) - cur; er -= Math.round(er); const r = 1 + clamp(er * 3, -0.5, 1.1), toca = T ? 0.34 : 0.46, sai = T ? -0.52 : -0.62;
    if (l.no) {
      if (anda) { l.s += f * r * dt / duty; if (l.est > 1 && l.s > 0.3) l.s += (l.est - 1) * 40 * dt; } else if (k.noAr === 0 && Math.hypot(l.p.x - k.nx, l.p.z - k.nz) > 0.08 * S) l.s = 1; else l.s = Math.min(l.s, 0.6);
      if (l.s >= 1) { l.no = false; l.s = 0; l._dNo = 1; l.ini.copy(l.p); l.tw = anda ? clamp((1 - duty) / (f * r), 0.15, 0.42) : 0.26; l.novo = true; } else { l.p.y = chao(l.p.x, l.p.z); l.psiA = lerp(toca, sai, suave(T ? 0.10 : 0.30, 1, l.s)); l.tetaA = 0; } // a sola fica: o jarrete e o pulso é que passam por cima dela
    }
    if (!l.no) {
      if (anda) l.tw = lerp(l.tw, clamp((1 - duty) / (f * r), 0.15, 0.42), 1 - Math.exp(-8 * dt)); l.s += dt / l.tw; const s = Math.min(1, l.s), rest = (1 - s) * l.tw, meia = anda ? Tst * 0.5 : 0, gr = e.rumo + clamp(e.giro, -3, 3) * (rest + meia * 0.6), s2 = Math.sin(gr), c2 = Math.cos(gr), lx = e.x + Math.sin(e.rumo) * e.vel * (rest + meia) + c2 * k.cx + s2 * k.cz, lz = e.z + Math.cos(e.rumo) * e.vel * (rest + meia) - s2 * k.cx + c2 * k.cz, q = l.novo ? 1 : 1 - Math.exp(-16 * dt); l.novo = false; l.alvo.x += (lx - l.alvo.x) * q; l.alvo.z += (lz - l.alvo.z) * q; l.alvo.y = chao(l.alvo.x, l.alvo.z);
      const m = s * s * (3 - 2 * s), alto = (anda ? lerp(lerp(lerp(0.055, 0.045, k.ag), T ? 0.075 : 0.10, wt), T ? 0.17 : 0.20, wg) : 0.045) * S; l.p.x = lerp(l.ini.x, l.alvo.x, m); l.p.z = lerp(l.ini.z, l.alvo.z, m); l.p.y = Math.max(lerp(l.ini.y, l.alvo.y, m), chao(l.p.x, l.p.z)) + alto * Math.sin(Math.PI * Math.pow(s, 0.82));
      const d = lerp(lerp(T ? -0.62 : -0.95, T ? -0.80 : -1.25, wt), T ? -1.05 : -1.65, wg); l.psiA = s < 0.42 ? lerp(sai, d, suave(0, 0.42, s)) : lerp(d, toca, suave(0.42, 0.95, s)); l.tetaA = clamp(l.psiA * 0.75 - 0.12, -1.5, 0.2) * Math.sin(Math.PI * s);
      if (l.s >= 1) { l.no = true; l.s = 0; l._dNo = -1; l.p.y = l.alvo.y; if (anda && (i % 2 === 0 || wg < 0.5)) this.eventos.pisa?.(l.p, k.v); }
    }
  }
  /** refeição: três trancos para arrancar, engole, vigia, recomeça; devolve a força do tranco (0…1) */
  #puxao(dt) { this.tU += dt; if (this.tU > 8.8) this.tU = 0; const q = this.tU; if (q >= 4.6) return 0; const n = Math.floor(q / 1.5), r = q - n * 1.5; if (r > 1.0 && this._ped !== n) { this._ped = n; this.eventos.pedaco?.(); } if (q < 0.1) this._ped = -1; return suave(0.35, 0.55, r) * (1 - suave(1.02, 1.4, r)) * (0.75 + 0.25 * Math.sin(q * 21)); }
}
/** o animador certo para cada corpo */
export const criaAnimador = (m) => (m.cfg.canideo ? new AnimadorLobo(m) : new AnimadorOnca(m));
