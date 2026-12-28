// Crocodilo da fauna: usa o mesmo corpo, física e animação do jogador, mas quem dá as ordens é uma máquina de estados com
// território, grupo, fome, frio (banho de sol), medo e coragem.
import { clamp, lerp, suave, amortece, anguloCurto } from '../nucleo/util.js';
import { alturaEm } from '../mundo/relevo.js';
import { colide } from '../mundo/colisao.js';
import { Animador } from '../crocodilo/animador.js';
import { Controlador } from '../crocodilo/controlador.js';
import { DOMINANTE } from '../config.js';

export const ROTULO = { patrulha: 'patrulhando', boia: 'à espreita', sol: 'tomando sol', seguir: 'com o grupo', caca: 'caçando', comer: 'comendo', ameaca: 'ameaçando', luta: 'lutando', fuga: 'fugindo', vitoria: 'venceu a disputa', invasao: 'invadindo território', morto: 'abatido' };
const emp = { x: 0, z: 0 }; let serie = 0;
/** pontos do corpo que podem ser mordidos: [posição, raio, multiplicador de dano] */
export function pontosCroc(T, S, o) { o.length = 0; o.push([T.focinho, 0.15 * S, 1.1], [T.cabeca, 0.26 * S, 1.35], [T.peito, 0.34 * S, 1.1], [T.meio, 0.36 * S, 1], [T.quadril, 0.33 * S, 0.9], [T.caudaMeio, 0.24 * S, 0.6], [T.ponta, 0.12 * S, 0.45]); return o; }

export class CrocIA {
  constructor(f, modelo, { territorio, dominante = false, grupo = null, agress = 0.5, x, z }) {
    this.tipo = 'croc'; this.id = 'c' + ++serie; this.f = f; this.m = modelo; this.anim = new Animador(modelo); this.ctl = new Controlador(modelo, this.anim, alturaEm); this.S = modelo.escala; this.especie = modelo.id; this.nome = modelo.cfg.nome; this.dominante = dominante; this.territorio = territorio; this.agress = agress; this.grupo = grupo; if (grupo) grupo.membros.push(this);
    const k = this.S * this.S * (dominante ? DOMINANTE.vida : 1); this.hpMax = Math.round(modelo.cfg.vida * k / 10) * 10; this.dano = modelo.cfg.dano * this.S * (dominante ? DOMINANTE.dano : 1); this.comprimento = modelo.cfg.comprimento * this.S; this.limiar = dominante ? 0.22 : 0.34;
    this.ctl.agil = 1.3 * (modelo.cfg.agil ?? 1) * (dominante && modelo.cfg.agil ? 1.1 : 1); if (dominante && modelo.cfg.agil) this.ctl.vm *= 1.06; /* dominante austríaco: pesado, mas mais ágil */ this.ctl.eventos = { respingo: (a, b, q) => f.respinga(a, b, q * 0.8) }; this.anim.eventos = { estalo: () => f.morde(this) }; this.ent = { mx: 0, my: 0, correr: false, mergulhar: false, subir: false }; this.nasce(x, z);
  }
  get e() { return this.ctl.e; }
  nasce(x, z) { this.ctl.poe(x, z, this.f.r() * 6.28); Object.assign(this.e, { morto: 0, ameaca: 0, abrirBoca: 0 }); this.hp = this.hpMax; this.vivo = true; this.fora = false; this.tMorto = 0; this.fome = 0.2 + this.f.r() * 0.6; this.frio = this.f.r() * 0.9; this.submisso = 0; this.tHit = 99; this.tMord = 0; this.tRec = 0; this.prep = 0; this.agressor = null; this.tregua = new Map(); this.rota = null; this.muda('boia'); this.tE = -this.f.r() * 5; this.m.uFerida.value = 0; this.rumoA = this.e.rumo; }
  pontos(o) { return pontosCroc(this.anim.tresPontos, this.S, o); }
  muda(s, alvo = null) { if (this.estado === 'sol' && this.praia && s !== 'sol') { this.praia.dono = null; this.praia = null; } if (['patrulha', 'boia', 'seguir', 'fuga', 'sol'].includes(s)) this.rival = null; this.estado = s; this.alvo = alvo; this.tE = 0; this.rota = null; this.fase = 0; this.prep = 0; this.meta = null; }
  /** força relativa em relação a outro animal (>1 = leva vantagem) */
  rel(b) { return (this.hp * this.dano) / Math.max(1, b.hp * b.dano); }
  distancia(b) { return Math.hypot(b.e.x - this.e.x, b.e.z - this.e.z); }
  bocaAte(b) { const T = this.anim.tresPontos; let m = 99; for (const [p, r] of b.pontos(this._pt ??= [])) for (const k of [0.55, 1]) { const x = lerp(T.cabeca.x, T.focinho.x, k), y = lerp(T.cabeca.y, T.focinho.y, k), z = lerp(T.cabeca.z, T.focinho.z, k); const q = Math.hypot(p.x - x, p.y - y, p.z - z) - r; if (q < m) { m = q; this.mira = p; } } return m; }

