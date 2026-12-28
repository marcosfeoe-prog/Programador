// Inteligência coletiva e individual: forma do time, pressão, marcação,
// apoio, infiltrações, tomada de decisão com a bola e bolas paradas.
import { clamp, lerp, hyp, sat, angDiff, smooth } from '../util.js';
import { F, R, rollSpeed, rollTime } from './ball.js';
import { FORMATIONS } from './tactics.js';
import { xgAt } from './match.js';
import { startAct, doKick, keeperGap, fireReq } from './body.js';

const alive = (p) => !p.off && !(p.act && p.act.k === 'fall');

// Tempo até o jogador alcançar a bola segundo a trajetória prevista.
export function interceptTime(m, p, out) {
  const path = m.path;
  const n = path.length;
  if (!n) return 9;
  const vmax = p.vmax * (0.84 + 0.16 * p.en);
  const maxY = p.gk ? 2.4 : 1.95;
  for (let i = 0; i < n; i++) {
    const q = path[i];
    if (q.y > maxY) continue;
    const dx = q.x - p.x;
    const dz = q.z - p.z;
    const d = hyp(dx, dz);
    // Quem já corre na direção certa chega antes.
    const vd = d > 0.1 ? (p.vx * dx + p.vz * dz) / d : 0;
    const t = q.t + 0.0001;
    const run = Math.max(0, vmax * t - (vmax - clamp(vd, -4, vmax)) * 0.36 * (1 - Math.exp(-t / 0.36)));
    if (run + 0.7 >= d) {
      if (out) {
        out.x = q.x;
        out.z = q.z;
        out.y = q.y;
        out.t = q.t;
      }
      return q.t;
    }
  }
  const q = path[n - 1];
  if (out) {
    out.x = q.x;
    out.z = q.z;
    out.y = q.y;
    out.t = q.t;
  }
  return q.t + hyp(q.x - p.x, q.z - p.z) / vmax;
}

// ---------- pensamento coletivo (10×/s) ----------
export function teamThink(m, T) {
  const b = m.ball;
  const O = m.opp(T.i);
  const s = T.dir;
  const owner = m.holder || m.ctrl;
  const ownTeam = owner ? owner.team : m.kick.t > m.t - 3.5 && m.kick.live !== false ? m.kick.team : m.lastTouch ? m.lastTouch.team : -1;
  const had = T.att;
  T.att = ownTeam === T.i;
  if (!T.att || !had) T.posT = m.t;
  T.ph = lerp(T.ph, T.att ? 1 : -1, 0.16);

  // Linha de impedimento que limita os atacantes deste time.
  const xs = [];
  for (const q of O.pl) if (!q.off) xs.push(q.x * s);
  xs.sort((a, c) => c - a);
  T.offX = Math.max(xs[1] === undefined ? 0 : xs[1], 0, b.x * s);

  // Tempos de chegada na bola
  T.chase = T.chase2 = null;
  let t1 = 99;
  let t2 = 99;
  for (const p of T.pl) {
    if (!alive(p)) {
      p.it = 99;
      continue;
    }
    p.ip = p.ip || { x: 0, z: 0, y: 0, t: 0 };
    p.it = interceptTime(m, p, p.ip);
    if (p.gk) continue;
    let t = p.it;
    if (m.offs.has(p) && m.kick.to !== p) t += 6;
    if (m.kick.to === p && m.t - m.kick.t < 3) t -= 0.5;
    if (t < t1) {
      t2 = t1;
      T.chase2 = T.chase;
      t1 = t;
      T.chase = p;
    } else if (t < t2) {
      t2 = t;
      T.chase2 = p;
    }
  }
  T.t1 = t1;

  if (m.ctrl && m.ctrl.team === T.i) m.nearOpp = nearestOpp(m, m.ctrl);
  shape(m, T);
  if (m.phase === 'play' && !T.att) defend(m, T, owner);
  else if (m.phase === 'play') support(m, T, owner);
}

function nearestOpp(m, p) {
  let d = 99;
  let o = null;
  for (const q of m.opp(p.team).pl) {
    if (!alive(q)) continue;
    const k = hyp(q.x - p.x, q.z - p.z);
    if (k < d) {
      d = k;
      o = q;
    }
  }
  return { p, d, o };
}

// Posição-base de cada vaga conforme bola, fase e tática.
function shape(m, T) {
  const s = T.dir;
  const b = m.ball;
  const bx = b.x * s;
  const f = FORMATIONS[T.form];
  const a = (T.ph + 1) / 2; // 0 defendendo, 1 atacando
  const ment = T.tac.ment;
  const line = (T.tac.line - 0.5) * 12 + ment * 2;
  const dDef = clamp(bx * 0.58 - 9.5 + line, -40, 8);
  const dAtt = clamp(bx * 0.6 - 17 + line * 0.7, -36, 13);
  const dl = lerp(dDef, dAtt, a);
  const len = lerp(31, 44 + ment * 1.5, a);
  const wid = lerp(19.5, 27 + T.tac.width * 6, a);
  const shift = lerp(0.46, 0.2, a);
  for (const p of T.pl) {
    if (p.off) continue;
    const [pos, fx, fz] = f[p.slot];
    if (pos === 'GOL') continue;
    let x = dl + fx * len;
    let z = fz * wid * s + b.z * shift;
    const seed = p.seed;
    // Movimentação constante e sutil para fugir da marcação.
    x += Math.sin(m.t * 0.5 + seed) * 1.6;
    z += Math.cos(m.t * 0.42 + seed * 1.7) * 1.8;
    if (a > 0.5) {
      const near = 1 - sat(Math.abs(b.z - fz * wid * s) / 30);
      if (pos === 'LD' || pos === 'LE') x += (6 + ment * 2.5) * near * smooth(-15, 25, bx); // apoio do lateral
      if (fx > 0.6) {
        x = Math.max(x, Math.min(bx + 4 + (fx - 0.6) * 22, 45));
        x = Math.min(x, T.offX - 0.4, 47);
      }
      if (fx > 0.9) z = lerp(z, clamp(z, -9, 9), 0.7);
      if (fx > 0.35 && fx <= 0.72 && bx > 20) x = Math.max(x, bx - 14 + fx * 10);
    } else if (fx < 0.3) x = Math.min(x, bx + 1);
    p.tx = clamp(x, -47, 47.5) * s;
    p.tz = clamp(z, -31.5, 31.5);
    p.tsp = 0;
    p.role = 'shape';
    p.mark = null;
  }
}

