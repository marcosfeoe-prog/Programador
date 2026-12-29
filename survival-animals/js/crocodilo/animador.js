// Animação 100% procedural do crocodilo.
// Camadas: apoio no solo → ondulação da coluna → cauda (atraso + onda) → patas (IK com pés travados no chão)
//          → cabeça/olhar → respiração, garganta e mandíbula.
import * as THREE from 'three';
import { clamp, lerp, suave, amortece, anguloCurto, PI2, Mola, ruido } from '../nucleo/util.js';
import { Ragdoll } from './ragdoll.js';

const V = () => new THREE.Vector3(), Qt = () => new THREE.Quaternion();
const _m = new THREE.Matrix4(), _a = V(), _b = V(), _c = V(), _d = V(), _t = V(), _p = V(), _k = V(), _n = V(), _u = V(), _w = V(), _q = Qt(), _q2 = Qt(), _qa = Qt(), _qb = Qt(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), Y = new THREE.Vector3(0, 1, 0);
const G = Math.PI / 180;
/** quaternion de uma base ortonormal construída de (x, n) */
function base(x, n, alvo) { _u.copy(x); _w.crossVectors(_u, n).normalize(); _n.crossVectors(_w, _u); _m.makeBasis(_u, _n, _w); return alvo.setFromRotationMatrix(_m); }
/** base a partir de frente/cima */
export function baseFC(f, c, alvo) { _w.copy(f).addScaledVector(c, -f.dot(c)).normalize(); _u.crossVectors(c, _w).normalize(); _m.makeBasis(_u, _k.copy(c), _w); return alvo.setFromRotationMatrix(_m); }

export const FRENTE = ['lombar', 'torax_1', 'torax_2', 'peito'], PESCOCO = ['pescoco_1', 'pescoco_2', 'cabeca'];
export const NC = 18, HIST = 256, MP = [0.42, 0.34, 0.24], MY = [0.38, 0.34, 0.28], MS = [0.30, 0.36, 0.34];

/** velocidade relativa ao porte: filhotes são lentos em m/s, mas rápidos para o tamanho */
export const velPorte = (S) => (S < 1 ? Math.pow(S, 0.42) : Math.sqrt(S));