  fere(d, de, lado) {
    if (!this.vivo) return; this.hp -= d; this.tHit = 0; this.agressor = de; this.anim.impacto(lado, clamp(d / 45, 0.4, 1)); this.m.uFerida.value = clamp(1.1 * (1 - this.hp / this.hpMax), 0, 1); this.anim.ocioso = 0;
    if (this.hp <= 0) { this.hp = 0; this.vivo = false; this.tMorto = 0; this.muda('morto'); this.f.derrota(this, de, true); return; }
    if (this.hp < this.hpMax * this.limiar) { if (this.estado !== 'fuga') { this.f.derrota(this, de, false); this.foge(de); } return; }
    if (this.estado !== 'luta' && this.estado !== 'fuga') { if (this.dominante || (this.rel(de) > 0.55 && this.f.r() < 0.35 + this.agress)) this.muda('luta', de); else this.foge(de); } this.f.alerta(this, de);
  }
  foge(de) { this.agressor = de; this.submisso = 55; this.muda('fuga', de); let m = null; for (let i = 0; i < 9; i++) { const p = this.f.nav.fundo(this.f.r, { x: this.e.x, z: this.e.z, r: 46 }); if (!p) continue; const n = Math.hypot(p.x - de.e.x, p.z - de.e.z) - 0.55 * Math.hypot(p.x - this.e.x, p.z - this.e.z); if (!m || n > m.n) m = { ...p, n }; } this.meta = m; }