function defend(m, T, owner) {
  const s = T.dir;
  const b = m.ball;
  const O = m.opp(T.i);
  const gx = -F.L * s;
  const bx = b.x * s;
  const free = T.pl.filter((p) => alive(p) && !p.gk);
  // 1) Pressão na bola
  let press = null;
  if (owner && owner.team !== T.i && !m.holder) {
    let bd = 99;
    for (const p of free) {
      const goalSide = (p.x - owner.x) * s < 0.5 ? 0 : 3.2;
      const d = hyp(p.x - owner.x, p.z - owner.z) + goalSide + (p === T.press ? -1.2 : 0);
      if (d < bd) {
        bd = d;
        press = p;
      }
    }
    const hot = bx < -8 || T.tac.press > 0.35 || bd < 12;
    if (press && hot) {
      press.role = 'press';
      press.mark = owner;
    }
    // Dobra a marcação perto da área ou com pressão alta
    if ((bx < -34 && Math.abs(b.z) < 18) || T.tac.press > 0.72) {
      let sd = 14 + T.tac.press * 6;
      let c = null;
      for (const p of free) {
        if (p === press) continue;
        const d = hyp(p.x - owner.x, p.z - owner.z) + ((p.x - owner.x) * s < 0 ? 0 : 4);
        if (d < sd) {
          sd = d;
          c = p;
        }
      }
      if (c) {
        c.role = 'cover';
        c.mark = owner;
      }
    }
  } else if (!owner && T.chase) {
    T.chase.role = 'chase';
    press = T.chase;
  }
  T.press = press;
  // Contra o usuário, a dificuldade regula a folga e o atraso da marcação.
  const soft = m.user.team >= 0 && !T.user ? m.lvl : { gap: 1, lag: 0 };
  // 2) Marcação: cada adversário perigoso recebe o defensor livre mais próximo.
  const threats = O.pl
    .filter((q) => alive(q) && !q.gk && q !== owner && q.x * s < bx + 22)
    .map((q) => ({ q, k: -q.x * s - Math.abs(q.z) * 0.25 }))
    .sort((a, c) => c.k - a.k);
  const taken = new Set();
  for (const { q } of threats) {
    let best = null;
    let bd = 10.5;
    for (const p of free) {
      if (taken.has(p) || p.role !== 'shape') continue;
      const slotFx = FORMATIONS[T.form][p.slot][1];
      const d = hyp(p.tx - q.x, p.tz - q.z) * 0.75 + hyp(p.x - q.x, p.z - q.z) * 0.35 + (slotFx > 0.72 ? 7 : 0);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    if (!best) continue;
    taken.add(best);
    best.mark = q;
    const dg = hyp(gx - q.x, q.z) || 1;
    const dBall = hyp(q.x - b.x, q.z - b.z);
    const gap = soft.gap * clamp(1 + dBall * 0.07, 1.1, 3.6) * (q.x * s < -30 ? 0.65 : 1);
    // Marcador reage com atraso: quem se movimenta ganha espaço.
    const lagT = 0.42 - 0.22 * best.n.def + soft.lag;
    const mx = q.x - q.vx * lagT + ((gx - q.x) / dg) * gap;
    const mz = q.z - q.vz * lagT + ((0 - q.z) / dg) * gap;
    const w = q.x * s < -20 ? 0.88 : 0.62;
    best.tx = lerp(best.tx, mx, w);
    best.tz = lerp(best.tz, mz, w);
    if (q.run > 0) best.tsp = 9;
  }
}

function support(m, T, owner) {
  const s = T.dir;
  const b = m.ball;
  const bx = b.x * s;
  if (!owner && T.chase) {
    T.chase.role = 'chase';
    if (T.chase2 && (!m.kick.to || m.kick.to.team !== T.i)) T.chase2.role = 'shape';
  }
  const f = FORMATIONS[T.form];
  const running = T.pl.filter((p) => p.run > m.t).length;
  for (const p of T.pl) {
    if (!alive(p) || p.gk || p === owner || p.role === 'chase') continue;
    const fx = f[p.slot][1];
    // Infiltração nas costas da zaga
    if (p.run > m.t) {
      const ok = m.kick.team === T.i && m.t - m.kick.t < 2.5 && !m.ctrl;
      const lim = ok ? 49 : T.offX - 0.35 + (p.early || 0);
      p.tx = Math.min(p.runX, lim) * s;
      p.tz = p.runZ;
      p.tsp = 9.5;
      p.role = 'run';
      continue;
    }
    if (owner && !owner.gk && running < 3 && fx > 0.42 && p.br > 0.35 && bx > -18 && m.rng.chance((0.03 + fx * 0.075) * (1 + T.tac.ment * 0.2))) {
      const space = F.L - 4 - T.offX;
      if (space > 6 || bx > 26) {
        p.run = m.t + 1.6 + m.rng.next() * 1.1;
        p.runX = Math.min(T.offX + 9 + m.rng.next() * 8, F.L - 5);
        p.runZ = clamp(p.z * 0.62 + m.rng.gauss(0, 4), -24, 24);
        p.early = m.rng.chance(0.14 + 0.12 * (1 - p.n.dri)) ? 0.3 + m.rng.next() : -0.3;
        continue;
      }
    }
    // Área cheia quando o cruzamento está armado
    if (bx > 28 && Math.abs(b.z) > 12 && fx > 0.6) {
      const far = Math.sign(p.tz || 1) === Math.sign(b.z) ? 1 : -1;
      p.tx = Math.min(F.L - 6 - fx * 3 - (p.seed % 3), Math.max(T.offX - 0.4, bx - 1)) * s;
      p.tz = fx > 0.9 ? -Math.sign(b.z) * (1 + (p.seed % 4)) * (p.slot % 2 ? 1 : -0.6) : far * Math.sign(b.z) * -7 * (Math.abs(p.z - b.z) < 14 ? -1.4 : 1);
      p.tsp = 7;
      continue;
    }
    // Apoio: escolhe, em volta da vaga, o ponto mais livre e com linha de passe.
    if (owner && m.tick % 3 === p.slot % 3) {
      let bs = -9;
      let ox = 0;
      let oz = 0;
      const dO = hyp(p.tx - owner.x, p.tz - owner.z);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 6.283 + p.seed;
        const r = i === 0 ? 0 : fx > 0.5 ? 7 : 5;
        const x = p.tx + Math.cos(a) * r;
        const z = clamp(p.tz + Math.sin(a) * r, -32, 32);
        if (x * s > T.offX - 0.3 && fx > 0.5) continue;
        let near = 12;
        let lane = 6;
        for (const q of m.opp(T.i).pl) {
          if (q.off) continue;
          near = Math.min(near, hyp(q.x - x, q.z - z));
          lane = Math.min(lane, segDist(q.x, q.z, owner.x, owner.z, x, z));
        }
        const d = hyp(x - owner.x, z - owner.z);
        const sc = near * 0.5 + lane * 0.9 - Math.abs(d - Math.min(dO, 17)) * 0.13 - r * 0.12;
        if (sc > bs) {
          bs = sc;
          ox = x - p.tx;
          oz = z - p.tz;
        }
      }
      p.ox = lerp(p.ox || 0, ox, 0.4);
      p.oz = lerp(p.oz || 0, oz, 0.4);
    }
    p.tx += p.ox || 0;
    p.tz += p.oz || 0;
  }
}

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const l = dx * dx + dz * dz || 1;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / l, 0.06, 1);
  return hyp(px - ax - dx * t, pz - az - dz * t);
}

