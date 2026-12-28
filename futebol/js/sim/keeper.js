// Goleiros: colocação, saída do gol, leitura do chute, salto e reposição.
import { clamp, hyp, sat, lerp } from '../util.js';
import { F, R } from './ball.js';
import { startAct, touch, gain, launch, doKick, fireReq } from './body.js';
import { goTo, passOptions, passReq } from './ai.js';

const inBox = (p, s, x, z) => x * s < -F.L + F.PBX && Math.abs(z) < F.PBZ;

export function keeperThink(m, p, inp) {
  if (p.act && p.act.lock) return;
  const T = m.T(p);
  const s = T.dir;
  const b = m.ball;
  const gx = -F.L * s;
  const user = m.user.team === p.team && m.user.sel === p && inp;

  if (m.holder === p) return distribute(m, p, T, user ? inp : null);
  if (m.ctrl === p) {
    // Bola nos pés: resolve rápido.
    p.dx = s;
    p.dz = 0;
    p.sp = 2.5;
    p.think -= 1 / 60;
    if (p.think <= 0 && !p.act) {
      p.think = 0.3;
      if (inBox(p, s, b.x, b.z) && !(m.kick.p && m.kick.p.team === p.team && m.kick.p !== p && m.kick.pass && !m.kick.head)) return grab(m, p);
      const o = bestOut(m, p, T);
      p.req = o && o.keep > 0.8 ? passReq(m, o) : { kind: 'clear', t: m.t, x: p.x + s * 45, z: clamp(b.z + m.rng.gauss(0, 12), -28, 28) };
    }
    return;
  }

  // Chute vindo: calcula onde cruza e reage após o tempo de reação.
  const sh = m.shot;
  if (sh && !sh.done && sh.p.team !== p.team) {
    if (sh.gkT === undefined) {
      const fast = m.restart && m.restart.type === 'penalty' && m.t - m.restart.t < 9 && sh.xg > 0.7;
      sh.pen = fast;
      sh.gkT = m.t + (0.1 + 0.16 * (1 - p.n.gk) + m.rng.next() * 0.07) / Math.max(0.8, T.ai.skill);
      const e = 0.09 + 0.38 * (1 - p.n.gk) + (m.env.fog ? 0.12 : 0) + m.env.rain * 0.06;
      sh.ez = m.rng.gauss(0, e);
      sh.ey = m.rng.gauss(0, e * 0.5);
      if (fast) {
        // Pênalti: escolhe o canto antes (o usuário pode escolher com a alavanca).
        let g = m.rng.chance(0.46) ? Math.sign(b.vz || 1) : -Math.sign(b.vz || 1);
        if (m.rng.chance(0.08)) g = 0;
        if (m.user.team === p.team && m.penDive !== undefined && m.penDive !== null) g = m.penDive;
        sh.guess = g;
        sh.gkT = m.t + 0.04;
      }
    }
    if (m.t >= sh.gkT && !p.act) return save(m, p, sh, s, gx);
    if (m.t < sh.gkT) {
      p.sp = 0;
      p.look = Math.atan2(b.x - p.x, b.z - p.z);
      return;
    }
    return;
  }
  if (p.act) return;

  // Bola solta ou cruzada dentro da área: sai se chegar antes.
  const ip = p.ip;
  const free = !m.ctrl;
  if (free && ip && b.y >= 0) {
    const tO = m.opp(p.team).t1 || 9;
    const okBox = inBox(p, s, ip.x, ip.z);
    const mate = T.t1 || 9;
    const mine = m.kick.team === p.team && m.kick.to && m.kick.to !== p && m.kick.live !== false;
    if (!mine && okBox && p.it < tO - (ip.y > 1.2 ? 0.25 - p.n.gk * 0.2 : 0.02) && (p.it < mate + 0.35 || ip.y > 1.2) && hyp(ip.x - gx, ip.z) < 15) {
      goTo(p, ip.x, ip.z, p.vmax, b.x, b.z);
      if (ip.y > 1.9 && p.it < 0.35 && p.y <= 0) {
        p.vy = 2.8;
        p.y = 0.01;
        startAct(p, 'claim', { d: 0.7 });
      }
      return;
    }
    if (!mine && !okBox && p.it < tO - 0.5 && p.it < mate - 0.2 && hyp(ip.x - gx, ip.z) < 26 && ip.y < 1) {
      goTo(p, ip.x, ip.z, p.vmax, b.x, b.z);
      return;
    }
  }
  // Mano a mano: fecha o ângulo.
  const c = m.ctrl;
  if (c && c.team !== p.team) {
    const d = hyp(c.x - gx, c.z);
    let cover = 0;
    for (const q of T.pl) if (!q.gk && !q.off && (q.x - c.x) * s < 0.5 && hyp(q.x - c.x, q.z - c.z) < 9) cover++;
    if (d < 21 && cover === 0) {
      const out = clamp((21 - d) * 0.5 + 3, 3, 8.5);
      const a = Math.atan2(c.x - gx, c.z);
      const tx = gx + Math.sin(a) * Math.min(out, d - 2);
      const tz = Math.cos(a) * Math.min(out, d - 2);
      goTo(p, tx, tz, 6.4, b.x, b.z);
      const db = hyp(b.x - p.x, b.z - p.z);
      if (db < 1.7 && inBox(p, s, b.x, b.z) && m.t > (p.nt || 0)) {
        p.nt = m.t + 1;
        startAct(p, 'dive', { d: 1.25, lock: true, low: true, side: Math.sign((b.z - p.z) * s) || 1, hx: b.x - p.x, hz: b.z - p.z, h: 0.25, dir: Math.atan2(b.x - p.x, b.z - p.z) });
        p.vx = (b.x - p.x) * 2.6;
        p.vz = (b.z - p.z) * 2.6;
      }
      return;
    }
  }
  // Colocação normal: na bissetriz entre a bola e o gol.
  const dx = b.x - gx;
  const d = hyp(dx, b.z) || 1;
  const out = d > 45 ? clamp(4 + (d - 45) * 0.16 + (T.tac.line - 0.4) * 8, 4, 15) : clamp(0.9 + d * 0.1, 1.2, 4.2);
  const tx = gx + (dx / d) * out;
  const tz = clamp((b.z / d) * out, -3.1, 3.1);
  const e = hyp(tx - p.x, tz - p.z);
  goTo(p, tx, tz, e > 6 ? 5.6 : d < 25 ? 4.6 : 2.6, b.x, b.z);
}

