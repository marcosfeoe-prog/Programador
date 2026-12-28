// Corpo dos jogadores: inércia, aderência, colisões, domínio de bola e chutes.
import { clamp, lerp, hyp, sat, angDiff, damp } from '../util.js';
import { F, R, setRolling, rollSpeed, rollTime, lobSpeed, solveShot } from './ball.js';
import { xgAt } from './match.js';

const DT = 1 / 60;

// ---------- movimento ----------
export function movePlayer(m, p) {
  const speed = hyp(p.vx, p.vz);
  const locked = p.act && p.act.lock;
  let wx = 0;
  let wz = 0;
  if (!locked && p.stun <= 0) {
    // Fôlego: energia da partida (en) e explosão de curto prazo (br).
    const tired = 0.8 + 0.2 * sat(p.en * 1.25);
    let vmax = p.vmax * tired * (p.sprint ? 0.86 + 0.14 * sat(p.br * 2) : 0.74);
    if (m.ctrl === p) vmax *= 0.885 + 0.075 * p.n.ctl;
    if (p.act && p.act.slow) vmax *= p.act.slow;
    let s = Math.min(p.sp, vmax);
    let dx = p.dx;
    let dz = p.dz;
    if (m.ctrl === p && !(p.act && p.act.k === 'kick')) {
      // Para virar ou parar, primeiro é preciso alcançar a bola.
      const b = m.ball;
      const bx = b.x + b.vx * 0.12 - p.x;
      const bz = b.z + b.vz * 0.12 - p.z;
      const d = hyp(bx, bz);
      const al = s > 0.5 ? (bx * dx + bz * dz) / (d || 1) : -1;
      if (d > 0.72 && al < 0.86) {
        const k = sat((d - 0.72) * 2.6) * (al < 0.3 ? 1 : 0.7);
        const c = Math.max(s, Math.min(vmax, hyp(b.vx, b.vz) + 1.8));
        wx = lerp(dx * s, (bx / d) * c, k);
        wz = lerp(dz * s, (bz / d) * c, k);
        s = -1;
      }
    }
    if (s >= 0) {
      wx = dx * s;
      wz = dz * s;
    }
  }
  if (!locked) {
    // Aceleração limitada: arrancar, frear e virar custam tempo.
    let ax = wx - p.vx;
    let az = wz - p.vz;
    const dv = hyp(ax, az);
    if (dv > 0.001) {
      const grip = m.env.grip;
      let along = speed > 0.4 ? (ax * p.vx + az * p.vz) / speed : dv;
      let lx = speed > 0.4 ? ax - (along * p.vx) / speed : 0;
      let lz = speed > 0.4 ? az - (along * p.vz) / speed : 0;
      const up = p.acc * Math.max(0.16, 1 - speed / (p.vmax * 1.06)) * (0.85 + 0.15 * p.en) * Math.sqrt(grip) * 1.25;
      const down = 9.5 * grip;
      const maxA = (along > 0 ? up : down) * DT;
      along = clamp(along, -maxA, maxA);
      const lm = hyp(lx, lz);
      const maxL = (8.5 + 2.5 * p.n.dri) * grip * DT;
      if (lm > maxL) {
        lx *= maxL / lm;
        lz *= maxL / lm;
      }
      if (speed > 0.4) {
        p.vx += (along * p.vx) / speed + lx;
        p.vz += (along * p.vz) / speed + lz;
      } else {
        p.vx += (ax / dv) * Math.min(dv, up * DT * 1.3);
        p.vz += (az / dv) * Math.min(dv, up * DT * 1.3);
      }
      // Escorregão: virada brusca em alta velocidade no piso molhado.
      if (grip < 0.85 && speed > 6.5 && lm > maxL * 14 && m.ctrl !== p && !p.act && m.rng.chance((1 - grip) * 0.012)) {
        startAct(p, 'fall', { d: 1.3, lock: true, slip: true });
        m.emit('slip', { p });
      }
    }
  }
  p.x += p.vx * DT;
  p.z += p.vz * DT;
  p.dist += speed * DT;
  p.mv = speed;

  // Orientação do corpo
  const look = p.look !== null && p.look !== undefined;
  let want = p.face;
  if (p.act && p.act.dir !== undefined) want = p.act.dir;
  else if (look && (speed < 4.6 || p.gk)) want = p.look;
  else if (speed > 0.5) want = Math.atan2(p.vx, p.vz);
  else if (hyp(p.dx, p.dz) > 0.2 && p.sp > 0.1) want = Math.atan2(p.dx, p.dz);
  if (!(p.act && p.act.lock && p.act.dir === undefined)) {
    const rate = lerp(11, 6.5, sat(speed / 8)) * (p.act && p.act.dir !== undefined ? 1.8 : 1);
    p.face += clamp(angDiff(p.face, want), -rate * DT, rate * DT);
  }

  // Desgaste proporcional ao relógio do jogo (partidas curtas cansam igual).
  const live = m.phase === 'play' || m.phase === 'set' || m.phase === 'dead';
  if (live) {
    const eff = 0.24 + 0.95 * Math.pow(speed / p.vmax, 2.2);
    p.en = Math.max(0.12, p.en - eff * m.env.tire * (1.35 - 0.75 * p.n.sta) * m.rate * DT * 0.0092);
  }
  if (p.sprint && speed > p.vmax * 0.72) p.br = Math.max(0, p.br - DT * (0.17 - 0.07 * p.n.sta) * m.env.tire);
  else p.br = Math.min(1, p.br + DT * (0.07 + 0.06 * p.n.sta) * (0.5 + 0.5 * p.en));

  // Vertical (salto)
  if (p.y > 0 || p.vy > 0) {
    p.y += p.vy * DT;
    p.vy -= 9.81 * DT;
    if (p.y <= 0) {
      p.y = 0;
      p.vy = 0;
    }
  }
  p.x = clamp(p.x, -F.L - 3.4, F.L + 3.4);
  p.z = clamp(p.z, -F.W - 3.4, p.off ? 60 : F.W + 3.4);
}