// ---------- pensamento individual ----------
export function goTo(p, x, z, sp, lookX, lookZ) {
  const dx = x - p.x;
  const dz = z - p.z;
  const d = hyp(dx, dz);
  if (d < 0.35) {
    p.sp = 0;
    p.dx = p.dz = 0;
  } else {
    p.dx = dx / d;
    p.dz = dz / d;
    p.sp = Math.min(sp, d * 2.4 + 0.4);
  }
  p.sprint = p.sp > p.vmax * 0.76;
  p.look = lookX === undefined ? null : Math.atan2(lookX - p.x, lookZ - p.z);
}

export function playerThink(m, p) {
  if (p.act && p.act.lock) return;
  const b = m.ball;
  const T = m.T(p);
  if (m.phase === 'goal') return celebrate(m, p);
  if (m.phase === 'dead' || m.phase === 'set' || m.phase === 'penwait') {
    const d = hyp(p.tx - p.x, p.tz - p.z);
    goTo(p, p.tx, p.tz, m.phase === 'dead' ? 2.4 : d > 9 ? 6.6 : d > 2.5 ? 4.2 : 1.7, b.x, b.z);
    return;
  }
  if (m.holder === p) return;
  if (m.ctrl === p) return carrier(m, p, T);

  // Impulsão para a bola aérea
  aerial(m, p);

  if (p.role === 'chase' || (m.kick.to === p && m.t - m.kick.t < 3 && !m.ctrl)) {
    const q = p.ip || b;
    const late = p.it > 0.1;
    // Ataca a bola em vez de esperar, se houver adversário por perto.
    goTo(p, q.x, q.z, late ? p.vmax : 5, b.x, b.z);
    const slack = q.t - hyp(q.x - p.x, q.z - p.z) / p.vmax;
    if (slack > 0.7 && m.opp(p.team).t1 > q.t + 0.7) p.sp = Math.min(p.sp, 4.2);
    p.sprint = p.sp > p.vmax * 0.76;
    // Já decide antes de receber: chute de primeira na área.
    if (m.kick.to === p && !p.req && hyp(b.x - p.x, b.z - p.z) < 3.2 && b.y < 1.2 && p.pre !== m.kick.id) {
      p.pre = m.kick.id;
      const xg = xgAt(p.x * T.dir, p.z);
      if (xg > 0.16 && m.rng.chance(0.35 + p.n.sho * 0.35)) p.req = shotReq(m, p);
    }
    return;
  }
  if (p.role === 'press' || p.role === 'cover') return presser(m, p, T);

  const d = hyp(p.tx - p.x, p.tz - p.z);
  let sp = p.tsp || (d > 13 ? 7.4 : d > 6 ? 5.6 : d > 2 ? 3.4 : 1.4);
  if (!T.att && d > 5 && p.x * T.dir > b.x * T.dir + 2) sp = Math.max(sp, 6.8); // recomposição
  sp *= 0.72 + 0.28 * p.en;
  goTo(p, p.tx, p.tz, sp, b.x, b.z);
}

export function aerial(m, p) {
  if (p.y > 0 || p.act || m.ctrl || m.holder) return;
  const b = m.ball;
  if (b.y < 1.3) return;
  if (hyp(b.x - p.x, b.z - p.z) > 6) return;
  for (let i = 2; i < 6; i++) {
    const q = m.path[i];
    if (!q || q.y < 1.75 || q.y > 2.75) continue;
    if (hyp(q.x - p.x - p.vx * q.t, q.z - p.z - p.vz * q.t) < 0.8) {
      if (q.t > 0.36 || q.t < 0.12) continue;
      p.vy = clamp(2.2 + (q.y - 1.8) * 1.6, 2.2, 3 + p.n.hea * 0.5);
      p.y = 0.01;
      startAct(p, 'jump', { d: 0.62 });
      return;
    }
  }
}

function presser(m, p, T) {
  const o = p.mark;
  const b = m.ball;
  if (!o || !alive(o)) return;
  const gx = -F.L * T.dir;
  const dg = hyp(gx - o.x, o.z) || 1;
  const d = hyp(b.x - p.x, b.z - p.z);
  const gs = (p.x - o.x) * T.dir < 0.4; // entre a bola e o gol
  const lead = clamp(d * 0.09, 0, 0.75);
  const cov = p.role === 'cover' ? 3.4 : clamp(d * 0.35, 0.25, 1.7);
  const x = o.x + o.vx * lead + ((gx - o.x) / dg) * cov;
  const z = o.z + o.vz * lead + ((0 - o.z) / dg) * cov;
  const near = d < 3 && gs;
  goTo(p, x, z, near ? Math.max(4.6, o.mv + 0.8) : p.vmax, b.x, b.z);
  if (!near) p.sprint = p.br > 0.12;
  if (p.act || p.stun > 0 || p.role === 'cover' && d > 1.2) return;
  if (m.t < (p.nt || 0)) return;
  const fx = p.x + Math.sin(p.face) * 0.5;
  const fz = p.z + Math.cos(p.face) * 0.5;
  const db = hyp(b.x - fx, b.z - fz);
  if (db < 1.05 && b.y < 0.7) {
    p.nt = m.t + 0.3 + T.ai.react * 1.4;
    const loose = hyp(b.x - o.x, b.z - o.z) > 0.95;
    const inBox = p.x * T.dir < -F.L + F.PBX && Math.abs(p.z) < F.PBZ;
    if (m.rng.chance((loose ? 0.72 : 0.28) + T.tac.press * 0.16 - (inBox ? 0.12 : 0) - (p.yc ? 0.1 : 0))) startAct(p, 'tackle', { d: 0.46, c: 0.12, dir: Math.atan2(b.x - p.x, b.z - p.z) });
  } else if (d < 2.6 && d > 1.4 && o.mv > 6 && !gs && m.rng.chance(0.05 + (p.yc ? 0 : 0.05))) {
    p.nt = m.t + 2;
    const a = Math.atan2(b.x + b.vx * 0.22 - p.x, b.z + b.vz * 0.22 - p.z);
    startAct(p, 'slide', { d: 1.35, lock: true, dir: a, v: Math.max(6.4, p.mv + 1) });
  }
}

