// Física da bola: gravidade, arrasto (com crise do arrasto), efeito Magnus,
// flutuação ("folha seca"), vento, quique com atrito, rolamento, traves e redes.
import { puddleAt } from './env.js';

export const F = {
  L: 52.5, W: 34, // meia-linha lateral e meia-linha de fundo
  GW: 3.66, GH: 2.44, GD: 2, // meia-largura, altura e profundidade do gol
  PBX: 16.5, PBZ: 20.16, SBX: 5.5, SBZ: 9.16, PS: 11, CR: 9.15,
};
export const R = 0.11;
const M = 0.43;
const AREA = Math.PI * R * R;
export const G = 9.81;
const POST = 0.06;

export function newBall() {
  return { x: 0, y: R, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, in: 0, t: 0 };
}

export function copyBall(a, b) {
  b.x = a.x; b.y = a.y; b.z = a.z;
  b.vx = a.vx; b.vy = a.vy; b.vz = a.vz;
  b.wx = a.wx; b.wy = a.wy; b.wz = a.wz;
  b.in = a.in; b.t = a.t;
  return b;
}

// Coeficiente de arrasto: ~0,47 em baixa velocidade e ~0,2 após a crise.
const dragCoef = (v) => 0.2 + 0.27 / (1 + Math.exp((v - 12) / 1.5));

// Faz a bola rolar sem escorregar.
export function setRolling(b) {
  b.wx = b.vz / R;
  b.wz = -b.vx / R;
}

// Avança a bola em dt. `hit` (opcional) recebe eventos de contato.
export function stepBall(b, dt, env, hit, solids = true) {
  b.t += dt;
  const hw = b.y < 0.3 ? 0.25 : Math.min(1, 0.45 + b.y * 0.11); // vento cresce com a altura
  const rx = b.vx - env.wx * hw;
  const ry = b.vy;
  const rz = b.vz - env.wz * hw;
  const v = Math.sqrt(rx * rx + ry * ry + rz * rz);
  const air = b.y > R + 0.02;
  let ax = 0;
  let ay = 0;
  let az = 0;
  if (v > 0.1) {
    const k = (0.5 * env.rho * AREA) / M;
    const d = k * dragCoef(v) * v * (air ? 1 : 0.8);
    ax -= d * rx;
    ay -= d * ry;
    az -= d * rz;
    const w = Math.sqrt(b.wx * b.wx + b.wy * b.wy + b.wz * b.wz);
    if (air && w > 1 && v > 3) {
      const cl = Math.min(0.32, (0.95 * R * w) / v);
      const f = (k * cl * v) / w;
      ax += f * (b.wy * rz - b.wz * ry);
      ay += f * (b.wz * rx - b.wx * rz);
      az += f * (b.wx * ry - b.wy * rx);
    }
    // Sem rotação e em alta velocidade, a costura faz a bola flutuar.
    if (air && w < 9 && v > 17) {
      const s = k * 0.055 * v * (1 - w / 9);
      ax += s * rz * Math.sin(b.t * 11.3 + 0.8);
      az -= s * rx * Math.sin(b.t * 11.3 + 0.8);
      ay += s * v * 0.6 * Math.sin(b.t * 8.1);
    }
  }
  ay -= G;
  b.vx += ax * dt;
  b.vy += ay * dt;
  b.vz += az * dt;
  const wd = Math.exp(-dt * (air ? 0.22 : 0.8));
  b.wx *= wd;
  b.wy *= wd;
  b.wz *= wd;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;

  if (b.y <= R) ground(b, dt, env, hit);
  if (solids && Math.abs(b.x) > F.L - 1) goalFrame(b, dt, hit);
}

function ground(b, dt, env, hit) {
  b.y = R;
  const pud = puddleAt(env, b.x, b.z);
  // Velocidade do ponto de contato com o gramado.
  let ux = b.vx + R * b.wz;
  let uz = b.vz - R * b.wx;
  if (b.vy < -0.55) {
    const vn = -b.vy;
    const e = env.e * (1 - 0.45 * pud) * (vn < 2 ? 0.75 + vn * 0.125 : 1);
    b.vy = vn * e;
    // Impulso de atrito limitado pelo atrito de escorregamento (I = 2/3·m·r²).
    const u = Math.sqrt(ux * ux + uz * uz);
    if (u > 0.01) {
      const j = Math.min(env.slide * (1 + e) * vn, u / 2.5) / u;
      b.vx -= ux * j;
      b.vz -= uz * j;
      b.wz -= (1.5 * ux * j) / R;
      b.wx += (1.5 * uz * j) / R;
    }
    if (pud > 0.2) {
      b.vx *= 1 - 0.3 * pud;
      b.vz *= 1 - 0.3 * pud;
    }
    if (hit && vn > 1.2) hit('bounce', vn, pud);
    if (b.vy < 0.45) b.vy = 0;
    return;
  }
  b.vy = 0;
  const u = Math.sqrt(ux * ux + uz * uz);
  if (u > 0.06) {
    const f = Math.min(env.slide * G * dt, u / 2.5);
    ux /= u;
    uz /= u;
    b.vx -= ux * f;
    b.vz -= uz * f;
    b.wz -= (1.5 * ux * f) / R;
    b.wx += (1.5 * uz * f) / R;
  }
  const v = Math.sqrt(b.vx * b.vx + b.vz * b.vz);
  const dec = (env.mu + pud * 0.3) * G * dt;
  if (v <= dec) {
    b.vx = b.vz = b.wx = b.wz = 0;
    return;
  }
  const s = (v - dec) / v;
  b.vx *= s;
  b.vz *= s;
  if (u <= 0.06) setRolling(b);
}

