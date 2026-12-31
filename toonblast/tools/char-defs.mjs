// Definição dos cinco personagens: esqueleto, peças de roupa, acessórios e braços em 1ª pessoa.
// Convenção: personagem olha para +Z, lado esquerdo dele em +X, pés em y = 0.
import { E, C, B, T, Y } from './sdf.mjs';
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mixp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const nrm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const sides = (fn) => [...fn(1, 'L'), ...fn(-1, 'R')];

function skel(o) {
  const p = { hipY: 0.68, hipX: 0.095, kneeY: 0.39, ankY: 0.115, spineY: 0.8, chestY: 0.95, shX: 0.17, shY: 1.115, neckY: 1.19, headY: 1.26, armA: 0.9, ua: 0.22, fa: 0.2, palm: 0.075, footZ: 0, ...o };
  const b = [['hips', null, [0, p.hipY + 0.02, 0]], ['spine', 'hips', [0, p.spineY, 0]], ['chest', 'spine', [0, p.chestY, 0]], ['neck', 'chest', [0, p.neckY, 0]], ['head', 'neck', [0, p.headY, 0]]];
  const J = {};
  for (const [s, S] of [[1, 'L'], [-1, 'R']]) {
    const A = [s * Math.cos(p.armA), -Math.sin(p.armA), 0], sh = [s * p.shX, p.shY, 0], el = add(sh, A, p.ua), wr = add(el, A, p.fa), kn = add(wr, A, p.palm), f2 = add(kn, A, 0.04), th = add(add(wr, A, 0.03), [0, 0, 1], 0.035);
    const hip = [s * p.hipX, p.hipY, 0], k = [s * p.hipX * 1.05, p.kneeY, 0.008], an = [s * p.hipX * 1.1, p.ankY, -0.01], toe = [s * p.hipX * 1.15, 0.05, 0.12];
    b.push(['arm' + S, 'chest', sh], ['fore' + S, 'arm' + S, el], ['hand' + S, 'fore' + S, wr], ['fin' + S, 'hand' + S, kn], ['fin2' + S, 'fin' + S, f2], ['thumb' + S, 'hand' + S, th], ['thigh' + S, 'hips', hip], ['shin' + S, 'thigh' + S, k], ['foot' + S, 'shin' + S, an], ['toe' + S, 'foot' + S, toe]);
    J[S] = { s, A, N: [-s * Math.sin(p.armA), -Math.cos(p.armA), 0], sh, el, wr, kn, f2, th, hip, k, an, toe };
  }
  return { p, b, J };
}
// Mão cartoon de quatro dedos na malha do corpo.
function hand(j, S, w = 1, parts = 'all') {
  const { A, N, wr, kn } = j, at = (a, t, n = 0) => [0, 1, 2].map((i) => wr[i] + A[i] * a * w + (i === 2 ? t * w : 0) + N[i] * n * w), o = [];
  if (parts !== 'fing') o.push(E(at(0.05, 0.002), [0.036 * w, 0.05 * w, 0.046 * w].map((v) => v), { bone: 'hand' + S, rot: [0, 0, Math.atan2(A[1], A[0]) - Math.PI / 2] }), C(at(-0.01, 0), at(0.05, 0), 0.032 * w, 0.038 * w, { bone: 'hand' + S }));
  if (parts !== 'palm') {
    for (const t of [-0.032, 0.002, 0.036]) o.push(C(at(0.07, t), at(0.108, t * 1.08), 0.021 * w, 0.021 * w, { bone: 'fin' + S, k: 0.012 }), C(at(0.108, t * 1.08), at(0.142, t * 1.1), 0.021 * w, 0.0185 * w, { bone: 'fin2' + S, k: 0.012 }));
    o.push(C(at(0.03, 0.035, 0.005), at(0.072, 0.078, 0.014), 0.023 * w, 0.019 * w, { bone: 'thumb' + S, k: 0.015 }));
  }
  return o;
}
// Espinhos de cabelo a partir do couro cabeludo.
const spike = (c, d, r0, len, w = 0.085, bend = [0, 0.04, 0], tip = 'hair1') => { const n = nrm(d), a = add(c, n, r0 * 0.62), m = add(c, n, r0 + len * 0.45), e = add(add(c, n, r0 + len), bend); return [C(a, m, w, w * 0.55, { bone: 'head' }), C(m, e, w * 0.55, 0.006, { bone: 'head', bone2: tip })]; };
// Tênis exagerado.
function shoe(j, S, o) {
  const x = j.an[0], w = o.w ?? 1, l = o.l ?? 1, F = 'foot' + S, O = 'toe' + S;
  return {
    body: [E([x, 0.095, -0.005], [0.076 * w, 0.078, 0.092], { bone: F }), E([x * 1.03, 0.078, 0.10 * l], [0.082 * w, 0.062, 0.105 * l], { bone: F, bone2: O }), C([x, 0.13, -0.018], [x, 0.17, -0.02], 0.07 * w, 0.066 * w, { bone: F })],
    sole: [C([x, 0.032, -0.05], [x * 1.04, 0.032, 0.125 * l], 0.082 * w, 0.09 * w, { bone: F }), B([x, 0.0, 0.05], [0.3, 0.052, 0.4], 0.01, { op: 'int' })].map((q) => q),
    cap: [E([x * 1.04, 0.066, 0.165 * l], [0.074 * w, 0.055, 0.062 * l], { bone: O })],
    lace: [0, 1, 2].map((i) => C([x - 0.04 * w, 0.148 - i * 0.012, 0.045 + i * 0.033], [x + 0.04 * w, 0.148 - i * 0.012, 0.045 + i * 0.033], 0.0095, 0.0095, { bone: F })),
  };
}
const solePiece = (sk, o, color, mat = 'MATTE') => ['L', 'R'].map((S) => { const sh = shoe(sk.J[S], S, o); return { name: 'sole' + S, color, mat, res: 0.017, prims: [...sh.sole.filter((q) => !q.op), { ...B([sk.J[S].an[0], 0.0, 0.05], [0.3, 0.05, 0.4], 0.012), op: 'int' }] }; });
const shoePieces = (sk, o, c) => { const L = shoe(sk.J.L, 'L', o), R = shoe(sk.J.R, 'R', o); return [{ name: 'shoe', color: c.body, mat: c.mat || 'GLOSS', res: 0.0185, k: 0.05, prims: [...L.body, ...R.body] }, ...solePiece(sk, o, c.sole, c.soleMat), { name: 'cap', color: c.cap, res: 0.017, prims: [...L.cap, ...R.cap] }, { name: 'lace', color: c.lace, res: 0.011, hiOnly: true, prims: [...L.lace, ...R.lace] }]; };