function celebrate(m, p) {
  const g = m.goalInfo;
  if (!g) return;
  const sc = g.scorer;
  if (p.team !== g.team || p.gk) {
    if (p.team !== g.team) goTo(p, p.x, p.z, 0);
    else goTo(p, p.tx, p.tz, 2);
    p.sad = p.team !== g.team;
    return;
  }
  const s = m.T(p).dir;
  if (g.own || !sc) return goTo(p, p.x, p.z, 0);
  if (p === sc) {
    const cx = s * (F.L - 4);
    const cz = (Math.sign(p.z) || 1) * (F.W - 5);
    if (hyp(cx - p.x, cz - p.z) > 2.2 && m.phT < 3) goTo(p, cx, cz, 6.4);
    else {
      goTo(p, p.x, p.z, 0);
      if (!p.act) startAct(p, 'celebrate', { d: 9, v: sc.celeb || 0 });
    }
  } else if (hyp(sc.x - p.x, sc.z - p.z) > 1.7 + (p.slot % 4) * 0.5) goTo(p, sc.x, sc.z, 6.2);
  else {
    goTo(p, p.x, p.z, 0, sc.x, sc.z);
    if (!p.act) startAct(p, 'celebrate', { d: 9, v: 2 });
  }
}

// Valor de uma posição para o ataque (0..1), na mesma moeda do xG.
const val = (bx, z) => {
  const u = sat((bx + F.L) / (2 * F.L));
  return 0.01 + 0.02 * u + 0.12 * u * u * u + 0.6 * xgAt(bx, z) * (1 - 0.004 * Math.abs(z));
};

export function shotReq(m, p) {
  const T = m.T(p);
  const g = keeperGap(m, p);
  const d = hyp(F.L - p.x * T.dir, p.z);
  const fin = d > 11 && d < 24 && m.rng.chance(0.28 + p.n.sho * 0.3);
  return {
    kind: 'shot', t: m.t,
    power: clamp(0.5 + d * 0.013 + m.rng.gauss(0, 0.09), 0.4, 0.97),
    y: Math.abs(m.rng.gauss(0.55, 0.65)) + 0.15 + (d > 18 ? 0.25 : 0),
    gz: g * clamp(m.rng.gauss(2.75, 0.4), 1.2, 3.45), fin,
  };
}

// Avalia todas as opções de passe do portador. Usado pela IA e na mira do usuário.
export function passOptions(m, p, wantDir) {
  const T = m.T(p);
  const s = T.dir;
  const b = m.ball;
  const O = m.opp(p.team).pl;
  const env = m.env;
  const here = val(p.x * s, p.z);
  const out = [];
  for (const q of T.pl) {
    if (q === p || !alive(q)) continue;
    if (q.gk && p.x * s > -15) continue;
    const d0 = hyp(q.x - b.x, q.z - b.z);
    if (d0 < 3 || d0 > 52) continue;
    const isOff = q.x * s > T.offX + 0.25 && q.x * s > b.x * s;
    const modes = q.gk ? ['pass'] : ['pass', 'through', 'lob'];
    for (const mode of modes) {
      if (mode === 'through' && !(q.run > m.t || (q.mv > 3.5 && q.vx * s > 2)) && !wantDir) continue;
      if (mode === 'lob' && d0 < 19) continue;
      if (mode !== 'lob' && d0 > 34) continue;
      const arr = mode === 'through' ? 4.6 : clamp(6.6 + d0 * 0.1, 7, 9.6);
      let tx = q.x;
      let tz = q.z;
      let tt = 0.6;
      let v0 = 10;
      for (let it = 0; it < 2; it++) {
        const d = Math.max(2, hyp(tx - b.x, tz - b.z));
        if (mode === 'lob') tt = 0.9 + d * 0.042;
        else {
          v0 = Math.min(24, rollSpeed(d, arr, env));
          tt = rollTime(d, v0, env) + 0.08;
        }
        const k = mode === 'through' ? 1 : 0.85;
        if (mode === 'through') {
          const rx = q.run > m.t ? s * 0.92 : q.vx / (q.mv || 1);
          const rz = q.run > m.t ? clamp((q.runZ - q.z) * 0.06, -0.4, 0.4) : q.vz / (q.mv || 1);
          tx = q.x + rx * (q.vmax * 0.86 * tt + 0.5);
          tz = q.z + rz * (q.vmax * 0.86 * tt + 0.5);
        } else {
          tx = q.x + q.vx * tt * k;
          tz = q.z + q.vz * tt * k;
        }
      }
      if (Math.abs(tz) > F.W - 1 || Math.abs(tx) > F.L - 1.2) {
        if (mode === 'through') continue;
        tx = clamp(tx, -F.L + 1.5, F.L - 1.5);
        tz = clamp(tz, -F.W + 1.2, F.W - 1.2);
      }
      const dx = tx - b.x;
      const dz = tz - b.z;
      const d = hyp(dx, dz) || 1;
      // Risco de interceptação ao longo da linha
      let keep = 1;
      let near = 14;
      for (const o of O) {
        if (!alive(o)) continue;
        const u = ((o.x - b.x) * dx + (o.z - b.z) * dz) / (d * d);
        near = Math.min(near, hyp(o.x + o.vx * tt * 0.6 - tx, o.z + o.vz * tt * 0.6 - tz));
        if (u < 0.02) continue;
        // No fim da linha quem recebe tem a frente: conta só o corte no caminho.
        const k = clamp(u, 0.03, 0.88);
        if (mode === 'lob' && !(k * d < 2)) continue;
        const cx = b.x + dx * k;
        const cz = b.z + dz * k;
        const od = hyp(o.x + o.vx * 0.2 - cx, o.z + o.vz * 0.2 - cz);
        const tb = mode === 'lob' ? tt * k : tt * k * (0.82 + 0.18 * k);
        const r0 = Math.max(0, od - 0.8);
        const to = r0 / 6.9 + (r0 > 0 ? 0.2 + 0.3 * (1 - Math.exp(-r0 / 2)) : 0);
        const mg = to - tb;
        keep *= 1 - 0.92 / (1 + Math.exp(mg * 9 + 0.4));
      }
      // Bola longa: quem estiver a poucos metros da queda disputa pelo alto.
      if (mode === 'lob') keep *= (0.9 - 0.006 * d * (1 - p.n.pas)) / (1 + Math.exp((4 - near + Math.max(0, tt - 0.9) * 3) * 0.62));
      else keep *= 1 - 0.42 * Math.exp(-near / 1.5);
      keep *= 1 - (0.05 + 0.004 * d) * (1 - p.n.pas);
      const gainV = val(clamp(tx * s, -F.L, F.L - 1), tz);
      const lose = 0.02 + val(-tx * s, -tz) * 0.8;
      const open = Math.min(near, 9) * 0.0028;
      let sc = keep * (gainV + open) - (1 - keep) * lose;
      // Verticalidade: progredir vale mais quanto mais tempo a posse se arrasta.
      sc += clamp(dx * s, -20, 25) * (0.0005 + Math.min(0.0012, (m.t - (T.posT || m.t)) * 0.00007)) * keep;
      if (mode === 'lob') sc -= 0.014;
      if (q.gk) sc -= 0.02;
      out.push({ q, mode, tx, tz, keep, sc, d, off: isOff, arr, near, here });
    }
  }
  return out;
}