// Contato corpo a corpo entre jogadores.
export function collide(m) {
  const A = m.all;
  for (let i = 0; i < A.length; i++) {
    const p = A[i];
    if (p.off || (p.act && (p.act.k === 'fall' || p.act.k === 'slide' || p.act.k === 'dive'))) continue;
    for (let j = i + 1; j < A.length; j++) {
      const q = A[j];
      if (q.off || (q.act && (q.act.k === 'fall' || q.act.k === 'slide' || q.act.k === 'dive'))) continue;
      const dx = q.x - p.x;
      const dz = q.z - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > 0.42 || d2 < 1e-6) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const nz = dz / d;
      const pen = 0.648 - d;
      const sp = 0.6 + p.n.phy + (m.ctrl === p ? 0.12 : 0);
      const sq = 0.6 + q.n.phy + (m.ctrl === q ? 0.12 : 0);
      const wq = sp / (sp + sq);
      p.x -= nx * pen * (1 - wq);
      p.z -= nz * pen * (1 - wq);
      q.x += nx * pen * wq;
      q.z += nz * pen * wq;
      const vr = (q.vx - p.vx) * nx + (q.vz - p.vz) * nz;
      if (vr < 0) {
        const k = vr * 0.62;
        p.vx += nx * k * (1 - wq) * 1.4;
        p.vz += nz * k * (1 - wq) * 1.4;
        q.vx -= nx * k * wq * 1.4;
        q.vz -= nz * k * wq * 1.4;
        // Tranco no portador da bola pode desequilibrar ou virar falta.
        const c = m.ctrl;
        if (p.team !== q.team && c && (c === p || c === q) && vr < -2.6 && m.phase === 'play') {
          const o = c === p ? q : p;
          const beh = Math.cos(angDiff(c.face, Math.atan2(c.x - o.x, c.z - o.z))) > 0.5;
          if (m.rng.chance((beh ? 0.05 : 0.018) * Math.min(2, -vr / 3))) {
            startAct(c, 'fall', { d: 1.6, lock: true });
            m.foul(o, c, 0.25 + m.rng.next() * 0.35, beh);
          } else if (m.rng.chance(0.02 * (0.6 + o.n.phy - c.n.phy * 0.6))) c.bump = 0.4;
        }
      }
    }
  }
}

// ---------- ações ----------
export function startAct(p, k, o = {}) {
  p.act = { k, t: 0, d: 0.5, c: 0.12, done: false, ...o };
  return p.act;
}

export function runAct(m, p) {
  const a = p.act;
  a.t += DT;
  const b = m.ball;
  if (a.k === 'kick') {
    if (!a.done && a.t >= a.c) {
      a.done = true;
      const d = hyp(b.x - p.x, b.z - p.z);
      if (a.free || (d < 1.55 && b.y < 1.5 && !m.holder && m.phase !== 'dead')) a.fn();
    }
  } else if (a.k === 'throw' || a.k === 'gkthrow' || a.k === 'punt') {
    if (!a.done && a.t >= a.c) {
      a.done = true;
      if (a.fn) a.fn();
    }
  } else if (a.k === 'tackle') {
    if (!a.done && a.t >= a.c) {
      a.done = true;
      if (m.phase === 'play') standTackle(m, p);
    }
    if (a.t < 0.2) {
      const dx = b.x - p.x;
      const dz = b.z - p.z;
      const d = hyp(dx, dz) || 1;
      p.vx = damp(p.vx, (dx / d) * 5.4, 9, DT);
      p.vz = damp(p.vz, (dz / d) * 5.4, 9, DT);
    } else {
      p.vx *= 0.95;
      p.vz *= 0.95;
    }
  } else if (a.k === 'slide') {
    const s = Math.sin(a.dir);
    const c = Math.cos(a.dir);
    if (a.t < 0.62) {
      const v = a.v * Math.max(0, 1 - a.t / (0.85 / m.env.grip));
      p.vx = s * v;
      p.vz = c * v;
      if (m.phase === 'play' && !a.done) slideTackle(m, p, a, s, c);
    } else {
      p.vx *= 0.88;
      p.vz *= 0.88;
    }
  } else if (a.k === 'fall') {
    p.vx *= 0.95;
    p.vz *= 0.95;
  } else if (a.k === 'dive') {
    if (p.y <= 0 && a.t > 0.3) {
      p.vx *= 0.9;
      p.vz *= 0.9;
    }
  }
  if (a.t >= a.d) {
    p.act = null;
    if (a.end) a.end();
  }
}