export class Animador {
  constructor(modelo) {
    this.m = modelo; const o = this.o = modelo.ossos, c = this.cfg = modelo.cfg, inf = this.info = modelo.info;
    this.cauda = Array.from({ length: NC }, (_, i) => o[`cauda_${String(i + 1).padStart(2, '0')}`]);
    const S = modelo.escala ?? 1; this.raioCauda = new Array(NC).fill(0); this.segCauda = new Array(NC).fill(0);
    this.dorsal = {}; for (const n of [...FRENTE, ...PESCOCO]) this.dorsal[n] = o[n].position.clone();
    this.tronco0 = FRENTE.reduce((s, n) => s + o[n].position.z, 0); this.pescoco0 = PESCOCO.reduce((s, n) => s + o[n].position.z, 0); this.focinhoZ = inf.focinho[2] - this.tronco0 - this.pescoco0;
    this.boca0 = (inf.boca_repouso ?? 0) * G;                                  // alguns modelos foram esculpidos de boca aberta
    this.meias = Object.keys(o).filter((n) => n.startsWith('meia_')).map((n) => [o[n], o[n.slice(5)]]);
    this.eixo0 = inf.altura_eixo;
    // patas: quadros de repouso de cada osso; nada aqui muda o comprimento dos ossos
    const L = (id, A, B, C, D, lado, tras) => {
      const p = inf.patas[id], a = o[A], b = o[B], cc = o[C], d = o[D], rB = b.position.clone(), rC = cc.position.clone(), rD = d.position.clone();
      const t0 = rB.clone().add(rC).normalize(), p0 = rB.clone().addScaledVector(t0, -rB.dot(t0)), polo = new THREE.Vector3(lado * 0.8, 0.45, tras ? 0.4 : -0.45);
      polo.addScaledVector(t0, -polo.dot(t0)).normalize(); if (p0.length() < 0.14 * rB.length()) p0.copy(polo); else p0.normalize(); // perna quase reta: usa o plano anatômico
      const n0 = new THREE.Vector3().crossVectors(p0, t0).normalize(), up = new THREE.Vector3(...p.up).normalize(), fr = new THREE.Vector3(...p.frente).normalize();
      const l = { id, a, b, c: cc, d, lado, tras, pai: a.parent, dB: rB.clone().normalize(), dC: rC.clone().normalize(), dD: rD.clone().normalize(), polo: p0.clone().lerp(polo, 0.35).normalize(), r1: rB.length(), r2: rC.length(), rS: -p.sola, rP: Math.hypot(rD.x, rD.z), l1: 0, l2: 0, sola: 0, tApoio: 0, forca: false,
        invA: base(rB.clone().normalize(), n0, Qt()).clone().invert(), invB: base(rC.clone().normalize(), n0, Qt()).clone().invert(), invP: baseFC(fr, up, Qt()).clone().invert(),
        eixoPe: new THREE.Vector3().crossVectors(up, fr).normalize(), dedos0: p.dedos0 ?? 0, qa: Qt(), qb: Qt(), qc: Qt(), fa: Qt(), fb: Qt(), fc: Qt(),
        fixo: V(), de: V(), para: V(), rumo: 0, rumoDe: 0, modo: 'apoio', t: 1, normal: new THREE.Vector3(0, 1, 0), rol: 0, alto: 0, pronto: false };
      return l;
    };
    this.patas = [L('HL', 'coxa_E', 'perna_E', 'pe_E', 'dedos_pe_E', 1, true), L('HR', 'coxa_D', 'perna_D', 'pe_D', 'dedos_pe_D', -1, true), L('FL', 'braco_E', 'antebraco_E', 'mao_E', 'dedos_mao_E', 1, false), L('FR', 'braco_D', 'antebraco_D', 'mao_D', 'dedos_mao_D', -1, false)];
    this.fase = 0; this.faseNado = 0; this.tempo = 0; this.kr = 0; this.andar = 0; this.deitar = 0; this.ocioso = 0; this.abaixa = 0; this.tRugido = -1; this.ru = 0; this.mole = null;
    this.hist = new Float32Array(HIST * 2); this.hi = 0; this.ht = 0; this.histPronto = false;
    this.rhoC = new Float32Array(NC); this.pit = new Mola(0, 7); this.rol = new Mola(0, 6); this.dobra = new Mola(0, 6); this.olhoY = new Mola(0, 5); this.olhoP = new Mola(0, 6); this.pesc = new Mola(0, 7); this.flex = new Mola(0, 6);
    this.resp = 0; this.respF = 0.22; this.esforco = 0; this.boca = new Mola(0, 9); this.bocejo = 0; this.proxBocejo = 11; this.tMordida = -1; this.abano = 0; this.abanoT = 4; this.abanoA = 0; this.nadoB = 0; this.dobras = 0; this.golpeT = 9; this.golpeL = 1; this.golpeF = 0; this.am = 0; this.mo = 0;
    this.eventos = { pisar: null, estalo: null, respirar: null }; this.escalaTempo = 1; this.ref = null; this.alvoBoca = null; this.miraP = 0; this.miraY = 0; this.carga = 0; this.levando = 0; this.pBoca = V(); this.cava = 0; this.tGarra = -1; this.gLado = 1; this.gE = 0; this.gS = 0; this.kCava = 0; this.pGarra = V();
    this.tresPontos = { cabeca: V(), focinho: V(), peito: V(), quadril: V(), meio: V(), ponta: V(), caudaMeio: V() }; this.medidas(S); this.apoio = this.cApoio;
  }
  /** tudo o que depende do porte; chamado de novo quando o animal cresce */
  medidas(S = this.m.escala) {
    const c = this.cfg, inf = this.info, rz = Math.sqrt(S); this.S = S; for (let i = 0; i < NC; i++) { const b = this.cauda[i]; this.raioCauda[i] = inf.raio_ventral[b.name] * 0.92 * S; this.segCauda[i] = (i < NC - 1 ? Math.abs(this.cauda[i + 1].position.z) : Math.abs(b.position.z)) * S; }
    this.tronco = this.tronco0 * S; this.centro = this.tronco * 0.5; this.compPescoco = this.pescoco0 * S; this.ventre = inf.ventre * S; this.largura = inf.meia_largura * S * (this.m.robusto ?? 1);
    for (const l of this.patas) { l.l1 = l.r1 * S; l.l2 = l.r2 * S; l.L = l.l1 + l.l2; l.sola = l.rS * S; l.comp = Math.max(0.07 * S, l.rP * S * 1.1); }
    // a passada nunca pede mais alcance do que a perna tem: sobra sempre uma dobra no joelho
    this.cApoio = c.apoio * S; this.cCorrida = c.apoioCorrida * S; this.cDeitado = c.deitado * S;
    const alcance = (apoio, fr) => { const v = this.patas.map((l) => { const lat = ((l.tras ? c.latTras : c.latFrente) - Math.abs(l.a.position.x)) * S, dy = apoio + l.a.position.y * S - (l.tras ? 0 : (c.baixaFrente ?? 0.03) * S) - l.sola, off = Math.abs(l.tras ? c.zTras : c.zFrente) * S, m = (fr * l.L) ** 2 - lat * lat - dy * dy; return Math.max(0.05 * S, Math.sqrt(Math.max(m, 0)) - off * 0.5) * 2; }); return 0.55 * Math.min(...v) + 0.45 * v.reduce((a, b) => a + b, 0) / v.length; };
    this.excAnda = Math.min(c.exc * S, alcance(this.cApoio, 0.955)); this.excCorre = Math.min(c.exc * S * 1.5, alcance(this.cCorrida, 0.97) * 1.15); this.baixaFrente = (c.baixaFrente ?? 0.03) * S;
    const vm = velPorte(S); this.vAnda = c.anda * vm; this.vCorre = c.corre * vm; this.kGarra = undefined; this.fMax = 3.6 / rz;                 // animais pequenos dão passos mais rápidos
  }
  /** rugido: ergue a cabeça, abre a boca e o corpo vibra; devolve false se já estiver ocupado */
  rugir() { if (this.ref || this.levando || this.tGarra >= 0 || this.tRugido >= 0 || this.tMordida >= 0 || this.mole) return false; this.tRugido = 0; this._rugiu = false; return true; }
  /** perde o tônus: o corpo passa a ser movido só pela física (ver ragdoll.js) */
  desossa(e, chao, golpe) { if (!this.mole) { this.ref = this.alvoBoca = null; this.levando = this.carga = this.miraP = this.miraY = 0; this.tMordida = this.tRugido = -1; this.mole = new Ragdoll(this); this.mole.inicia(e, chao, golpe); } }
  /**
   * começa a comer. 'arranca': prende, sacode, arranca um pedaço, ergue a cabeça e engole · 'engole': vira a presa na boca e engole inteira
   * giro: voltas do corpo na água (giro da morte) · goles: quantas vezes a boca abre para empurrar a carne
   */
  comer(tipo, { giro = 0, goles = 3, ritmo = 1 } = {}) { if (this.mole || this.ref || this.tMordida >= 0) return false; this.tRugido = -1; this.ref = { tipo, t: 0, giro, goles, ritmo: ritmo / Math.max(1, Math.sqrt(this.S * this.m.cfg.comprimento / 5.4)), lado: Math.random() < 0.5 ? 1 : -1, sac: giro ? 1.25 : 1.05, n: 0, meia: 0 }; return true; }
  /** golpe de garra: ergue o peito, levanta uma pata dianteira e varre de fora para dentro. lado: 1 esquerda, -1 direita */
  garra(lado) { if (this.ref || this.mole || this.levando || this.tMordida >= 0 || this.tGarra >= 0) return false; this.tRugido = -1; this.tGarra = 0; this.gLado = lado || -this.gLado; this._arranhou = false; return true; }
  get comendo() { return !!this.ref; }
  paraComer() { this.ref = null; this.alvoBoca = null; }
  morder() { if (this.tGarra >= 0 || this.ref || this.mole || (this.tMordida >= 0 && this.tMordida < 0.55)) return false; this.tRugido = -1; this.tMordida = 0; this._estalou = false; return true; }
  get mordendo() { return this.tMordida >= 0; }
  /** solavanco no corpo ao levar uma mordida: lado -1/1, força 0..1 */
  impacto(lado, f) { this.golpeT = 0; this.golpeL = lado; this.golpeF = f; }
  /** animal fora de vista: só mantém a raiz e os pontos de contato, sem calcular ossos */
  pausado(e) {
    if (this.mole) return;
    const T = this.tresPontos, s = Math.sin(e.rumo), c = Math.cos(e.rumo), H = this.centro, em = (v, o, dy = 0) => v.set(e.x + s * o, e.y + dy, e.z + c * o), cp = H + this.compPescoco; this.m.raiz.position.set(e.x, e.y, e.z); this.m.raiz.rotation.set(0, e.rumo, 0);
    em(T.peito, H); em(T.quadril, -H); em(T.meio, 0); em(T.cabeca, cp); em(T.focinho, cp + this.focinhoZ * this.S); this.pBoca.lerpVectors(T.cabeca, T.focinho, 0.74); em(T.caudaMeio, -H - this.tronco * 0.9); em(T.ponta, -H - this.tronco * 1.9); this.histPronto = false; this._cp = false; for (const l of this.patas) l.pronto = false; if (this.tMordida >= 0) this.tMordida = -1; this.tRugido = -1; this.tGarra = -1; this.gE = 0; this.pGarra.copy(T.peito); this.ru = 0; this.ocioso = e.erguer ? 0 : 3;
  }
  reposiciona() { this.histPronto = false; this._cp = false; this.tRugido = -1; if (this.mole) { this.mole.solta(); this.mole = null; } for (const l of this.patas) l.pronto = false; }

