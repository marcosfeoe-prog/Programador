// Combatente: movimento, colisão, vida e lógica de arma. É o mesmo código para
// o jogador e para os bots; só muda quem preenche as intenções (`in`).
import { WEAPONS, MATCH } from '../core/config.js';
import { STEP } from '../world/collision.js';
import { clamp, damp, sat } from '../core/util.js';

export const EYE = 1.5, EYE_C = 1.02, RAD = 0.36, HGT = 1.74, HGT_C = 1.24, GRAV = 17, JUMP = 6.2;
const mkStats = () => ({ k: 0, d: 0, a: 0, head: 0, dmg: 0, best: 0, shots: 0, hits: 0, score: 0, crates: 0 });

export class Actor {
  constructor(o) {
    Object.assign(this, { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, hp: 100, alive: false, ground: true, crouch: 0, sprint: false, ads: false, adsK: 0, shield: 0, dead: 0, streak: 0, dmgBy: new Map(), lastHurt: -99, lastShot: -99, air: 0, stepOff: 0, stepD: 0, fireA: 0, hitA: 0, bloom: 0, water: false, surf: '' }, o);
    this.in = { mx: 0, mz: 0, jump: false, crouch: false, sprint: false, fire: false, ads: false, reload: false, sw: -1 };
    this.stats = mkStats(); this.pos = { x: 0, z: 0 }; this.setLoadout(o.weapon || 'pop', o.skins || {});
  }
  setLoadout(prim, skins) { this.wp = [prim, 'cherry']; this.skins = skins; this.cur = 0; this.ammo = this.wp.map((w) => WEAPONS[w].mag); this.rl = -1; this.sw = -1; this.cd = 0; this.semi = false; }
  get w() { return WEAPONS[this.wp[this.cur]]; }
  get eye() { return this.y + EYE + (EYE_C - EYE) * this.crouch; }
  spawn(p, t) { this.x = p[0]; this.y = p[1]; this.z = p[2]; this.yaw = p[3] ?? 0; this.pitch = 0; this.vx = this.vy = this.vz = 0; this.hp = 100; this.alive = true; this.dead = 0; this.shield = MATCH.shield; this.streak = 0; this.dmgBy.clear(); this.lastHurt = -99; this.crouch = 0; this.ammo = this.wp.map((w) => WEAPONS[w].mag); this.rl = -1; this.sw = -1; this.cd = 0.25; this.cur = 0; this.bloom = 0; this.adsK = 0; this.ground = true; this.spawnT = t; this.stepOff = 0; }