// ---------- toques na bola ----------
export function touch(m, p, kind) {
  m.lastTouch = p;
  p.lastT = m.t;
  if (m.kick.p !== p) m.kick.live = false;
  if (m.offs.size) {
    if (m.offs.has(p)) {
      const T = m.T(p);
      m.offs.clear();
      T.st.of++;
      p.note -= 0.05;
      const line = m.lines[p.x > 0 ? 1 : 0];
      line.sig = { k: 'flag', until: m.t + 2.4 };
      m.emit('offside', { p });
      m.stop('offside', 1 - p.team, p.x, p.z);
      return false;
    }
    if (kind !== 'deflect') m.offs.clear();
  }
  return true;
}

// Ganha o controle da bola.
export function gain(m, p) {
  const k = m.kick;
  if (k.p && k.p !== p && m.t - k.t < 7 && !k.settled) {
    k.settled = true;
    if (k.p.team === p.team && k.pass) {
      k.p.ok++;
      m.T(p).st.ok++;
      p.from = { p: k.p, t: m.t };
    }
  } else if (!(m.ctrl && m.ctrl.team === p.team) && m.lastOwner && m.lastOwner.team !== p.team) p.from = null;
  if (m.lastOwner && m.lastOwner.team !== p.team) {
    p.from = null;
    m.emit('turnover', { p });
  }
  m.lastOwner = p;
  m.ctrl = p;
  p.recv = 0;
  p.think = 0.12 + m.T(p).ai.react * 0.7;
  p.own = m.t;
  k.to = null;
  if (m.shot && !m.shot.done && m.shot.p.team !== p.team) m.shot.done = true;
}

// Resolve quem toca a bola neste passo.
export function contact(m) {
  const b = m.ball;
  if (m.holder) return;
  const vb = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz);
  const c = m.ctrl;
  if (c) {
    const d = hyp(b.x - c.x, b.z - c.z);
    if (d > 2.3 || b.y > 1.5 || c.off || (c.act && (c.act.k === 'fall' || c.act.k === 'dive'))) m.ctrl = null;
  }
  // Trecho percorrido neste passo, para não atravessar ninguém.
  const sx = b.x - b.px;
  const sz = b.z - b.pz;
  const sl = sx * sx + sz * sz;
  let near = null;
  let nd = 9;
  let ny = b.y;
  for (const p of m.all) {
    if (p.off || p.cd > 0 || p.stun > 0) continue;
    const a = p.act;
    if (a && (a.k === 'fall' || a.k === 'slide' || a.k === 'dive' || a.k === 'tackle')) continue;
    if (p.miss === m.kick.id && m.kick.live !== false) continue;
    const t = sl > 1e-6 ? sat(((p.x - b.px) * sx + (p.z - b.pz) * sz) / sl) : 1;
    const x = b.px + sx * t;
    const z = b.pz + sz * t;
    let d = hyp(x - p.x, z - p.z);
    const y = lerp(b.py, b.y, t) - p.y;
    const reachY = a && a.k === 'jump' ? 2.0 * p.hk : 1.92 * p.hk;
    if (y > reachY) continue;
    let reach = m.ctrl === p ? 1.08 : y < 0.7 ? 0.82 : 0.62;
    if (m.kick.to === p) reach += 0.12;
    if (d > reach) continue;
    if (m.ctrl === p) d -= 0.22;
    if (d < nd) {
      nd = d;
      near = p;
      ny = y;
    }
  }
  if (!near) return;
  if (near === m.ctrl) return dribble(m, near);
  const p = near;

  // Bola alta: cabeceio ou peito
  if (ny > 1.32) return header(m, p, ny);

  const rel = Math.sqrt((b.vx - p.vx) ** 2 + b.vy ** 2 + (b.vz - p.vz) ** 2);
  const mine = m.kick.p && m.kick.team === p.team;
  const age = m.t - m.kick.t;

  if (m.ctrl && m.ctrl !== p) {
    // Adversário colado na bola: só rouba se ela estiver longe do pé do dono.
    const dc = hyp(b.x - m.ctrl.x, b.z - m.ctrl.z);
    if (m.ctrl.team === p.team) return;
    if (dc < nd + 0.58 && dc < 1.25) return;
    p.tk++;
    m.T(p).st.tk++;
  } else if (!mine && m.kick.live !== false && age < 4) {
    // Interceptação ou bloqueio: depende do tempo de reação e da velocidade.
    const block = m.kick.kind === 'shot';
    let pr = block ? (nd < 0.42 ? 0.72 : 0.22) : clamp(1.06 - (rel - 7) * 0.046 + p.n.def * 0.34 - (age < 0.18 ? 0.35 : 0) - (nd > 0.6 ? 0.12 : 0), 0.12, 0.97);
    if (block && age < 0.1) pr *= 0.6;
    if (!block && m.user.team === m.kick.team) pr *= m.lvl.cut;
    if (!m.rng.chance(pr)) {
      p.miss = m.kick.id;
      return;
    }
    if (block || rel > 17 + p.n.ctl * 6) return deflect(m, p, rel, block);
    p.note += 0.04;
  }
  if (rel > 21 + p.n.ctl * 8) return deflect(m, p, rel, false);

  // Chute ou passe de primeira que já estava pedido.
  if (!touch(m, p, 'control')) return;
  if (p.req && m.t - p.req.t < 0.9) {
    gain(m, p);
    fireReq(m, p, true);
    if (p.act && p.act.k === 'kick') return;
  }
  // Domínio: parte da velocidade da bola escapa conforme a técnica.
  const wasLoose = m.ctrl !== p;
  gain(m, p);
  const err = rel * (0.05 + 0.2 * (1 - p.n.ctl)) * (0.4 + m.rng.next() * 0.9) * (m.kick.to === p ? 0.75 : 1);
  const mine0 = m.user.sel === p && p.tchDir !== null && p.tchDir !== undefined;
  const dir = mine0 ? p.tchDir : hyp(p.dx, p.dz) > 0.2 && p.sp > 1 ? Math.atan2(p.dx, p.dz) : p.face;
  p.tchDir = null;
  const a = dir + m.rng.gauss(0, 0.5);
  b.vx = p.vx * 0.85 + Math.sin(a) * (0.6 + err);
  b.vz = p.vz * 0.85 + Math.cos(a) * (0.6 + err);
  b.vy = ny > 0.5 ? -1.2 : Math.min(1.2, err * 0.25);
  setRolling(b);
  p.touchT = m.t;
  p.cd = 0.05;
  if (wasLoose && rel > 6) m.emit('touch', { v: rel });
}

