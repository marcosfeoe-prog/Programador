// Gera assets/models.json (malhas dos personagens e dos braços em 1ª pessoa).
// Uso: node tools/bake-models.mjs
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { polygonize, pieceSDF } from './sdf.mjs';
import { CHARS } from './char-defs.mjs';

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const MAT = { MATTE: 0, GLOSS: 1, HAIR: 2, GLOW: 3, GLASS: 4, CAMO: 5, FUR: 6, SKIN: 7, LEAF: 8, FLAG: 9, METAL: 10 };
const b64 = (t) => Buffer.from(t.buffer, t.byteOffset, t.byteLength).toString('base64');

function bakeSet(def, scale, cull) {
  const bi = Object.fromEntries(def.bones.map((b, i) => [b[0], i]));
  const out = { P: [], N: [], C: [], M: [], J: [], W: [], I: [], U: [] };
  const sdfs = def.pieces.map((p) => pieceSDF(p));
  def.pieces.forEach((pc, k) => {
    if (scale > 1.3 && pc.hiOnly) return;
    const m = polygonize(pc, pc.res * scale), base = out.P.length / 3, nv = m.pos.length / 3, col = hex(pc.color), adds = pc.prims.filter((q) => !q.op);
    const dead = new Uint8Array(nv);
    for (let i = 0; i < nv; i++) {
      const p = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], n = [m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]];
      let ao = 1;
      for (const [h, w] of [[0.02, 0.45], [0.05, 0.4], [0.11, 0.35]]) { const q = [p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h]; let d = 9; for (const s of sdfs) d = Math.min(d, s(q)); ao -= w * Math.max(0, 1 - Math.max(0, d) / h); }
      ao = Math.max(0, Math.min(1, ao));
      let c = col; if (pc.paint) for (const pt of pc.paint) if (pt.in.d(p) < 0) c = hex(pt.color);
      if (!pc.noCull) for (let j = 0; j < sdfs.length; j++) if (j !== k && sdfs[j](p) < -cull) { dead[i] = 1; break; }
      // pesos do esqueleto pela proximidade das primitivas
      const w = {}; const sg = pc.sigma ?? 0.022; let dm = 9; const ds = adds.map((q) => { const d = q.d(p); dm = Math.min(dm, d); return d; });
      adds.forEach((q, a) => { const f = Math.exp(-(ds[a] - dm) / sg); if (f < 0.02) return; const bn = q.bone || pc.bone; if (q.bone2) { const t = q.t(p), u = q.curve ? q.curve(t) : t * t * (3 - 2 * t); w[bn] = (w[bn] || 0) + f * (1 - u); w[q.bone2] = (w[q.bone2] || 0) + f * u; } else w[bn] = (w[bn] || 0) + f; });
      let e = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 3); const sm = e.reduce((s, x) => s + x[1], 0); e = e.map((x) => [x[0], x[1] / sm]);
      while (e.length < 3) e.push([e[0][0], 0]);
      let tot = 0; const q = e.map((x) => { const v = Math.round(x[1] * 255); tot += v; return v; }); q[0] += 255 - tot;
      for (const x of e) { if (bi[x[0]] === undefined) throw new Error(`${def.id}/${pc.name}: osso ${x[0]}`); out.J.push(bi[x[0]]); }
      out.W.push(...q); out.P.push(...p); out.N.push(...n.map((v) => Math.round(v * 127))); out.C.push(...c, Math.round(ao * 255)); out.M.push(MAT[pc.mat || 'MATTE'], 0); out.U.push(0, 0);
    }
    for (let i = 0; i < m.idx.length; i += 3) { const [a, b, c] = [m.idx[i], m.idx[i + 1], m.idx[i + 2]]; if (dead[a] && dead[b] && dead[c]) continue; out.I.push(base + a, base + b, base + c); }
  });
  return compact(out);
}
function compact(o) { // remove vértices não usados
  const n = o.P.length / 3, mp = new Int32Array(n).fill(-1), r = { P: [], N: [], C: [], M: [], J: [], W: [], I: [], U: [] }; let k = 0;
  for (const i of o.I) { if (mp[i] < 0) { mp[i] = k++; r.P.push(...o.P.slice(i * 3, i * 3 + 3)); r.N.push(...o.N.slice(i * 3, i * 3 + 3)); r.C.push(...o.C.slice(i * 4, i * 4 + 4)); r.M.push(o.M[i * 2], 0); r.J.push(...o.J.slice(i * 3, i * 3 + 3)); r.W.push(...o.W.slice(i * 3, i * 3 + 3)); } r.I.push(mp[i]); }
  return r;
}
const pack = (r) => { // paleta de cor+material: 1 byte por vértice
  const pal = [], ix = new Map(), K = [], A = [];
  for (let i = 0; i < r.P.length / 3; i++) { const e = [r.C[i * 4], r.C[i * 4 + 1], r.C[i * 4 + 2], r.M[i * 2]], k = e.join(); if (!ix.has(k)) { ix.set(k, pal.length); pal.push(e); } K.push(ix.get(k)); A.push(r.C[i * 4 + 3]); }
  return { n: r.P.length / 3, P: b64(Int16Array.from(r.P, (v) => Math.round(v * 12000))), N: b64(Int8Array.from(r.N)), pal, K: b64(Uint8Array.from(K)), A: b64(Uint8Array.from(A)), J: b64(Uint8Array.from(r.J)), W: b64(Uint8Array.from(r.W)), I: b64(Uint16Array.from(r.I)) };
};

