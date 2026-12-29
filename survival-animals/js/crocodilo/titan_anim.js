// Animação do Orodormeu Giganteus, escrita do zero para um animal de 30 toneladas. Nada nele é rápido: o peso manda.
// Três patas sempre no chão; antes de erguer uma, o corpo se deita sobre as outras. A pata sobe devagar, avança e despenca; o impacto
// afunda o tronco, faz a cabeça acenar e corre pela cauda. Os golpes têm preparo longo e descem de uma vez só.
// Do animador comum vêm apenas o encanamento (cinemática das patas, refeição e nado das patas).
import * as THREE from 'three';
import { clamp, lerp, suave, amortece, anguloCurto, PI2, Mola, ruido } from '../nucleo/util.js';
import { Animador, FRENTE, PESCOCO, NC, MP, MY, MS, baseFC } from './animador.js';

const V = () => new THREE.Vector3(), Qt = () => new THREE.Quaternion(), _a = V(), _b = V(), _c = V(), _d = V(), _t = V(), _p = V(), _n = V(), _w = V(), _q = Qt(), _q2 = Qt(), _qb = Qt(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), G = Math.PI / 180;

/** massa presa a uma mola pouco amortecida: recebe pancadas (`d`) e balança até parar */
class Massa {
  constructor(w, z) { this.w = w; this.z = z; this.v = this.d = 0; }
  passo(alvo, dt) { const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { this.d += ((alvo - this.v) * this.w * this.w - 2 * this.z * this.w * this.d) * h; this.v += this.d * h; } return this.v; }
}
/** instantes, em segundos, de cada golpe de um adulto */
const BOTE = { arma: 0.50, solta: 0.52, fecha: 0.70, fim: 1.60 }, PISAO = { alto: 0.82, bate: 1.02, fim: 1.90 }, RABO = { arma: 0.62, bate: 0.90, fim: 1.90 }, URRO = { inspira: 1.15, sai: 1.38, cala: 4.3, fim: 5.4 };

export class AnimadorTitan extends Animador {
  constructor(modelo) {
    super(modelo); this.pesado = true; this.tBote = BOTE.fecha;
    this.vert = new Massa(8.5, 0.34); this.lat = new Massa(3.0, 0.85); this.incl = new Massa(4.6, 0.50); this.proa = new Massa(6.0, 0.36); this.cabP = new Massa(3.4, 0.42); this.cabY = new Massa(2.4, 0.62); this.rabo = new Massa(2.6, 0.30);
    this.golpeTipo = 'pisao'; this.lev = 0; this.tVida = 4; this.vida = null; this.pesoL = 1; this.urro = 0; this.puxaAr = 0; this.treme = 0; this.dorme = 0;
    for (const l of this.patas) { l.omb0 = l.a.position.y; l.omb = 0; l.garra = 0; }
  }
  medidas(S = this.m.escala) { super.medidas(S); const j = Math.min(1, S); this.fMax = 0.98 / Math.sqrt(S); this.lento = S < 1 ? lerp(1.7, 1, (j - 0.24) / 0.76) : 1 / S ** 0.30; }

  // ---------------------------------------------------------------- ordens
  morder() { if (this.tMordida >= 0 || this.tGarra >= 0 || this.ref || this.mole) return false; this.tRugido = -1; this.tMordida = 0; this._estalou = false; return true; }
  /** pisão com as duas patas da frente; se o alvo estiver atrás, varre com a cauda */
  garra(lado, atras = false) { if (this.ref || this.mole || this.levando || this.tMordida >= 0 || this.tGarra >= 0) return false; this.tRugido = -1; this.tGarra = 0; this.golpeTipo = atras ? 'rabada' : 'pisao'; this.gLado = lado || -this.gLado; this._arranhou = false; return true; }
  /** nada derruba este corpo: a mordida alheia mal o balança */
  impacto(lado, f) { this.golpeT = 0; this.golpeL = lado; this.golpeF = f * 0.35; this.incl.d += lado * 0.10 * f; }
  reposiciona() { super.reposiciona(); for (const m of [this.vert, this.lat, this.incl, this.proa, this.cabP, this.cabY]) if (m) m.v = m.d = 0; }

  /** a pata bateu no chão: o tronco afunda, a cabeça acena e a onda segue pela cauda */
  #baque(l, f, x, z) { const S = this.S; this.vert.d -= 0.34 * f * Math.sqrt(S); this.proa.d += (l.tras ? 0.060 : -0.085) * f; this.incl.d -= l.lado * 0.085 * f; if (!l.tras) { this.cabP.d -= 0.30 * f; this.cabY.d += l.lado * 0.10 * f; } else this.rabo.d -= 0.22 * f; l.garra = 1; this.eventos.pisar?.(l, x, z, f); }