// Braço em 1ª pessoa (mão direita): punho na origem, dedos em -Z, polegar em -X, palma em -Y.
const FPB = [['fore', null, [0, 0, 0.02]], ['hand', 'fore', [0, 0, 0]], ['f1a', 'hand', [-0.036, 0, -0.1]], ['f1b', 'f1a', [-0.038, 0, -0.147]], ['f2a', 'hand', [0, 0.002, -0.105]], ['f2b', 'f2a', [0, 0.002, -0.155]], ['f3a', 'hand', [0.036, 0, -0.1]], ['f3b', 'f3a', [0.038, 0, -0.145]], ['t1', 'hand', [-0.036, -0.006, -0.036]], ['t2', 't1', [-0.075, -0.012, -0.075]]];
function fpHand(w = 1, k = 0.016) {
  return {
    palm: [B([0, 0, -0.056], [0.05 * w, 0.024 * w, 0.055], 0.023, { bone: 'hand' }), C([0, 0, 0.03], [0, 0, -0.03], 0.033 * w, 0.036 * w, { bone: 'fore', bone2: 'hand' }), E([-0.026, -0.008, -0.04], [0.032 * w, 0.026 * w, 0.042], { bone: 'hand' })],
    fing: [[-0.036, 'f1', 0], [0, 'f2', 0.006], [0.036, 'f3', 0]].flatMap(([x, f, e]) => [C([x, 0, -0.092], [x * 1.05, 0, -0.147 - e], 0.0195 * w, 0.019 * w, { bone: f + 'a', k }), C([x * 1.05, 0, -0.147 - e], [x * 1.08, 0, -0.188 - e * 1.5], 0.019 * w, 0.0165 * w, { bone: f + 'b', k })]),
    thumb: [C([-0.036, -0.006, -0.036], [-0.075, -0.012, -0.075], 0.0225 * w, 0.0205 * w, { bone: 't1', k }), C([-0.075, -0.012, -0.075], [-0.084, -0.014, -0.118], 0.0205 * w, 0.018 * w, { bone: 't2', k })],
  };
}
const F = (o) => ({ bone: 'fore', ...o });
const nails = (c, w = 1) => ({ name: 'nails', color: c, mat: 'GLOSS', res: 0.0042, prims: [[-0.039, 'f1b', 0], [0, 'f2b', 0.008], [0.039, 'f3b', 0]].map(([x, b, e]) => E([x, 0.0135 * w, -0.194 - e], [0.0105, 0.006, 0.0125], { bone: b })) });

// ───────────────────────────── MAX ─────────────────────────────
function max() {
  const sk = skel({}), { J } = sk, HC = [0, 1.5, -0.02], skin = '#ffc391', yel = '#ffc414';
  const hair = [E([0, 1.525, -0.04], [0.236, 0.212, 0.222], { bone: 'head' }), { ...E([0, 1.385, 0.19], [0.215, 0.19, 0.17]), op: 'sub', k: 0.03 }];
  for (const [d, l, w, b] of [[[0.1, 0.8, 0.62], 0.2, 0.075, [0.05, 0.05, 0]], [[-0.38, 0.75, 0.55], 0.18, 0.075, [-0.03, 0.05, 0]], [[0.52, 0.72, 0.42], 0.17, 0.07, [0.05, 0.03, 0]], [[0, 1, 0.05], 0.25, 0.085, [0.02, 0.03, -0.05]], [[0.42, 0.95, -0.15], 0.21, 0.08], [[-0.45, 0.9, -0.1], 0.22, 0.08], [[0.88, 0.5, 0], 0.13, 0.07], [[-0.88, 0.5, 0], 0.14, 0.07], [[0.92, 0.12, -0.35], 0.12, 0.068], [[-0.92, 0.12, -0.35], 0.12, 0.068], [[0, 0.62, -0.85], 0.21, 0.085], [[0.48, 0.5, -0.8], 0.18, 0.08], [[-0.48, 0.5, -0.8], 0.18, 0.08], [[0, 0.02, -1], 0.15, 0.08], [[0.45, -0.25, -0.85], 0.11, 0.065], [[-0.45, -0.25, -0.85], 0.11, 0.065]]) hair.push(...spike(HC, d, 0.215, l, w, b));
  const lens = (s, r, a, b) => { const n = nrm([s * 0.36, 0.34, 0.87]), c = [s * 0.098, 1.622, 0.172]; return Y(add(c, n, a), add(c, n, b), r, 0.012, { bone: 'head' }); };
  const arms = (r1, r2, r3) => sides((s, S) => [C(J[S].sh, J[S].el, r1, r2, { bone: 'arm' + S }), C(J[S].el, mixp(J[S].el, J[S].wr, 0.8), r2, r3, { bone: 'fore' + S })]);
  const open = { ...B([0, 0.9, 0.2], [0.058, 0.24, 0.16], 0.03), op: 'sub', k: 0.02 };
  const fp = fpHand();
  return { id: 'max', bones: [...sk.b, ['hair1', 'head', [0, 1.66, -0.03]]], chains: [{ b: ['hair1'], k: 160, c: 9, amp: 1.1 }], prop: { style: 'max' },
    pieces: [
      { name: 'head', color: skin, mat: 'SKIN', res: 0.021, k: 0.07, bone: 'head', prims: [E([0, 1.485, -0.005], [0.222, 0.212, 0.208]), E([0, 1.39, 0.03], [0.182, 0.118, 0.16]), E([0, 1.425, 0.208], [0.034, 0.027, 0.034], { k: 0.02 }), ...sides((s) => [E([s * 0.222, 1.435, -0.01], [0.032, 0.056, 0.042], { rot: [0, 0, -s * 0.2], k: 0.02 })])] },
      { name: 'neck', color: '#f4b07c', mat: 'SKIN', res: 0.02, prims: [C([0, 1.12, -0.012], [0, 1.33, -0.005], 0.064, 0.068, { bone: 'neck' })] },
      { name: 'hair', color: '#2f7dff', mat: 'HAIR', res: 0.019, k: 0.03, bone: 'head', prims: hair },
      { name: 'strap', color: '#3a2a5e', res: 0.017, bone: 'head', prims: [T([0, 1.575, -0.02], 0.236, 0.02, { sc: [1, 1, 0.97], flat: 1.5, rot: [-0.24, 0, 0] })] },
      { name: 'gog', color: '#ff7a1f', mat: 'GLOSS', res: 0.0125, k: 0.02, bone: 'head', prims: [lens(1, 0.074, -0.03, 0.036), lens(-1, 0.074, -0.03, 0.036), C([-0.04, 1.622, 0.215], [0.04, 1.622, 0.215], 0.018), ...[1, -1].map((s) => ({ ...lens(s, 0.055, 0.018, 0.08), op: 'sub', k: 0.006 }))] },
      { name: 'lens', color: '#5fe6ff', mat: 'GLASS', res: 0.0125, bone: 'head', prims: [lens(1, 0.062, -0.01, 0.025), lens(-1, 0.062, -0.01, 0.025)] },
      { name: 'shirt', color: '#f7f4ff', res: 0.022, k: 0.06, prims: [C([0, 0.77, 0.005], [0, 1.0, 0.012], 0.125, 0.14, { bone: 'spine', bone2: 'chest' }), E([0, 1.06, 0.01], [0.15, 0.1, 0.115], { bone: 'chest' })] },
      { name: 'jacket', color: yel, res: 0.0195, k: 0.05, prims: [C([0, 0.79, -0.008], [0, 0.98, -0.008], 0.152, 0.165, { bone: 'spine', bone2: 'chest' }), E([0, 1.045, -0.01], [0.205, 0.115, 0.145], { bone: 'chest' }), ...arms(0.083, 0.078, 0.076), open] },
      { name: 'collar', color: '#ff8a1f', res: 0.016, k: 0.02, bone: 'chest', prims: [T([0, 1.158, -0.012], 0.103, 0.036, { sc: [1.12, 1, 0.98], flat: 1.35, rot: [0.16, 0, 0] }), { ...B([0, 1.16, 0.16], [0.05, 0.09, 0.09], 0.02), op: 'sub' }] },
      { name: 'hem', color: '#3a2a5e', res: 0.017, bone: 'spine', prims: [T([0, 0.757, -0.008], 0.14, 0.03, { flat: 1.25 }), { ...open }] },
      { name: 'cuff', color: '#3a2a5e', res: 0.015, prims: sides((s, S) => [Y(mixp(J[S].el, J[S].wr, 0.72), mixp(J[S].el, J[S].wr, 0.99), 0.081, 0.022, { bone: 'fore' + S })]) },
      { name: 'band', color: '#ffffff', res: 0.015, prims: sides((s, S) => [Y(mixp(J[S].sh, J[S].el, 0.42), mixp(J[S].sh, J[S].el, 0.62), 0.0875, 0.01, { bone: 'arm' + S })]) },
      { name: 'glove', color: '#ff7a1f', res: 0.013, k: 0.018, prims: sides((s, S) => hand(J[S], S, 1.12, 'palm')) },
      { name: 'fing', color: skin, mat: 'SKIN', res: 0.0125, k: 0.015, prims: sides((s, S) => hand(J[S], S, 1.12, 'fing')) },
      { name: 'pants', color: '#3e55c9', res: 0.022, k: 0.045, prims: [E([0, 0.7, 0], [0.152, 0.092, 0.128], { bone: 'hips' }), ...sides((s, S) => [C(J[S].hip, J[S].k, 0.09, 0.08, { bone: 'thigh' + S }), C(J[S].k, add(J[S].an, [0, 0.1, 0]), 0.08, 0.084, { bone: 'shin' + S })])] },
      { name: 'cuffP', color: '#93b0ff', res: 0.017, prims: sides((s, S) => [T(add(J[S].an, [0, 0.085, 0]), 0.066, 0.025, { flat: 1.2, bone: 'shin' + S })]) },
      ...shoePieces(sk, { w: 1.12, l: 1.12 }, { body: '#ff4a3d', sole: '#ffffff', cap: '#ffffff', lace: '#ffe9a8' }),
    ],
    patches: [{ face: true, on: ['head'], bone: 'head', c: [0, 1.45, 0], ang: [2.0, 1.3], pitch: 0.02 }, { on: ['jacket'], bone: 'chest', back: true, c: [0, 0.97, 0], w: 0.24, h: 0.24, rect: [0, 0, 0.25, 0.25], seg: [9, 9], off: 0.005 }],
    arm: { bones: FPB, pieces: [
      { name: 'g', color: '#ff7a1f', res: 0.0062, k: 0.018, prims: [...fp.palm, Y([0, 0, -0.006], [0, 0, 0.05], 0.05, 0.014, F())] },
      { name: 'gt', color: '#3a2a5e', res: 0.006, prims: [B([0, 0.024, -0.05], [0.03, 0.008, 0.03], 0.007, { bone: 'hand' }), T([0, 0, 0.012], 0.05, 0.008, { rot: [Math.PI / 2, 0, 0], bone: 'fore' })] },
      { name: 'f', color: skin, mat: 'SKIN', res: 0.0058, k: 0.012, prims: [...fp.fing, ...fp.thumb] },
      { name: 'c', color: '#3a2a5e', res: 0.0085, prims: [Y([0, 0, 0.05], [0, 0, 0.115], 0.062, 0.018, F())] },
      { name: 's', color: yel, res: 0.0105, k: 0.03, prims: [C([0, 0, 0.14], [0, 0, 0.44], 0.073, 0.09, F()), T([0, 0, 0.17], 0.066, 0.016, { rot: [Math.PI / 2, 0, 0], bone: 'fore' }), T([0, 0, 0.24], 0.073, 0.012, { rot: [Math.PI / 2 + 0.1, 0, 0], bone: 'fore' })] },
      { name: 'st', color: '#ffffff', res: 0.0095, prims: [Y([0, 0, 0.27], [0, 0, 0.315], 0.087, 0.008, F())] },
    ] } };
}