function save(m, p, sh, s, gx) {
  const b = m.ball;
  // Ponto em que a bola passa pelo plano do goleiro.
  let hit = null;
  for (let i = 1; i < m.path.length; i++) {
    const a = m.path[i - 1];
    const q = m.path[i];
    const da = (a.x - p.x) * s;
    const dq = (q.x - p.x) * s;
    if (da >= 0 && dq < 0) {
      const u = da / (da - dq);
      hit = { z: lerp(a.z, q.z, u), y: lerp(a.y, q.y, u), t: a.t + u * (q.t - a.t) };
      break;
    }
  }
  const vx = -b.vx * s;
  if (!hit) {
    if (vx < 1) return;
    const t = ((b.x - p.x) * s) / vx;
    if (t < 0) return;
    hit = { z: b.z + b.vz * t, y: Math.max(R, b.y + b.vy * t - 4.9 * t * t), t };
  }
  // Fora do gol com folga: acompanha com os olhos.
  const back = Math.abs(gx - p.x);
  const zGoal = hit.z + (b.vz / Math.max(4, vx)) * back;
  if ((Math.abs(zGoal) > F.GW + 0.9 || hit.y > F.GH + 0.9) && !sh.pen) return;
  // Quanto mais tempo vendo a bola, menor o erro de leitura.
  const seen = clamp(1.2 - (m.t - m.kick.t) * 0.55, 0.12, 1);
  let z = hit.z + sh.ez * seen;
  let y = Math.max(0.15, hit.y + sh.ey * seen);
  if (sh.pen) {
    z = sh.guess * (2.2 + m.rng.next() * 0.9);
    if (sh.guess === Math.sign(hit.z) && m.rng.chance(0.3 + p.n.gk * 0.4)) z = hit.z + sh.ez;
    y = Math.max(0.2, hit.y * 0.6 + 0.2);
  }
  // Chute fraco: vai ao encontro da bola em vez de esperar na linha.
  if (!sh.pen && hyp(b.vx, b.vz) < 11 && p.ip && p.ip.y < 1.7 && inBox(p, s, p.ip.x, p.ip.z)) {
    goTo(p, p.ip.x, p.ip.z, p.vmax, b.x, b.z);
    if (hyp(b.x - p.x, b.z - p.z) < 1.6 && !p.act) startAct(p, b.y < 0.7 ? 'scoop' : 'catch', { d: 0.6, h: b.y });
    return;
  }
  const dz = z - p.z;
  const ad = Math.abs(dz);
  const reach = 0.62;
  if (ad < reach && y < 2.1) {
    p.dx = 0;
    p.dz = Math.sign(dz);
    p.sp = ad * 4;
    p.look = Math.atan2(b.x - p.x, b.z - p.z);
    if (hit.t < 0.28 && !p.act) {
      startAct(p, y < 0.7 ? 'scoop' : 'catch', { d: 0.6, h: y });
      if (y > 1.95) {
        p.vy = 2.6;
        p.y = 0.01;
      }
    }
    return;
  }
  // Se há tempo, desloca antes de saltar.
  const jumpT = 0.28 + ad * 0.1;
  if (hit.t > jumpT && !sh.pen) {
    p.dx = 0;
    p.dz = Math.sign(dz);
    p.sp = ad > 0.9 ? 4.6 : 0.5;
    p.sprint = true;
    p.look = Math.atan2(b.x - p.x, b.z - p.z);
    return;
  }
  const vmax = 4.3 + 2.6 * p.n.gk;
  const need = (ad - 0.95) / Math.max(0.12, hit.t);
  const v = clamp(need, 1.4, vmax);
  p.vx = s * 0.5;
  p.vz = Math.sign(dz) * v;
  const lift = clamp((y - 0.75) * 2.3 + 1.1, 0.5, 3.4);
  p.vy = y < 0.5 ? 0.4 : lift;
  p.y = 0.01;
  startAct(p, 'dive', { d: 1.5, lock: true, side: Math.sign(dz), hx: 0, hz: Math.sign(dz), tz: z, h: clamp(y, 0.12, 2.6), low: y < 0.6, dir: Math.atan2(s, 0) });
  m.emit('dive', { p });
}