function deflect(m, p, rel, block) {
  const b = m.ball;
  if (!touch(m, p, 'deflect')) return;
  const nx = b.x - p.x;
  const nz = b.z - p.z;
  // Desvio de raspão (segue na mesma direção) ou bloqueio cheio (volta).
  const graze = m.rng.chance(block ? 0.5 : 0.3);
  const a = Math.atan2(-b.vx, -b.vz) + (graze ? Math.PI + (m.rng.chance(0.5) ? 1 : -1) * (0.35 + m.rng.next() * 0.6) : m.rng.gauss(0, 0.9));
  const v = rel * ((graze ? 0.42 : 0.18) + 0.3 * m.rng.next());
  b.vx = Math.sin(a) * v + p.vx * 0.5 + nx;
  b.vz = Math.cos(a) * v + p.vz * 0.5 + nz;
  b.vy = Math.abs(b.vy) * 0.3 + m.rng.next() * rel * 0.16;
  b.wx = b.wy = b.wz = 0;
  p.cd = 0.3;
  m.ctrl = null;
  m.emit('block', { p, v: rel });
  if (block && m.shot && !m.shot.done) {
    m.shot.done = true;
    p.note += 0.1;
  }
}

// Condução: o jogador toca a bola à frente em cada passada; entre os toques
// ela rola livre pela física e pode ser roubada.
function dribble(m, p) {
  const b = m.ball;
  if (p.act && (p.act.k === 'kick' || p.act.k === 'skill')) return;
  const d = hyp(b.x - p.x, b.z - p.z);
  if (p.req && d < 1.25 && b.y < 1.1) {
    fireReq(m, p, false);
    if (p.act && p.act.k === 'kick') return;
  }
  const since = m.t - (p.touchT || -9);
  const moving = hyp(p.dx, p.dz) > 0.2 && p.sp > 0.5;
  const dir = moving ? Math.atan2(p.dx, p.dz) : p.face;
  const sp = moving ? Math.min(p.sp, p.vmax) : 0;
  const v = hyp(b.vx, b.vz);
  const turn = v > 0.8 ? Math.abs(angDiff(Math.atan2(b.vx, b.vz), dir)) : 0;
  const T = lerp(0.24, p.sprint ? 0.5 : 0.36, sat(sp / 8));
  const ahead = ((b.x - p.x) * Math.sin(dir) + (b.z - p.z) * Math.cos(dir));
  const lag = moving && ahead < 0.2 + sp * 0.03;
  if (since < 0.1 || !(since > T || (turn > 0.35 && since > 0.12) || (lag && since > 0.14) || (!moving && v > p.mv + 0.6))) return;
  if (!touch(m, p, 'dribble')) return;
  const press = m.nearOpp && m.nearOpp.p === p ? m.nearOpp.d : 9;
  // Apertado, protege: encurta o toque.
  const lead = (moving ? 0.36 + sp * (p.sprint ? 0.07 : 0.042) : 0.4) * (press < 2 ? 0.8 : 1);
  const h = moving ? T : 0.22;
  // Velocidade média do corpo até o próximo toque, já com a inércia da virada.
  const dvx = Math.sin(dir) * sp - p.vx;
  const dvz = Math.cos(dir) * sp - p.vz;
  const can = Math.min(1, (4.6 * m.env.grip * h) / (hyp(dvx, dvz) || 1));
  const nvx = p.vx + dvx * can;
  const nvz = p.vz + dvz * can;
  let vx = (p.x + nvx * h + Math.sin(dir) * lead - b.x) / h;
  let vz = (p.z + nvz * h + Math.cos(dir) * lead - b.z) / h;
  const mg = hyp(vx, vz) || 1;
  const sF = Math.min(13, mg + (moving ? 0.5 * m.env.mu * 9.8 * h : 0)) / mg;
  const noise = (0.12 + 0.85 * (1 - p.n.ctl)) * (0.25 + sp * 0.12) * (press < 1.5 ? 1.45 : 1) * (p.bump ? 2.4 : 1);
  p.bump = 0;
  vx = vx * sF + m.rng.gauss(0, noise * 0.55);
  vz = vz * sF + m.rng.gauss(0, noise * 0.55);
  b.vx = vx;
  b.vz = vz;
  if (b.y > 0.3) b.vy = Math.min(b.vy, 0) - 0.4;
  else b.vy = 0;
  setRolling(b);
  p.touchT = m.t;
  p.foot = (p.foot || 1) * -1;
}