  atualiza(dt, e, chao) {
    if (this.mole) { this.mole.passo(dt, e, chao); return; }
    const o = this.o, c = this.cfg, S = this.S, t = (this.tempo += dt), av = Math.abs(e.vel), nadar = e.nadar, terra = 1 - nadar, H = this.centro, kt = this.lento;
    const mo = (this.mo = amortece(this.mo, e.morto ?? 0, 1.0, dt)), am = (this.am = amortece(this.am, e.ameaca ?? 0, 1.8, dt)); this.golpeT += dt; const gq = this.golpeF * this.golpeL * Math.exp(-3.4 * this.golpeT) * Math.sin(this.golpeT * 8);
    this.dorme = amortece(this.dorme, e.dorme ? 1 : 0, 0.7, dt); const so = this.dorme; this.kCava = 0;

    // ---------- ritmo: passo de elefante, sempre com três apoios ----------
    const vEf = av + Math.abs(e.giro) * 0.60 * this.tronco, mov = vEf > 0.07 * Math.min(1, S * 1.4); this.kr = amortece(this.kr, suave(this.vAnda * 1.3, this.vCorre * 0.9, av), 1.6, dt); const kr = this.kr;
    this.andar = amortece(this.andar, mov ? clamp(vEf / (this.vAnda * 0.7), 0, 1) : 0, 2.6, dt); const an = this.andar, duty = lerp(0.80, 0.66, kr), offF = lerp(0.23, 0.17, kr);
    const E = lerp(this.excAnda * lerp(0.62, 1, clamp(vEf / this.vAnda, 0, 1)), this.excCorre, kr), f = Math.min(vEf * duty / E, this.fMax); if (mov) this.fase = (this.fase + f * dt) % 1; this.freq = mov ? f : 0; const phi = this.fase * PI2;
    this.faseNado = (this.faseNado + dt * (0.20 + 0.20 * av / Math.sqrt(Math.min(1, S))) * (0.3 + 0.7 * suave(0.05, 0.6, av)) * kt) % 1000; const wN = this.faseNado * PI2;

    // ---------- golpes ----------
    let mJ = 0, zB = 0, nB = 0, pB = 0, yB = 0, mP = 0; const bt = this.tMordida >= 0;
    if (bt) {
      const b = (this.tMordida += dt * kt), ar = suave(0, BOTE.arma, b), l = suave(BOTE.solta, BOTE.fecha, b), rec = suave(0.95, BOTE.fim, b), fe = clamp((b - 0.61) / 0.09, 0, 1);
      mJ = 47 * G * suave(0.06, BOTE.arma, b) * (1 - fe * fe * fe); zB = S * (-0.30 * ar * (1 - l) + 0.78 * l * (1 - rec)); nB = 0.34 * ar * (1 - l) - 0.17 * l * (1 - rec); pB = 0.045 * ar * (1 - l) - 0.050 * l * (1 - rec);
      if (b > BOTE.fecha) { const q = b - BOTE.fecha; yB = 0.13 * Math.sin(q * 9.5) * Math.exp(-q * 2.4) * this.golpeLadoB; mP = 0.035 * Math.sin(q * 30) * Math.exp(-q * 7); if (!this._estalou) { this._estalou = true; this.golpeLadoB = -this.golpeLadoB; this.vert.d -= 0.30; this.proa.d -= 0.16; this.eventos.estalo?.(); } }
      if (b > BOTE.fim) { this.tMordida = -1; this.boca.fixa(0); }
    }
    let pis = 0, rbA = 0, rbV = 0; this.gE = this.gS = 0;
    if (this.tGarra >= 0) {
      const q = (this.tGarra += dt * kt); if (this.golpeTipo === 'pisao') {
        const cai = clamp((q - PISAO.alto - 0.04) / (PISAO.bate - PISAO.alto - 0.04), 0, 1); pis = suave(0.04, PISAO.alto, q) * (1 - cai * cai); this.gE = pis > 0.001 || q < PISAO.bate ? 1 : 0;
        if (q >= PISAO.bate && !this._arranhou) { this._arranhou = true; this.vert.d -= 1.15 * Math.sqrt(S); this.proa.d -= 0.34; this.cabP.d -= 0.85; this.rabo.d += 0.9; for (const l of this.patas) if (!l.tras) { l.garra = 1; this.eventos.pisar?.(l, l.fixo.x, l.fixo.z, 1.6); } this.eventos.garra?.(this.gLado, 'pisao'); } if (q > PISAO.fim) this.tGarra = -1;
      } else { rbA = suave(0, RABO.arma, q) * (1 - suave(RABO.arma, RABO.bate, q)); rbV = suave(RABO.arma, RABO.bate + 0.12, q) * (1 - suave(1.15, RABO.fim, q)); if (q > RABO.bate && !this._arranhou) { this._arranhou = true; this.eventos.garra?.(this.gLado, 'rabada'); } if (q > RABO.fim) this.tGarra = -1; }
    }
    if (this.tRugido >= 0) { const q = (this.tRugido += dt * kt); this.puxaAr = suave(0, 0.95, q) * (1 - suave(1.05, 1.45, q)); this.urro = suave(URRO.inspira, 1.70, q) * (1 - suave(URRO.cala, 5.1, q)); if (q > URRO.sai && !this._rugiu) { this._rugiu = true; this.eventos.rugido?.(); } if (q > URRO.fim) this.tRugido = -1; } else { this.puxaAr = amortece(this.puxaAr, 0, 3, dt); this.urro = amortece(this.urro, 0, 2.5, dt); }
    const ru = (this.ru = this.urro), pa = this.puxaAr, trem = ru > 0.02 ? Math.sin(t * 58) * ru : 0;

    // ---------- à toa: troca o peso de lado, cheira o ar, levanta e solta a cauda ----------
    const mesa = !!this.alvoBoca || (this.ref && this.ref.tipo === 'arranca'), parado = 1 - an; if (mov || nadar > 0.5 || (e.erguer && !e.dorme) || this.levando || bt || this.tGarra >= 0 || this.tRugido >= 0) { this.ocioso = 0; this.vida = null; this.tVida = Math.max(this.tVida, 1.5); } else this.ocioso += dt;
    if ((this.tVida -= dt) < 0) { this.vida = this.ocioso > 1 && !mesa ? { q: ['peso', 'cheira', 'cauda', 'peso', 'bufa'][Math.floor(Math.random() * (so > 0.5 ? 0 : 5))] ?? 'bufa', t: 0 } : null; this.tVida = 4.5 + 5 * Math.random(); } let chP = 0, chY = 0, caudaE = 0, bufa = 0;
    if (this.vida) { const v = this.vida, q = (v.t += dt); if (v.q === 'peso') { if (q > 0.1 && !v.ok) { v.ok = 1; this.pesoL = -this.pesoL; } if (q > 3) this.vida = null; } else if (v.q === 'cheira') { const k = suave(0, 1.2, q) * (1 - suave(3.4, 4.8, q)); chP = 0.16 * k; chY = 0.42 * k * Math.sin(q * 1.15) * this.pesoL; if (q > 4.8) this.vida = null; } else if (v.q === 'cauda') { caudaE = suave(0, 1.5, q) * (1 - clamp((q - 1.9) / 0.35, 0, 1) ** 2); if (q > 2.25 && !v.ok) { v.ok = 1; this.rabo.d -= 1.2; this.eventos.pisar?.(null, this.tresPontos.ponta.x, this.tresPontos.ponta.z, 0.7); } if (q > 3) this.vida = null; } else { bufa = suave(0, 0.5, q) * (1 - suave(0.55, 0.9, q)); if (q > 0.55 && !v.ok) { v.ok = 1; this.cabP.d -= 0.5; this.eventos.bufa?.(this.tresPontos.focinho, 1); } if (q > 1.2) this.vida = null; } }

    // ---------- deitar: dobra a frente, depois solta o quadril no chão ----------
    const quer = (this.ocioso > (e.dorme ? 0.2 : 9) || mo > 0.3 || (mesa && av < 0.4)) && nadar < 0.3 ? 1 : 0, dA = this.deitar; this.deitar = clamp(this.deitar + clamp((quer - this.deitar) * 2, quer ? 0 : -0.62, quer ? 0.36 : 0) * dt * kt, 0, 1); if (this.deitar < 0.002) this.deitar = 0; const dl = this.deitar;
    const dF = suave(0.02, 0.60, dl), dT = suave(0.42, 0.98, dl); if (dA < 0.90 && dl >= 0.90) { this.vert.d -= 0.5; this.eventos.pisar?.(null, e.x - Math.sin(e.rumo) * H, e.z - Math.cos(e.rumo) * H, 1.1); }
    const hP = lerp(this.cApoio, this.cCorrida, kr) + 0.10 * S * ru * (1 - dF), hF = lerp(hP, this.cDeitado, dF), hT = lerp(lerp(this.cApoio, this.cCorrida, kr), this.cDeitado, dT); this.apoio = (hF + hT) / 2 - this.abaixa;

    // ---------- rumo que a cauda vai repetir com atraso ----------
    const HI = this.hist.length / 2; if (!this.histPronto) { for (let i = 0; i < HI; i++) { this.hist[2 * i] = e.rumo; this.hist[2 * i + 1] = 0; } this._ru = e.rumo; this.histPronto = true; this.ht = 0; } this._ru += anguloCurto(e.rumo - this._ru); this.ht += dt; const Rumo = this._ru; while (this.ht >= 1 / 60) { this.ht -= 1 / 60; this.hi = (this.hi + 1) % HI; this.hist[2 * this.hi] = Rumo; this.hist[2 * this.hi + 1] = this.pit.v; }

    // ---------- tronco: o peso passa de um lado para o outro ----------
    const sx = Math.sin(Rumo), cz = Math.cos(Rumo), cb = H + this.compPescoco + 0.9 * S, lar = this.largura, gT = chao(e.x - sx * H, e.z - cz * H), gF = chao(e.x + sx * H, e.z + cz * H), gM = chao(e.x, e.z), gC = chao(e.x + sx * cb, e.z + cz * cb), gE = chao(e.x + cz * lar, e.z - sx * lar), gD = chao(e.x - cz * lar, e.z + sx * lar);
    const lev = (this.lev = amortece(this.lev, clamp(this._lev ?? 0, -1, 1), 7, dt)), lt = this.lat.passo((-0.125 * lev * an + 0.085 * this.pesoL * parado * (1 - dl)) * S * terra, dt), vt = this.vert.passo((0.016 * Math.sin(phi * 2 + 0.5) * an) * S * terra, dt) * terra, px_ = this.proa.passo(0, dt) * terra, rl = this.incl.passo((0.050 * lev * an - 0.020 * this.pesoL * parado * (1 - dl)) * terra, dt);
    const pSolo = Math.atan2(gF - gT, 2 * H) + (hF - hT - this.baixaFrente * (1 - dl)) / this.tronco, pAgua = clamp(Math.atan2(e.vy, Math.max(av, 0.9)), -0.6, 0.55) + (1 - e.submerso) * (0.03 + (e.ondaP ?? 0) * 0.6) + 0.010 * Math.sin(t * 0.6), pitch = this.pit.passo(lerp(pSolo, pAgua, nadar), dt, lerp(5, 2.6, nadar)) + px_ + pB + 0.25 * pis + 0.035 * ru - 0.03 * pa;
    const rolar = this.rol.passo(lerp(Math.atan2(gE - gD, 2 * lar) * 0.7, clamp(-e.giro * av * 0.08, -0.22, 0.22) + 0.015 * Math.sin(t * 0.5) + (1 - e.submerso) * (e.ondaR ?? 0) * 0.5, nadar), dt, 4) + rl, raiz = this.m.raiz;
    raiz.scale.setScalar(S); raiz.position.set(e.x + cz * lt + sx * zB, e.y + vt + Math.sin(0.25 * pis) * H, e.z - sx * lt + cz * zB); raiz.rotation.set(-pitch * (1 - mo) + mo * 0.05 * Math.sin(t * 0.5), Rumo, rolar + gq * 0.3 + this._mesa(dt, e, nadar) + mo * lerp(0.35, 2.7, nadar));

    // ---------- coluna: couraça rígida, quase não ondula; quem trabalha são ombros e quadris ----------
    const dob = this.dobra.passo(clamp(e.giro * 0.55, -0.40, 0.40), dt, 2.6) + gq * 0.25 + (this._dm ?? 0); this._dm = 0; this.dobras = dob; const aP = lerp(4.6, 6.4, kr) * G * an * terra, aN = 3.6 * G * nadar * lerp(0.35, 1, suave(0.1, 1.2, av)), torce = 0.30 * this.gLado * (rbA * 0.6 - rbV);
    const giroQ = -aP * Math.cos(phi - 0.35) - dob * 0.30 + aN * Math.sin(wN) + torce, giroP = aP * 0.72 * Math.cos(phi + offF * PI2 + Math.PI - 0.35) + dob * 0.46 + aN * 0.35 * Math.sin(wN + 1.5) - torce * 0.4;
    this.flex.passo(terra * clamp(Math.atan2(gF - gM, H) - Math.atan2(gM - gT, H), -0.3, 0.3) * 0.4 + 0.10 * pis, dt, 3.5); o.quadril.position.set(-(giroQ * 0.7 + giroP * 0.3) * H * 0.8 / S, 0, -H / S); o.quadril.rotation.set(this.flex.v * 0.3, giroQ, Math.sin(phi + 0.7) * 3.2 * G * an * terra);
    const dy = (giroP - giroQ) / 4; for (let i = 0; i < 4; i++) o[FRENTE[i]].rotation.set(-this.flex.v * 0.33 * (i > 0 ? 1 : 0), dy, -Math.sin(phi + 0.7 - i * 0.35) * 1.4 * G * an * terra);

    // ---------- pescoço e cabeça: duas toneladas penduradas numa mola ----------
    const lento = parado * (1 - e.submerso * 0.4) * (1 - so), oy = this.cabY.passo(clamp(e.olharY * lerp(0.7, 1, parado), -0.62, 0.62) * (1 - so) + ruido(t * 0.07, 2.2) * 0.30 * lento + dob * 0.45 + chY + 0.055 * Math.cos(phi + 0.6) * an * terra, dt), op = this.cabP.passo(clamp(e.olharP, -0.3, 0.3) * 0.5 + ruido(t * 0.06, 5.5) * 0.05 * lento - 0.020 * Math.sin(phi * 2 + 1.1) * an * terra, dt);
    const yPeito = e.y + Math.sin(pitch) * H, xis = this.compPescoco + 1.0 * S, folga = this.ventre * 0.50, sobe = Math.max(gC + folga - (yPeito + Math.sin(pitch) * xis), 0) / xis, pTerra = clamp(lerp(0.06, -0.10, dl) + 0.06 * kr + sobe - 0.16 * so, -0.40, 0.7), pNado = lerp(c.pescocoNado ?? 0.12, 0, e.submerso) - e.submerso * pitch * 0.25;
    const pe = this.pesc.passo(lerp(pTerra, pNado, nadar) * (1 - mo) + am * 0.20 + ru * lerp(0.46, 0.30, nadar) - pa * 0.22 + chP + bufa * 0.12 - 0.12 * pis, dt, 3.0), nivela = -am * 0.12 - ru * 0.42 + pa * 0.10 + trem * 0.007 - chP * 0.4 + lerp(pe * 0.85 + pitch * 0.75 * (1 - e.submerso), pe * 0.7 + pitch * 0.9 * (1 - e.submerso), nadar) * (1 - 0.35 * dl);
    const M = this.me, yw = (-giroP * 0.85 * (1 - 0.5 * M.a) + oy + yB) * (1 - mo) + gq * 0.4 + am * 0.06 * Math.sin(t * 1.1), wy = [0.34, 0.36, 0.30], wp = [0.55, 0.45, 0];
    for (let i = 0; i < 3; i++) { const b = o[PESCOCO[i]]; b.rotation.set(-(pe * wp[i]) - op * wy[i] - (nB + mP) * [0.45, 0.35, 0.35][i] + (i === 2 ? nivela : 0), yw * wy[i], -rolar * 0.30 * (1 - e.submerso)); if (M.on) { b.rotation.x -= (this.miraP * M.a + M.e) * MP[i]; b.rotation.y += this.miraY * M.a * MY[i] + M.y * MS[i]; b.rotation.z += M.r * MS[i]; } b.position.copy(this.dorsal[PESCOCO[i]]); }

    // ---------- fôlego: fole lento, sentido nas costelas, na garganta e no maxilar ----------
    this.esforco = amortece(this.esforco, clamp(kr + nadar * suave(1.2, 3, av) * 0.7, 0, 1), this.esforco < kr ? 0.3 : 0.07, dt); this.respF = lerp(lerp(0.135, 0.075, so), 0.36, this.esforco); const antes = this.resp; this.resp += dt * this.respF * kt * (1 - e.submerso * 0.92) * (1 - mo) * (1 - Math.max(pa, ru)); if (Math.floor(this.resp + 0.52) !== Math.floor(antes + 0.52) && e.submerso < 0.5) { this.eventos.respirar?.(this.esforco); this.eventos.bufa?.(this.tresPontos.focinho, lerp(0.35, 0.8, this.esforco)); }
    const r = this.resp % 1, insp = r < 0.46 ? suave(0, 0.46, r) : 1 - suave(0.50, 0.94, r), amp = lerp(0.036, 0.058, Math.max(this.esforco, so * 0.6)) * (1 - 0.8 * e.submerso); o.caixa_toracica.scale.set(1 + insp * amp * 1.3 + pa * 0.095 + ru * 0.030 + trem * 0.010, 1 + insp * amp + pa * 0.070 + ru * 0.02 + trem * 0.010, 1);
    this._gy ??= o.garganta.position.y; o.garganta.position.y = this._gy - 0.05 * insp * amp * 10 - pa * 0.06 - ru * 0.10 + trem * 0.018 - M.g * 0.10; if (this.ocioso > 14 && so < 0.1 && nadar < 0.5) { if ((this.proxBocejo -= dt) < 0) { this.bocejo = 6; this.proxBocejo = 30; } } else this.bocejo = Math.min(this.bocejo, 0.4); this.bocejo = Math.max(0, this.bocejo - dt);
    const bj = this.bocejo > 0 ? 30 * Math.sin(clamp((6 - this.bocejo) / 6, 0, 1) * Math.PI) ** 1.3 : 0, alvoB = (1.6 * (1 - so) + bj + (1.5 + 6 * this.esforco) * insp * terra * (1 - so)) * G + (e.abrirBoca ?? 0) + am * (15 + 1.5 * Math.sin(t * 2.2)) * G + mo * 9 * G + ru * (43 + 1.4 * Math.sin(t * 58)) * G + bufa * 5 * G, bc = this.boca.passo(alvoB, dt, ru > 0.05 ? 4.5 : 2.4);
    this.aberta = bt ? Math.max(mJ, this.tMordida > BOTE.fecha ? 0.012 : bc * (1 - suave(0, 0.3, this.tMordida))) : this.ref ? M.j : Math.max(bc, this.carga * M.seg); if (o.boca) { const q = o.boca.userData, a = this.aberta * 0.5; o.boca.position.y = q.y0 - Math.sin(a) * q.L; } o.mandibula.rotation.x = this.aberta - this.boca0;

    // ---------- cauda: toneladas de atraso; varre devagar, arrasta a ponta e guarda cada baque ----------
    const rb = this.rabo.passo(0, dt); raiz.updateMatrixWorld(true); _a.setFromMatrixPosition(o.quadril.matrixWorld); let px = _a.x, py = _a.y, pz = _a.z; _e.setFromQuaternion(o.quadril.getWorldQuaternion(_q), 'YXZ'); let thA = Rumo + anguloCurto(_e.y - Rumo), roA = _e.x, rlA = _e.z, sAc = 0; _q.setFromEuler(_e); const velT = Math.max(av, 1.1) * 0.85, th0 = thA, aW = lerp(12, 15, kr) * G * an * terra, aS = 19 * G * lerp(0.4, 1, suave(0.1, 1.3, av)) * nadar, gl = this.gLado;
    for (let i = 0; i < NC; i++) {
      const u = (i + 1) / NC, L = this.segCauda[i]; sAc += L; let th = this._historico(sAc / velT, 0) + (th0 - Rumo) * Math.exp(-u * 3) + aW * Math.sqrt(u) * Math.sin(phi - u * 2.6 - 1.9) + aS * u * Math.sin(wN - u * 4.2 - 0.5) + (0.16 * Math.sin(t * 0.32 - u * 2.2) + 0.10 * ruido(t * 0.09 + 3, u)) * u * u * parado * (1 - so) + 0.35 * so * u * u * this.pesoL;
      th += gl * (1.15 * rbA * u - 2.1 * rbV * Math.pow(u, lerp(2.4, 0.9, clamp((this.tGarra - RABO.arma) / 0.45, 0, 1)))) + am * 0.22 * Math.sin(t * 1.3 - u * 2.4) * u * u; th = thA + clamp(th - thA, -0.24, 0.24);
      const dxs = -Math.sin(th) * L, dzs = -Math.cos(th) * L, g = chao(px + dxs, pz + dzs) + this.raioCauda[Math.min(i + 1, NC - 1)], rg = Math.asin(clamp((g - py) / L, -0.9, 0.9)); let ra = -this._historico(sAc / velT * 0.8, 1) - 0.04 * (1 - e.submerso) * u; ra = Math.max(ra, rg); const desce = Math.max(rg, -0.10 - 0.34 * suave(0, 0.45, u)); /* a raiz grossa da cauda desce em rampa, não em degrau */
      const arco = Math.sin(Math.min(1, u * 1.35) * Math.PI); let ro = lerp(desce, ra, nadar) + arco * (0.10 * ru + 0.16 * caudaE + 0.13 * (rbA + rbV) + 0.05 * an * (1 - u)) + rb * 0.10 * Math.sin(u * 5 - 0.6) * (1 - u * 0.5); ro = roA + clamp(ro - roA, -0.13, 0.13); this.rhoC[i] = ro = this._cp ? amortece(this.rhoC[i], ro, 9, dt) : ro; if (ro < rg - 0.02) this.rhoC[i] = ro = Math.min(rg, roA + 0.24);
      rlA *= 0.80; _e.set(ro, th, rlA, 'YXZ'); _q2.setFromEuler(_e); this.cauda[i].quaternion.copy(_q).invert().multiply(_q2); _q.copy(_q2); const cr = Math.cos(ro); px += dxs * cr; pz += dzs * cr; py += Math.sin(ro) * L; thA = th; roA = ro; if (i === 8) this.tresPontos.caudaMeio.set(px, py, pz);
    }
    this._cp = true; this.tresPontos.ponta.set(px, py, pz);

    this.#pisa(dt, e, chao, { duty, offF, f, mov, kr, av, nadar, sx, cz, Rumo, t, pis }); raiz.updateMatrixWorld(true);
    const T = this.tresPontos; T.cabeca.setFromMatrixPosition(o.cabeca.matrixWorld); T.focinho.set(0, 0.02, this.focinhoZ * 0.96).applyMatrix4(o.cabeca.matrixWorld); T.peito.setFromMatrixPosition(o.peito.matrixWorld); T.quadril.setFromMatrixPosition(o.quadril.matrixWorld); T.meio.setFromMatrixPosition(o.torax_1.matrixWorld);
    if (o.boca) this.pBoca.setFromMatrixPosition(o.boca.matrixWorld); if (this.tGarra >= 0) { if (this.golpeTipo === 'pisao') this.pGarra.set(e.x + sx * (H + 0.7 * S), chao(e.x + sx * H, e.z + cz * H) + 0.3 * S, e.z + cz * (H + 0.7 * S)); else this.pGarra.copy(T.ponta); } this._apontaBoca(dt);
  }

