// Traduz a entrada (teclado, controle ou toque) em ações do jogador ativo.
// inp = { x, z, sprint, pass, shot, lob, thr: {d, r, h}, skill, sw }
//   d = acabou de apertar, r = acabou de soltar, h = segundos segurado
import { clamp, hyp, sat, angDiff, lerp } from '../util.js';
import { F } from './ball.js';
import { xgAt } from './match.js';
import { startAct } from './body.js';
import { goTo, passOptions, passReq, cross, skill, playerThink, takeKick, aerial } from './ai.js';

const full = 0.85; // segundos para a barra de força encher
export const power = (h) => clamp(h / full, 0.08, 1);

export function userThink(m, p, inp) {
  if (p.act && p.act.lock) return;
  const T = m.T(p);
  const s = T.dir;
  const b = m.ball;
  const mag = hyp(inp.x, inp.z);
  const has = m.ctrl === p;
  const coming = m.kick.to === p && m.t - m.kick.t < 3 && !m.ctrl;

  // Carregando um passe ou chute, a alavanca mira e o corpo segue a corrida.
  const charge = has && [inp.pass, inp.shot, inp.lob, inp.thr].some((k) => k.h > 0 && !k.r);
  // Movimento: sem direção, a IA mantém o posicionamento/persegue a bola.
  if (!charge) p.aimRun = null;
  else if (!p.aimRun) p.aimRun = { x: p.mv > 0.8 ? p.vx / p.mv : Math.sin(p.face), z: p.mv > 0.8 ? p.vz / p.mv : Math.cos(p.face), sp: Math.max(p.mv, 1.5) };
  if (charge) {
    const R0 = p.aimRun;
    const k = mag > 0.25 ? 0.3 : 0;
    const ux = R0.x * (1 - k) + (mag ? inp.x / mag : 0) * k;
    const uz = R0.z * (1 - k) + (mag ? inp.z / mag : 0) * k;
    const l = hyp(ux, uz) || 1;
    p.dx = ux / l;
    p.dz = uz / l;
    p.sp = R0.sp;
    p.sprint = R0.sp > p.vmax * 0.76;
    p.look = null;
  } else if (mag > 0.25) {
    p.dx = inp.x / mag;
    p.dz = inp.z / mag;
    p.sprint = !!inp.sprint && p.br > 0.03;
    p.sp = p.sprint ? p.vmax : lerp(1.6, 6.1, sat((mag - 0.25) / 0.6));
    p.look = !has && !p.sprint && !m.T(p).att ? Math.atan2(b.x - p.x, b.z - p.z) : null;
    // Recepção: ele vai ao encontro do passe; a alavanca só puxa de leve e
    // escolhe para onde sai o primeiro toque. Na bola solta, se a alavanca
    // aponta mais ou menos para ela, corta a trajetória.
    p.tchDir = null;
    const ax = p.ip ? p.ip.x - p.x : 0;
    const az = p.ip ? p.ip.z - p.z : 0;
    const l = hyp(ax, az);
    const db = hyp(b.x - p.x, b.z - p.z) || 1;
    const loose = !coming && !m.ctrl && !m.holder && p.it < 2.5 && (p.dx * ax + p.dz * az > 0.35 * l || (p.dx * (b.x - p.x) + p.dz * (b.z - p.z)) / db > 0.8);
    if (!m.ctrl && !m.holder) aerial(m, p);
    if ((coming || loose) && p.ip) {
      p.tchDir = Math.atan2(inp.x, inp.z);
      if (l > 0.35) {
        const k = 0.12;
        const ux = (ax / l) * (1 - k) + p.dx * k;
        const uz = (az / l) * (1 - k) + p.dz * k;
        const n = hyp(ux, uz) || 1;
        p.dx = ux / n;
        p.dz = uz / n;
        const slack = p.ip.t - l / p.vmax;
        p.sp = slack > 0.7 && m.opp(p.team).t1 > p.ip.t + 0.7 ? 4.2 : p.vmax;
        p.sp = Math.min(p.sp, l * 2.6 + 1);
        p.sprint = p.sp > p.vmax * 0.76 && p.br > 0.03;
      } else p.sp = Math.min(p.sp, 2);
      p.look = Math.atan2(b.x - p.x, b.z - p.z);
    }
  } else if (has) {
    p.sp = 0;
    p.sprint = false;
  } else {
    const wasAct = p.act;
    playerThink(m, p);
    if (!wasAct && p.act && (p.act.k === 'tackle' || p.act.k === 'slide')) p.act = null; // botes são do usuário
  }
  if (p.act && p.act.k !== 'jump') return;

  const dir = mag > 0.25 ? Math.atan2(inp.x, inp.z) : p.face;
  const attack = has || coming || (m.ctrl === null && m.kick.team === p.team && m.t - m.kick.t < 3) || (!m.ctrl && hyp(b.x - p.x, b.z - p.z) < 3.4);
  if (attack) {
    if (inp.skill && has) {
      const a = mag > 0.25 && Math.abs(angDiff(p.face, dir)) > 0.35 ? dir : p.face + (m.rng.chance(0.5) ? 0.9 : -0.9);
      skill(m, p, a);
      return;
    }
    if (inp.shot.r) p.req = userShot(m, p, inp, s);
    else if (inp.pass.r || inp.thr.r) p.req = userPass(m, p, dir, inp.pass.r ? 'pass' : 'through', inp.pass.r ? inp.pass.h : inp.thr.h);
    else if (inp.lob.r) userLob(m, p, dir, T, power(inp.lob.h));
    return;
  }
  // Defesa
  if (inp.shot.d) startAct(p, 'tackle', { d: 0.46, c: 0.12, dir: Math.atan2(b.x - p.x, b.z - p.z) });
  else if (inp.lob.d) startAct(p, 'slide', { d: 1.35, lock: true, dir: mag > 0.25 ? dir : Math.atan2(b.x - p.x, b.z - p.z), v: Math.max(6.6, p.mv + 1.2) });
  // Segurar "enfiada" chama um companheiro para dobrar a marcação.
  T.tac.press = inp.thr.h > 0 ? 1 : T.basePress === undefined ? (T.basePress = T.tac.press) : T.basePress;
}

