// Animação procedural da onça-pintada: passo, trote e galope com as patas presas ao chão, espreita, mordida, golpe de garras, pulo em
// quatro tempos, refeição (rasga, corta de lado, lambe e vigia), descanso, banho de língua, rolar no chão, afiar as garras no tronco,
// nado e reação a golpes. Cada pata tem o próprio ciclo de apoio e passo; o ritmo do corpo só a apressa ou atrasa, então ela nunca volta
// nem salta de lugar quando a velocidade muda. Nenhum clipe gravado: tudo sai do esqueleto e do terreno.
import * as THREE from 'three';
import { clamp, lerp, suave, amortece, Mola, ruido, fract, anguloCurto } from '../nucleo/util.js';
import { RagdollOnca } from './ragdoll_onca.js';

const V = () => new THREE.Vector3(), Qt = () => new THREE.Quaternion(), PI2 = Math.PI * 2, NC = 8;
const _s = V(), _w = V(), _e = V(), _p = V(), _m = V(), _t = V(), _a = V(), _b = V(), _q = Qt(), _qi = Qt(), _q2 = Qt(), ID = Qt();
const absoluta = (b) => { const p = V(); for (; b?.isBone; b = b.parent) p.add(b.position); return p; };

/** jeito de cada felino: multiplicadores e pequenos desvios sobre a mesma mecânica */
/** compasso da boca em cada voz: fim, rugido de … até …, abertura, começo e ritmo dos grunhidos */
const VOZ = { onca: { fim: 3.6, a: 0.78, b: 1.05, abre: 0.74, g0: 1.0, g: 11.5, gab: 0.40, ergue: 0.34 }, leao: { fim: 5.1, a: 1.25, b: 1.70, abre: 0.66, g0: 1.72, g: 9.8, gab: 0.46, ergue: 0.22 }, parda: { fim: 1.75, a: 1.05, b: 1.45, abre: 0.95, g0: 99, g: 0, gab: 0, ergue: 0.46 } };
const JEITO = { passada: 1, galope: 1, gingado: 1, escapula: 1, pescoco: 0, cabeca: 0, cauda: 0, ponta: 0, pata: 1, agacha: 1, arco: 1, respira: 1, queixo: 0.075, juba: 0, avanco: 1, senta: 0 };

export class AnimadorOnca {
  constructor(modelo) {
    this.m = modelo; const o = (this.o = modelo.ossos); this.cfg = modelo.cfg; this.jt = { ...JEITO, ...modelo.cfg.jeito }; this.vz = VOZ[modelo.cfg.voz ?? 'onca']; this.fecha = -(modelo.info.boca_repouso ?? 15) * Math.PI / 180; /* quanto a mandíbula sobe para fechar a boca esculpida */ this.S = modelo.escala; this.mole = null; this.eventos = {}; this.q0 = o.quadril.position.clone(); o.quadril.rotation.order = 'YXZ';
    this.cauda = Array.from({ length: NC }, (_, i) => o[`cauda_0${i + 1}`]); this.esc0 = { E: o.escapula_E.position.clone(), D: o.escapula_D.position.clone() }; const pt = modelo.info.pontas ?? {};
    this.patas = [['T', 'E'], ['F', 'E'], ['T', 'D'], ['F', 'D']].map(([g, L]) => {
      const n = g === 'F' ? ['braco', 'antebraco', 'mao', 'dedos_mao'] : ['coxa', 'perna', 'pe', 'dedos_pe'], [a, b, c, d] = n.map((k) => o[`${k}_${L}`]), fim = pt[`${n[3]}_${L}`], D = absoluta(d);
      const l = { nome: g + L, tras: g === 'T', lado: L === 'E' ? 1 : -1, pai: a.parent, esc: g === 'F' ? o['escapula_' + L] : null, a, b, c, d, mb: o[`meia_${n[1]}_${L}`], mc: o[`meia_${n[2]}_${L}`], La: b.position.length(), Lb: c.position.length(), Lc: d.position.length(), a0: b.position.clone().normalize(), b0: c.position.clone().normalize(), c0: d.position.clone().normalize(), d0: (fim ? V().fromArray(fim).sub(D) : V().set(0, -0.02, 0.09)).normalize(), junta: absoluta(a), casa: D, p: V(), ini: V(), alvo: V(), sal: V(), no: true, s: 0, psi: 0.45, teta: 0, est: 0, tw: 0.3 };
      l.psi0 = Math.atan2(l.c0.z, -l.c0.y); l.teta0 = Math.atan2(l.d0.y, l.d0.z); return l;
    });
    this.tresPontos = { focinho: V(), cabeca: V(), peito: V(), meio: V(), quadril: V(), caudaMeio: V(), ponta: V() }; this.pernas = [V(), V(), V(), V()]; this.pGarra = V(); this.focinho = V().fromArray(modelo.info.focinho).sub(absoluta(o.cabeca));
    this.tempo = Math.random() * 40; this.fase = Math.random(); this.vira = new Mola(0, 6); this.agacha = new Mola(0, 7); this.deita = new Mola(0, 2.6); this.olhaY = new Mola(0, 5); this.olhaP = new Mola(0, 5); this.boca = new Mola(this.fecha, 14); this.pit = new Mola(0, 7); this.nado = 0; this.voo = 0; this.vs = 0; this.wt = 0; this.wg = 0; this.movia = false; this.garraT = -1; this.garraL = 1; this.pousoT = 9; this.senta = new Mola(0, 3.2); this.sobe = new Mola(0, 4.2); this.rolaT = -1; this.fr = 0; this.tU = 0; this.mini = 0; this.arfa = 0; this.tM = -1; this.tG = -1; this.tC = 0; this.come = 0; this.golpeT = 9; this.golpeL = 1; this.golpeF = 0; this.orelha = 0; this.am = 0; this.esturroT = -1; this.lambe = 0; this.sono = 0; this.reinicia = true; this.erg = 0; this.lev = 0; this.garganta = V().set(0, -0.05, 0.02); this.queixo = V().copy(this.focinho).multiplyScalar(0.82).setY(this.focinho.y * 0.82 - this.jt.queixo);
  }
  mordida() { if (this.tM >= 0 || this.mole) return false; this.tM = 0; this._mordeu = false; return true; }
  /** golpe de garras: uma patada larga; seguidas, alternam as patas */
  garrada(lado) { if (this.garraT >= 0 || this.mole || this.rolaT >= 0) return false; this.garraT = 0; this._bateu = false; this.garraL = lado ?? -this.garraL; return true; }
  /** rola de costas no chão e se esfrega; volta sozinha */
  rola() { if (this.rolaT >= 0 || this.mole || this.voo > 0.1) return false; this.rolaT = 0; this.ladoR = Math.random() < 0.5 ? 1 : -1; this.eventos.rolou?.(); return true; }
  get ocupada() { return this.garraT >= 0 || this.rolaT >= 0 || this.tM >= 0; }
  /** esturro: a sequência grave e rouca que a onça usa para marcar território */
  esturra() { if (this.esturroT >= 0 || this.mole) return false; this.esturroT = 0; this.eventos.esturro?.(); return true; }
  impacto(lado, f) { this.golpeT = 0; this.golpeL = lado; this.golpeF = f; }
  reposiciona() { if (this.mole) { this.mole.solta(); this.mole = null; } this.reinicia = true; this.rolaT = this.garraT = -1; this.pousoT = 9; }
  desossa(e, chao, imp) { if (!this.mole) { this.mole = new RagdollOnca(this); this.mole.inicia(e, chao, imp); } }
  _pontos() {
    const o = this.o, T = this.tresPontos; T.cabeca.setFromMatrixPosition(o.cabeca.matrixWorld); T.focinho.copy(this.focinho).applyMatrix4(o.cabeca.matrixWorld); T.peito.setFromMatrixPosition(o.peito.matrixWorld); T.meio.setFromMatrixPosition(o.lombar.matrixWorld).lerp(T.peito, 0.4); T.quadril.setFromMatrixPosition(o.quadril.matrixWorld); T.caudaMeio.setFromMatrixPosition(this.cauda[3].matrixWorld); T.ponta.setFromMatrixPosition(this.cauda[7].matrixWorld);
    this.patas.forEach((l, i) => this.pernas[i].setFromMatrixPosition(l.c.matrixWorld)); this.pGarra.setFromMatrixPosition(this.patas[1].d.matrixWorld).lerp(_a.setFromMatrixPosition(this.patas[3].d.matrixWorld), 0.5);
  }
  /** longe da câmera: só acompanha a posição */
  pausado(e) { const R = this.m.raiz; R.position.set(e.x, e.y, e.z); R.rotation.set(0, e.rumo, 0); R.updateMatrixWorld(true); this._pontos(); this.reinicia = true; this.deita.fixa(e.deita ?? 0); this.agacha.fixa(e.agacha ?? 0); this.sono = e.dorme ?? 0; this.lambe = e.lambe ?? 0; /* volta à tela já na pose certa */ }

