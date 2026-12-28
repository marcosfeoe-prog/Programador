// Mawsonia da fauna: cardume frouxo, foge de crocodilos que se aproximam depressa, cansa, vira carcaça e serve de alimento.
import { clamp, lerp, suave, amortece, anguloCurto } from '../nucleo/util.js';
import { alturaEm } from '../mundo/relevo.js';
import { AnimadorPeixe } from './peixe_anim.js';

let serie = 0;
export class Peixe {
  constructor(f, modelo, p) {
    this.tipo = 'peixe'; this.id = 'p' + ++serie; this.f = f; this.m = modelo; this.anim = new AnimadorPeixe(modelo); this.S = modelo.escala; this.nome = 'Mawsonia'; this.hpMax = Math.round(modelo.cfg.vida * this.S); this.e = { x: p.x, y: -1.4, z: p.z, rumo: f.r() * 6.28, vel: 0.5, giro: 0, vx: 0, vz: 0, vy: 0, nadar: 1, submerso: 1, morto: 0, debate: 0 }; this.nasce(p);
  }
  nasce(p) { Object.assign(this.e, { x: p.x, y: Math.min(-0.9, alturaEm(p.x, p.z) * 0.5), z: p.z, vel: 0.4, vy: 0, morto: 0, debate: 0 }); this.hp = this.hpMax; this.vivo = true; this.carne = this.carneMax = this.m.cfg.carne; this.folego = 1; this.medo = 0; this.alvo = null; this.tAlvo = 0; this.tMorto = 0; this.fora = false; this.corpo = this.f.nav.corpoEm(p.x, p.z); this.fundoY = 0.45 + this.f.r() * 0.2; this.m.uFerida.value = 0; this.m.raiz.scale.setScalar(this.S); this.preso = null; }
  get alturaCorpo() { return 0.42 * this.S; }
  pontos(o) { const T = this.anim.tresPontos, S = this.S; o.length = 0; o.push([T.cabeca, 0.30 * S, 1.25], [T.meio, 0.38 * S, 1], [T.caudaMeio, 0.30 * S, 0.8]); return o; }
  fere(d, de, lado) { if (!this.vivo) return; this.hp -= d; this.anim.impacto(lado, 1); this.medo = 6; this.fugeDe = de; this.folego = Math.max(this.folego, 0.35); this.m.uFerida.value = clamp(1 - this.hp / this.hpMax, 0, 1); if (this.hp <= 0) { this.vivo = false; this.hp = 0; this.tMorto = 0; } }
  come() { if (this.vivo || this.carne <= 0) return 0; this.carne--; if (this.carne <= 0) this.fora = true; return 1; }

