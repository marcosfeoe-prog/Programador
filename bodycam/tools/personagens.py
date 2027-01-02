"""Monta os personagens (malha única + atlas + esqueleto + expressões + LOD). Uso: python personagens.py <ara3d-data/assets> <saida> [ids]"""
import sys, os, json, math
import numpy as np, bpy, bmesh
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFont
from scipy.spatial import cKDTree
from scipy import ndimage as ndi
from humano import *
from saida import salvar
D, OUT = sys.argv[1], sys.argv[2]; lib = Lib(D); TX = D + '/textures/'
AT = 2048
REG = {'pele': (0, 0, 1024, 1024), 'roupa': (1024, 0, 1024, 1024), 'cabelo': (0, 1024, 768, 768), 'sobr': (0, 1792, 512, 256), 'cilio': (512, 1792, 256, 256), 'sapato': (768, 1024, 512, 512), 'olho': (1280, 1024, 256, 256), 'dente': (1536, 1024, 256, 256), 'luva': (1792, 1024, 256, 256), 'equip': (768, 1536, 1280, 512), 'masc': (1280, 1280, 256, 256)}
COP = dict(out='male_casualsuit01', dye=(.019, .020, .024), sh='shoes03', cop=1)
CH = {
 'cop_a': dict(mac=macro('male', 33, .72, .52, .44, .7, {'caucasian': .6, 'african': .4}), skin='young_caucasian_male2', hair=None, brow='eyebrow001', eye='brown', mask=0, face={'nose/nose-hump-incr': .3, 'chin/chin-jaw-drop-incr': .2}, **COP),
 'cop_b': dict(mac=macro('male', 41, .70, .60, .40, .6, {'african': .8, 'caucasian': .2}), skin='middleage_african_male', hair=None, brow='eyebrow004', eye='darkbrown', mask=1, face={}, **COP),
 's1': dict(mac=macro('male', 34, .55, .5, .42, .5), skin='middleage_caucasian_male', hair='short02', hcol=(.20, .13, .09), brow='eyebrow003', eye='grey', out='male_casualsuit05', sh='shoes02', face={'nose/nose-scale-horiz-incr': .4, 'cheek/l-cheek-bones-incr': .5, 'cheek/r-cheek-bones-incr': .5}),
 's2': dict(mac=macro('male', 25, .62, .42, .5, .6, {'african': 1}), skin='young_african_male', hair='short04', hcol=(.05, .045, .04), brow='eyebrow001', eye='darkbrown', out='male_casualsuit02', dye=(.10, .022, .020), sh='shoes05', face={}),
 's3': dict(mac=macro('male', 55, .52, .74, .38, .4), skin='old_caucasian_male', hair='short01', hcol=(.34, .32, .30), brow='eyebrow009', eye='blue', out='male_casualsuit01', dye=(.055, .05, .046), sh='shoes04', face={'nose/nose-scale-vert-incr': .5, 'chin/chin-jaw-drop-incr': .5}),
 's4': dict(mac=macro('male', 29, .6, .45, .36, .5), skin='young_caucasian_male', hair=None, brow='eyebrow005', eye='brown', out='male_casualsuit06', dye=(.035, .037, .04), sh='shoes03', mask=1, face={}),
 's5': dict(mac=macro('male', 27, .48, .36, .42, .45, {'caucasian': .5, 'asian': .5}), skin='young_asian_male', hair='short03', hcol=(.07, .06, .055), brow='eyebrow002', eye='darkbrown', out='male_casualsuit03', sh='shoes02', face={}),
 'c1': dict(mac=macro('male', 46, .5, .62, .36, .4), skin='middleage_caucasian_male', hair='short04', hcol=(.16, .12, .09), brow='eyebrow009', eye='brown', out='male_worksuit01', tint=(.62, .60, .58), sh='shoes01', face={'nose/nose-scale-horiz-incr': .6}),
 'c2': dict(mac=macro('female', 30, .5, .5, .45, .6, {'caucasian': .6, 'african': .4}), skin='young_caucasian_female', hair='ponytail01', hcol=(.13, .085, .06), brow='eyebrow011', eye='brown', out='female_casualsuit01', dye=(.26, .21, .15), pant=1, sh='shoes05', face={}),
 'c3': dict(mac=macro('male', 62, .45, .5, .3, .4, {'african': .7, 'caucasian': .3}), skin='old_african_male', hair='short04', hcol=(.42, .41, .40), brow='eyebrow009', eye='darkbrown', out='male_worksuit01', dye=(.045, .062, .105), sh='shoes01', face={}),
}
EXPR = {'piscar': {'eye-left-closure': 1, 'eye-right-closure': 1}, 'boca': {'mouth-open': .8, 'mouth-parling': .3}, 'medo': {'eyebrows-left-inner-up': 1, 'eyebrows-right-inner-up': 1, 'eye-left-opened-up': .8, 'eye-right-opened-up': .8, 'mouth-depression-retraction': .6, 'mouth-part-later': .4}, 'raiva': {'eyebrows-left-down': 1, 'eyebrows-right-down': 1, 'nose-left-elevation': .6, 'nose-right-elevation': .6, 'mouth-compression': .6}}
def gear_tex():
    """cordura com fitas MOLLE | painel com POLÍCIA | polímero/metal"""
    W, H = 1280, 512; r = np.random.default_rng(2); w = np.indices((H, W)).sum(0); base = np.full((H, W), 21.); base += ((w // 2) % 2) * 3 + r.normal(0, 2.2, (H, W)); hgt = ((w // 2) % 2) * .15
    y = np.arange(H)[:, None]; x = np.arange(W)[None]; band = (y % 50 < 27) & (x < 512); base += band * 7.; edge = ((y % 50 == 0) | (y % 50 == 26)) & (x < 512); base -= edge * 11; sh = ((y % 50 > 26) & (y % 50 < 32)) & (x < 512); base -= sh * 9; st = ((x % 40) < 3) & band; base -= st * 8; hgt = hgt + band * 1.2 - st * .8
    poly = x >= 1024; base = np.where(poly, 24 + r.normal(0, 1.6, (H, W)), base); hgt = np.where(poly, r.normal(0, .12, (H, W)), hgt); metal = poly & (y >= 384); base = np.where(metal, 105 + r.normal(0, 5, (H, W)), base)
    im = Image.fromarray(np.clip(np.dstack([base, base * 1.01, base * 1.05]), 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im); F = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', s)
    for yy, s in ((150, 74), (370, 58)):
        t = 'POLÍCIA'; tw = d.textlength(t, font=F(s)); d.rectangle([768 - tw / 2 - 18, yy - 10, 768 + tw / 2 + 18, yy + s + 20], fill=(15, 15, 17), outline=(44, 44, 48), width=3); d.text((768 - tw / 2, yy), t, font=F(s), fill=(188, 190, 190))
    d.rectangle([1040, 20, 1260, 110], fill=(20, 24, 34), outline=(120, 120, 120), width=3); d.text((1052, 30), 'D-07', font=F(56), fill=(170, 170, 165)); d.rectangle([1040, 130, 1260, 190], fill=(16, 16, 18)); d.text((1052, 138), 'UNIT 07', font=F(38), fill=(150, 150, 146)); d.ellipse([1046, 210, 1080, 244], fill=(190, 14, 10)); d.ellipse([1100, 204, 1150, 254], fill=(6, 8, 14), outline=(50, 50, 55), width=4)
    dx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) * .5; dy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) * .5; rough = np.where(metal, .35, np.where(poly, .55, .93)); rough = np.where((y >= 204) & (y < 256) & (x >= 1100) & (x < 1150), .05, rough)
    return im, np.dstack([-dx * .5 + .5, dy * .5 + .5, rough])
def quadgrid(P, closed=False):
    n, m = P.shape[:2]; T = []
    for i in range(n - 1):
        for j in range(m if closed else m - 1): a, b, c, d = i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j; T += [[a, b, c], [a, c, d]]
    return P.reshape(-1, 3), np.array(T)
def rbox(c, s, R=None, bev=.006, seg=2):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); [setattr(v, 'co', Vector((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))) for v in bm.verts]; bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bev, min(s) * .49), segments=seg, affect='EDGES', profile=.6); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.verts.index_update()
    P = np.array([v.co[:] for v in bm.verts]); T = np.array([[v.index for v in f.verts] for f in bm.faces]); bm.free(); R = np.eye(3) if R is None else R; return P @ R.T + np.array(c), T