function carrier(m, p, T) {
  const s = T.dir;
  const b = m.ball;
  const O = m.opp(p.team).pl;
  const bx = p.x * s;
  const no = nearestOpp(m, p);
  p.think -= 1 / 60;
  if (p.act && p.act.k === 'kick') return;

  if (p.think <= 0) {
    p.think = 0.16 + T.ai.react * 0.55 + m.rng.next() * 0.1;
    const held = m.t - (p.own || 0);
    const press = no.d;
    const noise = () => m.rng.gauss(0, T.ai.noise * 0.55);
    // --- chute ---
    const xg = xgAt(bx, p.z);
    let block = 1;
    const gx = s * F.L;
    for (const o of O) {
      if (!alive(o) || o.gk) continue;
      const k = segDist(o.x, o.z, p.x, p.z, gx, 0);
      const ahead = (o.x - p.x) * s;
      if (ahead > 0.3 && k < 1.6) block *= ahead < 4 ? 0.72 : 0.86;
    }
    const aligned = Math.cos(angDiff(p.face, Math.atan2(gx - p.x, -p.z)));
    let shot = xg * block * (0.75 + 0.5 * p.n.sho) * (aligned > 0 ? 1 : 0.6) + (bx > 24 && xg > 0.018 ? 0.07 + 0.016 * T.tac.style : -0.05) + noise() * 0.5;
    if (T.press100 && bx > 20) shot += 0.03;
    // --- passe ---
    const opts = passOptions(m, p);
    let best = null;
    const eye = 0.82 + 0.16 * p.n.pas;
    for (const o of opts) {
      if (o.off && m.rng.chance(eye)) continue;
      let sc = o.sc + noise();
      if (o.mode === 'lob') sc += (T.tac.style - 0.5) * 0.012 - 0.004;
      if (o.mode === 'through') sc += 0.006 + (T.tac.style - 0.5) * 0.01;
      if (o.q === p.fromP && held < 1.5) sc -= 0.006;
      if (!best || sc > best.v) best = { ...o, v: sc };
    }
    // --- condução ---
    let dv = -9;
    let da = p.face;
    const goalA = Math.atan2(gx - p.x, -p.z);
    for (let i = -4; i <= 4; i++) {
      const a = goalA + i * 0.42;
      const dx = Math.sin(a);
      const dz = Math.cos(a);
      const nx = p.x + dx * 6;
      const nz = p.z + dz * 6;
      if (Math.abs(nz) > F.W - 1 || Math.abs(nx) > F.L - 1.2) continue;
      let r = 1;
      for (const o of O) {
        if (!alive(o)) continue;
        const ox = o.x + o.vx * 0.3 - p.x;
        const oz = o.z + o.vz * 0.3 - p.z;
        const al = ox * dx + oz * dz;
        const la = Math.abs(ox * dz - oz * dx);
        if (al < -0.6 || al > 8) continue;
        r *= 1 - 0.8 * Math.exp(-(la * la) / 5) * (1 - al / 12) * (1.18 - 0.5 * p.n.dri);
      }
      const turn = Math.abs(angDiff(p.face, a));
      const sc = r * (val(clamp(nx * s, -F.L, F.L - 2), nz) + dx * s * 0.005) - (1 - r) * (0.02 + val(-p.x * s, -p.z) * 0.8) - turn * 0.003 + (Math.abs(angDiff(p.da || a, a)) < 0.3 ? 0.003 : 0);
      if (sc > dv) {
        dv = sc;
        da = a;
        p.clear = r;
      }
    }
    dv += noise() * 0.6 - (held > 3.2 ? (held - 3.2) * 0.006 : 0) + (T.press100 ? 0 : 0);
    p.da = da;

    // --- decisão ---
    const wide = Math.abs(p.z) > 13 && bx > 28;
    if (shot > dv && (!best || shot > best.v)) {
      p.req = shotReq(m, p);
    } else if (wide && m.rng.chance((bx > 40 ? 0.5 : 0.2) * (press < 1.2 ? 1.3 : 1)) && T.pl.some((q) => q !== p && alive(q) && q.x * s > Math.max(31, bx - 8) && Math.abs(q.z) < 12)) {
      cross(m, p, T);
    } else if (press < 2.2 && bx < -26 && (!best || best.keep < 0.62)) {
      p.req = { kind: 'clear', t: m.t, x: p.x + s * (34 + m.rng.next() * 12), z: clamp(p.z * 1.4 + m.rng.gauss(0, 6), -31, 31) };
    } else if (best && best.v > dv + (press > 4 && held < 0.7 ? 0.004 : 0) && (held > 0.28 || press < 2)) {
      p.req = passReq(m, best);
    } else if (!p.act && press < 2.6 && press > 1 && p.n.dri > 0.45 && bx > -5 && no.o && (no.o.x - p.x) * s > 0 && m.rng.chance(0.12 + p.n.dri * 0.12)) {
      skill(m, p, da + (m.rng.chance(0.5) ? 0.9 : -0.9));
    }
  }
  // Move enquanto decide
  const a = p.da === undefined ? Math.atan2(s, 0) : p.da;
  const open = (p.clear || 0.5) > 0.72;
  p.dx = Math.sin(a);
  p.dz = Math.cos(a);
  // Desvia da linha lateral/fundo
  if (Math.abs(p.z) > F.W - 2 && p.dz * p.z > 0) p.dz *= 0.1;
  if (bx > F.L - 3 && p.dx * s > 0) p.dx *= 0.1;
  const l = hyp(p.dx, p.dz) || 1;
  p.dx /= l;
  p.dz /= l;
  p.sprint = open && no.d > 1.6 && bx > -20 && p.br > 0.25;
  p.sp = p.sprint ? p.vmax : no.d > 5 ? 5.4 : 5.9;
  p.look = null;
}

