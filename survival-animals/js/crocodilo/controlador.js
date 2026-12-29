// Física e controle: terra, água rasa, água funda, mergulho, inércia, colisões, oxigênio.
import { clamp, lerp, suave, amortece, anguloCurto, Mola } from '../nucleo/util.js';
import { colide } from '../mundo/colisao.js';
import { OXIGENIO } from '../config.js';
import { LIM, foraDe, marEm } from '../mundo/relevo.js';
import { ondaEm, inclinacaoEm, correnteEm } from '../mundo/ondas.js';
import { uLinha } from './modelo.js';
import { velPorte } from './animador.js';

const emp = { x: 0, z: 0 }, _c = { x: 0, z: 0 }, a_ = (c) => c.a.cApoio;

export class Controlador {
  constructor(modelo, anim, chao) {
    this.troca(modelo, anim); this.chao = chao; this.eventos = {};
    this.e = { x: 0, y: 0, z: 0, rumo: 0, vel: 0, giro: 0, vx: 0, vz: 0, vy: 0, nadar: 0, submerso: 0, olharY: 0, olharP: 0, erguer: false };
    this.rumoVel = 0; this.mergulhando = false; this.subindo = false; this.oxigenio = 1; this.exausto = false; this.meio = 'terra'; this.prof = 0; this.yM = new Mola(0, 10); this.molhado = 0; this.impulso = 0; this.tempo = 0; this.bateu = 0; this.toque = 0; this.colisao = true; this.distancia = 0;
  }
  troca(modelo, anim) { this.m = modelo; this.a = anim; this.cfg = modelo.cfg; const S = modelo.escala; this.flutua = -(modelo.info.dorso - (modelo.cfg.emerso ?? 0.066)) * S; this.ventre = modelo.info.ventre * S; this.vm = velPorte(S) * (this.bonusV ?? 1); this.k = clamp(S, 0.3, 1); this.agil = (modelo.cfg.agil ?? 1) * (this.bonusA ?? 1) * (1 + 0.55 * Math.max(0, 1 - S)); const T = S * (modelo.tam ?? 1); this.sondas = [[anim.centro + anim.compPescoco + 0.30 * T, 0.15], [anim.centro + 0.12 * T, 0.24], [0, 0.28], [-anim.centro, 0.26], [-anim.centro - 0.55 * T, 0.18]].map(([o, r]) => [o, r * T]); }
  poe(x, z, rumo) {
    const e = this.e; Object.assign(e, { x, z, rumo, vel: 0, giro: 0, vx: 0, vz: 0, vy: 0, nadar: 0, submerso: 0 }); this.rumoVel = rumo; const g = this.#solo(); e.y = Math.max(g + a_(this), this.flutua); this.onda = 0; this.yM.fixa(e.y); this.mergulhando = this.subindo = false; this.a.reposiciona();
  }
  #solo() { const e = this.e, H = this.a.centro, s = Math.sin(e.rumo) * H, c = Math.cos(e.rumo) * H, f = this.chao, a = f(e.x + s, e.z + c), b = f(e.x - s, e.z - c), m = f(e.x, e.z); this.gMax = Math.max(a, b, m); return Math.max((a + b) / 2, (a + b + m) / 3, m - 0.06); }