  // ---------------------------------------------------------------- decisões
  #intruso() {
    const T = this.territorio, f = this.f; if (!T || (!this.dominante && !(this.grupo?.lider === this && this.agress > 0.6))) return null; const alc = this.estado === 'sol' ? 7 : this.dominante ? 14 : 8; let m = null;
    for (const b of f.crocs) { if (b === this || !b.vivo || (b.grupo && b.grupo === this.grupo) || b.submisso > 0 || (this.tregua.get(b.id) ?? 0) > f.t) continue; const d = this.distancia(b); if (d > alc || Math.hypot(b.e.x - T.x, b.e.z - T.z) > T.r + 4) continue; if (b.estado === 'luta' && b.alvo !== this) continue; if (!m || d < m.d) m = { b, d }; } return m?.b ?? null;
  }
  #decide() {
    const f = this.f, e = this.e, L = this.grupo?.lider; const inv = this.#intruso(); if (inv) return this.muda('ameaca', inv);
    if (this.fome > 0.3) { const c = f.presas.find((p) => !p.vivo && !p.fora && this.distancia(p) < 22); if (c) return this.muda('comer', c); }
    if (this.fome > 0.55 && e.nadar > 0.5 && !(this.descansoCaca > f.t)) { let m = null; for (const p of f.presas) { if (!p.vivo || p.fora) continue; const d = this.distancia(p) * (p.engole ? 1.5 : 1); if (d < 21 && (!m || d < m.d) && f.nav.reta(e.x, e.z, p.e.x, p.e.z, -0.8)) m = { p, d }; } if (m) return this.muda('caca', m.p); }
    if (this.estado === 'sol') return;
    if (L && L !== this && L.vivo) { if (L.estado === 'sol' && L.fase >= 1 && this.frio > 0.15) return this.#tomaSol(L.e.x, L.e.z, 16); if (this.estado !== 'seguir') return this.muda('seguir', L); return; }
    if (this.frio > 0.75) return this.#tomaSol(this.territorio?.x ?? e.x, this.territorio?.z ?? e.z, 44);
    if (this.estado === 'seguir') this.muda('patrulha');
  }
  #tomaSol(x, z, r) { const p = this.f.nav.praia(x, z, r, this.f.r, this); if (!p) { this.frio = 0.35; return; } this.muda('sol'); this.praia = p; p.dono = this; this.tSol = 45 + this.f.r() * 60; }
  #vaiPara(x, z, v, corre = false) { // segue uma rota pela água, encurtando quando dá para ir direto
    const e = this.e, f = this.f, d = Math.hypot(x - e.x, z - e.z); if (!this.rota || Math.hypot(this.rx - x, this.rz - z) > 6 || (this.tRota -= f.dt) < 0) { this.rx = x; this.rz = z; this.tRota = 7 + f.r() * 4; if (f.nav.reta(e.x, e.z, x, z, -0.35)) this.rota = [{ x, z }]; else if (f.podeRota()) this.rota = f.nav.rota(e.x, e.z, x, z) ?? [{ x, z }]; else this.rota ??= [{ x, z }]; }
    while (this.rota.length > 1 && Math.hypot(this.rota[0].x - e.x, this.rota[0].z - e.z) < 3.2) this.rota.shift(); const p = this.rota[0] ?? { x, z }; this.rumoA = Math.atan2(p.x - e.x, p.z - e.z); const er = Math.abs(anguloCurto(this.rumoA - e.rumo)); this.ent.my = v * (er > 1.4 ? 0.45 : 1); this.ent.correr = corre; return d;
  }
  #desvia() { // obstáculos fixos logo à frente
    const e = this.e, y0 = e.y - 0.1, y1 = e.y + 0.25; for (const da of [0, 0.5, -0.5, 1, -1]) { let ok = true; for (const d of [1.9, 3.1]) if (colide(e.x + Math.sin(this.rumoA + da) * d * this.S, e.z + Math.cos(this.rumoA + da) * d * this.S, 0.36 * this.S, y0, y1, emp)) { ok = false; break; } if (ok) { this.rumoA += da; return; } }
  }
  #nivel(y) { const e = this.e, n = this.ent; if (e.nadar < 0.5) return; if (y < e.y - 0.35) n.mergulhar = true; else if (y > e.y + 0.35 && e.submerso > 0.1) n.subir = true; }

  atualiza(dt) {
    const f = this.f, e = this.e, n = this.ent, r = f.r; this.tE += dt; this.tHit += dt; this.tMord = Math.max(0, this.tMord - dt); this.submisso = Math.max(0, this.submisso - dt); n.mx = 0; n.my = 0; n.correr = n.mergulhar = n.subir = false; let am = 0, boca = 0;
    if (!this.vivo) return this.#morto(dt);
    this.fome = Math.min(1, this.fome + dt / 170); this.frio = this.estado === 'sol' && this.fase === 2 ? Math.max(0, this.frio - dt / 60) : Math.min(1, this.frio + dt / (e.nadar > 0.5 ? 130 : 400)); if (this.tHit > 9 && this.hp < this.hpMax) { this.hp = Math.min(this.hpMax, this.hp + this.hpMax * dt * (this.estado === 'sol' ? 0.03 : 0.009)); this.m.uFerida.value = clamp(1.1 * (1 - this.hp / this.hpMax), 0, 1); }
    this.tD = (this.tD ?? r()) - dt; if (this.tD < 0) { this.tD = 0.45 + r() * 0.2; if (['patrulha', 'boia', 'sol', 'seguir'].includes(this.estado)) this.#decide(); }
    const a = this.alvo, T = this.territorio; this.rumoA = e.rumo;
    switch (this.estado) {
      case 'boia': if (this.tE > 7) this.muda('patrulha'); break;
      case 'patrulha': case 'invasao': {
        if (!this.meta) { this.meta = this.estado === 'invasao' ? { x: this.rival.e.x, z: this.rival.e.z } : f.nav.fundo(r, { x: T?.x ?? e.x, z: T?.z ?? e.z, r: T?.r ?? 30 }); this.fundoP = r() < 0.4; if (!this.meta) { this.muda('boia'); break; } }
        const d = this.#vaiPara(this.meta.x, this.meta.z, this.estado === 'invasao' ? 1 : 0.72); if (this.fundoP && e.nadar > 0.5 && this.tE < 26 && this.ctl.oxigenio > 0.45) this.#nivel(-1.5); else if (e.submerso > 0.3) n.subir = true; if (this.estado === 'invasao') { const v = this.rival; n.correr = d > 45; if (!v?.vivo || this.tE > 120) this.muda('patrulha'); else if (this.distancia(v) < 13) { this.meta = null; this.muda('ameaca', v); } else if (d < 5 || Math.hypot(v.e.x - this.meta.x, v.e.z - this.meta.z) > 12) this.meta = { x: v.e.x, z: v.e.z }; break; } if (d < 3 || this.tE > 50) this.muda('boia'); break;
      }
      case 'seguir': {
        const L = a; if (!L?.vivo || this.grupo?.lider !== L) { this.muda('patrulha'); break; } const k = Math.max(1, this.grupo.membros.filter((m) => m !== L).indexOf(this) + 1), l = k % 2 ? 1 : -1, fila = Math.ceil(k / 2), tr = 1.2 + 2.9 * fila, la = l * (1.7 + 0.7 * fila), s = Math.sin(L.e.rumo), c = Math.cos(L.e.rumo), x = L.e.x - s * tr + c * la, z = L.e.z - c * tr - s * la, // formação em cunha atrás do líder
          d = Math.hypot(x - e.x, z - e.z);
        if (['luta', 'ameaca'].includes(L.estado) && L.alvo?.vivo && this.agress > 0.35 && this.hp > this.hpMax * 0.5) { this.muda('luta', L.alvo); break; } if (L.estado === 'caca' && L.alvo?.vivo && this.fome > 0.3 && this.distancia(L) < 18) { this.muda('caca', L.alvo); break; } if (d > 2.4) { this.#vaiPara(x, z, clamp(d / 5, 0.3, 1), d > 13); this.#nivel(L.e.y); } else if (e.submerso > 0.3 && L.e.submerso < 0.3) n.subir = true; break;
      }
      case 'sol': this.#sol(dt); boca = this.fase === 2 && this.tE > 6 ? 0.28 * suave(-0.2, 0.5, Math.sin(f.t * 0.11 + this.S * 40)) : 0; if (this.fase === 2) { const j = f.jogador; if (j.vivo && !this.dominante && this.distancia(j) < 4.2 && (!j.grupo || j.grupo !== this.grupo)) { am = 0.55; boca = 0; if ((this.inc = (this.inc ?? 0) + dt) > 3.5) { this.inc = 0; this.frio = 0.2; this.muda('patrulha'); } } else this.inc = 0; } break;
      case 'ameaca': { // encara o rival de boca aberta; se ele não recua, parte para a briga
        if (!a?.vivo) { this.muda('patrulha'); break; } const d = this.distancia(a); this.rumoA = Math.atan2(a.e.x - e.x, a.e.z - e.z); am = 1; if (d > 5.5) { n.my = 0.42; } this.#nivel(Math.max(a.e.y, -1.2)); if (!this._sib || f.t - this._sib > 2.6) { this._sib = f.t; f.som('sibila', this); } if (this.fase === 0) { this.fase = 1; f.ameaca(this, a); a.ameacado?.(this); }
        if (d > 19 || a.submisso > 0 || (T && !this.rival && Math.hypot(a.e.x - T.x, a.e.z - T.z) > T.r + 7)) { this.tregua.set(a.id, f.t + 22); this.muda('patrulha'); break; } if (this.tE > (a.jogador ? 4.6 : 3.2) || d < 2.6) this.muda('luta', a); break;
      }
      case 'luta': am = this.prep > 0 ? 0 : 0.25; boca = this.#luta(dt, a, false); break;
      case 'caca': boca = this.#luta(dt, a, true); break;
      case 'comer': { if (!a || a.fora || a.vivo) { this.muda('boia'); break; } const d = this.#vaiPara(a.e.x, a.e.z, this.bocaAte(a) < 0.9 ? 0.25 : 0.8); this.#nivel(a.e.y); if (d < 3.4) this.rumoA = Math.atan2(a.e.x - e.x, a.e.z - e.z); if (this.bocaAte(a) < 0.75 && this.tMord <= 0) { this.tMord = 1.9 + r(); this.#morde(); } if (this.tE > 45) this.muda('patrulha'); break; }
      case 'fuga': { const de = a ?? this.agressor, m = this.meta; if (m) this.#vaiPara(m.x, m.z, 1, this.tE < 6.5); else { this.rumoA = Math.atan2(e.x - de.e.x, e.z - de.e.z); n.my = 1; n.correr = true; } if (e.nadar > 0.6 && this.ctl.oxigenio > 0.3) this.#nivel(-2); if (this.tE > 9 || (this.tE > 3 && this.distancia(de) > 27) || (m && Math.hypot(m.x - e.x, m.z - e.z) < 3)) this.muda('boia'); break; }
      case 'vitoria': am = 0.8; if (e.submerso > 0.2) n.subir = true; if (this.tE > 2.8) this.muda('patrulha'); break;
    }
    if (n.my > 0.05 && this.estado !== 'sol') this.#desvia(); if (n.my < 0.05 && ['ameaca', 'luta', 'caca', 'comer'].includes(this.estado)) { const er = anguloCurto(this.rumoA - e.rumo); if (Math.abs(er) > 0.2) n.my = 0.14; }
    e.ameaca = am; e.abrirBoca = boca; if (this.ctl.oxigenio < 0.2) { n.mergulhar = false; n.subir = true; } this.ctl.atualiza(dt, n, this.rumoA, 0);
  }
  #morde() { if (!this.ctl.morder(this.mira)) return; if (this.ctl.semAnimacao) this.f.morde(this); else this.f.som('prepara', this); }
  #sol(dt) {
    const p = this.praia, e = this.e, n = this.ent; if (!p) { this.muda('patrulha'); return; }
    if (this.fase === 0) { const d = this.#vaiPara(p.ax, p.az, 0.8); if (e.submerso > 0.3) n.subir = true; if (d < 4.5 || this.tE > 50) { this.fase = 1; this.tE = 0; } }
    else if (this.fase === 1) { const d = Math.hypot(p.x - e.x, p.z - e.z); this.rumoA = Math.atan2(p.x - e.x, p.z - e.z); n.my = 0.9; if (e.submerso > 0.3) n.subir = true; if (d < 1.1 || this.tE > 26) { this.fase = 2; this.tE = 0; } }
    else { this.rumoA = p.rumo; const er = Math.abs(anguloCurto(p.rumo - e.rumo)); n.my = er > 0.35 && this.tE < 9 ? 0.16 : 0; if (this.tE > this.tSol || (this.frio <= 0 && this.tE > 30)) { this.frio = 0; this.muda('patrulha'); } }
  }
  /** aproxima, morde e recua; na caça não há recuo */
  #luta(dt, a, caca) {
    const f = this.f, e = this.e, n = this.ent, r = f.r; if (!a?.vivo) { if (caca) { this.muda(a && !a.vivo && !a.fora ? 'comer' : 'boia', a); return 0; } this.muda('vitoria'); return 0; } const d = this.distancia(a), T = this.territorio;
    if (caca) { if (this.tE > 17 || d > 27) { this.descansoCaca = f.t + 25 + r() * 20; this.muda('boia'); return 0; } }
    else { if (this.hp < this.hpMax * this.limiar) { f.derrota(this, a, false); this.foge(a); return 0; } const longe = T && !this.rival && Math.hypot(a.e.x - T.x, a.e.z - T.z) > T.r + 15; if (a.submisso > 0 || a.estado === 'fuga') { if (d > 9 || this.tE > 9) { this.tregua.set(a.id, f.t + 45); this.muda('vitoria'); return 0; } } if (d > 25 || this.tE > 60 || (longe && this.tHit > 5)) { this.tregua.set(a.id, f.t + 30); this.muda('patrulha'); return 0; } }
    const vA = Math.min(1.1, d / 6), px = a.e.x + (a.e.vx ?? 0) * vA * (caca ? 0.8 : 0.35), pz = a.e.z + (a.e.vz ?? 0) * vA * (caca ? 0.8 : 0.35), b = this.bocaAte(a), perto = d < 6.5 && !caca ? this.mira : d < 4 ? this.mira : { x: px, z: pz }; this.rumoA = Math.atan2(perto.x - e.x, perto.z - e.z); this.#nivel(a.e.y); const er = Math.abs(anguloCurto(this.rumoA - e.rumo));
    if (this.prep > 0) { this.prep -= dt; n.my = 0.7; if (this.prep <= 0) { this.#morde(); this.tMord = (caca ? 0.95 : this.dominante ? 1.35 : 1.7) + r() * 0.7; this.tRec = caca ? 0 : 0.55 + r() * (this.dominante ? 0.5 : 0.9); } return 0.42 * (1 - Math.max(0, this.prep) / 0.36); }
    if (this.tRec > 0 && this.tMord < 1.05) { this.tRec -= dt; const l = this.id.charCodeAt(1) % 2 ? 1 : -1; this.rumoA += l * 1.75; n.my = 0.8; return 0; }
    if (!caca && f.atacantes(a, this) >= 2 && d < 7) { this.rumoA += 1.5; n.my = 0.6; return 0; } // no máximo dois por vez; os outros rodeiam
    if (d > 9 && !f.nav.reta(e.x, e.z, px, pz, -0.2)) this.#vaiPara(px, pz, 1, d > 6); else { n.my = 1; n.correr = caca ? d < 8 || a.medo > 0 : d > 4.2; if (er > 0.5 && d < 8) { n.my = er > 1 ? 0.22 : 0.42; n.correr = false; } }
    if (b < (caca ? 0.75 : 0.95) * this.S && er < (caca ? 1.0 : 1.05) && this.tMord <= 0) this.prep = caca ? 0.07 : 0.36; else if (b < 0.25) n.my = 0.3; return 0;
  }
  #morto(dt) { // boia de barriga para cima (ou fica caído na margem) e some quando ninguém está olhando
    this.tMorto += dt; const e = this.e, c = this.ctl; e.morto = 1; e.ameaca = 0; e.abrirBoca = 0; e.vel = amortece(e.vel, 0, 1.2, dt); e.giro = 0; e.x += Math.sin(e.rumo) * e.vel * dt; e.z += Math.cos(e.rumo) * e.vel * dt; e.vx = e.vz = 0; const ch = alturaEm(e.x, e.z), boia = ch < -0.55; e.nadar = amortece(e.nadar, boia ? 1 : 0, 2, dt); const y = boia ? (this.tMorto < 45 ? -0.16 : -0.16 - (this.tMorto - 45) * 0.12) : ch + this.anim.cDeitado; e.y = amortece(e.y, Math.max(y, ch + this.ctl.ventre * 0.8), 1.1, dt); e.vy = 0; e.submerso = suave(0.1, 0.55, c.flutua - e.y); if (this.tMorto > 70) this.fora = true;
    if (c.semAnimacao) this.anim.pausado(e); else this.anim.atualiza(dt, e, alturaEm);
  }
}