function standTackle(m, p) {
  const b = m.ball;
  const c = m.ctrl;
  const fx = p.x + Math.sin(p.face) * 0.55;
  const fz = p.z + Math.cos(p.face) * 0.55;
  const d = hyp(b.x - fx, b.z - fz);
  if (m.holder) return;
  if (!c || c.team === p.team) {
    if (d < 0.8 && b.y < 0.8 && c !== p && !c && touch(m, p)) {
      gain(m, p);
      p.touchT = m.t;
    }
    return;
  }
  const dc = hyp(b.x - c.x, b.z - c.z);
  const rel = Math.atan2(c.x - p.x, c.z - p.z);
  const behind = Math.cos(angDiff(c.face, rel)); // 1 = por trás
  if (d < 0.92 && b.y < 0.9) {
    const pr = clamp(0.28 + 0.46 * (p.n.def - c.n.dri) + (dc - 0.55) * 0.4 - Math.max(0, behind) * 0.2 + (0.5 - c.br) * 0.08, 0.08, 0.92);
    if (m.rng.chance(pr * (m.user.sel === c ? m.lvl.tk : 1))) {
      touch(m, p);
      p.tk++;
      m.T(p).st.tk++;
      if (m.rng.chance(0.55 + p.n.def * 0.25)) {
        gain(m, p);
        b.vx = p.vx * 0.5 + Math.sin(p.face) * 2.4;
        b.vz = p.vz * 0.5 + Math.cos(p.face) * 2.4;
        p.touchT = m.t;
      } else {
        const a = p.face + m.rng.gauss(0, 0.8);
        b.vx = Math.sin(a) * 5;
        b.vz = Math.cos(a) * 5;
        m.ctrl = null;
      }
      b.vy = 0.4;
      setRolling(b);
      c.cd = 0.4;
      c.stun = 0.18;
      m.emit('tackle', { p, on: c });
      return;
    }
  }
  // Errou a bola: pode ter pego o adversário.
  p.stun = 0.34 + 0.25 * (1 - p.n.def);
  const body = hyp(c.x - fx, c.z - fz);
  if (body < 0.85) {
    const pf = 0.13 + 0.24 * Math.max(0, behind) + 0.1 * (1 - p.n.def);
    if (m.rng.chance(pf)) {
      startAct(c, 'fall', { d: 1.7, lock: true });
      m.foul(p, c, 0.2 + m.rng.next() * 0.5, behind > 0.5);
    }
  }
}

function slideTackle(m, p, a, s, c) {
  const b = m.ball;
  const fx = p.x + s * 0.85;
  const fz = p.z + c * 0.85;
  const db = hyp(b.x - fx, b.z - fz);
  const o = m.ctrl && m.ctrl.team !== p.team ? m.ctrl : null;
  const dOpp = o ? hyp(o.x - fx, o.z - fz) : 9;
  if (!m.holder && b.y < 0.6 && db < 0.72 && (db < dOpp + 0.15 || dOpp > 0.7)) {
    a.done = true;
    touch(m, p);
    p.tk++;
    m.T(p).st.tk++;
    p.note += 0.05;
    m.ctrl = null;
    const an = a.dir + m.rng.gauss(0, 0.35);
    b.vx = Math.sin(an) * (6 + m.rng.next() * 3);
    b.vz = Math.cos(an) * (6 + m.rng.next() * 3);
    b.vy = 1 + m.rng.next() * 1.4;
    m.emit('tackle', { p, on: o, slide: true });
    if (o && dOpp < 1) {
      const beh = Math.cos(angDiff(o.face, a.dir)) > 0.55;
      startAct(o, 'fall', { d: 1.4, lock: true });
      if (m.rng.chance(beh ? 0.45 : 0.1)) m.foul(p, o, 0.45 + m.rng.next() * 0.35, beh);
    }
    return;
  }
  for (const q of m.opp(p.team).pl) {
    if (q.off || (q.act && q.act.k === 'fall') || q.y > 0.3) continue;
    if (hyp(q.x - fx, q.z - fz) < 0.55) {
      a.done = true;
      startAct(q, 'fall', { d: 1.8, lock: true });
      const beh = Math.cos(angDiff(q.face, a.dir)) > 0.4;
      if (q === m.ctrl || hyp(b.x - q.x, b.z - q.z) < 3.5) m.foul(p, q, clamp(0.5 + (a.v - 6) * 0.07 + m.rng.next() * 0.4, 0, 1), beh);
      return;
    }
  }
}

