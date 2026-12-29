// Orodormeu Giganteus: o segredo do Gargantula. Um só exemplar por mundo, dono de uma das caldeiras velhas do vulcão.
// Vive em terra, dorme muito, ronda devagar e não tem predador: ninguém o faz fugir. Primeiro encara, depois urra; quem fica, ele esmaga.
import { clamp, lerp, suave, anguloCurto } from '../nucleo/util.js';
import { alturaEm, COVIS, VULCAO } from '../mundo/relevo.js';
import { CrocIA } from './crocodilo.js';
import { engoleInteira } from './boca.js';

const CALMO = ['dorme', 'patrulha'], PERTO = 24, ALERTA = 40;
/** força com que o chão treme para quem está a `d` metros */
export const abalo = (d, f = 1) => f * clamp(1.25 - d / 42, 0, 1) ** 1.4;

/** pisão e rabada: atingem todos em volta. Vale para o Orodormeu da fauna e para o do jogador */
export function golpeTitan(f, at, tipo) {
  const e = at.e, A = at.anim, S = at.S, pis = tipo === 'pisao', C = A.pGarra, L = [], T = A.tresPontos, cauda = [T.caudaMeio, { x: (T.caudaMeio.x + T.ponta.x) / 2, y: T.ponta.y, z: (T.caudaMeio.z + T.ponta.z) / 2 }, T.ponta];
  for (const b of [...f.crocs, ...f.oncas, ...f.gigantes, ...f.manadas.L]) {
    if (b === at || !b.vivo || b.fora || b.miudo || b.imune || b.naBoca || f.amigos(at, b) || Math.abs(b.e.y - e.y) > 4.5 * S || Math.hypot(b.e.x - e.x, b.e.z - e.z) > 13 * S + b.comprimento * 0.5) continue; let m = 99, q = null;
    for (const [p, r] of b.pontos(f._pt)) { if (pis) { const d = Math.hypot(p.x - C.x, p.z - C.z) - r; if (d < m) { m = d; q = p; } } else for (const c of cauda) { const d = Math.hypot(p.x - c.x, p.z - c.z) - r; if (d < m) { m = d; q = p; } } }
    if (m < (pis ? 3.1 : 2.3) * S) L.push({ b, m, q: { x: q.x, y: q.y, z: q.z } });
  }
  L.sort((a, b) => a.m - b.m); for (const { b, m, q } of L.slice(0, 6)) {
    const k = pis ? 0.80 - 0.45 * clamp(m / (3.1 * S), 0, 1) : 0.55, d = Math.max(1, Math.round(Math.min(at.m.cfg.danoMax, at.dano * k * (0.9 + 0.2 * f.r())))), dx = b.e.x - (pis ? C.x : e.x), dz = b.e.z - (pis ? C.z : e.z), l = Math.hypot(dx, dz) || 1, emp = (pis ? 1.3 : 2.4) * clamp(4 / b.comprimento, 0.25, 1.4);
    b.fere(d, at, Math.sign(Math.cos(b.e.rumo) * dx - Math.sin(b.e.rumo) * dz) || 1); if (b.vivo) { f.sangrar(b, at, d * 0.5); b.e.x += dx / l * emp; b.e.z += dz / l * emp; if (b.e.vel) b.e.vel *= 0.3; } f.jorra(q, 8); f.eventos.dano?.(b, at, d, q); at.vitima?.(b, d);
  }
  f.eventos.abalo?.(pis ? C.x : T.ponta.x, pis ? C.z : T.ponta.z, pis ? 1.6 : 0.7, at); return L.length;
}