  _historico(tau, k) { // rumo (k=0) ou inclinação (k=1) há `tau` segundos
    const f = clamp(tau * 60, 0, HIST - 3), i = Math.floor(f), r = f - i, a = (this.hi - i + HIST) % HIST, b = (a - 1 + HIST) % HIST; return lerp(this.hist[2 * a + k], this.hist[2 * b + k], r);
  }

  /**
   * @param {number} dt segundos
   * @param {object} e estado físico: x,y,z (centro do tronco, y = eixo da coluna), rumo, vel, giro, vy, nadar 0..1, naAgua 0..1, submerso 0..1, olharY, olharP, corrida 0..1
   * @param {(x:number,z:number)=>number} chao altura do solo
   */
  atualiza(dt, e, chao) {
    if (this.mole) { this.mole.passo(dt, e, chao); return; }
    if (this.tGarra >= 0) { const q = (this.tGarra += dt * (this.kGarra ??= 1.05 / Math.max(1, Math.sqrt(this.S * this.cfg.comprimento / 5.4)))); this.gE = suave(0, 0.20, q) * (1 - suave(0.62, 0.92, q)); this.gS = suave(0.27, 0.46, q); if (q > 0.38 && !this._arranhou) { this._arranhou = true; this.eventos.garra?.(this.gLado); } if (q > 0.92) { this.tGarra = -1; this.gE = 0; } this._dm = (this._dm ?? 0) + this.gLado * 0.34 * this.gE * (1 - 2 * this.gS); }
    this.kCava = amortece(this.kCava, this.cava > 0 && this.cfg.escava && e.nadar < 0.3 ? 1 : 0, 6, dt); const gGar = this.gE, gL = this.gLado;
    this.golpeT += dt; const gq = this.golpeF * this.golpeL * Math.exp(-4.6 * this.golpeT) * Math.sin(this.golpeT * 12), am = this.am = amortece(this.am, e.ameaca ?? 0, 3.2, dt), mo = this.mo = amortece(this.mo, e.morto ?? 0, 1.5, dt);
    const o = this.o, c = this.cfg, t = (this.tempo += dt), v = Math.max(e.vel, 0), av = Math.abs(e.vel), nadar = e.nadar, terra = 1 - nadar;
    // ---------- ritmo ----------
    const vEf = av + Math.abs(e.giro) * 0.55 * this.tronco * 1.1, mov = vEf > 0.06 * Math.min(1, this.S * 1.4);
    this.kr = amortece(this.kr, suave(this.vAnda * 1.25, this.vCorre * 0.82, av), 6, dt); const kr = this.kr;
    this.andar = amortece(this.andar, mov ? clamp(vEf / (this.vAnda * 0.8), 0, 1) : 0, 5, dt);
    const duty = lerp(0.70, 0.47, kr), offF = lerp(0.38, 0.5, kr);
    const E = lerp(this.excAnda * lerp(0.7, 1, clamp(vEf / this.vAnda, 0, 1)), this.excCorre, kr); let f = vEf * duty / E; f = Math.min(f, this.fMax);
    if (mov) this.fase = (this.fase + f * dt) % 1; this.freq = mov ? f : 0;
    this.faseNado = (this.faseNado + dt * (0.42 + 0.44 * av / Math.sqrt(Math.min(1, this.S))) * (0.25 + 0.75 * suave(0.05, 0.6, av))) % 1000;
    // ocioso → deita com o ventre no chão
    const mesa = !!this.alvoBoca || (this.ref && this.ref.tipo === 'arranca'); if (mov || nadar > 0.5 || e.erguer || this.levando || this.cava > 0) this.ocioso = 0; else this.ocioso += dt;
    const querDeitar = (this.ocioso > 2.6 || mo > 0.3 || (mesa && av < 0.4)) && nadar < 0.3 ? 1 : 0; this.deitar = amortece(this.deitar, querDeitar, querDeitar ? 1.5 : 6.5, dt); if (this.deitar < 0.001) this.deitar = 0;
    const balanco = Math.sin(this.fase * PI2 * 2 + 0.6) * lerp(0.006, 0.020, kr) * Math.min(1, this.S) * this.andar * terra;
    this.apoio = lerp(lerp(this.cApoio, this.cCorrida, kr), this.cDeitado, suave(0, 1, this.deitar)) + balanco - this.abaixa;

    // ---------- histórico de rumo (a cauda segue a trajetória do corpo) ----------
    if (!this.histPronto) { for (let i = 0; i < HIST; i++) { this.hist[2 * i] = e.rumo; this.hist[2 * i + 1] = 0; } this._ru = e.rumo; this.histPronto = true; this.ht = 0; }
    this._ru += anguloCurto(e.rumo - this._ru); this.ht += dt; const Rumo = this._ru;
    while (this.ht >= 1 / 60) { this.ht -= 1 / 60; this.hi = (this.hi + 1) % HIST; this.hist[2 * this.hi] = Rumo; this.hist[2 * this.hi + 1] = this.pit.v; }

    // ---------- inclinação do tronco ----------
    const sx = Math.sin(Rumo), cz = Math.cos(Rumo), H = this.centro;
    const cb = H + this.compPescoco + 0.35 * this.S, gT = chao(e.x - sx * H, e.z - cz * H), gF = chao(e.x + sx * H, e.z + cz * H), gM = chao(e.x, e.z), gC = chao(e.x + sx * cb, e.z + cz * cb);
    const lar = this.largura, gE = chao(e.x + cz * lar, e.z - sx * lar), gD = chao(e.x - cz * lar, e.z + sx * lar);
    const pSolo = Math.atan2(gF - gT, 2 * H) - this.baixaFrente * (1 - this.deitar) / this.tronco + kr * 0.03 * Math.sin(this.fase * PI2 * 2 + 1.2);
    const pAgua = clamp(Math.atan2(e.vy, Math.max(av, 0.9)), -0.95, 0.85) + (1 - e.submerso) * (0.045 + (e.ondaP ?? 0)) + 0.012 * Math.sin(t * 0.9);
    const pitch = this.pit.passo(lerp(pSolo, pAgua, nadar), dt, lerp(8, 4.2, nadar));
    const rSolo = Math.atan2(gE - gD, 2 * lar) * 0.75 + Math.sin(this.fase * PI2 + 0.9) * lerp(2.2, 3.6, kr) * G * this.andar, rAgua = clamp(-e.giro * av * 0.10, -0.32, 0.32) + 0.02 * Math.sin(t * 0.77) + (1 - e.submerso) * (e.ondaR ?? 0) * 0.8;
    const rolar = this.rol.passo(lerp(rSolo, rAgua, nadar), dt);
    const raiz = this.m.raiz; raiz.scale.setScalar(this.S); raiz.position.set(e.x, e.y + gGar * 0.07 * this.S, e.z); raiz.rotation.set(-pitch * (1 - mo) - gGar * 0.17 + this.kCava * 0.07 + mo * 0.06 * Math.sin(t * 0.6), Rumo, rolar + gq * 0.5 + gL * 0.17 * gGar * (1 - 1.5 * this.gS) + this._mesa(dt, e, nadar) + mo * lerp(0.42, 2.7 + 0.10 * Math.sin(t * 0.5), nadar));

    // ---------- coluna: ondulação lateral + curva da direção ----------
    const phi = this.fase * PI2, aP = lerp(8.5, 12.5, kr) * G * this.andar * terra, dob = this.dobra.passo(clamp(e.giro * lerp(0.42, 0.5, nadar), -0.62, 0.62), dt, 5.5) + gq * 0.55 + (this._dm ?? 0); this._dm = 0; this.dobras = dob;
    const kN = nadar * lerp(0.25, 1, suave(0.1, 1.2, av)), wN = this.faseNado * PI2, aN = lerp(3.2, 5.8, suave(1, 4.5, av)) * G * kN;
    const giroQ = -aP * Math.cos(phi) - dob * 0.34 + aN * Math.sin(wN), giroP = aP * 0.85 * Math.cos(phi + offF * PI2 + Math.PI) + dob * 0.42 + aN * 0.35 * Math.sin(wN + 1.5);
    this.flex.passo(terra * clamp(Math.atan2(gF - gM, H) - Math.atan2(gM - gT, H), -0.4, 0.4) * 0.5, dt);
    o.quadril.position.set(-(giroQ * 0.7 + giroP * 0.3) * H * 0.8 / this.S, 0, -H / this.S); o.quadril.rotation.set(this.flex.v * 0.3, giroQ, Math.sin(phi + 0.9) * 2.4 * G * this.andar * terra);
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
    // ---------- rugido ----------
    if (this.tRugido >= 0) { this.tRugido += dt; const q = this.tRugido; if (q > 0.42 && !this._rugiu) { this._rugiu = true; this.eventos.rugido?.(); } this.ru = suave(0, 0.5, q) * (1 - suave(2.3, 3.0, q)); if (q > 3.05) this.tRugido = -1; } else this.ru = amortece(this.ru, 0, 6, dt);
    const ru = this.ru, trem = ru > 0.01 && this._rugiu ? Math.sin(t * 74) * ru : 0;
    // ---------- pescoço e cabeça ----------
    const parado = 1 - this.andar, lento = parado * (1 - e.submerso * 0.4);
    const micY = (ruido(t * 0.17, 2.2) * 0.30 + ruido(t * 0.05, 9.1) * 0.35) * lento, micP = ruido(t * 0.13, 5.5) * 0.06 * lento;
    const oy = this.olhoY.passo(clamp(e.olharY * lerp(0.62, 1, parado), -0.75, 0.75) + micY + dob * 0.30, dt, this.tMordida >= 0 ? 13 : 4), op = this.olhoP.passo(clamp(e.olharP, -0.3, 0.35) * 0.6 + micP, dt, 5);
    // altura da cabeça: acompanha o relevo à frente e fica acima da lâmina d'água ao nadar
    const yPeito = e.y + Math.sin(pitch) * H, xis = this.compPescoco + 0.30 * this.S, folga = this.ventre * 0.62;
    const sobe = Math.max(gC + folga - (yPeito + Math.sin(pitch) * xis), 0) / xis; const erg = lerp(0.12, 0.05, this.deitar) + 0.05 * kr;
    const pTerra = clamp(erg + sobe, -0.25, 0.75), pNado = lerp(c.pescocoNado ?? 0.16, 0.0, e.submerso) - e.submerso * pitch * 0.25;
    const pe = this.pesc.passo(lerp(pTerra, pNado, nadar) * (1 - mo) + am * 0.26 + ru * lerp(0.42, 0.30, nadar), dt);
    const nivela = -am * 0.10 - ru * 0.34 + trem * 0.006 + lerp(pe * 0.85 + pitch * 0.75 * (1 - e.submerso), pe * 0.7 + pitch * 0.9 * (1 - e.submerso), nadar);   // cabeça volta ao horizonte
    const M = this.me; const contra = -giroP * 0.92 * (1 - 0.5 * M.a), yw = (contra + oy) * (1 - mo) + gq * 0.7 + am * 0.10 * Math.sin(t * 2.6); const wy = [0.30, 0.34, 0.36], wp = [0.55, 0.45, 0];
    for (let i = 0; i < 3; i++) { const b = o[PESCOCO[i]]; b.rotation.set(-(pe * wp[i]) - op * wy[i] - mP * [0.5, 0.35, 0.6][i] + (i === 2 ? nivela : 0), yw * wy[i], -rolar * 0.28 * (1 - e.submerso)); if (M.on) { b.rotation.x -= (this.miraP * M.a + M.e) * MP[i]; b.rotation.y += this.miraY * M.a * MY[i] + M.y * MS[i]; b.rotation.z += M.r * MS[i]; } b.position.copy(this.dorsal[PESCOCO[i]]); }
    o.pescoco_1.position.z += mZ * 0.5; o.pescoco_2.position.z += mZ * 0.5;

    // ---------- mandíbula, garganta e respiração ----------
    this.esforco = amortece(this.esforco, clamp(kr + nadar * suave(1.5, 4, av) * 0.7, 0, 1), this.esforco < kr ? 0.5 : 0.12, dt);
    this.respF = lerp(0.20, 0.72, this.esforco); const antes = this.resp; this.resp += dt * this.respF * (1 - e.submerso * 0.92) * (1 - mo);
    if (Math.floor(this.resp) !== Math.floor(antes) && e.submerso < 0.5) this.eventos.respirar?.(this.esforco);
    const r = this.resp % 1, insp = r < 0.38 ? suave(0, 0.38, r) : 1 - suave(0.42, 0.92, r), amp = lerp(0.030, 0.050, this.esforco) * (1 - 0.8 * e.submerso);
    o.caixa_toracica.scale.set(1 + insp * amp * 1.25 + ru * 0.035 + trem * 0.012, 1 + insp * amp + ru * 0.03 + trem * 0.012, 1); const bomba = Math.max(0, Math.sin(t * 2.3) * ruido(t * 0.21, 4)) * parado; o.garganta.position.y = this._gy ??= o.garganta.position.y; o.garganta.position.y = this._gy - 0.010 * bomba - 0.006 * insp - ru * 0.022 + trem * 0.005;
    if (this.ocioso > 5 && e.submerso < 0.5 && nadar < 0.5) { this.proxBocejo -= dt; if (this.proxBocejo < 0) { this.bocejo = 9; this.proxBocejo = 24 + 10 * (ruido(t, 1) + 1); } } else { this.bocejo = Math.min(this.bocejo, 0.3); this.proxBocejo = Math.max(this.proxBocejo, 7); }
    this.bocejo = Math.max(0, this.bocejo - dt); const alvoB = (this.bocejo > 0 ? 17 + 1.5 * Math.sin(t * 0.8) : 0.25 + this.esforco * 3.2 * insp * terra) * G + (e.abrirBoca ?? 0) + am * (21 + 2.5 * Math.sin(t * 7)) * G + mo * 9 * G + ru * (23 + 1.2 * Math.sin(t * 74)) * G;
    const bc = this.boca.passo(alvoB, dt, this.bocejo > 0 ? 2.2 : 5); this.aberta = mPeso ? Math.max(mJ, bc * (this.tMordida > 0.3 ? 0 : 1)) : this.ref ? M.j : Math.max(bc, this.carga * M.seg); if (o.boca) { const q = o.boca.userData, a = this.aberta * 0.5; o.boca.position.y = q.y0 - Math.sin(a) * q.L; } o.garganta.position.y -= M.g * 0.045; o.mandibula.rotation.x = this.aberta - this.boca0; if (mPeso && this.tMordida > 0.3) this.boca.fixa(0);

    // ---------- cauda ----------
    this.abanoT -= dt; if (this.abanoT < 0) { this.abanoT = 5 + 7 * Math.abs(ruido(t * 3.1, 7)); this.abanoA = 1; } this.abanoA = Math.max(0, this.abanoA - dt * 0.42); const ab = Math.max(Math.sin(this.abanoA * Math.PI), am * 1.15) * parado * (1 - mo);
    raiz.updateMatrixWorld(true);
    _a.setFromMatrixPosition(o.quadril.matrixWorld); let px = _a.x, py = _a.y, pz = _a.z; _e.setFromQuaternion(o.quadril.getWorldQuaternion(_q), 'YXZ');
    let thA = Rumo + anguloCurto(_e.y - Rumo), roA = _e.x, rlA = _e.z; _q.setFromEuler(_e); const velT = Math.max(av, 1.5), aW = lerp(17, 24, kr) * G * this.andar * terra, aS = lerp(20, 36, suave(0.8, 4.6, av)) * G * lerp(0.45, 1, suave(0.1, 1.3, av)) * nadar;
    let sAc = 0; const th0 = thA;
    for (let i = 0; i < NC; i++) {
      const u = (i + 1) / NC, L = this.segCauda[i]; sAc += L; const tau = sAc / velT;
      const env = Math.pow(u, 1.15); let th = this._historico(tau, 0) + (thA - th0) * 0;
      th += (th0 - Rumo) * Math.exp(-u * 4);                                                   // continua o giro do quadril
      th += aW * Math.pow(u, 0.7) * Math.sin(phi - u * 4.2 - 1.6) + aS * env * Math.sin(wN - u * 5.6 - 0.5);  // onda da base à ponta
      th += (0.10 * Math.sin(t * 0.55 - u * 3) + 0.42 * ab * Math.sin(t * 2.1 - u * 3.6)) * u * u * lerp(1, 0.6, nadar) * parado + 0.05 * ruido(t * 0.2 + 3, u) * u;
      th = thA + clamp(th - thA, -0.27, 0.27);
      // vertical: pousa no chão em terra; acompanha a trajetória na água
      const dxs = -Math.sin(th) * L, dzs = -Math.cos(th) * L, g = chao(px + dxs, pz + dzs) + this.raioCauda[Math.min(i + 1, NC - 1)];
      const rg = Math.asin(clamp((g - py) / L, -0.9, 0.9)); let ra = -this._historico(tau * 0.8, 1) - 0.05 * (1 - e.submerso) * u; ra = Math.max(ra, rg);
      let ro = lerp(rg, ra, nadar) + ru * 0.16 * Math.sin(Math.min(1, u * 1.6) * Math.PI) ; ro = roA + clamp(ro - roA, -0.24, 0.24); this.rhoC[i] = ro = this._cp ? amortece(this.rhoC[i], ro, 14, dt) : ro; if (ro < rg - 0.02) this.rhoC[i] = ro = Math.min(rg, roA + 0.35);
      rlA *= 0.80; _e.set(ro, th, rlA, 'YXZ'); _q2.setFromEuler(_e); this.cauda[i].quaternion.copy(_q).invert().multiply(_q2); _q.copy(_q2);
      const cr = Math.cos(ro); px += dxs * cr; pz += dzs * cr; py += Math.sin(ro) * L; thA = th; roA = ro; if (i === 8) this.tresPontos.caudaMeio.set(px, py, pz);
    }
    this._cp = true; this.tresPontos.ponta.set(px, py, pz);

    // ---------- patas ----------
    this._patas(dt, e, chao, { duty, offF, f, mov, kr, av, nadar, terra, sx, cz, Rumo, pitch, t });
    raiz.updateMatrixWorld(true);
    const T = this.tresPontos; T.cabeca.setFromMatrixPosition(o.cabeca.matrixWorld); T.focinho.set(0, 0.02, this.focinhoZ * 0.96).applyMatrix4(o.cabeca.matrixWorld); T.peito.setFromMatrixPosition(o.peito.matrixWorld); T.quadril.setFromMatrixPosition(o.quadril.matrixWorld); T.meio.setFromMatrixPosition(o.torax_1.matrixWorld);
    if (o.boca) this.pBoca.setFromMatrixPosition(o.boca.matrixWorld); if (this.gE > 0.01) this.pGarra.setFromMatrixPosition(o[this.gLado > 0 ? 'dedos_mao_E' : 'dedos_mao_D'].matrixWorld); this._apontaBoca(dt);
  }