export function passReq(m, o) {
  if (o.mode === 'lob') return { kind: 'lob', t: m.t, x: o.tx, z: o.tz, to: o.q };
  return { kind: o.mode, t: m.t, x: o.tx, z: o.tz, to: o.q, arr: o.arr };
}

export function cross(m, p, T, power) {
  const s = T.dir;
  let best = null;
  let bs = -9;
  for (const q of T.pl) {
    if (q === p || !alive(q) || q.gk || q.x * s < 30) continue;
    const sc = Math.min(m.pressure(q), 4) * 0.6 + xgAt(q.x * s, q.z) * 6 + q.n.hea + m.rng.next();
    if (sc > bs) {
      bs = sc;
      best = q;
    }
  }
  const tz = best ? best.z + best.vz * 0.9 : -Math.sign(p.z) * 3;
  const tx = best ? clamp((best.x + best.vx * 0.9) * s, 38, F.L - 4) * s : s * (F.L - 8);
  p.req = { kind: 'cross', t: m.t, x: tx, z: tz * (power === undefined ? 1 : lerp(0.4, 1.5, power)), to: best };
}

// Drible: corpo para um lado, bola para o outro. Congela marcadores próximos.
export function skill(m, p, dir) {
  if (p.act || m.ctrl !== p || (p.skT && m.t - p.skT < 0.9)) return false;
  p.skT = m.t;
  startAct(p, 'skill', { d: 0.4, c: 0.12, dir, side: angDiff(p.face, dir) > 0 ? 1 : -1 });
  const b = m.ball;
  const v = 5.4 + p.n.dri * 2.2;
  b.vx = Math.sin(dir) * v;
  b.vz = Math.cos(dir) * v;
  b.vy = 0;
  p.vx = p.vx * 0.55 + Math.sin(dir) * 3;
  p.vz = p.vz * 0.55 + Math.cos(dir) * 3;
  p.touchT = m.t;
  p.br = Math.max(0, p.br - 0.08);
  for (const o of m.opp(p.team).pl) {
    if (!alive(o) || hyp(o.x - p.x, o.z - p.z) > 2.9) continue;
    if (m.rng.chance(clamp(0.42 + 0.55 * (p.n.dri - o.n.def), 0.12, 0.9))) {
      o.stun = Math.max(o.stun, 0.28 + m.rng.next() * 0.28);
      o.nt = m.t + 0.6;
    }
  }
  m.emit('skill', { p });
  return true;
}

