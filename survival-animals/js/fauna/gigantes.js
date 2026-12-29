// Peixes gigantes. Tubarão-amarelo: 10 m e 9 toneladas, dono do mar aberto; sente sangue de longe, circula a vítima, dá um bote rápido,
// passa direto e volta. Aguenta qualquer pressão: cruza a plataforma, some pelo paredão e passa horas a mais de 1.000 m. Dangion: até 5 m, robusto e territorial; avisa de boca aberta e investe, mas mede as forças o tempo todo e, quando
// percebe que vai perder, foge para o ponto mais distante que conseguir.
import { clamp, lerp, suave, amortece, anguloCurto } from '../nucleo/util.js';
import { alturaEm, marEm, LIM } from '../mundo/relevo.js';
import { ondaEm } from '../mundo/ondas.js';
import { TERRITORIOS } from './navegacao.js';
import { AnimadorGigante } from './gigante_anim.js';
import { CONTRA, chance } from './juizo.js';
import { passo as sangra } from '../jogo/sangue.js';

export const ROTULO_GIGANTE = { patrulha: 'rondando', passeia: '', repousa: 'parado no fundo', fareja: 'farejando sangue', circula: 'cercando', ataca: 'atacando', passa: 'dando a volta', procura: 'procurando', caca: 'caçando', come: 'comendo', avisa: 'avisando', foge: 'fugindo', morto: '' };
const LEQUE = [0, 0.35, -0.35, 0.75, -0.75, 1.25, -1.25, 1.9, -1.9, 2.8]; let serie = 0; const FOSSA = TERRITORIOS.find((t) => t.nome === 'Fossa do Amarelo'), RECIFE = TERRITORIOS.find((t) => t.nome === 'Recife dos Corais'), ABISMO = TERRITORIOS.find((t) => t.nome === 'Abismo do Amarelo');