  /** linha do tempo da refeição e da presa carregada; devolve a rotação do corpo (giro da morte) */
  _mesa(dt, e, nadar) {
    const M = (this.me ??= { on: false, a: 0, y: 0, r: 0, e: 0, j: 0, g: 0, seg: 0.2 }), R = this.ref; this.carga = amortece(this.carga, this.levando ? 1 : 0, 9, dt); this.cava = Math.max(0, this.cava - dt); M.y = M.r = M.g = 0; let giro = 0; const alvoE = this.levando ? lerp(0.20, 0.10, nadar) : 0;
    if (!R) { M.a = amortece(M.a, this.alvoBoca ? 1 : 0, 5, dt); M.e = amortece(M.e, alvoE, 5, dt); M.y = this.carga * 0.05 * Math.sin(this.tempo * 1.7); M.on = M.a > 0.002 || Math.abs(M.e) > 0.002 || this.carga > 0.01; return 0; }
    const q0 = R.t, q = (R.t += dt * R.ritmo), ev = (n, t) => { if (q0 < t && q >= t) this.mesaEv?.(n, R); }; M.on = true; const gole = (t0) => { const g = (q - t0) / 0.44; if (g < 0 || g >= R.goles) return 0; const f = g % 1; M.g = Math.max(0, Math.sin((f - 0.45) * Math.PI / 0.55)) * (f > 0.45 ? 1 : 0); return f; };
    if (R.tipo === 'arranca') {
      const s0 = 0.55, s1 = 0.70, s2 = s1 + R.sac, s3 = s2 + 0.24, s4 = s3 + 0.42, s5 = s4 + R.goles * 0.44, s6 = s5 + 0.42; M.a = amortece(M.a, q < s3 ? 1 : 0, q < s0 ? 6 : 4.5, dt); ev('agarra', s1);
      const f = gole(s4); M.j = q < s0 ? 27 * G * suave(0.05, 0.38, q) : q < s1 ? lerp(27, 8, (q - s0) / (s1 - s0)) * G : q < s4 ? 8 * G : q < s5 ? (f < 0.45 ? lerp(5, 20, suave(0, 0.42, f)) : lerp(20, 3, suave(0.45, 0.62, f))) * G : 1.5 * G;
      if (q > s1 && q < s2 + 0.12) { const u = (q - s1) / R.sac, env = suave(0, 0.18, u) * (1 - suave(0.92, 1.1, u)); if (R.giro) { giro = PI2 * R.giro * R.lado * suave(0, 1, u); M.y = 0.10 * env * Math.sin(u * 20); } else { const w = u * PI2 * 2.5, k = Math.floor(u * 5 + 0.5); M.y = R.lado * 0.44 * env * Math.sin(w); M.r = -R.lado * 0.22 * env * Math.sin(w - 0.5); this._dm = R.lado * 0.10 * env * Math.sin(w - 0.9); if (k !== R.meia) { R.meia = k; this.mesaEv?.('puxa', R, Math.sign(Math.cos(w)) * R.lado); } } }
      ev('arranca', s2 + 0.10); const er = suave(s2, s4, q) * (1 - suave(s5, s6, q)); M.e = er * lerp(0.62, 0.42, nadar) + (q > s4 && q < s5 ? 0.10 * Math.sin(Math.PI * f) : 0) - 0.10 * suave(s1, s1 + 0.2, q) * (1 - suave(s2, s2 + 0.2, q)); ev('engole', s4 + 0.44 * (R.goles - 0.45)); if (q >= s6) { this.ref = null; this.mesaEv?.('fim', R); }
    } else {
      const s1 = 0.38, s2 = s1 + R.goles * 0.44, s3 = s2 + 0.40, f = gole(s1); M.a = amortece(M.a, 0, 5, dt); const er = suave(0, s1, q) * (1 - suave(s2, s3, q)); M.e = er * lerp(0.70, 0.48, nadar) + (q > s1 && q < s2 ? 0.13 * Math.sin(Math.PI * f) : 0); M.y = 0.10 * er * R.lado * Math.sin(q * 7); M.j = q < s1 ? lerp(M.seg, 19 * G, suave(0.05, s1, q)) : q < s2 ? (f < 0.45 ? lerp(6, 22, suave(0, 0.42, f)) : lerp(22, 4, suave(0.45, 0.62, f))) * G : 1.5 * G; ev('engole', s1 + 0.44 * (R.goles - 0.45)); if (q >= s3) { this.ref = null; this.mesaEv?.('fim', R); }
    }
    return giro;
  }
  /** quanto da refeição já passou pela garganta (0…1), para encolher o que está na boca */
  get engolido() { const R = this.ref; if (!R) return 0; const s = R.tipo === 'arranca' ? 0.70 + R.sac + 0.24 + 0.42 : 0.38; return clamp((R.t - s) / (R.goles * 0.44 * 0.8), 0, 1); }
  /** realimentação: corrige o pescoço até a boca encostar no ponto visado */
  _apontaBoca(dt) {
    const A = this.alvoBoca, k = Math.min(1, dt * 7); if (!A || (this.ref && (this.ref.giro || this.ref.t > 1.7) && this.ref.t > 0.7)) { if (!A) { this.miraP = amortece(this.miraP, 0, 5, dt); this.miraY = amortece(this.miraY, 0, 5, dt); } return; }
    const B = _a.setFromMatrixPosition(this.o.pescoco_1.matrixWorld), F = this.pBoca, dS = Math.hypot(F.x - B.x, F.z - B.z), dA = Math.max(0.05, Math.hypot(A.x - B.x, A.z - B.z)), eP = Math.atan2(A.y - B.y, dA) - Math.atan2(F.y - B.y, dS), eY = anguloCurto(Math.atan2(A.x - B.x, A.z - B.z) - Math.atan2(F.x - B.x, F.z - B.z)); this.miraP = clamp(this.miraP + clamp(eP, -0.5, 0.5) * k, -1.15, 0.7); this.miraY = clamp(this.miraY + clamp(eY, -0.5, 0.5) * k, -0.85, 0.85); this.erroBoca = F.distanceTo(A);
  }

