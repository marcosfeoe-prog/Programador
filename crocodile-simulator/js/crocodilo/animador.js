// Animação 100% procedural do crocodilo.
// Camadas: apoio no solo → ondulação da coluna → cauda (atraso + onda) → patas (IK com pés travados no chão)
//          → cabeça/olhar → respiração, garganta e mandíbula.
import * as THREE from 'three';
import { clamp, lerp, suave, amortece, anguloCurto, PI2, Mola, ruido } from '../nucleo/util.js';

const V = () => new THREE.Vector3(), Qt = () => new THREE.Quaternion();
const _m = new THREE.Matrix4(), _a = V(), _b = V(), _c = V(), _d = V(), _t = V(), _p = V(), _k = V(), _n = V(), _u = V(), _w = V(), _q = Qt(), _q2 = Qt(), _qa = Qt(), _qb = Qt(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), Y = new THREE.Vector3(0, 1, 0);
const G = Math.PI / 180;
/** quaternion de uma base ortonormal construída de (x, n) */
function base(x, n, alvo) { _u.copy(x); _w.crossVectors(_u, n).normalize(); _n.crossVectors(_w, _u); _m.makeBasis(_u, _n, _w); return alvo.setFromRotationMatrix(_m); }
/** base a partir de frente/cima */
function baseFC(f, c, alvo) { _w.copy(f).addScaledVector(c, -f.dot(c)).normalize(); _u.crossVectors(c, _w).normalize(); _m.makeBasis(_u, _k.copy(c), _w); return alvo.setFromRotationMatrix(_m); }

const FRENTE = ['lombar', 'torax_1', 'torax_2', 'peito'], PESCOCO = ['pescoco_1', 'pescoco_2', 'cabeca'];
const NC = 18, HIST = 256;

