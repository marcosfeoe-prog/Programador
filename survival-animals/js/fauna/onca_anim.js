// Animação procedural da onça-pintada: passo, trote e galope com as patas presas ao chão (no trote as patas andam em pares diagonais, com
// um instante de suspensão entre um par e outro), espreita, mordida, pulo com garra,
// refeição, descanso, banho de língua, nado e reação a golpes. Nenhum clipe gravado: tudo sai do esqueleto e do terreno.
import * as THREE from 'three';
import { clamp, lerp, suave, amortece, Mola, ruido, fract, anguloCurto } from '../nucleo/util.js';
import { RagdollOnca } from './ragdoll_onca.js';

const V = () => new THREE.Vector3(), Qt = () => new THREE.Quaternion(), PI2 = Math.PI * 2, NC = 8, FECHA = -0.26;
const _s = V(), _w = V(), _e = V(), _p = V(), _m = V(), _t = V(), _a = V(), _b = V(), _q = Qt(), _qi = Qt(), _q2 = Qt(), ID = Qt();
const absoluta = (b) => { const p = V(); for (; b?.isBone; b = b.parent) p.add(b.position); return p; };

export class AnimadorOnca {
  constructor(modelo) {
    this.m = modelo; const o = (this.o = modelo.ossos); this.cfg = modelo.cfg; this.S = modelo.escala; this.mole = null; this.eventos = {}; this.q0 = o.quadril.position.clone(); o.quadril.rotation.order = 'YXZ';
    this.cauda = Array.from({ length: NC }, (_, i) => o[`cauda_0${i + 1}`]); this.esc0 = { E: o.escapula_E.position.clone(), D: o.escapula_D.position.clone() }; const pt = modelo.info.pontas ?? {};
    this.patas = [['T', 'E'], ['F', 'E'], ['T', 'D'], ['F', 'D']].map(([g, L]) => {
      const n = g === 'F' ? ['braco', 'antebraco', 'mao', 'dedos_mao'] : ['coxa', 'perna', 'pe', 'dedos_pe'], [a, b, c, d] = n.map((k) => o[`${k}_${L}`]), fim = pt[`${n[3]}_${L}`], D = absoluta(d);
      const l = { nome: g + L, tras: g === 'T', lado: L === 'E' ? 1 : -1, pai: a.parent, esc: g === 'F' ? o['escapula_' + L] : null, a, b, c, d, mb: o[`meia_${n[1]}_${L}`], mc: o[`meia_${n[2]}_${L}`], La: b.position.length(), Lb: c.position.length(), Lc: d.position.length(), a0: b.position.clone().normalize(), b0: c.position.clone().normalize(), c0: d.position.clone().normalize(), d0: (fim ? V().fromArray(fim).sub(D) : V().set(0, -0.02, 0.09)).normalize(), junta: absoluta(a), casa: D, p: V(), ini: V(), alvo: V(), no: true, s: 0, psi: 0, teta: 0, passo: 0 };
      l.psi0 = Math.atan2(l.c0.z, -l.c0.y); l.teta0 = Math.atan2(l.d0.y, l.d0.z); return l;
    });
    this.tresPontos = { focinho: V(), cabeca: V(), peito: V(), meio: V(), quadril: V(), caudaMeio: V(), ponta: V() }; this.pernas = [V(), V(), V(), V()]; this.pGarra = V(); this.focinho = V().fromArray(modelo.info.focinho).sub(absoluta(o.cabeca));
    this.tempo = Math.random() * 40; this.fase = Math.random(); this.vira = new Mola(0, 6); this.agacha = new Mola(0, 7); this.deita = new Mola(0, 2.6); this.olhaY = new Mola(0, 5); this.olhaP = new Mola(0, 5); this.boca = new Mola(FECHA, 14); this.pit = new Mola(0, 7); this.nado = 0; this.voo = 0; this.arfa = 0; this.tM = -1; this.tG = -1; this.tC = 0; this.come = 0; this.golpeT = 9; this.golpeL = 1; this.golpeF = 0; this.orelha = 0; this.am = 0; this.esturroT = -1; this.lambe = 0; this.sono = 0; this.reinicia = true;
  }
  mordida() { if (this.tM >= 0 || this.mole) return false; this.tM = 0; this._mordeu = false; return true; }
  /** esturro: a sequência grave e rouca que a onça usa para marcar território */
  esturra() { if (this.esturroT >= 0 || this.mole) return false; this.esturroT = 0; this.eventos.esturro?.(); return true; }
  impacto(lado, f) { this.golpeT = 0; this.golpeL = lado; this.golpeF = f; }
  reposiciona() { if (this.mole) { this.mole.solta(); this.mole = null; } this.reinicia = true; }
  desossa(e, chao, imp) { if (!this.mole) { this.mole = new RagdollOnca(this); this.mole.inicia(e, chao, imp); } }
  #pontos() {
    const o = this.o, T = this.tresPontos; T.cabeca.setFromMatrixPosition(o.cabeca.matrixWorld); T.focinho.copy(this.focinho).applyMatrix4(o.cabeca.matrixWorld); T.peito.setFromMatrixPosition(o.peito.matrixWorld); T.meio.setFromMatrixPosition(o.lombar.matrixWorld).lerp(T.peito, 0.4); T.quadril.setFromMatrixPosition(o.quadril.matrixWorld); T.caudaMeio.setFromMatrixPosition(this.cauda[3].matrixWorld); T.ponta.setFromMatrixPosition(this.cauda[7].matrixWorld);
    this.patas.forEach((l, i) => this.pernas[i].setFromMatrixPosition(l.c.matrixWorld)); this.pGarra.setFromMatrixPosition(this.patas[1].d.matrixWorld).lerp(_a.setFromMatrixPosition(this.patas[3].d.matrixWorld), 0.5);
  }
  /** longe da câmera: só acompanha a posição */
  pausado(e) { const R = this.m.raiz; R.position.set(e.x, e.y, e.z); R.rotation.set(0, e.rumo, 0); R.updateMatrixWorld(true); this.#pontos(); this.reinicia = true; this.deita.fixa(e.deita ?? 0); this.agacha.fixa(e.agacha ?? 0); this.sono = e.dorme ?? 0; this.lambe = e.lambe ?? 0; /* volta à tela já na pose certa */ }

  /** e: x,y,z,rumo,vel,giro · agacha, deita, dorme, lambe, ameaca, come, nadar, voo (0…1 no ar), olha {x,y,z} */
  atualiza(dt, e, chao) {
    const o = this.o, S = this.S, R = this.m.raiz, t = (this.tempo += dt), v = Math.abs(e.vel), sn = Math.sin(e.rumo), cs = Math.cos(e.rumo);
    const wt = suave(1.5, 2.3, v), wg = suave(3.4, 5.0, v), ag = this.agacha.passo(e.voo > 0 ? 0 : e.agacha ?? 0, dt), de = this.deita.passo(e.deita ?? 0, dt), na = (this.nado = amortece(this.nado, e.nadar ?? 0, 5, dt)), ar = (this.voo = amortece(this.voo, e.voo > 0 ? 1 : 0, e.voo > 0 ? 22 : 9, dt)), u = e.voo ?? 0, co = (this.come = amortece(this.come, e.come || e.bebe ? 1 : 0, 4, dt)), am = (this.am = amortece(this.am, e.ameaca ?? 0, 6, dt)); this.sono = amortece(this.sono, e.dorme ?? 0, 1.2, dt); this.lambe = amortece(this.lambe, e.lambe ?? 0, 3, dt); this.arfa = clamp(this.arfa + dt * (v > 4 ? 0.10 : -0.045), 0, 1);
    this.golpeT += dt; const gq = this.golpeF * this.golpeL * Math.exp(-4.5 * this.golpeT) * Math.sin(Math.min(this.golpeT, 1) * 13);

    // ---- ritmo das patas
    const lam = lerp(lerp(lerp(0.70, 1.02, suave(0.3, 1.2, v)), 1.72, wt), lerp(2.6, 3.7, suave(5, 10, v)), wg) * S * (1 - 0.22 * ag * (1 - wg)), mov = suave(0.05, 0.20, v + Math.abs(e.giro) * 0.22) * (1 - ar) * (1 - na) * (de > 0.25 ? 0 : 1), f = Math.max(v / lam, Math.abs(e.giro) * 0.30), duty = lerp(lerp(lerp(0.66, 0.74, ag), 0.415, wt), 0.24, wg), tr = wt * (1 - wg) * (1 - ar) * (1 - na), T = 1 / Math.max(f, 0.35), Tst = T * duty; if (mov > 0.02) this.fase = (this.fase + f * dt) % 1000; const g = this.fase * PI2;
    const des = [0, lerp(lerp(0.22, 0.5, wt), 0.47, wg), lerp(0.5, 0.11, wg), lerp(lerp(0.72, 1, wt), 0.60, wg)];

    // ---- altura e inclinação do corpo conforme o chão sob o peito e sob o quadril
    const zF = this.patas[1].junta.z * S, zT = this.patas[0].junta.z * S, solo = (x, z) => (na > 0.5 ? -99 : chao(x, z)), hF = na > 0.4 || u > 0 ? e.y : solo(e.x + sn * zF, e.z + cs * zF), hT = na > 0.4 || u > 0 ? e.y : solo(e.x + sn * zT, e.z + cs * zT), base = e.y;
    const mt = this.tM >= 0 ? this.tM : 9, bote = suave(0.12, 0.24, mt) * (1 - suave(0.34, 0.60, mt)), arma = suave(0, 0.12, mt) * (1 - suave(0.12, 0.22, mt)), prep = (e.prep ?? 0);
    const cai = 0.030 + 0.03 * wt * (1 - wg) + 0.055 * wg, bob = 0.012 * Math.cos(2 * g + 0.6) * mov * (1 - wt) - (0.030 * Math.cos(2 * g - PI2 * 0.415) + 0.007 * Math.cos(4 * g - PI2 * 0.83)) * tr + 0.045 * Math.cos(g - 5.6) * wg, resp = Math.sin(t * lerp(1.7, 7.5, this.arfa)) * (1 - this.sono * 0.3);
    const dF = cai + 0.20 * ag + 0.392 * de + 0.17 * co * (1 - de) + 0.05 * am - 0.05 * arma + 0.07 * bote + 0.05 * prep, dT = cai + 0.185 * ag + 0.392 * de + 0.03 * co * (1 - de) + 0.16 * prep - 0.02 * bote; const yT = (hT - base) / S - dT + bob, yF = (hF - base) / S - dF + bob;
    const pk = this.pit.passo(Math.atan2(yF - yT, 0.86) * (1 - ar) + ar * lerp(0.50, -0.34, suave(0.05, 0.85, u)) + na * 0.16, dt, 14) + wg * 0.085 * Math.sin(g + 0.5) + 0.016 * tr * Math.sin(2 * g - 1.0);
    R.position.set(e.x, e.y, e.z); R.rotation.set(0, e.rumo, 0); R.scale.setScalar(S * (this.m.kCarne ?? 1)); const vira = this.vira.passo(clamp(e.giro * lerp(0.26, 0.15, wg), -0.55, 0.55), dt), bal = (1 - wg) * mov, trem = prep * 0.05 * Math.sin(t * 21);
    o.quadril.position.set(this.q0.x + 0.012 * Math.sin(g) * bal, this.q0.y + yT * (1 - ar * 0.6), this.q0.z + 0.13 * bote - 0.05 * arma - 0.05 * prep);
    const arco = wg * 0.34 * Math.cos(g + 0.25) + 0.05 * wt - ar * lerp(0.42, -0.35, suave(0.25, 0.9, u)) + 0.16 * prep + 0.05 * de;
    o.quadril.rotation.set(-pk - arco * 0.55, 0.055 * Math.sin(g) * bal * (1 - 0.35 * tr) - vira * 0.32 + trem, (0.045 + 0.022 * tr) * Math.sin(g + 0.8 - 0.35 * tr) * bal - clamp(e.giro * v * 0.018, -0.16, 0.16) + gq * 0.10 + de * 0.10 * (this.ladoD ?? 1));
    o.lombar.rotation.set(arco * 0.60, vira * 0.40 - 0.035 * Math.sin(g) * bal + gq * 0.10, -0.03 * Math.sin(g + 0.8) * bal); o.torax.rotation.set(arco * 0.48, vira * 0.42 - 0.045 * Math.sin(g + 0.4) * bal + gq * 0.08, 0); o.peito.rotation.set(-arco * 0.22, vira * 0.32, 0);
    const c1 = 1 + (0.018 + 0.03 * this.arfa) * resp; o.caixa_toracica.scale.set(c1, c1, 1);

    // ---- pescoço, cabeça e olhar
    let oy = 0, op = 0; if (e.olha && de < 2) { const dx = e.olha.x - e.x, dz = e.olha.z - e.z, d = Math.hypot(dx, dz); oy = clamp(anguloCurto(Math.atan2(dx, dz) - e.rumo), -1.25, 1.25); if (Math.abs(anguloCurto(Math.atan2(dx, dz) - e.rumo)) > 2.3) oy = 0; op = clamp(-Math.atan2((e.olha.y ?? 0) + 0.2 - (e.y + 0.62 * S), Math.max(d, 0.6)), -0.5, 0.7); } else { const q = suave(0.2, 0.6, ruido(t * 0.17, 3.7)) * (1 - this.sono); oy = 0.75 * ruido(t * 0.21, 9.1) * q * (1 - 0.7 * wg); op = 0.12 * ruido(t * 0.3, 5.5) * q; }
    const iy = this.olhaY.passo(oy * (1 - co), dt), ip = this.olhaP.passo(op * (1 - co), dt); let p1 = 0.10 + 0.05 * wt + tr * bob * 1.5 - 0.02 * wg + 0.20 * ag + 0.05 * am - 0.10 * de * (1 - this.sono) - 0.46 * na + 0.29 * this.sono * de, p2 = 0.02 + 0.08 * ag - 0.10 * na + 0.28 * this.sono * de, alvo = 0.02 + ip + 0.10 * am - 0.12 * na + 0.34 * this.sono * de; // `alvo` é a inclinação final da cabeça em relação ao horizonte
    // mordida: recua, estica o pescoço e fecha a boca; pulo: cabeça à frente
    p1 += -0.22 * arma + 0.16 * bote - 0.12 * ar; p2 += -0.12 * arma + 0.10 * bote; alvo += -0.32 * arma + 0.16 * bote - 0.05 * ar; let torce = 0, ab = FECHA + 0.05 * am, ma = 0;
    if (this.tM >= 0) { this.tM += dt / Math.max(0.8, Math.sqrt(S)); ab = lerp(FECHA, 0.50, suave(0.02, 0.17, mt)) * 1 - suave(0.21, 0.27, mt) * 0.72; torce = 0.20 * Math.sin(mt * 34) * suave(0.27, 0.32, mt) * (1 - suave(0.44, 0.58, mt)); if (mt > 0.235 && !this._mordeu) { this._mordeu = true; this.eventos.mordida?.(); } if (this.tM > 0.62) this.tM = -1; }
    // refeição: morde, puxa com um tranco, ergue a cabeça e mastiga
    if (co > 0.02) {
      const bebe = e.bebe && !e.come; if (bebe) this.tC = 0.5; else if (co > 0.7) { this.tC += dt; if (this.tC > 3.5) { this.tC -= 3.5; this._ped = false; } } const q = this.tC, baixa = 1 - suave(1.35, 1.75, q) * (1 - suave(3.05, 3.5, q)), puxa = suave(0.55, 0.80, q) * (1 - suave(1.25, 1.55, q)), mast = suave(1.7, 1.9, q) * (1 - suave(2.95, 3.1, q)), sac = puxa * Math.sin(q * 19); if (q > 1.22 && !this._ped && co > 0.7) { this._ped = true; this.eventos.pedaco?.(); }
      p1 = lerp(p1, lerp(0.34, 0.68, baixa) - 0.16 * puxa, co); p2 = lerp(p2, lerp(0.10, 0.34, baixa) - 0.10 * puxa, co); alvo = lerp(alvo, lerp(0.42, 0.92, baixa) - 0.24 * puxa, co); torce += co * (0.24 * sac + 0.20 * mast * Math.sin(q * 3.1)); ma = co * 0.16 * sac;
      ab = lerp(ab, q < 0.45 ? lerp(FECHA, 0.34, suave(0.05, 0.32, q)) : q < 1.6 ? -0.10 : FECHA + mast * (0.17 + 0.15 * Math.sin(q * 15)), co); if (bebe) ab = FECHA + 0.14 + 0.07 * Math.sin(t * 17);
    }
    if (this.lambe > 0.02) { const k = this.lambe, c = Math.sin(t * 5.2); p1 = lerp(p1, 0.06 + 0.03 * c, k); p2 = lerp(p2, 0.14, k); alvo = lerp(alvo, 0.62 + 0.14 * c, k); ab = Math.max(ab, FECHA + k * (0.10 + 0.08 * c)); }
    if (this.esturroT >= 0) { const q = (this.esturroT += dt), k = suave(0, 0.35, q) * (1 - suave(3.0, 3.5, q)), pu = Math.max(0, Math.sin(q * 11.5)); p1 += k * (0.10 + 0.05 * pu); alvo += k * (0.12 - 0.12 * pu); ab = Math.max(ab, FECHA + k * (0.22 + 0.36 * pu)); if (q > 3.5) this.esturroT = -1; }
    ab = Math.max(ab, FECHA + 0.10 * this.arfa + am * (0.42 + 0.10 * Math.sin(t * 9)) + ar * 0.55 * (1 - suave(0.9, 1, u))); o.mandibula.rotation.x = this.boca.passo(ab, dt, this.tM >= 0 ? 42 : 16);
    o.pescoco_1.rotation.set(p1, iy * 0.30 + ma + vira * 0.2, 0); o.pescoco_2.rotation.set(p2, iy * 0.30 + ma, torce * 0.3); const acima = o.quadril.rotation.x + o.lombar.rotation.x + o.torax.rotation.x + o.peito.rotation.x + p1 + p2; o.cabeca.rotation.set(alvo - acima * 0.92, iy * 0.42 - o.quadril.rotation.y * 0.8 + gq * 0.3, torce);
    // orelhas: atentas, e coladas à nuca na ameaça e no ataque
    const at = Math.max(am, bote, arma, ar * 0.8); this.orelha = amortece(this.orelha, at, 9, dt); for (const [k, l] of [['E', 1], ['D', -1]]) { const tq = Math.max(0, Math.sin(t * 0.9 + l * 1.3) - 0.93) * 6; o['orelha_' + k].rotation.set(-0.62 * this.orelha, l * (0.25 * this.orelha + 0.30 * tq * Math.sin(t * 40)), l * -0.28 * this.orelha); }

    // ---- cauda: contrapeso na corrida, rente ao chão na espreita, ponta inquieta
    const ner = Math.max(am, ag * 0.8, prep), ch = Math.max(0, Math.sin(t * 0.7 + 1)) ** 3; for (let i = 0; i < NC; i++) { const q = i / (NC - 1), c = this.cauda[i]; c.rotation.x = 0.030 * tr * Math.sin(2 * g - i * 0.7) + (i === 0 ? 0.10 + 0.42 * wg + 0.12 * wt + 0.50 * de + 0.30 * na + 0.30 * ar - 0.12 * ag : 0.03 * wg * Math.sin(g - i * 0.6)) + (i > 0 && i < 4 ? 0.06 * de - 0.05 * wg : 0) + 0.05 * Math.sin(t * 1.1 - i * 0.5) * (1 - de); c.rotation.y = (0.045 + 0.05 * bal) * Math.sin(t * 1.25 - i * 0.55) + 0.05 * Math.sin(g - i * 0.4) * mov - vira * (0.20 + 0.25 * wg) + (ner * 0.30 * Math.sin(t * 6.3 - i * 0.4) + 0.42 * ch * Math.sin(t * 4.2)) * q * q * (1 - wg) + de * 0.24 * (this.ladoD ?? 1) * (i > 0 ? 1 : 0.5) + gq * 0.1; c.rotation.z = 0; }

    // ---- escápulas: sobem com o peso, a marca do andar da onça
    for (let i = 1; i < 4; i += 2) { const l = this.patas[i], k = l.lado > 0 ? 'E' : 'D', b = this.esc0[k], ps = fract(this.fase + des[i]), ap = ps < duty ? Math.sin(Math.PI * ps / duty) : 0; l.esc.position.set(b.x, b.y + (0.012 + 0.020 * ag + 0.010 * tr) * ap * mov * (1 - wg) + 0.018 * ag + 0.025 * de, b.z); }
    R.updateMatrixWorld(true); _qi.copy(R.quaternion);

    // ---- patas
    const frente = _a.set(sn, 0, cs).clone(), lat = V().set(cs, 0, -sn), vx = sn * e.vel, vz = cs * e.vel, livre = Math.max(ar, na, suave(0.05, 0.6, de));
    for (let i = 0; i < 4; i++) {
      const l = this.patas[i], larg = lerp(1, 0.62, Math.max(wg, 0.72 * wt)), cx = l.casa.x * larg * S, cz = (l.casa.z + (l.tras ? -0.01 + 0.075 * tr : 0.055 * mov) - 0.03 * ag) * S, /* no trote, a pata de trás cai no rastro da pata da frente */ nx = e.x + cs * cx + sn * cz, nz = e.z - sn * cx + cs * cz; let ps = fract(this.fase + des[i]), psi, teta = 0;
      if (this.reinicia || Math.hypot(l.p.x - nx, l.p.z - nz) > 1.5 * S) { l.p.set(nx, chao(nx, nz), nz); l.no = true; l.passo = 0; l.ini.copy(l.p); }
      if (mov > 0.12) {
        l.passo = 0; if (ps < duty) { const s = ps / duty; if (!l.no) { l.no = true; l.p.y = chao(l.p.x, l.p.z); if (i % 2 === 0 || wg < 0.5) this.eventos.pisa?.(l.p, v); } psi = l.tras ? lerp(0.62, -0.30, suave(0.15, 1, s)) : lerp(0.50, -0.62, suave(0.35, 1, s)); teta = 0; }
        else { // no ar: sai de onde estava e pousa onde o corpo vai estar
          if (l.no) { l.no = false; l.ini.copy(l.p); } const s = (ps - duty) / (1 - duty), rest = (1 - s) * (1 - duty) * T, gr = e.rumo + e.giro * (rest + Tst * 0.3), s2 = Math.sin(gr), c2 = Math.cos(gr), lx = e.x + vx * (rest + Tst * 0.5) + c2 * cx + s2 * cz, lz = e.z + vz * (rest + Tst * 0.5) - s2 * cx + c2 * cz, k = suave(0.02, 0.96, s); l.alvo.set(lx, chao(lx, lz), lz);
          const alto = lerp(lerp(lerp(0.075, 0.055, ag), l.tras ? 0.115 : 0.165, wt), l.tras ? 0.20 : 0.24, wg) * S; l.p.lerpVectors(l.ini, l.alvo, k); l.p.y = Math.max(lerp(l.ini.y, l.alvo.y, k), chao(l.p.x, l.p.z)) + alto * Math.sin(Math.PI * Math.pow(s, 0.85));
          const dobra = lerp(lerp(0.95, l.tras ? 1.30 : 1.48, wt), 1.7, wg); psi = s < 0.45 ? lerp(l.tras ? -0.30 : -0.62, l.tras ? -0.75 * dobra * 0.8 : -1.05 * dobra, suave(0, 0.45, s)) : lerp(l.tras ? -0.75 * dobra * 0.8 : -1.05 * dobra, l.tras ? 0.62 : 0.55, suave(0.45, 0.97, s)); teta = clamp(psi * 0.75 - 0.15, -1.6, 0.2) * Math.sin(Math.PI * s); }
      } else { // parada: ajusta uma pata de cada vez
        const d = Math.hypot(l.p.x - nx, l.p.z - nz); if (l.passo <= 0 && (d > 0.10 * S || !l.no) && !this.patas.some((q) => q !== l && q.passo > 0)) { l.passo = 1; l.ini.copy(l.p); l.no = true; } if (l.passo > 0) { l.passo = Math.max(0, l.passo - dt / 0.30); const s = 1 - l.passo; l.p.set(lerp(l.ini.x, nx, suave(0, 1, s)), 0, lerp(l.ini.z, nz, suave(0, 1, s))); l.p.y = chao(l.p.x, l.p.z) + 0.05 * S * Math.sin(Math.PI * s); } else l.p.y = chao(l.p.x, l.p.z); psi = l.tras ? 0.46 : 0.40; teta = 0;
      }
      let px = l.p.x, py = l.p.y + 0.052 * S, pz = l.p.z; // a junta dos dedos fica um pouco acima da sola
      if (livre > 0.01) { // poses em que a pata acompanha o corpo: deitada, no pulo e nadando
        const L = _w; let qs, qt = 0; const jy = l.junta.y - (l.tras ? dT : dF);
        if (de > ar && de > na) { if (l.tras) { L.set(l.lado * 0.165, 0.045, l.junta.z + 0.12); qs = 1.42; } else { const lb = this.lambe * (l.lado === (this.ladoD ?? 1) ? 1 : 0); L.set(l.lado * lerp(0.105, 0.03, lb), 0.045 + 0.13 * lb, l.junta.z + lerp(0.33 + 0.05 * l.lado, 0.34, lb)); qs = 1.46; qt = 0.1 * lb; } L.y += (chao(e.x + cs * L.x * S + sn * L.z * S, e.z - sn * L.x * S + cs * L.z * S) - base) / S; }
        else if (ar >= na) { if (l.tras) { const k = suave(0.15, 0.75, u); L.set(l.lado * 0.10, jy - lerp(0.42, 0.46, k), l.junta.z + lerp(-0.40, 0.26, k)); qs = lerp(-0.9, 0.7, k); qt = lerp(-1.3, 0, k); } else { const k = suave(0.35, 0.72, u - (l.lado > 0 ? 0 : 0.07)); L.set(l.lado * lerp(0.17, 0.08, k), jy + lerp(0.02, -0.40, k), l.junta.z + lerp(0.44, 0.36, k)); qs = lerp(2.1, 0.8, k); qt = lerp(0.75, -0.25, k); } }
        else { const c = t * 6.4 + (l.tras ? 1.6 : 0) + (l.lado > 0 ? 0 : Math.PI); L.set(l.lado * 0.11, jy - (l.tras ? 0.40 : 0.34) + 0.07 * Math.sin(c), l.junta.z + (l.tras ? -0.12 : 0.10) + 0.17 * Math.cos(c)); qs = lerp(-0.9, 0.7, 0.5 + 0.5 * Math.cos(c)); qt = -0.5; }
        const k = livre, wx = e.x + (cs * L.x + sn * L.z) * S, wz = e.z + (-sn * L.x + cs * L.z) * S, wy = base + L.y * S; px = lerp(px, wx, k); py = lerp(py, wy, k); pz = lerp(pz, wz, k); psi = lerp(psi, qs, k); teta = lerp(teta, qt, k); if (k > 0.9) { l.p.set(wx, chao(wx, wz), wz); l.no = false; l.ini.copy(l.p); }
      }
      this.#pata(l, _p.set(px, py, pz), psi, teta, frente, lat, S);
    }
    this.reinicia = false;
    if (na < 0.4 && ar < 0.5) for (let i = 1; i < NC; i++) { // a cauda descansa no chão em vez de atravessá-lo
      const c = this.cauda[i - 1], p = _a.setFromMatrixPosition(this.cauda[i].matrixWorld), y = chao(p.x, p.z) + 0.045 * S; if (p.y < y) { c.rotation.x += clamp((y - p.y) / (this.cauda[i].position.length() * S), 0, 0.7); c.updateMatrixWorld(true); } }
    this.#pontos();
  }

  /** cinemática inversa da pata: ombro/quadril → cotovelo/joelho → pulso/jarrete → dedos */
  #pata(l, alvo, psi, teta, fr, lat, S) {
    if (l.esc) { // a escápula acompanha o braço
      _s.setFromMatrixPosition(l.a.matrixWorld); const dz = (alvo.x - _s.x) * fr.x + (alvo.z - _s.z) * fr.z, dy = Math.max(0.12, _s.y - alvo.y), an = Math.atan2(dz, dy) - Math.atan2(l.casa.z - l.junta.z, l.junta.y - l.casa.y); l.esc.rotation.x = clamp(-an * 0.44, -0.46, 0.46); l.esc.updateWorldMatrix(false, true); }
    const Qp = _q.setFromRotationMatrix(l.pai.matrixWorld).normalize(), qi = _qi.copy(Qp).invert(), sp = Math.sin(psi), cp = Math.cos(psi); _s.setFromMatrixPosition(l.a.matrixWorld); _m.set(fr.x * sp, -cp, fr.z * sp).normalize();
    const La = l.La * S, Lb = l.Lb * S, Lc = l.Lc * S; _w.copy(alvo).addScaledVector(_m, -Lc).sub(_s); let D = _w.length(); const mx = (La + Lb) * 0.988, mn = Math.abs(La - Lb) + 0.04 * S; if (D > mx) { _w.multiplyScalar(mx / D); D = mx; } else if (D < mn) { _w.multiplyScalar(mn / Math.max(D, 1e-4)); D = mn; }
    const wh = _t.copy(_w).divideScalar(D), d1 = (La * La - Lb * Lb + D * D) / (2 * D), h = Math.sqrt(Math.max(0, La * La - d1 * d1)), po = _b.copy(fr).multiplyScalar(l.tras ? 1 : -1).addScaledVector(lat, l.lado * (l.tras ? 0.22 : 0.10)); if (!l.tras) po.y -= 0.25; po.addScaledVector(wh, -po.dot(wh)).normalize();
    _e.copy(wh).multiplyScalar(d1).addScaledVector(po, h); if (!l.no) { const bf = Math.atan2(((_w.x - _e.x) * fr.x + (_w.z - _e.z) * fr.z), -(_w.y - _e.y)), lim = 1.25; if (!l.tras && bf - psi > lim) { const q = bf - lim; _m.set(fr.x * Math.sin(q), -Math.cos(q), fr.z * Math.sin(q)); teta = Math.max(teta, q * 0.75 - 0.15); } } // o pulso não dobra além do que a pele aguenta
    const A = _a.copy(_e).divideScalar(La).applyQuaternion(qi), B = _w.sub(_e).divideScalar(Lb).applyQuaternion(qi), C = _m.applyQuaternion(qi), Dd = _e.set(fr.x * Math.cos(teta), Math.sin(teta), fr.z * Math.cos(teta)).applyQuaternion(qi);
    l.a.quaternion.setFromUnitVectors(l.a0, A); _q2.copy(l.a.quaternion).invert(); l.b.quaternion.setFromUnitVectors(l.b0, B.applyQuaternion(_q2).normalize()); C.applyQuaternion(_q2); Dd.applyQuaternion(_q2); _q2.copy(l.b.quaternion).invert(); l.c.quaternion.setFromUnitVectors(l.c0, C.applyQuaternion(_q2).normalize()); Dd.applyQuaternion(_q2); _q2.copy(l.c.quaternion).invert(); l.d.quaternion.setFromUnitVectors(l.d0, Dd.applyQuaternion(_q2).normalize());
    l.mb.quaternion.slerpQuaternions(ID, l.b.quaternion, 0.5); l.mc.quaternion.slerpQuaternions(ID, l.c.quaternion, 0.5); l.a.updateMatrixWorld(true);
  }
}