// Mãos e corpo do goleiro contra a bola (checado em subpassos).
export function keeperSave(m) {
  const b = m.ball;
  if (m.holder) return true;
  for (const T of m.teams) {
    const p = T.pl[0];
    if (p.off || p.cd > 0) continue;
    const s = T.dir;
    if (Math.abs(b.x - p.x) > 2.4 || Math.abs(b.z - p.z) > 3.4) continue;
    if (!inBox(p, s, b.x, b.z) || (p.act && p.act.k === 'fall')) continue;
    if (m.ctrl && m.ctrl.team === p.team && m.ctrl !== p) continue;
    // Recuo de companheiro: não pode usar as mãos.
    const backpass = m.kick.p && m.kick.team === p.team && m.kick.p !== p && m.kick.pass && !['headpass', 'throw'].includes(m.kick.kind) && m.lastTouch && m.lastTouch.team === p.team;
    if (backpass) continue;
    const a = p.act;
    let d;
    if (a && a.k === 'dive') {
      // Corpo esticado: segmento do quadril até as mãos
      const g = sat(a.t / 0.21);
      const L = 0.38 + 1.05 * g;
      const l = hyp(a.hx, a.hz) || 1;
      // As mãos vão até onde ele acha que a bola passa, no limite do alcance.
      const ext = a.tz === undefined ? L : clamp((a.tz - p.z) * a.side, 0.25, L);
      const hx = p.x + (a.hx / l) * ext;
      const hz = p.z + (a.hz / l) * ext;
      const hy = lerp(1.2, a.h, g);
      const y0 = lerp(0.9, Math.max(0.25, a.h * 0.72), g);
      d = seg3(b, p.x, y0, p.z, hx, hy, hz);
      d -= 0.13 + p.n.gk * 0.05;
    } else {
      const top = (a && (a.k === 'claim' || a.k === 'catch' || a.k === 'jump') ? 2.35 : 2.05) * p.hk + p.y;
      const arms = a && (a.k === 'scoop' || a.k === 'catch') ? 0.22 : 0;
      d = seg3(b, p.x, 0.2 + p.y, p.z, p.x, top, p.z) - (0.26 + p.n.gk * 0.12 + arms);
    }
    if (d > R) continue;
    if (m.ctrl === p && !m.shot) continue;
    const sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz);
    const shot = m.shot && m.shot.p.team !== p.team ? m.shot : null;
    if (sp < 1.2 && m.ctrl && m.ctrl.team !== p.team && hyp(b.x - m.ctrl.x, b.z - m.ctrl.z) < 0.5) continue;
    if (!touch(m, p, 'save')) return true;
    if (shot && !shot.done) {
      shot.done = true;
      const onT = Math.abs(b.z) < F.GW + 0.8;
      if (onT) {
        m.teams[shot.p.team].st.on++;
        p.sv++;
        T.st.sv++;
        p.note += 0.1 + shot.xg * 0.5;
        m.emit('save', { p, by: shot.p, xg: shot.xg, v: sp });
      }
    }
    const stretch = a && a.k === 'dive' ? 0.24 : 0;
    const hold = clamp(1.32 - sp / 30 + p.n.gk * 0.25 - stretch, 0.04, 0.99) * m.env.hold;
    if (m.rng.chance(hold)) {
      m.shot = null;
      grab(m, p);
      return true;
    }
    // Espalma para o lado, longe do gol.
    const side = Math.sign(b.z - p.z) || (m.rng.chance(0.5) ? 1 : -1);
    const v = clamp(sp * (0.26 + m.rng.next() * 0.22), 2.5, 11);
    b.vx = s * v * (0.25 + m.rng.next() * 0.55) * (Math.abs(b.z) > 1.7 && m.rng.chance(0.62) ? -0.9 : 1);
    b.vz = side * v * (0.6 + m.rng.next() * 0.5);
    b.vy = b.y > 1.4 ? 2.4 + m.rng.next() * 2 : 0.6 + m.rng.next() * 1.8;
    b.wx = b.wy = b.wz = 0;
    p.cd = 0.45;
    m.shot = null;
    m.ctrl = null;
    m.kick.live = false;
    m.emit('parry', { p, v: sp });
    return true;
  }
  return false;
}