// ---------- cabeceio ----------
function header(m, p, y) {
  const b = m.ball;
  // Disputa: quem está no alcance e ganha no salto/força.
  let best = p;
  let bs = -9;
  for (const q of m.all) {
    if (q.off || q.stun > 0 || q.cd > 0 || (q.act && ['fall', 'slide', 'dive'].includes(q.act.k))) continue;
    if (hyp(q.x - b.x, q.z - b.z) > 0.95) continue;
    if (b.y - q.y > 2.05 * q.hk) continue;
    const s = q.n.hea * 1.1 + q.n.phy * 0.5 + (q.act && q.act.k === 'jump' ? 0.35 : 0) + (q.hk - 1) * 3 + m.rng.next() * 0.8;
    if (s > bs) {
      bs = s;
      best = q;
    }
  }
  p = best;
  if (!touch(m, p, 'header')) return;
  for (const q of m.all) if (q !== p && hyp(q.x - b.x, q.z - b.z) < 1.1) q.cd = Math.max(q.cd, 0.35);
  const T = m.T(p);
  const s = T.dir;
  const bx = p.x * s;
  const isUser = m.user.team === p.team && m.user.sel === p;
  const req = p.req && m.t - p.req.t < 1 ? p.req.kind : null;
  p.req = null;
  if (!p.act) startAct(p, 'head', { d: 0.4 });
  const dg = hyp(F.L - bx, p.z);
  const vb = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz);
  const free = m.pressure(p) > (isUser ? 1.3 : 2) && y < 1.8 * p.hk && vb < 25;
  const k0 = m.kick;
  if (free && (dg > 15 || isUser) && !req) {
    // Peito: amortece e fica com a bola; parte da velocidade escapa.
    gain(m, p);
    const er = vb * (0.05 + 0.16 * (1 - p.n.ctl)) * (0.4 + m.rng.next());
    const an = p.face + m.rng.gauss(0, 0.7);
    b.vx = p.vx + Math.sin(an) * (0.8 + er);
    b.vz = p.vz + Math.cos(an) * (0.8 + er);
    b.vy = -1;
    b.wx = b.wy = b.wz = 0;
    p.touchT = m.t;
    p.cd = 0.1;
    return;
  }
  if ((dg < 15 && Math.abs(p.z) < 13 && (req === 'shot' || !isUser)) || req === 'shot') {
    const sp = 9.5 + 6.5 * p.n.hea + hyp(b.vx, b.vz) * 0.14;
    const gz = keeperGap(m, p) * (1.4 + m.rng.next() * 1.5);
    const sol = solveShot(b, s * F.L, gz, 0.4 + m.rng.next() * 1.5, sp, { x: 0, y: 0, z: 0 }, m.env);
    const e = (0.07 + 0.13 * (1 - p.n.hea)) * (m.pressure(p) < 1.2 ? 1.5 : 1);
    registerShot(m, p, xgAt(bx, p.z) * 0.42, true);
    return launch(m, p, 'shot', rotErr(sol, m.rng.gauss(0, e), m.rng.gauss(0, e * 0.9)), { x: 0, y: 0, z: 0 }, { head: true });
  }
  // Defesa: afasta; caso contrário escora para o companheiro.
  let mate = null;
  let ms = 0;
  if (bx > -28 || req === 'pass') {
    for (const q of T.pl) {
      if (q === p || q.off || q.gk) continue;
      const d = hyp(q.x - p.x, q.z - p.z);
      if (d < 4 || d > 17) continue;
      const v = Math.min(m.pressure(q), 6) + (q.x * s - bx) * 0.12 + m.rng.next() * 2;
      if (v > ms) {
        ms = v;
        mate = q;
      }
    }
  }
  k0.cut = true;
  const e = 0.12 + 0.3 * (1 - p.n.hea);
  if (mate) {
    const d = hyp(mate.x - p.x, mate.z - p.z);
    const sol = solveShot(b, mate.x + mate.vx * 0.5, 0.4, mate.z + mate.vz * 0.5, 6 + d * 0.42, { x: 0, y: 0, z: 0 }, m.env);
    launch(m, p, 'headpass', rotErr(sol, m.rng.gauss(0, e * 0.6), m.rng.gauss(0, 0.05)), { x: 0, y: 0, z: 0 }, { to: mate, pass: true, head: true });
  } else {
    const a = Math.atan2(s, (Math.sign(p.z) || 1) * (0.5 + m.rng.next() * 0.7)) + m.rng.gauss(0, 0.35);
    const v = 9 + 5 * p.n.hea;
    launch(m, p, 'clear', { vx: Math.sin(a) * v, vy: 4.5 + m.rng.next() * 3, vz: Math.cos(a) * v }, { x: 0, y: 0, z: 0 }, { head: true });
  }
}