// ───────────────────────────── LUNA ─────────────────────────────
function luna() {
  const sk = skel({ hipX: 0.085, shX: 0.148, shY: 1.105 }), { J } = sk, skin = '#ffd0b0', pk = '#ff6cb8', pu = '#8b46ff', cy = '#45f0ff';
  const pig = (s) => [[s * 0.235, 1.545, -0.045], [s * 0.325, 1.5, -0.05], [s * 0.375, 1.36, -0.055], [s * 0.365, 1.19, -0.05], [s * 0.31, 1.06, -0.03]];
  const hair = [E([0, 1.515, -0.032], [0.24, 0.222, 0.225], { bone: 'head' }), { ...E([0, 1.375, 0.185], [0.21, 0.195, 0.17]), op: 'sub', k: 0.03 }];
  for (const [a, m, e] of [[[-0.02, 1.7, 0.1], [0.12, 1.645, 0.185], [0.205, 1.5, 0.125]], [[0, 1.7, 0.1], [0.04, 1.64, 0.205], [0.085, 1.555, 0.215]], [[0, 1.7, 0.1], [-0.07, 1.65, 0.195], [-0.13, 1.565, 0.19]], [[-0.02, 1.7, 0.08], [-0.15, 1.63, 0.15], [-0.212, 1.49, 0.11]]]) hair.push(C(a, m, 0.05, 0.05, { bone: 'head' }), C(m, e, 0.05, 0.012, { bone: 'head' }));
  for (const s of [1, -1]) hair.push(C([s * 0.2, 1.49, 0.08], [s * 0.214, 1.33, 0.085], 0.034, 0.008, { bone: 'head' }));
  const tail = sides((s, S) => { const p = pig(s), b = ['pig' + S + '1', 'pig' + S + '2', 'pig' + S + '3']; return [C(p[1], p[2], 0.085, 0.1, { bone: b[0], bone2: b[1] }), C(p[2], p[3], 0.1, 0.082, { bone: b[1], bone2: b[2] }), C(p[3], p[4], 0.082, 0.01, { bone: b[2] }), C(p[2], add(p[4], [s * 0.1, 0.05, 0.02]), 0.06, 0.008, { bone: b[2] })]; });
  const arms = (r1, r2, r3) => sides((s, S) => [C(J[S].sh, J[S].el, r1, r2, { bone: 'arm' + S }), C(J[S].el, mixp(J[S].el, J[S].wr, 0.74), r2, r3, { bone: 'fore' + S })]);
  const open = { ...B([0, 0.92, 0.2], [0.045, 0.2, 0.16], 0.03), op: 'sub', k: 0.02 };
  const cup = (s, r, a, b) => Y([s * a, 1.455, -0.012], [s * b, 1.455, -0.012], r, 0.018, { bone: 'head' });
  const fp = fpHand(0.92);
  return { id: 'luna', bones: [...sk.b, ...sides((s, S) => { const p = pig(s); return [['pig' + S + '1', 'head', p[0]], ['pig' + S + '2', 'pig' + S + '1', p[2]], ['pig' + S + '3', 'pig' + S + '2', p[3]]]; })], chains: [{ b: ['pigL1', 'pigL2', 'pigL3'], k: 70, c: 6, amp: 1.7 }, { b: ['pigR1', 'pigR2', 'pigR3'], k: 74, c: 6, amp: 1.7 }], prop: { style: 'luna' },
    pieces: [
      { name: 'head', color: skin, mat: 'SKIN', res: 0.021, k: 0.07, bone: 'head', prims: [E([0, 1.485, -0.005], [0.22, 0.212, 0.206]), E([0, 1.385, 0.035], [0.165, 0.112, 0.152]), E([0, 1.42, 0.205], [0.024, 0.02, 0.026], { k: 0.02 })] },
      { name: 'neck', color: '#f5bd9c', mat: 'SKIN', res: 0.018, prims: [C([0, 1.11, -0.012], [0, 1.32, -0.005], 0.052, 0.056, { bone: 'neck' })] },
      { name: 'hair', color: pk, mat: 'HAIR', res: 0.019, k: 0.03, bone: 'head', prims: hair },
      { name: 'pig', color: pk, mat: 'HAIR', res: 0.022, k: 0.05, sigma: 0.04, prims: tail },
      { name: 'tie', color: cy, mat: 'GLOW', res: 0.015, prims: sides((s, S) => { const p = pig(s); return [C(p[0], p[1], 0.05, 0.05, { bone: 'pig' + S + '1' })]; }) },
      { name: 'hband', color: '#f5efff', mat: 'GLOSS', res: 0.0155, bone: 'head', prims: [T([0, 1.49, -0.012], 0.252, 0.024, { rot: [Math.PI / 2, 0, 0], flat: 1.4 }), { ...B([0, 1.27, 0], [0.5, 0.2, 0.3], 0.01), op: 'sub' }] },
      { name: 'cup', color: pu, mat: 'GLOSS', res: 0.0145, prims: [cup(1, 0.088, 0.195, 0.262), cup(-1, 0.088, 0.195, 0.262)] },
      { name: 'cupg', color: cy, mat: 'GLOW', res: 0.0125, prims: [cup(1, 0.055, 0.235, 0.272), cup(-1, 0.055, 0.235, 0.272)] },
      { name: 'mic', color: '#f5efff', mat: 'GLOSS', res: 0.0115, bone: 'head', prims: [C([0.225, 1.40, 0.03], [0.185, 1.345, 0.135], 0.01, 0.01), C([0.185, 1.345, 0.135], [0.13, 1.335, 0.185], 0.012, 0.02)] },
      { name: 'top', color: '#2f2357', res: 0.02, k: 0.05, prims: [C([0, 0.77, 0.004], [0, 0.97, 0.008], 0.098, 0.118, { bone: 'spine', bone2: 'chest' }), E([0, 1.03, 0.012], [0.132, 0.1, 0.108], { bone: 'chest' })] },
      { name: 'jacket', color: pu, res: 0.019, k: 0.045, prims: [C([0, 0.90, -0.006], [0, 0.99, -0.006], 0.142, 0.142, { bone: 'chest' }), E([0, 1.05, -0.01], [0.178, 0.105, 0.128], { bone: 'chest' }), ...arms(0.074, 0.074, 0.08), open] },
      { name: 'trim', color: '#ffffff', res: 0.015, prims: [T([0, 0.862, -0.006], 0.126, 0.022, { flat: 1.1, bone: 'chest' }), { ...open }, ...sides((s, S) => [Y(mixp(J[S].el, J[S].wr, 0.68), mixp(J[S].el, J[S].wr, 0.86), 0.071, 0.02, { bone: 'fore' + S })])] },
      { name: 'collar', color: '#ffffff', res: 0.0145, bone: 'chest', prims: [T([0, 1.145, -0.012], 0.085, 0.03, { sc: [1.15, 1, 1], flat: 1.4, rot: [0.16, 0, 0] }), { ...B([0, 1.15, 0.14], [0.045, 0.09, 0.09], 0.02), op: 'sub' }] },
      { name: 'stripe', color: cy, mat: 'GLOW', res: 0.0135, prims: sides((s, S) => [Y(mixp(J[S].sh, J[S].el, 0.5), mixp(J[S].sh, J[S].el, 0.62), 0.079, 0.008, { bone: 'arm' + S })]) },
      { name: 'hand', color: skin, mat: 'SKIN', res: 0.0125, k: 0.015, prims: sides((s, S) => hand(J[S], S, 1.0)) },
      { name: 'shorts', color: '#5b2ad8', res: 0.02, k: 0.045, prims: [E([0, 0.695, 0], [0.142, 0.085, 0.12], { bone: 'hips' }), ...sides((s, S) => [C(J[S].hip, mixp(J[S].hip, J[S].k, 0.42), 0.088, 0.092, { bone: 'thigh' + S })])] },
      { name: 'belt', color: cy, mat: 'GLOW', res: 0.0145, bone: 'hips', prims: [T([0, 0.765, 0], 0.103, 0.017, { sc: [1.03, 1, 0.92], flat: 1.3 })] },
      { name: 'legs', color: '#2f2357', res: 0.0195, k: 0.035, prims: sides((s, S) => [C(mixp(J[S].hip, J[S].k, 0.3), J[S].k, 0.074, 0.062, { bone: 'thigh' + S }), C(J[S].k, add(J[S].an, [0, 0.03, 0]), 0.062, 0.056, { bone: 'shin' + S })]) },
      { name: 'sock', color: '#ffffff', res: 0.0145, prims: sides((s, S) => [Y(add(J[S].an, [0, 0.055, 0]), add(J[S].an, [0, 0.12, 0]), 0.071, 0.022, { bone: 'shin' + S })]) },
      ...shoePieces(sk, { w: 1.0, l: 1.02 }, { body: '#f5efff', sole: cy, soleMat: 'GLOW', cap: pu, lace: pk }),
    ],
    patches: [{ face: true, on: ['head'], bone: 'head', c: [0, 1.45, 0], ang: [2.0, 1.3], pitch: 0.02 }, { on: ['jacket'], bone: 'chest', back: true, c: [0, 1.0, 0], w: 0.2, h: 0.2, rect: [0, 0, 0.25, 0.25], seg: [9, 9], off: 0.005 }],
    arm: { bones: FPB, pieces: [
      { name: 'h', color: skin, mat: 'SKIN', res: 0.0058, k: 0.014, prims: [...fp.palm, ...fp.fing, ...fp.thumb] }, nails(cy, 0.92),
      { name: 'w', color: '#ffffff', res: 0.008, prims: [Y([0, 0, 0.022], [0, 0, 0.075], 0.049, 0.018, F())] },
      { name: 'wg', color: cy, mat: 'GLOW', res: 0.007, prims: [Y([0, 0, 0.041], [0, 0, 0.056], 0.0535, 0.005, F())] },
      { name: 's', color: pu, res: 0.0105, k: 0.03, prims: [C([0, 0, 0.12], [0, 0, 0.44], 0.068, 0.08, F()), T([0, 0, 0.13], 0.058, 0.018, { rot: [Math.PI / 2, 0, 0], bone: 'fore' })] },
      { name: 'st', color: '#ffffff', res: 0.009, prims: [Y([0, 0, 0.2], [0, 0, 0.235], 0.0775, 0.007, F())] },
      { name: 'st2', color: cy, mat: 'GLOW', res: 0.009, prims: [Y([0, 0, 0.25], [0, 0, 0.264], 0.0785, 0.005, F())] },
    ] } };
}