def tube(pts, r, k=6, flat=1.):
    pts = np.asarray(pts, float); t = np.gradient(pts, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); up = np.array([0, 1., 0]) if abs(t[0, 1]) < .9 else np.array([1., 0, 0]); G = []
    for p, q in zip(pts, t): a = np.cross(q, up); a /= np.linalg.norm(a) + 1e-9; b = np.cross(a, q); G.append([p + a * math.cos(h) * r + b * math.sin(h) * r * flat for h in np.arange(k) * 2 * np.pi / k])
    return quadgrid(np.array(G), True)
def ell(c, s, n=8, m=12):
    return quadgrid(np.array([[[c[0] + s[0] * math.sin(a) * math.cos(b), c[1] + s[1] * math.cos(a), c[2] + s[2] * math.sin(a) * math.sin(b)] for b in np.arange(m) * 2 * np.pi / m] for a in np.linspace(.001, np.pi - .001, n)]), True)
def basis(n):
    n = np.array(n, float); n /= np.linalg.norm(n) + 1e-9; u = np.array([0, 1., 0]); r = np.cross(u, n); r /= np.linalg.norm(r) + 1e-9; u = np.cross(n, r); return np.stack([r, u, n], 1)
class Mesh:
    def __init__(s): s.P, s.U, s.T, s.W, s.H, s.n, s.M = [], [], [], [], [], 0, {k: [] for k in EXPR}
    def add(s, P, T, uv, W, reg, head=0, Ms=None, flip=False):
        x, y, w, h = REG[reg] if isinstance(reg, str) else reg; u = np.c_[(x + 1 + np.clip(uv[:, 0], 0, 1) * (w - 2)) / AT, (y + 1 + np.clip(1 - uv[:, 1], 0, 1) * (h - 2)) / AT]
        s.P.append(P); s.U.append(u); s.T.append((T[:, ::-1] if flip else T) + s.n); s.W.append(W); s.H.append(np.full(len(P), head)); s.n += len(P); [s.M[k].append((Ms[k] - P) if Ms else np.zeros_like(P)) for k in EXPR]
def unweld(P, T, U, uv, *ex):
    """um vértice por par (posição, uv)"""
    k = T.reshape(-1) * 1000003 + U.reshape(-1); _, a, inv = np.unique(k, return_index=True, return_inverse=True); vi = T.reshape(-1)[a]; return P[vi], inv.reshape(-1, 3), uv[U.reshape(-1)[a]], vi
