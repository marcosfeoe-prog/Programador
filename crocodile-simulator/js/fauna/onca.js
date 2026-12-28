// Onça-pintada da fauna: patrulha a mata, descansa à sombra, bebe, espreita e caça presas pequenas e médias.
// É furtiva (some na vegetação, agacha, espera a presa olhar para outro lado), ágil (corre, salta, recua) e prudente
// (não enfrenta crocodilo grande nem filhote bem guardado). Mordida = 30 de dano; pulo com garra = 20, sempre.
import { clamp, lerp, suave, amortece, anguloCurto } from '../nucleo/util.js';
import { alturaEm, mataEm } from '../mundo/relevo.js';
import { colide } from '../mundo/colisao.js';
import { LIMITE } from '../config.js';
import { AnimadorOnca } from './onca_anim.js';

export const ROTULO_ONCA = { ronda: 'rondando', descansa: 'descansando', espreita: 'espreitando', ataca: 'dando o bote', luta: 'lutando', persegue: 'perseguindo', come: 'comendo', ameaca: 'ameaçando', recua: 'recuando', bebe: 'bebendo água', morta: '' };
const BRAVA = ['ataca', 'luta', 'persegue', 'ameaca'], emp = { x: 0, z: 0 }; let serie = 0;

export class Onca {
  constructor(f, modelo, lar) {
    this.tipo = 'onca'; this.especie = 'onca'; this.id = 'o' + ++serie; this.f = f; this.m = modelo; this.anim = new AnimadorOnca(modelo); const c = (this.c = modelo.cfg); this.nome = c.nome; this.S = modelo.escala; this.sexo = this.S > 0.98 ? 'M' : 'F'; this.comprimento = c.comprimento * this.S; this.corpo = 0.62 * this.S; this.fase = 4; this.jeito = ''; this.grupo = null; this.dominante = this.alfa = false; this.massa = c.massa; this.hpMax = Math.round(c.vida * this.S); this.dano = c.mordida; this.danoFixo = true; this.lar = lar; this._pt = [];
    this.e = { x: lar.x, y: 0, z: lar.z, rumo: f.r() * 6.28, vel: 0, giro: 0, vx: 0, vz: 0, nadar: 0, submerso: 0, agacha: 0, deita: 0, dorme: 0, lambe: 0, ameaca: 0, come: 0, bebe: 0, prep: 0, voo: 0, olha: null, morto: 0 };
    this.anim.eventos = { mordida: () => this.#morde(), pedaco: () => this.#pedaco(), esturro: () => f.som('esturro', this) }; this.nasce(lar.x, lar.z);
  }
  get faseNome() { return this.S > 0.98 ? 'Macho' : 'Fêmea'; }
  nasce(x, z) { const e = this.e; Object.assign(e, { x, z, y: alturaEm(x, z), vel: 0, giro: 0, vx: 0, vz: 0, nadar: 0, submerso: 0, voo: 0, prep: 0, morto: 0, deita: 0, dorme: 0, come: 0, ameaca: 0 }); this.vivo = true; this.fora = false; this.hp = this.hpMax; this.carne = this.carneMax = this.c.carne; this.fome = 0.35 + this.f.r() * 0.4; this.cansaco = this.f.r() * 0.6; this.sede = this.f.r() * 0.7; this.submisso = 0; this.naBoca = null; this.sangra = null; this.alvo = null; this.evitar = new Map(); this.tEst = 20 + this.f.r() * 70; this.furtiva = 0.5; this.tD = 0; this.tP = this.f.r() * 0.4; this.tMord = 0; this.tPulo = 0; this.salto = null; this.tMorto = 0; this.m.uFerida.value = 0; this.m.kCarne = 1; this.volta = undefined; this.anim.reposiciona(); this.muda('ronda'); this.tE = -this.f.r() * 6; }
  muda(s, alvo = null) { this.estado = s; this.alvo = alvo; this.tE = 0; this.rota = null; this.meta = null; this.parada = 0; if (s !== 'ataca') this.e.prep = 0; if (s !== 'come') this.e.come = 0; if (s !== 'bebe') this.e.bebe = 0; if (s !== 'descansa') { this.e.deita = this.e.dorme = this.e.lambe = 0; } }
  distancia(b) { return Math.hypot(b.e.x - this.e.x, b.e.z - this.e.z); }
  pontos(o) { const T = this.anim.tresPontos, S = this.S; o.length = 0; o.push([T.cabeca, 0.17 * S, 1.3], [T.peito, 0.24 * S, 1.1], [T.meio, 0.24 * S, 1], [T.quadril, 0.23 * S, 0.9], [T.focinho, 0.09 * S, 1.2]); for (const p of this.anim.pernas) o.push([p, 0.10 * S, 0.7]); return o; }
  get mob() { return false; }
  /** força relativa, como nos crocodilos */
  rel(b) { return (this.hp * 34) / Math.max(1, b.hp * b.dano); }
  come() { if (this.vivo || this.carne <= 0) return 0; this.tMorto = Math.min(this.tMorto, 100); this.carne--; this.m.kCarne = 0.86 + 0.14 * this.carne / this.carneMax; this.m.uFerida.value = 0.85; if (this.carne <= 0) this.fora = true; return 1; }
  foge(de, sub = 20) { this.submisso = sub; this.muda('recua', de); }

  fere(d, de, lado = 1) {
    if (!this.vivo) return; const f = this.f; this.hp -= d; this.anim.impacto(lado, clamp(d / 40, 0.4, 1)); this.m.uFerida.value = clamp(1.05 * (1 - this.hp / this.hpMax), 0, 1); this.agressor = de; this.e.deita = this.e.dorme = 0;
    if (this.hp <= 0) { this.hp = 0; this.vivo = false; this.salto = null; this.e.voo = 0; this.tMorto = 0; this.estado = 'morta'; const dx = this.e.x - (de?.e.x ?? 0), dz = this.e.z - (de?.e.z ?? 0), l = Math.hypot(dx, dz) || 1; this.anim.desossa(this.e, alturaEm, { x: dx / l, z: dz / l, f: 1.2, lado }); f.eventos.oncaAbatida?.(this, de); return; }
    if (this.salto) return; if (de && (this.hp < this.hpMax * 0.45 || this.rel(de) < 0.55 || de.comprimento > 3.4)) { f.som('rosna', this); this.foge(de, 26); } else if (de && this.estado !== 'luta') this.muda('luta', de);
  }

  // ---------------------------------------------------------------- percepção
  /** há guarda por perto da presa? (crocodilo grande vivo a poucos metros) */
  #guardada(b) { for (const c of this.f.crocs) if (c !== b && c.vivo && !c.imune && c.comprimento > 2.7 && Math.hypot(c.e.x - b.e.x, c.e.z - b.e.z) < 5 + c.comprimento) return c; return null; }
  #presa() {
    const f = this.f, e = this.e; let m = null; const testa = (b, n) => { if (!m || n < m.n) m = { b, n }; }, esc = f.escuro > 0.5 ? 1.15 : 1, faminta = this.fome > 0.85;
    for (const c of f.crocs) {
      if (!c.vivo || c.imune || c.naBoca || c.comprimento > 2.75 || c.comprimento < 0.4 || (this.evitar.get(c.id) ?? 0) > f.t) continue; const d = this.distancia(c); if (d > 38 * esc * (c.jogador ? 1 - 0.55 * c.escondido : 1)) continue; const h = alturaEm(c.e.x, c.e.z); if (h < -0.45 || c.e.submerso > 0.5) continue; const g = this.#guardada(c); if (g && !(faminta && c.distancia?.(g) > 7)) continue;
      testa(c, d + Math.abs(c.comprimento - 1.5) * 6 + (h < 0 ? 8 : 0) + (g ? 25 : 0));
    }
    if (this.fome > 0.4) for (const b of f.miudos.bichos) { if (b.fora || !b.vivo || b.naBoca || alturaEm(b.e.x, b.e.z) < -0.35) continue; const d = this.distancia(b); if (d < 22) testa(b, d + (b.tp === 'garca' ? 8 : 16)); } return m?.b ?? null;
  }
  #carcaca() { let m = null; for (const p of this.f.presas) { if (p.vivo || p.fora || !(p.carne > 0) || p === this || alturaEm(p.e.x, p.e.z) < -0.3) continue; const d = this.distancia(p); if (d < 30 && (!m || d < m.d) && !this.#perigo(p.e.x, p.e.z, 7)) m = { p, d }; } return m?.p ?? null; }
  /** crocodilo grande demais por perto deste ponto */
  #perigo(x, z, R) { let m = null; for (const c of this.f.crocs) { if (!c.vivo || c.imune || c.comprimento < 2.9) continue; const d = Math.hypot(c.e.x - x, c.e.z - z) - c.comprimento * 0.4; if (d < R && (!m || d < m.d)) m = { c, d }; } return m?.c ?? null; }
  /** a presa está olhando na direção dela? */
  #vista(b, d) { const a = Math.abs(anguloCurto(Math.atan2(this.e.x - b.e.x, this.e.z - b.e.z) - (b.e.rumo ?? 0))); return a < 0.95 && d < 13 * (1 - 0.45 * this.furtiva); }

