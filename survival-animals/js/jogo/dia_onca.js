// "Um dia como onça" (experimental): do amanhecer ao anoitecer, o jogador é o macho de um casal. Ele caça, bebe, descansa, foge dos
// crocodilos grandes e leva comida para a toca, onde a fêmea espera. Se a toca chegar a 100% antes da noite, nasce o filhote.
import { clamp, lerp, amortece, anguloCurto } from '../nucleo/util.js';
import { alturaEm, margemEm, mataEm, biomaEm } from '../mundo/relevo.js';
import { colide } from '../mundo/colisao.js';
import { U } from '../graficos/atmosfera.js';

export const INICIO = 6.6; // o sol já saiu
const FIM = 18.25, emp = { x: 0, z: 0 };
export class DiaOnca {
  constructor(jogo) { this.j = jogo; this.o = null; this.eventos = {}; }
  get ativo() { return !!this.o; }
  /** controlador de mentira, com o que a câmera e o painel precisam ler */
  #proxy() { const o = this.o, e = { x: 0, y: 0, z: 0, rumo: 0, vel: 0, vy: 0, submerso: 0, nadar: 0 }; return { e, a: o.anim, m: { cfg: { comprimento: 3.1 }, info: { dorso: 0.3 }, escala: o.S }, meio: 'terra', prof: 0, oxigenio: 1 }; }
  comeca() {
    const j = this.j, f = j.fauna, r = f.r; let lar = null; for (const [x, z] of [[-60, 44], [70, 58], [-46, -64], [130, -40], [-110, 10], [40, 120]]) { lar = f.tocas.lugar(x + (r() - 0.5) * 24, z + (r() - 0.5) * 24, 46); if (lar) break; } lar ??= f.tocas.lugar(-60, 40, 120); if (!lar) return false;
    const o = (this.o = f.criaOnca({ sexo: 'M', lar: { ...lar, r: 60 }, escala: 1.05 })), p = (this.par = f.criaOnca({ sexo: 'F', lar: { ...lar, r: 12 }, escala: 0.94 })); o.humano = true; o.nome = 'Você'; o.par = p; p.par = o; const t = (this.toca = f.tocas.cria(o, p, { ...lar, p: 0.10, meu: true })); let q = null; for (let k = 0; k < 24 && !q; k++) { const a = t.gira + k * 0.7, d = 2.6 + k * 0.12, x = lar.x + Math.sin(a) * d, z = lar.z + Math.cos(a) * d; if (!colide(x, z, 0.7, alturaEm(x, z), alturaEm(x, z) + 1, emp)) q = { x, z, a }; } q ??= { x: lar.x + 3, z: lar.z, a: 0 }; o.nasce(q.x, q.z); o.estado = 'humano'; o.e.rumo = q.a; o.fome = 0.45; o.sede = 0.35; o.hp = o.hpMax; p.nasce(lar.x + Math.sin(t.gira + 0.9) * 1.8, lar.z + Math.cos(t.gira + 0.9) * 1.8); p.lar = { ...lar, r: 12 }; p.muda('cuida');
    this.folego = 1; this.exausta = false; this.cont = { presas: 0, entregas: 0, saltos: 0 }; this.ctl = this.#proxy(); this.nasceu = false; this.aviso = 0; o.eventosH = { ferido: (d, de) => this.eventos.ferido?.(d, de), morreu: (de) => this.eventos.morreu?.(de), apanhou: (b) => { this.cont.presas++; this.eventos.apanhou?.(b); } }; this.#junto(); return true;
  }
  termina() { const f = this.j.fauna; if (this.toca) { for (const c of [...this.toca.filhotes]) f.tira(c); f.tocas.tira(this.toca); } for (const q of [this.o, this.par]) if (q && f.oncas.includes(q)) f.tira(q); this.o = this.par = this.toca = null; }
  /** o resto do jogo usa a posição do jogador para povoar os arredores */
  #junto() { const e = this.o.e, q = this.j.ctl.e, c = this.ctl.e; q.x = e.x; q.z = e.z; q.y = e.y; q.vel = e.vel; q.rumo = e.rumo; q.vx = e.vx; q.vz = e.vz; Object.assign(c, { x: e.x, z: e.z, rumo: e.rumo, vel: e.vel, vy: 0, nadar: e.nadar, submerso: 0 }); c.y = e.y + 0.42 * this.o.S * (e.deita ? 0.5 : 1) - 0.1 * (e.agacha ?? 0); const h = alturaEm(e.x, e.z); this.ctl.prof = Math.max(0, -h); this.ctl.meio = e.nadar ? 'funda' : h < -0.04 ? 'rasa' : 'terra'; this.ctl.m.escala = this.o.S; }

