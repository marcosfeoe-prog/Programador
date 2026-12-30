// Família do jogador: o rugido chama uma fêmea, corte na época de acasalamento, par, ninho, filhotes e as ações que dependem do lugar
// (pegar, largar, dar comida, cortejar, fazer ninho). Tudo fica salvo por espécie.
import { clamp } from '../nucleo/util.js';
import { alturaEm } from '../mundo/relevo.js';
import { Ninhos } from '../fauna/ninho.js';

const T_CORTE = 11; // segundos perto do par
export class Familia {
  constructor(jogo, est, salva) { this.j = jogo; this.est = est; this.salva = salva; this.corte = null; this.obra = null; this.eventos = {}; this.t = 0; }
  get jog() { return this.j.jogador; } get f() { return this.j.fauna; }
  get membros() { return (this.jog.grupo?.membros ?? []).filter((c) => c.vivo); }
  get par() { return this.membros.find((c) => c.def.parceiro) ?? null; }
  get filhotes() { return this.membros.filter((c) => c.def.filho); }
  get ninho() { return this.f.ninhos?.L.find((n) => n.meu && n.est !== 'nasceu') ?? null; }
  temQuemAlimentar() { if (this.jog.fase < 3) return false; const e = this.jog.e, n = this.ninho; return (n && n.p < 1 && Math.hypot(n.e.x - e.x, n.e.z - e.z) < 90) || this.f.npcs.some((c) => c.vivo && c.fase < 2 && c.fome > 0.3 && this.f.amigos(c, this.jog) && c.distancia(this.jog) < 70); }

  // ---------------------------------------------------------------- guardar e recuperar
  guarda() { const v = this.jog.v; if (!this.ativa) return; const n = this.ninho, p = this.par; v.par = p ? Math.round(p.pts) : null; v.filhotes = this.filhotes.slice(0, 8).map((c) => Math.round(c.pts)); v.ninho = n ? { x: +n.e.x.toFixed(1), z: +n.e.z.toFixed(1), p: +n.p.toFixed(3) } : null; }
  /** começo de partida: o par e os filhotes esperam perto da margem */
  reune() {
    const v = this.jog.v, e = this.jog.e, esp = this.jog.especie, em = (k) => { const a = e.rumo + 1.9 + k * 0.9, d = 3.2 + this.jog.corpo * 1.6 + k * 0.5; return { x: e.x + Math.sin(a) * d, z: e.z + Math.cos(a) * d }; }; this.desfaz(); this.ativa = true; let k = 0;
    if (v.par != null) this.f.familiar({ esp, pts: Math.max(420, Math.min(799, v.par)), parceiro: true, sexo: 'F', ...em(k++) }); for (const p of v.filhotes ?? []) this.f.familiar({ esp, pts: p, filho: true, ...em(k++) });
    if (v.ninho && !this.f.ninhos.L.some((n) => n.meu)) this.f.ninhos.cria({ x: v.ninho.x, z: v.ninho.z, p: Math.min(v.ninho.p, 0.99), especie: esp, cfg: this.jog.m.cfg, meu: true }); if (this.jog.grupo) this.jog.grupo.ninho = this.ninho;
  }
  desfaz() { this.ativa = false; this.corte = null; this.obra = null; const f = this.f; for (const c of f.npcs.filter((c) => c.def.familia)) f.tira(c); for (const n of f.ninhos.L.filter((n) => n.meu)) f.ninhos.tira(n); }