  /** a onda ergue e inclina quem está na superfície; a correnteza e o puxo da arrebentação arrastam quem nada */
  #onda(dt) {
    const e = this.e; this.onda = 0; let p = 0, r = 0; if (marEm(e.x, e.z) > 0.03) { this.onda = ondaEm(e.x, e.z) * (1 - 0.7 * e.submerso); inclinacaoEm(e.x, e.z, _c); const s = Math.sin(e.rumo), c = Math.cos(e.rumo), k = Math.min(1, 2.6 / (0.6 + this.a.centro)); p = Math.atan(_c.x * s + _c.z * c) * k; r = Math.atan(_c.x * c - _c.z * s); }
    e.ondaP = amortece(e.ondaP ?? 0, p, 5, dt); e.ondaR = amortece(e.ondaR ?? 0, r, 5, dt); e.onda = this.onda; if (e.nadar > 0.3) { correnteEm(e.x, e.z, _c); const k = e.nadar * (this.arrasto ?? 1) * (e.noFundo ? 0.2 : 1) * dt; e.x += _c.x * k; e.z += _c.z * k; this.corrente = Math.hypot(_c.x, _c.z); } else this.corrente = 0; return this.onda;
  }
  /** ent: { mx, my, correr, mergulhar, subir } · camY: rumo da câmera */
  atualiza(dt, ent, camY, camP = 0) {
    const e = this.e, c = this.cfg, a = this.a; this.tempo += dt; const fl = this.flutua + this.#onda(dt);
    const forca = this.prato || a.comendo ? 0 : Math.min(1, Math.hypot(ent.mx, ent.my)), quer = forca > 0.08, corre = ent.correr && quer;
    const g = this.#solo(); this.prof = Math.max(0, -this.chao(e.x, e.z));
    const yChao = g + a.apoio, nadaAlvo = suave(0.0, 0.20 * this.k, fl - yChao);
    // ---------- direção ----------
    const agua = e.nadar; let giroAlvo = 0, fator = 1;
    if (quer) {
      const alvo = camY + Math.atan2(-ent.mx, ent.my), err = anguloCurto(alvo - e.rumo); const rap = clamp(Math.abs(e.vel) / 4, 0, 1);
      const mx = lerp(c.giro * lerp(1, 0.82, rap), lerp(1.55, 1.15, rap), agua); giroAlvo = clamp(err * 3.2, -mx * (this.agil ?? 1), mx * (this.agil ?? 1)); fator = lerp(0.22, 1, suave(-0.3, 0.75, Math.cos(err)));
    }
    // bote: o corpo gira em direção à presa enquanto a boca fecha
    if (this.prato) { const p = this.prato, er = anguloCurto(Math.atan2(p.x - e.x, p.z - e.z) - e.rumo); giroAlvo = Math.abs(er) > 0.10 ? clamp(er * 1.7, -0.8, 0.8) : 0; } // à mesa: vira de frente para a comida
    let kg = lerp(6.5, 3.4, agua) * (this.agil ?? 1); this.errBote = null; if (this.presa && a.tMordida >= 0 && a.tMordida < (a.tBote ?? 0.36)) { const p = this.presa, er = anguloCurto(Math.atan2(p.x - e.x, p.z - e.z) - e.rumo); this.errBote = er; giroAlvo = a.pesado ? clamp(er * 2.4, -0.62, 0.62) : clamp(er * 7, -2.9, 2.9); kg = a.pesado ? 4 : 13; } else if (a.tMordida < 0 || a.tMordida >= (a.tBote ?? 0.36)) this.presa = null;
    e.giro = amortece(e.giro, giroAlvo * (1 - a.deitar * 0.7), kg, dt); e.rumo += e.giro * dt;
    // ---------- velocidade: aceleração progressiva e inércia ----------
    const vmT = (corre ? c.corre : c.anda) * this.vm, vmA = (corre ? c.nadaRapido : c.nada) * this.vm; const sx = Math.sin(e.rumo), cz = Math.cos(e.rumo);
    const incl = (this.chao(e.x + sx * 1.2, e.z + cz * 1.2) - this.chao(e.x - sx * 0.4, e.z - cz * 0.4)) / 1.6;
    const molha = suave(0.05, 0.45, this.prof) * (1 - agua); let vm = lerp(vmT * clamp(1 - Math.max(incl, 0) * 1.25 + Math.max(-incl, 0) * 0.25, 0.3, 1.12) * (1 - suave(0.80, 1.15, incl)) * (1 - 0.25 * molha), vmA, agua);
    let va = quer ? vm * forca * fator * (this.fator ?? 1) * (this.carrega ?? 1) * (1 - suave(0.25, 0.7, a.deitar)) : 0; if ((a.mordendo || a.tGarra >= 0) && agua < 0.5) va *= 0.5; if (a.tRugido >= 0) va *= 0.25;
    const ac = va > e.vel ? lerp(corre ? 2.3 : 1.5, corre ? 2.6 : 1.5, agua) : lerp(3.4, 0.85 + 0.35 * e.vel, agua); e.vel += clamp(va - e.vel, -ac * dt, ac * dt);
    if (this.impulso > 0) { this.impulso -= dt; if (this.impulso < 0.36 && this.impulso > 0.20) e.vel += lerp(7.5, 13, agua) * dt; }
    this.rumoVel += anguloCurto(e.rumo - this.rumoVel) * (1 - Math.exp(-lerp(11, 2.6, agua) * dt));
    e.vx = Math.sin(this.rumoVel) * e.vel; e.vz = Math.cos(this.rumoVel) * e.vel; e.x += e.vx * dt; e.z += e.vz * dt; this.distancia += e.vel * dt;
    if (this.prato) { const p = this.prato, F = a.pBoca, l = 0.9 * Math.sqrt(this.k) * dt, kx = Math.min(1, 2.6 * dt), dx = clamp((p.x - F.x) * kx, -l, l), dz = clamp((p.z - F.z) * kx, -l, l); e.x += dx; e.z += dz; }
    else if (a.ref?.tipo === 'arranca' && a.ref.t > 0.75 && a.ref.t < 2.1) { const r = 0.22 * this.k * dt; e.x -= sx * r; e.z -= cz * r; } // recua puxando a carne
    if (this.colisao) this.#colisoes(dt);
    // ---------- vertical ----------
    const sF = a.centro * 1.35 + e.vel * 0.10, min = Math.max(this.gMax, agua > 0.5 ? this.chao(e.x + Math.sin(e.rumo) * sF, e.z + Math.cos(e.rumo) * sF) - 0.05 : -99) + this.ventre * 0.96, podeMergulhar = fl - min > 0.30 * this.k && agua > 0.6, submAntes = e.submerso;
    if (ent.mergulhar && !this.mergulhando && podeMergulhar && !this.exausto) { this.mergulhando = true; this.subindo = false; this.toque = 0.95; } else if (ent.mergulhar && !this._mAnt && !this.mergulhando) { if (agua > 0.4 && !podeMergulhar) this.eventos.aviso?.('Raso demais para mergulhar'); else if (this.exausto) this.eventos.aviso?.('Sem fôlego — respire na superfície'); }
    this._mAnt = ent.mergulhar; this.toque = Math.max(0, this.toque - dt);
    if (ent.subir && this.mergulhando) this.subindo = true;
    if (this.mergulhando) {
      const desce = (ent.mergulhar || this.toque > 0) && !this.exausto; if (desce) this.subindo = false; const rap = (corre ? (this.prof > 18 ? 2.5 : 1.5) : 1) * (this.prof > 18 ? 1.25 : 1);
      const vyA = desce ? -1.15 * rap : this.subindo || this.exausto ? 1.25 * rap : 0; e.vy = amortece(e.vy, vyA, 2.1, dt); let y = e.y + e.vy * dt;
      if (y < min) { y = amortece(e.y, min, 10 + 7 * Math.abs(e.vel), dt); e.vy = Math.max(e.vy, 0) + (y - e.y) / Math.max(dt, 1e-3) * 0.3; }
      if (y >= fl - 0.02 && !desce) { this.mergulhando = this.subindo = false; if (e.vy > 0.5) this.eventos.respingo?.(e.x + sx * a.centro * 1.6, e.z + cz * a.centro * 1.6, clamp(e.vy * 0.45 + e.vel * 0.08, 0.2, 0.8)); this.yM.fixa(y - this.onda); this.yM.d = Math.min(e.vy, 1.0); }
      if (nadaAlvo < 0.5) { this.mergulhando = false; this.yM.fixa(y - this.onda * e.nadar); } e.y = y; e.nadar = amortece(e.nadar, 1, 5, dt);
      if (y - min < 0.10 && Math.abs(e.vel) < 0.7 && !this.subindo) e.noFundo = true; else e.noFundo = false;
    } else {
      e.noFundo = false; const bal = (0.014 * Math.sin(this.tempo * 1.1) + 0.008 * Math.sin(this.tempo * 1.9 + 1)) * this.k, afunda = 0.035 * suave(2.2, 4.6, e.vel) * -1;
      const nA = e.nadar; e.nadar = amortece(e.nadar, nadaAlvo, 4.2, dt); const alvo = Math.max(yChao, lerp(yChao, fl + bal - afunda, nadaAlvo)), on = this.onda * e.nadar, ant = this.yM.v; const rel = this.yM.passo(alvo - on, dt, yChao > e.y ? 13 + 2 * Math.abs(e.vel) : lerp(13, 5.5, e.nadar)); e.y = Math.max(rel + on, yChao - 0.3); e.vy = (rel - ant) / Math.max(dt, 1e-3) * (e.nadar > 0.5 ? 0.35 : 0);
      if (nA < 0.5 && e.nadar >= 0.5 && e.vel > 1.0) this.eventos.respingo?.(e.x + sx * a.centro * 1.4, e.z + cz * a.centro * 1.4, clamp(e.vel / 3.2, 0.25, 1));
    }
    e.submerso = suave(0.10 * this.k, 0.55 * this.k, fl - e.y); if (submAntes < 0.5 && e.submerso >= 0.5) this.eventos.imersao?.(true); if (submAntes >= 0.5 && e.submerso < 0.5) this.eventos.imersao?.(false);
    // ---------- oxigênio ----------
    if (e.submerso > 0.6) { this.oxigenio = Math.max(0, this.oxigenio - dt / OXIGENIO * (corre ? 1.7 : 1)); if (this.oxigenio === 0 && !this.exausto) { this.exausto = true; this.subindo = true; this.eventos.aviso?.('Fôlego esgotado — subindo'); } } else { this.oxigenio = Math.min(1, this.oxigenio + dt / 9); if (this.oxigenio > 0.3) this.exausto = false; }
    // ---------- meio e pele molhada ----------
    const meio = e.submerso > 0.6 ? 'mergulho' : e.nadar > 0.55 ? 'funda' : this.prof > 0.04 ? 'rasa' : 'terra'; if (meio !== this.meio) { const m0 = this.meio; this.meio = meio; this.eventos.meio?.(meio, m0); }
    if (e.nadar > 0.4) this.molhado = Math.min(1, this.molhado + dt * 2); else this.molhado = Math.max(0, this.molhado - dt / 30); this.m.uMolhado.value = this.molhado; uLinha.value = 0.015;
    // ---------- olhar ----------
    const rel = anguloCurto(camY - e.rumo), pes = Math.abs(rel) < 2.0 ? 1 : 0; e.olharY = amortece(e.olharY, (quer ? clamp(anguloCurto(camY + Math.atan2(-ent.mx, ent.my) - e.rumo), -0.9, 0.9) * 0.8 : clamp(rel, -0.7, 0.7) * pes), 4, dt); if (this.errBote !== null) e.olharY = amortece(e.olharY, clamp(this.errBote * 1.3, -0.85, 0.85), 16, dt); e.olharP = amortece(e.olharP, clamp(camP, -0.3, 0.3) * pes * 0.5, 4, dt); e.erguer = quer;
    if (this.semAnimacao) { a.pausado(e); this.dtA = 0; } else if ((this.passo ?? 1) > 1) { this.dtA = (this.dtA ?? 0) + dt; if (this.vez) { a.atualiza(Math.min(this.dtA, 0.12), e, this.chao); this.dtA = 0; } } else a.atualiza(dt, e, this.chao);
  }
  /** quem está longe da câmera anda pelo mapa com contas simples: sem colisões finas, molas ou patas */
  longe(dt, ent, alvoR) {
    const e = this.e, c = this.cfg, a = this.a, f = this.chao; this.tempo += dt; const forca = this.prato ? 0 : Math.min(1, Math.hypot(ent.mx, ent.my)), g = f(e.x, e.z), agua = this.flutua > g + a.cApoio ? 1 : 0, er = anguloCurto(alvoR + Math.atan2(-ent.mx, ent.my) - e.rumo), gm = (agua ? 1.3 : c.giro) * this.agil * dt; if (forca > 0.05) e.rumo += clamp(er, -gm, gm); e.giro = 0;
    const vm = (agua ? (ent.correr ? c.nadaRapido : c.nada) : ent.correr ? c.corre : c.anda) * this.vm * (this.fator ?? 1) * (this.carrega ?? 1), va = vm * forca * Math.max(0.2, Math.cos(er)); e.vel += clamp(va - e.vel, -2.4 * dt, 2.0 * dt); const s = Math.sin(e.rumo), k = Math.cos(e.rumo), nx = e.x + s * e.vel * dt, nz = e.z + k * e.vel * dt, h = f(nx, nz); if (h > 0 && h - g > 0.9 * e.vel * dt + 0.02 && (this.trava = (this.trava ?? 0) + dt) < 2.5) e.vel *= 0.3; else { if (h - g < 0.5 * e.vel * dt + 0.01) this.trava = 0; e.x = clamp(nx, LIM.x0, LIM.x1); e.z = clamp(nz, LIM.z0, LIM.z1); }
    this.rumoVel = e.rumo; e.vx = s * e.vel; e.vz = k * e.vel; e.vy = 0; e.nadar = amortece(e.nadar, agua, 5, dt); const fundo = f(e.x, e.z) + this.ventre; this.funda = clamp((this.funda ?? 0) + (ent.mergulhar ? dt : ent.subir ? -dt : -0.2 * dt) * 0.8, 0, agua ? 1.6 : 0); e.y = agua ? Math.max(fundo, this.flutua - this.funda) : f(e.x, e.z) + a.cApoio; e.submerso = suave(0.10 * this.k, 0.55 * this.k, this.flutua - e.y); this.mergulhando = e.submerso > 0.3; this.subindo = false; this.oxigenio = 1; this.exausto = false; this.prof = Math.max(0, -g); this.meio = e.submerso > 0.6 ? 'mergulho' : agua ? 'funda' : g < -0.04 ? 'rasa' : 'terra'; this.molhado = agua; this.yM.fixa(e.y); a.apoio = a.cApoio; a.pausado(e);
  }
  /** presa: ponto do corpo visado (opcional) — gira o bote na direção dele */
  rugir() { if (!this.a.rugir()) return false; this.a.ocioso = Math.min(this.a.ocioso, 1.5); return true; }
  morder(presa = null) { if (this.prato) return false; if (this.a.morder()) { this.presa = presa; this.impulso = this.a.pesado ? 0 : 0.55; this.a.ocioso = Math.min(this.a.ocioso, 1.5); return true; } return false; }
  /** golpe de garra na direção do alvo (ou com a pata oposta à última) */
  garra(alvo = null) { if (this.prato) return false; const e = this.e, er = alvo ? anguloCurto(Math.atan2(alvo.x - e.x, alvo.z - e.z) - e.rumo) : 0, lado = alvo ? (er >= 0 ? 1 : -1) : 0; if (!this.a.garra(lado, Math.abs(er) > 1.7)) return false; this.presa = alvo; this.impulso = this.a.pesado ? 0 : 0.62; this.a.ocioso = Math.min(this.a.ocioso, 1.5); return true; }
  #colisoes(dt) {
    const e = this.e; this.bateu = Math.max(0, this.bateu - dt);
    for (let it = 0; it < 2; it++) {
      const sx = Math.sin(e.rumo), cz = Math.cos(e.rumo); let px = 0, pz = 0, gy = 0, n = 0;
      for (const [o, r] of this.sondas) { const x = e.x + sx * o, z = e.z + cz * o; if (colide(x, z, r, e.y - 0.12, e.y + 0.2, emp)) { px += emp.x; pz += emp.z; gy += o * (emp.x * cz - emp.z * sx); n++; } }
      if (!n) break; e.x += px / n * 0.9; e.z += pz / n * 0.9; e.rumo += clamp(gy * 0.8, -0.05, 0.05);
      const l = Math.hypot(px, pz) || 1, fr = -(e.vx * px + e.vz * pz) / l; if (fr > 0) { if (fr > 1.4 && this.bateu <= 0) { this.eventos.batida?.(fr); this.bateu = 0.6; } e.vel = Math.max(0, e.vel - fr * Math.min(1, dt * 14)); }
    }
    const d = foraDe(e.x, e.z); if (d > 0) { const k = Math.min(1, dt * 3); e.x += (clamp(e.x, LIM.x0, LIM.x1) - e.x) * k; e.z += (clamp(e.z, LIM.z0, LIM.z1) - e.z) * k; if (d > 1 && !(this._lim > this.tempo)) { this._lim = this.tempo + 6; this.eventos.aviso?.('Limite do mapa'); } }
  }
}