class Gigante {
  constructor(f, modelo, p) {
    const c = (this.c = modelo.cfg); this.tipo = 'gigante'; this.especie = modelo.id; this.id = 'g' + ++serie; this.f = f; this.m = modelo; this.anim = new AnimadorGigante(modelo); this.S = modelo.escala; this.nome = c.nome; this.comprimento = c.comprimento * this.S; this.corpo = this.comprimento / 5; this.fase = 4; this.jeito = ''; this.grupo = null; this.dominante = this.alfa = false; this.sexo = 'M'; this.hpMax = Math.round(c.vida * this.S ** 1.6); this.dano = c.dano * this.S; this.massa = c.massa * this.S ** 2; this.raso = -c.raso * this.S; this._pt = [];
    this.e = { x: p.x, y: -2, z: p.z, rumo: f.r() * 6.28, vel: 0, giro: 0, vx: 0, vz: 0, vy: 0, nadar: 1, submerso: 1, morto: 0, ameaca: 0 }; this.anim.eventos = { mordida: () => this.#fecha() }; this.nasce(p);
  }
  nasce(p) { Object.assign(this.e, { x: p.x, z: p.z, y: Math.max(alturaEm(p.x, p.z) * 0.5, -5), vel: 0.6, vy: 0, giro: 0, morto: 0, ameaca: 0 }); this.vivo = true; this.fora = false; this.hp = this.hpMax; this.carne = this.carneMax = this.c.carne; this.tMorto = 0; this.naBoca = null; this.sangra = null; this.alvo = null; this.submisso = 0; this.tHit = 99; this.ofensas = new Map(); this.evitar = new Map(); this.fome = 0.3 + this.f.r() * 0.4; this.m.kCarne = 1; this.m.uFerida.value = 0; this.danoJog = 0; this.volta = undefined; this.tP = this.f.r() * 0.4; this.corpoAgua = this.f.nav.corpoEm(p.x, p.z); this.mar = marEm(p.x, p.z) > 0.45; this.lar = { x: p.x, z: p.z }; this.anim.reposiciona(); this.muda(this.inicial); }
  get inicial() { return 'passeia'; }
  get mob() { return false; } get faseNome() { return ''; }
  muda(s, alvo = null) { if (this.alvo?.jogador && CONTRA.has(this.estado) && !(CONTRA.has(s) && alvo === this.alvo) && !['passa', 'procura'].includes(s)) this.f.justica.encerra(22); this.estado = s; this.alvo = alvo; this.tE = 0; this.passo = 0; this.meta = null; }
  /** no mar fundo a altura também conta: quem está 200 m acima não está perto */
  distancia(b) { return Math.hypot(b.e.x - this.e.x, b.e.z - this.e.z, Math.max(0, Math.abs((b.e.y ?? 0) - this.e.y) - 10)); }
  rel(b) { return (this.hp * this.dano) / Math.max(1, b.hp * b.dano); }
  get espessura() { return 0.2 * this.comprimento; }
  come() { if (this.vivo || this.carne <= 0) return 0; this.tMorto = Math.min(this.tMorto, 120); this.carne--; this.m.kCarne = 0.74 + 0.26 * this.carne / this.carneMax; this.m.uFerida.value = 0.8; if (this.carne <= 0) this.fora = true; return 1; }
  /** pontos do corpo que podem ser mordidos; as brânquias são o ponto fraco */
  pontos(o) { const T = this.anim.tresPontos, q = this.comprimento, w = this.c.larg; o.length = 0; o.push([T.focinho, 0.035 * q * w, 0.9], [T.cabeca, 0.065 * q * w, 1.0], [T.branquias, 0.078 * q * w, 1.6], [T.meio, 0.085 * q * w, 1], [T.caudaMeio, 0.055 * q * w, 0.85], [T.ponta, 0.03 * q * w, 0.7]); return o; }

  fere(d, de, lado = 1) {
    if (!this.vivo) return; this.hp -= d; this.tHit = 0; this.agressor = de; if (de) { this.ofensas.set(de.id, (this.ofensas.get(de.id) ?? 0) + 1); if (de.jogador || de.grupo?.jogador) this.danoJog += d; } this.anim.impacto(lado, clamp(d / (0.05 * this.hpMax), 0.25, 1)); this.m.uFerida.value = clamp(1.05 * (1 - this.hp / this.hpMax), 0, 1);
    if (this.hp <= 0) { this.hp = 0; this.vivo = false; this.tMorto = 0; this.estado = 'morto'; if (this.alvo?.jogador) this.f.justica.encerra(20); this.alvo = null; this.f.eventos.gigante?.(this, de); return; } this.reage(de);
  }
  /** a boca fechou: acerta quem estiver nela */
  #fecha() {
    const a = this.alvo; if (!this.vivo || !a || a.fora || a.imune) return; const B = this.anim.tresPontos.boca, alc = this.c.boca * this.S; if (!a.vivo) return; let m = null; for (const [p, r] of a.pontos(this._pt)) { const d = Math.hypot(p.x - B.x, (p.y - B.y) * 0.8, p.z - B.z) - r; if (!m || d < m.d) m = { d, p }; } if (!m || m.d > alc) { this.f.som?.('mordida', this); return; }
    if (a.tipo === 'peixe') { a.vivo = false; a.hp = 0; a.carne = 0; a.fora = true; this.fome = Math.max(0, this.fome - 0.35); this.f.respinga(B.x, B.z, 0.4); this.f.jorra?.(m.p, 14); return; } this.anim.prendeu = a.comprimento < this.comprimento * 0.75; this.preso = this.anim.prendeu ? { a, t: 0.75 } : null; this.f.golpeGigante(this, a, this.dano * (0.88 + 0.24 * this.f.r()), m.p); this.acertou = true;
  }