// Lado do gol mais aberto em relação ao goleiro (−1 ou 1).
export function keeperGap(m, p) {
  const k = m.keeper(1 - p.team);
  const gx = m.T(p).dir * F.L;
  const t = (gx - p.x) / ((k.x - p.x) || 0.01);
  const kz = t > 0 && t < 3 ? p.z + (k.z - p.z) * t : k.z;
  if (Math.abs(kz) < 0.35) return m.rng.chance(0.5) ? 1 : -1;
  return kz > 0 ? -1 : 1;
}

export function rotErr(v, h, up) {
  const c = Math.cos(h);
  const s = Math.sin(h);
  const x = v.vx * c - v.vz * s;
  const z = v.vx * s + v.vz * c;
  const flat = hyp(x, z);
  const el = Math.atan2(v.vy, flat) + up;
  const sp = Math.sqrt(flat * flat + v.vy * v.vy);
  const f = (Math.cos(el) * sp) / (flat || 1);
  return { vx: x * f, vz: z * f, vy: Math.max(0, Math.sin(el) * sp) };
}

export function registerShot(m, p, xg, head) {
  const T = m.T(p);
  p.sh++;
  T.st.sh++;
  T.st.xg += xg;
  m.shot = { p, t: m.t, xg, head, done: false };
  m.emit('shot', { p, xg, head });
}

// A bola sai do pé (ou cabeça, ou mão).
export function launch(m, p, kind, v, spin, o = {}) {
  const b = m.ball;
  b.vx = v.vx;
  b.vy = v.vy;
  b.vz = v.vz;
  if (spin === 'roll') setRolling(b);
  else {
    b.wx = spin.x;
    b.wy = spin.y;
    b.wz = spin.z;
  }
  b.t = m.rng.next() * 6;
  if (kind !== 'shot') m.shot = null;
  m.ctrl = null;
  m.holder = null;
  m.lastTouch = p;
  p.lastT = m.t;
  p.cd = 0.38;
  p.recv = 0;
  p.req = null;
  const setPiece = o.from;
  m.kick = { id: m.kick.id + 1, p, team: p.team, kind, t: m.t, to: o.to || null, x: b.x, z: b.z, pass: !!o.pass, live: true, tx: o.tx, tz: o.tz };
  if (o.pass) {
    p.pa++;
    m.T(p).st.pa++;
  }
  if (o.to) o.to.recv = m.t;
  // Fotografa a linha de impedimento no instante do passe.
  m.offs.clear();
  const T = m.T(p);
  if (setPiece !== 'throwin' && setPiece !== 'corner' && setPiece !== 'goalkick') {
    const s = T.dir;
    const xs = m.opp(p.team).pl.filter((q) => !q.off).map((q) => q.x * s).sort((a, c) => c - a);
    const line = Math.max(xs[1] === undefined ? 0 : xs[1], b.x * s, 0);
    for (const q of T.pl) if (q !== p && !q.off && q.x * s > line + 0.12) m.offs.add(q);
  }
  const sp = Math.sqrt(v.vx * v.vx + v.vy * v.vy + v.vz * v.vz);
  m.emit(o.head ? 'headed' : 'kick', { v: sp, kind, p });
  if (setPiece) {
    m.phase = 'play';
    m.phT = 0;
    m.restart.taken = true;
  }
}

// Executa o pedido de chute/passe guardado no jogador.
export function fireReq(m, p, first) {
  const q = p.req;
  if (!q) return;
  p.req = null;
  const b = m.ball;
  const sh = q.kind === 'shot';
  const tx = q.x !== undefined ? q.x : b.x + Math.sin(p.face);
  const tz = q.z !== undefined ? q.z : b.z + Math.cos(p.face);
  const dir = Math.atan2(tx - p.x, tz - p.z);
  const c = first ? 0.05 : sh ? 0.17 : q.kind === 'lob' || q.kind === 'cross' || q.kind === 'clear' ? 0.13 : 0.085;
  startAct(p, 'kick', { d: c + (sh ? 0.42 : 0.3), c, dir, slow: sh ? 0.55 : 0.75, kind: q.kind, pw: q.power || 0.5, fn: () => doKick(m, p, q, first) });
}

