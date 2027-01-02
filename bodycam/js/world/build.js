// Construtor determinístico do mundo: gera malhas por setor, mapas de luz, colisores, portas, vidros e luzes.
// Roda igual no navegador e no Node (assador de iluminação), por isso não depende do three.js.
export const L = { asfalto: 0, calcada: 1, piso_fab: 2, concreto: 3, reboco: 4, tijolo: 5, tijolo_br: 6, azulejo: 7, piso_tile: 8, lajota: 9, linoleo: 10, parquet: 11, forro: 12, xadrez: 13, metal_pint: 14, metal: 15, ferrugem: 16, ondulada: 17, madeira: 18, madeira2: 19, siding: 20, telha: 21, manta: 22, grama: 23, terra: 24, brita: 25, papelao: 26, tecido: 27, carpete: 28, borracha: 29, plastico: 30, papeis: 31, placas: 32, movelA: 33, movelB: 34, movelC: 35, casca: 36, pintura: 40, vidro: 41, luz: 42, cromo: 43, lisoEsc: 44 };
const MPT = [4, 3, 5, 3.2, 3, 1.9, 1.6, 1.4, 1.8, 1.6, 2, 2, 3.6, 1, 1.6, 1, 1.5, 2.4, 2, 1.5, 2.2, 2.4, 3, 3, 3, 3, 1, .5, 1.5, .6, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
const AVG = [.27, .385, .315, .323, .62, .27, .385, .64, .252, .3, .215, .16, .66, .26, .615, .35, .16, .34, .285, .197, .497, .155, .218, .255, .165, .252, .31, .552, .17, .13, .574];
// som/impacto por camada
const SOM = { xadrez: 'metal', metal_pint: 'metal', metal: 'metal', ferrugem: 'metal', ondulada: 'metal', cromo: 'metal', pintura: 'metal', madeira: 'madeira', madeira2: 'madeira', parquet: 'madeira', siding: 'madeira', grama: 'grama', terra: 'grama', brita: 'brita', papelao: 'macio', tecido: 'macio', carpete: 'macio', borracha: 'macio', forro: 'macio', movelA: 'madeira', movelB: 'madeira', movelC: 'madeira', casca: 'madeira', linoleo: 'concreto', plastico: 'macio', manta: 'macio' };
export const somDe = l => SOM[l] || 'concreto';
export function rng(s) { let a = s >>> 0; const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.r = (a, b) => a + (b - a) * f(); f.i = n => (f() * n) | 0; f.p = l => l[(f() * l.length) | 0]; return f; }
class Vet { constructor(T, n) { this.a = new T(n); this.n = 0; } g(k) { if (this.n + k > this.a.length) { const b = new this.a.constructor(Math.max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b; } } fim() { return this.a.slice(0, this.n); } }
class Setor { constructor(k, z) { this.k = k; this.z = z; this.ext = z.ext ? 1 : 0; this.env = z.env || 0; this.poca = z.poca || 0; this.P = new Vet(Float32Array, 3072); this.N = new Vet(Int8Array, 4096); this.U = new Vet(Float32Array, 2048); this.M = new Vet(Uint8Array, 4096); this.C = new Vet(Int32Array, 1024); this.S = new Vet(Float32Array, 2048); this.I = [new Vet(Uint32Array, 3072), new Vet(Uint32Array, 3072)]; this.nv = 0; this.D = null; } }
export class Construtor {
  constructor(modelos, plantas) {
    this.mod = modelos; this.pla = plantas; this.set = new Map(); this.cart = []; this.col = []; this.portas = []; this.vidros = []; this.luzes = []; this.salas = []; this.obj = []; this.verde = []; this.pontos = { cob: [], prova: [], ref: [], gotas: [], sons: [] }; this.bits = []; this.escadas = [];
    this.T = [0, 0, 0, 1, 0]; this.z = { k: 'ext', ext: 1, cel: 32 }; this.det = 0; this.r = rng(4711); this.dec = new Map(); this.bruto = 1;
  }
  // ---------- setores e transformações
  setor(x, z) { const q = this.z, c = q.cel || 18, k = q.k + ':' + Math.floor(x / c) + ':' + Math.floor(z / c); let s = this.set.get(k); if (!s) this.set.set(k, s = new Setor(k, q)); return s; }
  zona(z, f) { const a = this.z; this.z = z; f(); this.z = a; }
  em(x, y, z, yaw, f) { const a = this.T, c = Math.cos(yaw), s = Math.sin(yaw); this.T = [a[0] + a[3] * x + a[4] * z, a[1] + y, a[2] - a[4] * x + a[3] * z, a[3] * c - a[4] * s, a[4] * c + a[3] * s]; f(this); this.T = a; }
  detalhe(f) { const d = this.det; this.det = 1; f(); this.det = d; }
  w(p) { const t = this.T; return [t[0] + t[3] * p[0] + t[4] * p[2], t[1] + p[1], t[2] - t[4] * p[0] + t[3] * p[2]]; }
  dw(p) { const t = this.T; return [t[3] * p[0] + t[4] * p[2], p[1], -t[4] * p[0] + t[3] * p[2]]; }
  // ---------- geometria
  carta(O, U, V, d) { d *= 1.3; const lu = Math.hypot(...U), lv = Math.hypot(...V); this.cart.push({ O, U, V, lu, lv, w: Math.max(2, Math.ceil(lu * d) + 1), h: Math.max(2, Math.ceil(lv * d) + 1), x: 0, y: 0 }); return this.cart.length - 1; }
  tinta(l, c) { if (!c) return [255, 255, 255]; const a = typeof l === 'number' ? 1 : AVG[L[l]]; return c.map(v => Math.max(0, Math.min(255, Math.round((a ? v / a : v) * 255)))); }
  /** retângulo em coordenadas de mundo: O canto, U e V arestas; normal = U×V. o: {c: carta, cor, uv:[u0,v0,u1,v1] célula, e: escala, gira} */
  ret(O, U, V, l, o = {}) {
    const lu = Math.hypot(U[0], U[1], U[2]), lv = Math.hypot(V[0], V[1], V[2]); if (lu < 1e-4 || lv < 1e-4) return;
    const u = U.map(x => x / lu), v = V.map(x => x / lv), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], s = o.s || this.setor(O[0] + (U[0] + V[0]) / 2 - n[0] * .02, O[2] + (U[2] + V[2]) / 2 - n[2] * .02), lay = L[l], m = (o.e || 1) / MPT[lay], c = o.t || this.tinta(l, o.cor);
    const sub = o.c == null ? (o.sub || 2.2) : 1e9, nu = Math.max(1, Math.ceil(lu / sub)), nv = Math.max(1, Math.ceil(lv / sub)), b = s.nv, k = (nu + 1) * (nv + 1); s.P.g(k * 3); s.N.g(k * 4); s.U.g(k * 2); s.M.g(k * 4); s.C.g(k); s.S.g(k * 2);
    const ct = o.c != null ? this.cart[o.c] : null, du = O[0] * u[0] + O[1] * u[1] + O[2] * u[2], dv = O[0] * v[0] + O[1] * v[1] + O[2] * v[2], ou = o.ou || 0, ov = o.ov || 0;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = i / nu * lu, d = j / nv * lv, x = O[0] + u[0] * a + v[0] * d, y = O[1] + u[1] * a + v[1] * d, z = O[2] + u[2] * a + v[2] * d, P = s.P, N = s.N, W = s.U, M = s.M, S = s.S;
      P.a[P.n++] = x; P.a[P.n++] = y; P.a[P.n++] = z; N.a[N.n++] = Math.round(n[0] * 127); N.a[N.n++] = Math.round(n[1] * 127); N.a[N.n++] = Math.round(n[2] * 127); N.a[N.n++] = 127;
      if (o.uv) { W.a[W.n++] = o.uv[0] + (o.uv[2] - o.uv[0]) * i / nu; W.a[W.n++] = o.uv[3] + (o.uv[1] - o.uv[3]) * j / nv; } else if (o.gira) { W.a[W.n++] = (dv + d + ov) * m; W.a[W.n++] = (du + a + ou) * m; } else { W.a[W.n++] = (du + a + ou) * m; W.a[W.n++] = -(dv + d + ov) * m; }
      M.a[M.n++] = lay; M.a[M.n++] = c[0]; M.a[M.n++] = c[1]; M.a[M.n++] = c[2]; s.C.a[s.C.n++] = ct ? o.c : -1;
      if (ct) { const q = [x - ct.O[0], y - ct.O[1], z - ct.O[2]]; S.a[S.n++] = (q[0] * ct.U[0] + q[1] * ct.U[1] + q[2] * ct.U[2]) / (ct.lu * ct.lu); S.a[S.n++] = (q[0] * ct.V[0] + q[1] * ct.V[1] + q[2] * ct.V[2]) / (ct.lv * ct.lv); } else { S.a[S.n++] = 0; S.a[S.n++] = 0; }
      s.nv++;
    }
    const I = s.I[this.det]; I.g(nu * nv * 6); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, d = a + nu + 1; I.a[I.n++] = a; I.a[I.n++] = a + 1; I.a[I.n++] = d + 1; I.a[I.n++] = a; I.a[I.n++] = d + 1; I.a[I.n++] = d; }
    return s;
  }
  rl(O, U, V, l, o) { return this.ret(this.w(O), this.dw(U), this.dw(V), l, o); } // local
  /** malha solta (local): P lista de pontos, T triângulos, suaviza por normal dada */
  malha(P, N, U, T, l, cor) {
    const c = this.w([0, 0, 0]), s = this.setor(c[0], c[2]), b = s.nv, k = P.length, t = this.tinta(l, cor), lay = L[l]; s.P.g(k * 3); s.N.g(k * 4); s.U.g(k * 2); s.M.g(k * 4); s.C.g(k); s.S.g(k * 2);
    for (let i = 0; i < k; i++) { const p = this.w(P[i]), n = this.dw(N[i]); s.P.a.set(p, s.P.n); s.P.n += 3; for (let j = 0; j < 3; j++) s.N.a[s.N.n++] = Math.round(n[j] * 127); s.N.a[s.N.n++] = 127; s.U.a[s.U.n++] = U[i][0]; s.U.a[s.U.n++] = U[i][1]; s.M.a[s.M.n++] = lay; for (let j = 0; j < 3; j++) s.M.a[s.M.n++] = t[j]; s.C.a[s.C.n++] = -1; s.S.n += 2; s.nv++; }
    const I = s.I[this.det]; I.g(T.length); for (const q of T) I.a[I.n++] = b + q;
  }
  /** caixa local centrada em (x,y,z) com dimensões (w,h,d); o.b chanfro, o.col colisor, o.f faces 'xXyYzZ' a omitir, o.rx/rz inclinação */
  cx(x, y, z, w, h, d, l, o = {}) {
    const a = w / 2, b = h / 2, c = d / 2, sk = o.f || '', R = o.rx || o.rz || o.ry ? rot(o.rx || 0, o.ry || 0, o.rz || 0) : null, p = (i, j, k) => { let q = [i, j, k]; if (R) q = mul(R, q); return this.w([x + q[0], y + q[1], z + q[2]]); }, t = o.t || this.tinta(l, o.cor), h0 = (Math.abs(x * 7.3 + y * 3.1 + z * 5.7 + this.T[0] * 1.7 + this.T[2] * 2.3) * 13.7) % 7, e = { t, ou: h0, ov: h0 * 1.7, e: o.e, sub: o.sub };
    const q = (A, B, D, uv, g) => { const O = p(...A), U = p(...B), V = p(...D); e.uv = uv; e.gira = g; this.ret(O, [U[0] - O[0], U[1] - O[1], U[2] - O[2]], [V[0] - O[0], V[1] - O[1], V[2] - O[2]], l, e); }, m = Math.min(a, b, c), v = o.b ? Math.min(o.b, m * .45) : 0, A = a - v, B = b - v, C = c - v, g = o.g, D = -b;
    if (!sk.includes('X')) q([a, D, C], [a, D, -C], [a, B, C], o.uX, g); if (!sk.includes('x')) q([-a, D, -C], [-a, D, C], [-a, B, -C], o.ux, g); if (!sk.includes('Z')) q([-A, D, c], [A, D, c], [-A, B, c], o.uZ, g); if (!sk.includes('z')) q([A, D, -c], [-A, D, -c], [A, B, -c], o.uz, g); if (!sk.includes('Y')) q([-A, b, C], [A, b, C], [-A, b, -C], o.uY, o.gy); if (!sk.includes('y')) q([-a, D, -c], [a, D, -c], [-a, D, c], o.uy, o.gy);
    if (v) { e.uv = undefined; const E = (i, j, k, i2, j2, k2, i3, j3, k3) => q([i, j, k], [i2, j2, k2], [i3, j3, k3]); E(-A, B, c, A, B, c, -A, b, C); E(A, B, -c, -A, B, -c, A, b, -C); E(a, B, C, a, B, -C, A, b, C); E(-a, B, -C, -a, B, C, -A, b, -C); E(A, D, c, a, D, C, A, B, c); E(a, D, -C, A, D, -c, a, B, -C); E(-a, D, C, -A, D, c, -a, B, C); E(-A, D, -c, -a, D, -C, -A, B, -c); }
    if (o.col) this.colide(x, y, z, a, b, c, somDe(l), o.fl, o.ry || 0);
  }
  /** colisor local (meias-dimensões) */
  colide(x, y, z, a, b, c, m = 'concreto', f = 0, ry = 0) { const p = this.w([x, y, z]), t = this.T; const cs = Math.cos(ry), sn = Math.sin(ry); this.col.push({ x: p[0], y: p[1], z: p[2], a, b, c, k: t[3] * cs - t[4] * sn, s: t[4] * cs + t[3] * sn, m, f }); }
  /** cilindro local; ax eixo 'x','y','z' */
  cil(x, y, z, r, h, l, o = {}) {
    const n = o.n || 12, r2 = o.r2 ?? r, P = [], N = [], U = [], T = [], ax = o.ax || 'y', f = (i, j, k) => ax === 'y' ? [x + i, y + j, z + k] : ax === 'x' ? [x + j, y + i, z + k] : [x + i, y + k, z + j], g = (i, j, k) => ax === 'y' ? [i, j, k] : ax === 'x' ? [j, i, k] : [i, k, j], inv = ax !== 'y', m = (o.e || 1) / MPT[L[l]], sl = (r - r2) / h, sg = Math.max(1, Math.ceil(h / 2.5));
    for (let j = 0; j <= sg; j++) for (let i = 0; i <= n; i++) { const a = i / n * 6.28318, c = Math.cos(a), s = Math.sin(a), R = r + (r2 - r) * j / sg, q = Math.hypot(1, sl); P.push(f(c * R, -h / 2 + h * j / sg, s * R)); N.push(g(c / q, sl / q, s / q)); U.push([Math.round(6.283 * r * m * 2 || 1) / 2 * i / n || a * r * m, -h * j / sg * m]); }
    for (let j = 0; j < sg; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, d = a + n + 1; inv ? T.push(a, a + 1, d + 1, a, d + 1, d) : T.push(a, d + 1, a + 1, a, d, d + 1); }
    if (!o.aberto) for (const e of o.fundo === false ? [1] : [0, 1]) { const R = e ? r2 : r; if (R < .002) continue; const b = P.length; for (let i = 0; i < n; i++) { const a = i / n * 6.28318, c = Math.cos(a), s = Math.sin(a); P.push(f(c * R, e ? h / 2 : -h / 2, s * R)); N.push(g(0, e ? 1 : -1, 0)); U.push([c * R * m, s * R * m]); } for (let i = 1; i < n - 1; i++) (e === 1) !== inv ? T.push(b, b + i + 1, b + i) : T.push(b, b + i, b + i + 1); }
    this.malha(P, N, U, T, l, o.cor); if (o.col) { const q = Math.max(r, r2) * .92; ax === 'y' ? this.colide(x, y, z, q, h / 2, q, somDe(l)) : ax === 'x' ? this.colide(x, y, z, h / 2, q, q, somDe(l)) : this.colide(x, y, z, q, q, h / 2, somDe(l)); }
  }
  /** tubo por pontos locais */
  tubo(pts, r, l, o = {}) {
    const n = o.n || 6, P = [], N = [], U = [], T = [], m = 1 / MPT[L[l]]; let a0 = null, d = 0;
    for (let i = 0; i < pts.length; i++) { const p = pts[i], A = pts[Math.max(0, i - 1)], B = pts[Math.min(pts.length - 1, i + 1)], t = nrm([B[0] - A[0], B[1] - A[1], B[2] - A[2]]); if (!a0) a0 = nrm(cross(t, Math.abs(t[1]) < .9 ? [0, 1, 0] : [1, 0, 0])); const k = dot(a0, t); a0 = nrm([a0[0] - t[0] * k, a0[1] - t[1] * k, a0[2] - t[2] * k]); const b = cross(t, a0); if (i) d += Math.hypot(p[0] - A[0], p[1] - A[1], p[2] - A[2]); for (let j = 0; j <= n; j++) { const q = j / n * 6.28318, c = Math.cos(q), s = Math.sin(q), v = [a0[0] * c + b[0] * s, a0[1] * c + b[1] * s, a0[2] * c + b[2] * s]; P.push([p[0] + v[0] * r, p[1] + v[1] * r, p[2] + v[2] * r]); N.push(v); U.push([j / n * Math.max(.25, 6.28 * r * m), d * m]); } }
    for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, e = a + n + 1; T.push(a, a + 1, e + 1, a, e + 1, e); } this.malha(P, N, U, T, l, o.cor);
  }
  /** modelo pronto (modelos.bin), local */
  modelo(nome, x, y, z, yaw, o = {}) {
    const g = this.mod[nome]; this.em(x, y, z, yaw, () => {
      const t = this.T, s = o.setor || this.setor(t[0], t[2]), k = g.p.length / 3, b = s.nv, e = o.e || 1, R = o.rx || o.rz ? rot(o.rx || 0, 0, o.rz || 0) : null, c = o.cor; s.P.g(k * 3); s.N.g(k * 4); s.U.g(k * 2); s.M.g(k * 4); s.C.g(k); s.S.g(k * 2); let P = s.P.a, N = s.N.a, M = s.M.a, ip = s.P.n, im = s.M.n;
      for (let i = 0; i < k; i++) { let px = g.p[i * 3] * e, py = g.p[i * 3 + 1] * e, pz = g.p[i * 3 + 2] * e, nx = g.n[i * 4], ny = g.n[i * 4 + 1], nz = g.n[i * 4 + 2]; if (R) { [px, py, pz] = mul(R, [px, py, pz]);[nx, ny, nz] = mul(R, [nx, ny, nz]); } P[ip++] = t[0] + t[3] * px + t[4] * pz; P[ip++] = t[1] + py; P[ip++] = t[2] - t[4] * px + t[3] * pz; N[im] = t[3] * nx + t[4] * nz; N[im + 1] = ny; N[im + 2] = -t[4] * nx + t[3] * nz; N[im + 3] = g.n[i * 4 + 3]; const l = g.m[i * 4], q = c && (o.tudo || l === 40); M[im++] = o.fosco && l === 40 ? 14 : o.apagado && l === 42 ? 41 : l; for (let j = 0; j < 3; j++) M[im++] = q ? g.m[i * 4 + 1 + j] * c[j] : g.m[i * 4 + 1 + j]; }
      s.P.n = ip; s.N.n = s.M.n = im; s.U.a.set(g.u, s.U.n); s.U.n += k * 2; s.C.a.fill(-1, s.C.n, s.C.n + k); s.C.n += k; s.S.n += k * 2; s.nv += k; const I = s.I[this.det]; I.g(g.i.length); for (let i = 0; i < g.i.length; i++) I.a[I.n++] = b + g.i[i];
      if (o.col) { const q = o.col === true ? g.caixa : o.col; this.colide(q[0], q[1], q[2], q[3], q[4], q[5], o.m || 'madeira'); }
    });
  }
  /** veículo: objeto próprio com dois níveis de detalhe */
  veiculo(nome, x, z, yaw, o = {}) {
    const id = this.obj.length, zs = this.z, mk = s => { const S = new Setor('v' + id + s, { ext: 1, env: 0 }); this.set.set(S.k, S); return S; }, hi = mk('h'), lo = mk('l'); this.obj.push({ hi: hi.k, lo: lo.k, x, z, nome, yaw, ...o });
    for (const [n, s] of [[nome, hi], [nome + 'L', lo]]) this.modelo(n, x, o.y || 0, z, yaw, { ...o, setor: s }); this.z = zs; const m = this.mod[nome].meta; this.em(x, o.y || 0, z, yaw, () => { const d = o.rebaixa || 0; this.colide(0, .55 - d, 0, m.W / 2, .52, m.L / 2, 'metal'); const f = nome === 'furgao' ? [-.5, 1.05] : nome === 'sedan' ? [-.3, .78] : [-.65, .9]; this.colide(0, m.H * .5 + .5 - d, m.L * f[0] * .1, m.W / 2 - .18, (m.H - 1) / 2, m.L * (nome === 'furgao' ? .40 : nome === 'sedan' ? .26 : .34), 'metal', nome === 'furgao' ? 0 : 1); });
  }
  /** decalque alfa: retângulo mundo com célula do atlas */
  decal(O, U, V, cel, o = {}) { const lu = Math.hypot(...U), lv = Math.hypot(...V), n = nrm(cross(U, V)), s = this.setor(O[0] + (U[0] + V[0]) / 2 - n[0] * .02, O[2] + (U[2] + V[2]) / 2 - n[2] * .02); s.D ||= { P: [], N: [], U: [], M: [], C: [], S: [], I: [], nv: 0 }; const D = s.D, b = D.nv, e = .003, cx = cel % 4 / 4, cy = (cel >> 2) / 4, w = o.cw || 1, k = .002, e2 = o.al || .0025 + (b % 40) * .00004, ct = o.c != null ? this.cart[o.c] : null, t = o.cor || [1, 1, 1, 1]; for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = [O[0] + U[0] * i + V[0] * j + n[0] * e2, O[1] + U[1] * i + V[1] * j + n[1] * e2, O[2] + U[2] * i + V[2] * j + n[2] * e2]; D.P.push(...p); D.N.push(n[0] * 127, n[1] * 127, n[2] * 127, 127); D.U.push(cx + k + (.25 * w - 2 * k) * i, cy + .25 - k - (.25 - 2 * k) * j); D.M.push(t[0] * 255, t[1] * 255, t[2] * 255, (t[3] ?? 1) * 255); D.C.push(ct ? o.c : -1); if (ct) { const q = [p[0] - ct.O[0], p[1] - ct.O[1], p[2] - ct.O[2]]; D.S.push(dot(q, ct.U) / (ct.lu * ct.lu), dot(q, ct.V) / (ct.lv * ct.lv)); } else D.S.push(0, 0); D.nv++; } D.I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  decalLocal(O, U, V, c, o) { this.decal(this.w(O), this.dw(U), this.dw(V), c, o); }
  planta(tipo, x, y, z, yaw, e, c = 1) { this.verde.push([tipo, x, y, z, yaw, e, c]); if (this.pla && this.pla[tipo + '.t']) { this.mod[tipo + '.t'] ||= this.pla[tipo + '.t']; this.modelo(tipo + '.t', x, y, z, yaw, { e }); } }
  vidro(O, U, V, estado, o = {}) { this.vidros.push({ O, U, V, e: estado, ...o }); }
  luz(x, y, z, cor, o = {}) { const p = this.w([x, y, z]); this.luzes.push({ p, cor, ...o }); }
  // ---------- salas
  sala(r) { r.id = this.salas.length; r.h ??= 3.9; this.salas.push(r); return r; }
  salaEm(x, y, z) { let m = null; for (const r of this.salas) if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1 && y > r.y - .6 && y < r.y + r.h + .25 && (!m || r.y > m.y || r.sub)) m = r; return m; }
  /** piso e forro de uma sala com furos [{x0,x1,z0,z1}] */
  pisoTeto(r, o = {}) {
    const g = .0, x0 = r.x0 - g, x1 = r.x1 + g, z0 = r.z0 - g, z1 = r.z1 + g, d = r.dens || 9;
    this.zona(r.zona, () => {
      if (r.piso) { const c = this.carta([x0, r.y, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], d); r.cp = c; for (const [a, b, e, f] of corta([x0, x1, z0, z1], r.furoP)) { this.ret([a, r.y, f], [b - a, 0, 0], [0, 0, e - f], r.piso[0], { c, cor: r.piso[1], gira: r.piso[2] }); this.col.push({ x: (a + b) / 2, y: r.y - .15, z: (e + f) / 2, a: (b - a) / 2, b: .15, c: (f - e) / 2, k: 1, s: 0, m: somDe(r.piso[0]), f: 0 }); } }
      if (r.teto) { const y = r.y + r.h, c = this.carta([x0, y, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], d * .75); r.ct = c; for (const [a, b, e, f] of corta([x0, x1, z0, z1], r.furoT)) this.ret([a, y, e], [b - a, 0, 0], [0, 0, f - e], r.teto[0], { c, cor: r.teto[1] }); }
    });
  }
  /** parede alinhada aos eixos; aberturas ab:[{t,a(posição do centro ao longo),w,y(base),h,...}] */
  /** divide [a,b] em colunas verticais com as aberturas empilhadas de cada uma */
  colunas(ws, a, b) { const X = [...new Set([a, b, ...ws.flatMap(w => [w.a0, w.a1])])].filter(v => v >= a && v <= b).sort((p, q) => p - q), o = []; for (let i = 0; i < X.length - 1; i++) { const u = X[i], v = X[i + 1]; if (v - u < .001) continue; const m = (u + v) / 2, L = ws.filter(w => w.a0 < m && w.a1 > m).sort((p, q) => p.y0 - q.y0), k = o[o.length - 1]; if (!L.length && k && !k[2].length) k[1] = v; else o.push([u, v, L]); } return o; }
  parede(x0, z0, x1, z1, y, h, o = {}) {
    const ex = Math.abs(x1 - x0) > Math.abs(z1 - z0); if (ex ? x1 < x0 : z1 < z0) { [x0, x1] = [x1, x0];[z0, z1] = [z1, z0]; }
    const t = o.t ?? .2, A = ex ? x0 : z0, B = ex ? x1 : z1, K = ex ? z0 : x0, ab = (o.ab || []).slice().sort((p, q) => p.a - q.a), P = (a, yy, s) => ex ? [a, yy, K + s] : [K + s, yy, a], D = (a, yy) => ex ? [a, yy, 0] : [0, yy, a], e0 = o.e0 ?? t / 2, e1 = o.e1 ?? t / 2, R = this.r;
    for (const q of ab) { q.y0 = y + (q.y || 0); q.y1 = q.y0 + q.h; q.a0 = q.a - q.w / 2; q.a1 = q.a + q.w / 2; q.s = []; }
    for (const s of [1, -1]) { // faces
      const cs = new Set([A, B]); for (const r of this.salas) { if (r.y > y + h * .5 || r.y + r.h < y + h * .5) continue; const [p, q, k0, k1] = ex ? [r.x0, r.x1, r.z0, r.z1] : [r.z0, r.z1, r.x0, r.x1], kk = K + s * (t / 2 + .05); if (kk > k0 && kk < k1) for (const v of [p, q]) if (v > A + .01 && v < B - .01) cs.add(v); }
      const c = [...cs].sort((a, b) => a - b); for (let i = 0; i < c.length - 1; i++) {
        let a = c[i], b = c[i + 1]; const m = (a + b) / 2, r = this.salaEm(...(ex ? [m, y + h * .5, K + s * (t / 2 + .05)] : [K + s * (t / 2 + .05), y + h * .5, m])); if (!r && o.semExt) continue;
        let f0 = y, f1 = y + h, mat = o.ext || ['concreto'], bar = o.extBar; if (r) { f0 = Math.max(f0, r.y); f1 = Math.min(f1, r.y + r.h); mat = o['m' + (s > 0 ? 'P' : 'N')] || r.par; bar = o.semBarra ? null : r.bar; } else { if (i === 0) a -= e0; if (i === c.length - 2) b += e1; }
        if (f1 - f0 < .02) continue; const inv = ex ? s < 0 : s > 0, O = inv ? P(b, f0, s * t / 2) : P(a, f0, s * t / 2), U = D(inv ? a - b : b - a, 0), V = [0, f1 - f0, 0], den = r ? (r.dens || 9) : (o.dens || 5);
        this.zona(r ? r.zona : o.zonaExt || { k: 'ext', ext: 1, cel: 32 }, () => {
          const ca = this.carta(O, U, V, den), q = (p0, p1, v0, v1) => { if (p1 - p0 < .002 || v1 - v0 < .002) return; const cut = bar && y + bar[0] > v0 + .001 && y + bar[0] < v1 - .001 ? [v0, y + bar[0], v1] : [v0, v1]; for (let w = 0; w < cut.length - 1; w++) { const lo = bar && cut[w] < y + bar[0] - .001, mm = lo ? [bar[1], bar[2]] : mat; this.ret(inv ? P(p1, cut[w], s * t / 2) : P(p0, cut[w], s * t / 2), D(inv ? p0 - p1 : p1 - p0, 0), [0, cut[w + 1] - cut[w], 0], mm[0], { c: ca, cor: mm[1], gira: mm[2] }); } };
          const seg = [], ws = ab.filter(w => w.a1 > a && w.a0 < b); for (const w of ws) w.s.push([s, mat, ca, r]); for (const [u, v, L] of this.colunas(ws, a, b)) { let c0 = f0; for (const w of L) { q(u, v, c0, Math.min(f1, Math.max(f0, w.y0))); c0 = Math.max(c0, Math.min(f1, w.y1)); } q(u, v, c0, f1); if (!L.some(w => w.y0 <= f0 + .05 && w.y1 > f0 + .05)) seg.push([u, v]); }
          if (r && r.rodape && f0 === r.y) this.detalhe(() => { for (const [u, v] of seg) { const W = .1, g = .014; this.ret(inv ? P(v, f0, s * (t / 2 + g)) : P(u, f0, s * (t / 2 + g)), D(inv ? u - v : v - u, 0), [0, W, 0], r.rodape[0], { cor: r.rodape[1] }); const S2 = inv ? P(v, f0 + W, s * (t / 2 + g)) : P(u, f0 + W, s * (t / 2 + g)), S3 = inv ? P(v, f0 + W, s * t / 2) : P(u, f0 + W, s * t / 2); this.ret(S2, D(inv ? u - v : v - u, 0), [S3[0] - S2[0], 0, S3[2] - S2[2]], r.rodape[0], { cor: r.rodape[1] }); } });
          // sujeira: infiltração, rachaduras e mofo
          const Lw = b - a; if (!o.limpa && Lw > 1.2) { const nD = Math.min(4, Math.round(Lw / (r ? 3.2 : 5) + R() * .8)); for (let k = 0; k < nD; k++) { const tp = R(), w = tp < .45 ? R.r(1, 2.4) : R.r(.7, 1.7), hh = tp < .45 ? R.r(1, Math.min(2.6, f1 - f0)) : w, u = R.r(a, Math.max(a, b - w)), v = tp < .45 ? f1 - hh : tp < .7 ? f0 + R.r(0, .8) : R.r(f0, Math.max(f0, f1 - hh)); if (ab.some(z => z.a1 > u && z.a0 < u + w && z.y1 > v && z.y0 < v + hh) || u + w > b) continue; this.decal(inv ? P(u + w, v, s * t / 2) : P(u, v, s * t / 2), D(inv ? -w : w, 0), [0, hh, 0], tp < .45 ? 2 : tp < .7 ? 3 : R() < .5 ? 0 : 1, { c: ca, cor: [1, 1, 1, R.r(.45, .95)] }); } }
        });
      }
    }
    if (o.topo) this.zona(o.zonaExt || { k: 'ext', ext: 1, cel: 32 }, () => { const g = .03; this.em(...P((A + B) / 2, y + h, 0), 0, () => this.cx(0, .03, 0, ex ? B - A + t + g : t + 2 * g, .06, ex ? t + 2 * g : B - A + t + g, o.topo[0], { cor: o.topo[1] })); });
    // colisores e ombreiras
    const M = somDe((o.ext || ['concreto'])[0]), bl = (a, b, v0, v1, f) => { if (b - a < .01 || v1 - v0 < .01) return; const c = P((a + b) / 2, (v0 + v1) / 2, 0); this.col.push({ x: c[0], y: c[1], z: c[2], a: ex ? (b - a) / 2 : t / 2, b: (v1 - v0) / 2, c: ex ? t / 2 : (b - a) / 2, k: 1, s: 0, m: o.som || M, f: f || 0 }); };
    for (const [u, v, L] of this.colunas(ab, A, B)) { let c0 = y; for (const w of L) { bl(u, v, c0, w.y0); c0 = Math.max(c0, w.y1); } bl(u, v, c0, y + h); } for (const w of ab) if (w.t === 'jan') bl(w.a0, w.a1, w.y0, w.y1, 7);
    for (const w of ab) {
      if (!w.s.length) continue; const [, mat, , r1] = w.s[0], r2 = w.s.find(q => q[0] < 0), zr = (r2 && r2[3]) || r1, z = zr ? zr.zona : o.zonaExt || { k: 'ext', ext: 1, cel: 32 }, c = P(w.a, 0, 0), yaw = ex ? 0 : Math.PI / 2; // local: x ao longo, z = normal
      this.zona(z, () => this.em(c[0], 0, c[2], yaw, () => { const W = w.w / 2, T2 = t / 2, H = w.y1 - w.y0, mm = w.omb || mat; this.rl([-W, w.y0, T2], [0, 0, -t], [0, H, 0], mm[0], { cor: mm[1] }); this.rl([W, w.y0, -T2], [0, 0, t], [0, H, 0], mm[0], { cor: mm[1] }); this.rl([-W, w.y1, -T2], [w.w, 0, 0], [0, 0, t], mm[0], { cor: mm[1] }); if (w.y0 > y + .02 || w.soleira) this.rl([-W, w.y0, T2], [w.w, 0, 0], [0, 0, -t], w.soleira ? w.soleira[0] : 'concreto', { cor: w.soleira ? w.soleira[1] : undefined }); this.abertura(w, t, H, ex); }));
    }
  }
  abertura(w, t, H, ex) {
    const W = w.w / 2, y = w.y0, R = this.r;
    if (w.t === 'porta') { const cor = w.corB || [.20, .22, .22], mt = w.tipo === 'madeira' ? 'madeira2' : 'metal_pint', g = .05, d = t + .03; const c2 = w.tipo === 'madeira' ? undefined : cor; this.cx(-W + g / 2, y + H / 2, 0, g, H, d, mt, { cor: c2, f: 'yY' }); this.cx(W - g / 2, y + H / 2, 0, g, H, d, mt, { cor: c2, f: 'yY' }); this.cx(0, y + H - g / 2, 0, w.w, g, d, mt, { cor: c2 }); const p = this.w([0, y, 0]), n = w.dupla ? 2 : 1, lw = (w.w - 2 * g) / n; for (let i = 0; i < n; i++) { const s = n === 2 && i ? -1 : 1, q = this.w([s * (-W + g), y, w.lado ? w.lado * t * .2 : 0]); this.portas.push({ x: q[0], y, z: q[2], yaw: (ex ? 0 : Math.PI / 2) + (s < 0 ? Math.PI : 0), w: lw - .008, h: H - g - .01, tipo: w.tipo || 'metal', ab: w.ab ?? (R() < .45 ? R.r(.25, 1) : 0), tr: w.tr || 0, sg: w.sg || (R() < .5 ? 1 : -1) * s, par: n === 2 ? (i ? -1 : 1) : 0, cor: w.cor, cx: p[0], cz: p[2] }); } }
    else if (w.t === 'jan') {
      const nx = w.nx || Math.max(1, Math.round(w.w / .8)), ny = w.ny || Math.max(1, Math.round(H / .8)), g = w.g || .05, b = .028, mt = w.mad ? 'madeira' : 'metal_pint', cor = w.corB || (w.mad ? [.5, .5, .47] : [.16, .19, .17]), o = { cor }, zf = w.zf ?? 0; this.cx(-W + g / 2, y + H / 2, zf, g, H, .07, mt, o); this.cx(W - g / 2, y + H / 2, zf, g, H, .07, mt, o); this.cx(0, y + g / 2, zf, w.w, g, .07, mt, o); this.cx(0, y + H - g / 2, zf, w.w, g, .07, mt, o); const iw = w.w - 2 * g, ih = H - 2 * g;
      this.detalhe(() => { for (let i = 1; i < nx; i++) this.cx(-W + g + iw * i / nx, y + H / 2, zf, b, ih, .035, mt, { cor, f: 'yY' }); for (let i = 1; i < ny; i++) this.cx(0, y + g + ih * i / ny, zf, iw, b, .035, mt, { cor, f: 'xX' }); }); if (w.peitoril !== false) this.cx(0, y - .03, t / 2 + .03, w.w + .1, .05, .12, 'concreto');
      const br = w.q ?? .3; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const k = R(); if (k < br * .55) continue; const O = this.w([-W + g + iw * i / nx, y + g + ih * j / ny, zf]), U = this.dw([iw / nx, 0, 0]); this.vidro(O, U, [0, ih / ny, 0], k < br ? 2 : k < br + .12 ? 1 : 0, { sujo: w.sujo ?? .5 }); }
      if (w.tab) for (let i = 0; i < 3; i++) this.cx(R.r(-.04, .04), y + H * (.2 + .3 * i) + R.r(-.06, .06), -t / 2 - .02, w.w + .25, .19, .024, 'madeira', { rz: R.r(-.09, .09), col: i === 1 });
    } else if (w.t === 'portao') { const ab = w.ab ?? 1, hh = H * (1 - ab); this.cx(0, y + H + .18, -t / 2 - .22, w.w + .3, .42, .42, 'metal_pint', { cor: [.28, .29, .28], b: .03 }); for (const s of [-1, 1]) this.cx(s * (W + .02), y + H / 2, -t / 2 - .05, .1, H, .1, 'ferrugem'); if (hh > .05) { this.cx(0, y + H - hh / 2, -t / 2 - .05, w.w, hh, .04, 'ondulada', { cor: w.cor || [.36, .37, .35], g: 1, col: 1 }); this.cx(0, y + H - hh, -t / 2 - .05, w.w, .09, .07, 'ferrugem'); } }
    else if (w.t === 'vao' && w.moldura) { const g = .07; for (const s of [-1, 1]) this.cx(s * (W - g / 2 + .0), y + H / 2, 0, g, H, t + .05, 'madeira2', { f: 'yY' }); this.cx(0, y + H - g / 2, 0, w.w, g, t + .05, 'madeira2'); }
  }
  /** escada reta: início (x,z) em y0, direção 'x+','x-','z+','z-', largura w, n degraus */
  escada(x, y0, z, dir, w, n, esp, pis, l, o = {}) {
    const d = { 'x+': Math.PI / 2, 'x-': -Math.PI / 2, 'z+': 0, 'z-': Math.PI }[dir], H = n * esp, C = n * pis; this.em(x, y0, z, d, () => { // local: sobe em +z
      for (let i = 0; i < n; i++) { const y = (i + 1) * esp, zz = i * pis; if (o.metal) { this.cx(0, y - .02, zz + pis / 2, w, .035, pis + .03, 'xadrez'); } else { this.rl([w / 2, y - esp, zz], [-w, 0, 0], [0, esp, 0], l, { cor: o.cor2 || o.cor }); this.rl([-w / 2, y, zz + pis], [w, 0, 0], [0, 0, -pis], l, { cor: o.cor }); this.rl([-w / 2, y + .002, zz + .03], [w, 0, 0], [0, 0, -.032], 'metal', { cor: [.4, .4, .38] }); } }
      const th = o.metal ? .0 : .28; if (!o.metal) { const L2 = Math.hypot(C, H); this.rl([-w / 2, -th, 0], [w, 0, 0], [0, H, C], l, { cor: o.cor }); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const zz = i * pis, a = [s * w / 2, i * esp - th, zz]; s > 0 ? this.rl([a[0], a[1], zz + pis], [0, 0, -pis], [0, esp + th, 0], l, { cor: o.cor }) : this.rl(a, [0, 0, pis], [0, esp + th, 0], l, { cor: o.cor }); } }
      else for (const s of [-1, 1]) { const g = Math.atan2(H, C); this.cx(s * (w / 2 + .02), H / 2 - .06, C / 2, .04, .22, Math.hypot(C, H) + .15, 'metal_pint', { rx: -g, cor: o.cor || [.45, .36, .12] }); }
      const t = this.T; this.escadas.push({ x, z, y0, y1: y0 + H, L: C, w: w / 2, dx: Math.round(t[4]), dz: Math.round(t[3]), m: o.metal ? 'metal' : somDe(l), fino: !!o.metal });
      for (const s of o.corr || []) { const q = s * (w / 2 - .04), cr = o.corrCor || [.45, .36, .12]; this.tubo([[q, .95, -.1], [q, .95 + H, C - .05], [q, .95 + H, C + .12]], .022, 'metal_pint', { cor: cr }); this.detalhe(() => { this.tubo([[q, .5, 0], [q, .5 + H, C]], .014, 'metal_pint', { cor: cr }); for (let i = 0; i <= n; i += 4) this.tubo([[q, Math.max(0, i * esp - .05), i * pis], [q, i * esp + .95, i * pis]], .018, 'metal_pint', { cor: cr }); }); this.colide(q, H / 2 + .5, C / 2, .04, H / 2 + .5, C / 2, 'metal', 5); }
    });
  }
  guarda(pts, y, o = {}) { const cr = o.cor || [.45, .36, .12]; for (let i = 0; i < pts.length - 1; i++) { const [a, b] = pts[i], [c, d] = pts[i + 1], Lg = Math.hypot(c - a, d - b), n = Math.max(1, Math.round(Lg / 1.3)); for (const h of [1.02, .55]) this.tubo([[a, y + h, b], [c, y + h, d]], h > 1 ? .024 : .016, 'metal_pint', { cor: cr }); for (let k = 0; k <= n; k++) this.tubo([[a + (c - a) * k / n, y, b + (d - b) * k / n], [a + (c - a) * k / n, y + 1.02, b + (d - b) * k / n]], .02, 'metal_pint', { cor: cr }); this.em((a + c) / 2, y + .55, (b + d) / 2, Math.atan2(c - a, d - b), () => { this.cx(0, -.49, 0, .012, .12, Lg, 'metal_pint', { cor: cr }); this.colide(0, 0, 0, .05, .55, Lg / 2, 'metal', 5); }); } }
  // ---------- final: empacota cartas e resolve UV do mapa de luz
  fim(W = 2048) {
    const c = this.cart, id = c.map((_, i) => i).sort((a, b) => c[b].h - c[a].h || c[b].w - c[a].w || a - b); let x = 0, y = 0, h = 0; for (const i of id) { const q = c[i]; if (x + q.w + 2 > W) { x = 0; y += h; h = 0; } q.x = x + 1; q.y = y + 1; x += q.w + 2; h = Math.max(h, q.h + 2); } this.LW = W; this.LH = Math.ceil((y + h) / 64) * 64;
    const res = (C, S, n) => { const o = new Uint16Array(n * 2); for (let i = 0; i < n; i++) { const k = C[i]; if (k < 0) continue; const q = c[k]; o[i * 2] = Math.round((q.x + .5 + Math.max(0, Math.min(1, S[i * 2])) * (q.w - 1)) / W * 65535); o[i * 2 + 1] = Math.round((q.y + .5 + Math.max(0, Math.min(1, S[i * 2 + 1])) * (q.h - 1)) / this.LH * 65535); } return o; };
    const out = []; for (const s of this.set.values()) { if (!s.nv) continue; const C = s.C.a, g = { k: s.k, ext: s.ext, env: s.env, poca: s.poca, P: s.P.fim(), N: s.N.fim(), U: s.U.fim(), M: s.M.fim(), W: res(C, s.S.a, s.nv), F: new Uint8Array(s.nv), nv: s.nv, nI: s.I[0].n }; for (let i = 0; i < s.nv; i++) g.F[i] = C[i] < 0 ? 1 : 0; g.I = new (s.nv > 65535 ? Uint32Array : Uint16Array)(s.I[0].n + s.I[1].n); g.I.set(s.I[0].a.subarray(0, s.I[0].n)); g.I.set(s.I[1].a.subarray(0, s.I[1].n), s.I[0].n); if (s.D) { const D = s.D; g.D = { P: new Float32Array(D.P), N: new Int8Array(D.N), U: new Float32Array(D.U), M: new Uint8Array(D.M), W: res(D.C, D.S, D.nv), F: new Uint8Array(D.C.map(q => q < 0 ? 1 : 0)), I: new Uint16Array(D.I), nv: D.nv }; } let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < s.nv * 3; i += 3) for (let j = 0; j < 3; j++) { const v = g.P[i + j]; if (v < a[j]) a[j] = v; if (v > b[j]) b[j] = v; } g.min = a; g.max = b; out.push(g); } this.setores = out; this.set = null; return this;
  }
}
/** subtrai furos de um retângulo [x0,x1,z0,z1] */
export function corta(r, f = []) { let L = [r]; for (const q of f) { const N = []; for (const [a, b, c, d] of L) { if (q.x1 <= a || q.x0 >= b || q.z1 <= c || q.z0 >= d) { N.push([a, b, c, d]); continue; } const x0 = Math.max(a, q.x0), x1 = Math.min(b, q.x1), z0 = Math.max(c, q.z0), z1 = Math.min(d, q.z1); if (c < z0) N.push([a, b, c, z0]); if (z1 < d) N.push([a, b, z1, d]); if (a < x0) N.push([a, x0, z0, z1]); if (x1 < b) N.push([x1, b, z0, z1]); } L = N; } return L; }
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
function rot(x, y, z) { const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z); return [c * e, -c * f, d, a * f + b * e * d, a * e - b * f * d, -b * c, b * f - a * e * d, b * e + a * f * d, a * c]; }
function mul(m, v) { return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]]; }
/** lê contêiner BCM1 */
export function lerBin(buf) { const dv = new DataView(buf), n = dv.getUint32(4, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))), b = 8 + n, T = { i8: Int8Array, u8: Uint8Array, i16: Int16Array, u16: Uint16Array, i32: Int32Array, u32: Uint32Array, f32: Float32Array }, a = {}; for (const [k, t, o, l] of h.arrays) a[k] = new T[t](buf, b + o, l); return { meta: h.meta, a }; }
export function lerModelos(buf) { const { meta, a } = lerBin(buf), o = {}; for (const k in a) { const i = k.lastIndexOf('.'), n = k.slice(0, i); (o[n] ||= { meta: meta[n] || {} })[k.slice(i + 1)] = a[k]; } for (const n in o) { const g = o[n]; if (!g.p) continue; const m = [1e9, 1e9, 1e9], M = [-1e9, -1e9, -1e9]; for (let i = 0; i < g.p.length; i++) { const j = i % 3; if (g.p[i] < m[j]) m[j] = g.p[i]; if (g.p[i] > M[j]) M[j] = g.p[i]; } g.caixa = [(m[0] + M[0]) / 2, (m[1] + M[1]) / 2, (m[2] + M[2]) / 2, (M[0] - m[0]) / 2, (M[1] - m[1]) / 2, (M[2] - m[2]) / 2]; } o.meta = meta; return o; }