// ───────────────────────────── BRUTUS ─────────────────────────────
function brutus() {
  const sk = skel({ hipY: 0.52, hipX: 0.1, kneeY: 0.315, ankY: 0.115, spineY: 0.66, chestY: 0.86, shX: 0.285, shY: 1.12, neckY: 1.24, headY: 1.3, armA: 0.82, ua: 0.26, fa: 0.24, palm: 0.1 }), { J } = sk, skin = '#f0a070', br = '#6e3514';
  const arm = sides((s, S) => { const j = J[S], up = mixp(j.sh, j.el, 0.55); return [E(add(j.sh, [s * 0.012, 0.012, 0]), [0.135, 0.128, 0.128], { bone: 'arm' + S }), C(j.sh, j.el, 0.105, 0.082, { bone: 'arm' + S }), E(add(up, [0, 0.02, 0.035]), [0.1, 0.105, 0.095], { bone: 'arm' + S }), C(add(j.el, [0, 0, 0]), mixp(j.el, j.wr, 0.45), 0.09, 0.118, { bone: 'fore' + S }), C(mixp(j.el, j.wr, 0.45), j.wr, 0.118, 0.07, { bone: 'fore' + S })]; });
  const mou = sides((s, S) => [C([s * 0.028, 1.408, 0.178], [s * 0.12, 1.372, 0.172], 0.044, 0.05, { bone: 'mou' + S }), C([s * 0.12, 1.372, 0.172], [s * 0.212, 1.398, 0.12], 0.05, 0.03, { bone: 'mou' + S }), C([s * 0.212, 1.398, 0.12], [s * 0.25, 1.478, 0.1], 0.03, 0.009, { bone: 'mou' + S })]);
  const fp = fpHand(1.28);
  return { id: 'brutus', bones: [...sk.b, ['mouL', 'head', [0.02, 1.41, 0.17]], ['mouR', 'head', [-0.02, 1.41, 0.17]], ['tag', 'chest', [0, 1.05, 0.25]]], chains: [{ b: ['mouL'], k: 150, c: 8, amp: 1.0 }, { b: ['mouR'], k: 150, c: 8, amp: 1.0 }, { b: ['tag'], k: 60, c: 4, amp: 1.6 }], prop: { style: 'brutus' },
    pieces: [
      { name: 'head', color: skin, mat: 'SKIN', res: 0.02, k: 0.06, bone: 'head', prims: [E([0, 1.495, -0.005], [0.172, 0.172, 0.17]), E([0, 1.395, 0.02], [0.185, 0.112, 0.155]), E([0, 1.452, 0.178], [0.042, 0.034, 0.038], { k: 0.02 }), ...sides((s) => [E([s * 0.178, 1.455, -0.01], [0.03, 0.05, 0.038], { k: 0.02 })])] },
      { name: 'hair', color: br, mat: 'HAIR', res: 0.0175, k: 0.03, bone: 'head', prims: [B([0, 1.645, -0.015], [0.135, 0.052, 0.13], 0.04, { rot: [-0.06, 0, 0] }), E([0, 1.52, -0.045], [0.178, 0.15, 0.15]), { ...E([0, 1.42, 0.16], [0.2, 0.185, 0.17]), op: 'sub', k: 0.02 }] },
      { name: 'mou', color: br, mat: 'HAIR', res: 0.0145, k: 0.025, prims: mou },
      { name: 'traps', color: skin, mat: 'SKIN', res: 0.024, k: 0.08, prims: [C([-0.2, 1.13, -0.02], [0.2, 1.13, -0.02], 0.1, 0.1, { bone: 'chest' }), C([0, 1.1, -0.02], [0, 1.33, -0.01], 0.14, 0.112, { bone: 'chest', bone2: 'neck' }), ...arm], noCull: true },
      { name: 'shirt', color: '#6d9a34', mat: 'CAMO', res: 0.023, k: 0.08, prims: [E([0, 0.68, 0.03], [0.205, 0.16, 0.19], { bone: 'spine' }), C([0, 0.72, 0], [0, 0.98, 0], 0.19, 0.225, { bone: 'spine', bone2: 'chest' }), ...sides((s) => [E([s * 0.115, 1.0, 0.115], [0.155, 0.125, 0.125], { bone: 'chest' }), E([s * 0.2, 0.96, -0.03], [0.13, 0.17, 0.15], { bone: 'chest' }), C([s * 0.1, 1.05, 0.08], [s * 0.13, 1.2, -0.03], 0.07, 0.055, { bone: 'chest' })])] },
      { name: 'shirtTrim', color: '#3f6420', res: 0.0165, prims: [T([0, 0.565, 0.012], 0.165, 0.028, { sc: [1.03, 1, 0.98], flat: 1.2, bone: 'hips' })] },
      { name: 'belt', color: '#4a2a18', mat: 'GLOSS', res: 0.0165, bone: 'hips', prims: [T([0, 0.528, 0.005], 0.158, 0.03, { sc: [1.03, 1, 0.96], flat: 1.25 })] },
      { name: 'buckle', color: '#ffc928', mat: 'METAL', res: 0.0125, bone: 'hips', prims: [B([0, 0.53, 0.178], [0.052, 0.038, 0.018], 0.014)] },
      { name: 'chain', color: '#e8ecff', mat: 'METAL', res: 0.0125, bone: 'chest', k: 0.004, prims: sides((s) => [C([s * 0.125, 1.225, 0.02], [s * 0.115, 1.15, 0.155], 0.0105), C([s * 0.115, 1.15, 0.155], [s * 0.062, 1.09, 0.236], 0.0105), C([s * 0.062, 1.09, 0.236], [0, 1.05, 0.25], 0.0105)]) },
      { name: 'tag', color: '#e8ecff', mat: 'METAL', res: 0.0125, bone: 'tag', prims: [B([0.014, 1.012, 0.256], [0.023, 0.036, 0.0075], 0.007, { rot: [0.12, 0, 0.2] })] },
      { name: 'wrist', color: '#ff3b3b', res: 0.016, prims: sides((s, S) => [Y(mixp(J[S].el, J[S].wr, 0.76), mixp(J[S].el, J[S].wr, 1.0), 0.093, 0.024, { bone: 'fore' + S })]) },
      { name: 'wrist2', color: '#ffffff', res: 0.0145, prims: sides((s, S) => [Y(mixp(J[S].el, J[S].wr, 0.85), mixp(J[S].el, J[S].wr, 0.92), 0.0965, 0.006, { bone: 'fore' + S })]) },
      { name: 'hand', color: skin, mat: 'SKIN', res: 0.0145, k: 0.018, prims: sides((s, S) => hand(J[S], S, 1.42)) },
      { name: 'pants', color: '#4b5563', res: 0.02, k: 0.04, prims: [E([0, 0.52, 0], [0.165, 0.085, 0.145], { bone: 'hips' }), ...sides((s, S) => [C(J[S].hip, J[S].k, 0.092, 0.082, { bone: 'thigh' + S }), C(J[S].k, add(J[S].an, [0, 0.07, 0]), 0.08, 0.078, { bone: 'shin' + S })])] },
      ...shoePieces(sk, { w: 1.05, l: 0.98 }, { body: '#3b2430', sole: '#8d5a34', cap: '#5b3947', lace: '#ffc928' }),
      { name: 'bootT', color: '#5b3947', res: 0.0165, prims: sides((s, S) => [T(add(J[S].an, [0, 0.088, -0.005]), 0.07, 0.024, { bone: 'foot' + S })]) },
    ],
    patches: [{ face: true, on: ['head'], bone: 'head', c: [0, 1.46, 0], ang: [2.0, 1.35], pitch: 0.06 }, { on: ['shirt'], bone: 'chest', c: [0.135, 0.99, 0], w: 0.12, h: 0.12, rect: [0, 0, 0.25, 0.25], seg: [7, 7], off: 0.005 }],
    arm: { bones: FPB, pieces: [
      { name: 'h', color: skin, mat: 'SKIN', res: 0.0068, k: 0.016, prims: [...fp.palm, ...fp.fing, ...fp.thumb] },
      { name: 'w', color: '#ff3b3b', res: 0.0095, prims: [Y([0, 0, 0.025], [0, 0, 0.105], 0.068, 0.02, F())] },
      { name: 'w2', color: '#ffffff', res: 0.0085, prims: [Y([0, 0, 0.056], [0, 0, 0.076], 0.0725, 0.005, F())] },
      { name: 'a', color: skin, mat: 'SKIN', res: 0.0115, k: 0.04, prims: [C([0, 0, 0.08], [0, 0, 0.24], 0.06, 0.103, F()), C([0, 0, 0.24], [0, 0, 0.46], 0.103, 0.1, F())] },
      { name: 'hairs', color: '#9c5526', res: 0.0068, k: 0.001, prims: [[-0.03, 0.17], [0.035, 0.2], [0, 0.235], [-0.045, 0.26], [0.04, 0.285], [-0.01, 0.31]].map(([x, z]) => { const r = 0.064 + (z - 0.1) * 0.27, y = Math.sqrt(Math.max(0, r * r - x * x)); return C([x, y * 0.98, z], [x * 1.15, y + 0.014, z - 0.022], 0.0055, 0.002, F()); }) },
    ] } };
}