// Cálculo físico de cada tipo de batida.
export function doKick(m, p, q, first, from) {
  const b = m.ball;
  const env = m.env;
  const T = m.T(p);
  const s = T.dir;
  const press = from ? 0 : sat((2.6 - m.pressure(p)) / 2);
  const speed = from ? 0 : hyp(p.vx, p.vz) / 8;
  const rng = m.rng;
  if (m.lastTouch !== p && !touch(m, p)) return;
  const volley = b.y > 0.45 && !from ? 1 : 0;
  const kind = q.kind;

  if (kind === 'shot') {
    const bx = b.x * s;
    const dist = hyp(F.L - bx, b.z);
    const pw = clamp(q.power === undefined ? 0.7 : q.power, 0.12, 1);
    const sho = p.n.sho;
    const v = (13.5 + pw * (12.5 + 7 * sho)) * (volley ? 0.92 : 1) * (q.fin ? 0.86 : 1);
    let ty = q.y !== undefined ? q.y : 0.25 + Math.pow(pw, 2.1) * 2.15;
    const tz = q.gz !== undefined ? q.gz : 0;
    const foot = p.rec.foot === 'E' ? -1 : 1;
    // Batida colocada: efeito lateral que curva para dentro do gol.
    const curl = q.fin ? s * (Math.sign(tz) || foot) * 58 : foot * 9 * (0.5 + rng.next());
    const top = q.fin ? 6 : -4 + 16 * sho * (dist > 20 ? 1 : 0.3);
    const spin = { x: 0, y: curl, z: -s * top };
    const sol = solveShot(b, s * F.L, ty, tz, v, spin, env, m.user.team === p.team);
    const off = Math.abs(angDiff(p.face, Math.atan2(sol.vx, sol.vz)));
    let e = (0.022 + 0.085 * (1 - sho)) * (0.72 + 0.5 * pw) * (1 + 0.85 * press + 0.3 * speed + 0.7 * volley + (first ? 0.35 : 0) + Math.max(0, off - 0.6) * 0.5);
    if (from) e *= 0.62;
    if (T.user && m.user.sel === p) e *= 0.85;
    e *= 1 + (1 - env.grip) * 0.4;
    const el = rng.gauss(pw > 0.86 ? (pw - 0.86) * 0.35 : 0, e * 0.8);
    registerShot(m, p, from === 'penalty' ? 0.76 : xgAt(bx, b.z) * (1 - 0.35 * press));
    launch(m, p, 'shot', rotErr(sol, rng.gauss(0, e), el), spin, { from });
    return;
  }

  const to = q.to || null;
  let tx = q.x;
  let tz = q.z;
  const pas = p.n.pas;
  const eBase = (0.012 + 0.052 * (1 - pas)) * (1 + 0.8 * press + 0.25 * speed + (first ? 0.4 : 0) + 0.7 * volley);
  const dx = tx - b.x;
  const dz = tz - b.z;
  const d = Math.max(1.5, hyp(dx, dz));
  const ux = dx / d;
  const uz = dz / d;
  if (kind === 'pass' || kind === 'through') {
    const arr = q.arr || (kind === 'through' ? 4.6 : clamp(6.6 + d * 0.1, 7, 9.6));
    const v = Math.min(24, rollSpeed(d, arr, env) * (1 + rng.gauss(0, 0.03 + 0.05 * (1 - pas))) * (q.pk || 1));
    const a = rng.gauss(0, eBase);
    const c = Math.cos(a);
    const sn = Math.sin(a);
    launch(m, p, kind, { vx: (ux * c - uz * sn) * v, vz: (ux * sn + uz * c) * v, vy: v > 15 ? 0.8 : 0 }, 'roll', { to, pass: true, from, tx, tz });
    return;
  }
  if (kind === 'throw') {
    const v = Math.min(d * 0.82 + 3.4, 15.5);
    const sol = solveShot(b, tx, 0.9, tz, v, { x: 0, y: 0, z: 0 }, env);
    launch(m, p, 'throw', rotErr(sol, rng.gauss(0, 0.03), 0), { x: 0, y: 0, z: 0 }, { to, pass: true, from: from || undefined, tx, tz });
    return;
  }
  // Lançamento, cruzamento, chutão
  const cross = kind === 'cross';
  const ang = q.ang || (cross ? clamp(0.62 - d * 0.006, 0.36, 0.6) : clamp(0.86 - d * 0.007, 0.5, 0.8));
  const back = cross ? 14 : 28;
  const r = lobSpeed(d, ang, env, back, cross ? 1.7 : R);
  const v = r.v * (1 + rng.gauss(0, 0.016 + 0.04 * (1 - pas)));
  const a = rng.gauss(0, eBase * 0.95);
  const c = Math.cos(a);
  const sn = Math.sin(a);
  const foot = p.rec.foot === 'E' ? -1 : 1;
  const side = cross ? foot * 22 : 0;
  // Efeito lateral desloca a queda: compensa mirando um pouco para o outro lado.
  const comp = cross ? -side * 0.0022 * Math.min(1, d / 30) : 0;
  const vx = (ux * c - uz * sn) * Math.cos(ang) * v;
  const vz = (ux * sn + uz * c) * Math.cos(ang) * v;
  const cc = Math.cos(comp);
  const cs = Math.sin(comp);
  launch(m, p, kind, { vx: vx * cc - vz * cs, vz: vx * cs + vz * cc, vy: Math.sin(ang) * v }, { x: -uz * back, y: side, z: ux * back }, { to, pass: kind !== 'clear', from, tx, tz });
}

export { rollTime };
