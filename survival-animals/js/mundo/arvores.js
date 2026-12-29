// Construção procedural de árvores, arbustos, plantas aquáticas, toras e pedras.
// Tudo usa um único atlas (vegetacao.webp, 4×7 células) para reduzir trocas de material.
import * as THREE from 'three';
import { sorteador, ruido, lerp, clamp, suave, PI2 } from '../nucleo/util.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z), UP = v3(0, 1, 0);
export const CEL = { escura: 0, clara: 1, amarelo: 2, rosa: 3, caranda: 4, acuri: 5, embauba: 6, arbusto: 7, capimAlto: 8, capimSeco: 9, taboa: 10, samambaia: 11, aguape: 12, casca: 13, cascaClara: 14, regia: 15, cacto: 16, galhos: 17, salsa: 18, larga: 19, araucaria: 20, leque: 21, coral: 22, carvao: 23, roxo: 24, bambu: 25, colmo: 26, bananeira: 27 };
export const LINHAS = 7;
const C = CEL;
function uvCel(c, u, v) { const m = 0.004; return [((c % 4) + lerp(m, 1 - m, u)) / 4, 1 - (Math.floor(c / 4) + 1 - lerp(m, 1 - m, v)) / LINHAS]; }

/** acumula geometria com posição, normal, uv, tinta (oclusão) e vento */
class Molde {
  constructor() { this.p = []; this.n = []; this.t = []; this.c = []; this.v = []; this.i = []; }
  vert(p, n, uv, oc, sw, fl) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.t.push(uv[0], uv[1]); this.c.push(oc); this.v.push(sw, fl); return this.p.length / 3 - 1; }
  tubo(pts, raios, seg, cel, vento, fator = 1, oc = 1) { // galhos e troncos
    let ant = null, eixo = v3(1, 0, 0), comp = 0; const sg = pts.length;
    for (let k = 0; k < sg; k++) {
      const d = (k < sg - 1 ? pts[k + 1].clone().sub(pts[k]) : pts[k].clone().sub(pts[k - 1])).normalize(); eixo.addScaledVector(d, -eixo.dot(d)); if (eixo.lengthSq() < 1e-4) eixo.set(0, 0, 1).addScaledVector(d, -d.z); eixo.normalize(); const b = d.clone().cross(eixo); if (k) comp += pts[k].distanceTo(pts[k - 1]); const linha = []; const vv = comp * fator, m = vv % 2, tv = m > 1 ? 2 - m : m;
      for (let s = 0; s <= seg; s++) { const a = s / seg * PI2, n = eixo.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a)), r = raios(k / (sg - 1), a); const us = s / seg * 2; linha.push(this.vert(pts[k].clone().addScaledVector(n, r), n, uvCel(cel, us > 1 ? 2 - us : us, tv), oc, vento(pts[k]), 0)); }
      if (ant) for (let s = 0; s < seg; s++) this.i.push(ant[s], ant[s + 1], linha[s], linha[s], ant[s + 1], linha[s + 1]); ant = linha;
    }
  }
  /** cartão de folhagem preso pela base; `dir` aponta para fora, `cima` orienta a face */
  carta(p, dir, cima, larg, alt, cel, centro, ocl, sw, fl, dobra = 0, nCarta = 0.35) {
    const lado = dir.clone().cross(cima).normalize(), face = lado.clone().cross(dir).normalize(), linhas = dobra ? 3 : 2, base = this.p.length / 3;
    for (let l = 0; l < linhas; l++) { const t = l / (linhas - 1), q = p.clone().addScaledVector(dir, alt * t).addScaledVector(UP, -dobra * alt * t * t); for (const s of [0, 1]) { const w = q.clone().addScaledVector(lado, (s - 0.5) * larg), n = w.clone().sub(centro).normalize().lerp(face.y < 0 ? face.clone().negate() : face, nCarta).normalize(); this.vert(w, n, uvCel(cel, s, t), ocl(w), sw(w), fl * (0.3 + t)); } }
    for (let l = 0; l < linhas - 1; l++) { const a = base + l * 2; this.i.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  }
  fecha() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.n.map((x) => Math.round(clamp(x, -1, 1) * 127))), 3, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2));
    g.setAttribute('aOcl', new THREE.BufferAttribute(new Uint8Array(this.c.map((x) => Math.round(clamp(x, 0, 1) * 255))), 1, true)); g.setAttribute('aVento', new THREE.Float32BufferAttribute(this.v, 2)); g.setIndex(this.i); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
  }
}

function curva(a, b, n, r, torto) { const o = []; const s1 = r() * 9, s2 = r() * 9, L = a.distanceTo(b); for (let i = 0; i <= n; i++) { const t = i / n, q = a.clone().lerp(b, t), k = Math.sin(t * Math.PI) * torto * L; q.x += ruido(t * 2.2 + s1, 0.5) * k; q.z += ruido(t * 2.2 + s2, 7.5) * k; q.y += ruido(t * 2 + s1, 3.5) * k * 0.4; o.push(q); } return o; }