// Traves (cilindros) e redes (planos com mola e amortecimento).
function goalFrame(b, dt, hit) {
  const s = b.x > 0 ? 1 : -1;
  const px = b.x * s - F.L; // > 0 além da linha
  const pr = R + POST;
  if (px > -pr && px < pr) {
    // Traves verticais
    if (b.y < F.GH + POST * 2) {
      for (const q of [-1, 1]) {
        const dz = b.z - q * (F.GW + POST);
        const d = Math.sqrt(px * px + dz * dz);
        if (d < pr && d > 1e-5) bounceOff(b, (px / d) * s, 0, dz / d, pr - d, 0.62, hit, 'post');
      }
    }
    // Travessão
    if (Math.abs(b.z) < F.GW + POST * 2) {
      const dy = b.y - (F.GH + POST);
      const d = Math.sqrt(px * px + dy * dy);
      if (d < pr && d > 1e-5) bounceOff(b, (px / d) * s, dy / d, 0, pr - d, 0.62, hit, 'post');
    }
  }
  if (px <= 0) {
    b.in = 0;
    return;
  }
  if (!b.in) {
    const prev = (b.x - b.vx * dt) * s - F.L;
    if (prev <= 0.02 && Math.abs(b.z) < F.GW + 0.02 && b.y < F.GH) b.in = 1;
  }
  const top = b.y / F.GH;
  const back = 2.0 - 0.85 * Math.min(1, top); // a rede do fundo é inclinada
  if (b.in) {
    // Mola da rede: segura a bola e quase não devolve energia.
    const spring = (d, vn) => (vn > 0 ? d * 95 + vn * 9 : vn < -0.9 ? vn * 26 : d * 40);
    let touched = 0;
    const vx = b.vx * s;
    if (px > back - R) {
      b.vx -= s * spring(px - back + R, vx) * dt;
      touched = vx;
    }
    const az = Math.abs(b.z);
    if (az > F.GW - R) {
      const q = Math.sign(b.z);
      b.vz -= q * spring(az - F.GW + R, b.vz * q) * dt;
      touched = Math.max(touched, b.vz * q);
    }
    if (b.y > F.GH - R) {
      b.vy -= spring(b.y - F.GH + R, b.vy) * dt;
      touched = Math.max(touched, b.vy);
    }
    if (touched) {
      const f = Math.exp(-dt * 7);
      b.vz *= f;
      b.vy *= Math.exp(-dt * 3);
      if (hit && touched > 3) hit('net', touched);
    }
  } else if (px < back + R && Math.abs(b.z) < F.GW + R && b.y < F.GH + R) {
    // Bola pelo lado de fora da rede
    const dz = F.GW + R - Math.abs(b.z);
    const dy = F.GH + R - b.y;
    const dx = back + R - px;
    const q = Math.sign(b.z);
    if (hit) hit('net', Math.hypot(b.vx, b.vy, b.vz) * 0.5);
    if (dy < dz && dy < dx) {
      b.y += dy;
      if (b.vy < 0) b.vy *= -0.2;
      b.vx += s * 1.4 * dt;
    } else if (dz < dx) {
      b.z += dz * q;
      if (b.vz * q < 0) b.vz *= -0.15;
      b.vx *= 0.92;
    } else {
      b.x += dx * s;
      if (b.vx * s < 0) b.vx *= -0.15;
    }
  }
}

function bounceOff(b, nx, ny, nz, pen, e, hit, type) {
  b.x += nx * pen;
  b.y += ny * pen;
  b.z += nz * pen;
  const vn = b.vx * nx + b.vy * ny + b.vz * nz;
  if (vn >= 0) return;
  b.vx -= (1 + e) * vn * nx;
  b.vy -= (1 + e) * vn * ny;
  b.vz -= (1 + e) * vn * nz;
  b.wx *= 0.5;
  b.wy *= 0.5;
  b.wz *= 0.5;
  if (hit) hit(type, -vn);
}