  // ---------------------------------------------------------------- decisões
  #decide() {
    const f = this.f, e = this.e, s = this.estado, noite = f.escuro > 0.5, h = f.hora ?? 12, sesta = h > 10.5 && h < 15.5; if (this.submisso > 0 || this.salto) return; const per = this.#perigo(e.x, e.z, s === 'come' || s === 'descansa' ? 3.6 : 4.6);
    if (per && !['recua', 'ataca'].includes(s) && this.alvo !== per) { if (s !== 'ameaca' && !(this._am > f.t)) { this._am = f.t + 25; f.som('rosna', this); this.muda('ameaca', per); } else if (s !== 'ameaca') this.foge(per, 8); return; }
    if (['espreita', 'ataca', 'luta', 'persegue', 'come', 'ameaca', 'recua'].includes(s)) return;
    if (this.fome > 0.3) { const k = this.#carcaca(); if (k && this.fome > 0.45) return this.muda('come', k); } const caca = this.fome > (noite ? 0.42 : 0.55);
    if (caca) { const p = this.#presa(); if (p && (s !== 'descansa' || this.fome > 0.7)) return this.muda('espreita', p); }
    if (s === 'descansa') { if (this.cansaco <= 0.02 || (!sesta && this.fome > 0.7 && this.tE > 15) || this.tE > this.tDesc) { this.cansaco = Math.min(this.cansaco, 0.1); this.muda('ronda'); } return; }
    if (this.sede > 0.9 && s === 'ronda') { const p = f.nav.praia(e.x, e.z, 70, f.r, null); if (p && !this.#perigo(p.x, p.z, 9)) { this.muda('bebe'); this.meta = { x: p.x, z: p.z, ax: p.ax, az: p.az }; return; } this.sede = 0.6; }
    if (this.cansaco > (sesta ? 0.35 : noite ? 0.95 : 0.75) && s === 'ronda') { const p = this.#sombra(); if (p) { this.muda('descansa'); this.meta = p; this.tDesc = 45 + f.r() * 70; this.jeitoD = f.r(); this.anim.ladoD = f.r() < 0.5 ? 1 : -1; } }
  }
  /** lugar para dormir: seco, plano, na mata e longe da margem */
  #sombra() { const r = this.f.r, e = this.e; let m = null; for (let i = 0; i < 16; i++) { const a = r() * 6.28, d = r() * 22, x = e.x + Math.cos(a) * d, z = e.z + Math.sin(a) * d, h = alturaEm(x, z); if (h < 0.7 || Math.abs(x) > LIMITE - 4 || Math.abs(z) > LIMITE - 4 || colide(x, z, 1.1, h, h + 0.8, emp)) continue; const inc = Math.abs(alturaEm(x + 0.8, z) - alturaEm(x - 0.8, z)) + Math.abs(alturaEm(x, z + 0.8) - alturaEm(x, z - 0.8)); if (inc > 0.45) continue; const n = mataEm(x, z) * 10 - d * 0.2; if (!m || n > m.n) m = { x, z, n }; } return m; }

  // ---------------------------------------------------------------- movimento
  #vai(x, z, v, dt) { // segue uma trilha por terra, contornando água funda e dando preferência à mata
    const e = this.e, f = this.f, d = Math.hypot(x - e.x, z - e.z); if (!this.rota || Math.hypot(this.rx - x, this.rz - z) > 4 || (this.tRota -= dt) < 0) { this.rx = x; this.rz = z; this.tRota = 6 + f.r() * 3; if (d < 14 && f.nav.seco(e.x, e.z, x, z)) this.rota = [{ x, z }]; else if (f.podeRota()) this.rota = f.nav.rota(e.x, e.z, x, z, 'onca') ?? [{ x, z }]; else this.rota ??= [{ x, z }]; }
    while (this.rota.length > 1 && Math.hypot(this.rota[0].x - e.x, this.rota[0].z - e.z) < 1.8) this.rota.shift(); const p = this.rota[0] ?? { x, z }; this.quer = v; this.rumoA = Math.atan2(p.x - e.x, p.z - e.z); return d;
  }
  #move(dt) {
    const e = this.e, S = this.S; if (this.salto) { // no ar: trajetória balística até onde a presa vai estar
      const s = this.salto, u = Math.min(1, (s.t += dt) / s.T); e.voo = Math.max(0.001, u); e.x = lerp(s.x0, s.x1, u); e.z = lerp(s.z0, s.z1, u); e.y = lerp(s.y0, Math.max(alturaEm(e.x, e.z), -0.3), u) + 4 * u * (1 - u) * s.alto; e.vx = (s.x1 - s.x0) / s.T; e.vz = (s.z1 - s.z0) / s.T; e.vel = s.v; e.giro = 0; const q = colide(e.x, e.z, 0.3 * S, e.y, e.y + 0.6, emp); if (q) { s.x1 += q.x; s.z1 += q.z; e.x += q.x; e.z += q.z; } if (!s.bateu && u > 0.55) this.#garra(); if (u >= 1) { this.salto = null; e.voo = 0; e.vel = Math.min(3.2, s.v * 0.4); this.f.som('pisa', this); } return; }
    const er = anguloCurto((this.rumoA ?? e.rumo) - e.rumo), gm = lerp(2.6, 3.8, suave(2, 7, Math.abs(e.vel))), alvoV = (this.quer ?? 0) * (Math.abs(er) > 1.3 ? 0.35 : Math.abs(er) > 0.6 ? 0.7 : 1) * (e.nadar ? 0.25 : 1); e.giro = amortece(e.giro, clamp(er * 4.5, -gm, gm) * (this.quer > 0.05 || Math.abs(er) > 0.35 ? 1 : 0), 9, dt); e.rumo += e.giro * dt; const lim = alvoV > e.vel ? 9 : 12; e.vel += clamp(alvoV - e.vel, -lim * dt, lim * dt); let v = e.vel; const h0 = alturaEm(e.x, e.z), fundo = h0 < -0.52 * S; if (fundo) v = Math.min(v, this.c.nada);
    let nx = e.x + Math.sin(e.rumo) * v * dt, nz = e.z + Math.cos(e.rumo) * v * dt; const h = alturaEm(nx, nz), sub = (h - h0) / Math.max(1e-3, Math.abs(v) * dt); if (h > 0.2 && sub > 1.3) { nx = lerp(e.x, nx, 0.35); nz = lerp(e.z, nz, 0.35); } const q = colide(nx, nz, 0.27 * S, h, h + 0.7, emp); if (q) { nx += q.x; nz += q.z; const l = Math.hypot(q.x, q.z); if (l > 0.004 && this.quer > 0.2) { this.presaT = (this.presaT ?? 0) + dt; if (this.presaT > 0.8) { this.rota = null; this.presaT = 0; this.desvio = this.f.t + 0.9; this.ladoD = this.f.r() < 0.5 ? 1 : -1; } } } else this.presaT = 0; if (this.desvio > this.f.t) this.rumoA = (this.rumoA ?? e.rumo) + 1.2 * this.ladoD;
    nx = clamp(nx, -LIMITE, LIMITE); nz = clamp(nz, -LIMITE, LIMITE); e.vx = (nx - e.x) / dt; e.vz = (nz - e.z) / dt; e.x = nx; e.z = nz; e.nadar = fundo ? 1 : 0; e.submerso = fundo ? 0.35 : 0; e.y = amortece(e.y, fundo ? -0.60 * S : alturaEm(nx, nz), 16, dt);
  }

  // ---------------------------------------------------------------- ataques
  /** pulo com garra: agacha, mira onde a presa vai estar e salta */
  #salta(a) { const e = this.e, d = this.distancia(a), T = clamp(d / 8, 0.34, 0.66), px = a.e.x + (a.e.vx ?? 0) * T * 0.8, pz = a.e.z + (a.e.vz ?? 0) * T * 0.8, dx = px - e.x, dz = pz - e.z, l = Math.hypot(dx, dz) || 1, al = Math.max(0.2, l - 0.75 * this.S); this.salto = { t: 0, T, x0: e.x, z0: e.z, y0: e.y, x1: e.x + dx / l * al, z1: e.z + dz / l * al, alto: 0.32 + 0.10 * d, v: al / T, bateu: false, a }; e.rumo = Math.atan2(dx, dz); this.tPulo = this.f.t + 4.5 + this.f.r() * 2; this.f.som('rosna', this); }
  #atinge(a, alc, x, y, z) { let m = 9, q = null; for (const [p, r] of a.pontos(this._pt)) { const d = Math.hypot(p.x - x, (p.y - y) * 0.8, p.z - z) - r; if (d < m) { m = d; q = p; } } return m < alc ? { x: (q.x + x) / 2, y: (q.y + y) / 2, z: (q.z + z) / 2 } : null; }
  #garra() { const s = this.salto, a = s.a, G = this.anim.pGarra; if (!a?.vivo || a.imune) return; const q = this.#atinge(a, 0.62 * this.S, G.x, G.y, G.z) ?? this.#atinge(a, 0.5 * this.S, this.anim.tresPontos.focinho.x, this.anim.tresPontos.focinho.y, this.anim.tresPontos.focinho.z); if (!q) return; s.bateu = true; this.f.golpeOnca(this, a, this.c.garra, q, true); }
  #morde() { const a = this.alvo; if (!a?.vivo || a.imune || !this.vivo) return; const F = this.anim.tresPontos.focinho, q = this.#atinge(a, 0.34 * this.S, F.x, F.y, F.z); if (q) this.f.golpeOnca(this, a, this.c.mordida, q, false); else this.f.som('mordida', this); }
  #pedaco() { const p = this.alvo; if (this.estado !== 'come' || !p || p.vivo || p.fora) return; const F = this.anim.tresPontos.focinho, e = this.e, v = this.f.volumeEm(e.x, e.z); if (!p.come()) return; p.anim?.mole?.puxa(F.x, F.y, F.z, -Math.sin(e.rumo), 0.4, -Math.cos(e.rumo), 2.4); this.fome = Math.max(0, this.fome - 0.17); this.hp = Math.min(this.hpMax, this.hp + this.hpMax * 0.05); if (v) { this.f.j.part?.sangue(F.x, F.y, F.z, 8); this.f.j.audio.rasga?.(v * 0.5); } }

  // ---------------------------------------------------------------- laço
  atualiza(dt, anima) {
    const f = this.f, e = this.e, c = this.c, r = f.r, P = alturaEm; if (!this.vivo) { this.tMorto += dt; e.morto = 1; const M = this.anim.mole; if (M) M.passo(dt, e, P); if (this.tMorto > 240 || (this.tMorto > 120 && (this.dCam ?? 0) > 45)) this.fora = true; return; }
    this.tE += dt; this.submisso = Math.max(0, this.submisso - dt); this.fome = Math.min(1, this.fome + dt / 210); this.sede = Math.min(1, this.sede + dt / 420); this.cansaco = clamp(this.cansaco + dt * (this.estado === 'descansa' && e.deita ? -1 / 85 : 1 / 230), 0, 1); if (this.estado === 'descansa') this.hp = Math.min(this.hpMax, this.hp + this.hpMax * dt * 0.012); else if (!BRAVA.includes(this.estado)) this.hp = Math.min(this.hpMax, this.hp + this.hpMax * dt * 0.003); this.m.uFerida.value = clamp(1.05 * (1 - this.hp / this.hpMax), 0, 1); if (this.sangra) { this.hp -= this.sangra.d * dt; if ((this.sangra.t -= dt) <= 0) this.sangra = null; if (this.hp < 1) { this.hp = 1; const g = this.sangra; this.sangra = null; this.fere(2, g?.de, 1); return; } }
    if (!anima && this.fome > 0.85 && this.estado === 'ronda' && r() < dt * 0.02 && this.distancia(f.jogador) > 75) { this.fome = 0.2; this.cansaco = Math.max(this.cansaco, 0.8); } /* longe do jogador, a caça miúda do dia a dia é resumida */
    const mt = mataEm(e.x, e.z); this.furtiva = amortece(this.furtiva, clamp(0.12 + 0.42 * mt + 0.46 * (e.agacha ?? 0) + 0.2 * f.escuro - 0.7 * suave(1.6, 4.5, Math.abs(e.vel)) - (BRAVA.includes(this.estado) ? 0.6 : 0), 0, 1), 2, dt);
    if ((this.tP -= dt) < 0) { this.tP = 0.35 + r() * 0.15; this.#decide(); } if ((this.tEst -= dt) < 0) { this.tEst = 70 + r() * 110; if (this.estado === 'ronda' && (f.escuro > 0.4 || r() < 0.4)) { this.anim.esturra(); this.parada = 3.6; } }
    this.quer = 0; let ag = 0, am = 0, olha = null, a = this.alvo;
    switch (this.estado) {
      case 'ronda': {
        if (this.parada > 0) { this.parada -= dt; break; } if (!this.meta) { const q = this.fome > 0.4 && r() < 0.6 ? f.nav.praia(this.lar.x + (r() - 0.5) * 90, this.lar.z + (r() - 0.5) * 90, 80, r, null) : null; this.meta = q ? { x: q.x + (q.x - q.ax) * 0.9, z: q.z + (q.z - q.az) * 0.9 } : f.nav.mato(r, this.lar) ?? { x: this.lar.x, z: this.lar.z }; } /* com fome, ronda a mata que beira a água */ const d = this.#vai(this.meta.x, this.meta.z, f.escuro > 0.5 ? c.anda * 1.35 : c.anda, dt); if (d < 2.4 || this.tE > 70) { this.meta = null; this.tE = 0; this.parada = 1.5 + r() * 4; } break; }
      case 'descansa': { const m = this.meta; if (!m) { this.muda('ronda'); break; } const d = Math.hypot(m.x - e.x, m.z - e.z); if (!e.deita && d > 1.1 && this.tE < 30) { this.#vai(m.x, m.z, c.anda, dt); this.tDeita = 0; break; } this.tDeita = (this.tDeita ?? 0) + dt; e.deita = 1; const q = this.jeitoD ?? 0; e.lambe = q < 0.35 && this.tDeita > 5 && this.tDeita < 22 ? 1 : 0; e.dorme = this.tDeita > (q < 0.35 ? 27 : 9) && q < 0.85 ? 1 : 0; break; }
      case 'bebe': { const m = this.meta; if (!m || this.tE > 60) { this.sede = 0.4; this.muda('ronda'); break; } const x = lerp(m.x, m.ax, 0.62), z = lerp(m.z, m.az, 0.62), d = this.#vai(x, z, c.anda, dt); if (d < 0.8 || (P(e.x + Math.sin(e.rumo) * 0.9, e.z + Math.cos(e.rumo) * 0.9) < 0.0 && d < 6)) { this.quer = 0; this.rumoA = Math.atan2(m.ax - e.x, m.az - e.z); e.bebe = 1; this.tBebe = (this.tBebe ?? 0) + dt; if (this.tBebe > 7) { this.tBebe = 0; this.sede = 0; this.muda('ronda'); } } break; }
      case 'espreita': { // aproxima por trás, agachada; congela quando a presa olha para ela
        if (!a || !a.vivo || a.fora || a.naBoca || a.imune) { this.muda('ronda'); break; } const d = this.distancia(a), hA = P(a.e.x, a.e.z); olha = a.miudo ? a.e : a.anim.tresPontos.meio; if (hA < -0.6 || (a.e.submerso ?? 0) > 0.55 || this.tE > 55 || d > 46) { this.evitar.set(a.id, f.t + 35); this.muda('ronda'); break; } if (this.fome < 0.95 && !a.miudo && (this._tg = (this._tg ?? 0) - dt) < 0) { this._tg = 0.8; if (this.#guardada(a)) { this.evitar.set(a.id, f.t + 25); this.muda('ronda'); break; } }
        ag = d > 20 ? 0.35 : d > 11 ? 0.8 : 1; const vista = !a.miudo && this.#vista(a, d); if (vista && d > 4.5 && (this.gelo = (this.gelo ?? 0) + dt) < 3.2) { this.quer = 0; this.rumoA = Math.atan2(a.e.x - e.x, a.e.z - e.z); if (a.jogador && d < 24) f.eventos.oncaEspreita?.(this, d); break; } if (!vista) this.gelo = Math.max(0, (this.gelo ?? 0) - dt * 0.7);
        const R = clamp(d * 0.55, 2.2, 9), ra = a.e.rumo ?? 0, px = d > 6 ? a.e.x - Math.sin(ra) * R : a.e.x, pz = d > 6 ? a.e.z - Math.cos(ra) * R : a.e.z, foge = Math.abs(a.e.vel ?? 0) > 2.2 && d < 12; this.#vai(px, pz, d > 20 ? c.anda * 1.25 : d > 11 ? 0.95 : c.espreita, dt); if (a.jogador && d < 24) f.eventos.oncaEspreita?.(this, d); if (d < (a.miudo ? 3.4 : 5.4) && Math.abs(anguloCurto(Math.atan2(a.e.x - e.x, a.e.z - e.z) - e.rumo)) < 0.7) this.muda('ataca', a); else if (foge) this.muda('persegue', a); break; }
      case 'ataca': { if (!a?.vivo || a.imune) { if (!this.salto) this.muda(a && !a.vivo && !a.fora ? 'come' : 'ronda', a); break; } olha = a.miudo ? a.e : a.anim.tresPontos.meio; if (this.salto) break; if (!this.pulou) { ag = 1; e.prep = 1; this.rumoA = Math.atan2(a.e.x - e.x, a.e.z - e.z); if (this.tE > 0.42) { e.prep = 0; this.pulou = true; if (a.jogador) f.eventos.oncaAtaca?.(this); this.#salta(a); } } else { this.pulou = false; if (a.miudo) { if (this.distancia(a) < 1.6) this.#engole(a); else this.muda('ronda'); } else this.muda('luta', a); } break; }
      case 'persegue': { if (!a?.vivo || a.fora || a.imune || a.naBoca) { this.muda('ronda'); break; } const d = this.distancia(a); olha = a.miudo ? a.e : a.anim.tresPontos.meio; this.#vai(a.e.x + (a.e.vx ?? 0) * 0.4, a.e.z + (a.e.vz ?? 0) * 0.4, c.corre, dt); if (d < 5 && this.tPulo < f.t) { this.muda('ataca', a); this.tE = 0.25; break; } if (!a.miudo && d < 1.6) { this.muda('luta', a); break; } if (P(a.e.x, a.e.z) < -0.6 || this.tE > 6.5 || d > 30) { this.evitar.set(a.id, f.t + 40); this.muda('ronda'); this.parada = 3; } break; }
      case 'luta': am = this.#luta(dt, a); olha = a?.anim?.tresPontos.meio; break;
      case 'come': { if (!a || a.fora || a.vivo || a.naBoca || this.tE > 80 || this.fome < 0.04) { this.muda('ronda'); this.cansaco = Math.max(this.cansaco, 0.8); this.parada = 1.5; break; } let m = null; const F = this.anim.tresPontos.focinho; for (const [p, q] of a.pontos(this._pt)) { const d = Math.hypot(p.x - e.x, p.z - e.z) - q; if (!m || d < m.d) m = { p, d, q }; } const d = Math.hypot(m.p.x - e.x, m.p.z - e.z); if (!e.come && d > 1.05 * this.S + m.q * 0.6) this.#vai(m.p.x, m.p.z, d > 4 ? c.anda * 1.3 : 0.8, dt); else { this.rumoA = Math.atan2(m.p.x - e.x, m.p.z - e.z); e.come = 1; if (Math.hypot(m.p.x - F.x, m.p.z - F.z) > 1.3) e.come = d > 1.6 ? 0 : 1; } break; }
      case 'ameaca': { if (!a?.vivo) { this.muda('ronda'); break; } am = 1; ag = 0.45; this.rumoA = Math.atan2(a.e.x - e.x, a.e.z - e.z); olha = a.anim.tresPontos.meio; const d = this.distancia(a) - a.comprimento * 0.4; if (this.tE > 1.6 && d < 2.6 && this.rel(a) > 0.35 && r() < dt * 0.8) { this.muda('luta', a); break; } if (this.tE > 2.4 || d < 1.4) this.foge(a, 10); else if (d > 9) this.muda('ronda'); break; }
      case 'recua': { if (!this.meta) this.meta = f.nav.mato(r, { x: e.x + (a ? clamp(e.x - a.e.x, -1, 1) * 24 : 0), z: e.z + (a ? clamp(e.z - a.e.z, -1, 1) * 24 : 0), r: 26 }) ?? this.lar; const d = this.#vai(this.meta.x, this.meta.z, this.tE < 4 ? c.corre * 0.85 : c.trota, dt); if (d < 2.5 || this.tE > 11) { this.submisso = Math.min(this.submisso, 3); if (a) this.evitar.set(a.id, f.t + 60); this.muda('ronda'); this.parada = 2; } break; }
    }
    e.agacha = ag; e.ameaca = am; e.olha = olha; this.#move(dt); if (anima) this.anim.atualiza(dt, e, P); else { this.anim.pausado(e); this.#cego(dt); }
  }
  /** fora da tela não há quadro de animação para disparar os golpes */
  #cego(dt) { if (this._cm > 0 && (this._cm -= dt) <= 0) this.#morde(); if (e_come(this)) { this._cp = (this._cp ?? 0) + dt; if (this._cp > 3.5) { this._cp = 0; this.#pedaco(); } } }
  #bote() { if (this.anim.mordida()) { this.f.som('rosna', this); if (this.anim.reinicia) { this.anim.tM = -1; this._cm = 0.24; } } }
  #engole(a) { a.vivo = false; a.some(); this.fome = Math.max(0, this.fome - 0.10 - 0.04 * (a.massa ?? 1)); if (this.f.volumeEm(this.e.x, this.e.z)) this.f.j.audio.pega?.(this.f.volumeEm(this.e.x, this.e.z)); this.muda('ronda'); this.parada = 3; }
  /** combate: morde, esquiva para o lado, salta de novo; desiste se a presa alcança a água ou se chega um guarda */
  #luta(dt, a) {
    const f = this.f, e = this.e, c = this.c, r = f.r; if (!a?.vivo || a.fora || a.imune) { this.muda(a && !a.vivo && !a.fora && !a.jogador && a.carne > 0 ? 'come' : 'ronda', a); return 0; } const d = this.distancia(a), F = this.anim.tresPontos.focinho; let b = 9; for (const [p, q] of a.pontos(this._pt)) b = Math.min(b, Math.hypot(p.x - F.x, p.z - F.z) - q);
    if ((this._tg = (this._tg ?? 0) - dt) < 0) { this._tg = 0.5; const g = this.#guardada(a); if ((g && this.distancia(g) < 7 + g.comprimento * 0.4) || P_(a) < -0.7 || this.tE > 26) { this.evitar.set(a.id, f.t + 45); this.foge(g ?? a, 8); return 0; } }
    this.rumoA = Math.atan2(a.e.x - e.x, a.e.z - e.z); const er = Math.abs(anguloCurto(this.rumoA - e.rumo)); this.tMord -= dt; if (d > 2.7 && d < 5.6 && this.tPulo < f.t && er < 0.5) { this.muda('ataca', a); this.tE = 0.2; return 0; } if (d > 13) { this.muda('persegue', a); return 0; }
    if (this.esq > 0) { this.esq -= dt; this.rumoA += this.ladoE * 1.9; this.quer = 3.4; return 0.3; } if (b < 0.42 * this.S && er < 0.8 && this.tMord <= 0) { this.#bote(); this.tMord = 1.15 + r() * 0.5; this.depois = 0.55; } if (this.depois > 0 && (this.depois -= dt) <= 0 && r() < 0.6) { this.esq = 0.45 + r() * 0.35; this.ladoE = r() < 0.5 ? 1 : -1; } this.quer = b > 0.2 ? clamp(b * 2.6, 0.7, d > 4 ? c.corre * 0.8 : 4.2) : 0; return 0.45;
  }
}
const e_come = (o) => o.estado === 'come' && o.e.come, P_ = (a) => alturaEm(a.e.x, a.e.z);