  _patas(dt, e, chao, k) {
    const { duty, offF, f, mov, kr, av, nadar, terra, sx, cz, Rumo, t } = k, cfg = this.cfg, H = this.centro, S = this.S, qR = this.m.raiz.quaternion;
    const off = { HL: 0, HR: 0.5, FL: offF, FR: offF + 0.5 }; let balancando = 0, tenso = 0; for (const l of this.patas) if (l.modo === 'balanco') balancando++;
    const recolhe = this.recolhe = amortece(this.recolhe ?? 0, suave(0.25, 1.1, av), 2.6, dt), dl = this.deitar, nb = suave(0.05, 0.95, nadar);
    for (const l of this.patas) {
      if (nb < 1) {
        l.pai.updateWorldMatrix(false, false); const quadril = _d.copy(l.a.position).applyMatrix4(l.pai.matrixWorld).clone();
        // ponto neutro da pata, no referencial do corpo (sem a ondulação)
        const lat = (l.tras ? cfg.latTras : cfg.latFrente) * S * lerp(1, 1.12, dl), az = l.a.position.z * S, zc = (l.tras ? -H + az + cfg.zTras * S : H + az + cfg.zFrente * S) + dl * 0.02, xc = l.lado * lat;
        const nx = e.x + cz * xc + sx * zc, nz = e.z - sx * xc + cz * zc, vx = e.vx + e.giro * (nz - e.z), vz = e.vz - e.giro * (nx - e.x);
        const meia = mov ? duty / (2 * Math.max(f, 0.2)) : 0, p = (this.fase + off[l.id]) % 1, abre = (l.tras ? cfg.abrePe : cfg.abreMao) * G;
        if (!l.pronto) { l.pronto = true; l.fixo.set(nx, 0, nz); l.modo = 'apoio'; l.rumo = Rumo; l.normal.set(0, 1, 0); }
        const vMax = lerp(this.excAnda, this.excCorre, kr) * 0.5, durB = mov ? Math.min(0.34, (1 - duty) / Math.max(f, 0.2)) : 0.34 * Math.sqrt(Math.min(1, S)), lim = (alvo) => { const d = Math.hypot(alvo.x - nx, alvo.z - nz); if (d > vMax) { alvo.x = nx + (alvo.x - nx) * vMax / d; alvo.z = nz + (alvo.z - nz) * vMax / d; } return d; };
        if (l.modo === 'apoio') {
          const erro = Math.hypot(l.fixo.x - nx, l.fixo.z - nz);
          l.tApoio += dt; const estica = l.forca;   // acabou o alcance: dá o passo antes da hora (o pé plantado nunca desliza)
          if ((mov && p >= duty) || (!mov && erro > 0.10 * S && balancando === 0) || estica || erro > 1.1 * l.L + 0.2 * S) { l.modo = 'balanco'; l.t = 0; l.de.copy(l.fixo); l.rumoDe = l.rumo; l.forca = false; l.cedo = !(mov && p >= duty); balancando++; }
        }
        if (l.modo === 'balanco') {
          l.t = mov && p >= duty && !l.cedo ? Math.max(l.t, (p - duty) / (1 - duty)) : l.t + dt / durB;
          const resta = mov ? (1 - clamp(l.t, 0, 1)) * (l.cedo ? durB : (1 - duty) / Math.max(f, 0.2)) : 0; l.para.set(nx + vx * meia, 0, nz + vz * meia); lim(l.para);
          { // o pé só pousa onde a perna alcança sem esticar
            const gy = chao(l.para.x, l.para.z), dy = quadril.y - gy - l.sola, al = Math.sqrt(Math.max((0.965 * l.L) ** 2 - dy * dy, (0.25 * l.L) ** 2)), hx = l.para.x - quadril.x, hz = l.para.z - quadril.z, hd = Math.hypot(hx, hz); if (hd > al) { l.para.x = quadril.x + hx * al / hd; l.para.z = quadril.z + hz * al / hd; }
          } l.para.x += vx * resta; l.para.z += vz * resta;
          const s = clamp(l.t, 0, 1), q = suave(0, 1, s); l.fixo.lerpVectors(l.de, l.para, q); const arco = Math.sin(Math.PI * Math.pow(s, 0.85)); l.alto = arco * (l.tras ? 0.085 : 0.075) * S * lerp(0.85, 1.4, kr) * (cfg.passo ?? 1);
          const fora = arco * 0.04 * S * l.lado; l.fixo.x += cz * fora; l.fixo.z -= sx * fora; l.rumo = l.rumoDe + anguloCurto(Rumo - l.rumoDe) * q; l.rol = lerp(l.rolIni ?? 0, -0.14, suave(0.1, 0.75, s)) * (1 - suave(0.85, 1, s));
          if (l.t >= 1) { l.modo = 'apoio'; l.tApoio = 0; l.cedo = false; l.alto = 0; l.fixo.copy(l.para); l.rol = 0; l.rumo = Rumo; if (terra > 0.4) this.eventos.pisar?.(l, l.fixo.x, l.fixo.z, lerp(0.5, 1, kr)); }
        } else { l.alto = 0; const u = mov ? clamp((p / duty - 0.60) / 0.40, 0, 1) : 0; l.rol = amortece(l.rol, (l.tras ? 0.55 : 0.40) * u * u * this.andar, 22, dt); l.rolIni = l.rol; }
        // alvo do tornozelo no solo
        const gx = l.fixo.x, gz = l.fixo.z, g = chao(gx, gz), eN = 0.10 * Math.min(1, S); _n.set(chao(gx - eN, gz) - chao(gx + eN, gz), 2 * eN, chao(gx, gz - eN) - chao(gx, gz + eN)).normalize(); l.normal.lerp(_n, 1 - Math.exp(-14 * dt)).normalize();
        const ang = l.rumo + l.lado * abre; _a.set(Math.sin(ang), 0, Math.cos(ang)); const fr = _a.addScaledVector(l.normal, -_a.dot(l.normal)).normalize();
        const latv = _b.crossVectors(l.normal, fr).normalize();                                          // eixo de rolamento do pé
        // pivô na bola do pé; no fim do apoio o calcanhar sobe o quanto for preciso para a perna continuar alcançando
        const poe = () => { const cR = Math.cos(l.rol), sR = Math.sin(l.rol); return _t.set(gx, g + l.alto, gz).addScaledVector(l.normal, l.sola * cR + l.comp * sR).addScaledVector(fr, l.comp * (1 - cR) + l.sola * sR); };
        poe(); if (l.modo === 'apoio') for (let q = 0, D = _t.distanceTo(quadril); q < 10 && l.rol < 1.1 && D > 0.984 * l.L; q++) { l.rol += 0.11; poe(); const n = _t.distanceTo(quadril); if (n >= D) { l.rol -= 0.11; poe(); l.forca = true; break; } D = n; }
        const cima = _c.copy(l.normal).applyAxisAngle(latv, l.rol), frr = _p.copy(fr).applyAxisAngle(latv, l.rol);
        const qPe = _q2.copy(baseFC(frr, cima, _qb).multiply(l.invP));
        this._ik(l, quadril, _t, _w.copy(l.polo).applyQuaternion(qR), qPe); if (l.modo === 'apoio') { if (l.dobra > 0.990) l.forca = true; tenso = Math.max(tenso, l.dobra); }
      }
      if (nb > 0) this._remo(l, t, recolhe, e, chao);
      if (nb <= 0) { l.a.quaternion.copy(l.qa); l.b.quaternion.copy(l.qb); l.c.quaternion.copy(l.qc); } else if (nb >= 1) { l.a.quaternion.copy(l.fa); l.b.quaternion.copy(l.fb); l.c.quaternion.copy(l.fc); } else { l.a.quaternion.slerpQuaternions(l.qa, l.fa, nb); l.b.quaternion.slerpQuaternions(l.qb, l.fb, nb); l.c.quaternion.slerpQuaternions(l.qc, l.fc, nb); }
      const kg = l.tras ? 0 : Math.max(l.lado === this.gLado ? this.gE : 0, this.kCava); if (kg > 0.01) { this._garras(l, kg, t); l._g = true; } else if (l._g) { l._g = false; l.pronto = false; }
      l.d.quaternion.setFromAxisAngle(l.eixoPe, l.dedos0 - l.rol * 0.8 * (1 - nb) - kg * 0.45);
    }
    this.abaixa = amortece(this.abaixa, suave(0.955, 1.0, tenso) * 0.10 * this.cApoio * terra, 9, dt);   // pernas muito esticadas: o corpo baixa um pouco
    // ossos intermediários: metade da rotação da junta, para a pele dobrar sem torcer
    for (const [m, j] of this.meias) m.quaternion.identity().slerp(j.quaternion, 0.5);
  }

