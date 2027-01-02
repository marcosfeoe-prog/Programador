"""Empacota a iluminação assada: mapa de luz (log 8 bits) + direção dominante em WebP; vértices, sondas e visibilidade em luz.bin. Uso: posassar.py <luz.bin> <cena.json>"""
import sys, os, json, numpy as np; from PIL import Image; from saida import salvar
AQ = os.path.dirname(os.path.abspath(__file__)); K, EM = 400., 8.; EN = lambda e: np.clip(np.log2(1 + np.maximum(e, 0) * K) / np.log2(1 + EM * K), 0, 1)
f = open(sys.argv[1], 'rb'); W, H, nV, nP, nC, nS = np.fromfile(f, np.int32, 6); rd = lambda n, c, t=np.float32: np.fromfile(f, t, n * c).reshape(n, c) if c > 1 else np.fromfile(f, t, n)
E = rd(W * H, 3).reshape(H, W, 3); D = rd(W * H, 3).reshape(H, W, 3); Ev = rd(nV, 3); Mv = rd(nV, 1, np.uint8); P = rd(nP, 7); X = rd(nC * nS, 1, np.uint8).reshape(nC, nS); J = json.load(open(sys.argv[2]))
def comprime(e):  # aproxima interior e exterior (como um HDR local): a câmera não precisa de ganho absurdo dentro da fábrica
    l = e @ np.float32([.2126, .7152, .0722]); return e * np.minimum(1, ((l + .0012) / 1.4)**-.37)[..., None].astype(np.float32)
def suaviza(a, d, it=2):  # bilateral por carta no domínio log
    L = np.log2(1 + a * K); h, w = L.shape[:2]
    for s in range(it):
        st = 1 << s; acc = np.zeros_like(L); dd = np.zeros_like(d); wt = np.zeros((h, w, 1)); pad = 2 * st; Lp = np.pad(L, ((pad, pad), (pad, pad), (0, 0)), 'edge'); dp = np.pad(d, ((pad, pad), (pad, pad), (0, 0)), 'edge')
        for j in range(-2, 3):
            for i in range(-2, 3): q = Lp[pad + j * st:pad + j * st + h, pad + i * st:pad + i * st + w]; qd = dp[pad + j * st:pad + j * st + h, pad + i * st:pad + i * st + w]; g = (.375, .25, .0625)[abs(i)] * (.375, .25, .0625)[abs(j)]; k = g * np.exp(-((q - L).mean(2, keepdims=True) / (.30 / (1 + s * .5)))**2); acc += q * k; dd += qd * k; wt += k
        L = acc / wt; d = dd / wt
    return (np.exp2(L) - 1) / K, d
for x, y, w, h in J['cartas']: s = np.s_[y:y + h, x:x + w]; a, b = suaviza(E[s].astype(np.float64), D[s].astype(np.float64)); E[s] = a; D[s] = b
# reespalha borda
for x, y, w, h in J['cartas']:
    for A in (E, D): A[y - 1, x:x + w] = A[y, x:x + w]; A[min(H - 1, y + h), x:x + w] = A[y + h - 1, x:x + w]; A[y - 1:y + h + 1, x - 1] = A[y - 1:y + h + 1, x]; A[y - 1:y + h + 1, min(W - 1, x + w)] = A[y - 1:y + h + 1, x + w - 1]
l = E @ [.2126, .7152, .0722]; El = E; E = comprime(E); rng = np.random.default_rng(1); im = Image.fromarray((EN(E) * 255 + rng.random(E.shape)).clip(0, 255).astype(np.uint8)); O = AQ + '/../assets/bake/'; im.save(O + 'lm.webp', quality=93, method=6, use_sharp_yuv=True)
d = D / np.maximum(l, 1e-5)[..., None]; d *= np.minimum(1, 1 / np.maximum(np.linalg.norm(d, axis=2, keepdims=True), 1e-6)); d2 = (d[::2, ::2] + d[1::2, ::2] + d[::2, 1::2] + d[1::2, 1::2]) / 4; Image.fromarray(((d2 * .5 + .5) * 255).round().clip(0, 255).astype(np.uint8)).save(O + 'dir.webp', quality=88, method=6, use_sharp_yuv=True)
Ev = comprime(Ev)
# vértices inválidos recebem a média local do setor
arr = {}; o = 0; pos = []; Ev8 = np.round(EN(Ev) * 255).astype(np.uint8)
for k, n in J['pos']:
    if n:
        bad = Mv[o:o + n] == 0; q = Ev8[o:o + n].astype(float); i = np.arange(n); good = np.nonzero(~bad)[0]
        if bad.any() and len(good): j = np.searchsorted(good, i[bad]).clip(0, len(good) - 1); q[bad] = np.minimum(q[good[j]] * .8, 255)
        Ev8[o:o + n] = q
    pos.append([k, int(o), int(n)]); o += n
off = {k: (a, n) for k, a, n in pos}; lod = []
for k, (h, idx) in J['lod'].items(): a = off[h][0]; lod.append(Ev8[a + np.asarray(idx)]); pos = [p if p[0] != k else [k, int(len(Ev8) + sum(len(x) for x in lod[:-1])), len(idx)] for p in pos]
V = np.concatenate([Ev8[:o]] + lod) if len(Ev8) == o else np.concatenate([Ev8] + lod); a = P[:, :3]; la = np.maximum(a @ [.2126, .7152, .0722], 1e-6); m = P[:, 3:6] / la[:, None]; S8 = np.c_[np.maximum(1, np.round(EN(comprime(a * np.pi)) * 255)), np.round((m * .75 * .5 + .5) * 255).clip(0, 255)].astype(np.uint8); S8[P[:, 6] <= 0] = 0
salvar(O + 'luz.bin', dict(pos=pos, setores=J['setores'], W=int(W), H=int(H), nS=int(nS), nC=int(nC), K=K, EM=EM, hash=J['hash']), dict(vl=V.ravel(), sondas=S8.ravel(), pvs=np.packbits(X, axis=1, bitorder='little').ravel())); print('LM', W, H, 'max', E.max().round(2), 'mediana', np.median(l[l > 0]).round(4), 'pvs média', X.sum(1)[X.any(1)].mean().round(1), {n: os.path.getsize(O + n) // 1024 for n in os.listdir(O)}); Image.fromarray((np.clip(E * 1.2, 0, 1)**.4545 * 255).astype(np.uint8)).resize((W // 2, H // 2)).save(os.environ.get('PREV', '/dev/null') if os.environ.get('PREV') else '/tmp/lm.png')
