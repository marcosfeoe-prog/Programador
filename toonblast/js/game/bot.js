// Inteligência dos bots: percepção (visão, audição, memória), decisões de equipe
// e mira humana, com atraso, erro e correção gradual.
import { DIFF, WEAPONS } from '../core/config.js';
import { angDiff, clamp, damp, hyp, pick, rand, sat, TAU } from '../core/util.js';

const IDEAL = { pop: 20, bubble: 11, boom: 6, zoom: 36, cherry: 13 };
export class Bot {
  constructor(a, diff) { this.a = a; this.setDiff(diff); this.reset(); this.th = rand(0.12); this.lane = pick([-1, 0, 1]); this.brave = rand(0.3, 1); }
  setDiff(d) { this.D = DIFF[d]; this.dk = d; }
  reset() { this.tg = null; this.aw = new Map(); this.mem = null; this.path = null; this.pi = 0; this.mode = 'roam'; this.goal = null; this.ex = rand(-1, 1) * 0.1; this.ey = rand(-1, 1) * 0.06; this.burst = 0; this.pause = rand(0.2, 0.6); this.strafe = pick([-1, 1]); this.stT = rand(0.4, 1.2); this.stuck = 0; this.ref = null; this.seen = 0; this.see = false; this.look = null; this.hold = 0; this.lane = pick([-1, 0, 0, 1]); this.fails = 0; this.avoid = null; this.wantHead = false; this.jumpT = rand(1, 4); this.rp = 0; this.wait = false; this.tk = (this.tk || 0) + 1; }

  // ouviu um som em (x,z)
  hear(x, y, z, loud) { const a = this.a; if (!a.alive || this.see) return; const d = hyp(x - a.x, z - a.z); if (d > this.D.hear * loud) return; const e = d * 0.12; this.look = { x: x + rand(-e, e), y: y + 1.2, z: z + rand(-e, e), t: 1.6 }; if (this.mode === 'roam' && Math.random() < 0.55 * loud) { this.mem = { x: x + rand(-e, e), y, z: z + rand(-e, e), t: 3 }; this.mode = 'hunt'; this.path = null; } }
  hurt(by, dx, dz) { if (!by) return; if (!this.see) { this.look = { x: by.x + rand(-3, 3), y: by.y + 1.2, z: by.z + rand(-3, 3), t: 1.4 }; this.aw.set(by, Math.max(this.aw.get(by) || 0, 0.6)); if (this.mode === 'roam') { this.mem = { x: by.x + rand(-4, 4), y: by.y, z: by.z + rand(-4, 4), t: 4 }; this.mode = 'hunt'; this.path = null; } } }