export function userShot(m, p, inp, s) {
  const pw = power(inp.shot.h);
  const mag = hyp(inp.x, inp.z);
  const d = hyp(F.L - p.x * s, p.z);
  // A componente lateral da alavanca escolhe o canto; sem ela, vai no canto aberto.
  let gz;
  if (mag > 0.3 && Math.abs(inp.z) > 0.25) gz = Math.sign(inp.z) * lerp(1.5, 3.3, sat((Math.abs(inp.z) - 0.25) / 0.6));
  else {
    const k = m.keeper(1 - p.team);
    gz = k.z > p.z * 0.1 ? -1.7 : 1.7;
  }
  return { kind: 'shot', t: m.t, power: pw, gz, fin: !!inp.sprint === false && pw < 0.62 && d > 9 && d < 26 };
}

// Escolhe o companheiro na direção apontada.
export function userPass(m, p, dir, mode, h) {
  const reach = lerp(12, 34, sat(h / 0.55));
  let best = null;
  let bs = 1e9;
  for (const o of passOptions(m, p, true)) {
    if (o.mode !== mode) continue;
    const a = Math.abs(angDiff(dir, Math.atan2(o.tx - p.x, o.tz - p.z)));
    if (a > 1.15) continue;
    const sc = a * a * 34 + Math.abs(o.d - reach) * (h > 0.25 ? 0.5 : 0.22) - o.keep * m.lvl.aim + (o.off ? 3 : 0);
    if (sc < bs) {
      bs = sc;
      best = o;
    }
  }
  if (best) return passReq(m, best);
  // Ninguém na direção: toca no espaço.
  const d = lerp(9, 26, sat(h / 0.6));
  return { kind: 'pass', t: m.t, x: clamp(p.x + Math.sin(dir) * d, -F.L, F.L), z: clamp(p.z + Math.cos(dir) * d, -F.W, F.W), to: null };
}