export class Animador {
  constructor(modelo) {
    this.m = modelo; const o = this.o = modelo.ossos, c = this.cfg = modelo.cfg, inf = this.info = modelo.info;
    this.cauda = Array.from({ length: NC }, (_, i) => o[`cauda_${String(i + 1).padStart(2, '0')}`]);
    this.raioCauda = this.cauda.map((b) => inf.raio_ventral[b.name] * 0.92);
    this.segCauda = this.cauda.map((b, i) => (i < NC - 1 ? Math.abs(this.cauda[i + 1].position.z) : Math.abs(b.position.z)));
    this.dorsal = {}; for (const n of [...FRENTE, ...PESCOCO]) this.dorsal[n] = o[n].position.clone();
    this.tronco = FRENTE.reduce((s, n) => s + o[n].position.z, 0);           // quadril → cintura escapular
    this.centro = this.tronco * 0.5;
    this.compPescoco = PESCOCO.reduce((s, n) => s + o[n].position.z, 0);
    this.focinhoZ = inf.focinho[2] - this.tronco - this.compPescoco;
    this.eixo0 = inf.altura_eixo;
    // patas
    const L = (id, A, B, C, D, lado, tras) => {
      const p = inf.patas[id], a = o[A], b = o[B], cc = o[C], d = o[D], rB = b.position.clone(), rC = cc.position.clone();
      const t0 = rB.clone().add(rC).normalize(), p0 = rB.clone().addScaledVector(t0, -rB.dot(t0)).normalize(), n0 = new THREE.Vector3().crossVectors(p0, t0).normalize();
      const up = new THREE.Vector3(...p.up).normalize(), fr = new THREE.Vector3(...p.frente).normalize();
      const l = { id, a, b, c: cc, d, lado, tras, pai: a.parent, rB, rC, l1: rB.length(), l2: rC.length(), sola: -p.sola,
        invA: base(rB.clone().normalize(), n0, Qt()).clone().invert(), invB: base(rC.clone().normalize(), n0, Qt()).clone().invert(), invP: baseFC(fr, up, Qt()).clone().invert(),
        comp: 0.16, fixo: V(), de: V(), para: V(), rumo: 0, rumoDe: 0, modo: 'apoio', t: 1, tempo: 0.3, peso: 1, normal: new THREE.Vector3(0, 1, 0), alvo: V(), rol: 0, pronto: false, dist: 0 };
      l.L = l.l1 + l.l2; l.comp = Math.max(0.09, d.position.length() * 1.35); // tornozelo → bola do pé
      l.nx = lado * (tras ? c.latTras ?? 0 : c.latFrente ?? 0); l.nz = 0; return l;
    };
    this.patas = [L('HL', 'coxa_E', 'perna_E', 'pe_E', 'dedos_pe_E', 1, true), L('HR', 'coxa_D', 'perna_D', 'pe_D', 'dedos_pe_D', -1, true), L('FL', 'braco_E', 'antebraco_E', 'mao_E', 'dedos_mao_E', 1, false), L('FR', 'braco_D', 'antebraco_D', 'mao_D', 'dedos_mao_D', -1, false)];
    this.fase = 0; this.faseNado = 0; this.tempo = 0; this.kr = 0; this.andar = 0; this.deitar = 0; this.ocioso = 0; this.apoio = c.apoio; this.baixaFrente = c.baixaFrente ?? 0.03;
    this.hist = new Float32Array(HIST * 2); this.hi = 0; this.ht = 0; this.histPronto = false;
    this.rhoC = new Float32Array(NC); this.pit = new Mola(0, 7); this.rol = new Mola(0, 6); this.dobra = new Mola(0, 6); this.olhoY = new Mola(0, 5); this.olhoP = new Mola(0, 6); this.pesc = new Mola(0, 7); this.flex = new Mola(0, 6);
    this.resp = 0; this.respF = 0.22; this.esforco = 0; this.boca = new Mola(0, 9); this.bocejo = 0; this.proxBocejo = 11; this.tMordida = -1; this.abano = 0; this.abanoT = 4; this.abanoA = 0; this.nadoB = 0; this.dobras = 0;
    this.eventos = { pisar: null, estalo: null, respirar: null }; this.escalaTempo = 1;
    this.tresPontos = { cabeca: V(), focinho: V(), peito: V(), quadril: V(), meio: V(), ponta: V(), caudaMeio: V() };
  }
  morder() { if (this.tMordida >= 0 && this.tMordida < 0.55) return false; this.tMordida = 0; this._estalou = false; return true; }
  get mordendo() { return this.tMordida >= 0; }
  reposiciona() { this.histPronto = false; for (const l of this.patas) l.pronto = false; }