  visible(G, b) { // campo de visão + linha de visão real (olhos ao peito ou à cabeça)
    const a = this.a, dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz); if (d > 85) return false; const an = Math.abs(angDiff(a.yaw, Math.atan2(dx, dz))); if (an > this.D.fov && d > 3.2 && b !== this.tg) return false; if (b === this.tg && an > 1.9) return false;
    const c = G.world.col, h = b.crouch > 0.5 ? 0.35 : 0; if (c.clear(a.x, a.eye, a.z, b.x, b.y + 1.05 - h, b.z)) { this.vh = 0; return true; } if (c.clear(a.x, a.eye, a.z, b.x, b.y + 1.55 - h, b.z)) { this.vh = 1; return true; } return false;
  }
  think(G, dt) {
    const a = this.a, D = this.D, foes = G.actors; let best = null, bs = 1e9; this.see = false;
    for (const b of foes) {
      if (b.team === a.team || !b.alive) { if (b === this.tg && !b.alive) { this.tg = null; this.mode = 'roam'; this.path = null; this.pause = rand(0.25, 0.7); } this.aw.delete(b); continue; }
      const v = this.visible(G, b), d = hyp(b.x - a.x, b.z - a.z); let w = this.aw.get(b) || 0;
      if (v) { w += dt * (d < 8 ? 2.4 : d < 25 ? 1.5 : 0.95) * (b.sprint || G.t - b.lastShot < 0.6 ? 1.4 : 1) * (b.crouch > 0.5 && b.speed < 1 ? 0.6 : 1); if (!this.need) this.need = rand(D.react[0], D.react[1]); if (w >= this.need || b === this.tg) { const s = d + (b === this.tg ? -9 : 0) + (b.shield > 0 ? 25 : 0) + b.hp * 0.05; if (s < bs) { bs = s; best = b; } } } else w = Math.max(0, w - dt * 0.35); this.aw.set(b, Math.min(w, 2));
    }
    if (best) { if (best !== this.tg) { this.need = 0; this.ex = rand(-1, 1) * D.err * 3.4; this.ey = rand(-0.8, 1) * D.err * 2; this.burst = 0; this.pause = rand(0, 0.12); this.wantHead = Math.random() < D.head; if (Math.random() < 0.25) G.say(a, 'spot'); } this.tg = best; this.see = true; this.seen = G.t; this.mem = { x: best.x, y: best.y, z: best.z, t: 5 }; G.report(a.team, best); if (this.mode === 'roam' || this.mode === 'hunt') { this.mode = 'fight'; this.path = null; this.rp = 0; } }
    else if (this.tg && G.t - this.seen > 0.9) { this.tg = null; if (this.mem) { this.mode = Math.random() < 0.35 + this.brave * 0.5 ? 'hunt' : 'roam'; this.path = null; } }
    const W = a.w, am = a.ammo[a.cur];
    // decisões: fugir, cobrir, trocar de arma, recarregar
    if (a.hp < 34 && this.mode !== 'flee' && this.see && Math.random() < D.cover * 0.5) this.toCover(G, 1.4, 'flee'); else if (this.mode === 'fight' && a.rl >= 0 && !this.path && Math.random() < D.cover * 0.4) this.toCover(G, 0.3, 'cover'); else if (this.mode === 'flee' && (a.hp > 70 || (!this.path && G.t - a.lastHurt > 3.5 && a.hp > 45))) { this.mode = 'roam'; }
    if (a.rl < 0 && a.sw < 0) { const bd = a.wp[0] === 'boom' && this.see && this.tg ? hyp(this.tg.x - a.x, this.tg.z - a.z) : 0; if (bd > 15 && a.cur === 0 && a.ammo[1] > 0) a.in.sw = 1; else if (bd && bd < 10 && a.cur === 1 && a.ammo[0] > 0) a.in.sw = 0; else if (am === 0 && this.see && a.cur === 0 && a.ammo[1] > 0 && hyp(this.tg.x - a.x, this.tg.z - a.z) < 16) a.in.sw = 1; else if (!this.see && G.t - this.seen > 1.2) { if (am < W.mag * 0.65) a.in.reload = true; else if (a.cur === 1) a.in.sw = 0; } else if (a.cur === 1 && am === 0) a.in.sw = 0; }
    // barril explosivo perto do inimigo é convite
    this.barrel = null; if (this.see && Math.random() < (this.dk === 'hard' ? 0.2 : this.dk === 'normal' ? 0.08 : 0.02)) for (const b of G.world.barrels) if (b.on && hyp(b.x - this.tg.x, b.z - this.tg.z) < 3.4 && hyp(b.x - a.x, b.z - a.z) > 6.5 && G.world.col.ray(a.x, a.eye, a.z, ...norm(b.x - a.x, b.y + 0.5 - a.eye, b.z - a.z), 60).c?.barrel === b) { this.barrel = b; this.barT = 1.1; break; }
    if (this.mem) { this.mem.t -= dt; if (this.mem.t < 0) this.mem = null; }
  }
  toCover(G, away, mode) { const a = this.a, t = this.tg || this.mem; if (!t) return; const n = G.world.nav.cover(a.x, a.y, a.z, t.x, t.y, t.z, mode === 'flee' ? 18 : 10, 18, away); if (n >= 0) { this.mode = mode; this.go(G, n, 0.4); this.hold = rand(1.2, 2.6); } }
  go(G, node, vary = 0.9) { const N = G.world.nav, a = this.a; this.path = null; if (node < 0) return false; let on = false; const tk = (this.tk = (this.tk || 0) + 1); G.pathQ.push((n) => { if (!a.alive || tk !== this.tk) return true; let p; if (!on) { on = true; if (!N.begin(a.x, a.y, a.z, N.x[node], N.y[node], N.z[node], a.id * 7 + (this.lane + 1) * 31 + ((G.t / 40) | 0), vary, this.avoid)) p = null; } if (p === undefined) p = N.run(n); if (p === undefined) return false; this.path = p; this.pi = 0; this.wait = false; if (!p) this.fails++; return true; }); this.wait = true; this.goal = node; return true; }
  // objetivo de patrulha: empurra a frente pela própria faixa, com ajuda aos amigos
  roam(G) {
    const a = this.a, N = G.world.nav, s = a.team === 'blue' ? 1 : -1, rep = G.intel[a.team]; let n = -1;
    if (rep && G.t - rep.t < 6 && Math.random() < 0.45 && hyp(rep.x - a.x, rep.z - a.z) < 60) n = N.node(rep.x + rand(-7, 7), rep.y, rep.z + rand(-7, 7));
    if (n < 0 && Math.random() < 0.22) { const m = G.actors.filter((b) => b !== a && b.team === a.team && b.alive && hyp(b.x - a.x, b.z - a.z) > 10); if (m.length) { const b = pick(m); n = N.node(b.x + rand(-6, 6), b.y, b.z + rand(-6, 6)); } }
    if (n < 0) { let bd = 1e9; const fx = clamp(a.x + s * rand(12, 46), -70, 70) + rand(-8, 8), fz = this.lane * rand(30, 56) + rand(-14, 14); for (let i = 0; i < 24; i++) { const k = N.random(), d = Math.abs(N.x[k] - fx) + Math.abs(N.z[k] - fz) * 0.8 - (N.y[k] > 3 ? rand(0, 12) : 0); if (d < bd) { bd = d; n = k; } } if (Math.random() < 0.3) this.lane = pick([-1, 0, 1]); if (s * a.x > 52) { n = N.node(rand(-26, 26), 0, rand(-50, 50)); } }
    this.go(G, n, 1);
  }
  update(dt, G) {
    const a = this.a, I = a.in, D = this.D, N = G.world.nav; I.fire = false; I.ads = false; I.mx = I.mz = 0; I.sprint = false; if (!a.alive) return;
    if ((this.th -= dt) <= 0) { const T = 0.11; this.th = T * rand(0.85, 1.15); this.think(G, T); }
    let wx = 0, wz = 0, want = false; const tg = this.tg, fight = this.see && tg;
    // ── destino ──
    if (this.mode === 'hunt') { if (this.mem) { if (!this.path && !this.wait) this.go(G, N.node(this.mem.x, this.mem.y, this.mem.z), 0.5) || (this.mode = 'roam'); } else if (!this.path) this.mode = 'roam'; }
    if (this.mode === 'roam' && !this.path && !this.wait) { if ((this.rp -= dt) <= 0) { this.roam(G); this.rp = rand(0.1, 0.5); } }
    if (this.mode === 'fight' && !fight && !tg) this.mode = this.mem ? 'hunt' : 'roam';
    // ── seguir caminho ──
    if (this.path) {
      const P = this.path; if (this.pi >= P.length) this.arrive(G); else {
        let t = P[this.pi]; if (hyp(N.x[t] - a.x, N.z[t] - a.z) < 0.7 && Math.abs(N.y[t] - a.y) < 1.4) { this.pi++; if (this.pi >= P.length) this.arrive(G); }
        if (this.path && (this.lk = (this.lk || 0) - dt) <= 0) { this.lk = 0.12; for (let k = Math.min(P.length - 1, this.pi + 9); k > this.pi; k -= 2) if (a.ground && N.straight(a.x, a.y, a.z, P[k])) { this.pi = k; break; } }
        if (this.path) { t = P[Math.min(this.pi, P.length - 1)]; const dx = N.x[t] - a.x, dz = N.z[t] - a.z, l = hyp(dx, dz) || 1; wx = dx / l; wz = dz / l; want = true; }
      }
    }
    // ── combate: distância ideal e passos laterais ──
    if (this.mode === 'fight' && fight && !this.path) {
      const dx = tg.x - a.x, dz = tg.z - a.z, d = hyp(dx, dz) || 1, id = IDEAL[a.wp[0] === 'boom' ? 'boom' : a.w.id], nx = dx / d, nz = dz / d; let f = d > id * 1.35 ? 0.9 : d < id * 0.55 ? -0.75 : 0; if (a.w.id === 'zoom' && d > 14) f = Math.min(f, 0); if ((this.stT -= dt) <= 0) { this.strafe = Math.random() < 0.75 ? -this.strafe : 0; this.stT = rand(0.35, 1.25) / (0.6 + D.strafe); if (Math.random() > D.strafe) this.strafe = 0; }
      let sx = -nz * this.strafe * D.strafe + nx * f, sz = nx * this.strafe * D.strafe + nz * f; const l = hyp(sx, sz); if (l > 0.05) { sx /= l; sz /= l; const px = a.x + sx * 1.1, pz = a.z + sz * 1.1, g = G.world.col.ground(px, pz, a.y + 0.46, 0.15); if (a.y - g > 0.9 || G.world.col.overlap(px, pz, 0.38, a.y + 0.46, a.y + 1.6)) { this.strafe = -this.strafe || 1; this.stT = rand(0.3, 0.7); if (d > id * 1.4 && !this.wait) this.go(G, N.node(tg.x, tg.y, tg.z), 0.4); } else { wx = sx; wz = sz; want = true; } }
      if (d > id * 1.9 && !this.wait && Math.random() < dt * 0.8) this.go(G, N.node(tg.x + rand(-6, 6), tg.y, tg.z + rand(-6, 6)), 1);
      I.crouch = d > 15 && this.strafe === 0 && a.w.id !== 'boom' && D.strafe > 0.5; if ((this.jumpT -= dt) < 0) { this.jumpT = rand(2, 7); if (d < 14 && Math.random() < D.strafe * 0.5) I.jump = true; }
    } else I.crouch = (this.mode === 'cover' || this.mode === 'flee') && !this.path && !this.wait;
    if (this.path && fight && this.mode === 'fight' && hyp(tg.x - a.x, tg.z - a.z) < IDEAL[a.w.id] * 1.2) this.path = null;
    if ((this.mode === 'cover' || this.mode === 'flee') && !this.path && !this.wait) { this.hold -= dt; if (this.hold <= 0 && a.rl < 0) { this.mode = this.tg ? 'fight' : this.mem ? 'hunt' : 'roam'; } }
    // separação entre aliados
    for (const b of G.actors) if (b !== a && b.alive && b.team === a.team) { const dx = a.x - b.x, dz = a.z - b.z, d = hyp(dx, dz); if (d < 1.3 && d > 0.01 && Math.abs(a.y - b.y) < 1.5) { wx += (dx / d) * (1.3 - d) * 0.9; wz += (dz / d) * (1.3 - d) * 0.9; } }
    // ── mira ──
    let ty = a.yaw, tp = 0, rate = D.track; if (this.look) { this.look.t -= dt; if (this.look.t <= 0) this.look = null; }
    if (this.barrel && (this.barT -= dt) < 0) this.barrel = null; const B = this.barrel?.on ? this.barrel : null;
    if (fight) {
      const d = hyp(tg.x - a.x, tg.z - a.z), hd = this.wantHead || this.vh; const px = B ? B.x : tg.x, pz = B ? B.z : tg.z, py = B ? B.y + 0.5 : tg.y + (hd ? 1.52 : 1.0) - tg.crouch * (hd ? 0.45 : 0.3);
      // erro cresce com alvo rápido, movimento próprio e distância; encolhe com o tempo na mira
      const on = sat((G.t - (this.t0 ||= G.t)) / 1.6), mag = D.err * (0.34 + (1 - on) * 1.1 + tg.speed * 0.055 + a.speed * 0.05 + (tg.ground ? 0 : 0.5)) * (1 + 3 / Math.max(3, d)); this.nx = (this.nx || 0) + (rand(-1, 1) * 5 - (this.nx || 0) * 2.2) * dt; this.ny = (this.ny || 0) + (rand(-1, 1) * 5 - (this.ny || 0) * 2.2) * dt; this.ex = damp(this.ex, this.nx * mag, 3.4, dt); this.ey = damp(this.ey, this.ny * mag * 0.7, 3.4, dt);
      ty = Math.atan2(px - a.x, pz - a.z) + this.ex; tp = Math.atan2(py - a.eye, Math.max(0.5, d)) + this.ey; I.ads = d > 13 && a.w.id !== 'boom' && a.rl < 0;
      const er = Math.abs(angDiff(a.yaw, ty)) + Math.abs(tp - a.pitch), tol = Math.max(0.035, 0.42 / Math.max(2, d)) * (a.w.id === 'boom' ? 1.6 : 1); const W = a.w; if (this.pause > 0) this.pause -= dt; const inR = d < W.far * 1.25 && (W.id !== 'boom' || d < 17);
      if (er < tol && this.pause <= 0 && inR && a.rl < 0 && a.sw < 0 && (W.id !== 'zoom' || a.adsK > 0.9)) { if (this.burst <= 0) { this.burst = W.auto ? Math.round(rand(D.burst[0], D.burst[1]) * (d < 9 ? 1.8 : 1)) : 1; } if (a.cd <= 0) { I.fire = !a.semi; if (W.auto) I.fire = true; if (I.fire && --this.burst <= 0) { this.pause = W.auto ? rand(D.pause[0], D.pause[1]) : 60 / W.rpm * rand(0.4, 1) + rand(D.pause[0], D.pause[1]) * (W.id === 'cherry' ? 0.35 : 0.6); this.wantHead = Math.random() < D.head; } } else I.fire = W.auto; }
    } else {
      this.t0 = 0; const L = this.look || (this.mode === 'hunt' && this.mem && !want ? { ...this.mem, y: this.mem.y + 1.2 } : null);
      if (L) { ty = Math.atan2(L.x - a.x, L.z - a.z); tp = clamp(Math.atan2(L.y - a.eye, hyp(L.x - a.x, L.z - a.z) + 0.5), -0.5, 0.5); rate *= 0.9; } else if (want) { const q = this.path ? this.path[Math.min(this.pi + 4, this.path.length - 1)] : -1; const lx = q >= 0 ? N.x[q] - a.x : wx, lz = q >= 0 ? N.z[q] - a.z : wz; ty = Math.atan2(lx, lz) + Math.sin(G.t * 0.9 + a.id * 2) * 0.32; tp = q >= 0 ? clamp((N.y[q] - a.y) * 0.12, -0.4, 0.4) : 0; rate *= 0.75; } else { ty = a.yaw + Math.sin(G.t * 0.8 + a.id) * dt * 1.6; }
    }
    const dy = angDiff(a.yaw, ty), mr = (fight ? 7.5 : 5.5) * (0.6 + D.track * 0.08); a.yaw += clamp(dy * Math.min(1, rate * dt), -mr * dt, mr * dt); a.pitch += clamp((tp - a.pitch) * Math.min(1, rate * dt), -4 * dt, 4 * dt); a.yaw = ((a.yaw % TAU) + TAU) % TAU;
    // ── movimento no referencial do corpo ──
    if (want || wx || wz) { const c = Math.cos(a.yaw), s = Math.sin(a.yaw); I.mx = clamp(-wx * c + wz * s, -1, 1); I.mz = clamp(wx * s + wz * c, -1, 1); I.sprint = (!fight || (a.w.id === 'boom' && hyp(tg.x - a.x, tg.z - a.z) > 12)) && this.mode !== 'cover' && I.mz > 0.7 && !this.look; }
    // ── travou? pula, depois refaz a rota evitando o ponto ──
    if (want) { this.stuck += dt; if (!this.ref) this.ref = [a.x, a.z]; if (this.stuck > 0.75) { const m = hyp(a.x - this.ref[0], a.z - this.ref[1]); this.ref = [a.x, a.z]; this.stuck = 0; if (m < 0.45) { this.sc = (this.sc || 0) + 1; G.stuckN = (G.stuckN || 0) + 1; if (this.sc === 1) I.jump = true; else { this.avoid = [{ x: a.x + wx * 0.8, z: a.z + wz * 0.8, r: 1.8, k: 14 }]; this.path = null; this.wait = false; if (this.sc > 3) { this.mode = 'roam'; this.mem = null; this.sc = 0; } } } else { this.sc = 0; if (this.avoid && Math.random() < 0.2) this.avoid = null; } } } else { this.stuck = 0; this.ref = null; }
  }
  arrive(G) { this.path = null; this.sc = 0; if (this.mode === 'hunt') { this.mem = null; this.mode = 'roam'; this.look = { x: this.a.x + rand(-9, 9), y: this.a.eye, z: this.a.z + rand(-9, 9), t: rand(0.5, 1.1) }; this.rp = rand(0.4, 1.2); } else if (this.mode === 'roam') { this.rp = rand(0.1, 1.1); if (Math.random() < 0.4) this.look = { x: this.a.x + rand(-9, 9), y: this.a.eye, z: this.a.z + rand(-9, 9), t: rand(0.4, 1) }; } }
}
const norm = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
void WEAPONS;