export class Titan extends CrocIA {
  constructor(f, modelo, op) {
    super(f, modelo, op); this.titan = this.danoFixo = true; this.covil = op.covil; this.tAcorda = 30 + f.r() * 50; this.tCansa = 60; this.visto = false; this.pausa = 0; const A = this.anim.eventos, fecha = A.estalo; A.estalo = () => { f.som('mordidaTitan', this); fecha(); };
    A.pisar = (l, x, z, q) => { const v = this.dCam ?? 99; if (v > 90 || this.e.submerso > 0.5) return; f.eventos.abalo?.(x, z, 0.42 * q, this); if (v < 40) { f.j.part?.poeira?.(x, alturaEm(x, z) + 0.1, z, 3 + Math.round(7 * q), 0.6 * this.S * q); if (l) f.j.detalhes?.pegada(x, z, this.e.rumo, 0.62 * this.S, 1, true); } };
    A.garra = (l, tipo) => f.arranha(this, l, tipo); A.bufa = (p, k) => { if ((this.dCam ?? 99) < 45) { f.j.part?.bafo?.(p.x, p.y, p.z, Math.sin(this.e.rumo), Math.cos(this.e.rumo), k * this.S); f.som('bufo', this, 0.5 * k); } }; this.muda('dorme');
  }
  get raio() { return 60; } get dono() { return true; } get alfa() { return this.fase === 4 && !!this.def?.alfaTitan; }
  get faseNome() { return this.fase === 4 && this.alfa ? 'Alfa' : super.faseNome; }
  /** nada o expulsa */
  foge() {} recua() {}
  fere(d, de, lado) {
    if (!this.vivo) return; if (this.boca.prato) this.boca.para(); this.hp -= d; this.tHit = 0; this.agressor = de; this.anim.impacto(lado, clamp(d / (0.10 * this.hpMax), 0.15, 1)); this.golpe = { x: this.e.x - (de?.e.x ?? 0), z: this.e.z - (de?.e.z ?? 0), lado }; this.m.uFerida.value = clamp(1.1 * (1 - this.hp / this.hpMax), 0, 1); this.anim.ocioso = 0;
    if (this.hp <= 0) { this.hp = 0; this.m.uFerida.value = 0.45; this.vivo = false; this.tMorto = 0; this.muda('morto'); this.f.derrota(this, de, true); return; } if (de?.vivo && !['luta', 'investe'].includes(this.estado)) { this.muda('luta', de); this.furia = 26; } else if (de?.vivo && this.alvo !== de && this.distancia(de) < this.distancia(this.alvo ?? de) + 4) this.alvo = de;
  }
  /** quem está por perto e merece atenção: o jogador e todo bicho de porte */
  #nota() {
    const f = this.f, e = this.e, dorme = this.estado === 'dorme'; let m = null; for (const L of [f.crocs, f.oncas]) for (const b of L) { if (b === this || !b.vivo || b.fora || b.imune || b.fantasma || b.naBoca || (b.comprimento < 1.2 && !b.jogador) || (b.e.submerso ?? 0) > 0.6) continue; const dx = b.e.x - e.x, dz = b.e.z - e.z; if (Math.abs(dx) > ALERTA || Math.abs(dz) > ALERTA || Math.hypot(b.e.x - this.covil.x, b.e.z - this.covil.z) > 74) continue; const d = Math.hypot(dx, dz) - 0.35 * this.comprimento, v = Math.abs(b.e.vel ?? 0), esc = b.jogador ? b.escondido : b.furtiva ?? 0, al = dorme ? 3.5 + 3.2 * v * (1 - 0.7 * esc) : ALERTA * (1 - 0.5 * esc) * (1 - 0.35 * f.escuro); if (d < al && (!m || d < m.d)) m = { b, d }; } return m;
  }
  /** chão por onde 30 toneladas passam: sem lava, sem parede e sem mar fundo */
  #passa(x, z, x0, z0) { const h = alturaEm(x, z), h0 = alturaEm(x0, z0), d = Math.hypot(x - x0, z - z0) || 1; return h > -1.3 && Math.abs(h - h0) / d < 0.72 && !(this.f.j.vulcao?.quente(x, z) > 0.05); }
  #vai(x, z, v, corre = false) {
    const e = this.e, n = this.ent, d = Math.hypot(x - e.x, z - e.z); let a = Math.atan2(x - e.x, z - e.z); const S = this.S; if (d > 5) for (const da of [0, 0.45, -0.45, 0.95, -0.95, 1.6, -1.6]) { const b = a + da; if (this.#passa(e.x + Math.sin(b) * 7 * S, e.z + Math.cos(b) * 7 * S, e.x, e.z) && this.#passa(e.x + Math.sin(b) * 11 * S, e.z + Math.cos(b) * 11 * S, e.x + Math.sin(b) * 7 * S, e.z + Math.cos(b) * 7 * S)) { a = b; break; } }
    this.rumoA = a; const er = Math.abs(anguloCurto(a - e.rumo)); n.my = v * (er > 1.2 ? 0.30 : er > 0.6 ? 0.65 : 1); n.correr = corre && er < 0.9; return d;
  }
  #passeio() { const f = this.f, C = this.covil; for (let k = 0; k < 14; k++) { const a = f.r() * 6.28, d = Math.sqrt(f.r()) * (f.r() < 0.6 ? C.r * 0.8 : 52), x = C.x + Math.cos(a) * d, z = C.z + Math.sin(a) * d, h = alturaEm(x, z); if (h < 0.3 || h > C.y + 5) continue; return { x, z }; } return { x: C.x, z: C.z }; }

  atualiza(dt) {
    const f = this.f, e = this.e, n = this.ent, r = f.r; this.tE += dt; this.tHit += dt; this.tMord = Math.max(0, this.tMord - dt); this.furia = Math.max(0, (this.furia ?? 0) - dt); n.mx = n.my = 0; n.correr = n.mergulhar = n.subir = false; let am = 0; if (!this.vivo) { e.dorme = false; return this._morto(dt); }
    this.medidas(false, dt); this.fome = Math.min(1, this.fome + dt / 420); if (this.tHit > 12 && !(this.sangra?.n > 0.06) && this.hp < this.hpMax) { this.hp = Math.min(this.hpMax, this.hp + this.hpMax * dt * (this.estado === 'dorme' ? 0.012 : 0.004)); this.m.uFerida.value = clamp(1.1 * (1 - this.hp / this.hpMax), 0, 1); }
    if (this.sangra && !this._sangra(dt)) return; if ((this.tP -= dt) < 0) { this.tP = this.longe ? 0.6 : 0.22; this.perc = this.#nota(); } const p = this.perc?.b.vivo ? this.perc : null, B = this.boca; if (B.carga && !B.prato && this.estado !== 'mesa') this.muda('mesa');
    switch (this.estado) {
      case 'dorme': { // de barriga no chão, no fundo da caldeira; passo pesado ou correria por perto o acorda
        const q = Math.hypot(e.x - this.covil.x, e.z - this.covil.z); if (q > 7 && this.tE < 60) { this.#vai(this.covil.x, this.covil.z, 0.7); break; } e.dorme = true; if (p) { this.muda('observa', p.b); f.eventos.acordou?.(this, p.b); } else if (this.tE > this.tAcorda + 30) { this.tAcorda = 60 + r() * 80; this.muda('patrulha'); this.tCansa = 70 + r() * 70; } break; }
      case 'patrulha': { if (p) { this.muda('observa', p.b); break; } if ((this.tCansa -= dt) < 0) { this.muda('dorme'); break; } if (this.fome > 0.3) { const c = this.#carcaca(); if (c) { this.muda('comer', c); break; } } if (this.pausa > 0) { this.pausa -= dt; if (this.pausa < 3 && !this._urrou && r() < dt * 0.10) { this._urrou = true; this.ruge(); } break; } this.meta ??= this.#passeio(); if (this.#vai(this.meta.x, this.meta.z, 0.85) < 4.5 || this.tE > 45) { this.meta = null; this.tE = 0; this.pausa = 4 + r() * 8; this._urrou = false; } break; }
      case 'observa': { const a = this.alvo; if (!a?.vivo || a.fora || (this.distancia(a) > ALERTA + 14)) { this.muda('patrulha'); break; } const d = this.distancia(a) - 0.35 * this.comprimento; this.#encara(a); am = 0.25; if (this.tE > 2.2 && (d < PERTO || this.tE > 9)) this.muda('ameaca', a); break; }
      case 'ameaca': { const a = this.alvo; if (!a?.vivo || a.fora) { this.muda('patrulha'); break; } const d = this.distancia(a) - 0.35 * this.comprimento; am = 1; this.#encara(a); if (!this.passoE) { if (Math.abs(anguloCurto(this.rumoA - e.rumo)) < 0.9 || this.tE > 5) { this.passoE = 1; this.tE = 0; this.ruge(); } } else if (this.anim.tRugido < 0 || this.tE > 6.5) { if (d > PERTO + 10) this.muda(d > ALERTA ? 'patrulha' : 'observa', a); else { this.muda('investe', a); this.furia = 20; } } break; }
      case 'investe': case 'luta': this.#ataca(dt, this.alvo, r); break;
      case 'comer': { const c = this.alvo; if (!c || c.fora || c.vivo || c.naBoca || this.tE > 40) { this.muda('patrulha'); break; } if (p && p.d < 14 && this.fome < 0.8) { this.muda('observa', p.b); break; } const q = B.ate(c); if (q < 1.1 * this.S) { this.muda('mesa'); B.come(c); } else this.#vai(c.e.x, c.e.z, q < 3 ? 0.4 : 0.8); break; }
      case 'mesa': if (B.carga && !B.prato) B.come(); if (!B.ocupada || this.tE > 45) { if (B.ocupada) { B.para(); B.larga(); } this.muda('patrulha'); this.fome = Math.min(this.fome, 0.2); } break;
      default: this.muda('patrulha');
    }
    e.dorme = this.estado === 'dorme' && e.dorme && Math.hypot(e.x - this.covil.x, e.z - this.covil.z) < 9; if (this.anim.tRugido >= 0) { n.my = 0; n.correr = false; } e.ameaca = am; e.abrirBoca = 0; e.olharY = 0; const o = this.alvo; if (this.longe) this.ctl.longe(dt, n, this.rumoA ?? e.rumo); else this.ctl.atualiza(dt, n, this.rumoA ?? e.rumo, 0); if (o && !CALMO.includes(this.estado) && this.estado !== 'mesa') e.olharY = clamp(anguloCurto(Math.atan2(o.e.x - e.x, o.e.z - e.z) - e.rumo), -0.6, 0.6);
  }
  /** vira o corpo inteiro, passo a passo, até ficar de frente */
  #encara(a) { const e = this.e; this.rumoA = Math.atan2(a.e.x - e.x, a.e.z - e.z); const er = Math.abs(anguloCurto(this.rumoA - e.rumo)); this.ent.my = er > 0.35 ? 0.22 : 0; }
  #carcaca() { let m = null; for (const b of this.f.presas) { if (b.vivo || b.fora || b.miudo || b.naBoca) continue; const d = this.distancia(b); if (d < 45 && Math.hypot(b.e.x - this.covil.x, b.e.z - this.covil.z) < 70 && alturaEm(b.e.x, b.e.z) > -1 && (!m || d < m.d)) m = { b, d }; } return m?.b ?? null; }
  #ataca(dt, a, r) {
    const f = this.f, e = this.e, n = this.ent, A = this.anim, S = this.S; if (!a?.vivo || a.fora || a.imune) { const c = a && !a.vivo && !a.fora && !a.jogador ? a : null; this.muda(c ? 'comer' : 'patrulha', c); if (!c) this.ruge(); return; }
    const d = this.distancia(a), dC = Math.hypot(a.e.x - this.covil.x, a.e.z - this.covil.z), b = this.bocaAte(a); if (this.estado === 'investe' && b < 4 * S) { const t = this.tE; this.muda('luta', a); this.tE = t; } if (dC > 86 || (e.nadar > 0.5 && d > 14) || (this.furia <= 0 && d > PERTO + 0.35 * this.comprimento)) { this.muda('observa', a); this.tE = 0; return; } if (b < 6 * S) this.furia = Math.max(this.furia, 8);
    const er = anguloCurto(Math.atan2(a.e.x - e.x, a.e.z - e.z) - e.rumo), aer = Math.abs(er), livre = this.tMord <= 0 && A.tGarra < 0 && A.tMordida < 0 && A.tRugido < 0; this.mira ??= a.e;
    if (livre) {
      if (b < 1.55 * S && aer < 0.75) { this.#golpe('boca', a); return; }
      const lateral = Math.hypot(this.mira.x - A.tresPontos.peito.x, this.mira.z - A.tresPontos.peito.z); if (aer < 1.25 && lateral < 4.0 * S && r() < 0.5) { this.#golpe('pisao', a, er); return; } if (aer > 1.75 && d < 0.62 * this.comprimento + (a.comprimento ?? 1) * 0.4) { this.#golpe('rabo', a, er); return; }
    }
    this.#vai(a.e.x, a.e.z, 1, b > 5 * S); if (aer > 0.8 && d < 10 * S) { n.my = 0.30; n.correr = false; } if (b < 1.0 * S && aer < 0.6) n.my = 0.12;
  }
  #golpe(q, a, er = 0) { const c = this.ctl; this.tMord = (q === 'boca' ? 2.0 : 2.4) + this.f.r() * 0.9; if (q === 'boca') { if (!c.morder(this.mira)) return; if (c.semAnimacao) this.f.morde(this); else this.f.som('preparaTitan', this); return; } if (this.anim.garra(er >= 0 ? 1 : -1, q === 'rabo') && c.semAnimacao) golpeTitan(this.f, this, q === 'rabo' ? 'rabada' : 'pisao'); }
}
/** lugar e porte do Orodormeu deste mundo */
export const sorteiaTitan = (r) => { const p = r(); return { covil: COVIS[Math.floor(r() * COVIS.length)], fase: p < 0.42 ? 5 : 4, alfaTitan: p > 0.72, sexo: r() < 0.5 ? 'M' : 'F' }; };
