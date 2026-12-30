// A boca como ferramenta: prender a presa, carregar, largar no chão e comer. Vale para o jogador e para a fauna.
// A presa carregada continua sendo um corpo mole: só o ponto preso entre os dentes acompanha a cabeça.
import * as THREE from 'three';
import { clamp } from '../nucleo/util.js';
import { alturaEm } from '../mundo/relevo.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _pt = [];
/** cabe inteira na boca e pode ser engolida de uma vez? */
export const engoleInteira = (at, b) => b.miudo || (b.tipo !== 'onca' && b.comprimento < at.comprimento * (b.tipo === 'croc' ? 0.15 : 0.205));
/** massa de tudo o que resta na presa, na mesma unidade usada para matar a fome */
export const massaDe = (b) => (b.massa ?? b.m?.cfg.massa ?? 1) * Math.max(1, b.carne ?? 1);

export class Boca {
  constructor(dono, f) { this.d = dono; this.f = f; this.carga = null; this.prato = null; this.pedaco = 0; this.t = 0; this.segue = false; this.alvo = new THREE.Vector3(); this.eventos = {}; }
  /** religa a animação (o jogador troca de corpo quando muda de espécie) */
  liga() { this.d.anim.mesaEv = (n, r, l) => this.#ev(n, r, l); }
  get ocupada() { return !!(this.carga || this.prato); }
  /** pode ser levada na boca? */
  leva(b) { return !!b && !b.jogador && !b.fantoche && b.tipo !== 'onca' && !b.vivo && !b.fora && !b.naBoca && (b.miudo || b.comprimento <= this.d.comprimento * 0.62); }
  get #perto() { return this.f.volumeEm(this.d.e.x, this.d.e.z); }

  /** prende a presa entre os dentes */
  pega(b) {
    if (this.ocupada || !this.leva(b) || this.d.anim.mole) return false; const d = this.d, A = d.anim, p = A.pBoca, L = A.m.ossos.boca.userData.L * d.S; this.carga = b; b.naBoca = d; b.solto = null; A.paraComer(); A.levando = 1;
    const esp = b.miudo ? (b.espessura ?? 0.05) : b.tipo === 'croc' ? (b.m.info.ventre + b.m.info.dorso) * b.S * 0.62 : b.espessura; if (A.me) A.me.seg = clamp(esp / L * 0.8, 0.07, 0.42);
    if (!b.miudo) { if (!b.anim.mole) b.anim.desossa(b.e, alturaEm, { x: 0, z: 0, f: 0, lado: 1 }); const M = b.anim.mole; M.pino = { i: b.tipo === 'croc' ? M.perto(p.x, p.y, p.z) : 2, x: p.x, y: p.y, z: p.z, f: 0.35 }; }
    d.ctl.carrega = b.miudo ? 1 : clamp(1.02 - 0.62 * (b.comprimento / d.comprimento) ** 1.1, 0.5, 1); const v = this.#perto; if (v) { this.f.j.audio.pega?.(v); } return true;
  }
  /** abre a boca: a presa cai solta, com a velocidade do corpo */
  larga(forca = 0) {
    const b = this.carga, d = this.d; if (!b) return null; const e = d.e, s = Math.sin(e.rumo), c = Math.cos(e.rumo); this.carga = null; this.prato = null; d.anim.levando = 0; d.ctl.carrega = 1; if (b.naBoca !== d || b.fora) return null; b.naBoca = null; b.tSolto = this.f.t; b.tMorto = Math.min(b.tMorto ?? 0, 20); b.largadoPor = d;
    if (b.miudo) b.solto = { vx: e.vx + s * (0.4 + forca), vy: 0.3, vz: e.vz + c * (0.4 + forca), g: Math.random() * 4 - 2 }; else if (b.anim.mole) { const M = b.anim.mole; M.pino = null; M.enc = 1; M.quieto = 0; for (let i = 0; i < M.p.length; i++) { M.ant[i].x = M.p[i].x - (e.vx + s * forca) / 60; M.ant[i].z = M.p[i].z - (e.vz + c * forca) / 60; M.ant[i].y = M.p[i].y; } }
    this.prato = null; return b;
  }
  /** começa a comer: a presa da boca (inteira, se couber) ou uma carcaça ao alcance */
  come(b = this.carga, segue = true) {
    const d = this.d, A = d.anim; if (!b || this.prato || A.comendo || A.mordendo) return false; this.segue = segue; this.t = 0;
    if (this.carga === b) { if (engoleInteira(d, b)) { this.prato = { b, inteira: true }; if (!d.ctl.semAnimacao) A.comer('engole', { goles: b.miudo ? 1 : b.comprimento < d.comprimento * 0.13 ? 2 : 3 }); return true; } this.larga(); }
    if (b.fora || b.vivo || b.naBoca) return false; this.prato = { b, inteira: false }; this.#ponto(); A.alvoBoca = this.alvo; d.ctl.prato = this.alvo; return true;
  }
  para() { const A = this.d.anim; if (this.prato?.inteira) return; this.prato = null; this.pedaco = 0; A.paraComer(); this.d.ctl.prato = null; }
  /** pode parar no meio? (depois de arrancar o pedaço, termina de engolir) */
  get parvel() { const R = this.d.anim.ref; return !this.prato?.inteira && (!R || R.t < 0.7); }
  /** ponto da carcaça mais próximo da boca */
  #ponto() { const b = this.prato.b, F = this.d.anim.pBoca; let m = 1e9; for (const [p, r] of b.pontos(_pt)) { const q = p.distanceTo ? p.distanceTo(F) : Math.hypot(p.x - F.x, p.y - F.y, p.z - F.z); if (q - r * 0.6 < m) { m = q - r * 0.6; this.alvo.set(p.x, p.y + r * 0.15, p.z); this.raio = r; } } return m; }
  /** distância da boca até a superfície da presa */
  ate(b) { const F = this.d.anim.pBoca; let m = 1e9; for (const [p, r] of b.pontos(_pt)) m = Math.min(m, Math.hypot(p.x - F.x, p.y - F.y, p.z - F.z) - r); return m; }

  #nutre(b, massa) { const d = this.d; if (d.jogador) d.alimenta(b, massa); else d.nutre(massa); }
  #ev(n, R, lado) {
    const P = this.prato, d = this.d, F = d.anim.pBoca, v = this.#perto, j = this.f.j, b = P?.b; if (!P) return;
    if (n === 'agarra') { if (v) j.audio.pega?.(v); this.eventos.agarra?.(); }
    else if (n === 'puxa') { const e = d.e; b.anim?.mole?.puxa(F.x, F.y, F.z, Math.cos(e.rumo) * lado - Math.sin(e.rumo) * 0.5, 0.25, -Math.sin(e.rumo) * lado - Math.cos(e.rumo) * 0.5, 2.0 * Math.min(1.5, d.S * d.m.tam / Math.max(0.3, b.S ?? 1))); if (v) { j.part?.sangue(F.x, F.y, F.z, 3); j.audio.rasga?.(v * 0.45); } this.eventos.puxa?.(); }
    else if (n === 'arranca') { P.massa = b.massa ?? b.m?.cfg.massa ?? 1; if (b.fora || !b.come()) { this.para(); return; } this.pedaco = 1; const e = d.e; b.anim?.mole?.puxa(F.x, F.y, F.z, -Math.sin(e.rumo), 0.5, -Math.cos(e.rumo), 3.0 * Math.min(1.4, d.S / Math.max(0.3, b.S ?? 1))); if (v) { j.part?.sangue(F.x, F.y, F.z, 11); j.audio.rasga?.(v); if (F.y < 0) j.part?.bolhas(F.x, F.y, F.z, 8, 0.2); } this.eventos.arranca?.(); }
    else if (n === 'engole') { if (v) j.audio.engole?.(v); if (P.inteira) { P.feito = true; this.#nutre(b, massaDe(b)); } else if (this.pedaco) this.#nutre(b, P.massa); }
    else if (n === 'fim') { this.pedaco = 0; if (P.inteira) { this.#some(b); this.prato = null; } else if (this.segue && !b.fora && !b.naBoca && b.carne > 0 && !(d.cheio?.())) { this.#ponto(); this.t = 0.3; } else this.para(); this.eventos.fim?.(); }
  }
  #some(b) { this.carga = null; b.naBoca = null; const A = this.d.anim; A.levando = 0; A.carga = 0; this.d.ctl.carrega = 1; if (b.miudo) b.some(); else { b.carne = 0; b.fora = true; if (b.anim.mole) { b.anim.mole.pino = null; b.anim.mole.enc = 1; } } }

  atualiza(dt) {
    const d = this.d, A = d.anim, P = this.prato; if (!d.vivo) { if (this.carga) this.larga(); if (P) { this.prato = null; this.pedaco = 0; d.ctl.prato = null; } return; }
    if (d.ctl.semAnimacao) A.paraComer();
    if (this.carga && (this.carga.naBoca !== d || this.carga.fora)) { this.larga(); A.paraComer(); return; } // a presa sumiu ou mudou de dono
    if (this.carga) this.#segura(dt); if (!P) return; const b = P.b; this.t += dt;
    if (d.ctl.semAnimacao) { // longe da câmera: o mesmo resultado, sem animação
      if (!P.inteira && (b.naBoca || b.reservado)) return this.para(); if (this.t < (P.inteira ? 1.6 : 3.6)) return; this.t = 0; if (P.inteira) { if (!P.feito) this.#nutre(b, massaDe(b)); this.#some(b); this.prato = null; } else { const m = b.massa ?? b.m?.cfg.massa ?? 1; this.pedaco = 0; if (b.fora || !b.come()) return this.para(); this.#nutre(b, m); if (!this.segue || b.fora || d.cheio?.()) this.para(); } return;
    }
    if (P.inteira) { if (!A.comendo) { if (P.feito) { this.#some(b); this.prato = null; } else if (!A.comer('engole', { goles: 2 })) this.prato = null; } return; }
    if (b.fora || b.naBoca || b.reservado || (b.vivo && !A.comendo)) { if (!this.pedaco) this.para(); return; }
    const dist = this.#ponto(); if (!A.comendo) { A.alvoBoca = this.alvo; d.ctl.prato = this.alvo; const ok = dist < 0.20 * Math.max(0.4, d.S * d.m.tam) + 0.05; if (dist > 3.2 * Math.max(0.5, d.S * d.m.tam) || this.t > 5) return this.para(); if ((ok && this.t > 0.35) || (this.t > 1.8 && dist < 0.6 * Math.max(0.5, d.S * d.m.tam))) { const grande = b.comprimento > d.comprimento * 0.42, agua = d.e.nadar > 0.6; this.t = 0; A.comer('arranca', { giro: agua && grande && Math.random() < 0.55 ? (d.S < 0.5 ? 2 : 1) : 0, goles: d.S < 0.5 ? 2 : 3 }); } }
    else if (A.ref?.t > 0.7) d.ctl.prato = null;
  }
  /** mantém a presa presa: cruzada entre os dentes, escorregando para a garganta enquanto é engolida */
  #segura(dt) {
    const d = this.d, A = d.anim, b = this.carga, g = this.prato?.inteira && A.comendo ? A.engolido : 0, F = _v.copy(A.pBoca); if (g > 0) F.lerp(A.tresPontos.cabeca, g * 0.85); const enc = 1 - 0.75 * g;
    if (b.miudo) { const e = b.e; e.x = F.x; e.y = F.y; e.z = F.z; e.rumo = d.e.rumo + Math.PI / 2; b.enc = enc; b.vaiJunto = d; return; }
    const M = b.anim.mole; if (!M) return; if (M.pino) { M.pino.x = F.x; M.pino.y = F.y; M.pino.z = F.z; M.pino.f = Math.min(1, M.pino.f + dt * 3); } M.enc = enc;
    if (!d.ctl.semAnimacao) M.passo(dt, b.e, alturaEm); else { const q = M.p[M.pino?.i ?? 0], dx = F.x - q.x, dy = F.y - q.y, dz = F.z - q.z; for (let i = 0; i < M.p.length; i++) { M.p[i].x += dx; M.p[i].y += dy; M.p[i].z += dz; M.ant[i].copy(M.p[i]); } M.escreve(b.e); }
  }
}

/** pedaços de carne entre os dentes, instanciados para todos os que estão comendo */
export class Pedacos {
  constructor(material) {
    const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.28 * Math.sin(x * 4.1 + z * 3.3) + 0.18 * Math.sin(y * 7.7 + x * 2.1); p.setXYZ(i, x * k * 1.25, y * k * 0.62, z * k * 0.9); const pele = y > 0.45 ? 1 : 0, v = 0.75 + 0.25 * Math.sin(x * 9 + z * 7); c.set(pele ? [0.10, 0.09, 0.07] : [0.24 * v, 0.038 * v, 0.030 * v], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
    this.I = new THREE.InstancedMesh(g, material, 14); this.I.count = 0; this.I.frustumCulled = false; this.I.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.s = new THREE.Vector3();
  }
  atualiza(crocs) { let n = 0; for (const c of crocs) { const B = c.boca; if (!B?.pedaco || n >= 14 || !(c.jogador || c.m.raiz.visible)) continue; const A = c.anim, g = A.engolido; _w.lerpVectors(A.pBoca, A.tresPontos.cabeca, g * 0.8); A.m.ossos.boca.getWorldQuaternion(this.q); this.s.setScalar(0.085 * c.S * c.m.tam * (A.cfg.comprimento / 4.6) ** 0.5 * (1 - 0.7 * g)); this.m.compose(_w, this.q, this.s).toArray(this.I.instanceMatrix.array, 16 * n++); } this.I.count = n; this.I.visible = n > 0; if (n) this.I.instanceMatrix.needsUpdate = true; }
}