  /** e: x,y,z,rumo,vel,giro · agacha, deita, dorme, lambe, senta, ameaca, come, prato (altura da comida), nadar, prep, voo (0…1 no ar),
   *  arranha (0…1, com o tronco à frente), olha {x,y,z} */
  atualiza(dt, e, chao) {
    const FECHA = this.fecha, J = this.jt, o = this.o, S = this.S, R = this.m.raiz, t = (this.tempo += dt), v = Math.abs(e.vel), sn = Math.sin(e.rumo), cs = Math.cos(e.rumo);
    // a marcha muda aos poucos: a velocidade é filtrada e as misturas de passo, trote e galope têm um ritmo máximo de troca
    const vs = (this.vs = this.reinicia ? v : amortece(this.vs, v, 11, dt)), rumoA = (a, b, k) => a + clamp(b - a, -k * dt, k * dt); this.wt = this.reinicia ? suave(1.45, 2.25, vs) : rumoA(this.wt, suave(1.45, 2.25, vs), 3.2); this.wg = this.reinicia ? suave(3.5, 5.2, vs) : rumoA(this.wg, suave(3.5, 5.2, vs), 3.2); const wt = this.wt, wg = this.wg;
    const rolando = this.rolaT >= 0, sobe = clamp(this.sobe.passo(e.arranha ?? 0, dt), 0, 1), sen = clamp(this.senta.passo(rolando ? 0 : e.senta ?? 0, dt), 0, 1), ag = this.agacha.passo(e.voo > 0 ? 0 : (e.agacha ?? 0) * J.agacha, dt), de = this.deita.passo(rolando && this.rolaT < 6.0 ? 1 : e.deita ?? 0, dt, rolando ? 5 : undefined), na = (this.nado = amortece(this.nado, e.nadar ?? 0, 5, dt)), u = e.voo ?? 0;
    if (u > 0 && !(this._u > 0)) for (const l of this.patas) { l.sal.copy(l.p); l.no = false; } if (this._u > 0 && !(u > 0)) { this.pousoT = 0; this.patas.forEach((l) => { l.p.copy(l.ini); l.p.y = chao(l.p.x, l.p.z); if (l.tras) { l.no = false; l.s = 0.35; l.tw = 0.22; l.ini.y += 0.10 * S; l.alvo.copy(l.ini); } else { l.no = true; l.s = 0.15; } }); } this._u = u; this.pousoT += dt; const w = u > 0 ? u : 1; /* o pulo só se desfaz a partir da pose de pouso */
    const ar = (this.voo = amortece(this.voo, u > 0 ? 1 : 0, u > 0 ? 26 : 13, dt)), pouso = Math.sin(Math.min(1, this.pousoT / 0.34) * Math.PI) * Math.exp(-this.pousoT * 2.2), co = (this.come = amortece(this.come, e.come || e.bebe ? 1 : 0, 4, dt)), am = (this.am = amortece(this.am, e.ameaca ?? 0, 6, dt)); this.sono = amortece(this.sono, e.dorme ?? 0, 1.2, dt); this.lambe = amortece(this.lambe, e.lambe ?? 0, 3, dt); this.arfa = clamp(this.arfa + dt * (v > 4 ? 0.10 : -0.045), 0, 1); this.mini = amortece(this.mini, e.mini ?? 0, 5, dt);
    this.golpeT += dt; const gq = this.golpeF * this.golpeL * Math.exp(-4.5 * this.golpeT) * Math.sin(Math.min(this.golpeT, 1) * 13);
    // golpe de garras: arma a pata aberta para o lado, varre para dentro e recolhe
    const gt = this.garraT, gL = this.garraL; if (gt >= 0) { this.garraT += dt / Math.max(0.85, Math.sqrt(S)); if (gt > 0.20 && !this._bateu) { this._bateu = true; this.eventos.garra?.(gL); } if (this.garraT > 0.58) this.garraT = -1; } const gA = gt < 0 ? 0 : suave(0, 0.13, gt) * (1 - suave(0.15, 0.24, gt)), gV = gt < 0 ? 0 : suave(0.14, 0.24, gt) * (1 - suave(0.34, 0.58, gt)), gK = gt < 0 ? 0 : suave(0, 0.09, gt) * (1 - suave(0.40, 0.58, gt));
    // rolar: deita, vira de costas, esfrega-se no chão e volta
    let fi = 0, esf = 0; if (rolando) { const q = (this.rolaT += dt); fi = this.ladoR * (suave(0.8, 1.9, q) * 2.95 - suave(4.9, 5.9, q) * 2.95); esf = suave(1.7, 2.2, q) * (1 - suave(4.5, 5.0, q)); fi += esf * 0.42 * Math.sin((q - 1.9) * 4.4); if (q > 6.7) this.rolaT = -1; }

    this.giroMax = (22 + 3.6 * v) * dt;
    // ---- ritmo das patas
    const lam = lerp(lerp(lerp(0.66, 1.04, suave(0.3, 1.3, vs)), lerp(1.42, 1.78, suave(1.7, 3.4, vs)), wt), lerp(2.6, 3.7, suave(5, 10, vs)) * J.galope, wg) * S * J.passada * (1 - 0.22 * ag * (1 - wg)), presa = Math.max(sen, sobe, rolando ? 1 : 0), livreC = Math.max(ar, na, de > 0.25 ? 1 : 0, presa > 0.3 ? 1 : 0), mov = (this.mv = amortece(this.mv ?? 0, v + Math.abs(e.giro) * 0.22 > 0.12 && livreC < 0.5 ? 1 : 0, 12, dt)), f = clamp(Math.max(vs / lam, Math.abs(e.giro) * 0.32), 0.35, 3.2), duty = lerp(lerp(lerp(0.66, 0.74, ag), 0.445, wt), 0.25 / J.galope, wg), tr = wt * (1 - wg) * (1 - ar) * (1 - na) * mov, T = 1 / f, Tst = T * duty; if (mov > 0.3) this.fase = (this.fase + f * dt) % 1000; const g = this.fase * PI2;
    const des = [0, lerp(lerp(0.23, 0.5, wt), 0.47, wg), lerp(0.5, 0.11, wg), lerp(lerp(0.73, 1, wt), 0.60, wg)];

    // ---- altura e inclinação do corpo conforme o chão sob o peito e sob o quadril
    const zF = this.patas[1].junta.z * S, zT = this.patas[0].junta.z * S, solo = (x, z) => (na > 0.5 ? -99 : chao(x, z)), hF = na > 0.4 || u > 0 ? e.y : solo(e.x + sn * zF, e.z + cs * zF), hT = na > 0.4 || u > 0 ? e.y : solo(e.x + sn * zT, e.z + cs * zT), base = e.y;
    const mt = this.tM >= 0 ? this.tM : 9, bote = suave(0.12, 0.24, mt) * (1 - suave(0.34, 0.60, mt)), arma = suave(0, 0.12, mt) * (1 - suave(0.12, 0.22, mt)), prep = (e.prep ?? 0), mastA = this.mini;
    const cai = 0.026 + 0.012 * wt * (1 - wg) + 0.055 * wg, bob = 0.012 * Math.cos(2 * g + 0.6) * mov * (1 - wt) - (0.019 * Math.cos(2 * g - PI2 * 0.445) + 0.004 * Math.cos(4 * g - PI2 * 0.9)) * tr + 0.045 * Math.cos(g - 5.6) * wg, resp = Math.sin(t * lerp(1.7, 7.5, this.arfa)) * (1 - this.sono * 0.3), comeB = co * (e.bebe && !e.come ? 0 : 1) * (1 - de);
    const dF = cai + (0.010 + 0.020 * wt * (1 - wg) + 0.012 * wg) * mov + 0.20 * ag + 0.392 * de * (1 - sen) + 0.17 * co * (1 - de) + 0.03 * comeB + 0.05 * am - 0.05 * arma + 0.07 * bote + 0.06 * prep + 0.09 * pouso - 0.045 * gK - 0.02 * sen, dT = cai + 0.185 * ag + 0.392 * de * (1 - sen) + 0.03 * co * (1 - de) + 0.10 * comeB + 0.19 * prep - 0.02 * bote + 0.05 * pouso + 0.05 * gK + (0.375 + J.senta) * sen + 0.06 * sobe; const yT = (hT - base) / S - dT + bob, yF = (hF - base) / S - dF + bob;
    // no pulo: o traseiro empurra, o corpo estica apontado para cima, arqueia no alto e desce de frente
    const pk = lerp(this.pit.passo(Math.atan2(yF - yT, 0.86) * (1 - ar) + ar * lerp(0.62, -0.30, suave(0.08, 0.92, w)) + na * 0.16, dt, u > 0 ? 17 : 14) + wg * 0.085 * Math.sin(g + 0.5) + 0.010 * tr * Math.sin(2 * g - 1.0) + 0.10 * gK, 0.95 + 0.03 * Math.sin(t * 5.2), sobe);
    R.position.set(e.x, e.y, e.z); R.rotation.set(0, e.rumo, 0); R.scale.setScalar(S * (this.m.kCarne ?? 1)); const vira = this.vira.passo(clamp(e.giro * lerp(0.26, 0.15, wg), -0.55, 0.55), dt), bal = (1 - wg) * mov * J.gingado, trem = prep * 0.055 * Math.sin(t * 21);
    o.quadril.position.set(this.q0.x + 0.012 * Math.sin(g) * bal + 0.03 * gL * gK, this.q0.y + yT * (1 - ar * 0.6) + 0.13 * ar * suave(0.45, 0.95, w), this.q0.z + 0.13 * bote - 0.05 * arma - 0.07 * prep - 0.05 * gA + 0.06 * gV - 0.03 * sen + 0.10 * sobe);
    const arco = wg * 0.34 * J.arco * Math.cos(g + 0.25) + 0.03 * wt * (1 - wg) - ar * lerp(0.55, -0.62, suave(0.22, 0.85, w)) + 0.26 * prep * (1 - 0) + 0.05 * de + 0.18 * pouso - 0.30 * sobe + 0.10 * sen + 0.10 * esf;
    o.quadril.rotation.set(-pk - arco * 0.55, 0.055 * Math.sin(g) * bal * (1 - 0.35 * tr) - vira * 0.32 + trem + gL * (0.10 * gA - 0.16 * gV), (0.045 + 0.016 * tr) * Math.sin(g + 0.8 - 0.35 * tr) * bal - clamp(e.giro * v * 0.018, -0.16, 0.16) + gq * 0.10 + de * 0.10 * (this.ladoD ?? 1) * (rolando ? 0 : 1) + gL * 0.10 * gK);
    const ond = esf * 0.34 * Math.sin(this.rolaT * 4.4 + 0.8); o.lombar.rotation.set(arco * 0.60, vira * 0.40 - 0.035 * Math.sin(g) * bal + gq * 0.10 + gL * (0.12 * gA - 0.20 * gV) + ond, -0.03 * Math.sin(g + 0.8) * bal); o.torax.rotation.set(arco * 0.48, vira * 0.42 - 0.045 * Math.sin(g + 0.4) * bal + gq * 0.08 + gL * (0.14 * gA - 0.24 * gV) + ond, gL * 0.12 * gK); o.peito.rotation.set(-arco * 0.22, vira * 0.32 + ond * 0.7, 0);
    const c1 = 1 + (0.018 + 0.03 * this.arfa) * resp; o.caixa_toracica.scale.set(c1, c1, 1);

    // ---- pescoço, cabeça e olhar
    let oy = 0, op = 0; if (e.olha && de < 2) { const dx = e.olha.x - e.x, dz = e.olha.z - e.z, d = Math.hypot(dx, dz); oy = clamp(anguloCurto(Math.atan2(dx, dz) - e.rumo), -1.25, 1.25); if (Math.abs(anguloCurto(Math.atan2(dx, dz) - e.rumo)) > 2.3) oy = 0; op = clamp(-Math.atan2((e.olha.y ?? 0) + 0.2 - (e.y + 0.62 * S), Math.max(d, 0.6)), -0.5, 0.7); } else { const q = suave(0.2, 0.6, ruido(t * 0.17, 3.7)) * (1 - this.sono); oy = 0.75 * ruido(t * 0.21, 9.1) * q * (1 - 0.7 * wg); op = 0.12 * ruido(t * 0.3, 5.5) * q; }
    const iy = this.olhaY.passo(oy * (1 - co) * (1 - esf), dt), ip = this.olhaP.passo(op * (1 - co), dt); let p1 = 0.10 + J.pescoco * (1 - de) + 0.05 * wt + tr * bob * 1.5 - 0.02 * wg + 0.20 * ag + 0.05 * am - 0.10 * de * (1 - this.sono) - 0.46 * na + 0.29 * this.sono * de - 0.14 * sen, p2 = 0.02 + 0.08 * ag - 0.10 * na + 0.28 * this.sono * de, alvo = 0.02 + J.cabeca + ip + 0.10 * am - 0.12 * na + 0.34 * this.sono * de; // `alvo` é a inclinação final da cabeça em relação ao horizonte
    // mordida: recua, estica o pescoço e fecha a boca; pulo: cabeça à frente
    p1 += -0.22 * arma + 0.16 * bote - 0.16 * ar + 0.12 * prep + 0.10 * pouso - 0.12 * gK; p2 += -0.12 * arma + 0.10 * bote - 0.08 * gK; alvo += -0.32 * arma + 0.16 * bote - 0.05 * ar + 0.06 * gK; let torce = -gL * 0.16 * gK, ab = FECHA + 0.05 * am, ma = 0;
    if (this.tM >= 0) { this.tM += dt / Math.max(0.8, Math.sqrt(S)); ab = lerp(FECHA, 0.50, suave(0.02, 0.17, mt)) * 1 - suave(0.21, 0.27, mt) * (0.46 - FECHA); torce += 0.20 * Math.sin(mt * 34) * suave(0.27, 0.32, mt) * (1 - suave(0.44, 0.58, mt)); if (mt > 0.235 && !this._mordeu) { this._mordeu = true; this.eventos.mordida?.(); } if (this.tM > 0.62) this.tM = -1; }
    // refeição, em quatro tempos que se repetem: rasga com o pescoço, corta de lado com os dentes do fundo, lambe a carne e ergue a cabeça para vigiar
    let segura = 0; if (co > 0.02) {
      const bebe = e.bebe && !e.come, alt = clamp((e.prato ?? 0.12) - 0.12, -0.1, 0.5); if (bebe) { p1 = lerp(p1, 0.68, co); p2 = lerp(p2, 0.34, co); alvo = lerp(alvo, 0.92, co); this.tU = 0; }
      else {
        if (co > 0.7) { this.tU += dt; if (this.tU > 12.2) { this.tU = 0; this.tC = 0; } } const q = this.tU, fz = (a, b, m = 0.35) => suave(a, a + m, q) * (1 - suave(b - m, b, q)), ra = 1 - suave(4.6, 5.0, q) * (1 - suave(11.9, 12.2, q)), rt = q < 5 ? q % 1.65 : q > 11.9 ? 0 : 1.5, puxa = ra * suave(0.42, 0.62, rt) * (1 - suave(1.15, 1.55, rt)), corta = fz(4.7, 7.9), lam_ = fz(7.7, 9.7), vig = fz(9.5, 12.1); segura = co * (1 - 0.75 * vig);
        if (rt > 1.05 && q < 5 && this._ped !== Math.floor(q / 1.65) && co > 0.7) { this._ped = Math.floor(q / 1.65); this.eventos.pedaco?.(); } if (q < 0.1) this._ped = -1;
        const sac = puxa * Math.sin(q * 17), ro = Math.sin(q * 8.2), li = Math.sin(q * 7.4);
        p1 = lerp(p1, lerp(0.56, 0.02, vig) - 0.42 * puxa - 0.55 * alt + 0.05 * lam_ * li, co); p2 = lerp(p2, lerp(0.26, 0.00, vig) - 0.16 * puxa - 0.15 * alt, co); alvo = lerp(alvo, lerp(0.86, 0.06, vig) - 0.52 * puxa + 0.10 * corta + 0.10 * lam_ * li, co);
        torce += co * (0.20 * sac + 0.62 * corta * (Math.floor(this.tempo / 13) % 2 ? 1 : -1) + 0.08 * corta * ro); ma = co * (0.15 * sac + 0.10 * corta * Math.sin(q * 2.1) + 0.34 * vig * Math.sin(q * 1.5));
        ab = lerp(ab, rt < 0.40 && ra > 0.5 ? lerp(FECHA, 0.36, suave(0.02, 0.26, rt)) : puxa > 0.05 ? -0.12 : corta > 0.05 ? lerp(FECHA, 0.10 + 0.18 * Math.max(0, ro), corta) : lam_ > 0.05 ? FECHA + 0.16 + 0.10 * li : FECHA + 0.10 * Math.max(0, Math.sin(q * 11)) * vig, co); }
      if (bebe) ab = FECHA + 0.14 + 0.07 * Math.sin(t * 17);
    }
    if (mastA > 0.02) { p1 = lerp(p1, 0.52, mastA); p2 = lerp(p2, 0.30, mastA); alvo = lerp(alvo, 0.80 + 0.10 * Math.sin(t * 6), mastA); torce += 0.30 * mastA * Math.sin(t * 1.9); ab = Math.max(ab, FECHA + mastA * (0.14 + 0.16 * Math.sin(t * 11))); segura = Math.max(segura, mastA); }
    if (this.lambe > 0.02) { const k = this.lambe, c = Math.sin(t * 5.2); p1 = lerp(p1, 0.06 + 0.03 * c, k); p2 = lerp(p2, 0.14, k); alvo = lerp(alvo, 0.62 + 0.14 * c, k); ab = Math.max(ab, FECHA + k * (0.10 + 0.08 * c)); }
    if (sobe > 0.02) { p1 = lerp(p1, -0.24, sobe); p2 = lerp(p2, -0.12, sobe); alvo = lerp(alvo, -0.22 + 0.05 * Math.sin(t * 5), sobe); ma += 0.26 * sobe; ab = Math.max(ab, FECHA + 0.16 * sobe); } if (esf > 0.02) { p1 = lerp(p1, -0.20, esf); p2 = lerp(p2, -0.12, esf); ab = Math.max(ab, FECHA + 0.30 * esf); }
    if (this.esturroT >= 0) { const V = this.vz, q = (this.esturroT += dt), k = suave(0, 0.25, q) * (1 - suave(V.fim - 0.4, V.fim, q)), ru = suave(0.05, 0.28, q) * (1 - suave(V.a, V.b, q)), pu = q > V.g0 ? Math.max(0, Math.sin((q - V.g0) * V.g + 1.2)) * (1 - 0.5 * suave(V.g0, V.fim, q)) : 0; p1 += k * (0.06 + 0.05 * pu) - 0.20 * ru; alvo += k * (0.12 - 0.12 * pu) - V.ergue * ru; ab = Math.max(ab, FECHA + k * (0.16 + V.gab * pu) + V.abre * ru); this.arfaV = 0.5 * ru + 0.8 * pu; this.orelha = Math.max(this.orelha, 0.6 * ru); if (q > V.fim) this.esturroT = -1; } // rugido longo e depois a sequência rouca
    ab = Math.max(ab, FECHA + 0.10 * this.arfa + am * (0.42 + 0.10 * Math.sin(t * 9)) + ar * 0.55 * (1 - suave(0.9, 1, w)) + 0.46 * gK); o.mandibula.rotation.x = this.boca.passo(ab, dt, this.tM >= 0 ? 42 : 18);
    o.pescoco_1.rotation.set(p1, iy * 0.30 + ma + vira * 0.2 + ond, 0); o.pescoco_2.rotation.set(p2, iy * 0.30 + ma, torce * 0.3); const acima = o.quadril.rotation.x + o.lombar.rotation.x + o.torax.rotation.x + o.peito.rotation.x + p1 + p2; o.cabeca.rotation.set(esf > 0.3 ? lerp(0, -0.35, esf) : alvo - acima * 0.92, iy * 0.42 - o.quadril.rotation.y * 0.8 + gq * 0.3 - gL * 0.10 * gK, torce);
    if (this.erg > 0.001) { o.pescoco_1.rotation.x -= this.erg * 0.55; o.pescoco_2.rotation.x -= this.erg * 0.45; o.cabeca.rotation.x += this.erg * 0.62; } // queixo e juba apoiam no chão em vez de atravessá-lo
    // orelhas: atentas, e coladas à nuca na ameaça e no ataque
    const at = Math.max(am, bote, arma, ar * 0.8, gK, sobe * 0.5); this.orelha = amortece(this.orelha, at, 9, dt); for (const [k, l] of [['E', 1], ['D', -1]]) { const tq = Math.max(0, Math.sin(t * 0.9 + l * 1.3) - 0.93) * 6; o['orelha_' + k].rotation.set(-0.62 * this.orelha, l * (0.25 * this.orelha + 0.30 * tq * Math.sin(t * 40)), l * -0.28 * this.orelha); }

    // ---- cauda: contrapeso na corrida e no pulo, rente ao chão na espreita, ponta inquieta
    const ner = Math.max(am, ag * 0.8, prep, gK, sobe * 0.6), ch = Math.max(0, Math.sin(t * 0.7 + 1)) ** 3, giraC = ar * Math.sin(w * PI2) * 0.16; for (let i = 0; i < NC; i++) { const q = i / (NC - 1), c = this.cauda[i]; c.rotation.x = 0.022 * tr * Math.sin(2 * g - i * 0.7) + (i === 0 ? 0.10 + J.cauda + 0.42 * wg + 0.12 * wt + 0.50 * de * (1 - sen) + 0.30 * na + lerp(0.10, 0.55, Math.sin(Math.PI * w)) * ar - 0.12 * ag - 0.10 * sen - 0.30 * sobe - 0.22 * prep : 0.03 * wg * Math.sin(g - i * 0.6) - 0.05 * ar) + (i > 0 && i < 4 ? 0.06 * de * (1 - sen) - 0.05 * wg + 0.05 * sobe : 0) + 0.05 * Math.sin(t * 1.1 - i * 0.5) * (1 - de); c.rotation.y = (0.045 + 0.05 * bal) * Math.sin(t * 1.25 - i * 0.55) + 0.05 * Math.sin(g - i * 0.4) * mov - vira * (0.20 + 0.25 * wg) + (ner * 0.30 * Math.sin(t * 6.3 - i * 0.4) + 0.42 * ch * Math.sin(t * 4.2) * (1 + J.ponta)) * q * q * (1 - wg) + (de + sen) * 0.24 * (this.ladoD ?? 1) * (i > 0 ? 1 : 0.5) * (rolando ? 0.3 : 1) + gq * 0.1 + giraC - ond * 0.5; c.rotation.z = 0; }

    // ---- escápulas: sobem com o peso, a marca do andar da onça
    for (let i = 1; i < 4; i += 2) { const l = this.patas[i], k = l.lado > 0 ? 'E' : 'D', b = this.esc0[k], ap = l.no ? Math.sin(Math.PI * clamp(l.s, 0, 1)) : 0; l.esc.position.set(b.x, b.y + (0.012 + 0.020 * ag + 0.008 * tr) * J.escapula * (l.ap = amortece(l.ap ?? 0, ap, 20, dt)) * mov * (1 - wg) + 0.018 * ag + 0.025 * de + 0.02 * comeB, b.z); }
    R.updateMatrixWorld(true); _qi.copy(R.quaternion);

    // ---- patas: o ciclo de cada uma (apoio → passo) segue o ritmo do corpo, só mais depressa ou mais devagar
    const frente = _a.set(sn, 0, cs).clone(), lat = V().set(cs, 0, -sn), vx = sn * e.vel, vz = cs * e.vel, anda = mov > 0.45, emTerra = livreC < 0.5; if (anda && !this.movia) this.patas.forEach((l, i) => { if (l.no) { const a = fract(this.fase + des[i]); l.s = a < duty ? a / duty : 1; } }); this.movia = anda; let noAr = 0; for (const l of this.patas) if (!l.no) noAr++;
    for (let i = 0; i < 4; i++) {
      const l = this.patas[i], larg = lerp(1, 0.62, Math.max(wg, 0.60 * wt)), cx = l.casa.x * larg * S, cz = (l.casa.z + (l.tras ? -0.01 + 0.03 * tr : 0.05 * mov - 0.02 * tr) - 0.03 * ag + (l.tras ? 0.05 * prep : 0)) * S, nx = e.x + cs * cx + sn * cz, nz = e.z - sn * cx + cs * cz; let psi = l.psi0 - 0.02, teta = 0;
      if (this.reinicia || Math.hypot(l.p.x - nx, l.p.z - nz) > 1.7 * S) { l.p.set(nx, chao(nx, nz), nz); l.no = true; l.s = 0.4; l.ini.copy(l.p); l.alvo.copy(l.p); l.psi = psi; l.teta = 0; }
      if (emTerra) {
        const cur = l.no ? Math.min(l.s, 1) * duty : duty + l.s * (1 - duty); let er = fract(this.fase + des[i]) - cur; er -= Math.round(er); const k = 1 + clamp(er * 3, -0.5, 1.1);
        if (l.no) {
          if (anda) { l.s += f * k * dt / duty; if (l.est > 1 && l.s > 0.3) l.s += (l.est - 1) * 40 * dt; } else if (noAr === 0 && Math.hypot(l.p.x - nx, l.p.z - nz) > 0.09 * S) l.s = 1; else l.s = Math.min(l.s, 0.6);
          if (l.s >= 1) { l.no = false; l.s = 0; noAr++; l.ini.copy(l.p); l.tw = anda ? clamp((1 - duty) / (f * k), 0.15, 0.42) : 0.28; l.novo = true; }
          else { l.p.y = chao(l.p.x, l.p.z); if (anda) psi = l.tras ? lerp(0.58 * J.avanco, -0.30, suave(0.15, 1, l.s)) : lerp(0.50 * J.avanco, -0.58, suave(0.35, 1, l.s)); }
        }
        if (!l.no) { // no ar: sai de onde estava e pousa onde o corpo vai estar
          if (anda) l.tw = lerp(l.tw, clamp((1 - duty) / (f * k), 0.15, 0.42), 1 - Math.exp(-8 * dt)); l.s += dt / l.tw; const s = Math.min(1, l.s), rest = (1 - s) * l.tw, meia = anda ? Tst * 0.5 : 0, gr = e.rumo + clamp(e.giro, -3, 3) * (rest + meia * 0.6), s2 = Math.sin(gr), c2 = Math.cos(gr), lx = e.x + vx * (rest + meia) + c2 * cx + s2 * cz, lz = e.z + vz * (rest + meia) - s2 * cx + c2 * cz, q = l.novo ? 1 : 1 - Math.exp(-16 * dt); l.novo = false; l.alvo.x += (lx - l.alvo.x) * q; l.alvo.z += (lz - l.alvo.z) * q; l.alvo.y = chao(l.alvo.x, l.alvo.z);
          const m = s * s * (3 - 2 * s), alto = (anda ? lerp(lerp(lerp(0.075, 0.055, ag), l.tras ? 0.085 : 0.115, wt), l.tras ? 0.20 : 0.24, wg) : 0.05) * S * J.pata; l.p.x = lerp(l.ini.x, l.alvo.x, m); l.p.z = lerp(l.ini.z, l.alvo.z, m); l.p.y = Math.max(lerp(l.ini.y, l.alvo.y, m), chao(l.p.x, l.p.z)) + alto * Math.sin(Math.PI * Math.pow(s, 0.85));
          if (anda) { const dobra = lerp(lerp(0.90, l.tras ? 1.02 : 1.22, wt), l.tras ? 1.5 : 1.7, wg); psi = s < 0.45 ? lerp(l.tras ? -0.30 : -0.58, l.tras ? -0.60 * dobra : -1.02 * dobra, suave(0, 0.45, s)) : lerp(l.tras ? -0.60 * dobra : -1.02 * dobra, (l.tras ? 0.58 : 0.50) * J.avanco, suave(0.45, 0.97, s)); teta = clamp(psi * 0.75 - 0.15, -1.6, 0.2) * Math.sin(Math.PI * s); }
          if (l.s >= 1) { l.no = true; l.s = 0; noAr--; l.p.y = l.alvo.y; if (anda && (i % 2 === 0 || wg < 0.5)) this.eventos.pisa?.(l.p, v); }
        }
      }
      l.psi = amortece(l.psi, psi, 34, dt); l.teta = amortece(l.teta, teta, 34, dt); psi = l.psi; teta = l.teta;
      let px = l.p.x, py = l.p.y + 0.052 * S, pz = l.p.z; // a junta dos dedos fica um pouco acima da sola
      // poses em que a pata acompanha o corpo, em coordenadas do animal
      const jy = l.junta.y - (l.tras ? dT : dF), solta = (k, x, y, z, qs, qt = 0) => { if (k < 0.004) return; const wx = e.x + (cs * x + sn * z) * S, wz = e.z + (-sn * x + cs * z) * S; px = lerp(px, wx, k); py = lerp(py, base + y * S, k); pz = lerp(pz, wz, k); psi = lerp(psi, qs, k); teta = lerp(teta, qt, k); if (k > 0.9) { l.p.set(wx, chao(wx, wz), wz); l.ini.copy(l.p); l.alvo.copy(l.p); l.no = true; l.s = 0.4; } }, piso = (x, z) => (chao(e.x + (cs * x + sn * z) * S, e.z + (-sn * x + cs * z) * S) - base) / S;
      if (l.tras) { solta(suave(0.05, 0.6, de), l.lado * 0.165, 0.030 + piso(l.lado * 0.165, l.junta.z + 0.12), l.junta.z + 0.12 + 1.2 * (l.Lc - 0.187), 1.50); solta(suave(0.05, 0.7, sen), l.lado * 0.15, 0.045 + piso(l.lado * 0.15, l.junta.z + 0.20), l.junta.z + 0.20, 1.40); }
      else { const lb = this.lambe * (l.lado === (this.ladoD ?? 1) ? 1 : 0), z = l.junta.z + lerp(0.33 + 0.05 * l.lado, 0.34, lb), x = l.lado * lerp(0.105, 0.03, lb); solta(suave(0.05, 0.6, de), x, 0.045 + 0.13 * lb + piso(x, z), z, 1.46, 0.1 * lb); }
      if (segura > 0.02 && !l.tras) { const z = l.junta.z + 0.30 + 0.03 * l.lado, x = l.lado * 0.125; solta(segura * 0.95, x, piso(x, z) + 0.06 + 0.35 * clamp((e.prato ?? 0.12) - 0.10, 0, 0.35) + (mastA > 0.3 ? 0.05 : 0), z, 1.25, 0.22); } // prende a comida com as patas da frente
      if (ar > 0.004) { // o pulo: empurra com as patas de trás presas ao chão, estica, recolhe e pousa com as da frente
        if (l.tras) { const k = suave(0.30, 0.86, w), em = 1 - suave(0.10, 0.24, w); solta(ar, l.lado * lerp(0.11, 0.09, k), jy - lerp(0.40, 0.43, k) + 0.10 * Math.sin(Math.PI * k), l.junta.z + lerp(-0.50, 0.34, k), lerp(-1.05, 0.75, k), lerp(-1.35, 0.1, k)); if (em > 0) { px = lerp(px, l.sal.x, em * ar); pz = lerp(pz, l.sal.z, em * ar); py = lerp(py, l.sal.y + 0.06 * S, em * ar); psi = lerp(psi, -0.75, em * ar); } }
        else { const k = suave(0.50, 0.92, w - (l.lado > 0 ? 0 : 0.06)), ab2 = suave(0.02, 0.22, w); solta(ar, l.lado * lerp(lerp(0.09, 0.19, ab2), 0.085, k), jy + lerp(lerp(-0.30, 0.06, ab2), -0.45, k), l.junta.z + lerp(lerp(0.12, 0.50, ab2), 0.34, k), lerp(lerp(0.9, 2.15, ab2), 0.55, k), lerp(lerp(-0.3, 0.80, ab2), -0.10, k)); } }
      if (na > 0.004) { const c = t * 6.4 + (l.tras ? 1.6 : 0) + (l.lado > 0 ? 0 : Math.PI); solta(na, l.lado * 0.11, jy - (l.tras ? 0.40 : 0.34) + 0.07 * Math.sin(c), l.junta.z + (l.tras ? -0.12 : 0.10) + 0.17 * Math.cos(c), lerp(-0.9, 0.7, 0.5 + 0.5 * Math.cos(c)), -0.5); }
      if (gK > 0.004 && !l.tras && l.lado === gL) { const k = suave(0.13, 0.26, gt), r2 = suave(0.34, 0.58, gt), an = lerp(1.05, -0.62, k), R1 = lerp(0.40, 0.60, Math.sin(Math.PI * clamp(k * 0.8 + 0.1, 0, 1))), k2 = gK; solta(k2, l.lado * (0.06 + Math.sin(an) * R1), lerp(jy + lerp(0.10, -0.14, k), 0.10, r2 * 0.6), l.junta.z + 0.04 + Math.cos(an) * R1, lerp(1.75, 1.25, k), lerp(0.95, 0.15, k)); }
      if (sobe > 0.004 && !l.tras) { const c = fract(t * 0.62 + (l.lado > 0 ? 0 : 0.5)), des2 = c < 0.62 ? suave(0.05, 0.62, c) : 1 - suave(0.62, 1, c), fora = c < 0.62 ? 0 : Math.sin((c - 0.62) / 0.38 * Math.PI); if (c < this[l.nome + 'c'] && sobe > 0.7) this.eventos.arranha?.(l.lado); this[l.nome + 'c'] = c; solta(sobe, l.lado * 0.12, 1.84 - 0.42 * des2, 0.60 - 0.10 * fora, lerp(2.7, 2.2, des2), 1.35); }
      if (rolando) { const q = this.rolaT, k = suave(0.30, 0.95, q) * (1 - suave(5.75, 6.5, q)), c = q * 4.4 + (l.tras ? 1.3 : 0) + (l.lado > 0 ? 0 : 2.2), m = suave(1.2, 2.0, q) * (1 - suave(4.7, 5.4, q)); /* patas recolhidas antes de virar; de costas, balançam frouxas */ solta(k, l.lado * (l.tras ? 0.15 + 0.03 * Math.sin(c) : 0.10 + 0.02 * Math.sin(c)), jy - (l.tras ? 0.27 : 0.25) + 0.045 * m * Math.sin(c * 1.2), l.junta.z + (l.tras ? 0.13 : 0.19) + 0.05 * m * Math.cos(c), l.tras ? 0.75 : 0.30, l.tras ? -0.45 : -0.60); }
      this._pata(l, _p.set(px, py, pz), psi, teta, frente, lat, S);
    }
    if (rolando) { // o corpo gira em torno do próprio eixo, encostado no chão
      const cy = (this.q0.y - 0.392) * S + 0.02 * S, qr = _q.setFromAxisAngle(_a.set(0, 0, 1), fi), h = lerp(cy, 0.235 * S, Math.min(1, Math.abs(fi))); R.quaternion.setFromAxisAngle(_a.set(0, 1, 0), e.rumo).multiply(qr); _b.set(0, cy, 0).applyQuaternion(R.quaternion); R.position.set(e.x - _b.x, base + h - _b.y, e.z - _b.z); R.updateMatrixWorld(true); }
    { // nenhuma pata fica debaixo do chão quando o corpo vira ou deita: o corpo sobe o que faltar
      let falta = 0; if (rolando || de > 0.3) for (const l of this.patas) for (const j of [l.b, l.c, l.d]) { _a.setFromMatrixPosition(j.matrixWorld); falta = Math.max(falta, chao(_a.x, _a.z) + (j === l.d ? 0.045 : 0.055) * S - _a.y); } this.lev = amortece(this.lev, falta, falta > this.lev ? 30 : 8, dt); if (this.lev > 0.002) { R.position.y += this.lev; R.updateMatrixWorld(true); } }
    this._cabecaNoChao(dt, chao, co);
    this.primeira = this.reinicia; this.reinicia = false;
    if (na < 0.4 && ar < 0.5) for (let vez = 0; vez < 2; vez++) for (let i = 1; i < NC; i++) { // a cauda descansa no chão em vez de atravessá-lo
      const c = this.cauda[i - 1], p = _a.setFromMatrixPosition(this.cauda[i].matrixWorld), y = chao(p.x, p.z) + 0.05 * S, pousa = !rolando && sen > 0.5 && i > 1 && p.y < y + 0.3 * S; if (p.y < y || pousa) { c.rotation.x += (rolando && Math.abs(fi) > 1.6 ? -1 : 1) * clamp((y - p.y) / (this.cauda[i].position.length() * S), pousa ? -0.6 : 0, 0.7); c.updateMatrixWorld(true); } }
    for (const c of this.cauda) { const x = c.rotation.x; c.rotation.x = c._x = this.primeira || c._x === undefined ? x : c._x + clamp(x - c._x, -9 * dt, 24 * dt); } this.cauda[0].updateMatrixWorld(true);
    this._pontos();
  }