  /** patas de coluna: descolam o calcanhar, sobem devagar, avançam penduradas e despencam de uma vez */
  #pisa(dt, e, chao, k) {
    const { duty, offF, f, mov, kr, av, nadar, sx, cz, Rumo, t, pis } = k, cfg = this.cfg, H = this.centro, S = this.S, qR = this.m.raiz.quaternion, an = this.andar, dl = this.deitar, nb = suave(0.05, 0.95, nadar), off = { HL: 0, FL: offF, HR: 0.5, FR: offF + 0.5 }, recolhe = (this.recolhe = amortece(this.recolhe ?? 0, suave(0.25, 1.1, av), 1.6, dt)); let ar = 0, tenso = 0, lev = 0; for (const l of this.patas) if (l.modo === 'balanco') ar++;
    for (const l of this.patas) {
      // o ombro (ou o quadril) do lado carregado sobe pela pele: é o que faz o passo parecer pesado
      l.omb = amortece(l.omb, l.modo === 'apoio' ? an : -0.5 * an, 6, dt); l.a.position.y = l.omb0 + (l.tras ? 0.030 : 0.062) * l.omb; const meia = this.meiaDe?.get(l) ?? this.#meia(l); meia.position.y = l.a.position.y; l.garra = amortece(l.garra, 0, 2.6, dt);
      if (nb < 1) {
        l.pai.updateWorldMatrix(false, false); const quadril = _d.copy(l.a.position).applyMatrix4(l.pai.matrixWorld).clone(), lat = (l.tras ? cfg.latTras : cfg.latFrente) * S * lerp(1, l.tras ? 1.22 : 1.34, dl), az = l.a.position.z * S, zc = (l.tras ? -H + az + cfg.zTras * S : H + az + cfg.zFrente * S) + (l.tras ? 0.30 : 0.42) * S * dl, xc = l.lado * lat;
        const nx = e.x + cz * xc + sx * zc, nz = e.z - sx * xc + cz * zc, vx = e.vx + e.giro * (nz - e.z), vz = e.vz - e.giro * (nx - e.x), meio = mov ? duty / (2 * Math.max(f, 0.12)) : 0, p = (this.fase + off[l.id]) % 1, abre = (l.tras ? cfg.abrePe : cfg.abreMao) * G; if (!l.pronto) { l.pronto = true; l.fixo.set(nx, 0, nz); l.modo = 'apoio'; l.rumo = Rumo; l.normal.set(0, 1, 0); l.alto = l.rol = 0; }
        const vMax = lerp(this.excAnda, this.excCorre, kr) * 0.5, solto = 0.78 / this.lento, durB = mov ? Math.min(solto, (1 - duty) / Math.max(f, 0.12)) : solto;
        if (l.modo === 'apoio') { const erro = Math.hypot(l.fixo.x - nx, l.fixo.z - nz); l.tApoio += dt; if ((mov && p >= duty && (ar < 2 || kr > 0.4)) || (!mov && (erro > (dl > 0.05 ? 0.12 : 0.17) * S || Math.abs(anguloCurto(Rumo - l.rumo)) > 0.30) && ar === 0) || (l.forca && ar < 2) || erro > 1.05 * l.L) { l.modo = 'balanco'; l.t = 0; l.de.copy(l.fixo); l.rumoDe = l.rumo; l.forca = false; l.cedo = !(mov && p >= duty); ar++; } }
        const ergue = !l.tras && pis > 0.001 ? pis : 0;
        if (l.modo === 'balanco') {
          l.t = mov && p >= duty && !l.cedo ? Math.max(l.t, (p - duty) / (1 - duty)) : l.t + dt / durB; const resta = mov ? (1 - clamp(l.t, 0, 1)) * (l.cedo ? durB : (1 - duty) / Math.max(f, 0.12)) : 0; l.para.set(nx + vx * meio, 0, nz + vz * meio); { const d = Math.hypot(l.para.x - nx, l.para.z - nz); if (d > vMax) { l.para.x = nx + (l.para.x - nx) * vMax / d; l.para.z = nz + (l.para.z - nz) * vMax / d; } }
          { const gy = chao(l.para.x, l.para.z), dy = quadril.y - gy - l.sola, al = Math.sqrt(Math.max((0.955 * l.L) ** 2 - dy * dy, (0.22 * l.L) ** 2)), hx = l.para.x - quadril.x, hz = l.para.z - quadril.z, hd = Math.hypot(hx, hz); if (hd > al) { l.para.x = quadril.x + hx * al / hd; l.para.z = quadril.z + hz * al / hd; } } l.para.x += vx * resta; l.para.z += vz * resta;
          const s = clamp(l.t, 0, 1), q = suave(0.14, 0.86, s), cai = clamp((s - 0.74) / 0.26, 0, 1), arco = suave(0.03, 0.50, s) * (1 - cai * cai); l.fixo.lerpVectors(l.de, l.para, q); l.alto = arco * (l.tras ? 0.185 : 0.225) * S * lerp(l.cedo && !mov ? 0.6 : 1, 1.15, kr); const fora = arco * 0.07 * S * l.lado; l.fixo.x += cz * fora; l.fixo.z -= sx * fora; l.rumo = l.rumoDe + anguloCurto(Rumo - l.rumoDe) * q; l.rol = lerp(l.rolIni ?? 0, 0.42, suave(0, 0.22, s)) * (1 - suave(0.34, 0.74, s)) - 0.16 * suave(0.50, 0.76, s) * (1 - suave(0.90, 1, s)); lev += l.lado * arco;
          if (l.t >= 1) { l.modo = 'apoio'; l.tApoio = 0; l.cedo = false; l.alto = 0; l.fixo.copy(l.para); l.rol = 0; l.rumo = Rumo; if (nadar < 0.6 && !ergue) this.#baque(l, mov ? lerp(0.8, 1.15, kr) : 0.55, l.fixo.x, l.fixo.z); }
        } else { l.alto = 0; const u = mov ? clamp((p / duty - 0.72) / 0.28, 0, 1) : 0; l.rol = amortece(l.rol, 0.34 * u * u * an, 12, dt); l.rolIni = l.rol; }
        let gx = l.fixo.x, gz = l.fixo.z, sobe = l.alto, rol = l.rol; if (ergue) { const fx = nx + sx * 0.34 * S, fz = nz + cz * 0.34 * S, m = suave(0, 0.35, ergue); gx = lerp(gx, fx, m); gz = lerp(gz, fz, m); sobe = Math.max(sobe, 1.02 * S * ergue); rol = lerp(rol, 0.30, m); l.fixo.x = gx; l.fixo.z = gz; l.rumo = Rumo; l.modo = 'apoio'; }
        const g = chao(gx, gz), eN = 0.24 * Math.min(1, S); _n.set(chao(gx - eN, gz) - chao(gx + eN, gz), 2 * eN, chao(gx, gz - eN) - chao(gx, gz + eN)).normalize(); l.normal.lerp(_n, 1 - Math.exp(-9 * dt)).normalize(); const ang = l.rumo + l.lado * abre * (1 + 1.8 * dl); _a.set(Math.sin(ang), 0, Math.cos(ang)); const fr = _a.addScaledVector(l.normal, -_a.dot(l.normal)).normalize(), latv = _b.crossVectors(l.normal, fr).normalize();
        const poe = () => { const cR = Math.cos(rol), sR = Math.sin(rol); return _t.set(gx, g + sobe, gz).addScaledVector(l.normal, l.sola * cR + l.comp * sR).addScaledVector(fr, l.comp * (1 - cR) + l.sola * sR); }; poe();
        if (l.modo === 'apoio' && !ergue) for (let q = 0, D = _t.distanceTo(quadril); q < 8 && rol < 0.9 && D > 0.984 * l.L; q++) { rol += 0.10; poe(); const n = _t.distanceTo(quadril); if (n >= D) { rol -= 0.10; poe(); l.forca = true; break; } D = n; } l.rol = ergue ? l.rol : rol;
        const cima = _c.copy(l.normal).applyAxisAngle(latv, rol), frr = _p.copy(fr).applyAxisAngle(latv, rol), qPe = _q2.copy(baseFC(frr, cima, _qb).multiply(l.invP)); this._ik(l, quadril, _t, _w.copy(l.polo).applyQuaternion(qR), qPe); if (l.modo === 'apoio') { if (l.dobra > 0.992 && !ergue && this.tMordida < 0) l.forca = true; tenso = Math.max(tenso, l.dobra); }
      }
      if (nb > 0) this._remo(l, t * 0.55, recolhe, e, chao); if (nb <= 0) { l.a.quaternion.copy(l.qa); l.b.quaternion.copy(l.qb); l.c.quaternion.copy(l.qc); } else if (nb >= 1) { l.a.quaternion.copy(l.fa); l.b.quaternion.copy(l.fb); l.c.quaternion.copy(l.fc); } else { l.a.quaternion.slerpQuaternions(l.qa, l.fa, nb); l.b.quaternion.slerpQuaternions(l.qb, l.fb, nb); l.c.quaternion.slerpQuaternions(l.qc, l.fc, nb); }
      l.d.quaternion.setFromAxisAngle(l.eixoPe, l.dedos0 - l.rol * 0.9 * (1 - nb) + (l.modo === 'balanco' ? 0.30 * clamp(l.alto / (0.2 * S), 0, 1) : 0) - 0.16 * l.garra); // dedos pendem no ar e se abrem no baque
    }
    this._lev = lev; this.abaixa = amortece(this.abaixa, suave(0.955, 1.0, tenso) * 0.08 * this.cApoio * (1 - nadar), 5, dt); for (const [m, j] of this.meias) m.quaternion.identity().slerp(j.quaternion, 0.5);
  }
  /** osso de dobra que acompanha o ombro de cada pata */
  #meia(l) { this.meiaDe ??= new Map(); const m = this.o['meia_' + l.a.name]; this.meiaDe.set(l, m); return m; }
}
AnimadorTitan.prototype.golpeLadoB = 1;

/** cada corpo com o seu jeito de andar */
export const criaAnimadorCroc = (m) => (m.cfg.titan ? new AnimadorTitan(m) : new Animador(m));