def build(cid):
    c = CH[cid]; spec = {**c['mac'], **c['face']}; race = max(('caucasian', 'african', 'asian'), key=lambda r: spec.get(f'macrodetails/{r}-male-young', 0) + spec.get(f'macrodetails/{r}-female-young', 0)); P0 = lib.morph(spec)
    PM = {k: lib.morph({**spec, **{f'expression/units/{race}/{t}': w for t, w in v.items()}}) for k, v in EXPR.items()}
    heads, par, W, tips = rig(lib, P0); foot = P0[:13380, 1].min(); cz = heads[0][2]; tf = lambda Q: (Q - np.array([0, foot, cz])) * .1
    M = Mesh(); cop = c.get('cop'); reg = lib.b['regions']; uvb = lib.b['uvs'].reshape(-1, 2); dl = np.zeros(len(P0), bool); T0, U0 = tris(lib.b['faceVerts'], lib.b['faceUVs']); atlas = Image.new('RGBA', (AT, AT), (0, 0, 0, 255)); natl = np.zeros((AT // 2, AT // 2, 3), np.float32); natl[...] = (.5, .5, .8)
    def put(im, r, rough=None, nor=None):
        x, y, w, h = REG[r]; atlas.paste(im.convert('RGBA').resize((w, h), Image.LANCZOS), (x, y)); s = np.s_[y // 2:(y + h) // 2, x // 2:(x + w) // 2]
        if nor is not None: natl[s][..., :2] = np.asarray(nor.convert('RGB').resize((w // 2, h // 2), Image.LANCZOS), np.float32)[..., :2] / 255
        if rough is not None: natl[s][..., 2] = rough
    def proxy(file, regn, head=0, morph=False, dele=False, yo=0):
        m, A = pack(D + '/' + file); Q = fit(m, A, P0); T, U = tris(A['faceVerts'], A['faceUVs'], A['faceSizes']); wr = A['refs'].reshape(-1, 3); ww = A['weights'].reshape(-1, 3); w = (W[wr] * ww[..., None]).sum(1)
        if dele: dl[A['deleteVerts']] = True
        p, t, u, vi = unweld(Q, T, U, A['uvs'].reshape(-1, 2)); mm = {k: tf(fit(m, A, PM[k])[vi]) for k in EXPR} if morph else None; M.add(tf(p), t, u % 1.0001, w[vi], regn, head, mm); return tf(Q), T, w
    o = next(q for q in lib.cat['outfits'] if q['id'] == c['out']); mt = o['material']; cl = proxy(o['file'], 'roupa', dele=True); sh = next(q for q in lib.cat['shoes'] if q['id'] == c['sh'])
    proxy(sh['file'], 'sapato', dele=True)
    if 'dye' in c:
        im = Image.open(TX + mt['solid' if 'solid' in mt and not cop else 'dye']).convert('RGB').resize((1024, 1024)); a = np.asarray(im, np.float32) / 255; g = a.mean(-1, keepdims=True); col = np.array(c['dye']) ** (1 / 2.2); f = np.clip(g / g.mean(), 0, 1.6) * col
        if not cop and c['out'] != 'male_worksuit01':   # abaixo da cintura mantém a calça original
            org = np.asarray(Image.open(TX + mt['diffuse']).convert('RGB').resize((1024, 1024)), np.float32) / 255; _, AA = pack(D + '/' + o['file']); tt, tu = tris(AA['faceVerts'], AA['faceUVs'], AA['faceSizes']); wy = tf(heads)[BI['hips']][1] + .05; ym = cl[0][tt][:, :, 1].mean(1); im = Image.new('L', (1024, 1024)); dr = ImageDraw.Draw(im); uu = AA['uvs'].reshape(-1, 2)
            wl = cl[2][:, [BI['thighL'], BI['thighR'], BI['shinL'], BI['shinR'], BI['footL'], BI['footR']]].sum(1)[tt].mean(1); [dr.polygon([(u[0] * 1024, (1 - u[1]) * 1024) for u in uu[q]], fill=255, outline=255) for q, y, l in zip(tu, ym, wl) if y < wy - .1 or l > .5]
            bw = ndi.gaussian_filter(ndi.grey_dilation(np.asarray(im, np.float32) / 255, 5), 1)[..., None]; f = f * (1 - bw) + org * bw * .62
        im = Image.fromarray((np.clip(f, 0, 1) * 255).astype(np.uint8))
    else: a = np.asarray(Image.open(TX + mt['diffuse']).convert('RGB').resize((1024, 1024)), np.float32) / 255; im = Image.fromarray((np.clip(a * np.array(c.get('tint', (.7, .7, .7))), 0, 1) * 255).astype(np.uint8))
    a = np.asarray(im, np.float32); rr = np.random.default_rng(5); n = ndi.zoom(rr.random((16, 16)), 64, order=3); im = Image.fromarray(np.clip(a * (.78 + .36 * n)[..., None], 0, 255).astype(np.uint8)); put(im, 'roupa', .9 if not cop else .86, Image.open(TX + mt['normal']) if 'normal' in mt else None)
    s_ = np.asarray(Image.open(TX + sh['material']['diffuse']).convert('RGB').resize((512, 512)), np.float32) * (.6 if cop else .8); put(Image.fromarray(s_.astype(np.uint8)), 'sapato', .6, Image.open(TX + sh['material']['normal']) if 'normal' in sh['material'] else None)
    sk = np.asarray(Image.open(TX + f"skin_{c['skin']}{'_bare' if not c['hair'] else ''}.jpg").convert('RGB').resize((1024, 1024), Image.LANCZOS), np.float32); sk = sk * np.array([.86, .84, .82]); put(Image.fromarray(np.clip(sk, 0, 255).astype(np.uint8)), 'pele', .52)
    em = 'proxies/eyes_low-poly.pack'; proxy(em, 'olho', 1, True); put(Image.open(TX + f"eyes_{c['eye']}.png"), 'olho', .07); b = next(q for q in lib.cat['eyebrows'] if q['id'] == c['brow']); proxy(b['file'], 'sobr', 1, True); put(Image.open(TX + b['material']['diffuse']), 'sobr', .8); l = lib.cat['eyelashes'][0]; proxy(l['file'], 'cilio', 1, True); put(Image.open(TX + l['material']['diffuse']), 'cilio', .8)
    if c['hair']:
        h = next(q for q in lib.cat['hair'] if q['id'] == c['hair']); proxy(h['file'], 'cabelo', 1); im = Image.open(TX + h['material'].get('dye', h['material']['diffuse'])).convert('RGBA'); a = np.asarray(im, np.float32).copy(); g = a[..., :3].mean(-1, keepdims=True); mean = g[a[..., 3] > 128].mean(); a[..., :3] = np.clip(g / mean * np.array(c['hcol']) ** (1 / 2.2) * 255 * .5, 0, 255); put(Image.fromarray(a.astype(np.uint8)), 'cabelo', .62)
    # corpo (cabeça + mãos + o que a roupa não cobre)
    vis = ~dl[T0].any(1) & (T0 < 13380).all(1); hd = W[:, [BI['head'], BI['neck']]].sum(1) > .5
    P1 = tf(P0); N0 = vnormals(P1, T0[(T0 < 13380).all(1)]); handW = sum(W[:, i] for i, n in enumerate(NAMES) if n.startswith('hand') or n[0] == 'f' and n[1].isdigit())
    wr = (handW > .35)
    for isH in (1, 0):
        k = vis & (hd[T0].all(1) == bool(isH))
        if cop and not isH: k &= ~wr[T0].all(1)
        if not k.any(): continue
        p, t, u, vi = unweld(P1, T0[k], U0[k], uvb); M.add(p, t, u, W[vi], 'pele', isH, {q: tf(PM[q])[vi] for q in EXPR} if isH else None)
    if c.get('mask'):
        ec = (P1[lib.bm['joints']['eye.L____head']].mean(0) + P1[lib.bm['joints']['eye.R____head']].mean(0)) / 2; hwid = .5; mh = P1 + N0 * .0035
        d = np.hypot((P1[:, 0] - ec[0]) / .066, (P1[:, 1] - ec[1]) / .026); k = (T0 < 13380).all(1) & hd[T0].all(1) & ~((d[T0].min(1) < 1) & (P1[T0][:, :, 2].mean(1) > ec[2] - .03)); inner = (reg[T0] == 255).any(1); k &= ~inner; yk = P1[T0][:, :, 1].mean(1) > heads[BI['neck']][1] * .1 - foot * .1 - .045; k &= yk
        p, t, u, vi = unweld(mh, T0[k], U0[k], uvb); uu = np.c_[(p[:, 0] * 3.5 + .5) % 1, (p[:, 1] * 3.5) % 1]; M.add(p, t, uu, W[vi], 'masc', 1)
    fab = np.random.default_rng(3).normal(0, 3, (256, 256)) + 20 + ((np.indices((256, 256)).sum(0) // 2) % 2) * 5; put(Image.fromarray(np.clip(np.dstack([fab] * 3), 0, 255).astype(np.uint8)), 'masc', .95); gl = fab.copy(); gl[:, 150:] *= .7; gl[90:150, 20:130] = 34; put(Image.fromarray(np.clip(np.dstack([gl, gl, gl * 1.04]), 0, 255).astype(np.uint8)), 'luva', .78)
    gi = {}
    if cop: gear(c, M, P1, T0, U0, N0, W, cl, tf(heads), wr, cid, gi); gt, gn = gear_tex(); put(gt, 'equip'); x, y, w, h = REG['equip']; gn2 = np.asarray(Image.fromarray((gn * 255).astype(np.uint8)).resize((w // 2, h // 2), Image.LANCZOS), np.float32) / 255; natl[y // 2:(y + h) // 2, x // 2:(x + w) // 2] = gn2
    return finish(cid, M, tf(heads), par, {k: tf(v) for k, v in tips.items()}, atlas, natl, gi)
def near_w(Q, V, W, bones=None, k=6):
    d, i = cKDTree(V).query(Q, k=k); q = 1 / (d + 1e-3); w = (W[i] * q[..., None]).sum(1)
    if bones is not None: m = np.zeros(W.shape[1], bool); m[[BI[b] for b in bones]] = True; w = w * m; w[w.sum(1) < 1e-4, BI[bones[-1]]] = 1
    return w / w.sum(1, keepdims=True)
def one(b, n): w = np.zeros((n, len(BONES)), np.float32); w[:, BI[b]] = 1; return w
def gear(c, M, P1, T0, U0, N0, W, cl, H, wr, cid, gi):
    CV, CT, CW = cl; keep = ~wr[T0].any(1) & (T0 < 13380).all(1); bv = BVHTree.FromPolygons(np.r_[CV, P1[:13380]].tolist(), np.r_[CT, T0[keep] + len(CV)].tolist()); arm = [BI[n + S] for S in 'LR' for n in ('uparm', 'fore', 'foreTw', 'hand')]; fa = lambda w, t: w[:, arm].sum(1)[t].max(1) < .45; CF = CT[fa(CW, CT)]; BF = T0[keep]; BF = BF[fa(W, BF)]; tb = BVHTree.FromPolygons(np.r_[CV, P1[:13380]].tolist(), np.r_[CF, BF + len(CV)].tolist()); V = np.r_[CV, P1[:13380]]; VW = np.r_[CW, W[:13380]]
    def uvq(P, w=.5, h=.5, x0=0, rx=0, rw=512, ry=0, rh=512): return np.c_[(P[:, 0] - x0) / w + .5, (P[:, 1]) / h % 1]
    EQ = REG['equip']; MOL = (EQ[0], EQ[1], 512, 512); PAN = (EQ[0] + 512, EQ[1], 512, 512); POL = (EQ[0] + 1024, EQ[1] + 262, 256, 118); MET = (EQ[0] + 1024, EQ[1] + 390, 256, 118)
    A = lambda P, T, reg, w, head=0, uv=None, flip=False: M.add(P, T, uv if uv is not None else np.c_[(P[:, 0] * 2 + P[:, 2] * 1.3) % 1, (P[:, 1] * 2 + P[:, 2]) % 1], w, reg, head, None, flip)
    ctr = lambda y: np.array([0, y, H[BI['chest']][2] - .005])
    def rad(y, a):
        o = ctr(y); d = np.array([math.sin(a), 0, math.cos(a)]); r = tb.ray_cast(Vector(o + d * .5), Vector(-d), .5); return .5 - r[3] if r[0] else .12
    TORSO = ['spineA', 'spineB', 'chest']; yb = H[BI['spineA']][1]; yc = H[BI['neck']][1]; belt = H[BI['hips']][1] + .035; y0, y1 = belt + .065, yc - .075
    def panel(a0, a1, ya, yb_, off, th, na, ny, reg, uvw, smooth=1.2, flat=0.):
        an = np.linspace(a0, a1, na); ys = np.linspace(ya, yb_, ny); R = np.array([[rad(y, a) for a in an] for y in ys]); R = ndi.gaussian_filter(R, smooth, mode='nearest')
        if flat: zmax = (R * np.cos(an - (a0 + a1) / 2)).max(1, keepdims=True); tgt = zmax / np.maximum(np.cos(an - (a0 + a1) / 2), .55); R = np.maximum(R, R * (1 - flat) + np.minimum(tgt, R + .05) * flat)
        def g(o): return np.array([[ctr(y) + np.array([math.sin(a), 0, math.cos(a)]) * (R[i, j] + o) for j, a in enumerate(an)] for i, y in enumerate(ys)])
        ou, inn = g(off + th), g(off); edge = np.ones((ny, na)); edge[0] = edge[-1] = 0; edge[:, 0] = edge[:, -1] = 0; ou = inn + (ou - inn) * (.35 + .65 * edge[..., None]); P, T = quadgrid(ou); uv = np.c_[np.tile(np.linspace(0, 1, na), ny) * uvw[0] + uvw[2], np.repeat(np.linspace(0, 1, ny), na) * uvw[1] + uvw[3]]; w = near_w(P, V, VW, TORSO); A(P, T, reg, w, 0, uv)
        loop = [(0, j) for j in range(na)] + [(i, na - 1) for i in range(1, ny)] + [(ny - 1, j) for j in range(na - 2, -1, -1)] + [(i, 0) for i in range(ny - 2, 0, -1)]; rim = np.array([[ou[i, j] for i, j in loop], [inn[i, j] - (inn[i, j] - ctr(ys[i])) * np.array([.04, 0, .04]) for i, j in loop]]); P, T = quadgrid(rim, True); A(P, T, reg, near_w(P, V, VW, TORSO), 0, np.c_[np.tile(np.linspace(0, 1, len(loop)), 2), np.repeat([.1, .18], len(loop))]); return R, an, ys
    d2 = math.radians; panel(-math.pi, math.pi, y0 + .01, y0 + .17, .012, .010, 48, 7, MOL, (3.0 % 1 + .9, .36, 0, 0))
    F = panel(d2(-50), d2(50), y0, y1, .020, .030, 22, 16, MOL, (.62, .9, .19, .02), 1.6, .7); panel(d2(130), d2(230), y0, y1 + .02, .016, .028, 22, 16, PAN, (.92, .60, .04, .38), 1.6, .6)
    def surf(a, y, off): r = rad(y, a); d = np.array([math.sin(a), 0, math.cos(a)]); return ctr(y) + d * (r + off), d
    for s in (1, -1):   # alças sobre os ombros
        pts = []; x = s * .095
        for z in np.linspace(.13, -.13, 13): r = bv.ray_cast(Vector((x + s * .0, yc + .18, H[BI['chest']][2] + z)), Vector((0, -1, 0)), .6); pts.append([x, (r[0][1] if r[0] else yc) + .012, H[BI['chest']][2] + z])
        pts = np.array(pts); pts[:, 1] = np.maximum(ndi.gaussian_filter1d(pts[:, 1], 1.), y1 - .01); pts[0] = [x, y1 - .02, surf(s * .55, y1 - .02, .035)[0][2]]; pts[-1] = [x, y1 - .0, surf(math.pi - s * .55, y1, .03)[0][2]]
        G = np.array([[p + np.array([dx, dy, 0]) for dx, dy in ((-.026, 0), (-.024, .010), (.024, .010), (.026, 0))] for p in pts]); P, T = quadgrid(G); A(P, T, MOL, near_w(P, V, VW, TORSO + ['clavL', 'clavR']), 0, np.c_[np.tile([.1, .12, .2, .22], 13), np.repeat(np.linspace(0, 1, 13), 4)], flip=False); A(P, T, MOL, near_w(P, V, VW, TORSO + ['clavL', 'clavR']), 0, None, True)
    def pouch(a, y, s, off=.05, reg=MOL, tilt=0, bev=.008, lid=True, b='spineB'):
        p, d = surf(a, y, off + s[2] / 2); R = basis(d + np.array([0, tilt, 0])); P, T = rbox(p, s, R, bev); A(P, T, reg, one(b, len(P)))
        if lid: P, T = rbox(p + R @ np.array([0, s[1] * .36, s[2] * .12]), (s[0] * 1.04, s[1] * .32, s[2] * .9), R, .006); A(P, T, MOL, one(b, len(P))); P, T = rbox(p + R @ np.array([0, s[1] * .22, s[2] * .6]), (s[0] * .3, s[1] * .2, .004), R, .002, 1); A(P, T, POL, one(b, len(P)))
        return p, R
    for a in (-.30, 0., .30): pouch(a, y0 + .085, (.075, .135, .030), .046)
    pouch(.72, y0 + .09, (.07, .12, .045), .024); pouch(-1.25, y0 + .09, (.10, .14, .055), .022); pouch(2.0, y0 + .09, (.09, .13, .05), .022)
    p, R = pouch(-.36, y1 - .075, (.058, .105, .032), .05, POL, lid=False, b='chest'); P, T = tube([p + R @ np.array([.016, .05, 0]), p + R @ np.array([.018, .12, -.004]), p + R @ np.array([.022, .22, -.02])], .0045); A(P, T, POL, one('chest', len(P))); P, T = rbox(p + R @ np.array([0, .058, 0]), (.02, .014, .02), R, .003); A(P, T, POL, one('chest', len(P)))
    cab = [p + R @ np.array([-.01, .05, .01]), p + np.array([.03, .11, .0]), p + np.array([.05, .15, -.05])]; P, T = tube(cab, .003, 5); A(P, T, POL, one('chest', len(P)))
    # bodycam própria (no peito) + patch
    p, d = surf(.03, y1 - .05, .052 + .012); R = basis(d); P, T = rbox(p, (.056, .082, .026), R, .007); A(P, T, POL, one('chest', len(P))); gi['cam'] = p.tolist(); P, T = ell(p + R @ np.array([0, .018, .012]), (.011, .011, .006)); A(P, T, POL, one('chest', len(P))); q = np.array([[-.004, -.016, .0145], [.004, -.016, .0145], [.004, -.008, .0145], [-.004, -.008, .0145]]) @ R.T + p; A(q, np.array([[0, 1, 2], [0, 2, 3]]), (EQ[0] + 1024 + 24, EQ[1] + 212, 30, 30), one('chest', 4), 0, np.array([[0, 0], [1, 0], [1, 1], [0, 1.]]))
    p, d = surf(.40, y1 - .05, .066); R = basis(d); q = np.array([[-.045, -.018, 0], [.045, -.018, 0], [.045, .018, 0], [-.045, .018, 0]]) @ R.T + p; A(q, np.array([[0, 1, 2], [0, 2, 3]]), (EQ[0] + 1040, EQ[1] + 130, 220, 60), one('chest', 4), 0, np.array([[0, 0], [1, 0], [1, 1], [0, 1.]]))
    # cinto, coldre, algemas, lanterna
    an = np.linspace(0, 2 * np.pi, 41)[:-1]; Rb = ndi.gaussian_filter1d([rad(belt, a) for a in an], 1.2, mode='wrap'); cb = ctr(belt); G = np.array([[cb + np.array([math.sin(a) * (r + o), dy, math.cos(a) * (r + o)]) for a, r in zip(an, Rb)] for o, dy in ((.002, -.027), (.014, -.025), (.014, .025), (.002, .027))]); P, T = quadgrid(G, True); A(P, T, MOL, one('hips', len(P)), 0, np.c_[np.tile(np.linspace(0, 3, 40) % 1, 4), np.repeat([.04, .05, .1, .11], 40)])
    def bp(a, y, off): r = rad(y, a); d = np.array([math.sin(a), 0, math.cos(a)]); return ctr(y) + d * (r + off), d
    for a, s, rg, dy in ((.0, (.05, .046, .012), MET, 0), (2.5, (.072, .075, .034), MOL, -.005), (-2.3, (.10, .12, .05), MOL, -.02), (1.0, (.042, .12, .038), POL, -.03), (-.8, (.05, .11, .045), MOL, -.02)): p, d = bp(a, belt, .016 + s[2] / 2); P, T = rbox(p + [0, dy, 0], s, basis(d), .007); A(P, T, rg, one('hips', len(P)))
    p, d = bp(2.5, belt, .05); R = basis(d)
    for k in (-1, 1): th = np.linspace(0, 2 * np.pi, 15); P, T = tube([p + R @ np.array([k * .012 + .026 * math.cos(t), .012 + .03 * math.sin(t), .002 * k]) for t in th], .0035, 5); A(P, T, MET, one('hips', len(P)))
    th = H[BI['thighR']]; sh = H[BI['shinR']]; out = np.array([-1, 0, .05]); ax = (sh - th) / np.linalg.norm(sh - th); m = th + ax * .10; r = bv.ray_cast(Vector(m + out * .4), Vector(-out), .5); hp = np.array(r[0]) + out * .028 if r[0] else m + out * .11; R = basis(out); tl = np.array([[1, 0, 0], [0, .995, -.06], [0, .06, .995]]); R = R @ tl; gi['coldre'] = hp.tolist()
    for o, s, rg in (((0, -.01, 0), (.058, .17, .036), POL), ((0, .045, -.012), (.085, .07, .018), POL), ((-.005, .105, .002), (.038, .095, .030), POL), ((-.006, .155, .002), (.042, .012, .034), POL)): P, T = rbox(hp + R @ np.array(o), s, R, .008); A(P, T, rg, one('thighR', len(P)))
    for yy in (.03, -.05): c2 = m + ax * (-yy); an2 = np.linspace(0, 2 * np.pi, 21)[:-1]; G = []
    for dy in (.14, .21):
        c2 = th + ax * dy; an2 = np.linspace(0, 2 * np.pi, 21)[:-1]; ring = []
        for a in an2: d = np.array([math.cos(a), 0, math.sin(a)]); r = bv.ray_cast(Vector(c2 + d * .3), Vector(-d), .3); ring.append(.3 - r[3] if r[0] else .09)
        ring = np.minimum(ndi.gaussian_filter1d(ring, 1, mode='wrap'), .135); P, T = quadgrid(np.array([[c2 + np.array([math.cos(a) * (q + o), yy, math.sin(a) * (q + o)]) for a, q in zip(an2, ring)] for o, yy in ((.001, -.016), (.006, -.014), (.006, .014), (.001, .016))]), True); A(P, T, MOL, one('thighR', len(P)), 0, None, True)
    for S in 'LR':   # joelheiras
        k = H[BI['shin' + S]] + np.array([0, .01, 0]); G = []
        for yy in np.linspace(-.10, .10, 9):
            row = []
            for a in np.linspace(-1.25, 1.25, 11): d = np.array([math.sin(a), 0, math.cos(a)]); o = k + np.array([0, yy, -.01]); r = bv.ray_cast(Vector(o + d * .25), Vector(-d), .25); q = (.25 - r[3] if r[0] else .06); ed = max(abs(yy) / .1, abs(a) / 1.25); row.append(o + d * (min(q, .1) + .022 * (1 - ed**4) + .003))
            G.append(row)
        G = np.array(G); G = ndi.gaussian_filter(G, (1, 1, 0), mode='nearest'); P, T = quadgrid(G); A(P, T, POL, near_w(P, V, VW, ['thigh' + S, 'shin' + S]))
    # luvas
    hk = wr[T0].all(1) & (T0 < 13380).all(1); kv = hk; p, t, u, vi = unweld(P1 + N0 * .0018, T0[kv], U0[kv], lib.b['uvs'].reshape(-1, 2)); uu = np.c_[(p[:, 2] * 4) % .5 + .5 * (N0[vi][:, 1] < 0), (p[:, 1] * 4) % 1]; A(p, t, 'luva', W[vi], 0, uu)
    for S, d in SIDE:   # punho + protetor de nós
        w0 = H[BI['hand' + S]]; f0 = H[BI['foreTw' + S]]; ax = (w0 - f0) / np.linalg.norm(w0 - f0); a1 = np.cross(ax, [0, 0, 1.]); a1 /= np.linalg.norm(a1); b1 = np.cross(ax, a1); G = []
        for t in (-.055, -.05, -.02, .008, .012):
            o = w0 + ax * t; row = []
            for a in np.linspace(0, 2 * np.pi, 15)[:-1]: q = a1 * math.cos(a) + b1 * math.sin(a); r = bv.ray_cast(Vector(o + q * .12), Vector(-q), .12); row.append(o + q * (min(.12 - r[3] if r[0] else .032, .045) + (.006 if t in (-.05, -.02, .008) else .001)))
            G.append(row)
        P, T = quadgrid(np.array(G), True); A(P, T, 'luva', near_w(P, V, VW, ['foreTw' + S, 'hand' + S]), 0, np.c_[np.tile(np.linspace(.02, .45, 14), 5), np.repeat(np.linspace(.4, .55, 5), 14)], True)
        for f in range(2, 6): j = H[BI[f'f{f}1{S}']]; nx = H[BI[f'f{f}2{S}']]; v = np.argmin(np.linalg.norm(P1[:13380] - j - np.array([0, .03, 0]), axis=1)); R = basis(N0[v]); P, T = ell((0, 0, 0), (.0095, .012, .0045), 5, 8); up = N0[v]; A(P @ R.T + P1[v] + up * .002, T, POL, one(f'hand{S}', len(P)))
    # capacete
    hc = H[BI['head']] + np.array([0, .085, .012]); eyeY = P1[lib.bm['joints']['eye.L____head']].mean(0); na, nr = 36, 13; hb = BVHTree.FromPolygons(P1[:13380].tolist(), T0[(T0 < 13380).all(1)].tolist()); an = np.arange(na) * 2 * np.pi / na
    def cut(a):  # azimute 0 = frente
        f = math.cos(a); return np.interp(f, [-1, -.45, -.1, .25, .6, 1], [-.055, -.05, .012, .020, .038, .040]) + (eyeY[1] - hc[1])
    G = np.zeros((nr, na)); Dr = np.zeros((nr, na, 3))
    for i in range(nr):
        for j, a in enumerate(an):
            rr = .105; e1 = math.atan2(cut(a), rr); e = np.pi / 2 - (np.pi / 2 - e1) * (i / (nr - 1))**.9; d = np.array([math.cos(e) * math.sin(a), math.sin(e), math.cos(e) * math.cos(a)]); Dr[i, j] = d; r = hb.ray_cast(Vector(hc + d * .3), Vector(-d), .3); G[i, j] = .3 - r[3] if r[0] else .1
    G[0] = G[0].mean(); G = np.minimum(G, .125); G = ndi.gaussian_filter(G, (1.5, 2), mode=('nearest', 'wrap')); EX = np.array([0, 0, 0]); ou = hc + Dr * (G + .027)[..., None]; inn = hc + Dr * (G + .012)[..., None]; P, T = quadgrid(ou, True); HW = lambda n: one('head', n); uvh = lambda P: np.c_[(P[:, 0] * 3 + .5) % 1, (P[:, 2] * 3 + .5) % 1]; A(P, T, POL, HW(len(P)), 1, uvh(P)); P, T = quadgrid(np.array([ou[-1], ou[-1] * .3 + inn[-1] * .7 - [0, .003, 0], inn[-1]]), True); A(P, T, POL, HW(len(P)), 1); P, T = quadgrid(inn[4:], True); A(P, T, MOL, HW(len(P)), 1, None, True)
    def hs(a, e, off): d = np.array([math.cos(e) * math.sin(a), math.sin(e), math.cos(e) * math.cos(a)]); r = hb.ray_cast(Vector(hc + d * .3), Vector(-d), .3); q = min(.3 - r[3] if r[0] else .1, .125); return hc + d * (q + .027 + off), d
    p, d = hs(0, .62, .003); P, T = rbox(p, (.05, .045, .012), basis(d), .004); A(P, T, POL, HW(len(P)), 1); p, d = hs(0, .62, .012); P, T = rbox(p, (.028, .03, .01), basis(d), .003); A(P, T, POL, HW(len(P)), 1)
    for s in (1, -1):
        pts = [hs(s * a, .28, .004)[0] for a in np.linspace(.95, 2.1, 7)]; P, T = tube(pts, .009, 6, .5); A(P, T, POL, HW(len(P)), 1)
        ear = P1[:13380][np.argmax(P1[:13380][:, 0] * s * (np.abs(P1[:13380][:, 1] - eyeY[1] + .015) < .02))]; e = ear + np.array([-s * .004, 0, .0]); P, T = ell(e, (.022, .038, .030), 8, 14); A(P, T, POL, HW(len(P)), 1); P, T = rbox(e + [s * .016, 0, 0], (.012, .05, .036), None, .005); A(P, T, POL, HW(len(P)), 1)
        chin = P1[:13380][np.argmax(P1[:13380][:, 2] - 3 * np.abs(P1[:13380][:, 1] - (eyeY[1] - .115)) - 9 * np.abs(P1[:13380][:, 0]))]; pts = []
        for t in np.linspace(0, 1, 8): q = (e + [s * .006, -.03, .0]) * (1 - t) + (chin + [0, -.008, -.02]) * t; d = np.array([q[0], 0, q[2] - hc[2]]); d /= np.linalg.norm(d); o = np.array([0, q[1], hc[2]]); r = hb.ray_cast(Vector(o + d * .3), Vector(-d), .3); pts.append(o + d * ((.3 - r[3] if r[0] else .08) + .004))
        P, T = tube(pts, .009, 5, .25); A(P, T, MOL, HW(len(P)), 1)
        if s > 0: mc = chin + np.array([.03, .05, .018]); P, T = tube([e + [.01, -.025, .02], e + [.008, -.05, .055], mc + [.02, 0, -.01], mc], .0028, 5); A(P, T, POL, HW(len(P)), 1); P, T = ell(mc, (.010, .008, .007), 6, 8); A(P, T, POL, HW(len(P)), 1)
    # óculos balísticos sobre o capacete
    G = np.array([[hs(a, e, .006 + .022 * math.cos(a * 1.2) * (1 if 1 <= i <= 3 else 0) )[0] for a in np.linspace(-.85, .85, 13)] for i, e in enumerate((.42, .45, .55, .66, .70))]); P, T = quadgrid(G); gi['oculos'] = [M.n, len(P)]; A(P, T, (EQ[0] + 1100 + 10, EQ[1] + 214, 30, 30), HW(len(P)), 1, np.tile([[.5, .5]], (len(P), 1)))
    for e in (.42, .70): P, T = tube([hs(a, e, .008)[0] for a in np.linspace(-.9, .9, 11)], .007, 6); A(P, T, POL, HW(len(P)), 1)
    P, T = tube([hs(a, .5, .002)[0] for a in np.linspace(.85, 2 * np.pi - .85, 22)], .012, 6, .25); A(P, T, MOL, HW(len(P)), 1)
def finish(cid, M, heads, par, tips, atlas, natl, gi):
    P = np.concatenate(M.P); U = np.concatenate(M.U); T = np.concatenate(M.T); W = np.concatenate(M.W); H = np.concatenate(M.H); Ms = {k: np.concatenate(v) for k, v in M.M.items()}
    # normais suaves por posição (ignora costura de uv)
    key = np.round(P * 20000).astype(np.int64); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); n = np.zeros((inv.max() + 1, 3)); [np.add.at(n, inv[T[:, k]], f) for k in range(3)]; N = n[inv]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    def topw(W): i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); w /= np.maximum(w.sum(1, keepdims=True), 1e-9); q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1); return i.astype(np.uint8), q.astype(np.uint8)
    hT = H[T].all(1).astype(bool); parts = {}
    def part(name, P, N, U, W, T, Ms=None):
        u, inv = np.unique(T, return_inverse=True); si, sw = topw(W[u]); a = {'p': np.round(P[u] * 16000).astype(np.int16), 'n': np.round(N[u] * 127).astype(np.int8), 'u': np.round(np.clip(U[u], 0, 1) * 65535).astype(np.uint16), 'si': si, 'sw': sw, 'i': inv.reshape(-1).astype(np.uint16 if len(u) < 65536 else np.uint32)}
        if Ms: [a.__setitem__('m_' + k, np.round(v[u] * 16000).astype(np.int16)) for k, v in Ms.items()]
        parts[name] = a; return len(u), len(T)
    st = [part('cabeca', P, N, U, W, T[hT], Ms), part('corpo', P, N, U, W, T[~hT])]
    # LOD1 por colapso de arestas no Blender
    import bpy
    me = bpy.data.meshes.new(cid); me.from_pydata(P.tolist(), [], T.tolist()); uvl = me.uv_layers.new(); uvl.data.foreach_set('uv', U[T.reshape(-1)].astype(np.float32).ravel()); ob = bpy.data.objects.new(cid, me); bpy.context.scene.collection.objects.link(ob); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5); bm.to_mesh(me); bm.free(); md = ob.modifiers.new('d', 'DECIMATE'); md.ratio = .27; dg = bpy.context.evaluated_depsgraph_get(); m2 = ob.evaluated_get(dg).to_mesh(); m2.calc_loop_triangles(); V = np.array([v.co[:] for v in m2.vertices]); LT = np.array([t.loops[:] for t in m2.loop_triangles]); LV = np.array([l.vertex_index for l in m2.loops]); LU = np.array([d.uv[:] for d in m2.uv_layers[0].data]); k = np.round(LU * 65535).astype(np.int64); k = LV * (1 << 34) + k[:, 0] * (1 << 17) + k[:, 1]; _, a, inv = np.unique(k, return_index=True, return_inverse=True); p = V[LV[a]]; t = inv.ravel()[LT]; _, near = cKDTree(P).query(p); st.append(part('lod1', p, N[near], LU[a], W[near], t)); bpy.data.objects.remove(ob)
    A = {f'{k}.{q}': v for k, a in parts.items() for q, v in a.items()}; salvar(f'{OUT}/{cid}.bin', {'ossos': NAMES, 'pais': par, 'juntas': np.round(heads, 5).tolist(), 'pontas': {k: np.round(v, 5).tolist() for k, v in tips.items()}, 'extra': gi, 'expr': list(EXPR), 'altura': float(P[:, 1].max())}, A)
    atlas.save(f'{OUT}/{cid}_c.webp', quality=84, alpha_quality=70, method=6); atlas.resize((1024, 1024), Image.LANCZOS).save(f'{OUT}/{cid}_c_lo.webp', quality=78, alpha_quality=60, method=6); ni = Image.fromarray((np.clip(natl, 0, 1) * 255).astype(np.uint8)); ni.save(f'{OUT}/{cid}_n.webp', quality=80, method=6); ni.resize((512, 512), Image.LANCZOS).save(f'{OUT}/{cid}_n_lo.webp', quality=75, method=6)
    print(cid, 'cabeça/corpo/lod1 (v,t):', st, 'altura %.2f' % P[:, 1].max()); return P, T, U, atlas
if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); os.makedirs(OUT, exist_ok=True); ids = sys.argv[3].split(',') if len(sys.argv) > 3 else list(CH); res = [build(i) for i in ids]
    if len(sys.argv) > 4:  # prévia
        sc = bpy.context.scene; n = len(ids)
        cid0 = ids[0]
        for i, (P, T, U, im) in enumerate(res):
            im.save(('/tmp/_a%d_'+cid0+'.png') % i); m = bpy.data.materials.new('m'); m.use_nodes = True; nt = m.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(('/tmp/_a%d_'+cid0+'.png') % i); b = [q for q in nt.nodes if q.type == 'BSDF_PRINCIPLED'][0]; nt.links.new(t.outputs[0], b.inputs['Base Color']); nt.links.new(t.outputs[1], b.inputs['Alpha']); b.inputs['Roughness'].default_value = .6
            for v in range(2 if n < 4 else 1):
                Q = np.c_[P[:, 0], -P[:, 2], P[:, 1]]; 
                if v: Q[:, :2] *= -1
                me = bpy.data.meshes.new('x'); me.from_pydata((Q + [(i + n * v) * 1.15, 0, 0]).tolist(), [], T.tolist()); l = me.uv_layers.new(); uu = U[T.reshape(-1)].copy(); uu[:, 1] = 1 - uu[:, 1]; l.data.foreach_set('uv', uu.astype(np.float32).ravel()); me.materials.append(m); me.shade_smooth(); sc.collection.objects.link(bpy.data.objects.new('x', me))
        nn = n * (2 if n < 4 else 1); w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.8, .85, .9, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .6; L = bpy.data.lights.new('s', 'SUN'); L.energy = 3; lo = bpy.data.objects.new('s', L); lo.rotation_euler = (.8, .3, .5); sc.collection.objects.link(lo); c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = max(nn * 1.15, 2.); co = bpy.data.objects.new('c', c); co.location = ((nn - 1) * .575, -8, .95); co.rotation_euler = (math.pi / 2, 0, 0); sc.collection.objects.link(co); sc.camera = co; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.render.resolution_x = 1800; sc.render.resolution_y = int(1800 * 2.0 / max(nn * 1.15, 2.)); sc.render.filepath = sys.argv[4]; bpy.ops.render.render(write_still=True)