  move(dt, G) {
    const I = this.in, col = G.world.col, W = this.w;
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw); let mx = I.mx, mz = I.mz; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
    // agachar: só levanta se houver espaço
    let cr = I.crouch ? 1 : 0; if (!cr && this.crouch > 0.05 && col.ceil(this.x, this.z, this.y + HGT_C - 0.05) < this.y + HGT) cr = 1; this.crouch = damp(this.crouch, cr, 14, dt); if (this.crouch < 0.01) this.crouch = 0; this.crouching = !!cr;
    this.ads = I.ads && this.alive && !(this.rl >= 0 && !W.perShell) && this.sw < 0; this.adsK = clamp(this.adsK + (this.ads ? dt : -dt) / W.adsT, 0, 1);
    this.sprint = I.sprint && mz > 0.35 && !cr && !this.ads && !I.fire && this.ground && this.rl < 0; if (I.sprint && mz > 0.35 && !cr && !this.ads && !I.fire && !this.ground) this.sprint = this.wasSp; this.wasSp = this.sprint;
    let sp = (cr ? 2.5 : this.sprint ? 7.1 : 4.8) * W.speed * (1 - 0.34 * this.adsK) * (mz < 0 ? 0.88 : 1); if (this.water) sp *= 0.68;
    const wx = (-mx * c + mz * s) * sp, wz = (mx * s + mz * c) * sp; // yaw 0 olha para +Z; a direita é -X
    const ac = this.ground ? (l > 0.01 ? 13 : 11) : 2.6; this.vx = damp(this.vx, wx, ac, dt); this.vz = damp(this.vz, wz, ac, dt);
    if (I.jump && this.ground && this.crouch < 0.6) { this.vy = JUMP; this.ground = false; this.air = 0; G.onJump(this); } I.jump = false;
    // integração com subpassos para não atravessar paredes
    const dist = Math.hypot(this.vx, this.vz) * dt, n = Math.max(1, Math.ceil(dist / 0.22)), h = dt / n, H = HGT + (HGT_C - HGT) * this.crouch, p = this.pos;
    for (let i = 0; i < n; i++) {
      p.x = this.x + this.vx * h; p.z = this.z + this.vz * h; const bx = p.x, bz = p.z;
      if (col.push(p, RAD, this.y + STEP, this.y + H)) { const dx = p.x - bx, dz = p.z - bz, d = Math.hypot(dx, dz); if (d > 1e-5) { const nx = dx / d, nz = dz / d, v = this.vx * nx + this.vz * nz; if (v < 0) { this.vx -= nx * v; this.vz -= nz * v; } } this.bump = true; }
      const B = G.bound; p.x = clamp(p.x, B.x0, B.x1); p.z = clamp(p.z, B.z0, B.z1); this.x = p.x; this.z = p.z;
      const g = col.ground(this.x, this.z, this.y + STEP + 0.02); this.gc = col.gc;
      if (this.ground) { if (g >= this.y - STEP - 0.05) { const d = g - this.y; if (Math.abs(d) > 0.04) this.stepOff -= d; this.y = g; this.vy = 0; } else { this.ground = false; this.vy = Math.min(this.vy, 0); this.air = 0; } }
      if (!this.ground) { this.vy -= GRAV * h; const ny = this.y + this.vy * h; if (this.vy > 0) { const ce = col.ceil(this.x, this.z, this.y + H - 0.2); if (ny + H > ce) this.vy = 0; else this.y = ny; } else if (ny <= g) { const v = this.vy; this.y = g; this.vy = 0; this.ground = true; if (this.air > 0.12) G.onLand(this, -v); } else this.y = ny; }
    }
    if (!this.ground) this.air += dt; this.stepOff = damp(this.stepOff, 0, 15, dt); this.stepOff = clamp(this.stepOff, -0.6, 0.6);
    const wt = G.waterAt(this.x, this.z); this.water = wt > this.y + 0.12; const v = Math.hypot(this.vx, this.vz);
    if (this.ground && v > 1) { this.stepD += v * dt; const L = this.sprint ? 2.05 : cr ? 1.35 : 1.6; if (this.stepD > L) { this.stepD = 0; G.onStep(this, v); } } this.speed = v;
  }
  // Troca, recarga e gatilho
  gun(dt, G) {
    const I = this.in, W = this.w; this.cd -= dt; this.bloom = Math.max(0, this.bloom - dt * (W.id === 'cherry' ? 0.055 : 0.085)); this.fireA = 0;
    if (I.sw >= 0) { if (I.sw !== this.cur && this.sw < 0) { this.sw = 0; this.swTo = I.sw; this.rl = -1; G.onSwitch(this); } I.sw = -1; }
    if (this.sw >= 0) { const o = this.sw; this.sw += dt / 0.42; if (o < 0.5 && this.sw >= 0.5) { this.cur = this.swTo; G.onWeapon(this); } if (this.sw >= 1) this.sw = -1; I.reload = false; return; }
    if (this.rl >= 0) {
      const o = this.rl; this.rl += dt / W.reload; G.onReloadTick(this, o, this.rl);
      if (this.rl >= 1) { if (W.perShell) { this.ammo[this.cur]++; if (this.ammo[this.cur] < W.mag && !I.fire) { this.rl = 0; this.rlN++; } else { this.rl = -1; this.cd = 0.28; G.onReloadEnd(this); } } else { this.ammo[this.cur] = W.mag; this.rl = -1; this.cd = 0.05; G.onReloadEnd(this); } }
      else if (W.perShell && I.fire && this.ammo[this.cur] > 0 && this.rl > 0.2) { this.rl = -1; this.cd = Math.max(this.cd, 0.2); } else { I.reload = false; if (!I.fire) this.semi = false; return; }
    }
    if ((I.reload || (this.ammo[this.cur] <= 0 && this.cd < 0.05)) && this.ammo[this.cur] < W.mag) { this.rl = 0; this.rlN = 0; I.reload = false; G.onReload(this); return; } I.reload = false;
    if (!I.fire) this.semi = false;
    if (I.fire && this.cd <= 0 && !(this.semi && !W.auto)) {
      if (this.ammo[this.cur] > 0) { this.semi = true; this.cd = Math.max(0, this.cd + 60 / W.rpm); if (this.cd < 60 / W.rpm - dt) this.cd = 60 / W.rpm; this.ammo[this.cur]--; this.shield = 0; G.shoot(this, W); this.bloom = Math.min(0.05, this.bloom + W.bloom); this.fireA = W.kick; }
      else if (!this.semi) { this.semi = true; G.onDry(this); }
    }
  }
  spread() { const W = this.w, base = W.spread + (W.ads - W.spread) * sat(this.adsK * 1.15 - 0.15); return base * (this.crouch > 0.5 ? 0.78 : 1) + W.move * sat(this.speed / 6) * (1 - this.adsK * 0.75) + (this.ground ? 0 : 0.03) + this.bloom * (1 - this.adsK * 0.45); }
}
export { mkStats };