  /** pata dianteira livre do chão: golpe de garra ou escavação, em direções do tórax */
  _garras(l, k, t) {
    const s = l.lado, golpe = l.lado === this.gLado && this.gE > 0.01, q = golpe ? this.gS : 0.5 + 0.5 * Math.sin(t * 8.2 / Math.sqrt(Math.max(0.6, this.S)) + (s > 0 ? 0 : Math.PI)), m = (a, b, v) => v.set(s * lerp(a[0], b[0], q), lerp(a[1], b[1], q), lerp(a[2], b[2], q)).normalize();
    const A = golpe ? m([0.78, 0.20, 0.62], [0.34, -0.28, 0.92], _a) : m([0.40, -0.12, 0.92], [0.55, -0.66, 0.05], _a), B = golpe ? m([0.42, 0.52, 0.80], [-0.62, -0.42, 0.66], _b) : m([0.12, -0.42, 0.92], [0.18, -0.86, -0.42], _b), C = golpe ? m([0.22, 0.10, 0.98], [-0.72, -0.66, 0.26], _c) : m([0.05, -0.62, 0.78], [0.10, -0.55, -0.85], _c);
    l.ga ??= Qt(); l.gb ??= Qt(); l.gc ??= Qt(); l.ga.setFromUnitVectors(l.dB, A); _qa.copy(l.ga).invert(); l.gb.setFromUnitVectors(l.dC, B.applyQuaternion(_qa)); _qa.copy(l.ga).multiply(l.gb).invert(); l.gc.setFromUnitVectors(l.dD, C.applyQuaternion(_qa)); l.a.quaternion.slerp(l.ga, k); l.b.quaternion.slerp(l.gb, k); l.c.quaternion.slerp(l.gc, k);
  }