  // ---------------------------------------------------------------- ações
  /** alvo mais provável à frente */
  #mira(alc) { const o = this.o, f = this.j.fauna, e = o.e; let m = null; const ver = (b, r) => { const dx = b.e.x - e.x, dz = b.e.z - e.z, d = Math.hypot(dx, dz) - r, a = Math.abs(anguloCurto(Math.atan2(dx, dz) - e.rumo)); if (d > alc || a > 1.1) return; const n = d + a * 2.2; if (!m || n < m.n) m = { b, n, d }; }; for (const c of f.npcs) if (c.vivo && !c.naBoca && alturaEm(c.e.x, c.e.z) > -0.7) ver(c, c.comprimento * 0.3); for (const b of f.miudos.bichos) if (b.vivo && !b.fora) ver(b, 0.1); return m; }
  morder() { const o = this.o; if (!o.vivo || o.salto) return; if (o.carne_ && !this.#naToca()) return this.#comeCarne(); const k = this.#carcaca(); if (k && !this.#mira(1.4)) { if (o.estado === 'come') return; o.muda('come', k); return; } if (o.carne_) return this.eventos.dica?.('Solte a comida na toca antes de atacar'); const m = this.#mira(1.6); this.#livre(); o.alvo = m?.b ?? null; o.bote(m?.b ?? null); }
  pular() { const o = this.o; if (!o.vivo || o.salto || o.e.nadar || this.folego < 0.12) return; if (o.carne_) return this.eventos.dica?.('Com a boca cheia não dá para atacar'); this.#livre(); const m = this.#mira(8.5); this.folego = Math.max(0, this.folego - 0.14); this.cont.saltos++; o.saltaH(m?.b ?? null); }
  rugir() { if (this.o.vivo) this.o.anim.esturra(); }
  agachar(v) { this.o.agachaH = v ? 1 : 0; }
  #livre() { const o = this.o; if (o.estado !== 'humano') { o.muda('humano'); } o.e.deita = o.e.dorme = o.e.come = o.e.bebe = 0; this.bebe = 0; }
  #comeCarne() { const o = this.o; o.fome = Math.max(0, o.fome - o.carne_ * 2.6); o.hp = Math.min(o.hpMax, o.hp + o.hpMax * o.carne_ * 0.6); o.carne_ = 0; this.j.audio.come?.(0.8); this.eventos.comeu?.(); }
  #naToca() { const o = this.o.e, t = this.toca; return Math.hypot(o.x - t.x, o.z - t.z) < 3.4; }
  #carcaca() { const o = this.o; let m = null; for (const p of this.j.fauna.presas) { if (p.vivo || p.fora || !(p.carne > 0) || p.miudo) continue; let d = 99; for (const [q, r] of p.pontos(o._pt)) d = Math.min(d, Math.hypot(q.x - o.e.x, q.z - o.e.z) - r); if (d < 2.4 && (!m || d < m.d)) m = { p, d }; } return m?.p ?? null; }
  #agua() { const e = this.o.e; for (const d of [0.9, 1.8]) if (alturaEm(e.x + Math.sin(e.rumo) * d, e.z + Math.cos(e.rumo) * d) < -0.02) return true; return false; }
  /** o que o botão do momento faz */
  acao() { const o = this.o; if (!o?.vivo || o.salto) return null; if (o.carne_ && this.#naToca()) return { id: 'larga', nome: 'Pôr na toca' }; if (!o.carne_ && this.#carcaca()) return { id: 'pega', nome: 'Arrancar pedaço' }; if (o.sede > 0.12 && this.#agua() && Math.abs(o.e.vel) < 1.5) return { id: 'larga', nome: 'Beber' }; if (Math.abs(o.e.vel) < 0.4 && !o.e.nadar) return { id: 'ninho', nome: o.e.deita ? 'Levantar' : 'Descansar' }; return null; }
  faz() { const a = this.acao(), o = this.o, f = this.j.fauna; if (!a) return; if (a.nome === 'Pôr na toca') { this.cont.entregas++; f.tocas.recebe(this.toca, o.carne_, o); o.carne_ = 0; } else if (a.nome === 'Arrancar pedaço') { const k = this.#carcaca(); this.#livre(); k.come(); o.carne_ = 0.20; this.j.audio.rasga?.(0.8); this.j.part?.sangue(k.e.x, k.e.y + 0.1, k.e.z, 8); this.eventos.dica?.('Leve o pedaço para a toca ou use Comer'); } else if (a.nome === 'Beber') { this.#livre(); this.bebe = 4.5; } else { const v = !o.e.deita; this.#livre(); o.e.deita = v ? 1 : 0; } }

  // ---------------------------------------------------------------- laço
  comanda(dt, E, yaw) {
    const o = this.o, e = o.e, c = o.c; if (!o.vivo) { o.quer = 0; return; } const f = Math.min(1, Math.hypot(E.mx, E.my)), quer = f > 0.10 && !o.salto; if (quer) { if (o.estado !== 'humano' || e.deita || this.bebe > 0) this.#livre(); o.rumoA = yaw + Math.atan2(-E.mx, E.my); }
    const corre = E.correr && quer && !this.exausta && !o.agachaH && !o.carne_; this.folego = clamp(this.folego + dt * (corre && Math.abs(e.vel) > 4 ? -1 / 11 : e.deita ? 1 / 9 : 1 / 17), 0, 1); if (this.folego < 0.03) this.exausta = true; else if (this.folego > 0.35) this.exausta = false;
    if (o.estado === 'humano') { o.quer = quer ? o.agachaH ? c.espreita * 1.5 * f : corre ? c.corre : f > 0.6 ? c.trota * (o.fome > 0.97 ? 0.7 : 1) : c.anda * clamp(f / 0.5, 0.5, 1) : 0; if (!quer) o.rumoA = e.rumo; }
    if (this.bebe > 0) { this.bebe -= dt; e.bebe = 1; o.sede = Math.max(0, o.sede - dt * 0.28); if (this.bebe <= 0 || o.sede <= 0) { this.bebe = 0; e.bebe = 0; } } o.agH = amortece(o.agH ?? 0, o.agachaH ?? 0, 6, dt); if (e.deita) { o.cansaco = 0; o.hp = Math.min(o.hpMax, o.hp + o.hpMax * dt * 0.02); } if (o.fome >= 1 || o.sede >= 1) o.hp = Math.max(1, o.hp - o.hpMax * dt / 200);
  }
  depois(dt) { this.#junto(); const t = this.toca; if (t && !this.nasceu && t.est === 'nasceu') { this.nasceu = true; this.eventos.nasceu?.(); } const h = this.j.tempo.h; if (h > 17 && !this.aviso) { this.aviso = 1; this.eventos.dica?.('O sol está se pondo: seu dia de onça está acabando'); } if (this.o.vivo && h >= FIM && h < 23) this.eventos.fim?.(); }
  /** para onde a seta aponta: a toca, com comida na boca; senão a presa mais fácil */
  rumo() { const o = this.o, e = o.e, t = this.toca, f = this.j.fauna; if (o.carne_ || t.est !== 'aberta') return { x: t.x, z: t.z, d: Math.hypot(t.x - e.x, t.z - e.z), nome: 'Toca' }; let m = null; for (const b of f.miudos.bichos) if (b.vivo && !b.fora) { const d = Math.hypot(b.e.x - e.x, b.e.z - e.z); if (!m || d < m.d) m = { x: b.e.x, z: b.e.z, d, nome: b.nome }; } for (const p of f.presas) if (!p.vivo && !p.miudo && p.carne > 0 && alturaEm(p.e.x, p.e.z) > -0.4) { const d = Math.hypot(p.e.x - e.x, p.e.z - e.z); if (d < 60 && (!m || d < m.d * 1.4)) m = { x: p.e.x, z: p.e.z, d, nome: 'Carcaça' }; } for (const c of f.npcs) if (c.vivo && c.comprimento < 1.6 && alturaEm(c.e.x, c.e.z) > -0.4) { const d = Math.hypot(c.e.x - e.x, c.e.z - e.z); if (d < 70 && (!m || d < m.d)) m = { x: c.e.x, z: c.e.z, d, nome: 'Filhote de crocodilo' }; } if (!m) { const p = f.nav.praia(e.x, e.z, 120, f.r, null); if (p) m = { x: p.x, z: p.z, d: Math.hypot(p.x - e.x, p.z - e.z), nome: 'Margem do rio' }; } return m; }
  /** dados para as barras do painel */
  get painel() { const o = this.o; return { hp: o.hp, hpMax: o.hpMax, faseNome: 'Onça-pintada', alfa: false, progresso: clamp((this.j.tempo.h - INICIO) / (FIM - INICIO), 0, 1), v: { fome: 1 - o.fome, calor: 1 - o.sede } }; }
}