  // ---------------------------------------------------------------- nado
  /** vira para `rumo` com raio de curva de peixe grande, desviando do raso; `y` é a profundidade desejada */
  nada(dt, rumo, v, y, giro, acel = 1) {
    const e = this.e, L = this.comprimento, olha = 0.55 * L + Math.abs(e.vel) * 1.15; let mR = rumo, mN = -1e9; for (const da of LEQUE) { const r = rumo + da, s = Math.sin(r), c = Math.cos(r), h = Math.max(alturaEm(e.x + s * olha, e.z + c * olha), alturaEm(e.x + s * olha * 0.5, e.z + c * olha * 0.5)), n = Math.min(1.6, this.raso - h) * 3 - Math.abs(da) * 0.75 - Math.abs(anguloCurto(r - e.rumo)) * 0.12; if (n > mN) { mN = n; mR = r; } }
    const er = anguloCurto(mR - e.rumo), gm = giro * lerp(0.7, 1, suave(0.3, 2.5, Math.abs(e.vel))); e.giro = amortece(e.giro, clamp(er * 1.5, -gm, gm), 2.6, dt); e.rumo += e.giro * dt; const va = v * lerp(1, 0.6, clamp(Math.abs(er) / 2.2, 0, 1)); e.vel += clamp(va - e.vel, -(1.6 + 0.35 * e.vel) * dt, this.c.acel * acel * dt);
    let nx = e.x + Math.sin(e.rumo) * e.vel * dt, nz = e.z + Math.cos(e.rumo) * e.vel * dt; const h = alturaEm(nx, nz); if (h > this.raso) { const gx = alturaEm(e.x + 2, e.z) - alturaEm(e.x - 2, e.z), gz = alturaEm(e.x, e.z + 2) - alturaEm(e.x, e.z - 2), l = Math.hypot(gx, gz) || 1; nx = e.x - gx / l * 2.2 * dt; nz = e.z - gz / l * 2.2 * dt; e.vel *= 1 - 1.8 * dt; } nx = clamp(nx, LIM.x0 - 20, LIM.x1 + 20); nz = clamp(nz, LIM.z0 - 20, LIM.z1 + 20);
    if (this.empurra) { nx += this.empurra.x * dt; nz += this.empurra.z * dt; this.empurra.x *= 1 - 2 * dt; this.empurra.z *= 1 - 2 * dt; } e.vx = (nx - e.x) / dt; e.vz = (nz - e.z) / dt; e.x = nx; e.z = nz; const ch = alturaEm(nx, nz), topo = -this.c.topo * this.S + ondaEm(nx, nz) * 0.8, base = ch + this.m.info.ventre * this.S + 0.15, yA = Math.min(topo, Math.max(base, y)), longe = Math.abs(yA - e.y) > 9, vm = (0.55 + (longe ? 0.95 : 0.42) * Math.abs(e.vel)) * (this.mergulha ?? 1); e.vy = amortece(e.vy, clamp((yA - e.y) * 0.9, -vm, vm), 2.4, dt); e.y = Math.max(base - 0.1, e.y + e.vy * dt);
  }
  rumoAte(x, z) { return Math.atan2(x - this.e.x, z - this.e.z); }
  /** ponto onde o alvo vai estar */
  antecipa(a, k = 1) { const d = this.distancia(a), t = clamp(d / (Math.abs(this.e.vel) + 2), 0, 1.6) * k; return [a.e.x + (a.e.vx ?? 0) * t, a.e.z + (a.e.vz ?? 0) * t]; }
  /** o alvo ainda está em água que este peixe alcança? */
  alcanca(a) { return alturaEm(a.e.x, a.e.z) < this.raso * 0.72; }
  /** bote: acelera, abre a boca perto e segue em frente depois de fechar */
  bote(dt, a, v, giro) { { const er = Math.abs(anguloCurto(this.rumoAte(a.e.x, a.e.z) - this.e.rumo)); if (er > 0.45 && this.distancia(a) < 2.4 * this.comprimento) v = Math.max(2.4, v * lerp(0.42, 0.24, clamp((er - 0.45) / 1.2, 0, 1))); } /* fora de linha, freia para fazer a curva fechada; alinhado, dispara */ const [x, z] = this.antecipa(a, 0.8), B = this.anim.tresPontos.boca, q = a.anim?.tresPontos?.meio ?? a.e; let m = 9e9; for (const [p, r] of a.pontos(this._pt)) m = Math.min(m, Math.hypot(p.x - B.x, (p.y - B.y) * 0.7, p.z - B.z) - r); this.nada(dt, this.distancia(a) < this.comprimento * 0.8 ? this.rumoAte(q.x, q.z) : this.rumoAte(x, z), v, a.e.y - 0.15, giro, 2.2); if (m < this.c.boca * this.S + this.e.vel * 0.24 && !this.anim.mordendo) { this.acertou = false; this.anim.morder(); this.f.som?.('prepara', this); return true; } return false; }

