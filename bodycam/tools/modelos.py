"""Biblioteca de modelos do mapa: viaturas, carros abandonados e móveis (Poly Haven CC0 reduzidos). Uso: python modelos.py <pasta glb/o> [previa.png]"""
import sys; from kitb import *; from saida import salvar
from PIL import Image
LB = 0; _cx, _tb = caixa, tubo
def caixa(c, s, bev=.001, seg=1, R=None): return _cx(c, s, 0 if LB else bev, 1 if LB else seg, R)
def tubo(pts, r, n=8, closed=False, flat=1.): return _tb(pts[::max(1, len(pts) // 5)] if LB and len(pts) > 8 else pts, r, 4 if LB else n, closed, flat)
A = np.array; BK = (.16, .16, .17)
def cr(xs, ys):  # interpolação monótona suave
    from scipy.interpolate import PchipInterpolator; return PchipInterpolator(xs, ys)
def carro(tipo):
    """carroceria por seções: z traseira(-) → frente(+), x esquerda(+)"""
    p = Parte(); S = dict(suv=dict(L=5.0, W=.985, belt=([-2.5, -2.3, -1, .9, 1.9, 2.38, 2.5], [1.02, 1.10, 1.10, 1.07, 1.02, .88, .78]), top=([-2.5, -2.38, -2.2, -1.9, .0, .28, 1.05, 1.1, 2.5], [1.02, 1.30, 1.70, 1.76, 1.78, 1.73, 1.12, 1.1, 1.0]), wb=(-1.48, 1.50), R=.385, bot=.27, rw=.70, glass=(-2.1, .28, 1.02)),
      sedan=dict(L=4.85, W=.915, belt=([-2.42, -2.25, -1, .9, 1.85, 2.3, 2.42], [.92, .99, .97, .94, .88, .76, .66]), top=([-2.42, -1.75, -1.70, -.95, -.2, .25, 1.0, 1.05, 2.42], [.92, 1.02, 1.03, 1.38, 1.44, 1.40, .97, .95, .8]), wb=(-1.38, 1.44), R=.335, bot=.21, rw=.60, glass=(-1.6, .2, .98)),
      van=dict(L=5.4, W=1.0, belt=([-2.7, -2.5, 0, 1.3, 2.3, 2.6, 2.7], [1.15, 1.16, 1.16, 1.15, 1.05, .92, .8]), top=([-2.7, -2.64, -2.5, 0, 1.0, 1.25, 1.95, 2.0, 2.7], [1.3, 2.05, 2.14, 2.16, 2.14, 2.08, 1.22, 1.2, 1.05]), wb=(-1.65, 1.75), R=.35, bot=.26, rw=.82, glass=(1.0, 1.2, 1.9)))[tipo]
    L, W, R, yb = S['L'], S['W'], S['R'], S['bot']; zb, zt, rw = cr(*S['belt']), cr(*S['top']), S['rw']; gz0, gz1, gz2 = S['glass']; police = tipo == 'suv'; h = L / 2
    zs = np.unique(np.round(np.r_[np.linspace(-h, h, 24 if LB else 74), gz0, gz1, gz2, -h + .01, h - .01, [w + R * 1.14 * math.cos(t) for w in S['wb'] for t in np.linspace(0, np.pi, 7 if LB else 17)]], 4)); zs = zs[np.r_[True, np.diff(zs) > (.05 if LB else .006)]]
    wid = lambda z: W * (1 - .16 * max(0, (abs(z) - h + .55) / .55)**2.2) ; P = []; K = 0
    for z in zs:
        b, t, w = float(zb(z)), float(zt(z)), wid(z); t = max(t, b + .012); f = min(1, (t - b) / .55); rwz = w - .07 - (w - .07 - rw * (1 - .05 * max(0, z))) * f; crown = .035; lo = yb + .10 * max(0, (abs(z) - h + .5) / .5)**2
        sec = [(0, lo), (w * .8, lo), (w * .965, lo + .035), (w * .985, lo + .10), (w * 1.0, lo + (b - lo) * .42), (w * 1.0, lo + (b - lo) * .62), (w * .992, lo + (b - lo) * .8), (w * .982, b - .045), (w * .962, b - .010), (w * .935, b + .004)]
        for k, u in enumerate(np.linspace(0, 1, 9)): sec.append((w * .925 + (rwz - w * .925) * u**.92, b + .006 + (t - .05 * f - b - .006) * u))
        for u in (.12, .3, .55, .8, 1.0): sec.append((rwz * (1 - u**1.15), t - .05 * f + (.05 * f + crown * (1 if f > .3 else .6)) * math.sin(u * np.pi / 2)))
        K = len(sec); P.append([[x, y, z] for x, y in sec])
    P = A(P); n = len(zs); cells = {'pintura': [], 'preto': [], 'vidro': [], 'plast': []}; Q = P.reshape(-1, 3).copy()
    for i, z in enumerate(zs):   # recorte das caixas de roda: encaixa vértices no arco
        for k in range(K):
            x, y, _ = P[i, k]
            for w in S['wb']:
                d = math.hypot(z - w, y - R)
                if x > W * .78 and R * 1.02 < d < R * 1.14 + .03 and y > yb: s_ = R * 1.14 / d; Q[i * K + k, 1] = R + (y - R) * s_ if abs(z - w) < R * .9 else y
    for i in range(n - 1):
        zc = (zs[i] + zs[i + 1]) / 2
        for k in range(K - 1):
            q = [i * K + k, i * K + k + 1, (i + 1) * K + k + 1, (i + 1) * K + k]; c = Q[q].mean(0)
            if 1 <= k <= 8 and any(math.hypot(zc - w, c[1] - R) < R * 1.10 for w in S['wb']) and c[0] > W * .5: continue
            slope = abs(float(zt(zs[i + 1])) - float(zt(zs[i]))) / (zs[i + 1] - zs[i]); hi = float(zt(zc)) - float(zb(zc)); side = 10 <= k <= 16 and hi > .22; roof = k >= 18
            kind = 'pintura' if k > 2 else 'plast'
            if side and tipo != 'van' and gz0 + .05 < zc < gz2 - .28 and not any(abs(zc - s) < .035 for s in ((-1.32, -.28) if tipo == 'suv' else (-1.15, -.30))): kind = 'vidro'
            if side and tipo == 'van' and .55 < zc < gz2 - .35: kind = 'vidro'
            if roof and gz1 + .02 < zc < gz2 - .02 and k >= 18: kind = 'vidro'
            if roof and zc < gz0 + .55 and slope > .35 and zc < -.8 and hi > .1: kind = 'vidro' if tipo != 'van' else 'pintura'
            cells[kind].append(q)
    prof = P.copy()
    for s in (1, -1):
        V = Q * [s, 1, 1]; 
        for kind, cs in cells.items():
            if not cs: continue
            T = A([t for a, b, c, d in cs for t in ((a, b, c), (a, c, d))]); T = T[:, ::-1] if s > 0 else T
            if kind == 'pintura':
                zc = V[T].mean(1)[:, 2]; yc = V[T].mean(1)[:, 1]; white = (zc > -1.32) & (zc < .86) & (yc < float(zb(0)) + .0) if police else np.zeros(len(T), bool)
                if white.any(): p.add(V, T[white], 'pintura', (.86, .87, .88), sharp=.8)
                p.add(V, T[~white], 'pintura', (.055, .060, .075) if police else (1, 1, 1), sharp=.8)
            elif kind == 'vidro': p.add(V - [s * .007, .004, 0], T, 'vidro', (.11, .13, .14), sharp=.7)
            else: p.add(V, T, 'plastico', BK, sharp=.7)
    # fundo, tampas dianteira/traseira
    for i, s in ((0, -1), (n - 1, 1)): ring = np.r_[P[i], P[i][::-1] * [-1, 1, 1]]; c = ring.mean(0); V = np.r_[ring, [c]]; m = len(ring); T = A([[j, (j + 1) % m, m] for j in range(m)]); T = T if s > 0 else T[:, ::-1]; p.add(V, T, 'pintura', (.055, .060, .075) if police else (1, 1, 1))
    p.add(*caixa((0, yb + .03, 0), (W * 1.5, .06, L * .93), 0), 'plastico', (.07, .07, .07))
    for w in S['wb']:
        for s in (1, -1):
            x = s * (W - .125); hide = s * (W - .30); an = np.linspace(0, np.pi, 13)   # caixa de roda
            G = A([[xx, R + math.sin(a) * R * 1.13, w + math.cos(a) * R * 1.13] for xx in (s * W * .99, hide) for a in an]); T = A([t for j in range(12) for t in ((j, j + 1, 14 + j), (j, 14 + j, 13 + j))]); p.add(G, T if s < 0 else T[:, ::-1], 'plastico', (.06, .06, .06)); p.add(G, T if s > 0 else T[:, ::-1], 'plastico', (.06, .06, .06)); G2 = np.r_[[[hide, R * .4, w]], G[13:]]; T = A([[0, j, j + 1] for j in range(1, 13)]); p.add(G2, T, 'plastico', (.05, .05, .05)); p.add(G2, T[:, ::-1], 'plastico', (.05, .05, .05))
            G = A([[s * (W * 1.0 + .012 - .0 * abs(math.cos(a))), R + math.sin(a) * rr, w + math.cos(a) * rr] for rr in (R * 1.12, R * 1.20) for a in np.linspace(-.25, np.pi + .25, 17)]); T = A([t for j in range(16) for t in ((j, j + 1, 18 + j), (j, 18 + j, 17 + j))]); p.add(G, T if s > 0 else T[:, ::-1], 'plastico', BK)
            roda(p, (x, R, w), R, s, police)
    # detalhes: para-choques, grade, faróis, lanternas, placa, retrovisores, maçanetas, frisos
    fz = h; by = yb + .14
    for s, zc in ((1, h - .10), (-1, -h + .10)):
        pts = [[math.sin(t) * (W * .97), by + .12, zc + s * (.14 * math.cos(t)**.5 if math.cos(t) > 0 else 0)] for t in np.linspace(-1.5, 1.5, 15)]; V, T = tubo(pts, .135, 8, flat=1.); V[:, 1] = by + .12 + (V[:, 1] - by - .12) * .85; p.add(V, T, 'plastico', (.20, .20, .21) if police else (.30, .30, .31))
    gy = .74 if tipo == 'suv' else .60 if tipo == 'sedan' else .78; p.add(*caixa((0, gy, h + .005), (W * 1.02, .17, .05), .012, 2), 'plastico', (.07, .07, .07)); [p.add(*caixa((0, gy - .06 + k * .03, h + .03), (W * .98, .009, .02), .002), 'cromo', (.35, .35, .36)) for k in range(5)]
    for s in (1, -1):
        p.add(*caixa((s * W * .735, gy + .01, h - .035), (.30, .125, .10), .03, 2, [[math.cos(s * .32), 0, math.sin(s * .32)], [0, 1, 0], [-math.sin(s * .32), 0, math.cos(s * .32)]]), 'vidro', (.72, .74, .76)); p.add(*rev([(-.02, .045), (.0, .05), (.002, .0001)], 14, (s * W * .68, gy + .01, h + .004)), 'cromo', (.9, .9, .9))
        ty = {'suv': .98, 'sedan': .84, 'van': 1.0}[tipo]; p.add(*caixa((s * W * .82, ty, -h + .03), (.16, .22 if tipo != 'sedan' else .13, .09), .02, 2), 'vidro', (.42, .05, .04)); p.add(*caixa((s * W * .82, ty - .15, -h + .03), (.15, .06, .08), .015, 2), 'vidro', (.7, .68, .62))
        mz = gz2 - .32; my = float(zb(mz)) + .09; p.add(*caixa((s * (W + .09), my, mz), (.15, .13, .09), .03, 2), 'pintura' if not police else 'plastico', (1, 1, 1) if not police else BK); p.add(*caixa((s * (W + .09), my, mz - .046), (.12, .10, .004), 0), 'cromo', (.8, .8, .8)); p.add(*caixa((s * (W + .0), my - .05, mz), (.10, .03, .05), .008), 'plastico', BK)
        doors = {'suv': (-1.32, -.30, .86), 'sedan': (-1.15, -.30, .84), 'van': (.30, .30, 1.42)}[tipo]
        for z0 in doors:
            i = np.argmin(abs(zs - z0)); ln = [P[i, k] * [s, 1, 1] + [s * .002, 0, 0] for k in range(3, 10)]; V, T = tubo(ln, .0045, 4); p.add(V, T, 'plastico', (.03, .03, .03))
        for z0 in ([-.62, .42] if tipo != 'van' else [.52]): hy = float(zb(z0)) - .11; p.add(*caixa((s * (W + .012), hy, z0), (.03, .026, .15), .010, 2), 'pintura' if not police else 'plastico', (1, 1, 1) if not police else BK)
        zz = np.linspace(-h + .55, h - .75, 12); V, T = tubo([[s * (wid(z) + .003), float(zb(z)) - .33, z] for z in zz], .010, 5, flat=.5); p.add(V, T, 'plastico', BK)
    for s in (1, -1): pz = s * (h + .075); V, T = quad([-.26 * s, by + .06, pz], [.26 * s, by + .06, pz], [.26 * s, by + .19, pz], [-.26 * s, by + .19, pz]); p.add(V, T, 'placas', (1, 1, 1), cel(12)[[0, 1, 2, 3]])
    for z0, dx in ((gz2 - .02, .32), (gz2 - .02, -.28)): yy = float(zt(z0)) + .02; V, T = tubo([(dx, yy, z0 + .02), (dx - .25, yy + .11, z0 - .15), (dx - .5, yy + .15, z0 - .20)], .007, 5); p.add(V, T, 'plastico', (.05, .05, .05))
    info = dict(L=L, W=W * 2, H=float(zt(0)) + .04, rodas=R)
    if police:
        top = float(zt(-.35)) + .035; p.add(*caixa((0, top + .035, -.35), (1.24, .05, .26), .012, 2), 'plastico', (.10, .10, .11)); [p.add(*caixa((s * .48, top + .005, -.35), (.06, .05, .2), .006), 'plastico', BK) for s in (1, -1)]
        luz = []
        for k in range(8): x = -.545 + k * .1557; c = (.02, .10, 1) if k < 4 else (1, .03, .02); p.add(*caixa((x, top + .088, -.35), (.148, .062, .25), .014, 2), 'luz', c)
        p.add(*caixa((0, top + .124, -.35), (1.22, .012, .24), .005), 'plastico', (.12, .12, .13)); info['giro'] = [[-.35, top + .09, -.35], [.35, top + .09, -.35]]
        for x in (-.40, .40): p.add(*tubo([(x, yb + .02, h + .17), (x, .55, h + .21), (x, .98, h + .17), (x, 1.02, h + .08)], .028, 8), 'metal_pint', (.16, .16, .16))
        for y in (.48, .68, .88): p.add(*tubo([(-.62 if y < .8 else -.4, y, h + (.12 if y < .8 else .2)), (-.40, y, h + .20), (.40, y, h + .20), (.62 if y < .8 else .4, y, h + (.12 if y < .8 else .2))], .022, 8), 'metal_pint', (.16, .16, .16))
        for s in (1, -1):
            y0, y1 = .58, .90; z0, z1 = -1.0, .60; a, b = (z1, z0) if s > 0 else (z0, z1); V, T = quad([s * (W + .006), y0, a], [s * (W + .006), y0, b], [s * (W + .004), y1, b], [s * (W + .004), y1, a]); p.add(V, T, 'placas', (1, 1, 1), cel(8, 2, 1)[[0, 1, 2, 3]])
            p.add(*tubo([(s * (W - .02), 1.16, .95), (s * (W + .05), 1.24, .97)], .012, 6), 'cromo', (.5, .5, .5)); p.add(*rev([(-.07, .045), (.05, .062), (.055, .055), (.05, .001)], 14, (s * (W + .06), 1.27, .97)), 'cromo', (.6, .6, .6))
        p.add(*tubo([(.3, top, -1.6), (.3, top + .55, -1.72)], .004, 4), 'plastico', BK); p.add(*tubo([(-.3, top, -1.7), (-.3, top + .28, -1.74)], .006, 4), 'plastico', BK)
    return p.done(), info
def roda(p, c, R, s, aco):
    f = lambda L: [(z * s, r) for z, r in L]; P, T = rev([(-.115, R * .66), (-.118, R * .90), (-.10, R * .975), (-.07, R), (.07, R), (.10, R * .975), (.118, R * .90), (.115, R * .66)] if not LB else [(-.115, R * .66), (-.11, R * .95), (.11, R * .95), (.115, R * .66)], 12 if LB else 28, ax='x', cap=False); P[:, 0] *= 1; p.add(P + c, T, 'borracha', (.62, .62, .62), sharp=.5)
    for k in range(0 if LB else 28): a = (k + .5) * 2 * np.pi / 28; Rm = A([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]]); P, T = caixa((0, R * 1.0, 0), (.16, .007, R * .13), 0); p.add(P @ Rm.T + c, T, 'borracha', (.5, .5, .5))
    x = s * .095
    if LB: P, T = rev([(0, R * .67), (.0, .0001)], 12, cap=False); P = P[:, [2, 1, 0]]; p.add(P + A(c) + [x, 0, 0], T if s < 0 else T[:, ::-1], 'metal', (.3, .3, .3)); p.add(P + A(c) + [x, 0, 0], T if s > 0 else T[:, ::-1], 'metal', (.3, .3, .3)); return
    P, T = rev([(0, R * .67), (s * .012, R * .69), (s * .012, R * .64), (-s * .05, R * .60)], 24, ax='z', cap=False); P = P[:, [2, 1, 0]]; p.add(P + A(c) + [x, 0, 0], T if s < 0 else T[:, ::-1], 'metal', (.55, .55, .56) if aco else (.9, .9, .9)); p.add(P + A(c) + [x, 0, 0], T if s > 0 else T[:, ::-1], 'metal', (.55, .55, .56) if aco else (.9, .9, .9))
    for k in range(0 if LB else 5 if not aco else 8):
        a = k * 2 * np.pi / (5 if not aco else 8); Rm = A([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]]); P, T = caixa((x - s * .03, R * .36, 0), (.03, R * .58, R * (.20 if not aco else .17)), .008); p.add(P @ Rm.T + c, T, 'metal', (.6, .6, .61) if aco else (.92, .92, .92))
    P, T = rev([(-.02, R * .24), (.02, R * .22), (.035, R * .14), (.036, .0001)], 16, cap=False); P = P[:, [2, 1, 0]] * [s, 1, 1]; p.add(P + A(c) + [x - s * .01, 0, 0], T if s < 0 else T[:, ::-1], 'metal', (.5, .5, .5)); p.add(P + A(c) + [x - s * .01, 0, 0], T if s > 0 else T[:, ::-1], 'metal', (.5, .5, .5)); P, T = rev([(-.03, R * .6), (-.03, .0001)], 18, cap=False); P = P[:, [2, 1, 0]]; p.add(P * [s, 1, 1] + c, T, 'plastico', (.05, .05, .05)); p.add(P * [s, 1, 1] + c, T[:, ::-1], 'plastico', (.05, .05, .05))
MOV = [['shelf.steel-frame', 'light.pendant-industrial', 'chair.shell-stacking', 'sofa.two-seat'], ['stool.bar-metal', 'bench.painted', 'chair.dining', 'table.side-low'], ['planter.box-long', 'cabinet.wood-modern', 'table.coffee-industrial', None]]
NM = {'shelf.steel-frame': 'estante', 'light.pendant-industrial': 'pendente', 'chair.shell-stacking': 'cadeira', 'sofa.two-seat': 'sofa', 'stool.bar-metal': 'banqueta', 'bench.painted': 'banco', 'chair.dining': 'cadeira2', 'table.side-low': 'mesinha', 'planter.box-long': 'jardineira', 'cabinet.wood-modern': 'armario', 'table.coffee-industrial': 'mesaC'}
def moveis(src):
    out = {}
    for li, L in enumerate(MOV):
        C = Image.new('RGB', (1024, 1024), (90, 90, 90)); B = Image.new('RGB', (1024, 1024), (128, 128, 180))
        for k, m in enumerate(L):
            if not m: continue
            x, y = k % 2 * 512, k // 2 * 512; c = np.asarray(Image.open(f'{src}/{m}_c.png').convert('RGB'), np.float32); nz = np.random.default_rng(k).random((9, 9)); nz = np.asarray(Image.fromarray((nz * 255).astype(np.uint8)).resize((512, 512), Image.BICUBIC), np.float32)[..., None] / 255; C.paste(Image.fromarray(np.clip(c * (.55 + .4 * nz), 0, 255).astype(np.uint8)), (x, y)); n = np.asarray(Image.open(f'{src}/{m}_n.png').convert('RGB')).copy(); r = f'{src}/{m}_r.png'; n[..., 2] = np.clip(np.asarray(Image.open(r).convert('RGB'))[..., 1].astype(int) + 25, 0, 255) if os.path.exists(r) else 190; B.paste(Image.fromarray(n), (x, y))
            d = json.load(open(f'{src}/{m}.json')); P, U, T, o = [], [], [], 0
            for q in d: a = A(q['p']).reshape(-1, 3); P.append(a); U.append(A(q['u']).reshape(-1, 2)); T.append(A(q['i']).reshape(-1, 3) + o); o += len(a)
            P, U, T = map(np.concatenate, (P, U, T)); me = bpy.data.meshes.new('m'); me.from_pydata(P.tolist(), [], T.tolist()); l = me.uv_layers.new(); l.data.foreach_set('uv', U[T.reshape(-1)].astype(np.float32).ravel()); ob = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(ob); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4); bm.to_mesh(me); bm.free(); md = ob.modifiers.new('d', 'DECIMATE'); md.ratio = min(1, {'cabinet.wood-modern': 900, 'light.pendant-industrial': 900, 'sofa.two-seat': 1700, 'planter.box-long': 1100}.get(m, 1500) / len(T)); m2 = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); m2.calc_loop_triangles(); V = A([v.co[:] for v in m2.vertices]); LT = A([t.loops[:] for t in m2.loop_triangles]); LV = A([q.vertex_index for q in m2.loops]); LU = A([q.uv[:] for q in m2.uv_layers[0].data])
            uv = ((LU[LT.reshape(-1)] % 1.0001) * .996 + .002) * .5 + [x / 1024, y / 1024]; pt = Parte(); pt.add(V, LV[LT], 'movel' + 'ABC'[li], (1, 1, 1), uv, sharp=.55); out[NM[m]] = pt.done(); bpy.data.objects.remove(ob)
        for s, d in ((1024, 'hi'), (512, 'lo')): C.resize((s, s), Image.LANCZOS).save(AQ + f'/../assets/tex/{d}/movel{"ABC"[li]}_c.webp', quality=82, method=6); B.resize((s, s), Image.LANCZOS).save(AQ + f'/../assets/tex/{d}/movel{"ABC"[li]}_n.webp', quality=82, method=6)
    return out
