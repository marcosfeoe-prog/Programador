"""Malha humana a partir dos dados CC0 do MakeHuman: morfologia, roupas ajustadas e esqueleto reduzido do jogo."""
import gzip, json, struct, os
import numpy as np
def pack(f):
    b = gzip.decompress(open(f, 'rb').read()); n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8 + n]); o = (8 + n + 3) // 4 * 4
    T = {'Float32Array': '<f4', 'Uint32Array': '<u4', 'Uint16Array': '<u2', 'Int16Array': '<i2', 'Uint8Array': 'u1'}
    return h['meta'], {a['name']: np.frombuffer(b, T[a['type']], a['length'], o + a['offset']) for a in h['arrays']}
class Lib:
    def __init__(s, d):
        s.d = d; s.bm, s.b = pack(d + '/base.pack'); s.tm, s.t = pack(d + '/targets.pack'); s.P = s.b['positions'].reshape(-1, 3).astype(np.float64); s.cat = json.load(open(d + '/catalog.json')); s.cache = {}
    def target(s, k):
        if k not in s.cache:
            o, n, q = s.tm['targets'][k]; sl = slice(o, o + n)
            dec = lambda lo, hi: np.cumsum((s.t[lo][sl].astype(np.uint16) | (s.t[hi][sl].astype(np.uint16) << 8)).astype(np.int16).astype(np.int64)).astype(np.int16)
            i = np.cumsum(s.t['idx'][sl].astype(np.int64)).astype(np.uint16)
            s.cache[k] = (i, np.stack([dec('xlo', 'xhi'), dec('ylo', 'yhi'), dec('zlo', 'zhi')], -1) * q)
        return s.cache[k]
    def morph(s, spec):
        P = s.P.copy()
        for k, w in spec.items():
            if abs(w) > 1e-4 and k in s.tm['targets']: i, d = s.target(k); np.add.at(P, i, d * w)
        return P
def macro(g='male', age=30, musc=.55, peso=.5, alt=.5, prop=.6, raca=None):
    raca = raca or {'caucasian': 1}; o = max(0, (age - 25) / 65); ages = {'young': 1 - o, 'old': o}; out = {}
    M = {'minmuscle': max(0, 1 - 2 * musc), 'maxmuscle': max(0, 2 * musc - 1)}; M['averagemuscle'] = 1 - sum(M.values()); W = {'minweight': max(0, 1 - 2 * peso), 'maxweight': max(0, 2 * peso - 1)}; W['averageweight'] = 1 - sum(W.values())
    for a, wa in ages.items():
        for r, wr in raca.items(): out[f'macrodetails/{r}-{g}-{a}'] = wa * wr
        for m, wm in M.items():
            for w, ww in W.items():
                k = wa * wm * ww; out[f'macrodetails/universal-{g}-{a}-{m}-{w}'] = k
                out[f'macrodetails/height/{g}-{a}-{m}-{w}-' + ('maxheight' if alt > .5 else 'minheight')] = k * abs(alt - .5) * 2; out[f'macrodetails/proportions/{g}-{a}-{m}-{w}-' + ('idealproportions' if prop > .5 else 'uncommonproportions')] = k * abs(prop - .5) * 2
    return out
def fit(meta, A, P):
    sc = np.ones(3)
    for i, q in enumerate(meta['scale']):
        if q: sc[i] = abs(P[q[0], i] - P[q[1], i]) / q[2]
    R = A['refs'].reshape(-1, 3); W = A['weights'].reshape(-1, 3)
    return (P[R] * W[..., None]).sum(1) + A['offsets'].reshape(-1, 3) * sc
