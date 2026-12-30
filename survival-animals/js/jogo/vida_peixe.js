// Peixes gigantes nas mãos do jogador, no modo Roleplay: Tubarão-amarelo e Dangion. Nado com inércia e raio de curva, mergulho livre,
// arranque, mordida, aviso de boca aberta e salto fora d'água.
import { clamp, lerp, suave, amortece, anguloCurto } from '../nucleo/util.js';
import { alturaEm } from '../mundo/relevo.js';
import { ondaEm } from '../mundo/ondas.js';
import { TERRITORIOS } from '../fauna/navegacao.js';

const NOMES = ['Filhote', 'Juvenil', 'Jovem', 'Sub-adulto', 'Adulto', 'Alfa', 'Dominante'], PORTE = [0.26, 0.42, 0.60, 0.80, 1, 1.05, 1.12];
export const portePeixe = (i) => PORTE[i] ?? 1;
export class VidaPeixe {
  constructor(jogo) { this.j = jogo; this.o = null; this.eventos = {}; }
  get ativo() { return !!this.o; } get tipo() { return 'peixe'; } get bando() { return []; } get podeMandar() { return false; }
  comeca({ rp, onde = null }) {
    const j = this.j, f = j.fauna, r = f.r, T = TERRITORIOS[onde] ?? TERRITORIOS.find((t) => t.nome === (rp.animal === 'tubarao' ? 'Fossa do Amarelo' : 'Recife dos Corais')), S = portePeixe(rp.fase); this.rp = rp; let p = null; for (let k = 0; k < 12 && !p && !T.mar; k++) p = f.nav.fundo(r, { x: T.x, z: T.z, r: T.r + 4 * k }); for (let k = 0; k < 12 && !p; k++) p = f.nav.mar(r, { x: T.x, z: T.z, r: T.r * (0.5 + 0.1 * k), prof: 3 }); p ??= f.nav.mar(r, { prof: 3 }) ?? { x: T.x, z: T.z };
    const o = (this.o = f.criaGigante(rp.animal, S, p)); o.humano = true; o.nome = 'Você'; o.fome = 0.2; o.estado = 'humano'; const G = o.fere.bind(o), v0 = o.hpMax; o.hpMax = Math.max(60, Math.round(v0 * (rp.fase > 5 ? 1.2 : 1))); o.hp = o.hpMax; o.reage = () => {}; o.vive = (dt) => this.#nada(dt);
    o.fere = (d, de, l) => { if (!o.vivo) return; G(Math.min(d, o.hpMax * 0.4), de, l); if (o.vivo) this.eventos.ferido?.(d, de); else this.eventos.morreu?.(de); }; this.lar = p; this.yA = -2; this.folego = 1; this.pulo = null; this.E = { f: 0, rumo: o.e.rumo, corre: false }; this.ctl = { e: { ...o.e }, a: o.anim, m: { cfg: { comprimento: o.c.comprimento }, info: { dorso: 0.1 * o.c.comprimento * 0.5 }, escala: S }, meio: 'mergulho', prof: 0, oxigenio: 1 }; this.#junto(); return true;
  }
  termina() { if (!this.o) return; this.j.fauna.tira(this.o); this.o = null; }
  guarda() {} amanhece() { return (this.rp.dias = (this.rp.dias ?? 0) + 1); }
  renasce() { const o = this.o; o.anim.reposiciona(); o.nasce(this.lar); o.estado = 'humano'; o.m.uFerida.value = 0; this.pulo = null; this.yA = -2; this.#junto(); }
  #junto() { const e = this.o.e, q = this.j.ctl.e, c = this.ctl; q.x = e.x; q.z = e.z; q.y = e.y; q.vel = e.vel; q.rumo = e.rumo; q.vx = e.vx; q.vz = e.vz; Object.assign(c.e, { x: e.x, y: e.y - 0.1 * this.o.S, z: e.z, rumo: e.rumo, vel: e.vel, vy: e.vy, nadar: 1, submerso: e.y < -0.28 * this.o.comprimento * 0.2 - 0.3 ? 1 : 0 }); c.prof = Math.max(0, -alturaEm(e.x, e.z)); c.meio = c.e.submerso ? 'mergulho' : 'funda'; }
  #mira() { const o = this.o, f = this.j.fauna, e = o.e, B = o.anim.tresPontos.boca; let m = null; const ver = (b, r) => { if (!b.vivo || b.fora || b.naBoca || b === o) return; const dx = b.e.x - e.x, dz = b.e.z - e.z, d = Math.hypot(b.e.x - B.x, b.e.y - B.y, b.e.z - B.z) - r, a = Math.abs(anguloCurto(Math.atan2(dx, dz) - e.rumo)); if (d > 0.9 * o.comprimento + 1 || a > 1.2) return; const n = d + a * 2; if (!m || n < m.n) m = { b, n }; }; for (const L of [f.npcs, f.gigantes, f.peixes, f.kalawis]) for (const b of L) ver(b, 0.3 * (b.comprimento ?? 0.5)); return m?.b ?? null; }
  morder() { const o = this.o; if (!o.vivo) return; const k = this.#carcaca(); o.alvo = k ? null : this.#mira(); o.acertou = false; if (!o.anim.morder()) return; if (k) { o.anim.prendeu = true; setTimeout(() => { if (this.o !== o || k.fora) return; if (k.come?.()) { o.hp = Math.min(o.hpMax, o.hp + o.hpMax * 0.06); this.j.fauna.jorra?.(o.anim.tresPontos.boca, 12); this.eventos.comeu?.(k); } }, 320); } else this.t_ = 0.5; }
  #carcaca() { const o = this.o, B = o.anim.tresPontos.boca; for (const p of this.j.fauna.presas) if (!p.vivo && !p.fora && p.carne > 0 && Math.hypot(p.e.x - B.x, p.e.z - B.z) < 0.35 * o.comprimento + 0.4 * (p.comprimento ?? 1)) return p; return null; }
  get come() { return !!this.#carcaca(); }
  garras() {} rugir() { this.gesto('ameaca'); } agachar() {}
  /** salto fora d'água: precisa de velocidade */
  pular() { const o = this.o, e = o.e; if (this.pulo || !o.vivo || e.y < -2.4 * o.S - 1) return; if (Math.abs(e.vel) < o.c.bote * 0.42) return this.eventos.dica?.('Ganhe velocidade perto da superfície para saltar'); this.pulo = { t: 0, vy: Math.min(8.5, 3.6 + 0.62 * Math.abs(e.vel)), y: e.y }; this.j.audio.respingo?.(0.9); }
  gesto(id) { const o = this.o; if (!o.vivo) return; if (id === 'ameaca') { this.tAm = 2.6; this.j.audio.ronco?.(o.especie === 'tubarao' ? 0.7 : 0.35); } else if (id === 'pula') this.pular(); else if (id === 'gira') this.giro = 6.283; }
  acao() { return this.come ? { id: 'larga', nome: 'Comer' } : null; } faz() { this.morder(); } ordena() { return false; }
  comanda(dt, E, yaw) { const q = this.E, f = Math.min(1, Math.hypot(E.mx, E.my)); q.f = f > 0.1 ? f : 0; if (q.f) q.rumo = yaw + Math.atan2(-E.mx, E.my); q.corre = E.correr && q.f > 0 && !this.exausto; this.folego = clamp(this.folego + dt * (q.corre ? -1 / 26 : 1 / 14), 0, 1); if (this.folego < 0.03) this.exausto = true; else if (this.folego > 0.4) this.exausto = false; const v = (E.subir ? 1 : 0) - (E.mergulhar ? 1 : 0); this.vY = v; if (this.t_ > 0 && (this.t_ -= dt) <= 0) this.o.alvo = null; if (this.tAm > 0) this.tAm -= dt; }
  /** troca a cabeça do animal da fauna: quem decide aqui é o jogador */
  #nada(dt) {
    const o = this.o, e = o.e, c = o.c, q = this.E; o.fome = 0.2; o.sangra = o.sangra?.n > 0.2 ? o.sangra : null; e.ameaca = this.tAm > 0 ? 1 : 0; const topo = -c.topo * o.S;
    if (this.pulo) { const p = this.pulo; p.t += dt; p.vy -= 9.8 * dt; e.x += Math.sin(e.rumo) * e.vel * dt; e.z += Math.cos(e.rumo) * e.vel * dt; e.y += p.vy * dt; e.vy = p.vy; const s = ondaEm(e.x, e.z); if (!p.fora && e.y > s) { p.fora = true; this.j.part?.respingo(e.x, e.z, 0.6 * Math.min(1.6, o.S * c.comprimento / 5)); } if (p.fora && e.y < s - 0.1 && p.vy < 0) { const F = Math.min(1.8, 0.2 * o.comprimento); this.j.part?.respingo(e.x, e.z, F); this.j.audio.respingo?.(1); this.j.agua.ondas?.gota(e.x, e.z, 1.2, -0.4 * F, 0.9); this.j.cam.treme(0.8); this.pulo = null; this.yA = e.y = topo; } if (p.t > 4 || alturaEm(e.x, e.z) > -0.7) { this.pulo = null; e.y = Math.min(e.y, topo); this.yA = e.y; } return; }
    const v = q.f ? (q.corre ? c.bote * 0.86 : c.cruza * lerp(0.8, 2.1, q.f)) * (this.j.pressao?.peso ?? 1) : 0.02; this.tV = this.vY && this.vY === this._vY ? (this.tV ?? 0) + dt : 0; this._vY = this.vY; const emb = suave(1.2, 3.4, this.tV); /* segurando o botão, o mergulho embala */ o.mergulha = 1 + 1.5 * emb; const h = alturaEm(e.x, e.z); this.yA = clamp(this.yA + (this.vY ?? 0) * (1.2 + 0.45 * Math.abs(e.vel) + 13 * emb) * dt, Math.max(h, e.y - 3 - 16 * emb), Math.min(topo, e.y + 3 + 16 * emb)); if (!this.vY && Math.abs(this.yA - e.y) > 3) this.yA = e.y + Math.sign(this.yA - e.y) * 3; if (this.vY) o.mergulha += 9 * emb / (0.55 + 0.95 * Math.abs(e.vel)); o.nada(dt, q.f ? q.rumo : e.rumo, v, this.yA, q.corre ? 1.35 : 1.6, 1.7);
    if (this.giro > 0) this.giro = Math.max(0, this.giro - dt * 5); if (o.hp < o.hpMax && o.tHit > 5) o.hp = Math.min(o.hpMax, o.hp + o.hpMax * dt * 0.02);
  }
  depois() { this.#junto(); if (this.giro > 0) { this.o.m.raiz.rotation.z += this.giro; this.o.m.raiz.updateMatrixWorld(true); } }
  objetivo() { return { nome: 'Roleplay livre', meta: 1, prog: 0, texto: 'Toque para ver os gestos', alvo: null }; }
  get painel() { const o = this.o; return { hp: o.hp, hpMax: o.hpMax, faseNome: NOMES[this.rp.fase], alfa: false, progresso: 1, v: { fome: 1, calor: this.folego } }; }
}