// ---------- Solucionadores de chute ----------
const sim = newBall();
let landed = false;
const land = () => (landed = true);

// Velocidade inicial de um passe rasteiro para chegar a `dist` com `vArr`.
export function rollSpeed(dist, vArr, env) {
  const c = env.mu * G;
  const k = ((0.5 * env.rho * AREA) / M) * 0.4 * 0.8;
  return Math.sqrt((vArr * vArr + c / k) * Math.exp(2 * k * dist) - c / k);
}
export function rollTime(dist, v0, env) {
  const a = env.mu * G + 0.02 * v0 * v0 * 0.55;
  const q = v0 * v0 - 2 * a * dist;
  return q <= 0 ? 99 : (v0 - Math.sqrt(q)) / a;
}

// Lançamento: ângulo fixo, procura a velocidade que cai em `dist`.
// Devolve { v, t } (velocidade inicial e tempo de voo).
export function lobSpeed(dist, angle, env, backspin = 25, landY = R) {
  const e = { ...env, wx: 0, wz: 0, puddles: 0 };
  let lo = 4;
  let hi = 38;
  let t = 0;
  for (let i = 0; i < 12; i++) {
    const v = (lo + hi) / 2;
    sim.x = 0; sim.y = R + 0.02; sim.z = 0;
    sim.vx = Math.cos(angle) * v; sim.vy = Math.sin(angle) * v; sim.vz = 0;
    sim.wx = 0; sim.wy = 0; sim.wz = backspin; sim.t = 0; sim.in = 0;
    t = 0;
    landed = false;
    while (t < 6 && !landed) {
      stepBall(sim, 1 / 45, e, land, false);
      t += 1 / 45;
      if (sim.vy < 0 && sim.y <= landY + 0.03) break;
    }
    if (sim.x < dist) lo = v;
    else hi = v;
  }
  return { v: (lo + hi) / 2, t };
}

// Chute: encontra a direção para passar por (tx, ty, tz) com velocidade e efeito dados.
export function solveShot(b, tx, ty, tz, speed, spin, env, noWind = true) {
  const e = noWind ? { ...env, wx: 0, wz: 0, puddles: 0 } : env;
  const dx = tx - b.x;
  const dz = tz - b.z;
  const dist = Math.hypot(dx, dz) || 0.01;
  const ux = dx / dist;
  const uz = dz / dist;
  let up = 0.08 + dist * 0.004; // tangente do ângulo de elevação
  let side = 0; // tangente do desvio lateral
  let time = dist / speed;
  for (let it = 0; it < 6; it++) {
    const n = Math.sqrt(1 + up * up + side * side);
    sim.x = b.x; sim.y = Math.max(b.y, R + 0.01); sim.z = b.z; sim.t = 0; sim.in = 0;
    sim.vx = (speed * (ux - uz * side)) / n;
    sim.vz = (speed * (uz + ux * side)) / n;
    sim.vy = (speed * up) / n;
    sim.wx = spin.x; sim.wy = spin.y; sim.wz = spin.z;
    let t = 0;
    let along = 0;
    while (t < 3.2) {
      stepBall(sim, 0.012, e, null, false);
      t += 0.012;
      along = (sim.x - b.x) * ux + (sim.z - b.z) * uz;
      if (along >= dist) break;
    }
    const lat = -(sim.x - b.x) * uz + (sim.z - b.z) * ux;
    time = t;
    if (along < dist * 0.98) {
      up += 0.12;
      continue;
    }
    side -= lat / dist;
    up += ((ty - sim.y) / dist) * 0.9;
    if (up < -0.02) up = -0.02;
  }
  const n = Math.sqrt(1 + up * up + side * side);
  return { vx: (speed * (ux - uz * side)) / n, vy: (speed * up) / n, vz: (speed * (uz + ux * side)) / n, t: time };
}

// Prevê a trajetória (sem traves). path[i] = {x,y,z,t}.
export function predict(b, env, path, n = 40, stepT = 0.08) {
  copyBall(b, sim);
  const sub = 3;
  for (let i = 0; i < n; i++) {
    const p = path[i] || (path[i] = { x: 0, y: 0, z: 0, t: 0 });
    p.x = sim.x;
    p.y = sim.y;
    p.z = sim.z;
    p.t = i * stepT;
    for (let k = 0; k < sub; k++) stepBall(sim, stepT / sub, env, null, false);
  }
  return path;
}