// ---------- bolas paradas ----------
export function placeRestart(m, r) {
  const T = m.teams[r.team];
  const O = m.opp(r.team);
  const s = T.dir;
  const rng = m.rng;
  const b = m.ball;
  const set = (p, x, z) => {
    p.tx = clamp(x, -F.L - 1.5, F.L + 1.5);
    p.tz = clamp(z, -F.W - 1.2, F.W + 1.2);
  };
  for (const t of [T, O]) {
    t.att = t === T;
    t.ph = t === T ? 0.7 : -0.7;
    const xs = m.opp(t.i).pl.filter((q) => !q.off).map((q) => q.x * t.dir).sort((a, c) => c - a);
    t.offX = Math.max(xs[1] || 0, 0, b.x * t.dir);
    if (r.type === 'kickoff') t.offX = 0;
    shape(m, t);
    const g = t.pl[0];
    set(g, -t.dir * (F.L - (b.x * t.dir < 0 ? 1.4 : 5)), clamp(b.z * 0.12, -2.4, 2.4));
  }
  const near = (list, x, z, skip) => list.filter((p) => alive(p) && !p.gk && !(skip && skip.has(p))).sort((a, c) => hyp(a.x - x, a.z - z) - hyp(c.x - x, c.z - z));
  const used = new Set();
  let tk = null;
  const field = T.pl.filter((p) => !p.off && !p.gk);
  const bestBy = (f) => field.slice().sort((a, c) => f(c) - f(a))[0];

  if (r.type === 'kickoff') {
    for (const t of [T, O]) {
      for (const p of t.pl) {
        if (p.off || p.gk) continue;
        const [, fx, fz] = FORMATIONS[t.form][p.slot];
        set(p, (-36 + fx * 32) * t.dir, fz * 24 * t.dir);
        if (t !== T && hyp(p.tx, p.tz) < F.CR + 0.6) p.tx = -(F.CR + 0.8) * t.dir;
      }
    }
    const f = field.slice().sort((a, c) => FORMATIONS[T.form][c.slot][1] - FORMATIONS[T.form][a.slot][1]);
    tk = f[0];
    set(tk, -0.35 * s, 0.1);
    if (f[1]) set(f[1], -7 * s, 4);
  } else if (r.type === 'throwin') {
    const z = Math.sign(r.z);
    tk = near(T.pl, r.x, r.z)[0];
    used.add(tk);
    set(tk, r.x, z * (F.W + 0.35));
    const mates = near(T.pl, r.x, r.z, used);
    const spots = [[7, 7], [-7, 8], [13, 4], [3, 15]];
    mates.slice(0, 4).forEach((p, i) => set(p, r.x + spots[i][0] * s + rng.gauss(0, 1.2), z * (F.W - spots[i][1]) + rng.gauss(0, 1.2)));
    const def = near(O.pl, r.x, r.z);
    def.slice(0, 4).forEach((p, i) => {
      const q = mates[i];
      if (q) set(p, q.tx - 1.9 * O.dir, q.tz + z * -0.8);
    });
  } else if (r.type === 'goalkick') {
    tk = T.pl[0].off ? field[0] : T.pl[0];
    set(tk, r.x - s * 1.6, r.z);
    for (const p of field) {
      const [, fx, fz] = FORMATIONS[T.form][p.slot];
      set(p, (-37 + fx * 46) * s, fz * 26 * s);
    }
    for (const p of O.pl) {
      if (p.off || p.gk) continue;
      const [, fx, fz] = FORMATIONS[O.form][p.slot];
      set(p, (-14 + fx * 36 + (O.tac.press - 0.5) * 10) * O.dir, fz * 22 * O.dir);
    }
  } else if (r.type === 'corner') {
    const z = Math.sign(r.z);
    tk = bestBy((p) => p.n.pas * 1.2 - p.n.hea * 0.5 + (T.kicker === p.rec.id ? 5 : 0));
    used.add(tk);
    set(tk, s * (F.L + 0.5), z * (F.W + 0.7));
    const order = field.filter((p) => p !== tk).sort((a, c) => c.n.hea - a.n.hea);
    const pts = [[F.L - 6.5, -z * 1.5], [F.L - 9.5, z * 1.8], [F.L - 5.2, z * 3.4], [F.L - 10.5, -z * 5], [F.L - 13, z * 0.5], [F.L - 19.5, -z * 3], [F.L - 9, z * 22]];
    order.forEach((p, i) => {
      if (i < pts.length) set(p, s * pts[i][0] + rng.gauss(0, 0.7), pts[i][1] + rng.gauss(0, 0.8));
      else set(p, s * (2 - (i - pts.length) * 5), (i % 2 ? 1 : -1) * 9);
    });
    const dO = O.pl.filter((p) => !p.off && !p.gk).sort((a, c) => c.n.hea - a.n.hea);
    dO.forEach((p, i) => {
      if (i < 5) set(p, s * (pts[i][0] + 1.1), pts[i][1] * 0.86);
      else if (i === 5) set(p, s * (F.L - 0.8), z * 3.3);
      else if (i === 6) set(p, s * (F.L - 5), z * 6.2);
      else if (i === 7) set(p, s * (F.L - 16), z * 2);
      else if (i === 8) set(p, s * (F.L - 12), z * 14);
      else set(p, s * 14, -z * 6);
    });
    set(O.pl[0], s * (F.L - 1), -z * 0.6);
  } else if (r.type === 'penalty') {
    tk = m.pens ? m.pens.order[r.team][m.pens.n[r.team] % m.pens.order[r.team].length] : bestBy((p) => p.n.sho * 1.3 + p.n.pas * 0.3 + (T.kicker === p.rec.id ? 5 : 0));
    set(tk, r.x - s * 3.4, 1.2);
    let i = 0;
    for (const p of m.all) {
      if (p.off || p === tk || p.gk) continue;
      if (m.pens) set(p, -4 + (i % 10) * 0.8 * 1.1 - 2, (p.team === 0 ? 1 : -1) * 6 + (i % 2) * 0.9);
      else {
        const a = -1 + (i / 18) * 2;
        set(p, s * (F.L - F.PBX - 1.5 - (i % 3) * 1.4), a * 15);
      }
      i++;
    }
    set(O.pl[0], s * (F.L - 0.25), 0);
    if (m.pens) set(T.pl[0], F.L - 16, 24);
  } else {
    // Falta: direta se estiver em zona de chute.
    const d = hyp(F.L - r.x * s, r.z);
    r.direct = !r.indirect && d < 31 && r.x * s > 18 && Math.abs(r.z) < 24;
    const wideCross = !r.direct && r.x * s > 18;
    tk = r.direct || wideCross ? bestBy((p) => (r.direct ? p.n.sho : p.n.pas) + p.n.pas * 0.5 + (T.kicker === p.rec.id ? 5 : 0)) : r.x * s < -34 ? T.pl[0] : near(T.pl, r.x, r.z)[0];
    if (tk.off) tk = field[0];
    used.add(tk);
    const gx = s * F.L;
    const a = Math.atan2(gx - r.x, -r.z);
    set(tk, r.x - Math.sin(a) * 2.2, r.z - Math.cos(a) * 2.2);
    if (r.direct || wideCross) {
      const n = r.direct ? clamp(Math.round(6 - (d - 16) * 0.16), 2, 5) : 2;
      const wall = near(O.pl, r.x, r.z).slice(0, n);
      const cz = r.direct ? Math.sign(r.z || 1) * 1.6 : 0;
      const wa = Math.atan2(gx - r.x, cz - r.z);
      wall.forEach((p, i) => {
        const o = (i - (n - 1) / 2) * 0.62;
        set(p, r.x + Math.sin(wa) * F.CR + Math.cos(wa) * o, r.z + Math.cos(wa) * F.CR - Math.sin(wa) * o);
        p.wall = true;
        used.add(p);
      });
      const atk = field.filter((p) => p !== tk).sort((q, w) => w.n.hea - q.n.hea).slice(0, 6);
      const lineX = Math.max(r.x * s + F.CR + 1, F.L - 17);
      atk.forEach((p, i) => set(p, s * (Math.min(lineX, F.L - 8) - 0.6), (i - 2.5) * 4 - Math.sign(r.z) * 2));
      const df = O.pl.filter((p) => !p.off && !p.gk && !used.has(p)).slice(0, 7);
      df.forEach((p, i) => set(p, s * (Math.min(lineX, F.L - 8) + 0.7), (i - 3) * 4 - Math.sign(r.z) * 2));
      set(O.pl[0], s * (F.L - 1.2), -Math.sign(r.z || 1) * (r.direct ? 1 : 0.2));
    } else {
      for (const p of O.pl) {
        if (p.off || p.gk) continue;
        const dx = p.tx - r.x;
        const dz = p.tz - r.z;
        const q = hyp(dx, dz) || 1;
        if (q < F.CR) set(p, r.x + (dx / q) * (F.CR + 0.5), r.z + (dz / q) * (F.CR + 0.5));
      }
    }
  }
  if (r.type !== 'penalty' || !m.pens) for (const p of m.all) if (p.gk && p.team !== r.team && p.off) p.tx = p.x;
  r.taker = tk;
  r.a0 = r.type === 'throwin' ? Math.atan2(s * 0.6, -Math.sign(r.z)) : Math.atan2(s * F.L - r.x, (r.type === 'corner' ? 0 : 0) - r.z);
  tk.run = 0;
}