  atualiza(dt, anima) {
    const e = this.e, c = this.m.cfg, f = this.f;
    if (!this.vivo) { // carcaça: vira e sobe devagar até perto da superfície
      this.tMorto += dt; e.morto = 1; e.debate = Math.max(0, 1 - this.tMorto * 1.4); e.vel = amortece(e.vel, 0, 0.9, dt); e.giro = 0; const y = -0.30 + 0.03 * Math.sin(f.t * 0.9 + e.x); e.vy = clamp((y - e.y) * 0.5, -0.3, 0.32); e.y += e.vy * dt; e.x += Math.sin(e.rumo) * e.vel * dt; e.z += Math.cos(e.rumo) * e.vel * dt; const k = 0.55 + 0.45 * this.carne / this.carneMax; this.m.raiz.scale.setScalar(this.S * k); if (this.tMorto > 95) this.fora = true; if (anima) this.anim.atualiza(dt, e); else this.anim.pausado(e); return;
    }
    // medo: o quanto o predador mais próximo ameaça (rápido = visto de longe; parado ou lento = quase despercebido)
    this._tm = (this._tm ?? f.r()) - dt; if (this._tm < 0) { this._tm = 0.22; let pior = 0, quem = null; for (const b of f.crocs) { if (!b.vivo) continue; const q = b.e, d = Math.hypot(q.x - e.x, (q.y - e.y) * 1.3, q.z - e.z), v = Math.abs(q.vel), al = lerp(2.6, 8.5, suave(1.2, 4.2, v)), ap = clamp(((e.x - q.x) * q.vx + (e.z - q.z) * q.vz) / (d * Math.max(v, 0.3)), -1, 1), n = (1 - d / al) * (0.55 + 0.45 * ap); if (q.y > 0.1) continue; if (n > pior) { pior = n; quem = b; } } if (pior > 0.02) { this.medo = Math.max(this.medo, 2.2 + pior * 2); this.fugeDe = quem; } }
    this.medo = Math.max(0, this.medo - dt); const foge = this.medo > 0 && this.fugeDe; this.folego = clamp(this.folego + dt * (foge ? -0.30 : 0.10), 0, 1);
    let alvoR, v;
    if (foge) { const q = this.fugeDe.e; let ax = e.x - q.x, az = e.z - q.z; const l = Math.hypot(ax, az) || 1; ax /= l; az /= l; alvoR = Math.atan2(ax, az) + 0.5 * Math.sin(f.t * 3.1 + e.z); v = this.folego > 0.05 ? c.foge * lerp(0.72, 1, this.folego) : c.cansado; }
    else { this.tAlvo -= dt; if (!this.alvo || this.tAlvo < 0 || Math.hypot(this.alvo.x - e.x, this.alvo.z - e.z) < 3) { this.alvo = f.nav.fundo(f.r, { x: e.x, z: e.z, r: 34, corpo: this.corpo }); this.tAlvo = 12 + f.r() * 16; this.pausaN = f.r() < 0.35 ? 3 + f.r() * 6 : 0; } this.pausaN = Math.max(0, (this.pausaN ?? 0) - dt); alvoR = this.alvo ? Math.atan2(this.alvo.x - e.x, this.alvo.z - e.z) : e.rumo; v = this.pausaN > 0 ? 0.08 : c.passeia * (0.8 + 0.4 * this.fundoY); }
    // desvia de águas rasas testando algumas direções à frente
    const olha = 2.2 + v * 0.9; let mR = alvoR, mN = -1e9; for (const da of [0, 0.45, -0.45, 0.95, -0.95, 1.6, -1.6, 2.5, -2.5]) { const r = alvoR + da, p = -alturaEm(e.x + Math.sin(r) * olha, e.z + Math.cos(r) * olha), p2 = -alturaEm(e.x + Math.sin(r) * olha * 0.5, e.z + Math.cos(r) * olha * 0.5), n = Math.min(p, p2, 2.4) * 2.2 - Math.abs(da) * 0.9 - Math.abs(anguloCurto(r - e.rumo)) * 0.15; if (n > mN) { mN = n; mR = r; } }
    const er = anguloCurto(mR - e.rumo), gm = foge ? 3.4 : 0.9; e.giro = amortece(e.giro, clamp(er * 2.6, -gm, gm), foge ? 9 : 3, dt); e.rumo += e.giro * dt; e.vel = amortece(e.vel, v * lerp(1, 0.55, clamp(Math.abs(er) / 2, 0, 1)), foge ? 4.5 : 1.1, dt); e.debate = amortece(e.debate, this.anim.susto * 0.35, 6, dt);
    let nx = e.x + Math.sin(e.rumo) * e.vel * dt, nz = e.z + Math.cos(e.rumo) * e.vel * dt; if (alturaEm(nx, nz) > -1.15) { const gx = alturaEm(e.x + 1, e.z) - alturaEm(e.x - 1, e.z), gz = alturaEm(e.x, e.z + 1) - alturaEm(e.x, e.z - 1), l = Math.hypot(gx, gz) || 1; nx = e.x - gx / l * dt * 1.6; nz = e.z - gz / l * dt * 1.6; e.vel *= 1 - dt * 3; } e.vx = (nx - e.x) / dt; e.vz = (nz - e.z) / dt; e.x = nx; e.z = nz;
    const ch = alturaEm(e.x, e.z), topo = -0.62 * this.S, base = ch + 0.58 * this.S, quer = foge ? lerp(base, topo, 0.35) : lerp(base, topo, this.fundoY + 0.12 * Math.sin(f.t * 0.13 + e.x * 0.02)); const yA = Math.min(topo, Math.max(base, quer)); const vy = clamp((yA - e.y) * 1.1, -1.3, 1.3); e.vy = amortece(e.vy, vy, 3, dt); e.y += e.vy * dt;
    if (anima) this.anim.atualiza(dt, e); else this.anim.pausado(e);
  }
}
