// O animal do jogador visto pela fauna: vida, dano, alimentação e derrota.
import { MODELOS } from '../config.js';
import { clamp } from '../nucleo/util.js';
import { pontosCroc } from '../fauna/crocodilo.js';

export class Jogador {
  constructor(jogo) { this.j = jogo; this.tipo = 'croc'; this.id = 'jogador'; this.jogador = true; this.nome = 'Você'; this.vivo = true; this.submisso = 0; this.grupo = null; this.dominante = false; this.tHit = 99; this.eventos = {}; this.combate = 0; this.trocou(); }
  get e() { return this.j.ctl.e; } get anim() { return this.j.anim; } get m() { return this.j.modelo; } get S() { return this.m.escala; } get especie() { return this.m.id; } get dano() { return this.m.cfg.dano; }
  trocou() { const f = this.hpMax ? this.hp / this.hpMax : 1; this.hpMax = MODELOS[this.m.id].vida; this.hp = Math.max(1, Math.round(this.hpMax * f)); this.m.uFerida.value = clamp(1 - f, 0, 1); }
  pontos(o) { return pontosCroc(this.anim.tresPontos, this.S, o); }
  restaura() { this.vivo = true; this.hp = this.hpMax; this.tHit = 99; this.combate = 0; this.submisso = 0; this.m.uFerida.value = 0; this.e.morto = 0; }
  fere(d, de, lado) { if (!this.vivo || this.imune) return; this.hp = Math.max(0, this.hp - d); this.tHit = 0; this.combate = 8; this.agressor = de; this.anim.impacto(lado, clamp(d / 45, 0.4, 1)); this.anim.ocioso = 0; this.m.uFerida.value = clamp(1.1 * (1 - this.hp / this.hpMax), 0, 1); this.eventos.ferido?.(d, de); if (this.hp <= 0) { this.vivo = false; this.eventos.derrota?.(de); } }
  alimenta(p) { const h = this.hp; this.hp = Math.min(this.hpMax, this.hp + this.hpMax * (p.m.cfg.valor ?? 0.12)); this.eventos.comeu?.(p, this.hp - h); }
  vitima(b) { this.combate = 8; if (b.tipo === 'croc') this.ultimo = b; }
  ameacado() { this.combate = Math.max(this.combate, 4); }
  atualiza(dt) { this.tHit += dt; this.combate = Math.max(0, this.combate - dt); if (this.vivo && this.tHit > 8 && this.hp < this.hpMax) { this.hp = Math.min(this.hpMax, this.hp + this.hpMax * dt * (this.anim.deitar > 0.7 ? 0.045 : 0.012)); this.m.uFerida.value = clamp(1.1 * (1 - this.hp / this.hpMax), 0, 1); } }
}
