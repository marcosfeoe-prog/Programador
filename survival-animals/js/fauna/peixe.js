// Mawsonia da fauna: cardume frouxo, foge de crocodilos que se aproximam depressa, cansa, vira carcaça e serve de alimento.
import { clamp, lerp, suave, amortece, anguloCurto } from '../nucleo/util.js';
import { alturaEm, marEm } from '../mundo/relevo.js';
import { AnimadorPeixe } from './peixe_anim.js';
import { passo as sangra } from '../jogo/sangue.js';

let serie = 0;
export class Peixe {
  constructor(f, modelo, p) {
    this.tipo = 'peixe'; this.id = 'p' + ++serie; this.f = f; this.m = modelo; this.anim = new AnimadorPeixe(modelo); this.S = modelo.escala; this.especie = modelo.id; this.nome = modelo.cfg.nome; this.comprimento = modelo.cfg.comprimento * this.S; this.k = this.comprimento / 2.5; this.hpMax = Math.round(modelo.cfg.vida * this.S * this.S); this.cardume = null; this.massa = modelo.cfg.massa * (modelo.cfg.cardume ? (this.comprimento / 0.6) ** 1.6 : 1); this.grande = this.comprimento > 0.85;
    this.raso = -Math.max(0.55, 1.15 * Math.min(1, this.k * 1.4)); this.e = { x: p.x, y: -1.4, z: p.z, rumo: f.r() * 6.28, vel: 0.5, giro: 0, vx: 0, vz: 0, vy: 0, nadar: 1, submerso: 1, morto: 0, debate: 0 }; this.nasce(p);
  }
  nasce(p) { Object.assign(this.e, { x: p.x, y: Math.min(-0.9, alturaEm(p.x, p.z) * 0.5), z: p.z, vel: 0.4, vy: 0, morto: 0, debate: 0 }); this.hp = this.hpMax; this.vivo = true; this.carne = this.carneMax = this.m.cfg.carne + (this.m.cfg.cardume && this.grande ? 1 : 0); this.folego = 1; this.medo = 0; this.naBoca = null; this.sangra = null; this.m.kCarne = 1; this.anim.reposiciona(); this.alvo = null; this.tAlvo = 0; this.tMorto = 0; this.fora = false; this.corpo = this.f.nav.corpoEm(p.x, p.z); this.mar = marEm(p.x, p.z) > 0.5; this.fundoY = 0.45 + this.f.r() * 0.2; this.m.uFerida.value = 0; this.m.raiz.scale.setScalar(this.S); this.preso = null; }
  /** próximo destino: poço do mesmo corpo d'água ou ponto do mar */
  poco(o) { const n = this.f.nav; return this.mar ? n.mar(this.f.r, { x: o.x, z: o.z, r: o.r }) : n.fundo(this.f.r, o); }
  get alturaCorpo() { return 0.42 * this.k; }
  pontos(o) { const T = this.anim.tresPontos, S = Math.max(this.k, 0.3); o.length = 0; o.push([T.cabeca, 0.30 * S, 1.25], [T.meio, 0.38 * S, 1], [T.caudaMeio, 0.30 * S, 0.8]); return o; }
  fere(d, de, lado) { if (!this.vivo) return; this.hp -= d; this.anim.impacto(lado, 1); this.medo = 6; this.fugeDe = de; this.folego = Math.max(this.folego, 0.35); this.m.uFerida.value = clamp(1 - this.hp / this.hpMax, 0, 1); if (this.hp <= 0) { this.vivo = false; this.hp = 0; this.tMorto = 0; } }
  get espessura() { return 0.17 * this.comprimento; }
  come() { if (this.vivo || this.carne <= 0) return 0; this.carne--; this.m.kCarne = 0.62 + 0.38 * this.carne / this.carneMax; if (this.carne <= 0) this.fora = true; return 1; }