  /** patas na água: cada junta só dobra (sem torção), a partir da direção de repouso de cada osso */
  _remo(l, t, recolhe, e, chao) {
    const s = l.lado, tr = l.tras, r = recolhe, w = t * 1.25 + (tr ? 0 : 2.2) + (s > 0 ? 0 : 1.7), rem = Math.sin(w) * (1 - r), remc = Math.cos(w) * (1 - r), v = clamp(e.giro * s * -0.5, 0, 0.45) * r; // a pata de fora ajuda na curva
    const fundo = 1 - clamp((e.y - this.ventre - chao(e.x, e.z)) / (0.25 * this.S), 0, 1);
    const dir = (ax, ay, az, bx, by, bz, alvo) => alvo.set(s * lerp(ax, bx, r), lerp(ay, by, r), lerp(az, bz, r));
    const A = dir(0.90, -0.34 + 0.10 * remc + 0.25 * fundo, (tr ? -0.02 : -0.05) + 0.22 * rem, tr ? 0.56 : 0.50, -0.10, tr ? -0.82 : -0.86, _a); A.x += s * v; A.normalize();
    const B = dir(0.55, -0.72 + 0.45 * fundo, (tr ? -0.42 : 0.12) + 0.30 * rem, 0.10, -0.10, -0.99, _b); B.x += s * v * 0.6; B.normalize();
    const C = dir(0.42, -0.62 + 0.40 * fundo, (tr ? 0.10 : 0.45) + 0.30 * remc, tr ? 0.16 : 0.10, -0.06, -0.98, _c).normalize();
    l.fa.setFromUnitVectors(l.dB, A); _qa.copy(l.fa).invert(); l.fb.setFromUnitVectors(l.dC, B.applyQuaternion(_qa)); _qa.copy(l.fa).multiply(l.fb).invert(); l.fc.setFromUnitVectors(l.dD, C.applyQuaternion(_qa));
  }