  atualiza(dt, anima) {
    const e = this.e, f = this.f; if (!this.vivo) { this.tMorto += dt; e.morto = 1; if (!this.anim.mole) this.anim.desossa(e); this.anim.mole.passo(dt, e, alturaEm); if (this.tMorto > this.c.dura || (this.tMorto > this.c.dura * 0.5 && (this.dCam ?? 0) > 60)) this.fora = true; return; }
    this.tE += dt; this.tHit += dt; this.submisso = Math.max(0, this.submisso - dt); this.fome = Math.min(1, this.fome + dt / 260); if (this.tHit > this.c.cura && this.hp < this.hpMax) { this.hp = Math.min(this.hpMax, this.hp + this.hpMax * dt * 0.005); this.m.uFerida.value = clamp(1.05 * (1 - this.hp / this.hpMax), 0, 1); }
    if (this.sangra && !sangra(this, dt, f)) return;
    if (this.preso) { const p = this.preso, a = p.a, B = this.anim.tresPontos.boca; if ((p.t -= dt) <= 0 || !a.vivo || a.imune) this.preso = null; else { const k = Math.min(1, dt * 7); a.e.x += (B.x - a.e.x) * k; a.e.z += (B.z - a.e.z) * k; } } // arrasta a vítima enquanto sacode
    e.ameaca = 0; this.vive(dt); this.anim._dp = dt; if (anima) this.anim.atualiza(dt, e); else this.anim.pausado(e);
  }
}