# ---- esqueleto do jogo: nome, pai, ossos do MakeHuman fundidos, junta de origem
SIDE = [('L', '.L'), ('R', '.R')]
BONES = [('hips', None, ['root', 'pelvis.L', 'pelvis.R'], 'root____head'), ('spineA', 'hips', ['spine05', 'spine04'], 'spine05____head'), ('spineB', 'spineA', ['spine03'], 'spine03____head'), ('chest', 'spineB', ['spine02', 'spine01', 'breast.L', 'breast.R'], 'spine02____head'), ('neck', 'chest', ['neck01', 'neck02', 'neck03'], 'neck01____head'), ('head', 'neck', ['head'], 'head____head')]
for S, d in SIDE:
    BONES += [('eye' + S, 'head', ['eye' + d], f'eye{d}____head'), ('clav' + S, 'chest', ['clavicle' + d, 'shoulder01' + d], f'clavicle{d}____head'), ('uparm' + S, 'clav' + S, ['upperarm01' + d, 'upperarm02' + d], f'upperarm01{d}____head'), ('fore' + S, 'uparm' + S, ['lowerarm01' + d], f'lowerarm01{d}____head'), ('foreTw' + S, 'fore' + S, ['lowerarm02' + d], f'lowerarm02{d}____head'), ('hand' + S, 'foreTw' + S, ['wrist' + d] + [f'metacarpal{k}{d}' for k in range(1, 5)], f'wrist{d}____head')]
    for f in range(1, 6):
        for k in range(1, 4): BONES.append((f'f{f}{k}{S}', f'f{f}{k-1}{S}' if k > 1 else 'hand' + S, [f'finger{f}-{k}{d}'], f'finger{f}-{k}{d}____head'))
    BONES += [('thigh' + S, 'hips', ['upperleg01' + d, 'upperleg02' + d], f'upperleg01{d}____head'), ('shin' + S, 'thigh' + S, ['lowerleg01' + d, 'lowerleg02' + d], f'lowerleg01{d}____head'), ('foot' + S, 'shin' + S, ['foot' + d], f'foot{d}____head'), ('toe' + S, 'foot' + S, [f'toe{t}-{k}{d}' for t in range(1, 6) for k in range(1, 4)], f'toe3-1{d}____head')]
NAMES = [b[0] for b in BONES]; BI = {n: i for i, n in enumerate(NAMES)}
def rig(lib, P):
    bones = lib.bm['bones']; m = np.full(len(bones), BI['head']); idx = {b['name']: i for i, b in enumerate(bones)}
    for i, (n, p, src, j) in enumerate(BONES):
        for q in src:
            if q in idx: m[idx[q]] = i
    J = lib.bm['joints']; heads = np.array([P[J[b[3]]].mean(0) for b in BONES]); par = [BI[b[1]] if b[1] else -1 for b in BONES]
    nv = lib.bm['vertexCount']; W = np.zeros((nv, len(BONES)), np.float32); o = lib.b['wOff'].astype(int); vi = np.repeat(np.arange(nv), np.diff(o)); np.add.at(W, (vi, m[lib.b['wBone']]), lib.b['wVal'])
    tips = {n: P[J[t]].mean(0) for n, t in [('head', 'head____tail'), ('toeL', 'toe3-1.L____tail'), ('toeR', 'toe3-1.R____tail')] + [(f'f{f}3{S}', f'finger{f}-3{d}____tail') for f in range(1, 6) for S, d in SIDE]}
    return heads, par, W, tips
def vnormals(P, T):
    n = np.zeros_like(P); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    for k in range(3): np.add.at(n, T[:, k], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def tris(fv, fu, sizes=None):
    """faces (quads/tris) -> triângulos; devolve índices de vértice e de uv"""
    if sizes is None: q = fv.reshape(-1, 4); u = fu.reshape(-1, 4)
    else:
        st = np.r_[0, np.cumsum(sizes)]; q = np.stack([fv[st[:-1] + np.minimum(k, sizes - 1)] for k in range(4)], 1) if len(fv) == sizes.sum() else fv.reshape(-1, 4); u = np.stack([fu[st[:-1] + np.minimum(k, sizes - 1)] for k in range(4)], 1) if len(fu) == sizes.sum() else fu.reshape(-1, 4)
    a = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); b = np.concatenate([u[:, [0, 1, 2]], u[:, [0, 2, 3]]]); k = (a[:, 0] != a[:, 2]) & (a[:, 1] != a[:, 2]) & (a[:, 0] != a[:, 1]); return a[k].astype(np.int64), b[k].astype(np.int64)