/** Árvore de copa larga. det: 0 = detalhada, 1 = simplificada */
function frondosa(sem, det, o) {
  const r = sorteador(sem), m = new Molde(), H = o.h, hT = H * o.tronco, sw = (p) => suave(1.2, H, p.y) * 0.9 * (0.5 + 0.06 * Math.hypot(p.x, p.z));
  const topo = v3(r.entre(-0.5, 0.5), hT, r.entre(-0.5, 0.5)), pts = curva(v3(0, o.escoras ? 1.15 : -0.5, 0), topo, det ? 3 : 6, r, o.torto ?? 0.12), R = o.raio, raizes = o.raizes ?? 0, fz = r() * 6;
  m.tubo(pts, (t, a) => R * (1 - 0.42 * t) * (1 + (raizes ? raizes * Math.exp(-t * 7) * (0.55 + 0.45 * Math.cos(a * 5 + fz)) : 0.35 * Math.exp(-t * 9))), det ? 6 : 10, o.casca, sw, 0.42);
  if (o.escoras) for (let k = 0; k < o.escoras; k++) { // raízes-escora do mangue: arcos que descem até a lama
    const a = k * 2.39996 + r() * 0.5, y0 = r.entre(1.0, 2.5), L = r.entre(0.9, 2.3) * (0.5 + y0 * 0.32), b = pts[0].clone().lerp(topo, clamp((y0 - 1.15) / (hT - 1.15), 0, 1)), g = [], n = det ? 3 : 6; for (let i = 0; i <= n; i++) { const t = i / n; g.push(v3(b.x + Math.cos(a) * L * t, y0 * (1 - Math.pow(t, 2.1)) + 0.22 * Math.sin(t * Math.PI) - 1.5 * t * t * t, b.z + Math.sin(a) * L * t)); } m.tubo(g, (t) => 0.062 * (1 - 0.30 * t), det ? 3 : 5, C.casca, () => 0, 0.6, 0.75);
  }
  const c = v3(topo.x, hT + (H - hT) * 0.47, topo.z), Rx = o.copa, Ry = (H - hT) * 0.56, ocl = (p) => { const q = p.clone().sub(c); q.x /= Rx; q.z /= Rx; q.y /= Ry; return clamp(0.24 + 0.55 * Math.pow(q.length(), 1.5) + 0.24 * q.y, 0.16, 1); };
  const nb = o.galhos, folhas = det ? o.cartas1 : o.cartas0, pontas = [];
  for (let k = 0; k < nb; k++) { // galhos principais distribuídos em espiral
    const a = k * 2.39996 + r() * 0.5, el = lerp(0.12, 1.15, Math.pow(k / nb, 0.8)), base = topo.clone().lerp(pts[pts.length - 2], r() * 0.7), al = v3(Math.cos(a) * Math.cos(el) * Rx * 0.78, Math.sin(el) * Ry * 1.35 + r.entre(-0.3, 0.6), Math.sin(a) * Math.cos(el) * Rx * 0.78).add(base);
    const g = curva(base, al, det ? 2 : 4, r, 0.3); m.tubo(g, (t) => R * 0.42 * (1 - 0.8 * t) + 0.018, det ? 3 : 5, o.casca, sw, 0.5, 0.6); pontas.push(g);
    if (!det) for (let q = 0; q < 2; q++) { const i = 2 + (q % 2), p0 = g[i], d = v3(r.entre(-1, 1), r.entre(0.1, 0.9), r.entre(-1, 1)).normalize().multiplyScalar(Rx * 0.32); const g2 = curva(p0, p0.clone().add(d), 2, r, 0.25); m.tubo(g2, (t) => R * 0.16 * (1 - t * 0.8) + 0.012, 3, o.casca, sw, 0.5, 0.6); pontas.push(g2); }
  }
  for (let k = 0; k < folhas; k++) { // cartões de folhas sobre um volume irregular
    const y = 1 - 2 * (k + 0.5) / folhas, a = k * 2.39996 + r() * 0.7, s = Math.sqrt(1 - y * y), lob = 0.78 + 0.34 * ruido(Math.cos(a) * s * 1.7 + sem, y * 1.9 + Math.sin(a) * s * 1.7), pr = lob * (r() < 0.28 ? r.entre(0.35, 0.7) : r.entre(0.72, 0.98)); if (y < -0.72) continue;
    const q = v3(Math.cos(a) * s * Rx, y * Ry * (y < 0 ? 0.72 : 1), Math.sin(a) * s * Rx).multiplyScalar(pr).add(c), fora = q.clone().sub(c).normalize(), d = fora.clone().multiplyScalar(0.8).add(v3(r.entre(-0.7, 0.7), r.entre(-0.35, 0.75), r.entre(-0.7, 0.7))).normalize(), tam = o.folha * r.entre(0.8, 1.25) * (det ? Math.sqrt(o.cartas0 / o.cartas1) * 0.92 : 1);
    m.carta(q.addScaledVector(d, -tam * 0.42), d, v3(r.entre(-1, 1), r.entre(0.2, 1), r.entre(-1, 1)).normalize(), tam, tam, o.folhaCel, c, ocl, sw, 1, det ? 0 : 0.10, 0.22);
  }
  return m.fecha();
}
/** acácia-guarda-chuva: tronco que se abre em leque e copa larga e plana */
function acacia(sem, det) {
  const r = sorteador(sem), m = new Molde(), H = 7.0, hT = 2.5, sw = (p) => suave(1.5, H, p.y) * 0.55, topo = v3(r.entre(-0.4, 0.4), hT, r.entre(-0.4, 0.4)), pts = curva(v3(0, -0.5, 0), topo, det ? 3 : 6, r, 0.22), R = 0.24, Rx = 4.7, c = v3(topo.x, H - 1.5, topo.z), ocl = (p) => clamp(0.45 + 0.42 * (p.y - H + 0.9) + 0.05 * Math.hypot(p.x - c.x, p.z - c.z), 0.3, 1);
  m.tubo(pts, (t) => R * (1 - 0.30 * t) * (1 + 0.45 * Math.exp(-t * 9)), det ? 6 : 9, C.casca, sw, 0.45); const nb = det ? 5 : 7;
  for (let k = 0; k < nb; k++) { const a = k * 2.39996 + r() * 0.5, d = Rx * r.entre(0.42, 0.74), e = v3(topo.x + Math.cos(a) * d, H - 0.55 + r.entre(-0.3, 0.2), topo.z + Math.sin(a) * d), md = topo.clone().lerp(e, 0.5).add(v3(-Math.cos(a) * 0.35, 0.55, -Math.sin(a) * 0.35)), g = [topo.clone().add(v3(0, -0.12, 0)), md, e]; m.tubo(g, (t) => R * 0.52 * (1 - 0.72 * t), det ? 3 : 5, C.casca, sw, 0.5, 0.65);
    if (!det) for (let q = 0; q < 3; q++) { const b = a + (q - 1) * 0.75, L = r.entre(0.9, 1.7), p0 = md.clone().lerp(e, 0.35 + 0.2 * q); m.tubo([p0, p0.clone().add(v3(Math.cos(b) * L, r.entre(0.35, 0.8), Math.sin(b) * L))], (t) => 0.045 * (1 - 0.6 * t), 3, C.casca, sw, 0.5, 0.6); } }
  const n = det ? 34 : 104; for (let k = 0; k < n; k++) { const f = (k + 0.5) / n, a = k * 2.39996 + r() * 0.5, lob = 0.82 + 0.26 * ruido(Math.cos(a) * 1.6 + sem, Math.sin(a) * 1.6), d = Math.sqrt(f) * Rx * lob, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, y = H - 0.42 * (d / Rx) ** 2 * 1.5 + r.entre(-0.30, 0.16) + 0.25 * ruido(x * 0.7, z * 0.7), el = r.entre(0.05, 0.42), g = a + r.entre(-0.9, 0.9), dir = v3(Math.cos(g) * Math.cos(el), Math.sin(el), Math.sin(g) * Math.cos(el)), t = r.entre(1.25, 1.75) * (det ? 1.62 : 1);
    m.carta(v3(x, y, z).addScaledVector(dir, -t * 0.5), dir, v3(-dir.x * 0.6 + r.entre(-0.25, 0.25), 1, -dir.z * 0.6 + r.entre(-0.25, 0.25)).normalize(), t, t, k % 3 ? C.clara : C.arbusto, v3(x, y - 1.6, z), ocl, sw, 0.8, 0.04, 0.4); }
  return m.fecha();
}
/** baobá: tronco enorme e barrigudo, galhos curtos com poucas folhas */
function baoba(sem, det) {
  const r = sorteador(sem), m = new Molde(), H = 11.5, hT = 7.2, sw = (p) => suave(6, H, p.y) * 0.4, pts = curva(v3(0, -0.7, 0), v3(0.2, hT, -0.1), det ? 5 : 9, r, 0.03), R = 1.55, fz = r() * 6;
  m.tubo(pts, (t, a) => R * (0.86 + 0.24 * Math.sin(Math.PI * clamp(t * 1.15, 0, 1)) - 0.42 * suave(0.62, 1, t)) * (1 + 0.24 * Math.exp(-t * 10)) * (1 + 0.055 * Math.cos(a * 6 + fz) + 0.03 * Math.cos(a * 11 + t * 4)), det ? 9 : 16, C.cascaClara, sw, 0.30, 0.95); const c = v3(0, H * 0.86, 0), ocl = (p) => clamp(0.5 + 0.22 * (p.y - c.y), 0.35, 1);
  const nb = det ? 7 : 10; for (let k = 0; k < nb; k++) { const a = k * 2.39996 + r() * 0.4, L = r.entre(2.0, 3.9), b = v3(Math.cos(a) * 0.45, hT - r.entre(0.05, 1.1), Math.sin(a) * 0.45), e = b.clone().add(v3(Math.cos(a) * L, r.entre(1.4, 3.4), Math.sin(a) * L)), g = curva(b, e, det ? 2 : 4, r, 0.35); m.tubo(g, (t) => 0.34 * (1 - 0.82 * t) + 0.02, det ? 4 : 6, C.cascaClara, sw, 0.4, 0.8);
    for (let q = 0; q < (det ? 1 : 3); q++) { const w = a + (q - 1) * 0.9, p0 = g[g.length - 2].clone().lerp(e, r() * 0.8), f = p0.clone().add(v3(Math.cos(w) * r.entre(0.7, 1.5), r.entre(0.3, 1.2), Math.sin(w) * r.entre(0.7, 1.5))); m.tubo([p0, f], (t) => 0.07 * (1 - 0.7 * t), 3, C.cascaClara, sw, 0.5, 0.8); for (let i = 0; i < (det ? 3 : 4); i++) { const d = v3(r.entre(-1, 1), r.entre(0.1, 0.9), r.entre(-1, 1)).normalize(), t = r.entre(1.0, 1.4) * (det ? 1.7 : 1); m.carta(f.clone().addScaledVector(d, -t * 0.4), d, v3(r.entre(-1, 1), 0.8, r.entre(-1, 1)).normalize(), t, t, i % 2 ? C.galhos : C.clara, f, ocl, sw, 0.8, 0.05, 0.3); } } }
  return m.fecha();
}
function palmeira(sem, det, o) {
  const r = sorteador(sem), m = new Molde(), H = o.h, sw = (p) => suave(0.5, H, p.y) * 1.1, topo = v3(r.entre(-0.5, 0.5) * o.inclina, H, r.entre(-0.5, 0.5) * o.inclina);
  m.tubo(curva(v3(0, -0.4, 0), topo, det ? 4 : 9, r, 0.10), (t, a) => o.raio * (1 - 0.25 * t + 0.45 * Math.exp(-t * 14)) * (1 + (o.escamas ? 0.10 * Math.sin(t * 60 + a * 2) : 0)), det ? 5 : 8, o.casca, sw, 0.5);
  const n = det ? o.f1 : o.f0, c = topo.clone().add(v3(0, o.leque ? 0.6 : 0.2, 0)), Rf = o.comp, ocl = (p) => clamp(0.35 + 0.55 * (p.distanceTo(c) / Rf) + 0.25 * (p.y - c.y) / Rf, 0.25, 1);
  for (let k = 0; k < n; k++) { const f = k / n, a = k * 2.39996 + r() * 0.3, el = o.leque ? lerp(1.25, -0.75, Math.pow(f, 0.9)) : lerp(1.25, -0.10, f), d = v3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), t = Rf * r.entre(0.85, 1.12) * (det ? 1.12 : 1); m.carta(topo.clone().addScaledVector(d, 0.02), d, v3(-Math.sin(a) * 0.25 + d.x * -Math.sin(el), Math.cos(el) + 0.2, Math.cos(a) * 0.25 + d.z * -Math.sin(el)).normalize(), t * o.larg, t, o.folhaCel, c, ocl, (p) => 0.9 + 0.35 * p.distanceTo(topo) / Rf, 0.8, o.leque ? 0.10 : 0.34, 0.5); }
  return m.fecha();
}
function embauba(sem, det) {
  const r = sorteador(sem), m = new Molde(), H = 9.5, sw = (p) => suave(1, H, p.y) * 1.1, topo = v3(0.3, H * 0.86, -0.2), pts = curva(v3(0, -0.4, 0), topo, det ? 3 : 7, r, 0.12); m.tubo(pts, (t) => 0.15 * (1 - 0.45 * t), det ? 5 : 8, CEL.cascaClara, sw, 0.5);
  const cand = [topo]; for (let k = 0; k < 6; k++) { const a = k * 2.4 + r(), b = pts[pts.length - 2 - (det ? 0 : k % 2)], e = b.clone().add(v3(Math.cos(a) * r.entre(1.3, 2.3), r.entre(0.9, 2.2), Math.sin(a) * r.entre(1.3, 2.3))); m.tubo([b, b.clone().lerp(e, 0.55).add(v3(0, -0.25, 0)), e], (t) => 0.055 * (1 - 0.4 * t), det ? 3 : 5, CEL.cascaClara, sw, 0.5); cand.push(e); }
  for (const p of cand) { const c = p.clone().add(v3(0, -0.4, 0)), n = det ? 3 : 6; for (let k = 0; k < n; k++) { const a = k * 2.4 + r(), el = lerp(1.1, -0.1, k / n), d = v3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), t = r.entre(1.3, 1.8) * (det ? 1.3 : 1); m.carta(p.clone(), d, UP.clone().addScaledVector(d, -d.y * 0.9).normalize(), t, t, CEL.embauba, c, (w) => clamp(0.45 + 0.35 * (w.y - c.y), 0.35, 1), sw, 1, 0.12, 0.5); } }
  return m.fecha();
}
/** cacto em candelabro: colunas de gomos que saem de um tronco e sobem (mandacaru); baixo = touceira rente ao chão (xique-xique) */
function cacto(sem, det, baixo = false) {
  const r = sorteador(sem), m = new Molde(), n = baixo ? 7 : det ? 7 : 9, seg = det ? 6 : 10, nada = () => 0, coluna = (p, R, H, curva) => { const g = [], k = det ? 4 : 7; for (let i = 0; i <= k; i++) { const t = i / k; g.push(v3(p.x + curva.x * (1 - Math.pow(1 - t, 3)), p.y + H * t * (0.35 + 0.65 * t) , p.z + curva.z * (1 - Math.pow(1 - t, 3)))); } m.tubo(g, (t, a) => R * (0.72 + 0.38 * Math.sin(Math.min(1, t * 3) * 1.5)) * (t > 0.9 ? Math.sqrt(Math.max(0.02, 1 - ((t - 0.9) / 0.1) ** 2)) : 1) * (1 + 0.10 * Math.cos(a * 8)), seg, C.cacto, nada, 0.55, 0.95); };
  if (baixo) { for (let k = 0; k < n; k++) { const a = k * 2.4, d = 0.12 + 0.05 * k; coluna(v3(Math.cos(a) * d, -0.08, Math.sin(a) * d), 0.075, 0.35 + r() * 0.45, v3(Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22)); } return m.fecha(); }
  const H = 4.4; m.tubo([v3(0, -0.4, 0), v3(0.03, H * 0.22, 0.02), v3(0.02, H * 0.45, 0)], (t) => 0.20 * (1 - 0.2 * t), seg, C.casca, nada, 0.5, 0.8); coluna(v3(0.02, H * 0.36, 0), 0.155, H * 0.62, v3(0.1, 0, -0.06));
  for (let k = 0; k < n; k++) { const a = k * 2.39996 + r() * 0.4, y = H * (0.26 + 0.05 * k * r() + 0.02 * k), L = r.entre(0.45, 1.05); coluna(v3(Math.cos(a) * 0.08, y, Math.sin(a) * 0.08), r.entre(0.10, 0.135), r.entre(1.3, 2.5), v3(Math.cos(a) * L, 0, Math.sin(a) * L)); } return m.fecha();
}
function seca(sem, det) {
  const r = sorteador(sem), m = new Molde(), H = r.entre(6, 8.5), topo = v3(r.entre(-0.8, 0.8), H, r.entre(-0.8, 0.8)), pts = curva(v3(0, -0.5, 0), topo, det ? 4 : 8, r, 0.3), sw = (p) => suave(2, H, p.y) * 0.25; m.tubo(pts, (t) => 0.26 * (1 - 0.82 * t) * (1 + 0.6 * Math.exp(-t * 10)), det ? 5 : 8, CEL.cascaClara, sw, 0.45, 0.8);
  for (let k = 0; k < (det ? 5 : 8); k++) { const i = Math.floor(lerp(det ? 2 : 3, pts.length - 1.01, r())), a = k * 2.4, L = r.entre(1, 2.6), e = pts[i].clone().add(v3(Math.cos(a) * L, r.entre(0.3, 1.6), Math.sin(a) * L)), g = curva(pts[i], e, det ? 2 : 4, r, 0.4); m.tubo(g, (t) => 0.075 * (1 - 0.8 * t) + 0.008, det ? 3 : 5, CEL.cascaClara, sw, 0.5, 0.8); }
  return m.fecha();
}
/** touceira de bambu-gigante: colmos que saem juntos, abrem em leque e se curvam com o peso das pontas */
function bambuzal(sem, det) {
  const r = sorteador(sem), m = new Molde(), n = det ? 12 : 19, Hm = 11.5, sw = (p) => 1.25 * suave(1.0, Hm, p.y) * (0.6 + 0.10 * Math.hypot(p.x, p.z)), c = v3(0, Hm * 0.62, 0), ocl = (p) => clamp(0.34 + 0.07 * Math.hypot(p.x, p.z) + 0.045 * (p.y - 3), 0.28, 1);
  for (let k = 0; k < n; k++) { const a = k * 2.39996 + r() * 0.5, d0 = 0.16 + 0.70 * Math.sqrt(k / n), H = Hm * r.entre(0.72, 1.12), ab = (0.10 + 0.30 * Math.sqrt(k / n)) * H * r.entre(0.7, 1.25), g = [], ns = det ? 5 : 10; for (let i = 0; i <= ns; i++) { const t = i / ns; g.push(v3(Math.cos(a) * (d0 + ab * Math.pow(t, 2.3)), H * (t - 0.17 * Math.pow(t, 3.4)) - 0.35 * (1 - t), Math.sin(a) * (d0 + ab * Math.pow(t, 2.3)))); } const R = r.entre(0.050, 0.074); m.tubo(g, (t) => R * (1 - 0.72 * t) + 0.006, det ? 4 : 6, C.colmo, sw, 0.55, 0.95);
    const nf = det ? 5 : 11; for (let i = 0; i < nf; i++) { const t = lerp(0.40, 1, (i + r() * 0.6) / nf), q = Math.min(ns - 1, Math.floor(t * ns)), p = g[q].clone().lerp(g[q + 1], clamp(t * ns - q, 0, 1)), b = a + r.entre(-1.9, 1.9), el = r.entre(-0.15, 0.55) - 0.3 * t, d = v3(Math.cos(b) * Math.cos(el), Math.sin(el), Math.sin(b) * Math.cos(el)), tam = r.entre(1.15, 1.9) * (det ? 1.55 : 1) * (1.12 - 0.25 * t); m.carta(p, d, v3(r.entre(-0.5, 0.5), 1, r.entre(-0.5, 0.5)).normalize(), tam, tam, C.bambu, c, ocl, (w) => sw(w) * 1.15, 1, det ? 0 : 0.22, 0.30); } }
  return m.fecha();
}
/** bananeira-brava: falso tronco de bainhas, folhas de dois metros e meio que se curvam e um cacho com o coração roxo pendurado */
function bananeira(sem) {
  const r = sorteador(sem), m = new Molde(), H = 1.75, sw = (p) => suave(0.8, 3.6, p.y) * 0.55, topo = v3(0.05, H, -0.04), c = v3(0, H + 0.7, 0), ocl = (p) => clamp(0.42 + 0.28 * p.distanceTo(topo) / 2.4 + 0.16 * (p.y - H), 0.32, 1), cor = (g, raio, seg, u, v) => { const b = m.p.length / 3; m.tubo(g, raio, seg, C.bananeira, sw, 1, 0.9); for (let i = b; i < m.p.length / 3; i++) { const q = uvCel(C.bananeira, u + 0.02 * ((i * 7) % 5) / 5, v); m.t[2 * i] = q[0]; m.t[2 * i + 1] = q[1]; } };
  m.tubo([v3(0, -0.2, 0), v3(0.02, H * 0.5, 0), topo], (t) => 0.135 * (1 - 0.45 * t) + 0.02 * Math.exp(-t * 8), 7, C.colmo, sw, 0.22, 0.85);
  for (let k = 0; k < 9; k++) { const a = k * 2.39996 + r() * 0.4, el = lerp(1.30, 0.42, k / 8) + r.entre(-0.08, 0.08), d = v3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), t = r.entre(1.9, 2.7) * (k < 2 ? 0.75 : 1), cima = v3(-Math.cos(a) * Math.sin(el), Math.cos(el), -Math.sin(a) * Math.sin(el)); const b = m.p.length / 3; m.carta(topo.clone().addScaledVector(d, -0.05), d, cima, t * 0.56, t, C.bananeira, c, ocl, sw, 0.9, 0.42, 0.45); for (let i = b; i < m.p.length / 3; i++) { const q = uvCel(C.bananeira, (i - b) % 2 ? 0.80 : 0.20, ((i - b) >> 1) / 2); m.t[2 * i] = q[0]; m.t[2 * i + 1] = q[1]; } /* só o miolo da célula: os cantos guardam as cores do cacho */ }
  const a = 1.1, p0 = topo.clone(), p1 = p0.clone().add(v3(Math.cos(a) * 0.42, 0.55, Math.sin(a) * 0.42)), p2 = p0.clone().add(v3(Math.cos(a) * 0.82, 0.18, Math.sin(a) * 0.82)), p3 = p2.clone().add(v3(0.04, -0.52, 0.02)), p4 = p3.clone().add(v3(0.01, -0.36, 0)); cor([p0, p1, p2, p3, p4], () => 0.026, 4, 0.92, 0.05);
  for (let k = 0; k < 15; k++) { const y = lerp(0.02, 0.62, Math.floor(k / 5) / 2.6), g = k / 5 * PI2 + Math.floor(k / 5) * 0.5, q = p2.clone().lerp(p3, clamp(y * 1.4, 0, 1)), e = q.clone().add(v3(Math.cos(g) * 0.10, 0.03, Math.sin(g) * 0.10)); cor([q, e, e.clone().add(v3(Math.cos(g) * 0.03, 0.13, Math.sin(g) * 0.03))], (t) => 0.026 * (1 - 0.6 * t), 4, 0.92, 0.05); } // pencas voltadas para cima
  cor([p4.clone().add(v3(0, 0.05, 0)), p4.clone().add(v3(0, -0.06, 0)), p4.clone().add(v3(0, -0.17, 0)), p4.clone().add(v3(0, -0.27, 0))], (t) => 0.075 * Math.sin(Math.PI * clamp(0.18 + t * 0.80, 0, 1)), 7, 0.03, 0.05); return m.fecha();
}
/** araucária: fuste alto e nu, copa em candelabro com tufos nas pontas dos galhos */
function araucaria(sem, det) {
  const r = sorteador(sem), m = new Molde(), H = 17.5, sw = (p) => suave(3, H, p.y) * 0.45, topo = v3(r.entre(-0.3, 0.3), H, r.entre(-0.3, 0.3)), pts = curva(v3(0, -0.5, 0), topo, det ? 4 : 9, r, 0.035); m.tubo(pts, (t) => 0.42 * (1 - 0.62 * t) + 0.16 * Math.exp(-t * 16), det ? 6 : 10, C.casca, sw, 0.42);
  const c = v3(topo.x, H * 0.93, topo.z), ocl = (p) => clamp(0.42 + 0.22 * (p.y - c.y) + 0.05 * Math.hypot(p.x - c.x, p.z - c.z), 0.3, 1), and = det ? 3 : 4;
  for (let q = 0; q < and; q++) { const y = H * lerp(0.985, 0.73, q / (and - 1)), n = det ? 6 : 8, R = lerp(1.9, 4.5, Math.pow(q / (and - 1), 0.75)); for (let k = 0; k < n; k++) {
    const a = k / n * PI2 + q * 0.7 + r.entre(-0.14, 0.14), L = R * r.entre(0.88, 1.10), b = v3(topo.x, y, topo.z), e = b.clone().add(v3(Math.cos(a) * L, 0.55 + 0.15 * L, Math.sin(a) * L)), md = b.clone().lerp(e, 0.55).add(v3(0, -0.36, 0)); m.tubo([b, md, e], (t) => 0.085 * (1 - 0.5 * t), det ? 3 : 5, C.casca, sw, 0.5, 0.55);
    const nt = det ? 3 : 6, tam = lerp(1.55, 1.95, q / (and - 1)) * (det ? 1.25 : 1), up = v3(Math.cos(a) * 0.45, 1, Math.sin(a) * 0.45).normalize(); for (let j = 0; j < nt; j++) { const g = j / nt * Math.PI * (det ? 1 : 2) + r(), d = up.clone().add(v3(Math.cos(g) * 0.75, r.entre(-0.45, 0.1), Math.sin(g) * 0.75)).normalize(); m.carta(e.clone().addScaledVector(d, -tam * 0.24), d, v3(-Math.sin(g), 0.1, Math.cos(g)).normalize(), tam * 1.1, tam, C.araucaria, e.clone().add(v3(0, 0.4, 0)), ocl, sw, 0.45, 0.06, 0.35); }
  } }
  return m.fecha();
}
/** árvore morta pelo vulcão: tronco de carvão com galhos partidos */
function queimada(sem, det) {
  const r = sorteador(sem), m = new Molde(), H = r.entre(4.6, 6.2), topo = v3(r.entre(-0.6, 0.6), H, r.entre(-0.6, 0.6)), pts = curva(v3(0, -0.5, 0), topo, det ? 4 : 7, r, 0.26), nada = () => 0; m.tubo(pts, (t) => 0.21 * (1 - 0.72 * t) + 0.10 * Math.exp(-t * 11), det ? 5 : 8, C.carvao, nada, 0.45, 0.8);
  for (let k = 0; k < (det ? 4 : 6); k++) { const i = Math.floor(lerp(det ? 2 : 3, pts.length - 1.01, r())), a = k * 2.4, L = r.entre(0.5, 1.7), e = pts[i].clone().add(v3(Math.cos(a) * L, r.entre(0.2, 1.1), Math.sin(a) * L)); m.tubo(curva(pts[i], e, det ? 2 : 3, r, 0.4), (t) => 0.06 * (1 - 0.6 * t) + 0.012, det ? 3 : 5, C.carvao, nada, 0.5, 0.8); } return m.fecha();
}
function touceira(sem, cel, n, larg, alt, abre, o = {}) { // arbustos, capins e plantas de beira
  const r = sorteador(sem), m = new Molde(), c = v3(0, -alt * 0.4, 0);
  for (let k = 0; k < n; k++) { const a = k / n * Math.PI + r.entre(-0.2, 0.2), of = o.raio ? r.entre(0.1, 1) * o.raio : 0, b = r() * PI2, inc = r.entre(-abre, abre), d = v3(-Math.sin(a) * inc, 1, Math.cos(a) * inc).normalize(), s = r.entre(0.82, 1.15); m.carta(v3(Math.cos(b) * of, -0.05 * alt, Math.sin(b) * of), d, v3(-Math.sin(a), 0, Math.cos(a)), larg * s, alt * s, cel, c, (p) => clamp(0.32 + 0.8 * p.y / alt, 0.3, 1), (p) => clamp(p.y / alt, 0, 1) * (o.vento ?? 0.5), 0.6, 0, 0.15); }
  return m.fecha();
}
function flutuante(sem, cel, n, tam, esp) { const r = sorteador(sem), m = new Molde(); for (let k = 0; k < n; k++) { const a = k * 2.4, R = Math.sqrt(k / n) * esp, t = tam * r.entre(0.6, 1.1), g = r() * PI2, c = v3(Math.cos(a) * R, 0.012 + 0.004 * k, Math.sin(a) * R), dx = v3(Math.cos(g), 0, Math.sin(g)).multiplyScalar(t / 2), dz = v3(-Math.sin(g), 0, Math.cos(g)).multiplyScalar(t / 2), b = m.p.length / 3; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, y]) => m.vert(c.clone().addScaledVector(dx, x).addScaledVector(dz, y), UP, uvCel(cel, x * 0.5 + 0.5, y * 0.5 + 0.5), 0.95, 0, 0)); m.i.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } return m.fecha(); }
export function tora(sem, L, R) {
  const r = sorteador(sem), m = new Molde(), pts = curva(v3(0, 0, -L / 2), v3(0, 0, L / 2), 9, r, 0.12), f = r() * 9; m.tubo(pts, (t, a) => R * (1 - 0.35 * t) * (1 + 0.12 * ruido(t * 7 + f, a * 1.3)) * (t < 0.001 || t > 0.999 ? 0.75 : 1), 10, CEL.casca, () => 0, 0.4);
  for (const [e, k] of [[0, -1], [pts.length - 1, 1]]) { const c = m.vert(pts[e].clone().add(v3(0, 0, k * R * 0.05)), v3(0, 0, k), uvCel(CEL.cascaClara, 0.5, 0.5), 0.55, 0, 0), b = e * 11; for (let s = 0; s < 10; s++) k < 0 ? m.i.push(c, b + s + 1, b + s) : m.i.push(c, b + s, b + s + 1); }
  for (let k = 0; k < 3; k++) { const q = pts[2 + k * 2], a = r() * PI2, e = q.clone().add(v3(Math.cos(a) * R * 3.2, Math.abs(Math.sin(a)) * R * 3.5 + R, r.entre(-0.6, 0.6))); m.tubo([q, q.clone().lerp(e, 0.6), e], (t) => R * 0.24 * (1 - 0.75 * t), 5, CEL.casca, () => 0, 0.5); }
  return m.fecha();
}
/** ninho de crocodilo: monte de folhas e lama com ovos à mostra */
function ninho(sem) {
  const r = sorteador(sem), m = new Molde(), c = v3(0, -0.6, 0); for (let k = 0; k < 40; k++) { const a = k * 2.4, d = Math.sqrt(k / 40) * 0.95, p = v3(Math.cos(a) * d, 0.42 * (1 - d * d * 0.9) - 0.03, Math.sin(a) * d), f = v3(Math.cos(a + r.entre(-1, 1)), r.entre(-0.45, 0.15), Math.sin(a + r.entre(-1, 1))).normalize(); m.carta(p, f, v3(r.entre(-0.3, 0.3), 1, r.entre(-0.3, 0.3)).normalize(), 0.62, 0.72, k % 3 ? C.arbusto : C.capimSeco, c, (q) => clamp(0.35 + q.y, 0.3, 0.8), () => 0, 0.1, 0.15); }
  for (let k = 0; k < 9; k++) { const a = k * 2.4, d = 0.05 + 0.19 * Math.sqrt(k / 9), p = v3(Math.cos(a) * d, 0.47, Math.sin(a) * d), t = v3(Math.cos(a * 3), 0.2, Math.sin(a * 3)).normalize().multiplyScalar(0.045); m.tubo([p.clone().addScaledVector(t, -1), p.clone().addScaledVector(t, -0.4), p.clone().addScaledVector(t, 0.4), p.clone().add(t)], (q) => 0.034 * Math.sin(Math.PI * (0.12 + 0.76 * q)), 7, C.cascaClara, () => 0, 0.02, 1); }
  return m.fecha();
}
/** ossada antiga: coluna, costelas e crânio */
function ossada(sem) {
  const r = sorteador(sem), m = new Molde(), nada = () => 0, col = curva(v3(0, 0.16, -1.5), v3(0.12, 0.10, 1.1), 10, r, 0.16); m.tubo(col, (t, a) => 0.05 * (1 + 0.35 * Math.cos(t * 62)) * (0.45 + 0.55 * Math.sin(Math.PI * (0.12 + 0.8 * t))), 6, C.cascaClara, nada, 0.6);
  for (let k = 0; k < 8; k++) for (const s of [1, -1]) { if (r() < 0.16) continue; const p = col[3 + Math.floor(k * 0.75)].clone().add(v3(0, 0, (k % 2) * 0.12)), h = 0.52 * Math.sin(Math.PI * (0.25 + 0.6 * k / 8)); m.tubo([p, p.clone().add(v3(s * 0.26, h * 0.75, 0.02)), p.clone().add(v3(s * 0.44, h * 0.55, 0.05)), p.clone().add(v3(s * 0.46, h * 0.08, 0.10))], (t) => 0.020 * (1 - 0.5 * t), 4, C.cascaClara, nada, 0.6); }
  m.tubo([v3(0.12, 0.13, 1.15), v3(0.15, 0.17, 1.35), v3(0.18, 0.13, 1.62), v3(0.22, 0.08, 2.05)], (t, a) => (0.15 - 0.10 * t) * (1 + 0.18 * Math.cos(a * 2)) * (t < 0.01 || t > 0.99 ? 0.4 : 1), 8, C.cascaClara, nada, 0.6); return m.fecha();
}
function hastes(sem, n, esp, h0, h1, R, cel, deitado = false) { const r = sorteador(sem), m = new Molde(); for (let k = 0; k < n; k++) { const a = k * 2.4 + r(), d = Math.sqrt(r()) * esp, p = v3(Math.cos(a) * d, deitado ? 0.02 + r() * 0.03 : -0.12, Math.sin(a) * d), L = r.entre(h0, h1), b = r() * PI2, e = deitado ? p.clone().add(v3(Math.cos(b) * L, r.entre(0, 0.05), Math.sin(b) * L)) : p.clone().add(v3(r.entre(-0.03, 0.03), L + 0.12, r.entre(-0.03, 0.03))); m.tubo([p, p.clone().lerp(e, 0.55).add(v3(0, deitado ? 0.03 : 0, 0)), e], (t) => R * (1 - 0.62 * t), 4, cel, () => 0, 0.7, 0.85); } return m.fecha(); }
/** cipós pendurados na copa (o ponto de apoio fica em y = 0 e a planta desce) */
function cipo(sem) { const r = sorteador(sem), m = new Molde(); for (let k = 0; k < 5; k++) { const a = k * 1.3 + r(), p = v3(Math.cos(a) * 0.5 * r(), 0, Math.sin(a) * 0.5 * r()), L = r.entre(2.2, 4.2), g = [0, 0.33, 0.66, 1].map((t) => v3(p.x + 0.16 * Math.sin(t * 5 + k), -L * t, p.z + 0.14 * Math.cos(t * 4 + k * 2))); m.tubo(g, () => 0.014, 3, C.casca, (q) => clamp(-q.y / 4, 0, 1) * 1.4, 0.6, 0.7); for (let i = 1; i < 4; i++) m.carta(g[i].clone().add(v3(0, 0.5, 0)), v3(r.entre(-0.2, 0.2), -1, r.entre(-0.2, 0.2)).normalize(), v3(Math.cos(a), 0, Math.sin(a)), 0.62, 0.95, C.clara, v3(0, -2, 0), () => 0.75, (q) => clamp(-q.y / 4, 0, 1) * 1.4, 0.8, 0, 0.3); } return m.fecha(); }
/** cupinzeiro: torre de barro endurecido */
export function cupim(sem) { const g = pedra(sem, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.7, t = clamp((y + 1) / 2, 0, 1), k = lerp(0.92, 0.30, Math.pow(t, 1.3)) * (1 + 0.13 * ruido(p.getX(i) * 4 + sem, t * 6)); p.setXYZ(i, p.getX(i) * k, (t * 2.1 - 0.35) * (1 + 0.08 * ruido(p.getX(i) * 3, p.getZ(i) * 3 + sem)), p.getZ(i) * k); } g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere(); return g; }
/** seixos: pedrinhas soltas na praia */
export function seixos(sem) { const r = sorteador(sem), pos = [], nor = [], id = []; for (let k = 0; k < 12; k++) { const g = pedra(sem * 13 + k, 1), p = g.attributes.position, n = g.attributes.normal, a = k * 2.4, d = 0.12 + Math.sqrt(k / 12) * 0.75, s = r.entre(0.035, 0.13), b = pos.length / 3; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i) * s + Math.cos(a) * d, p.getY(i) * s + s * 0.2, p.getZ(i) * s + Math.sin(a) * d); nor.push(n.getX(i), n.getY(i), n.getZ(i)); } for (const i of g.index.array) id.push(b + i); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(id); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
export function pedra(sem, sub) {
  const g0 = new THREE.IcosahedronGeometry(1, sub), p = g0.attributes.position, mapa = new Map(), pos = [], id = []; const r = sorteador(sem), ax = r.entre(0.85, 1.25), ay = r.entre(0.55, 0.8), az = r.entre(0.8, 1.15), s = sem * 3.7;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`; let j = mapa.get(k); if (j === undefined) { j = pos.length / 3; mapa.set(k, j); let d = 1 + 0.24 * ruido(x * 1.3 + s, y * 1.3 + z * 1.1) + 0.13 * ruido(x * 3.1 - s, z * 3.1 + y * 2.3) + 0.05 * ruido(x * 7 + z * 3, y * 7 + s); const c = Math.max(Math.abs(x * 0.9 + y * 0.35), Math.abs(z * 0.85 - y * 0.4), Math.abs(y)); d *= lerp(1, 0.86 / Math.max(c, 0.62), 0.45); pos.push(x * d * ax, y * d * ay, z * d * az); } id.push(j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(id); g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}

/** espécies de árvores: função geradora por nível de detalhe */
export const ESPECIES = [
  { nome: 'figueira', r: 0.62, gera: (d) => frondosa(11, d, { h: 12.5, tronco: 0.30, raio: 0.52, raizes: 0.95, copa: 6.4, galhos: 8, cartas0: 230, cartas1: 74, folha: 2.7, folhaCel: C.escura, casca: C.casca }) },
  { nome: 'figueira2', r: 0.55, gera: (d) => frondosa(29, d, { h: 10.5, tronco: 0.36, raio: 0.42, raizes: 0.7, copa: 5.0, galhos: 7, cartas0: 190, cartas1: 62, folha: 2.4, folhaCel: C.escura, casca: C.casca }) },
  { nome: 'cambara', r: 0.30, gera: (d) => frondosa(47, d, { h: 11, tronco: 0.42, raio: 0.25, copa: 3.6, galhos: 7, cartas0: 165, cartas1: 54, folha: 2.0, folhaCel: C.clara, casca: C.casca }) },
  { nome: 'cambara2', r: 0.26, gera: (d) => frondosa(53, d, { h: 8.4, tronco: 0.38, raio: 0.21, copa: 3.3, galhos: 6, cartas0: 140, cartas1: 46, folha: 1.9, folhaCel: C.clara, casca: C.cascaClara }) },
  { nome: 'ipe-amarelo', r: 0.26, gera: (d) => frondosa(71, d, { h: 9.8, tronco: 0.42, raio: 0.22, copa: 3.5, galhos: 7, cartas0: 150, cartas1: 50, folha: 1.9, folhaCel: C.amarelo, casca: C.casca }) },
  { nome: 'ipe-rosa', r: 0.28, gera: (d) => frondosa(83, d, { h: 10.6, tronco: 0.42, raio: 0.24, copa: 3.9, galhos: 7, cartas0: 165, cartas1: 54, folha: 2.0, folhaCel: C.rosa, casca: C.casca }) },
  { nome: 'caranda', r: 0.20, gera: (d) => palmeira(97, d, { h: 8.6, inclina: 0.7, raio: 0.145, escamas: 1, casca: C.cascaClara, leque: true, comp: 1.55, larg: 0.98, f0: 34, f1: 15, folhaCel: C.caranda }) },
  { nome: 'acuri', r: 0.24, gera: (d) => palmeira(101, d, { h: 2.6, inclina: 0.4, raio: 0.19, escamas: 1, casca: C.casca, comp: 3.9, larg: 0.42, f0: 22, f1: 11, folhaCel: C.acuri }) },
  { nome: 'embauba', r: 0.17, gera: (d) => embauba(113, d) },
  { nome: 'seca', r: 0.27, gera: (d) => seca(127, d) },
  // Manguezal e Cerrado
  { nome: 'mangue', r: 0.30, gera: (d) => frondosa(139, d, { h: 7.6, tronco: 0.44, raio: 0.17, escoras: d ? 8 : 13, copa: 3.3, galhos: 6, cartas0: 150, cartas1: 50, folha: 1.75, folhaCel: C.escura, casca: C.casca }) },
  { nome: 'pautorto', r: 0.22, gera: (d) => frondosa(151, d, { h: 4.9, tronco: 0.40, raio: 0.19, torto: 0.42, copa: 2.5, galhos: 7, cartas0: 58, cartas1: 26, folha: 1.35, folhaCel: C.arbusto, casca: C.casca }) },
  { nome: 'buriti', r: 0.27, gera: (d) => palmeira(163, d, { h: 11.2, inclina: 0.35, raio: 0.20, escamas: 1, casca: C.cascaClara, leque: true, comp: 2.15, larg: 1.02, f0: 32, f1: 14, folhaCel: C.caranda }) },
  // Floresta Amazônica
  { nome: 'sumauma', r: 1.5, gera: (d) => frondosa(167, d, { h: 24, tronco: 0.47, raio: 0.90, raizes: 1.45, copa: 9.2, galhos: 10, cartas0: 270, cartas1: 84, folha: 3.7, folhaCel: C.escura, casca: C.cascaClara }) },
  { nome: 'castanheira', r: 0.55, gera: (d) => frondosa(173, d, { h: 19.5, tronco: 0.58, raio: 0.48, raizes: 0.3, copa: 5.4, galhos: 8, cartas0: 200, cartas1: 64, folha: 2.9, folhaCel: C.escura, casca: C.casca }) },
  { nome: 'acai', r: 0.13, gera: (d) => palmeira(179, d, { h: 9.6, inclina: 0.9, raio: 0.085, casca: C.cascaClara, comp: 2.8, larg: 0.5, f0: 17, f1: 9, folhaCel: C.acuri }) },
  // Litoral
  { nome: 'coqueiro', r: 0.20, gera: (d) => palmeira(181, d, { h: 7.8, inclina: 3.4, raio: 0.15, escamas: 1, casca: C.cascaClara, comp: 3.7, larg: 0.46, f0: 22, f1: 12, folhaCel: C.acuri }) },
  { nome: 'cajueiro', r: 0.25, gera: (d) => frondosa(199, d, { h: 4.6, tronco: 0.26, raio: 0.22, torto: 0.5, copa: 3.5, galhos: 7, cartas0: 120, cartas1: 42, folha: 1.7, folhaCel: C.clara, casca: C.casca }) },
  // Caatinga
  { nome: 'mandacaru', r: 0.26, gera: (d) => cacto(191, d) },
  { nome: 'juazeiro', r: 0.26, gera: (d) => frondosa(193, d, { h: 5.6, tronco: 0.34, raio: 0.24, copa: 3.3, galhos: 6, cartas0: 135, cartas1: 46, folha: 1.5, folhaCel: C.escura, casca: C.casca }) },
  { nome: 'catingueira', r: 0.15, gera: (d) => frondosa(197, d, { h: 4.3, tronco: 0.30, raio: 0.11, torto: 0.5, copa: 2.5, galhos: 8, cartas0: 38, cartas1: 17, folha: 2.0, folhaCel: C.galhos, casca: C.cascaClara }) },
  // Serra das Araucárias e Terras de Gargantula
  { nome: 'araucaria', r: 0.42, gera: (d) => araucaria(211, d) },
  { nome: 'bracatinga', r: 0.18, gera: (d) => frondosa(223, d, { h: 8.2, tronco: 0.46, raio: 0.15, copa: 2.6, galhos: 7, cartas0: 110, cartas1: 38, folha: 1.7, folhaCel: C.escura, casca: C.cascaClara }) },
  { nome: 'xaxim', r: 0.22, gera: (d) => palmeira(227, d, { h: 2.9, inclina: 0.3, raio: 0.20, casca: C.casca, comp: 2.3, larg: 0.62, f0: 18, f1: 10, folhaCel: C.samambaia }) },
  // novas da 1.4
  { nome: 'jacaranda', r: 0.27, gera: (d) => frondosa(241, d, { h: 9.2, tronco: 0.36, raio: 0.24, torto: 0.30, copa: 4.7, galhos: 8, cartas0: 175, cartas1: 58, folha: 2.0, folhaCel: C.roxo, casca: C.casca }) },
  { nome: 'bambu', r: 0.55, gera: (d) => bambuzal(251, d) },
  { nome: 'queimada', r: 0.22, gera: (d) => queimada(229, d) },
  // Savana
  { nome: 'acacia', r: 0.26, gera: (d) => acacia(233, d) },
  { nome: 'baoba', r: 1.55, gera: (d) => baoba(239, d) },
];
/** plantas baixas: raio máximo de visão relativo e geometria única */
export const PLANTAS = {
  arbusto: () => touceira(3, C.arbusto, 5, 2.0, 1.7, 0.45, { raio: 0.25, vento: 0.35 }),
  arbusto2: () => touceira(5, C.clara, 5, 2.3, 2.1, 0.5, { raio: 0.2, vento: 0.4 }),
  samambaia: () => touceira(7, C.samambaia, 4, 1.5, 1.0, 0.7, { raio: 0.1, vento: 0.3 }),
  capimAlto: () => touceira(9, C.capimAlto, 5, 1.35, 1.35, 0.25, { raio: 0.3, vento: 0.9 }),
  taboa: () => touceira(13, C.taboa, 5, 1.7, 1.95, 0.15, { raio: 0.45, vento: 0.6 }),
  aguape: () => touceira(17, C.aguape, 5, 0.75, 0.52, 0.5, { raio: 0.42, vento: 0.25 }),
  regia: () => flutuante(19, C.regia, 4, 1.25, 1.35),
  capimOuro: () => touceira(29, C.capimSeco, 5, 1.25, 1.15, 0.30, { raio: 0.32, vento: 1.0 }),
  florAmarela: () => touceira(31, C.amarelo, 3, 0.62, 0.62, 0.35, { raio: 0.14, vento: 0.5 }),
  florRosa: () => touceira(37, C.rosa, 3, 0.58, 0.60, 0.35, { raio: 0.14, vento: 0.5 }),
  bromelia: () => touceira(41, C.acuri, 6, 0.42, 0.95, 1.25, { raio: 0.06, vento: 0.1 }),
  pneuma: () => hastes(43, 30, 1.25, 0.10, 0.34, 0.016, C.casca),
  gravetos: () => hastes(47, 11, 0.8, 0.35, 1.1, 0.016, C.casca, true),
  ossada: () => ossada(53),
  ninho: () => ninho(59),
  cipo: () => cipo(61),
  bananeira: () => bananeira(257),
  heliconia: () => touceira(73, C.larga, 4, 2.4, 2.1, 0.35, { raio: 0.2, vento: 0.3 }),
  galhoseco: () => touceira(67, C.galhos, 4, 2.1, 1.5, 0.35, { raio: 0.2, vento: 0.12 }),
  xique: () => cacto(71, 1, true),
  salsa: () => flutuante(79, C.salsa, 4, 1.7, 1.0),
  alga: () => touceira(23, C.capimAlto, 4, 0.9, 1.15, 0.4, { raio: 0.25, vento: 1.6 }),
  leque: () => touceira(83, C.leque, 2, 1.35, 1.25, 0.12, { raio: 0.05, vento: 0.55 }),
  coral: () => touceira(89, C.coral, 4, 1.5, 0.95, 0.42, { raio: 0.22, vento: 0 }),
};