  // ---------------------------------------------------------------- ação do momento
  /** o que o botão de contexto faz agora: { id, nome } ou null */
  acao() {
    const J = this.jog, f = this.f, B = J.boca; if (!J.vivo || !B || this.obra || J.anim.comendo) return null; const F = J.anim.pBoca;
    if (B.carga) { const n = f.ninhos.perto(F.x, F.z, 0.8 + 0.6 * J.corpo), c = this.#faminto(F, 2.2 + 1.2 * J.corpo); return n && n.p < 1 && (n.meu || n.especie === J.especie) ? { id: 'larga', nome: 'Pôr no ninho', n } : c ? { id: 'larga', nome: 'Dar ao filhote', c } : { id: 'larga', nome: 'Largar' }; }
    if (B.prato) return null; const c = f.comida(J); if (c && B.leva(c) && J.fase > 0) return { id: 'pega', nome: 'Pegar', b: c };
    { const n = this.#alheio(F); if (n) return { id: 'ovo', nome: n.sub ? 'Cavar e pegar ovo' : 'Roubar ovo', n }; }
    if (this.corte) return null; if (this.#podeCortejar()) { const p = this.candidato(12 + 2 * J.corpo); if (p) return { id: 'corte', nome: 'Cortejar', p }; }
    if (this.par && !this.ninho && J.fase >= 4 && this.#lugar()) return { id: 'ninho', nome: J.m.cfg.escava ? 'Escavar ninho' : 'Fazer ninho' }; return null;
  }
  #faminto(F, alc) { let m = null; for (const c of this.f.npcs) { if (!c.vivo || c.fase > 1 || c.especie !== this.jog.especie || c.boca.ocupada || (c.grupo && c.grupo.lider !== this.jog && c.alvo === this.jog)) continue; const d = Math.hypot(c.e.x - F.x, c.e.z - F.z); if (d < alc && (!m || d < m.d)) m = { c, d }; } return m?.c ?? null; }
  /** ninho de outra espécie ao alcance da boca */
  #alheio(F) { const n = this.f.ninhos.perto(F.x, F.z, 0.5 + 0.6 * this.jog.corpo); return n && !n.meu && n.est === 'aberto' && n.ovos > 0 && !(n.grupo && n.grupo.membros.some((c) => this.f.amigos(c, this.jog))) ? n : null; }
  /** o rugido do adulto chama uma fêmea em dia de acasalamento */
  chama() {
    const J = this.jog; if (J.fase < 4 || this.par || this.ninho || this.corte) return; if (!this.f.epoca) { if (!(this._av > this.f.t)) { this._av = this.f.t + 90; this.eventos.foraDeEpoca?.(); } return; } const c = this.f.chamaFemeas(J); this.vem = c; this.eventos.chamou?.(c, c ? c.distancia(J) : 0);
  }
  #podeCortejar() { return this.f.epoca && this.jog.fase >= 4 && !this.par && !this.ninho && this.jog.combate <= 0; }
  /** fêmea adulta da mesma espécie que aceita formar par */
  candidato(alc = 400) { let m = null; for (const c of this.f.npcs) { if (!c.vivo || c.gnome || c.dePessoa || c.pessoa || c.especie !== this.jog.especie || c.fase !== 4 || c.sexo !== 'F' || c.alfa || c.jeito === 'territorial' || c.def.filho || ['luta', 'fuga', 'ameaca'].includes(c.estado) || c.boca.ocupada) continue; const d = c.distancia(this.jog); if (d < alc && (!m || d < m.d)) m = { c, d }; } return m?.c ?? null; }
  #lugar() { const J = this.jog, e = J.e; if (e.nadar > 0.2 || Math.abs(e.vel) > 0.6) return false; const p = this.#frente(); return Ninhos.serve(p.x, p.z, 0.62 + J.m.cfg.comprimento * 0.075); }
  #frente() { const e = this.jog.e, d = this.jog.anim.centro + this.jog.anim.compPescoco + this.jog.m.cfg.comprimento * 0.20 * this.jog.S + 0.8; return { x: e.x + Math.sin(e.rumo) * d, z: e.z + Math.cos(e.rumo) * d }; }

  faz() {
    const a = this.acao(), J = this.jog, B = J.boca; if (!a) return null; if (a.id === 'pega') { if (B.pega(a.b)) { J.guarda = true; this.eventos.pegou?.(a.b); } }
    else if (a.id === 'larga') { const b = B.larga(0.5); if (!b) return null; if (a.n) a.n.recebe(b, J); else if (a.c) a.c.recebe(b, J); else this.eventos.largou?.(b); }
    else if (a.id === 'ovo') { this.obra = a.n.sub ? { t: 0, roubo: a.n } : null; if (!a.n.sub) this.#pegaOvo(a.n); }
    else if (a.id === 'corte') this.comecaCorte(a.p);
    else if (a.id === 'ninho') { this.obra = { t: 0, ...this.#frente(), dura: J.m.cfg.escava ? 6.4 : 4.2 }; this.eventos.obra?.(!!J.m.cfg.escava); } return a;
  }
  #pegaOvo(n) { const J = this.jog, o = this.f.ninhos.tiraOvo(n, J); if (o && J.boca.pega(o)) { J.guarda = true; this.eventos.roubou?.(n); } }
  comecaCorte(p) {
    const J = this.jog; if (this.corte || this.par || !J.vivo || p.corte) return; this.f.rede?.toma(p); { const c = p; this.vem = null; this.corte = { c, p: 0, longe: 0, rug: 2 }; J.emCorte = true; c.corte = { par: J, prox: 1.6 }; c.muda('corte', J); this.j.ctl.rugir(); this.eventos.corte?.(c); }
  }

  atualiza(dt) {
    const J = this.jog, f = this.f, e = J.e; if (!J.vivo) { this.#fimCorte(false); this.obra = null; return; } J.emCorte = !!this.corte;
    // presa pequena na boca: engole sozinha quando não há quem alimentar
    if (J.boca.carga && !J.boca.prato && !J.guarda) J.boca.come();
    const c = this.corte; if (c) { const d = c.c.distancia(J), R = 5 + 3.2 * J.corpo; if (!c.c.vivo || c.c.estado !== 'corte' || J.combate > 0) return this.#fimCorte(false); if (d < R * 1.7) { c.p += dt / T_CORTE; c.longe = 0; } else if ((c.longe += dt) > 8) return this.#fimCorte(false); if (c.p >= 1) this.#fimCorte(true); }
    const o = this.obra; if (o) { o.t += dt; J.anim.cava = 0.5; J.anim._dm = 0.16 * Math.sin(o.t * 5.2) * clamp(o.t, 0, 1); const T = J.anim.tresPontos; if (o.roubo && (!o.roubo.vivo || Math.hypot(o.roubo.e.x - J.anim.pBoca.x, o.roubo.e.z - J.anim.pBoca.z) > 4 + J.corpo)) { this.obra = null; return; } const ox = o.roubo ? o.roubo.e.x : o.x, oz = o.roubo ? o.roubo.e.z : o.z; if ((o.s = (o.s ?? 0) - dt) < 0) { o.s = 0.42; this.j.audio.cava?.(0.9); for (const p of [T.quadril, T.peito]) this.j.part?.lodo(p.x, alturaEm(p.x, p.z) + 0.05, p.z, 6); this.j.part?.lodo(ox, alturaEm(ox, oz) + 0.1, oz, 9); } if (o.roubo) { if (o.t > 5) { this.obra = null; this.#pegaOvo(o.roubo); } } else if (o.t > (o.dura ?? 4.2)) { this.obra = null; const n = f.ninhos.cria({ x: o.x, z: o.z, especie: J.especie, cfg: J.m.cfg, meu: true }); if (J.grupo) J.grupo.ninho = n; this.guarda(); this.salva(); this.eventos.ninho?.(n); } }
    if ((this.t -= dt) < 0) { this.t = 4; if (J.grupo) J.grupo.ninho = this.ninho; this.guarda(); }
  }
  #fimCorte(ok) {
    const c = this.corte; if (!c) return; this.corte = null; this.jog.emCorte = false; const p = c.c; p.corte = null; if (!ok) { if (p.vivo && p.estado === 'corte') p.muda('patrulha'); this.eventos.corteFim?.(false, p); return; }
    // o par passa a fazer parte do grupo do jogador
    const f = this.f, J = this.jog; if (p.def.viz) f._viz = null; p.def = { ...p.def, viz: false, familia: true, parceiro: true, t: p.def.t }; p.extra = true; p.jeito = ''; p.agress = Math.max(p.agress, 0.4); f.juntaAoJogador(p); this.guarda(); this.salva(); this.eventos.corteFim?.(true, p);
  }
  /** o que a seta deve mostrar quando há algo da família para fazer */
  rumo() { const J = this.jog, e = J.e, n = this.ninho; if (this.alarme > this.f.t && n) return { x: n.e.x, z: n.e.z, d: Math.hypot(n.e.x - e.x, n.e.z - e.z), nome: 'Ninho', titulo: 'Defenda o ninho' }; const fv = this.vem; if (fv) { if (fv.vivo && fv.chamada) return { x: fv.e.x, z: fv.e.z, d: fv.distancia(J), nome: 'Fêmea', titulo: 'Ela está vindo' }; this.vem = null; } if (J.boca.carga && J.fase > 2) { let m = null; for (const c of this.f.npcs) if (c.vivo && c.fase < 2 && this.f.amigos(c, J)) { const d = c.distancia(J); if (d < (c.def.filho ? 420 : 90) && (!m || d < m.d)) m = { x: c.e.x, z: c.e.z, d, nome: 'Filhote' }; } if (n && n.p < 1) { const d = Math.hypot(n.e.x - e.x, n.e.z - e.z); if (!m || d < m.d * 1.5) m = { x: n.e.x, z: n.e.z, d, nome: 'Ninho' }; } return m && { ...m, titulo: 'Levar comida' }; } return null; }
}