// ───────────────────────────── BOLT ─────────────────────────────
function bolt() {
  const sk = skel({ hipX: 0.1, shX: 0.215, shY: 1.08, neckY: 1.15, headY: 1.24, armA: 0.95, ua: 0.21, fa: 0.2 }), { J } = sk, y = '#ffcf1f', g = '#5b5f86', o = '#ff7a2b', cy = '#5cf2ff';
  const ant = [[0.06, 1.66, -0.03], [0.065, 1.74, -0.035], [0.075, 1.82, -0.04], [0.09, 1.9, -0.035], [0.105, 1.96, -0.03]];
  const rings = (a, b, n, R, r, bone, bone2) => Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n, p = mixp(a, b, t), d = nrm(add(b, a, -1)), rz = Math.atan2(-d[0], d[1]); return T(p, R, r, { rot: [0, 0, rz], bone: bone2 && t > 0.5 ? bone2 : bone }); });
  const fp = fpHand(1.05, 0.004);
  return { id: 'bolt', bones: [...sk.b, ['ant1', 'head', ant[0]], ['ant2', 'ant1', ant[1]], ['ant3', 'ant2', ant[2]], ['ant4', 'ant3', ant[3]]], chains: [{ b: ['ant1', 'ant2', 'ant3', 'ant4'], k: 95, c: 3.2, amp: 2.3 }], prop: { style: 'bolt' },
    pieces: [
      { name: 'head', color: y, mat: 'GLOSS', res: 0.0205, k: 0.02, bone: 'head', prims: [B([0, 1.465, -0.015], [0.232, 0.19, 0.182], 0.13), E([0, 1.49, -0.03], [0.225, 0.2, 0.18], { k: 0.06 })] },
      { name: 'rim', color: '#ffffff', mat: 'GLOSS', res: 0.0155, bone: 'head', prims: [B([0, 1.455, 0.135], [0.196, 0.148, 0.07], 0.068), { ...B([0, 1.455, 0.21], [0.166, 0.118, 0.06], 0.05), op: 'sub', k: 0.008 }] },
      { name: 'screen', color: '#1d1547', mat: 'GLOSS', res: 0.0165, bone: 'head', prims: [E([0, 1.455, 0.085], [0.32, 0.27, 0.128]), { ...B([0, 1.455, 0.16], [0.174, 0.126, 0.12], 0.055), op: 'int' }] },
      { name: 'ear', color: o, mat: 'GLOSS', res: 0.0145, prims: sides((s) => [Y([s * 0.2, 1.46, -0.01], [s * 0.27, 1.46, -0.01], 0.07, 0.018, { bone: 'head' })]) },
      { name: 'ear2', color: g, mat: 'METAL', res: 0.0125, prims: sides((s) => [Y([s * 0.24, 1.46, -0.01], [s * 0.292, 1.46, -0.01], 0.035, 0.012, { bone: 'head' })]) },
      { name: 'antb', color: g, mat: 'METAL', res: 0.012, k: 0.01, sigma: 0.012, prims: [Y([0.058, 1.635, -0.028], [0.062, 1.675, -0.031], 0.034, 0.012, { bone: 'head' }), C(ant[0], ant[1], 0.0125, 0.0115, { bone: 'ant1' }), C(ant[1], ant[2], 0.0115, 0.011, { bone: 'ant2' }), C(ant[2], ant[3], 0.011, 0.0105, { bone: 'ant3' }), C(ant[3], ant[4], 0.0105, 0.0105, { bone: 'ant4' })] },
      { name: 'antt', color: '#ff4f6d', mat: 'GLOW', res: 0.013, prims: [E(ant[4], [0.036, 0.036, 0.036], { bone: 'ant4' })] },
      { name: 'neck', color: g, mat: 'METAL', res: 0.014, k: 0.006, prims: rings([0, 1.12, 0], [0, 1.31, 0], 4, 0.055, 0.026, 'neck') },
      { name: 'body', color: y, mat: 'GLOSS', res: 0.0215, k: 0.03, prims: [B([0, 0.985, 0], [0.178, 0.145, 0.142], 0.075, { bone: 'chest' }), E([0, 1.03, 0], [0.2, 0.12, 0.15], { bone: 'chest', k: 0.06 })] },
      { name: 'waist', color: g, mat: 'METAL', res: 0.0165, k: 0.006, prims: rings([0, 0.74, 0], [0, 0.86, 0], 3, 0.092, 0.03, 'spine') },
      { name: 'pelvis', color: y, mat: 'GLOSS', res: 0.019, bone: 'hips', prims: [B([0, 0.685, 0], [0.152, 0.062, 0.12], 0.05)] },
      { name: 'panel', color: '#ffffff', mat: 'GLOSS', res: 0.0135, bone: 'chest', prims: [B([0, 0.975, 0.128], [0.098, 0.082, 0.026], 0.022)] },
      { name: 'pack', color: o, mat: 'GLOSS', res: 0.0165, k: 0.01, bone: 'chest', prims: [B([0, 1.0, -0.17], [0.105, 0.11, 0.05], 0.035), Y([0.055, 1.08, -0.185], [0.055, 1.15, -0.185], 0.03, 0.01), Y([-0.055, 1.08, -0.185], [-0.055, 1.15, -0.185], 0.03, 0.01)] },
      { name: 'joint', color: o, mat: 'GLOSS', res: 0.015, prims: sides((s, S) => [E(J[S].el, [0.056, 0.056, 0.056], { bone: 'fore' + S }), E(J[S].k, [0.062, 0.062, 0.062], { bone: 'shin' + S })]) },
      { name: 'should', color: y, mat: 'GLOSS', res: 0.0175, prims: sides((s, S) => [E(add(J[S].sh, [s * 0.012, 0.006, 0]), [0.085, 0.082, 0.085], { bone: 'arm' + S })]) },
      { name: 'limb', color: g, mat: 'METAL', res: 0.0145, k: 0.005, prims: sides((s, S) => [...rings(mixp(J[S].sh, J[S].el, 0.25), mixp(J[S].sh, J[S].el, 0.95), 5, 0.03, 0.019, 'arm' + S), ...rings(mixp(J[S].hip, J[S].k, 0.05), mixp(J[S].hip, J[S].k, 0.92), 6, 0.036, 0.024, 'thigh' + S), C(J[S].an, add(J[S].an, [0, 0.06, 0]), 0.045, 0.045, { bone: 'shin' + S })]) },
      { name: 'fore', color: y, mat: 'GLOSS', res: 0.017, prims: sides((s, S) => [C(mixp(J[S].el, J[S].wr, 0.3), mixp(J[S].el, J[S].wr, 0.78), 0.056, 0.078, { bone: 'fore' + S }), C(mixp(J[S].k, J[S].an, 0.2), mixp(J[S].k, J[S].an, 0.72), 0.064, 0.09, { bone: 'shin' + S })]) },
      { name: 'cuff', color: '#ffffff', mat: 'GLOSS', res: 0.0135, prims: sides((s, S) => [Y(mixp(J[S].el, J[S].wr, 0.86), mixp(J[S].el, J[S].wr, 1.02), 0.066, 0.014, { bone: 'fore' + S })]) },
      { name: 'hand', color: g, mat: 'METAL', res: 0.0125, k: 0.006, prims: sides((s, S) => hand(J[S], S, 1.12)) },
      ...shoePieces(sk, { w: 1.12, l: 1.05 }, { body: y, sole: '#3a3560', cap: o, lace: '#ffffff' }),
    ],
    patches: [{ face: true, on: ['screen'], bone: 'head', c: [0, 1.455, 0.02], ang: [1.85, 1.3], off: 0.004 }, { on: ['panel'], bone: 'chest', c: [0, 0.975, 0], w: 0.17, h: 0.14, rect: [0, 0, 0.25, 0.25], seg: [5, 5], off: 0.004 }],
    arm: { bones: FPB, pieces: [
      { name: 'h', color: '#6a6f9c', mat: 'METAL', res: 0.006, k: 0.008, prims: [...fp.palm, ...fp.fing, ...fp.thumb] },
      { name: 'j', color: o, mat: 'GLOSS', res: 0.0055, prims: [...[[-0.0375, 'f1b', 0], [0, 'f2b', 0.006], [0.0375, 'f3b', 0]].map(([x, b, e]) => E([x, 0, -0.147 - e], [0.0235, 0.0235, 0.0165], { bone: b })), ...[[-0.036, 'f1a'], [0, 'f2a'], [0.036, 'f3a']].map(([x, b]) => E([x, 0.004, -0.097], [0.021, 0.025, 0.019], { bone: b })), E([-0.075, -0.012, -0.075], [0.024, 0.0235, 0.021], { bone: 't2' })] },
      { name: 'pl', color: y, mat: 'GLOSS', res: 0.0062, prims: [B([0.002, 0.024, -0.05], [0.034, 0.012, 0.032], 0.01, { bone: 'hand' })] },
      { name: 'r', color: '#5b5f86', mat: 'METAL', res: 0.0075, k: 0.004, prims: [0.02, 0.045, 0.07].map((z) => T([0, 0, z], 0.034, 0.015, { rot: [Math.PI / 2, 0, 0], bone: 'fore' })) },
      { name: 'c', color: '#ffffff', mat: 'GLOSS', res: 0.0085, prims: [Y([0, 0, 0.085], [0, 0, 0.12], 0.068, 0.012, F())] },
      { name: 's', color: y, mat: 'GLOSS', res: 0.011, prims: [C([0, 0, 0.15], [0, 0, 0.32], 0.078, 0.062, F())] },
      { name: 'lt', color: cy, mat: 'GLOW', res: 0.0075, prims: [B([0, 0.07, 0.2], [0.014, 0.012, 0.045], 0.009, { rot: [0.09, 0, 0], bone: 'fore' })] },
      { name: 'el', color: o, mat: 'GLOSS', res: 0.0115, prims: [E([0, 0, 0.42], [0.07, 0.07, 0.07], F())] },
    ] } };
}