// Cobrança: espera o batedor chegar; IA decide, usuário mira.
export function restartThink(m, inp) {
  const r = m.restart;
  const p = r.taker;
  const T = m.teams[r.team];
  if (!p || p.off) return;
  const b = m.ball;
  const here = hyp(p.tx - p.x, p.tz - p.z) < 0.6;
  const user = T.user && m.user.team === T.i && inp;
  if (r.type === 'throwin' && here && !m.holder) {
    m.holder = p;
    startAct(p, 'throw', { d: 99, c: 98, idle: true });
    p.act.dir = r.a0;
  }
  if (p.act && p.act.go) return;
  if (r.ready === undefined && here) r.ready = m.t;
  if (r.ready === undefined) {
    if (m.phT > 5) {
      p.x = p.tx;
      p.z = p.tz;
    }
    return;
  }
  if (user && !m.cfg.autoSet) return; // user.js cuida da mira
  if (m.t - r.ready < r.wait) return;
  aiTake(m, r, p, T);
}

export function takeKick(m, p, q, run = 0.3) {
  const r = m.restart;
  const b = m.ball;
  const type = r.type;
  if (type === 'throwin') {
    startAct(p, 'throw', { d: 0.55, c: 0.24, go: true, dir: Math.atan2(q.x - p.x, q.z - p.z), fn: () => {
      m.holder = null;
      b.y = 2.1;
      doKick(m, p, { ...q, kind: 'throw' }, false, 'throwin');
      p.x -= 0;
    } });
    return;
  }
  // Corrida curta até a bola e batida
  const tx = q.kind === 'shot' ? m.T(p).dir * F.L : q.x;
  const tz = q.kind === 'shot' ? q.gz || 0 : q.z;
  const a = Math.atan2(tx - b.x, tz - b.z);
  const dist = hyp(b.x - p.x, b.z - p.z);
  const c = clamp(dist / 5.2, 0.22, 0.95) + 0.05;
  const sx = p.x;
  const sz = p.z;
  const ex = b.x - Math.sin(a) * 0.45 + Math.cos(a) * 0.18;
  const ez = b.z - Math.cos(a) * 0.45 - Math.sin(a) * 0.18;
  p.vx = (ex - sx) / c;
  p.vz = (ez - sz) / c;
  startAct(p, 'kick', { d: c + 0.45, c, go: true, lock: true, free: true, dir: a, runup: c - 0.18, kind: q.kind, pw: q.power || 0.5, fn: () => {
    p.vx *= 0.3;
    p.vz *= 0.3;
    doKick(m, p, q, false, type);
  } });
  if (type === 'penalty') m.emit('penrun', { p });
}

function aiTake(m, r, p, T) {
  const s = T.dir;
  const rng = m.rng;
  if (r.type === 'penalty') {
    const side = rng.chance(0.5) ? 1 : -1;
    const c = rng.chance(0.08) ? 0.1 : 1;
    takeKick(m, p, { kind: 'shot', power: 0.56 + rng.next() * 0.24, y: 0.3 + Math.abs(rng.gauss(0, 0.6)), gz: side * c * clamp(rng.gauss(2.75, 0.35), 1.6, 3.3), t: m.t });
    return;
  }
  if (r.type === 'corner') {
    if (rng.chance(0.12)) {
      const q = T.pl.filter((o) => o !== p && alive(o) && !o.gk).sort((a, c) => hyp(a.x - p.x, a.z - p.z) - hyp(c.x - p.x, c.z - p.z))[0];
      takeKick(m, p, { kind: 'pass', x: q.x, z: q.z, to: q, t: m.t });
      return;
    }
    const c = T.pl.filter((o) => o !== p && alive(o) && o.x * s > F.L - 14 && Math.abs(o.z) < 9);
    const q = c.length ? rng.pick(c) : null;
    takeKick(m, p, { kind: 'cross', x: q ? q.x + s * 0.8 : s * (F.L - 7), z: q ? q.z * 0.8 : rng.gauss(0, 2.4), to: q, t: m.t });
    return;
  }
  if (r.type === 'freekick' && r.direct && rng.chance(0.72)) {
    // Por cima da barreira, com curva
    const g = Math.sign(r.z || 1) * (rng.chance(0.65) ? 1 : -1);
    takeKick(m, p, { kind: 'shot', power: 0.62 + rng.next() * 0.16, y: 1.5 + rng.next() * 0.65, gz: g * (2.3 + rng.next() * 0.9), fin: true, t: m.t });
    return;
  }
  if (r.type === 'freekick' && r.x * s > 18) {
    cross(m, p, T);
    const q = p.req;
    p.req = null;
    takeKick(m, p, q);
    return;
  }
  // Demais: melhor passe disponível; tiro de meta pode ir longo.
  T.offX = r.type === 'throwin' || r.type === 'goalkick' ? 99 : T.offX;
  let list = passOptions(m, p).filter((o) => !o.off);
  if (r.type === 'throwin') list = list.filter((o) => o.mode === 'pass' && o.d < 19);
  let best = null;
  for (const o of list) {
    const v = o.sc + rng.gauss(0, 0.006) + (r.type === 'goalkick' && o.mode === 'lob' ? (T.tac.style - 0.35) * 0.05 : 0);
    if (!best || v > best.v) best = { ...o, v };
  }
  if (r.type === 'kickoff') best = list.filter((o) => o.mode === 'pass' && o.tx * s < 0).sort((a, c) => c.keep - a.keep)[0] || best;
  if (!best) {
    const q = T.pl.filter((o) => o !== p && alive(o) && !o.gk).sort((a, c) => hyp(a.x - p.x, a.z - p.z) - hyp(c.x - p.x, c.z - p.z))[r.type === 'goalkick' ? 5 : 0];
    if (!q) return;
    best = { mode: r.type === 'goalkick' ? 'lob' : 'pass', tx: q.x, tz: q.z, q, arr: 5 };
  }
  takeKick(m, p, passReq(m, best));
}
export { fireReq, R };