  /** mede o quanto o queixo (ou a juba) passou do chão e ergue o pescoço aos poucos, sem tremer */
  _cabecaNoChao(dt, chao, come) {
    const S = this.S, M = this.o.cabeca.matrixWorld, j = this.jt.juba * (this.m.uJuba?.value ?? 0); let f = -9; for (const [p, r] of [[this.queixo, 0], [this.focinho, 0.045], [this.garganta, 0.05 + j]]) { _a.copy(p).applyMatrix4(M); f = Math.max(f, chao(_a.x, _a.z) + (0.012 + r) * S - _a.y); }
    f /= S; if (come > 0.5) f -= 0.03; this.erg = clamp(this.erg + (f > 0 ? Math.min(f, 0.2) * 14 * dt : f < -0.025 ? Math.max(f + 0.025, -0.15) * 6 * dt : 0), 0, 1.0); if (this.rolaT >= 0) this.erg = amortece(this.erg, 0, 8, dt);
  }
  /** cinemática inversa da pata: ombro/quadril → cotovelo/joelho → pulso/jarrete → dedos */
  _pata(l, alvo, psi, teta, fr, lat, S) {
    if (l.esc) { // a escápula acompanha o braço
      _s.setFromMatrixPosition(l.a.matrixWorld); const dz = (alvo.x - _s.x) * fr.x + (alvo.z - _s.z) * fr.z, dy = Math.max(0.12, _s.y - alvo.y), an = Math.atan2(dz, dy) - Math.atan2(l.casa.z - l.junta.z, l.junta.y - l.casa.y); l.esc.rotation.x = clamp(-an * 0.44, -0.46, 0.46); l.esc.updateWorldMatrix(false, true); }
    const Qp = _q.setFromRotationMatrix(l.pai.matrixWorld).normalize(), qi = _qi.copy(Qp).invert(), sp = Math.sin(psi), cp = Math.cos(psi); _s.setFromMatrixPosition(l.a.matrixWorld); _m.set(fr.x * sp, -cp, fr.z * sp).normalize();
    const La = l.La * S, Lb = l.Lb * S, Lc = l.Lc * S; _w.copy(alvo).addScaledVector(_m, -Lc).sub(_s); let D = _w.length(); const mx = (La + Lb) * 0.988; l.est = D / mx; const mn = Math.abs(La - Lb) + 0.04 * S; if (D > mx) { _w.multiplyScalar(mx / D); D = mx; } else if (D < mn) { _w.multiplyScalar(mn / Math.max(D, 1e-4)); D = mn; }
    const wh = _t.copy(_w).divideScalar(D), d1 = (La * La - Lb * Lb + D * D) / (2 * D), h = Math.sqrt(Math.max(0, La * La - d1 * d1)), po = _b.copy(fr).multiplyScalar(l.tras ? 1 : -1).addScaledVector(lat, l.lado * (l.tras ? 0.22 : 0.10)); if (!l.tras) po.y -= 0.25 + 2.6 * suave(-0.25, 0.45, wh.y); po.addScaledVector(wh, -po.dot(wh)).normalize();
    _e.copy(wh).multiplyScalar(d1).addScaledVector(po, h); if (!l.no) { const bf = Math.atan2(((_w.x - _e.x) * fr.x + (_w.z - _e.z) * fr.z), -(_w.y - _e.y)), lim = 1.25; if (!l.tras && bf - psi > lim) { const q = bf - lim; _m.set(fr.x * Math.sin(q), -Math.cos(q), fr.z * Math.sin(q)); teta = Math.max(teta, q * 0.75 - 0.15); } } // o pulso não dobra além do que a pele aguenta
    const A = _a.copy(_e).divideScalar(La).applyQuaternion(qi), B = _w.sub(_e).divideScalar(Lb).applyQuaternion(qi), C = _m.applyQuaternion(qi), Dd = _e.set(fr.x * Math.cos(teta), Math.sin(teta), fr.z * Math.cos(teta)).applyQuaternion(qi);
    l.a.quaternion.setFromUnitVectors(l.a0, A); _q2.copy(l.a.quaternion).invert(); l.b.quaternion.setFromUnitVectors(l.b0, B.applyQuaternion(_q2).normalize()); C.applyQuaternion(_q2); Dd.applyQuaternion(_q2); _q2.copy(l.b.quaternion).invert(); l.c.quaternion.setFromUnitVectors(l.c0, C.applyQuaternion(_q2).normalize()); Dd.applyQuaternion(_q2); _q2.copy(l.c.quaternion).invert(); l.d.quaternion.setFromUnitVectors(l.d0, Dd.applyQuaternion(_q2).normalize());
    if (l.q4 && !this.reinicia) { const mx = this.giroMax; for (const k of ['a', 'b', 'c', 'd']) { const q = l[k].quaternion, p = l.q4[k], an = p.angleTo(q); if (an > mx) q.slerpQuaternions(p, _q2.copy(q), mx / an); p.copy(q); } } else { l.q4 ??= { a: Qt(), b: Qt(), c: Qt(), d: Qt() }; for (const k of ['a', 'b', 'c', 'd']) l.q4[k].copy(l[k].quaternion); } /* nenhuma junta estala, mesmo quando o alvo muda de repente */
    l.mb.quaternion.slerpQuaternions(ID, l.b.quaternion, 0.5); l.mc.quaternion.slerpQuaternions(ID, l.c.quaternion, 0.5); l.a.updateMatrixWorld(true);
  }
}
