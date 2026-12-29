import { TERRA } from './relevo.js';
// Colisores circulares (troncos, pedras, toras) em grade espacial.
const C = 6, mapa = new Map();
export const colisores = [];
export function limpaColisores() { mapa.clear(); colisores.length = 0; }
export function adicionaColisor(x, z, r, base, topo) {
  const c = { x, z, r, base: base - TERRA.dy, topo: topo - TERRA.dy }; colisores.push(c);
  for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++) for (let j = Math.floor((z - r) / C); j <= Math.floor((z + r) / C); j++) { const k = i * 4096 + j; (mapa.get(k) ?? mapa.set(k, []).get(k)).push(c); }
  return c;
}
/** empurrão mínimo para tirar o círculo (x,z,r) entre as alturas y0..y1 de dentro dos obstáculos; null se livre */
export function colide(x, z, r, y0, y1, saida) {
  let px = 0, pz = 0, n = 0; y0 -= TERRA.dy; y1 -= TERRA.dy;
  const i0 = Math.floor((x - r) / C), i1 = Math.floor((x + r) / C), j0 = Math.floor((z - r) / C), j1 = Math.floor((z + r) / C);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const l = mapa.get(i * 4096 + j); if (!l) continue;
    for (const c of l) { if (y0 > c.topo || y1 < c.base) continue; const dx = x - c.x, dz = z - c.z, R = r + c.r, d2 = dx * dx + dz * dz; if (d2 >= R * R) continue; const d = Math.sqrt(d2) || 1e-3; px += dx / d * (R - d); pz += dz / d * (R - d); n++; }
  }
  if (!n) return null; saida.x = px; saida.z = pz; return saida;
}
/** tronco de árvore mais próximo dentro do raio (bom para afiar as garras); null se não houver */
export function troncoPerto(x, z, R, rMin = 0.10, rMax = 0.62) {
  let m = null; for (let i = Math.floor((x - R) / C); i <= Math.floor((x + R) / C); i++) for (let j = Math.floor((z - R) / C); j <= Math.floor((z + R) / C); j++) for (const c of mapa.get(i * 4096 + j) ?? []) { if (c.r < rMin || c.r > rMax || c.topo - c.base < 2.2) continue; const q = c.tronco ?? c, d = Math.hypot(q.x - x, q.z - z) - q.r; if (d < R && (!m || d < m.d)) m = { x: q.x, z: q.z, r: q.r, inclina: c.tronco ?? null, base: c.base + TERRA.dy, d }; } return m;
}