export class Tubarao extends Gigante {
  get inicial() { return 'patrulha'; } get faseNome() { return 'Rei do mar'; } get furia() { return this.hp < this.hpMax * 0.35; }
  /** quem está na água funda do mar: sangue e barulho atraem de muito longe */
  #vitima() {
    const f = this.f; let m = null; for (const a of f.crocs) { if (!a.vivo || a.imune || a.naBoca || marEm(a.e.x, a.e.z) < 0.35 || Math.abs(a.e.y - this.e.y) > 48 || !this.alcanca(a) || (this.evitar.get(a.id) ?? 0) > f.t) continue; const d = this.distancia(a), sg = a.sangra?.n > 0.04 ? 1 : 0, v = Math.abs(a.e.vel ?? 0), al = (sg ? 130 : lerp(24, 52, suave(0.8, 4.5, v))) * (a.jogador && !sg ? 1 - 0.5 * a.escondido : 1); if (d > al) continue; const n = d * (sg ? 0.5 : 1); if ((!m || n < m.n) && f.justica.pode(this, a, sg || (this.ofensas.get(a.id) ?? 0) > 0)) m = { a, n, d }; } return m;
  }
  reage(de) { if (!de || de.tipo !== 'croc') return; if (['patrulha', 'fareja', 'caca', 'come', 'procura'].includes(this.estado)) { this.muda('circula', de); this.tCirc = 2.2; } }
  vive(dt) {
    const f = this.f, e = this.e, c = this.c, r = f.r, a = this.alvo; if ((this.tP -= dt) < 0) { this.tP = 0.5; if (['patrulha', 'fareja', 'caca', 'come'].includes(this.estado)) { const v = this.#vitima(); if (v) { this.muda(v.d > 42 ? 'fareja' : 'circula', v.a); this.tCirc = 7 + r() * 3; if (this.estado === 'circula') f.eventos.tubarao?.(this, v.a); } else if (this.estado === 'patrulha' && this.fome > 0.5) { let m = null; for (const p of [...f.peixes, ...f.kalawis]) { if (!p.vivo || p.fora || !this.alcanca(p) || marEm(p.e.x, p.e.z) < 0.3) continue; const d = this.distancia(p); if (d < 46 && (!m || d < m.d)) m = { p, d }; } if (m) this.muda('caca', m.p); else { const k = f.presas.find((p) => !p.vivo && !p.fora && p.carne > 0 && this.alcanca(p) && this.distancia(p) < 90); if (k) this.muda('come', k); } } } }
    switch (this.estado) {
      case 'patrulha': { // cruza a Fossa e a borda do recife, ora fundo, ora com a barbatana cortando a superfície; de tempos em tempos desce ao abismo e fica por lá
        const lugar = this.noAbismo ? 300 : 80;
        if (!this.meta || Math.hypot(this.meta.x - e.x, this.meta.z - e.z) < 9 || this.tE > lugar) { if (!(this.tAb > f.t)) { this.noAbismo = r() < (this.abissal ? 0.82 : 0.30); this.tAb = f.t + (this.noAbismo ? 260 + 200 * r() : 120 + 120 * r()); } const T = this.noAbismo ? { x: ABISMO.x + (r() - 0.5) * 40, z: ABISMO.z + (r() - 0.5) * 420, r: 60 } : r() < 0.62 ? FOSSA : { x: lerp(RECIFE.x, 640, r()), z: lerp(-150, 200, r()), r: 60 }; this.meta = f.nav.mar(r, { x: T.x, z: T.z, r: T.r, prof: this.noAbismo ? 1000 : 4 }) ?? f.nav.mar(r, { prof: 4 }) ?? this.lar; this.flor = r() < 0.5; this.yP = this.noAbismo ? -1012 - 75 * r() : this.flor ? 0 : -5 - 34 * r() ** 2; this.tE = 0; } const y = this.yP + (this.yP < 0 ? 2 * Math.sin(f.t * 0.05) : 0), via = Math.abs(Math.max(y, alturaEm(e.x, e.z)) - e.y) > 26 || (this.noAbismo && e.y > -900); this.nada(dt, this.rumoAte(this.meta.x, this.meta.z), via ? 5.4 : c.cruza, y, 0.42); break; }
      case 'fareja': { if (!a?.vivo || a.imune || !this.alcanca(a) || this.tE > 26) { this.muda('patrulha'); break; } this.nada(dt, this.rumoAte(a.e.x, a.e.z), c.cruza * 1.9, -3, 0.6); if (this.distancia(a) < 30) { this.muda('circula', a); this.tCirc = 6 + r() * 3; f.eventos.tubarao?.(this, a); } break; }
      case 'circula': { // rodeia a vítima, fechando o cerco: é o aviso para quem quiser sair da água
        if (this.#perdeu(a)) break; const d = this.distancia(a), R = lerp(15, 9.5, clamp(this.tE / this.tCirc, 0, 1)); this.lado ??= 1; const b = this.rumoAte(a.e.x, a.e.z), k = clamp((d - R) / 7, -1, 1); this.nada(dt, b + this.lado * (Math.PI / 2) * (1 - 0.85 * k), this.furia ? 4.6 : 3.3, a.e.y - 0.4, 0.95); if (this.tE > this.tCirc && d < 26) { this.muda('ataca', a); } break; }
      case 'ataca': { if (this.#perdeu(a)) break; if (this.passo === 0) { if (this.bote(dt, a, this.furia ? c.bote * 1.1 : c.bote, this.furia ? 1.9 : 1.5)) { this.passo = 1; this.tE = 0; } else if (this.tE > 7) { this.muda('passa', a); } } else { this.nada(dt, e.rumo, c.bote * 0.8, e.y, 0.5); if (this.tE > (this.anim.prendeu ? 1.25 : 0.55)) this.muda('passa', a); } break; }
      case 'passa': { if (!a?.vivo || a.imune) { this.muda('patrulha'); break; } if (!this.meta) this.meta = { r: e.rumo + (r() - 0.5) * 0.7 }; this.nada(dt, this.meta.r, 5.4, a.e.y - 1, 0.55); if (this.tE > (this.furia ? 1.5 : 2.3)) { this.lado = r() < 0.5 ? 1 : -1; this.muda('circula', a); this.tCirc = this.furia ? 1.4 + r() * 1.6 : 2.6 + r() * 3.4; } break; }
      case 'procura': { this.nada(dt, this.rumoAte(this.ultimo.x, this.ultimo.z) + 0.8 * Math.sin(f.t * 0.4), 2.6, -1, 0.6); if (a?.vivo && !a.imune && this.alcanca(a) && this.distancia(a) < 34) { this.muda('circula', a); this.tCirc = 2.5; } else if (this.tE > 14) { if (a) this.evitar.set(a.id, f.t + 25); this.muda('patrulha'); } break; }
      case 'caca': { if (!a?.vivo || a.fora || this.tE > 9 || !this.alcanca(a)) { this.muda('patrulha'); break; } if (this.passo === 0) { if (this.bote(dt, a, c.bote * 0.85, 1.6)) { this.passo = 1; this.tE = 0; } } else { this.nada(dt, e.rumo, 4, e.y, 0.5); if (this.tE > 0.8) this.muda(this.acertou || !a.vivo ? 'patrulha' : 'caca', a); } break; }
      case 'come': { if (!a || a.fora || a.vivo || a.carne <= 0 || this.tE > 60) { this.fome = Math.min(this.fome, 0.3); this.muda('patrulha'); break; } const d = this.distancia(a); if (d > this.comprimento * 0.5) this.nada(dt, this.rumoAte(a.e.x, a.e.z), d > 20 ? 3 : 1.6, a.e.y - 0.2, 0.8); else { this.nada(dt, this.rumoAte(a.e.x, a.e.z), 0.5, a.e.y - 0.2, 0.6); if ((this._cm = (this._cm ?? 0) - dt) < 0) { this._cm = 2.4; this.anim.morder(); this.anim.prendeu = true; if (a.come()) { this.fome = Math.max(0, this.fome - 0.12); this.hp = Math.min(this.hpMax, this.hp + this.hpMax * 0.01); f.jorra?.(this.anim.tresPontos.boca, 12); a.anim?.mole?.puxa(a.e.x, a.e.y, a.e.z, r() - 0.5, 0.2, r() - 0.5, 4); } } } break; }
    }
  }
  /** a vítima morreu, saiu do mar fundo ou se afastou demais */
  #perdeu(a) { if (a?.vivo && !a.imune && this.alcanca(a) && marEm(a.e.x, a.e.z) > 0.2 && this.distancia(a) < 80) { this.ultimo = { x: a.e.x, z: a.e.z }; return false; } if (a?.vivo && !a.imune && this.ultimo) this.muda('procura', a); else this.muda(a && !a.vivo && !a.fora && a.carne > 0 ? 'come' : 'patrulha', a && !a.vivo ? a : null); return true; }
}

export class Dangion extends Gigante {
  get faseNome() { return this.comprimento > 4.3 ? 'Gigante' : this.comprimento > 3.6 ? 'Adulto' : 'Jovem'; }
  /** ponto do mesmo corpo d'água mais longe do inimigo */
  foge(de, sub = 60) { const f = this.f, e = this.e; this.submisso = sub; this.muda('foge', de); let m = null; for (let i = 0; i < 26; i++) { const p = this.#ponto(i < 8 ? { x: e.x, z: e.z, r: 150 } : {}); if (!p) continue; const d = Math.hypot(p.x - de.e.x, p.z - de.e.z), er = Math.abs(anguloCurto(this.rumoAte(p.x, p.z) - Math.atan2(e.x - de.e.x, e.z - de.e.z))), n = Math.min(d, 260) - 34 * er; if (!m || n > m.n) m = { ...p, n }; } this.meta = m; }
  #ponto(o) { const n = this.f.nav, r = this.f.r; return this.mar ? n.mar(r, { ...o, prof: 2.4 }) : n.fundo(r, { ...o, corpo: this.corpoAgua }); }
  reage(de) { if (!de) return; if (this.estado === 'foge') return; if (this.#perde(de)) this.foge(de); else if (!['ataca', 'passa'].includes(this.estado) || this.alvo !== de) this.muda('ataca', de); }
  /** percebe que vai perder? */
  #perde(a) { return this.hp < this.hpMax * 0.42 || chance(this, a) < (this.hp < this.hpMax * 0.7 ? 0.44 : 0.34); }
  #estranho() { const f = this.f; let m = null; for (const a of f.crocs) { if (!a.vivo || a.imune || a.submisso > 2 || (this.evitar.get(a.id) ?? 0) > f.t || Math.abs(a.e.x - this.e.x) > 18 || alturaEm(a.e.x, a.e.z) > -0.9) continue; const d = this.distancia(a), al = lerp(5.5, 12, suave(0.5, 3.5, Math.abs(a.e.vel ?? 0))) * (a.jogador ? 1 - 0.4 * a.escondido : 1); if (d < al && (!m || d < m.d)) m = { a, d }; } return m; }
  vive(dt) {
    const f = this.f, e = this.e, c = this.c, r = f.r, a = this.alvo; if ((this.tP -= dt) < 0) { this.tP = 0.35; if (['passeia', 'repousa', 'caca'].includes(this.estado) && this.submisso <= 0) { const v = this.#estranho(); if (v) { const p = chance(this, v.a); if (p < 0.40) this.foge(v.a, 12); else if (f.justica.pode(this, v.a)) this.muda('avisa', v.a); else this.evitar.set(v.a.id, f.t + 8); } else if (this.estado !== 'caca' && this.fome > 0.45) { let m = null; for (const p of f.kalawis) { if (!p.vivo || p.fora || !this.alcanca(p)) continue; const d = this.distancia(p); if (d < 20 && (!m || d < m.d)) m = { p, d }; } if (m) this.muda('caca', m.p); } } if (['ataca', 'passa', 'avisa'].includes(this.estado) && a && this.#perde(a)) { this.foge(a); return this.#fuga(dt); } }
    switch (this.estado) {
      case 'passeia': if (!this.meta || Math.hypot(this.meta.x - e.x, this.meta.z - e.z) < 4 || this.tE > 45) { if (this.meta && r() < 0.35) { this.muda('repousa'); this.tRep = 8 + r() * 16; break; } this.meta = this.#ponto({ x: this.lar.x, z: this.lar.z, r: 46 }) ?? this.lar; this.tE = 0; } this.nada(dt, this.rumoAte(this.meta.x, this.meta.z), c.cruza, Math.max(lerp(alturaEm(e.x, e.z), 0, 0.3), -110), 0.6); break;
      case 'repousa': this.nada(dt, e.rumo + 0.3 * Math.sin(f.t * 0.2), 0.06, -99, 0.2); if (this.tE > this.tRep) this.muda('passeia'); break;
      case 'avisa': { if (!a?.vivo || a.imune || this.distancia(a) > 16 || !this.alcanca(a)) { this.muda('passeia'); break; } e.ameaca = 1; this.nada(dt, this.rumoAte(a.e.x, a.e.z), 0.5, a.e.y - 0.2, 1.5); if (this.passo === 0) { this.passo = 1; f.eventos.ameaca?.(this, a); f.som?.('sibila', this); a.ameacado?.(this); } if (this.tE > 2.6 || (this.distancia(a) < 0.55 * this.comprimento + a.comprimento * 0.3 && this.tE > 0.8)) this.muda('ataca', a); break; }
      case 'ataca': { if (!a?.vivo || a.imune || this.distancia(a) > 26 || !this.alcanca(a) || this.tE > 9) { if (a) this.evitar.set(a.id, f.t + 20); this.muda('passeia'); break; } if (this.passo === 0) { if (this.bote(dt, a, c.bote, 2.4)) { this.passo = 1; this.tB = 0; } } else { this.nada(dt, e.rumo, 2.6, e.y, 0.9); if ((this.tB += dt) > 0.75) this.muda('passa', a); } break; }
      case 'passa': { this.meta ??= { r: e.rumo + (r() < 0.5 ? 1 : -1) * (0.9 + r()) }; this.nada(dt, this.meta.r, 3.0, e.y, 1.6); if (this.tE > 1.3 + r() * 0.8) { const q = (this.nB = (this.nB ?? 0) + 1); if (q > 6 && r() < 0.4) { this.nB = 0; this.evitar.set(a.id, f.t + 18); this.muda('passeia'); } else this.muda('ataca', a); } break; }
      case 'caca': { if (!a?.vivo || a.fora || this.tE > 7 || !this.alcanca(a)) { this.muda('passeia'); break; } if (this.passo === 0) { if (this.bote(dt, a, c.bote * 0.9, 2.6)) { this.passo = 1; this.tE = 0; } } else { this.nada(dt, e.rumo, 1.6, e.y, 0.8); if (this.tE > 0.7) this.muda('passeia'); } break; }
      case 'foge': this.#fuga(dt); break;
    }
  }
  #fuga(dt) { const de = this.alvo, m = this.meta, e = this.e, d = de ? this.distancia(de) : 99; this.nada(dt, m ? this.rumoAte(m.x, m.z) : Math.atan2(e.x - (de?.e.x ?? 0), e.z - (de?.e.z ?? 0)), this.tE < 7 ? this.c.fuga : this.c.fuga * 0.62, Math.max(lerp(alturaEm(e.x, e.z), 0, 0.35), -90), 2.6, 3.2); if (d > 95 || this.tE > 26 || (m && Math.hypot(m.x - e.x, m.z - e.z) < 5 && d > 40)) { this.lar = { x: e.x, z: e.z }; if (de) this.evitar.set(de.id, this.f.t + 60); this.muda('passeia'); } else if (m && Math.hypot(m.x - e.x, m.z - e.z) < 5) this.foge(de, this.submisso); }
}
