"""Utilitários de modelagem por código no Blender (bmesh) + formato de vértice do uber-material."""
import bpy, bmesh, math, json, os, numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
AQ = os.path.dirname(os.path.abspath(__file__)); LAY = [l['n'] for l in json.load(open(AQ + '/../assets/tex/camadas.json'))]; MPT = {l['n']: l['m'] for l in json.load(open(AQ + '/../assets/tex/camadas.json'))}
VIRT = {'movelA': 33, 'movelB': 34, 'movelC': 35, 'casca': 36, 'pintura': 40, 'vidro': 41, 'luz': 42, 'cromo': 43, 'lisoEsc': 44}
def lay(n): return VIRT[n] if n in VIRT else LAY.index(n)
class Parte:
    def __init__(s): s.P, s.N, s.U, s.M, s.T, s.n = [], [], [], [], [], 0
    def add(s, P, T, layer, tint=(1, 1, 1), uv=None, N=None, sharp=.6, scale=None, flat=False):
        """divide vértices por quina (ângulo) e projeta uv em caixa, em metros"""
        P = np.asarray(P, float); T = np.asarray(T, int); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); ar = np.linalg.norm(f, axis=1); k = ar > 1e-12; uv = np.asarray(uv, float).reshape(-1, 3, 2)[k].reshape(-1, 2) if uv is not None and len(uv) != len(P) else uv; T, f, ar = T[k], f[k], ar[k]; fn = f / ar[:, None]
        if N is None:
            C = T.reshape(-1); key = np.round(P * 1e5).astype(np.int64); _, pid = np.unique(key, axis=0, return_inverse=True); pid = pid.ravel(); F = np.repeat(np.arange(len(T)), 3); o = np.argsort(pid[C], kind='stable'); cn = np.zeros((len(C), 3)); g = pid[C][o]; st = np.r_[0, np.nonzero(np.diff(g))[0] + 1, len(g)]
            for a, b in zip(st[:-1], st[1:]): q = F[o[a:b]]; fnq = fn[q]; w = (fnq @ fnq.T > sharp) * ar[q][None]; cn[o[a:b]] = w @ fnq
            cn /= np.maximum(np.linalg.norm(cn, axis=1, keepdims=True), 1e-9)
        else: C = T.reshape(-1); cn = np.asarray(N)[C]; F = np.repeat(np.arange(len(T)), 3)
        if uv is None:
            sc = 1 / (scale or MPT.get(layer, 1.)); ax = np.abs(fn).argmax(1)[F]; p = P[C]; u = np.where(ax[:, None] == 0, p[:, [2, 1]], np.where(ax[:, None] == 1, p[:, [0, 2]], p[:, [0, 1]])) * sc
        else: u = np.asarray(uv, float)[C] if len(uv) == len(P) else np.asarray(uv, float)
        t = np.asarray(tint, float); t = t[C] if t.ndim == 2 else np.repeat(t[None], len(C), 0)
        rows = np.round(np.c_[P[C] * 1e5, cn * 120, u * 4096, t * 255]).astype(np.int64); _, a, inv = np.unique(rows, axis=0, return_index=True, return_inverse=True)
        m = np.c_[np.full(len(a), lay(layer)), np.clip(np.round(t[a] * 255), 0, 255)].astype(np.uint8); s.P.append(P[C][a]); s.N.append(cn[a]); s.U.append(u[a]); s.M.append(m); s.T.append(inv.ravel().reshape(-1, 3) + s.n); s.n += len(a); return s
    def done(s): return [np.concatenate(x) for x in (s.P, s.N, s.U, s.M, s.T)]
def bmpt(bm):
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.verts.index_update(); P = np.array([v.co[:] for v in bm.verts]); T = np.array([[v.index for v in f.verts] for f in bm.faces]); bm.free(); return P, T
def caixa(c, s, bev=.001, seg=1, R=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); [setattr(v, 'co', Vector([v.co[i] * s[i] for i in range(3)])) for v in bm.verts]
    if bev > 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bev, min(s) * .45), segments=seg, affect='EDGES', profile=.5)
    P, T = bmpt(bm); P = P @ np.asarray(R).T if R is not None else P; return P + np.array(c), T
