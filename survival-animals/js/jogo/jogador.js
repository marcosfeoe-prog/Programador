// O animal do jogador: vida, fome, calor do corpo, crescimento e grupo. O progresso de cada espécie fica salvo.
import { clamp, suave, amortece } from '../nucleo/util.js';
import { alturaEm } from '../mundo/relevo.js';
import { pontosCroc } from '../fauna/crocodilo.js';
import { FASES, porteDe, progresso, vidaDe, danoDe, saciedade, PTS_SEGUNDO } from './crescimento.js';
import { passo as sangra } from './sangue.js';
import { brejoEm, mataEm } from '../mundo/relevo.js';

export class Jogador {
  constructor(jogo, est, salva) { this.j = jogo; this.est = est; this.salva = salva; est.vidas ??= {}; this.tipo = 'croc'; this.id = 'jogador'; this.jogador = true; this.nome = 'Você'; this.vivo = true; this.submisso = 0; this.grupo = null; this.tHit = 99; this.eventos = {}; this.combate = 0; this.vitrine = null; this.pos = 0; this.trocou(); }
  get e() { return this.j.ctl.e; } get ctl() { return this.j.ctl; } get anim() { return this.j.anim; } get m() { return this.j.modelo; } get S() { return this.m.escala; } get corpo() { return this.m.escala * this.m.tam; } get especie() { return this.m.id; }
  /** vida salva da espécie atual */
  get v() { return this.rp ?? (this.est.vidas[this.m.id] ??= { pts: 0, fome: 0.70, calor: 0.62, dias: 0 }); }
  /** vida de faz de conta do Roleplay (fase fixa, nada é salvo); null volta à vida normal */
  rp = null;
  get fase() { return this.alvo_.fase; } get faseNome() { return FASES[this.fase].nome; } get progresso() { return progresso(this.v.pts); }
  get dominante() { return this.fase === 5; } get alfa() { return !!this.grupo && this.grupo.membros.length > 0; }
  get dano() { return danoDe(this.m.cfg, this.S, this.dominante) * (this.v.fome < 0.12 ? 0.8 : 1); } get comprimento() { return this.m.cfg.comprimento * this.S; }
  get sexo() { return 'M'; } get mob() { return false; }
  get estado() { return this.combate > 0 && this.ultimo?.vivo ? 'luta' : ''; } get alvo() { return this.ultimo; }
  /** porte na tela (loja e diagnóstico mostram o adulto) */
  mostra(p) { this.vitrine = p; this.#porte(true); }
  trocou() { if (this.boca) { this.boca.larga(); this.boca.prato = null; this.boca.pedaco = 0; this.boca.liga(); } this.j.ctl.carrega = 1; this.j.ctl.prato = null; this.#porte(true); this.hp = Math.min(this.hpMax, Math.max(1, Math.round(this.hpMax * (this.fracao ?? 1)))); this.m.uFerida.value = 0; if (this.grupo) this.j.fauna?.dissolve(this.grupo); this.j.fauna?.vizinhos(this.especie); }
  #porte(ja) {
    const a = this.vitrine ?? porteDe(this.m.cfg, this.v.pts, this.alfa), m = this.m; this.alvo_ = { fase: 4, ...a }; const S = ja ? a.S : m.escala + clamp(a.S - m.escala, -0.12 * this._dt, 0.12 * this._dt); if (!ja && Math.abs(S - m.escala) < 1e-5) return;
    const f = ja ? 1 : 1 - Math.exp(-3 * this._dt), rob = (m.robusto - 1) + (a.robusto - (m.robusto - 1)) * f, inf = (m.infantil ?? 0) + (a.infantil - (m.infantil ?? 0)) * f; m.porte(S, rob, inf); this.anim.medidas(S); this.j.ctl.troca(m, this.anim); const h = this.hpMax; this.hpMax = vidaDe(m.cfg, S, this.dominante); if (h && this.hp !== undefined) this.hp = Math.min(this.hpMax, this.hp * this.hpMax / h);
  }
  pontos(o) { return pontosCroc(this.anim.tresPontos, this.corpo, o); }
  cheio() { return this.v.fome > 0.985; }
  /** a presa pequena ficou entre os dentes: engole em seguida, a não ser que haja um filhote ou um ninho para alimentar */
  capturou(b) { this.combate = 0; this.guarda = !!this.j.familia?.temQuemAlimentar(); this.eventos.capturou?.(b, this.guarda); }
  restaura() { this.vivo = true; this.sangra = null; this.hp = this.hpMax; this.tHit = 99; this.combate = 0; this.submisso = 0; this.m.uFerida.value = 0; this.m.murcha = 0; this.e.morto = 0; }
  /** depois de uma derrota: perde o que juntou na fase atual e recomeça com fome moderada */
  recomeca() { if (this.rp) { this.rp.fome = 1; this.rp.calor = 0.8; return; } const v = this.v; v.pts = FASES[this.fase].pts; v.fome = Math.max(v.fome, 0.45); v.calor = Math.max(v.calor, 0.55); this.#porte(true); this.salva(); }
  novaVida() { if (this.rp) return; this.est.vidas[this.m.id] = { pts: 0, fome: 0.70, calor: 0.62, dias: 0 }; this.#porte(true); this.hp = this.hpMax; this.salva(); }
  fere(d, de, lado = 1) {
    if (!this.vivo || this.imune) return; if (this.boca?.prato && !this.boca.prato.inteira) this.boca.para(); if (!de?.danoFixo) d = Math.min(d, this.hpMax * 0.45); this.hp = Math.max(0, this.hp - d); this.tHit = 0; this.combate = 8; this.agressor = de; this.anim.impacto(lado, clamp(d / (0.14 * this.hpMax), 0.4, 1)); this.anim.ocioso = 0; this.m.uFerida.value = clamp(1.1 * (1 - this.hp / this.hpMax), 0, 1); this.eventos.ferido?.(d, de); if (de) this.j.fauna.alerta(this, de);
    if (this.hp <= 0) { this.#morre(de, lado); }
  }
  #morre(de, lado = 1) { this.boca?.larga(); this.boca?.para(); this.vivo = false; const e = this.e, q = de?.e, dx = q ? e.x - q.x : 0, dz = q ? e.z - q.z : 0, l = Math.hypot(dx, dz) || 1; this.anim.desossa(e, alturaEm, { x: dx / l, z: dz / l, f: 1.3, lado }); this.causa = de ? 'luta' : 'fome'; this.eventos.derrota?.(de); }
  /** come uma porção: mata a fome, cura e dá pontos de crescimento */
  alimenta(p, massa = p.massa ?? p.m?.cfg.massa ?? 1) {
    const v = this.v, g = saciedade(massa * (this.m.cfg.goela ?? 1), this.comprimento), h = this.hp, f0 = this.fase; v.fome = Math.min(1, v.fome + g); this.hp = Math.min(this.hpMax, this.hp + this.hpMax * g * 0.45); const pt = 30 * g * (v.calor < 0.25 ? 0.6 : 1) * (this.est.cresce === 'comida' ? 1.35 : 1); if (!this.rp) v.pts += pt; this.alvo_ = { ...porteDe(this.m.cfg, v.pts, this.alfa) }; this.eventos.comeu?.(p, this.hp - h, pt); if (this.fase > f0) { this.salva(); this.eventos.cresceu?.(this.fase); }
  }
  vitima(b) { this.combate = 8; if (b.tipo === 'croc') this.ultimo = b; }
  ameacado() { this.combate = Math.max(this.combate, 4); }
  /** 0 visível … 1 quase invisível: parado, submerso ou no meio das plantas */
  get escondido() { const e = this.e; return clamp((e.submerso > 0.5 ? 0.5 : 0) + (e.submerso < 0.5 ? 0.34 * suave(0.35, 0.8, Math.max(brejoEm(e.x, e.z), 0.8 * mataEm(e.x, e.z))) * (1 - suave(0.55, 1.0, this.S)) : 0) - 0.3 * clamp((this.sangra?.n ?? 0) * 2, 0, 1) + 0.35 * (1 - suave(0.1, 1.2, Math.abs(e.vel))) + 0.25 * (1 - suave(0.3, 0.8, this.S)) + 0.25 * (this.j.tempo?.escuro ?? 0), 0, 0.9); }

  atualiza(dt, ctl, tempo, jogando) {
    this._dt = dt; this.tHit += dt; this.combate = Math.max(0, this.combate - dt); if (!this.vivo) return; if (this.imune) this.sangra = null; else if (this.sangra && !sangra(this, dt, this.j.fauna)) return; if (!this.vitrine) this.#porte(false); const v = this.v, e = this.e;
    if (jogando && !this.imune) {
      const corre = Math.abs(e.vel) > this.anim.vCorre * 0.6; v.fome = Math.max(0, v.fome - dt / (560 * (this.m.cfg.jejum ?? 1)) * (corre ? 1.7 : 1) * (this.anim.deitar > 0.7 ? 0.7 : 1));
      // calor do corpo: sol aquece em terra; água e noite esfriam
      const agua = e.nadar > 0.4, sol = tempo.calor, alvo = tempo.deDia ? (agua ? 0.46 + 0.20 * sol : 0.52 + 0.48 * sol * (this.anim.deitar > 0.5 ? 1 : 0.8)) : agua ? 0.36 : 0.17; v.calor = amortece(v.calor, alvo, alvo > v.calor ? (agua ? 0.010 : 0.026) : 0.0085, dt);
      ctl.fator = (0.74 + 0.26 * suave(0.10, 0.42, v.calor)) * (0.80 + 0.20 * suave(0.02, 0.16, v.fome)) * (this.j.pressao?.peso ?? 1);
      if (v.fome <= 0) { this.hp -= this.hpMax * dt / 170; this.m.uFerida.value = clamp(1.1 * (1 - this.hp / this.hpMax), 0, 1); if (this.hp <= 0) { this.hp = 0; this.#morre(null); return; } }
      // crescimento com o tempo: bem alimentado e aquecido, o corpo cresce o dia inteiro
      if (this.rp) { v.fome = Math.max(v.fome, 0.5); v.calor = clamp(v.calor, 0.5, 0.95); } else if (this.est.cresce !== 'comida' && v.fome > 0.08 && !(this.sangra?.n > 0.1)) { const f0 = this.fase; v.pts += dt * PTS_SEGUNDO[f0] * (0.25 + 0.75 * suave(0.08, 0.7, v.fome)) * (0.6 + 0.4 * suave(0.2, 0.6, v.calor)); if ((this._tc = (this._tc ?? 0) - dt) < 0) { this._tc = 0.5; this.alvo_ = { ...porteDe(this.m.cfg, v.pts, this.alfa) }; if (this.fase > f0) { this.salva(); this.eventos.cresceu?.(this.fase); } } }
      this._sv = (this._sv ?? 5) - dt; if (this._sv < 0) { this._sv = 5; this.salva(); }
    }
    if (this.tHit > 8 && !(this.sangra?.n > 0.05) && this.hp < this.hpMax && (v.fome > 0.15 || !jogando)) { const q = this.hpMax * dt * (this.anim.deitar > 0.7 ? 0.040 : 0.010) * suave(0.12, 0.5, v.calor); this.hp = Math.min(this.hpMax, this.hp + q); if (jogando) v.fome = Math.max(0, v.fome - q / this.hpMax * 0.12); this.m.uFerida.value = clamp(1.1 * (1 - this.hp / this.hpMax), 0, 1); }
  }
}