  #historico(tau, k) { // rumo (k=0) ou inclinação (k=1) há `tau` segundos
    const f = clamp(tau * 60, 0, HIST - 3), i = Math.floor(f), r = f - i, a = (this.hi - i + HIST) % HIST, b = (a - 1 + HIST) % HIST; return lerp(this.hist[2 * a + k], this.hist[2 * b + k], r);
  }

  /**
   * @param {number} dt segundos
   * @param {object} e estado físico: x,y,z (centro do tronco, y = eixo da coluna), rumo, vel, giro, vy, nadar 0..1, naAgua 0..1, submerso 0..1, olharY, olharP, corrida 0..1
   * @param {(x:number,z:number)=>number} chao altura do solo
   */
  atualiza(dt, e, chao) {
    const o = this.o, c = this.cfg, t = (this.tempo += dt), v = Math.max(e.vel, 0), av = Math.abs(e.vel), nadar = e.nadar, terra = 1 - nadar;
    // ---------- ritmo ----------
    const vEf = av + Math.abs(e.giro) * 0.55 * this.tronco * 1.1, mov = vEf > 0.06;
    this.kr = amortece(this.kr, suave(c.anda * 1.25, c.corre * 0.82, av), 6, dt); const kr = this.kr;
    this.andar = amortece(this.andar, mov ? clamp(vEf / (c.anda * 0.8), 0, 1) : 0, 5, dt);
    const duty = lerp(0.70, 0.47, kr), offF = lerp(0.38, 0.5, kr);
    const E = c.exc * lerp(0.62, 1, clamp(vEf / c.anda, 0, 1)) * lerp(1, 1.5, kr); let f = vEf * duty / E; f = Math.min(f, 2.9);
    if (mov) this.fase = (this.fase + f * dt) % 1; this.freq = mov ? f : 0;
    this.faseNado = (this.faseNado + dt * (0.42 + 0.44 * av) * (0.25 + 0.75 * suave(0.05, 0.6, av)) / Math.max(1, this.m.cfg.compNado ?? 1)) % 1000;
    // ocioso → deita com o ventre no chão
    if (mov || nadar > 0.5 || e.erguer) this.ocioso = 0; else this.ocioso += dt;
    const querDeitar = this.ocioso > 2.6 && nadar < 0.3 ? 1 : 0; this.deitar = amortece(this.deitar, querDeitar, querDeitar ? 1.5 : 6.5, dt); if (this.deitar < 0.001) this.deitar = 0;
    const balanco = Math.sin(this.fase * PI2 * 2 + 0.6) * lerp(0.006, 0.020, kr) * this.andar * terra;
    this.apoio = lerp(lerp(c.apoio, c.apoioCorrida, kr), c.deitado, suave(0, 1, this.deitar)) + balanco;

    // ---------- histórico de rumo (a cauda segue a trajetória do corpo) ----------
    if (!this.histPronto) { for (let i = 0; i < HIST; i++) { this.hist[2 * i] = e.rumo; this.hist[2 * i + 1] = 0; } this._ru = e.rumo; this.histPronto = true; this.ht = 0; }
    this._ru += anguloCurto(e.rumo - this._ru); this.ht += dt; const Rumo = this._ru;
    while (this.ht >= 1 / 60) { this.ht -= 1 / 60; this.hi = (this.hi + 1) % HIST; this.hist[2 * this.hi] = Rumo; this.hist[2 * this.hi + 1] = this.pit.v; }

    // ---------- inclinação do tronco ----------
    const sx = Math.sin(Rumo), cz = Math.cos(Rumo), H = this.centro;
    const gT = chao(e.x - sx * H, e.z - cz * H), gF = chao(e.x + sx * H, e.z + cz * H), gM = chao(e.x, e.z), gC = chao(e.x + sx * (H + this.compPescoco + 0.35), e.z + cz * (H + this.compPescoco + 0.35));
    const lar = this.info.meia_largura, gE = chao(e.x + cz * lar, e.z - sx * lar), gD = chao(e.x - cz * lar, e.z + sx * lar);
    const pSolo = Math.atan2(gF - gT, 2 * H) - this.baixaFrente * (1 - this.deitar) / this.tronco + kr * 0.03 * Math.sin(this.fase * PI2 * 2 + 1.2);
    const pAgua = clamp(Math.atan2(e.vy, Math.max(av, 0.9)), -0.95, 0.85) + (1 - e.submerso) * 0.045 + 0.012 * Math.sin(t * 0.9);
    const pitch = this.pit.passo(lerp(pSolo, pAgua, nadar), dt, lerp(8, 4.2, nadar));
    const rSolo = Math.atan2(gE - gD, 2 * lar) * 0.75 + Math.sin(this.fase * PI2 + 0.9) * lerp(2.2, 3.6, kr) * G * this.andar, rAgua = clamp(-e.giro * av * 0.10, -0.32, 0.32) + 0.02 * Math.sin(t * 0.77);
    const rolar = this.rol.passo(lerp(rSolo, rAgua, nadar), dt);
    const raiz = this.m.raiz; raiz.position.set(e.x, e.y, e.z); raiz.rotation.set(-pitch, Rumo, rolar);

    // ---------- coluna: ondulação lateral + curva da direção ----------
    const phi = this.fase * PI2, aP = lerp(8.5, 12.5, kr) * G * this.andar * terra, dob = this.dobra.passo(clamp(e.giro * lerp(0.42, 0.5, nadar), -0.62, 0.62), dt, 5.5); this.dobras = dob;
    const kN = nadar * lerp(0.25, 1, suave(0.1, 1.2, av)), wN = this.faseNado * PI2, aN = lerp(3.2, 5.8, suave(1, 4.5, av)) * G * kN;
    const giroQ = -aP * Math.cos(phi) - dob * 0.34 + aN * Math.sin(wN), giroP = aP * 0.85 * Math.cos(phi + offF * PI2 + Math.PI) + dob * 0.42 + aN * 0.35 * Math.sin(wN + 1.5);
    this.flex.passo(terra * clamp(Math.atan2(gF - gM, H) - Math.atan2(gM - gT, H), -0.4, 0.4) * 0.5, dt);
    o.quadril.position.set(-(giroQ * 0.7 + giroP * 0.3) * H * 0.8, 0, -H); o.quadril.rotation.set(this.flex.v * 0.3, giroQ, Math.sin(phi + 0.9) * 2.4 * G * this.andar * terra);
    const dy = (giroP - giroQ) / 4; for (let i = 0; i < 4; i++) o[FRENTE[i]].rotation.set(-this.flex.v * 0.33 * (i > 0 ? 1 : 0), dy * [0.9, 1.05, 1.1, 0.95][i], -Math.sin(phi + 0.9) * 0.9 * G * this.andar * terra);

    // ---------- mordida ----------
    let mJ = 0, mP = 0, mZ = 0, mPeso = 0;
    if (this.tMordida >= 0) {
      this.tMordida += dt; const b = this.tMordida; const ab = suave(0, 0.20, b), fe = b < 0.27 ? 0 : clamp((b - 0.27) / 0.065, 0, 1), rec = suave(0.36, 0.72, b);
      mJ = 33 * G * ab * (1 - fe * fe); mPeso = 1; mP = lerp(0.20 * ab, -0.10, suave(0.18, 0.31, b)) * (1 - rec); mZ = lerp(-0.055 * ab, 0.085, suave(0.17, 0.30, b)) * (1 - rec);
      if (b > 0.34) mP += 0.05 * Math.sin((b - 0.34) * 38) * Math.exp(-(b - 0.34) * 9);
      if (fe >= 1 && !this._estalou) { this._estalou = true; this.eventos.estalo?.(); }
      if (b > 0.75) this.tMordida = -1;
    }
    // ---------- pescoço e cabeça ----------
    const parado = 1 - this.andar, lento = parado * (1 - e.submerso * 0.4);
    const micY = (ruido(t * 0.17, 2.2) * 0.30 + ruido(t * 0.05, 9.1) * 0.35) * lento, micP = ruido(t * 0.13, 5.5) * 0.06 * lento;
    const oy = this.olhoY.passo(clamp(e.olharY * lerp(0.62, 1, parado), -0.75, 0.75) + micY + dob * 0.30, dt, this.tMordida >= 0 ? 13 : 4), op = this.olhoP.passo(clamp(e.olharP, -0.3, 0.35) * 0.6 + micP, dt, 5);
    // altura da cabeça: acompanha o relevo à frente e fica acima da lâmina d'água ao nadar
    const yPeito = e.y + Math.sin(pitch) * H, xis = this.compPescoco + 0.30, folga = this.info.ventre * 0.62;
    const sobe = Math.max(gC + folga - (yPeito + Math.sin(pitch) * xis), 0) / xis; const erg = lerp(0.12, 0.05, this.deitar) + 0.05 * kr;
    const pTerra = clamp(erg + sobe, -0.25, 0.75), pNado = lerp(c.pescocoNado ?? 0.16, 0.0, e.submerso) - e.submerso * pitch * 0.25;
    const pe = this.pesc.passo(lerp(pTerra, pNado, nadar), dt);
    const nivela = lerp(pe * 0.85 + pitch * 0.75 * (1 - e.submerso), pe * 0.7 + pitch * 0.9 * (1 - e.submerso), nadar);   // cabeça volta ao horizonte
    const contra = -giroP * 0.92, yw = contra + oy; const wy = [0.30, 0.34, 0.36], wp = [0.55, 0.45, 0];
    for (let i = 0; i < 3; i++) { const b = o[PESCOCO[i]]; b.rotation.set(-(pe * wp[i]) - op * wy[i] - mP * [0.5, 0.35, 0.6][i] + (i === 2 ? nivela : 0), yw * wy[i], -rolar * 0.28 * (1 - e.submerso)); b.position.copy(this.dorsal[PESCOCO[i]]); }
    o.pescoco_1.position.z += mZ * 0.5; o.pescoco_2.position.z += mZ * 0.5;

    // ---------- mandíbula, garganta e respiração ----------
    this.esforco = amortece(this.esforco, clamp(kr + nadar * suave(1.5, 4, av) * 0.7, 0, 1), this.esforco < kr ? 0.5 : 0.12, dt);
    this.respF = lerp(0.20, 0.72, this.esforco); const antes = this.resp; this.resp += dt * this.respF * (1 - e.submerso * 0.92);
    if (Math.floor(this.resp) !== Math.floor(antes) && e.submerso < 0.5) this.eventos.respirar?.(this.esforco);
    const r = this.resp % 1, insp = r < 0.38 ? suave(0, 0.38, r) : 1 - suave(0.42, 0.92, r), amp = lerp(0.030, 0.050, this.esforco) * (1 - 0.8 * e.submerso);
    o.caixa_toracica.scale.set(1 + insp * amp * 1.25, 1 + insp * amp, 1); const bomba = Math.max(0, Math.sin(t * 2.3) * ruido(t * 0.21, 4)) * parado; o.garganta.position.y = this._gy ??= o.garganta.position.y; o.garganta.position.y = this._gy - 0.010 * bomba - 0.006 * insp;
    if (this.ocioso > 5 && e.submerso < 0.5 && nadar < 0.5) { this.proxBocejo -= dt; if (this.proxBocejo < 0) { this.bocejo = 9; this.proxBocejo = 24 + 10 * (ruido(t, 1) + 1); } } else { this.bocejo = Math.min(this.bocejo, 0.3); this.proxBocejo = Math.max(this.proxBocejo, 7); }
    this.bocejo = Math.max(0, this.bocejo - dt); const alvoB = (this.bocejo > 0 ? 17 + 1.5 * Math.sin(t * 0.8) : 0.25 + this.esforco * 3.2 * insp * terra) * G + (e.abrirBoca ?? 0);
    const bc = this.boca.passo(alvoB, dt, this.bocejo > 0 ? 2.2 : 5); o.mandibula.rotation.x = mPeso ? Math.max(mJ, bc * (this.tMordida > 0.3 ? 0 : 1)) : bc; if (mPeso && this.tMordida > 0.3) this.boca.fixa(0);

    // ---------- cauda ----------
    this.abanoT -= dt; if (this.abanoT < 0) { this.abanoT = 5 + 7 * Math.abs(ruido(t * 3.1, 7)); this.abanoA = 1; } this.abanoA = Math.max(0, this.abanoA - dt * 0.42); const ab = Math.sin(this.abanoA * Math.PI) * parado;
    raiz.updateMatrixWorld(true);
    _a.setFromMatrixPosition(o.quadril.matrixWorld); let px = _a.x, py = _a.y, pz = _a.z; _e.setFromQuaternion(o.quadril.getWorldQuaternion(_q), 'YXZ');
    let thA = Rumo + anguloCurto(_e.y - Rumo), roA = _e.x, rlA = _e.z; _q.setFromEuler(_e); const velT = Math.max(av, 1.5), aW = lerp(17, 24, kr) * G * this.andar * terra, aS = lerp(20, 36, suave(0.8, 4.6, av)) * G * lerp(0.45, 1, suave(0.1, 1.3, av)) * nadar;
    let sAc = 0; const th0 = thA;
    for (let i = 0; i < NC; i++) {
      const u = (i + 1) / NC, L = this.segCauda[i]; sAc += L; const tau = sAc / velT;
      const env = Math.pow(u, 1.15); let th = this.#historico(tau, 0) + (thA - th0) * 0;
      th += (th0 - Rumo) * Math.exp(-u * 4);                                                   // continua o giro do quadril
      th += aW * Math.pow(u, 0.7) * Math.sin(phi - u * 4.2 - 1.6) + aS * env * Math.sin(wN - u * 5.6 - 0.5);  // onda da base à ponta
      th += (0.10 * Math.sin(t * 0.55 - u * 3) + 0.42 * ab * Math.sin(t * 2.1 - u * 3.6)) * u * u * lerp(1, 0.6, nadar) * parado + 0.05 * ruido(t * 0.2 + 3, u) * u;
      th = thA + clamp(th - thA, -0.27, 0.27);
      // vertical: pousa no chão em terra; acompanha a trajetória na água
      const dxs = -Math.sin(th) * L, dzs = -Math.cos(th) * L, g = chao(px + dxs, pz + dzs) + this.raioCauda[Math.min(i + 1, NC - 1)];
      const rg = Math.asin(clamp((g - py) / L, -0.9, 0.9)); let ra = -this.#historico(tau * 0.8, 1) - 0.05 * (1 - e.submerso) * u; ra = Math.max(ra, rg);
      let ro = lerp(rg, ra, nadar); ro = roA + clamp(ro - roA, -0.24, 0.24); this.rhoC[i] = ro = this._cp ? amortece(this.rhoC[i], ro, 14, dt) : ro; if (ro < rg - 0.02) this.rhoC[i] = ro = Math.min(rg, roA + 0.35);
      rlA *= 0.80; _e.set(ro, th, rlA, 'YXZ'); _q2.setFromEuler(_e); this.cauda[i].quaternion.copy(_q).invert().multiply(_q2); _q.copy(_q2);
      const cr = Math.cos(ro); px += dxs * cr; pz += dzs * cr; py += Math.sin(ro) * L; thA = th; roA = ro; if (i === 8) this.tresPontos.caudaMeio.set(px, py, pz);
    }
    this._cp = true; this.tresPontos.ponta.set(px, py, pz);

    // ---------- patas ----------
    this.#patas(dt, e, chao, { duty, offF, f, mov, kr, av, nadar, terra, sx, cz, Rumo, pitch, t });
    raiz.updateMatrixWorld(true);
    const T = this.tresPontos; T.cabeca.setFromMatrixPosition(o.cabeca.matrixWorld); T.focinho.set(0, 0.02, this.focinhoZ * 0.96).applyMatrix4(o.cabeca.matrixWorld); T.peito.setFromMatrixPosition(o.peito.matrixWorld); T.quadril.setFromMatrixPosition(o.quadril.matrixWorld); T.meio.setFromMatrixPosition(o.torax_1.matrixWorld);
  }

  #patas(dt, e, chao, k) {
    const { duty, offF, f, mov, kr, av, nadar, terra, sx, cz, Rumo, t } = k, cfg = this.cfg, H = this.centro;
    const off = { HL: 0, HR: 0.5, FL: offF, FR: offF + 0.5 }; let balancando = 0; for (const l of this.patas) if (l.modo === 'balanco') balancando++;
    const recolhe = suave(0.35, 1.25, av) * nadar, dl = this.deitar;
    for (const l of this.patas) {
      l.pai.updateWorldMatrix(false, false); l.pai.getWorldQuaternion(_qa); const quadril = _d.copy(l.a.position).applyMatrix4(l.pai.matrixWorld).clone();
      // ponto neutro da pata, no referencial do corpo (sem a ondulação)
      const lat = (l.tras ? cfg.latTras : cfg.latFrente) * lerp(1, 1.12, dl), zc = (l.tras ? -H + l.a.position.z + cfg.zTras : H + l.a.position.z + cfg.zFrente) + dl * (l.tras ? 0.02 : 0.02), xc = l.lado * lat;
      const nx = e.x + cz * xc + sx * zc, nz = e.z - sx * xc + cz * zc, vx = e.vx + e.giro * (nz - e.z), vz = e.vz - e.giro * (nx - e.x);
      const meia = mov ? duty / (2 * Math.max(f, 0.2)) : 0, p = (this.fase + off[l.id]) % 1, abre = (l.tras ? cfg.abrePe : cfg.abreMao) * G;
      if (!l.pronto) { l.pronto = true; l.fixo.set(nx, 0, nz); l.modo = 'apoio'; l.rumo = Rumo; l.normal.set(0, 1, 0); }
      if (l.modo === 'apoio') {
        const erro = Math.hypot(l.fixo.x - nx, l.fixo.z - nz);
        if ((mov && p >= duty) || (!mov && erro > 0.10 && balancando === 0) || erro > 1.2 * l.L + 0.3) { l.modo = 'balanco'; l.t = 0; l.de.copy(l.fixo); l.rumoDe = l.rumo; balancando++; }
      }
      if (l.modo === 'balanco') {
        l.t = mov && p >= duty ? Math.max(l.t, (p - duty) / (1 - duty)) : l.t + dt / 0.34;
        const resta = mov ? (1 - clamp(l.t, 0, 1)) * (1 - duty) / Math.max(f, 0.2) : 0; l.para.set(nx + vx * (meia + resta), 0, nz + vz * (meia + resta));
        const s = clamp(l.t, 0, 1), q = suave(0, 1, s); l.fixo.lerpVectors(l.de, l.para, q); const arco = Math.sin(Math.PI * Math.pow(s, 0.85)); l.alto = arco * (l.tras ? 0.085 : 0.075) * lerp(0.85, 1.5, kr) * (cfg.passo ?? 1);
        const fora = arco * 0.045 * l.lado; l.fixo.x += cz * fora; l.fixo.z -= sx * fora; l.rumo = l.rumoDe + anguloCurto(Rumo - l.rumoDe) * q; l.rol = lerp(l.rolIni ?? 0, -0.18, suave(0.1, 0.75, s)) * (1 - suave(0.85, 1, s));
        if (l.t >= 1) { l.modo = 'apoio'; l.alto = 0; l.fixo.copy(l.para); l.rol = 0; l.rumo = Rumo; if (terra > 0.4) this.eventos.pisar?.(l, l.fixo.x, l.fixo.z, lerp(0.5, 1, kr)); }
      } else { l.alto = 0; const u = mov ? clamp((p / duty - 0.60) / 0.40, 0, 1) : 0; l.rol = amortece(l.rol, (l.tras ? 0.62 : 0.45) * u * u * this.andar, 22, dt); l.rolIni = l.rol; }
      // alvo do tornozelo no solo
      const gx = l.fixo.x, gz = l.fixo.z, g = chao(gx, gz), eN = 0.10; _n.set(chao(gx - eN, gz) - chao(gx + eN, gz), 2 * eN, chao(gx, gz - eN) - chao(gx, gz + eN)).normalize(); l.normal.lerp(_n, 1 - Math.exp(-14 * dt)).normalize();
      const ang = l.rumo + l.lado * abre; _a.set(Math.sin(ang), 0, Math.cos(ang)); const fr = _a.addScaledVector(l.normal, -_a.dot(l.normal)).normalize();
      const latv = _b.crossVectors(l.normal, fr).normalize();                                            // eixo de rolamento do pé
      const cR = Math.cos(l.rol), sR = Math.sin(l.rol); // pivô na bola do pé
      _t.set(gx, g + l.alto, gz).addScaledVector(l.normal, l.sola * cR + l.comp * sR).addScaledVector(fr, l.comp * (1 - cR) + l.sola * sR);
      const cima = _c.copy(l.normal).applyAxisAngle(latv, l.rol), frr = _p.copy(fr).applyAxisAngle(latv, l.rol);
      // poses na água: recolhidas junto ao corpo ao nadar; abertas e pendentes ao flutuar
      if (nadar > 0.001) {
        const q = this.m.raiz.quaternion, rem = Math.sin(t * 1.15 + (l.tras ? 0 : 2.2) + l.lado) * (1 - recolhe), Lp = l.L;
        const A = _u.set(l.lado * lerp(0.50, l.tras ? 0.05 : 0.14, recolhe) * Lp, lerp(-0.52, -0.14, recolhe) * Lp, lerp((l.tras ? -0.15 : 0.05) + 0.16 * rem, -0.94, recolhe) * Lp).applyQuaternion(q).add(quadril);
        const nb = suave(0, 1, nadar), fora = Math.sin(Math.PI * nb) * 0.06 * l.lado; const gA = chao(A.x, A.z) + l.sola * 0.6; if (A.y < gA) A.y = gA;
        _t.lerp(A, nb); _t.x += cz * fora; _t.z -= sx * fora;
        const angA = l.lado * lerp(1.0 + 0.25 * rem, 2.95, recolhe) , f2 = _w.set(Math.sin(angA), lerp(-0.55, -0.12, recolhe), Math.cos(angA)).applyQuaternion(q), c2 = _k.set(l.lado * lerp(0.35, 0.80, recolhe), lerp(0.85, 0.55, recolhe), lerp(0.25, 0, recolhe)).applyQuaternion(q);
        // interpola a direção do pé por fora (sem atravessar o corpo)
        const an0 = Math.atan2(frr.x, frr.z) - Rumo, an1 = angA, an = Rumo + lerp(anguloCurto(an0), an1, nb); const yv = lerp(frr.y, f2.y, nb); frr.set(Math.sin(an), yv, Math.cos(an)); cima.lerp(c2, nb).normalize();
      }
      baseFC(frr, cima, _qb).multiply(l.invP); const qPe = _q2.copy(_qb);
      const polo = l.tras ? _p.set(l.lado * 0.75, lerp(0.62, 0.35, nadar), lerp(0.45, 0.15, nadar)) : _p.set(l.lado * 0.72, lerp(0.55, 0.30, nadar), lerp(-0.62, -0.25, nadar)); polo.applyQuaternion(this.m.raiz.quaternion);
      this.#ik(l, quadril, _t, polo, qPe);
      l.d.rotation.set(-l.rol * 0.85, 0, 0); if (l.rol) { l.d.quaternion.setFromAxisAngle(_b.crossVectors(_a.set(...this.info.patas[l.id].up), _c.set(...this.info.patas[l.id].frente)).normalize(), -l.rol * 0.8); }
    }
  }

  /** IK de dois ossos preservando a torção anatômica do repouso */
  #ik(l, H, T, polo, qPe) {
    const d = _d.copy(T).sub(H); let D = d.length(), s = 1; const max = l.L * 0.985; if (D > max) { s = Math.min(1.14, D / max); if (D > max * s) { D = max * s; d.setLength(D); } }
    const mn = Math.abs(l.l1 - l.l2) + l.L * 0.16; if (D < mn) { D = mn; d.setLength(D); }
    const l1 = l.l1 * s, l2 = l.l2 * s, a = clamp((l1 * l1 - l2 * l2 + D * D) / (2 * D), -l1, l1), h = Math.sqrt(Math.max(l1 * l1 - a * a, 1e-6));
    const tt = _a.copy(d).divideScalar(D), pp = _b.copy(polo).addScaledVector(tt, -polo.dot(tt)).normalize(), nn = _c.crossVectors(pp, tt).normalize().clone();
    const K = pp.multiplyScalar(h).addScaledVector(tt, a).clone(), vv = d.clone().sub(K).normalize(); K.normalize();
    const QA = base(K, nn, Qt()).multiply(l.invA), QB = base(vv, nn, Qt()).multiply(l.invB);
    l.pai.getWorldQuaternion(_qa).invert(); l.a.quaternion.copy(_qa).multiply(QA); l.b.quaternion.copy(QA).invert().multiply(QB); l.c.quaternion.copy(QB).invert().multiply(qPe);
    l.b.position.copy(l.rB).multiplyScalar(s); l.c.position.copy(l.rC).multiplyScalar(s); l.estica = s;
  }
}