def perfil(pts, w, bev=.001, seg=2, x=0, taper=None):
    """perfil (z,y) extrudado em x (largura w) com chanfro"""
    bm = bmesh.new(); vs = [bm.verts.new((x - w / 2, p[1], p[0])) for p in pts]; f = bm.faces.new(vs); r = bmesh.ops.extrude_face_region(bm, geom=[f]); [setattr(v, 'co', Vector((x + w / 2, v.co.y, v.co.z))) for v in r['geom'] if isinstance(v, bmesh.types.BMVert)]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if bev > 0: e = [e for e in bm.edges if len(e.link_faces) == 2 and e.link_faces[0].normal.angle(e.link_faces[1].normal) > .45]; bmesh.ops.bevel(bm, geom=e, offset=bev, segments=seg, affect='EDGES', profile=.5, clamp_overlap=True)
    return bmpt(bm)
def rev(pts, n=16, c=(0, 0, 0), ax='z', cap=True):
    """sólido de revolução: pts = (ao longo do eixo, raio)"""
    a = np.arange(n) * 2 * np.pi / n; P = []; T = []
    for z, r in pts: P += [[math.cos(q) * r, math.sin(q) * r, z] for q in a]
    m = len(pts)
    for i in range(m - 1):
        for j in range(n): q, r, s, t = i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j; T += [[q, r, s], [q, s, t]]
    if cap:
        for i, fl in ((0, 1), (m - 1, 0)):
            if pts[i][1] > 1e-6: k = len(P); P.append([0, 0, pts[i][0]]); T += [[k, i * n + (j + 1) % n, i * n + j] if fl else [k, i * n + j, i * n + (j + 1) % n] for j in range(n)]
    P = np.array(P, float); P = P if ax == 'z' else (P[:, [0, 2, 1]] * [1, 1, -1] if ax == 'y' else P[:, [2, 1, 0]] * [1, 1, -1]); return P + np.array(c), np.array(T)
def tubo(pts, r, n=8, closed=False, flat=1.):
    pts = np.asarray(pts, float); t = np.gradient(pts, axis=0) if not closed else np.roll(pts, -1, 0) - np.roll(pts, 1, 0); t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9); G = []; a0 = None
    for p, q in zip(pts, t):
        if a0 is None: u = np.array([0, 1., 0]) if abs(q[1]) < .9 else np.array([1., 0, 0]); a0 = np.cross(q, u)
        a0 = a0 - q * (a0 @ q); a0 /= np.linalg.norm(a0) + 1e-9; b = np.cross(q, a0); G += [p + a0 * math.cos(h) * r + b * math.sin(h) * r * flat for h in np.arange(n) * 2 * np.pi / n]
    T = []; m = len(pts)
    for i in range(m if closed else m - 1):
        for j in range(n): q, rr, s, v = i * n + j, i * n + (j + 1) % n, ((i + 1) % m) * n + (j + 1) % n, ((i + 1) % m) * n + j; T += [[q, rr, s], [q, s, v]]
    if not closed: k = len(G); G += [pts[0], pts[-1]]; T += [[k, (j + 1) % n, j] for j in range(n)] + [[k + 1, (m - 1) * n + j, (m - 1) * n + (j + 1) % n] for j in range(n)]
    return np.array(G), np.array(T)
