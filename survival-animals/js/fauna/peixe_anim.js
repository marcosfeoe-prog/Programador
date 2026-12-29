// Animação procedural do Mawsonia (celacanto): o corpo ondula pouco e a cauda empurra; no nado lento quem trabalha são as nadadeiras,
// com as peitorais alternadas e a segunda dorsal em par com a anal, como nos celacantos vivos.
import * as THREE from 'three';
import { clamp, lerp, suave, amortece, Mola, ruido } from '../nucleo/util.js';
import { RagdollPeixe } from './ragdoll_peixe.js';
const G = Math.PI / 180, NC = 8;

export class AnimadorPeixe {
  constructor(modelo) {
    this.m = modelo; const o = (this.o = modelo.ossos); o.corpo.position.y = 0; /* o eixo do corpo passa pela posição do animal */ this.mole = null; this.cfg = modelo.cfg; this.S = modelo.escala; this.k = this.S * (modelo.cfg.comprimento ?? 2.5) / 2.5; this.ritmo = modelo.cfg.ritmo ?? 1; this.cauda = Array.from({ length: NC }, (_, i) => o[`cauda_0${i + 1}`]); this.boca0 = (modelo.info.boca_repouso ?? 0) * G; this.fase = 0; this.tempo = Math.random() * 50; this.vira = new Mola(0, 6); this.pit = new Mola(0, 5); this.rol = new Mola(0, 4); this.boca = new Mola(0, 9); this.abre = 0; this.susto = 0; this.mo = 0; this.golpeT = 9; this.golpeL = 1; this.golpeF = 0; this.gp = 0; this.gm = 0; this.go = 0;
    const V = () => new THREE.Vector3(); this.tresPontos = { focinho: V(), cabeca: V(), meio: V(), caudaMeio: V(), ponta: V() }; this.zF = modelo.info.focinho[2] * this.S; this.eventos = {};
  }
  abocanha() { this.abre = 1; }
  impacto(lado, f) { this.golpeT = 0; this.golpeL = lado; this.golpeF = f; this.susto = 1; }
  reposiciona() { if (this.mole) { this.mole.solta(); this.mole = null; } }
  desossa(e) { if (!this.mole) { this.mole = new RagdollPeixe(this); this.mole.inicia(e); } }
  #pontos(e, p) { const T = this.tresPontos, s = Math.sin(e.rumo), c = Math.cos(e.rumo), cp = Math.cos(p), sp = Math.sin(p), em = (v, d) => v.set(e.x + s * d * cp, e.y + sp * d, e.z + c * d * cp), L = this.k; em(T.focinho, 1.2 * L); em(T.cabeca, 0.8 * L); em(T.meio, 0.1 * L); em(T.caudaMeio, -0.6 * L); em(T.ponta, -1.15 * L); }
  pausado(e) { this.m.raiz.position.set(e.x, e.y, e.z); this.m.raiz.rotation.set(0, e.rumo, 0); this.#pontos(e, 0); }

  /** e: x,y,z,rumo,vel,giro,vy,morto,debate */
  atualiza(dt, e) {
    const o = this.o, t = (this.tempo += dt), v = Math.abs(e.vel), mo = (this.mo = amortece(this.mo, e.morto ?? 0, 1.2, dt)), vivo = 1 - mo, deb = (e.debate ?? 0) * vivo; this.susto = Math.max(0, this.susto - dt * 0.7); this.golpeT += dt; const gq = this.golpeF * this.golpeL * Math.exp(-5 * this.golpeT) * Math.sin(this.golpeT * 15);
    const esf = suave(0.5, 4.5, v), f = (lerp(0.35, 0.75, suave(0, 0.8, v)) + 0.52 * v) * this.ritmo + deb * 3; this.fase = (this.fase + f * dt) % 1000; const w = this.fase * Math.PI * 2, amp = (lerp(1.1, 3.4, suave(0.1, 1.2, v)) + 3.6 * esf + 7 * deb) * G * vivo;
    const vira = this.vira.passo(clamp(e.giro * 0.34, -0.75, 0.75), dt) + gq * 0.8, pit = this.pit.passo(clamp(Math.atan2(e.vy, Math.max(v, 0.6)), -0.6, 0.6) * vivo, dt), rol = this.rol.passo(clamp(-e.giro * v * 0.10, -0.45, 0.45) + 0.05 * Math.sin(t * 0.8) * (1 - esf), dt);
    const raiz = this.m.raiz; raiz.position.set(e.x, e.y, e.z); raiz.rotation.set(-pit + mo * 0.12 * Math.sin(t * 0.5), e.rumo, rol + gq * 0.9 + mo * (2.75 + 0.10 * Math.sin(t * 0.42)));
    o.corpo.rotation.y = -amp * 0.9 * Math.sin(w) + vira * 0.14; o.cabeca.rotation.y = amp * 0.9 * Math.sin(w - 0.3) * 0.8 + vira * 0.30 + 0.03 * ruido(t * 0.4, 2) * vivo; o.cabeca.rotation.x = -0.05 * ruido(t * 0.3, 5) * vivo;
    for (let i = 0; i < NC; i++) { const u = (i + 1) / NC; this.cauda[i].rotation.y = amp * (0.35 + 1.55 * u * u) * Math.sin(w - 0.62 * i - 0.5) - vira * 0.17 + 0.05 * mo * Math.sin(t * 0.6 - i * 0.5); this.cauda[i].rotation.z = 0; }
    // nadadeiras: remo lento e alternado; recolhem no arranque
    const rem = (1 - esf) * vivo, r = t * 2.1, dobra = lerp(0, 0.75, esf), P = (b, l, fi) => { b.rotation.set(0.42 * rem * Math.sin(r + fi) - 0.10 + dobra * 0.10, l * (0.55 * rem * (0.6 + 0.4 * Math.sin(r + fi + 1.3)) + 0.10 - 0.05 * esf + mo * 0.5), l * (0.30 * rem * Math.cos(r + fi) + mo * 0.3)); };
    P(o.peitoral_E, 1, 0); P(o.peitoral_D, -1, Math.PI); o.pelvica.rotation.set(-0.12 + 0.35 * dobra + 0.10 * rem * Math.sin(r + 2), 0.30 * rem * Math.sin(r + 2), 0.38 * rem * Math.sin(r + 2.6) + mo * 0.3);
    const par = Math.sin(r * 0.9 + 0.7); o.dorsal_2.rotation.set(0.34 * dobra, 0.36 * rem * Math.sin(r * 0.9), 0.36 * rem * par); o.anal.rotation.set(-0.30 * dobra, 0.36 * rem * Math.sin(r * 0.9), -0.36 * rem * par); o.dorsal_1.rotation.set(-0.20 * esf * vivo - 0.22 * mo, 0.08 * Math.sin(w - 1) * vivo, 0.07 * Math.sin(t * 1.3) * rem);
    // boca e brânquias
    this.abre = Math.max(0, this.abre - dt * 2.4); const resp = Math.sin(t * lerp(2.2, 6.5, Math.max(esf, deb))) * vivo, ab = this.boca.passo((5 + 3.5 * resp + 8 * deb + 9 * mo) * G + suave(0, 0.35, this.abre) * 30 * G, dt); o.mandibula.rotation.x = ab - this.boca0; const br = 1 + 0.07 * Math.max(0, -resp) + 0.10 * suave(0.2, 0.7, this.abre); o.branquias.scale.set(br, 1, 1);
    this.#pontos(e, pit);
  }
}