function userLob(m, p, dir, T, pw) {
  const s = T.dir;
  const wide = Math.abs(p.z) > 11 && p.x * s > 24;
  if (wide && Math.cos(angDiff(dir, Math.atan2(s * 0.6, -Math.sign(p.z)))) > 0.1) return cross(m, p, T, pw);
  const d = lerp(16, 50, pw);
  let best = null;
  let bs = 1e9;
  for (const q of T.pl) {
    if (q === p || q.off || q.gk) continue;
    const dq = hyp(q.x - p.x, q.z - p.z);
    if (dq < 9) continue;
    const a = Math.abs(angDiff(dir, Math.atan2(q.x - p.x, q.z - p.z)));
    if (a > 0.8) continue;
    const sc = a * 22 + Math.abs(dq - d) * 0.7;
    if (sc < bs) {
      bs = sc;
      best = q;
    }
  }
  if (best) {
    const tt = 1 + hyp(best.x - p.x, best.z - p.z) * 0.04;
    p.req = { kind: 'lob', t: m.t, x: clamp(best.x + best.vx * tt * 0.9 + s * 1.5, -F.L + 2, F.L - 2), z: clamp(best.z + best.vz * tt * 0.9, -F.W + 1.5, F.W - 1.5), to: best };
  } else p.req = { kind: 'lob', t: m.t, x: clamp(p.x + Math.sin(dir) * d, -F.L + 2, F.L - 2), z: clamp(p.z + Math.cos(dir) * d, -F.W + 2, F.W - 2), to: null };
}

// Bola parada do usuário: gira a mira com a alavanca e bate ao soltar o botão.
// Devolve os dados da mira para a tela desenhar.
export function userSetPiece(m, inp, dt) {
  const r = m.restart;
  const p = r.taker;
  if (!p || m.phase !== 'set' || r.ready === undefined || (p.act && p.act.go)) return null;
  const T = m.T(p);
  const s = T.dir;
  if (r.aim === null) r.aim = { a: r.a0, gz: 0, gy: 1 };
  const A = r.aim;
  const mag = hyp(inp.x, inp.z);
  const goal = r.type === 'penalty' || (r.type === 'freekick' && r.direct);
  if (goal) {
    // Mira direto no gol: lado e altura.
    const cam = inp.camAim || { x: inp.rx || 0, y: inp.ry || 0 };
    A.gz = clamp(A.gz + cam.x * s * dt * 4.6, -4.4, 4.4);
    A.gy = clamp(A.gy + cam.y * dt * 2.6, 0.15, 3);
    A.a = Math.atan2(s * F.L - r.x, A.gz - r.z);
  } else if (mag > 0.25) {
    const w = Math.atan2(inp.x, inp.z);
    A.a += clamp(angDiff(A.a, w), -2.6 * dt, 2.6 * dt);
    if (r.type === 'throwin') {
      const c = r.z > 0 ? Math.PI : 0;
      A.a = c + clamp(angDiff(c, A.a), -1.35, 1.35);
    }
  }
  if (!m.holder) p.face += angDiff(p.face, A.a) * Math.min(1, dt * 6);
  else if (p.act) p.act.dir = A.a;
  const btn = ['shot', 'pass', 'lob', 'thr'].find((k) => inp[k].r);
  const late = m.t - r.ready > 14;
  if (!btn && !late) return A;
  const h = btn ? inp[btn].h : 0.4;
  const pw = power(h);
  if (goal && (btn === 'shot' || late || r.type === 'penalty')) {
    takeKick(m, p, { kind: 'shot', t: m.t, power: r.type === 'penalty' ? 0.45 + pw * 0.45 : 0.45 + pw * 0.4, gz: A.gz, y: A.gy, fin: r.type !== 'penalty' && pw < 0.8 });
  } else if (r.type === 'throwin') {
    const q = userPass(m, p, A.a, 'pass', h);
    const d = hyp(q.x - p.x, q.z - p.z);
    if (d > 19) {
      q.x = p.x + ((q.x - p.x) / d) * 19;
      q.z = p.z + ((q.z - p.z) / d) * 19;
    }
    takeKick(m, p, q);
  } else if (btn === 'pass' || btn === 'thr') takeKick(m, p, userPass(m, p, A.a, 'pass', h));
  else {
    const d = lerp(18, 58, pw);
    const cr = r.type === 'corner' || (r.type === 'freekick' && r.x * s > 18);
    let x = r.x + Math.sin(A.a) * d;
    let z = r.z + Math.cos(A.a) * d;
    x = clamp(x, -F.L + 3, F.L - 2.5);
    z = clamp(z, -F.W + 2, F.W - 2);
    let to = null;
    let bd = 7;
    for (const q of T.pl) {
      const k = hyp(q.x - x, q.z - z);
      if (q !== p && !q.off && !q.gk && k < bd) {
        bd = k;
        to = q;
      }
    }
    takeKick(m, p, { kind: cr ? 'cross' : 'lob', t: m.t, x: to ? lerp(x, to.x, 0.6) : x, z: to ? lerp(z, to.z, 0.6) : z, to });
  }
  return null;
}
export { goTo, xgAt };