function seg3(b, ax, ay, az, cx, cy, cz) {
  const dx = cx - ax;
  const dy = cy - ay;
  const dz = cz - az;
  const l = dx * dx + dy * dy + dz * dz || 1;
  const t = clamp(((b.x - ax) * dx + (b.y - ay) * dy + (b.z - az) * dz) / l, 0, 1);
  return Math.hypot(b.x - ax - dx * t, b.y - ay - dy * t, b.z - az - dz * t);
}

function grab(m, p) {
  gain(m, p);
  m.ctrl = null;
  m.holder = p;
  p.holdT = m.t;
  p.req = null;
  m.emit('catch', { p });
}

function bestOut(m, p, T) {
  let best = null;
  for (const o of passOptions(m, p)) {
    if (o.off || o.mode === 'through' || o.keep < 0.55) continue;
    const v = o.sc + m.rng.gauss(0, 0.005) + (o.mode === 'lob' ? (T.tac.style - 0.55) * 0.03 : 0.004);
    if (!best || v > best.v) best = { ...o, v };
  }
  return best;
}

function distribute(m, p, T, inp) {
  const s = T.dir;
  const b = m.ball;
  if (p.act) {
    p.sp = 0;
    return;
  }
  const held = m.t - p.holdT;
  if (inp && hyp(inp.x, inp.z) > 0.25) {
    p.dx = inp.x;
    p.dz = inp.z;
    p.sp = 3;
    const nx = p.x + p.dx * 0.3;
    const nz = p.z + p.dz * 0.3;
    if (!inBox(p, s, nx, nz)) p.sp = 0;
  } else {
    const out = held > 0.9 && p.x * s < -F.L + 10;
    p.dx = s;
    p.dz = 0;
    p.sp = out ? 2.2 : 0;
  }
  p.look = Math.atan2(s, 0);
  let q = null;
  if (inp) {
    if (inp.pass.r || inp.thr.r) {
      const o = passOptions(m, p, true).filter((k) => k.mode === 'pass');
      const a = hyp(inp.x, inp.z) > 0.25 ? Math.atan2(inp.x, inp.z) : p.face;
      o.sort((k, l) => score(k, a, p) - score(l, a, p));
      q = o[0] ? passReq(m, o[0]) : null;
    } else if (inp.lob.r || inp.shot.r) q = { kind: 'lob', x: p.x + s * 48, z: clamp(p.z + inp.z * 24, -28, 28), t: m.t };
    if (!q && held < 7) return;
  } else if (held < 1.3 + (p.seed % 1.2)) return;
  if (!q) {
    const o = bestOut(m, p, T);
    q = o ? passReq(m, o) : { kind: 'lob', x: p.x + s * 46, z: m.rng.gauss(0, 14), t: m.t };
  }
  const dir = Math.atan2(q.x - p.x, q.z - p.z);
  const far = hyp(q.x - p.x, q.z - p.z) > 27 || q.kind === 'lob';
  startAct(p, far ? 'punt' : 'gkthrow', { d: 0.75, c: 0.3, dir, fn: () => {
    if (m.holder !== p) return;
    m.holder = null;
    b.x = p.x + Math.sin(dir) * 0.5;
    b.z = p.z + Math.cos(dir) * 0.5;
    b.y = far ? 0.7 : 0.35;
    doKick(m, p, far ? { ...q, kind: 'lob' } : q, false, 'hand');
  } });
}
const score = (k, a, p) => {
  const d = Math.atan2(k.tx - p.x, k.tz - p.z) - a;
  return (1 - Math.cos(d)) * 20 + k.d * 0.1 - k.keep * 4;
};
export { launch, fireReq };