  atualiza(dt, anima) {
    const e = this.e, c = this.m.cfg, f = this.f;
    if (!this.vivo) { // carcaça: corpo mole que boia, afunda em terra e pode ser carregado
      this.tMorto += dt; e.morto = 1; if (!this.anim.mole) this.anim.desossa(e); this.anim.mole.passo(dt, e, alturaEm); if (this.tMorto > (this.cardume ? 60 : 120)) this.fora = true; return;
    }
    if (this.sangra && !sangra(this, dt, f)) return;
    // medo: o quanto o predador mais próximo ameaça (rápido = visto de longe; parado ou lento = quase despercebido)
    this._tm = (this._tm ?? f.r()) - dt; if (this._tm < 0) { this._tm = 0.22; let pior = 0, quem = null; for (const b of f.gigantes.length && this.mar ? [...f.crocs, ...f.gigantes] : f.crocs) { if (!b.vivo) continue; const q = b.e, d = Math.hypot(q.x - e.x, (q.y - e.y) * 1.3, q.z - e.z), v = Math.abs(q.vel), al = lerp(2.6, 8.5, suave(1.2, 4.2, v)) * clamp(0.35 + 0.65 * b.S, 0.45, 1.1), ap = clamp(((e.x - q.x) * q.vx + (e.z - q.z) * q.vz) / (d * Math.max(v, 0.3)), -1, 1), n = (1 - d / al) * (0.55 + 0.45 * ap); if (q.y > 0.1) continue; if (n > pior) { pior = n; quem = b; } } if (pior > 0.02) { this.medo = Math.max(this.medo, 2.2 + pior * 2); this.fugeDe = quem; } }
    this.medo = Math.max(0, this.medo - dt); const foge = this.medo > 0 && this.fugeDe; this.folego = clamp(this.folego + dt * (foge ? -0.30 : 0.10), 0, 1);
    if (this.cardume && this.medo > 1.2) for (const m of this.cardume.membros) if (m !== this && m.vivo && m.medo < 0.6 && Math.hypot(m.e.x - e.x, m.e.z - e.z) < 3.5) { m.medo = 1.1; m.fugeDe = this.fugeDe; } // o susto se espalha pelo cardume
    let alvoR, v;
    if (foge) { const q = this.fugeDe.e; let ax = e.x - q.x, az = e.z - q.z; const l = Math.hypot(ax, az) || 1; ax /= l; az /= l; alvoR = Math.atan2(ax, az) + lerp(0.35, 1.05, suave(5, 1.6, l)) * Math.sign(Math.sin(f.t * 4.4 + this.fundoY * 90)) * (0.6 + 0.4 * Math.sin(f.t * 7)); /* zigue-zague mais aberto quando o predador está colado */ v = this.folego > 0.05 ? c.foge * lerp(0.72, 1, this.folego) : c.cansado; }
    else if (this.cardume) { [alvoR, v] = this.#nadaJunto(c); } else { this.tAlvo -= dt; if (!this.alvo || this.tAlvo < 0 || Math.hypot(this.alvo.x - e.x, this.alvo.z - e.z) < 3) { this.alvo = this.poco({ x: e.x, z: e.z, r: 34, corpo: this.corpo }); this.tAlvo = 12 + f.r() * 16; this.pausaN = f.r() < 0.35 ? 3 + f.r() * 6 : 0; } this.pausaN = Math.max(0, (this.pausaN ?? 0) - dt); alvoR = this.alvo ? Math.atan2(this.alvo.x - e.x, this.alvo.z - e.z) : e.rumo; v = this.pausaN > 0 ? 0.08 : c.passeia * (0.8 + 0.4 * this.fundoY); }
    // desvia de águas rasas testando algumas direções à frente
    const olha = (this.cardume ? 1.2 : 2.2) + v * 0.9; let mR = alvoR, mN = -1e9; for (const da of [0, 0.45, -0.45, 0.95, -0.95, 1.6, -1.6, 2.5, -2.5]) { const r = alvoR + da, p = -alturaEm(e.x + Math.sin(r) * olha, e.z + Math.cos(r) * olha), p2 = -alturaEm(e.x + Math.sin(r) * olha * 0.5, e.z + Math.cos(r) * olha * 0.5), n = Math.min(p, p2, 2.4) * 2.2 - Math.abs(da) * 0.9 - Math.abs(anguloCurto(r - e.rumo)) * 0.15; if (n > mN) { mN = n; mR = r; } }
    const er = anguloCurto(mR - e.rumo), gm = (foge ? 3.4 : 0.9) * (this.cardume ? 1.7 : 1); e.giro = amortece(e.giro, clamp(er * 2.6, -gm, gm), foge ? 9 : 3, dt); e.rumo += e.giro * dt; e.vel = amortece(e.vel, v * lerp(1, 0.55, clamp(Math.abs(er) / 2, 0, 1)), foge ? 4.5 : 1.1, dt); e.debate = amortece(e.debate, this.anim.susto * 0.35, 6, dt);
    let nx = e.x + Math.sin(e.rumo) * e.vel * dt, nz = e.z + Math.cos(e.rumo) * e.vel * dt; if (alturaEm(nx, nz) > this.raso) { const gx = alturaEm(e.x + 1, e.z) - alturaEm(e.x - 1, e.z), gz = alturaEm(e.x, e.z + 1) - alturaEm(e.x, e.z - 1), l = Math.hypot(gx, gz) || 1; nx = e.x - gx / l * dt * 1.6; nz = e.z - gz / l * dt * 1.6; e.vel *= 1 - dt * 3; } e.vx = (nx - e.x) / dt; e.vz = (nz - e.z) / dt; e.x = nx; e.z = nz;
    const ch = alturaEm(e.x, e.z), topo = -Math.max(0.24, 0.62 * this.k), base = ch + Math.max(0.16, 0.58 * this.k), quer = foge ? lerp(base, topo, 0.35) : lerp(base, topo, this.fundoY + 0.12 * Math.sin(f.t * 0.13 + e.x * 0.02)); const yA = Math.min(topo, Math.max(base, quer)); const vy = clamp((yA - e.y) * 1.1, -1.3, 1.3); e.vy = amortece(e.vy, vy, 3, dt); e.y += e.vy * dt;
    if (anima) this.anim.atualiza(dt, e); else this.anim.pausado(e);
  }
  /** regras de cardume: manter-se perto, não encostar, seguir o mesmo rumo */
  #nadaJunto(c) {
    const e = this.e, g = this.cardume, f = this.f; if (!g.alvo || (g.t -= f.dt / g.membros.length) < 0 || Math.hypot(g.alvo.x - g.cx, g.alvo.z - g.cz) < 4) { g.alvo = this.poco({ x: g.cx ?? e.x, z: g.cz ?? e.z, r: 30, corpo: this.corpo }) ?? { x: e.x, z: e.z }; g.t = 14 + f.r() * 14; }
    let cx = 0, cz = 0, n = 0, hx = 0, hz = 0, sx = 0, sz = 0; for (const m of g.membros) { if (!m.vivo || m.fora) continue; const q = m.e; cx += q.x; cz += q.z; n++; hx += Math.sin(q.rumo); hz += Math.cos(q.rumo); if (m === this) continue; const dx = e.x - q.x, dz = e.z - q.z, d = Math.hypot(dx, dz, (e.y - q.y) * 1.5) || 0.01, R = 0.75 * (this.comprimento + m.comprimento); if (d < R) { sx += dx / d * (1 - d / R); sz += dz / d * (1 - d / R); } }
    n = Math.max(1, n); cx /= n; cz /= n; if (this === g.membros.find((m) => m.vivo && !m.fora)) { g.cx = cx; g.cz = cz; } const dA = Math.hypot(g.alvo.x - e.x, g.alvo.z - e.z) || 1, dC = Math.hypot(cx - e.x, cz - e.z), kc = clamp(dC / 2.4, 0, 1.6), x = (g.alvo.x - e.x) / dA * 0.7 + (cx - e.x) / (dC + 0.3) * kc + hx / n * 0.6 + sx * 2.2 + 0.35 * Math.sin(f.t * 0.7 + this.fundoY * 60), z = (g.alvo.z - e.z) / dA * 0.7 + (cz - e.z) / (dC + 0.3) * kc + hz / n * 0.6 + sz * 2.2 + 0.35 * Math.cos(f.t * 0.6 + this.fundoY * 40);
    return [Math.atan2(x, z), c.passeia * (0.75 + 0.55 * clamp(dC / 3, 0, 1.4))];
  }
}