def quad(a, b, c, d): return np.array([a, b, c, d], float), np.array([[0, 1, 2], [0, 2, 3]])
UVQ = np.array([[0, 0], [1, 0], [1, 1], [0, 1.]])
def cel(i, w=1, h=1): x, y = i % 4, i // 4; e = .004; return np.array([[x + e, y + h - e], [x + w - e, y + h - e], [x + w - e, y + e], [x + e, y + e]]) / 4
def ao(parts, dist=.2, rays=40, eps=.0006):
    """oclusão por vértice sobre o conjunto"""
    r = np.random.default_rng(1); V = np.concatenate([p[0] for p in parts]); o = 0; T = []
    for p in parts: T.append(p[4] + o); o += len(p[0])
    bv = BVHTree.FromPolygons(V.tolist(), np.concatenate(T).tolist()); d = r.normal(size=(rays, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True); out = []
    for p in parts:
        a = np.zeros(len(p[0]))
        for i, (v, n) in enumerate(zip(p[0], p[1])):
            D = np.where((d @ n)[:, None] < 0, -d, d); w = D @ n; h = 0; s = Vector(v + n * eps)
            for q, k in zip(D, w): x = bv.ray_cast(s, Vector(q), dist); h += k * ((x[3] / dist)**.5 if x[0] is not None else 1)
            a[i] = h / w.sum()
        out.append(a)
    return out
def arrays(name, p, a): return {f'{name}.p': p[0].astype(np.float32).ravel(), f'{name}.n': np.c_[np.round(p[1] * 127), np.round(np.clip(a, 0, 1) * 127)].astype(np.int8).ravel(), f'{name}.u': p[2].astype(np.float32).ravel(), f'{name}.m': p[3].ravel(), f'{name}.i': p[4].astype(np.uint16 if len(p[0]) < 65536 else np.uint32).ravel()}
def previa(objs, path, cam, alvo, lente=50, res=(1600, 800), cores=None):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; cache = {}; AV = {l['n']: l['avg'] for l in json.load(open(AQ + '/../assets/tex/camadas.json'))}
    for p, off in objs:
        P, N, U, M, T = p; me = bpy.data.meshes.new('m'); Q = P + off; me.from_pydata(np.c_[Q[:, 0], -Q[:, 2], Q[:, 1]].tolist(), [], T.tolist()); uvl = me.uv_layers.new(); uu = U[T.reshape(-1)].copy(); uu[:, 1] = 1 - uu[:, 1]; uvl.data.foreach_set('uv', uu.astype(np.float32).ravel())
        ca = me.color_attributes.new(name='c', type='FLOAT_COLOR', domain='POINT'); ca.data.foreach_set('color', np.c_[(M[:, 1:] / 255.)**2.2, np.ones(len(M))].astype(np.float32).ravel()); me.update(); me.shade_smooth(); fl = M[T[:, 0], 0]; ids = np.unique(fl)
        for l in ids:
            if l not in cache:
                m = bpy.data.materials.new(str(l)); m.use_nodes = True; nt = m.node_tree; b = [n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'][0]; at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'c'; mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; nt.links.new(at.outputs[0], mx.inputs[6]); nt.links.new(mx.outputs[2], b.inputs['Base Color']); mx.inputs[7].default_value = (1, 1, 1, 1)
                if l < len(LAY): t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(AQ + f'/../assets/tex/lo/{LAY[l]}_c.webp'); nt.links.new(t.outputs[0], mx.inputs[7]); b.inputs['Roughness'].default_value = .45 if LAY[l] in ('metal', 'plastico') else .7; b.inputs['Metallic'].default_value = .8 if LAY[l] == 'metal' else 0
                elif l in (33, 34, 35) and os.path.exists(AQ + f'/../assets/tex/lo/movel{"ABC"[l-33]}_c.webp'): t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(AQ + f'/../assets/tex/lo/movel{"ABC"[l-33]}_c.webp'); nt.links.new(t.outputs[0], mx.inputs[7])
                else: b.inputs['Roughness'].default_value = {40: .18, 41: .05, 42: .3, 43: .12}.get(l, .4); b.inputs['Metallic'].default_value = 1. if l == 43 else 0
                cache[l] = m
            me.materials.append(cache[l])
        me.polygons.foreach_set('material_index', np.searchsorted(ids, fl).astype(np.int32)); sc.collection.objects.link(bpy.data.objects.new('o', me))
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.75, .82, .9, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7; L = bpy.data.lights.new('s', 'SUN'); L.energy = 2.5; L.angle = .3; o = bpy.data.objects.new('s', L); o.rotation_euler = (.7, .3, .6); sc.collection.objects.link(o)
    c = bpy.data.cameras.new('c'); c.lens = lente; c.clip_start = .01; o = bpy.data.objects.new('c', c); f = lambda v: Vector((v[0], -v[2], v[1])); o.location = f(cam); o.rotation_euler = (f(alvo) - f(cam)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o); sc.camera = o; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x, sc.render.resolution_y = res; sc.render.filepath = path; bpy.ops.render.render(write_still=True)