  /** IK de dois ossos: comprimentos fixos e torção de repouso preservada */
  _ik(l, H, T, polo, qPe) {
    const d = _d.copy(T).sub(H); let D = d.length(); const max = l.L * 0.992, mn = Math.abs(l.l1 - l.l2) + l.L * 0.12; l.falta = Math.max(0, D - max); const pede = D; if (D > max) { D = max; d.setLength(D); } else if (D < mn) { D = mn; d.setLength(D); }
    const l1 = l.l1, l2 = l.l2, a = clamp((l1 * l1 - l2 * l2 + D * D) / (2 * D), -l1, l1), h = Math.sqrt(Math.max(l1 * l1 - a * a, 1e-6)); l.dobra = Math.min(pede / l.L, 1.2);
    const tt = _a.copy(d).divideScalar(D), pp = _b.copy(polo).addScaledVector(tt, -polo.dot(tt)).normalize(), nn = _c.crossVectors(pp, tt).normalize().clone();
    const K = pp.multiplyScalar(h).addScaledVector(tt, a).clone(), vv = d.clone().sub(K).normalize(); K.normalize();
    const QA = base(K, nn, Qt()).multiply(l.invA), QB = base(vv, nn, Qt()).multiply(l.invB);
    l.pai.getWorldQuaternion(_qa).invert(); l.qa.copy(_qa).multiply(QA); l.qb.copy(QA).invert().multiply(QB); l.qc.copy(QB).invert().multiply(qPe);
  }
}