// Remendos de rosto/estampas projetados sobre a superfície.
function patch(def, d) {
  const pcs = def.pieces.filter((p) => d.on.includes(p.name)).map((p) => pieceSDF(p)), f = (p) => Math.min(...pcs.map((s) => s(p)));
  const [nu, nv] = d.seg || [14, 12], P = [], N = [], U = [], I = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv; let o, dir;
    if (d.ang) { const a = (u - 0.5) * d.ang[0], b = (v - 0.5) * d.ang[1] + (d.pitch || 0); dir = [-Math.sin(a) * Math.cos(b), -Math.sin(b), -Math.cos(a) * Math.cos(b)]; o = d.c.map((c, k) => c - dir[k] * 0.6); }
    else { const s = d.back ? -1 : 1; dir = [0, 0, -s]; o = [d.c[0] + (u - 0.5) * d.w * s, d.c[1] + (v - 0.5) * d.h, d.c[2] + s * 0.5]; }
    let t = 0, bt = 0, bd = 9; for (let k = 0; k < 90; k++) { const p = o.map((c, q) => c + dir[q] * t), e = f(p); if (e < bd) { bd = e; bt = t; } if (e < 0.0008 || t > 1.1) break; t += e * 0.85; }
    const p = o.map((c, q) => c + dir[q] * bt), e = 0.003, g = [0, 1, 2].map((a) => { const x = [...p], y = [...p]; x[a] += e; y[a] -= e; return f(x) - f(y); }), l = Math.hypot(...g) || 1, n = g.map((x) => x / l);
    P.push(...p.map((x, q) => x + n[q] * (d.off ?? 0.0035))); N.push(...n); U.push(u, v);
  }
  const w = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i; I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  const q = (a, m) => a.map((x) => Math.round(x * m) / m);
  return { P: q(P, 1e4), N: q(N, 1e2), U: q(U, 1e3), I, bone: d.bone, face: !!d.face, rect: d.rect || null };
}

const only = process.argv[2], out = {}; let tot = 0;
for (const d of CHARS) {
  if (only && d.id !== only) continue;
  const t = Date.now(), b = { bones: d.bones, chains: d.chains, prop: d.prop };
  const hi = bakeSet(d, 1.17, 0.02), lo = bakeSet(d, 2.7, 0.03); b.hi = pack(hi); b.lo = pack(lo);
  b.patches = d.patches.map((p) => patch(d, p));
  const a = bakeSet(d.arm, 1.25, 0.006); b.arm = { bones: d.arm.bones, m: pack(a) };
  out[d.id] = b; const kb = JSON.stringify(b).length / 1024; tot += kb;
  console.log(d.id, 'v', hi.P.length / 3, 't', hi.I.length / 3, '| lod v', lo.P.length / 3, 't', lo.I.length / 3, '| braço v', a.P.length / 3, `| ${kb.toFixed(0)} KB ${Date.now() - t}ms`);
}
const f = fileURLToPath(new URL('../assets/models.json', import.meta.url));
const prev = only && fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : {};
fs.writeFileSync(f, JSON.stringify({ ...prev, ...out }));
console.log('total', (tot / 1024).toFixed(2), 'MB');