// ───────────────────────────── ZIGGY ─────────────────────────────
function ziggy() {
  const sk = skel({ hipX: 0.092, hipY: 0.65, kneeY: 0.375, spineY: 0.78, chestY: 0.93, shX: 0.158, shY: 1.09, neckY: 1.16, headY: 1.23 }), { J } = sk, gr = '#9aa3bd', dk = '#3d3658', cr = '#f6ecdf', red = '#ff3d3d', te = '#15bfae';
  const tp = [[0, 0.65, -0.1], [0.03, 0.58, -0.24], [0.07, 0.59, -0.4], [0.12, 0.7, -0.53], [0.16, 0.86, -0.6], [0.19, 1.03, -0.6], [0.2, 1.17, -0.55], [0.19, 1.27, -0.46]], tr = [0.05, 0.075, 0.1, 0.118, 0.122, 0.112, 0.085, 0.018], tb = ['tail1', 'tail1', 'tail2', 'tail3', 'tail3', 'tail4', 'tail5'];
  const seg = (odd) => tb.map((b, i) => (i % 2 === odd ? C(tp[i], tp[i + 1], tr[i] * (odd ? 0.98 : 1.03), tr[i + 1] * (odd ? 0.98 : 1.03), { bone: b, bone2: tb[Math.min(6, i + 1)] }) : null)).filter(Boolean);
  const arms = (r1, r2, r3) => sides((s, S) => [C(J[S].sh, J[S].el, r1, r2, { bone: 'arm' + S }), C(J[S].el, mixp(J[S].el, J[S].wr, 0.75), r2, r3, { bone: 'fore' + S })]);
  const fp = fpHand(0.98);
  return { id: 'ziggy', bones: [...sk.b, ['earL', 'head', [0.15, 1.58, -0.01]], ['earR', 'head', [-0.15, 1.58, -0.01]], ['tail1', 'hips', tp[0]], ['tail2', 'tail1', tp[2]], ['tail3', 'tail2', tp[3]], ['tail4', 'tail3', tp[5]], ['tail5', 'tail4', tp[6]], ['pack', 'chest', [0, 1.06, -0.12]]], chains: [{ b: ['earL'], k: 170, c: 8, amp: 1.2 }, { b: ['earR'], k: 170, c: 8, amp: 1.2 }, { b: ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'], k: 55, c: 6, amp: 1.5, sway: 1 }, { b: ['pack'], k: 140, c: 9, amp: 0.6 }], prop: { style: 'ziggy' },
    pieces: [
      { name: 'head', color: gr, mat: 'FUR', res: 0.0205, k: 0.05, bone: 'head', prims: [E([0, 1.465, -0.01], [0.222, 0.196, 0.2]), E([0, 1.39, 0.03], [0.19, 0.11, 0.155])] },
      { name: 'neck', color: '#868fab', mat: 'FUR', res: 0.02, prims: [C([0, 1.1, -0.01], [0, 1.3, 0], 0.075, 0.08, { bone: 'neck' })] },
      { name: 'cheek', color: cr, mat: 'FUR', res: 0.0185, k: 0.035, bone: 'head', prims: sides((s) => [C([s * 0.145, 1.385, 0.055], [s * 0.285, 1.35, 0.0], 0.082, 0.012), C([s * 0.16, 1.41, 0.04], [s * 0.292, 1.425, -0.02], 0.07, 0.01), C([s * 0.13, 1.36, 0.06], [s * 0.225, 1.275, 0.02], 0.07, 0.01)]) },
      { name: 'muz', color: cr, mat: 'FUR', res: 0.0155, k: 0.04, bone: 'head', prims: [E([0, 1.38, 0.165], [0.098, 0.066, 0.092]), E([0, 1.4, 0.215], [0.058, 0.044, 0.056])] },
      { name: 'nose', color: '#2a2140', mat: 'GLOSS', res: 0.0115, bone: 'head', prims: [E([0, 1.424, 0.27], [0.037, 0.028, 0.026])] },
      { name: 'ear', color: gr, mat: 'FUR', res: 0.0165, k: 0.02, prims: sides((s, S) => [E([s * 0.17, 1.64, -0.02], [0.074, 0.1, 0.04], { rot: [0, 0, -s * 0.42], bone: 'ear' + S })]) },
      { name: 'earin', color: '#ff9db0', res: 0.0135, prims: sides((s, S) => [E([s * 0.17, 1.632, 0.004], [0.047, 0.068, 0.028], { rot: [0, 0, -s * 0.42], bone: 'ear' + S })]) },
      { name: 'capc', color: red, res: 0.0195, k: 0.02, bone: 'head', prims: [E([0, 1.525, -0.016], [0.226, 0.186, 0.212]), { ...B([0, 1.38, 0], [0.4, 0.17, 0.4], 0.01, { rot: [-0.1, 0, 0] }), op: 'sub', k: 0.01 }, E([0, 1.712, -0.016], [0.026, 0.016, 0.026])] },
      { name: 'brim', color: '#d61f3a', res: 0.0145, k: 0.02, bone: 'head', prims: [E([0, 1.57, 0.24], [0.158, 0.02, 0.135], { rot: [0.12, 0, 0] })] },
      { name: 'capw', color: '#ffffff', res: 0.0135, bone: 'head', prims: [T([0, 1.553, -0.016], 0.216, 0.011, { sc: [1, 1, 0.95], flat: 1.4, rot: [-0.1, 0, 0] })] },
      { name: 'hood', color: te, res: 0.0195, k: 0.045, prims: [C([0, 0.77, 0], [0, 0.97, 0], 0.148, 0.155, { bone: 'spine', bone2: 'chest' }), E([0, 1.03, -0.005], [0.188, 0.11, 0.138], { bone: 'chest' }), ...arms(0.078, 0.078, 0.076)] },
      { name: 'hoodb', color: '#0f9c91', res: 0.0175, k: 0.03, prims: [T([0, 1.135, -0.018], 0.1, 0.042, { sc: [1.14, 1, 1.02], rot: [0.22, 0, 0], bone: 'chest' }), E([0, 1.09, -0.115], [0.1, 0.085, 0.05], { bone: 'chest' }), B([0, 0.83, 0.128], [0.095, 0.05, 0.03], 0.026, { bone: 'spine' }), T([0, 0.752, 0], 0.132, 0.028, { bone: 'spine' }), ...sides((s, S) => [Y(mixp(J[S].el, J[S].wr, 0.7), mixp(J[S].el, J[S].wr, 0.9), 0.07, 0.02, { bone: 'fore' + S })])] },
      { name: 'cord', color: '#ffffff', res: 0.0105, hiOnly: true, bone: 'chest', prims: [C([0.04, 1.11, 0.118], [0.048, 1.0, 0.146], 0.0095, 0.0095), C([-0.04, 1.11, 0.118], [-0.048, 0.98, 0.146], 0.0095, 0.0095), E([0.048, 0.99, 0.147], [0.015, 0.02, 0.013]), E([-0.048, 0.97, 0.147], [0.015, 0.02, 0.013])] },
      { name: 'hand', color: dk, mat: 'FUR', res: 0.0125, k: 0.015, prims: sides((s, S) => hand(J[S], S, 1.08)) },
      { name: 'pack', color: '#ff8b24', res: 0.0185, k: 0.02, bone: 'pack', prims: [B([0, 0.965, -0.2], [0.13, 0.145, 0.072], 0.055), E([0, 1.1, -0.195], [0.11, 0.05, 0.068])] },
      { name: 'pack2', color: '#c9521a', res: 0.0165, bone: 'pack', prims: [B([0, 0.905, -0.268], [0.092, 0.062, 0.028], 0.026), C([-0.1, 1.045, -0.262], [0.1, 1.045, -0.262], 0.013)] },
      { name: 'straps', color: '#c9521a', res: 0.0145, bone: 'chest', prims: sides((s) => [C([s * 0.092, 1.13, -0.07], [s * 0.1, 1.12, 0.055], 0.024), C([s * 0.1, 1.12, 0.055], [s * 0.108, 0.98, 0.13], 0.024), C([s * 0.108, 0.98, 0.13], [s * 0.15, 0.86, 0.04], 0.022)]) },
      { name: 'shorts', color: '#4657c9', res: 0.0205, k: 0.045, prims: [E([0, 0.675, 0], [0.15, 0.085, 0.13], { bone: 'hips' }), ...sides((s, S) => [C(J[S].hip, mixp(J[S].hip, J[S].k, 0.85), 0.09, 0.1, { bone: 'thigh' + S })])] },
      { name: 'legs', color: gr, mat: 'FUR', res: 0.0185, prims: sides((s, S) => [C(J[S].k, add(J[S].an, [0, 0.04, 0]), 0.066, 0.054, { bone: 'shin' + S })]) },
      { name: 'sock', color: '#ffffff', res: 0.0145, prims: sides((s, S) => [Y(add(J[S].an, [0, 0.055, 0]), add(J[S].an, [0, 0.14, 0]), 0.066, 0.02, { bone: 'shin' + S })]) },
      { name: 'tailA', noCull: true, color: gr, mat: 'FUR', res: 0.021, k: 0.01, sigma: 0.05, prims: seg(0) },
      { name: 'tailB', noCull: true, color: dk, mat: 'FUR', res: 0.021, k: 0.01, sigma: 0.05, prims: seg(1) },
      ...shoePieces(sk, { w: 1.08, l: 1.08 }, { body: '#ffd02e', sole: '#ffffff', cap: '#ffffff', lace: red }),
    ],
    patches: [{ face: true, on: ['head', 'muz'], bone: 'head', c: [0, 1.445, 0], ang: [2.15, 1.25], pitch: 0.0, seg: [18, 14] }, { on: ['capc'], bone: 'head', c: [0, 1.62, 0], w: 0.15, h: 0.12, rect: [0, 0, 0.25, 0.25], seg: [7, 6], off: 0.005 }],
    arm: { bones: FPB, pieces: [
      { name: 'h', color: dk, mat: 'FUR', res: 0.0058, k: 0.014, prims: [...fp.palm, ...fp.fing, ...fp.thumb] },
      { name: 'pad', color: '#ff9db0', res: 0.0052, prims: [E([0, -0.021, -0.055], [0.027, 0.009, 0.027], { bone: 'hand' }), ...[[-0.0385, 'f1b', 0], [0, 'f2b', 0.008], [0.0385, 'f3b', 0]].map(([x, b, e]) => E([x, -0.0145, -0.172 - e], [0.0115, 0.0065, 0.015], { bone: b }))] },
      { name: 'cl', color: '#f6ecdf', mat: 'GLOSS', res: 0.0042, prims: [[-0.039, 'f1b', 0], [0, 'f2b', 0.008], [0.039, 'f3b', 0]].map(([x, b, e]) => C([x, 0.006, -0.196 - e], [x, 0.002, -0.213 - e], 0.0085, 0.002, { bone: b })) },
      { name: 'fur', color: gr, mat: 'FUR', res: 0.0085, k: 0.02, prims: [C([0, 0, 0.02], [0, 0, 0.11], 0.044, 0.052, F()), ...[0, 1, 2, 3, 4, 5, 6].map((i) => { const a = i * 0.9; return C([Math.cos(a) * 0.036, Math.sin(a) * 0.036, 0.05], [Math.cos(a) * 0.062, Math.sin(a) * 0.062, 0.008], 0.018, 0.003, F()); })] },
      { name: 'cu', color: '#0f9c91', res: 0.0085, prims: [Y([0, 0, 0.075], [0, 0, 0.135], 0.065, 0.02, F())] },
      { name: 's', color: te, res: 0.0105, k: 0.03, prims: [C([0, 0, 0.16], [0, 0, 0.44], 0.071, 0.086, F()), T([0, 0, 0.19], 0.064, 0.015, { rot: [Math.PI / 2, 0, 0], bone: 'fore' })] },
    ] } };
}
export const CHARS = [max(), luna(), brutus(), bolt(), ziggy()];