if __name__ == '__main__':
    M = moveis(sys.argv[1]); meta = {}; Arr = {}; cars = {}
    for t in ('suv', 'sedan', 'van'): LB = 1; M[{'suv': 'viatura', 'sedan': 'sedan', 'van': 'furgao'}[t] + 'L'] = carro(t)[0]; LB = 0; cars[t], inf = carro(t); M[{'suv': 'viatura', 'sedan': 'sedan', 'van': 'furgao'}[t]] = cars[t]; meta[{'suv': 'viatura', 'sedan': 'sedan', 'van': 'furgao'}[t]] = inf
    for k, p in M.items(): mn, mx = p[0].min(0), p[0].max(0); meta.setdefault(k, {}).update(min=mn.round(3).tolist(), max=mx.round(3).tolist()); Arr.update(arrays(k, p, np.ones(len(p[0])))); print(k, len(p[0]), len(p[4]), (mx - mn).round(2))
    salvar(AQ + '/../assets/modelos.bin', meta, Arr)
    if len(sys.argv) > 2: v = [(M['viatura'], A([0, 0, 0])), (M['sedan'], A([-2.6, 0, .6])), (M['furgao'], A([3, 0, .4]))] + [(M[k], A([-4 + i * 1.3, 0, 5.2 + (i % 2)])) for i, k in enumerate(NM.values())]; previa(v, sys.argv[2], (4.6, 2.3, 11.5), (-.1, .6, 1.5), 34, (1700, 900))
