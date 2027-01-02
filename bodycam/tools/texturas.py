"""Gera as camadas de textura (cor sRGB + normal.xy/rugosidade) usadas pelo uber-material.
Fontes: Poly Haven e ambientCG (CC0). Uso: python texturas.py <pasta Textures> <saida> """
import sys, os, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy.spatial import cKDTree
from scipy import ndimage as ndi
from concurrent.futures import ProcessPoolExecutor
SRC, OUT = sys.argv[1], sys.argv[2]
N = 1024
def lerp(a, b, t):
    if np.ndim(a) == 3 and np.ndim(t) == 2: t = t[..., None]
    if np.ndim(b) == 3 and np.ndim(t) == 2: t = t[..., None]
    return a * (1 - t) + b * t
def sm(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def fbm(seed, beta=2.2, lo=1, n=N, ax=1.0, az=1.0):
    """ruído tileável por síntese espectral, normalizado 0..1"""
    r = np.random.default_rng(seed); f = np.fft.fft2(r.normal(size=(n, n)))
    fy = np.fft.fftfreq(n)[:, None] * n * az; fx = np.fft.fftfreq(n)[None] * n * ax
    k = np.sqrt(fx**2 + fy**2); a = np.where(k < lo, 0, 1 / np.maximum(k, 1e-6)**(beta / 2 + .5 * (beta > 0)))
    v = np.real(np.fft.ifft2(f * a)); lo_, hi = np.percentile(v, [.5, 99.5]); return np.clip((v - lo_) / (hi - lo_), 0, 1)
def voro(seed, cells, warp=.02, n=N):
    """distância à borda de células de Voronoi tileáveis (0 na rachadura) + id"""
    r = np.random.default_rng(seed); p = r.random((cells, 2)); off = np.array([[i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)])
    P = (p[None] + off[:, None]).reshape(-1, 2); y, x = np.mgrid[0:n, 0:n] / n
    x = x + (fbm(seed + 1, 2.4, 2, n) - .5) * warp + (fbm(seed + 3, 1.6, 12, n) - .5) * warp * .35; y = y + (fbm(seed + 2, 2.4, 2, n) - .5) * warp + (fbm(seed + 4, 1.6, 12, n) - .5) * warp * .35
    d, i = cKDTree(P).query(np.stack([x, y], -1).reshape(-1, 2), k=2); return (d[:, 1] - d[:, 0]).reshape(n, n), (i[:, 0] % cells).reshape(n, n)
def nrm(h, s=1.0):
    """altura -> normal xy (OpenGL)"""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s
    return np.stack([-dx, dy], -1)
def load(d, n=N):
    p = None
    for s in ('PolyHaven', 'ambientCG'):
        if os.path.isdir(f'{SRC}/{s}/{d}'): p = f'{SRC}/{s}/{d}'
    L = os.listdir(p); g = lambda *k: next((f'{p}/{f}' for f in L if any(q in f for q in k) and not f.endswith('.meta')), None)
    im = lambda f, m='RGB': np.asarray(Image.open(f).convert(m).resize((n, n), Image.LANCZOS), np.float32) / 255
    c = im(g('_diff_', 'Color')); nn = im(g('nor_gl', 'NormalGL'))[..., :2] * 2 - 1; m = g('wet_Metallic') and g(d + '_MetallicSmoothness') or g('MetallicSmoothness', 'mask_1k')
    R = 1 - np.asarray(Image.open(m).convert('RGBA').resize((n, n)), np.float32)[..., 3] / 255 if m else np.full((n, n), .8, np.float32)
    ao = g('_ao_', 'AmbientOcclusion'); 
    if ao: c = c * (.35 + .65 * im(ao, 'L'))[..., None]
    return c, nn, R
def gray(c): return (c @ np.array([.3, .59, .11]))[..., None]
def sat(c, s): return gray(c) * (1 - s) + c * s
def rgb(*v): return np.array(v, np.float32)
def rep(a, k): return np.tile(a, (k, k) + (1,) * (a.ndim - 2))[:: k, :: k] if False else np.tile(np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((N // k, N // k), Image.LANCZOS), np.float32) / 255, (k, k) + (1,) * (a.ndim - 2))
def tile(t, k):
    c, n, r = t; n2 = rep(np.dstack([n * .5 + .5, n[..., :1] * 0 + .5]), k)[..., :2] * 2 - 1; return rep(c, k), n2, rep(r, k)
def rust_col(seed):
    a = fbm(seed, 1.8, 2); b = fbm(seed + 9, 1.1, 20); c = lerp(rgb(.16, .075, .045) + np.zeros((N, N, 3)), rgb(.38, .18, .08), sm(.3, .8, a)); c = lerp(c, rgb(.52, .29, .13), sm(.55, .95, b) * .7); return c * (.75 + .5 * fbm(seed + 5, .8, 60))[..., None], nrm(b * .5 + fbm(seed + 5, .8, 60) * .5, 3.)
def cracks(seed, cells, w=.004, warp=.06, keep=.55):
    d, _ = voro(seed, cells, warp); m = sm(.45, .62, fbm(seed + 7, 2.2, 1)) if keep < 1 else 1; l = 1 - sm(0, w, d); return l * (m if keep < 1 else 1)

def asfalto():
    c, n, r = load('clean_asphalt'); g = fbm(1, .5, 90); ag = fbm(2, .3, 180)
    c = c * (.72 + .6 * g[..., None]); c = c + (ag > .86)[..., None] * .07; c = lerp(c, c * 1.28 + .015, sm(.4, .7, fbm(3, 2.4, 1)) * .8)
    cr = np.maximum(cracks(10, 9, .0035, .08), cracks(20, 60, .003, .05) * sm(.62, .8, fbm(22, 2.4, 1)))
    p = sm(.66, .675, fbm(31, 3., 1)); c = lerp(c, c * .6, p * .7); h = g * .5 + ag * .4 - cr * 4 - p * .3
    c = c * (1 - .72 * cr[..., None]); return c, nrm(ndi.gaussian_filter(h, .6, mode='wrap'), 2.2), np.clip(.9 - p * .08 - .05 * g, 0, 1)
def calcada():
    c, n, r = load('Concrete034'); y, x = np.mgrid[0:N, 0:N] / N; j = np.minimum(np.minimum(x % .5, .5 - x % .5), np.minimum(y % .5, .5 - y % .5)); jt = 1 - sm(.003, .008, j)
    id_ = (x // .5 + 2 * (y // .5)).astype(int); c = c * np.array([.62, .7, .58, .66])[id_][..., None] * rgb(1, .98, .93); st = fbm(41, 2., 1); c = c * (.6 + .5 * st)[..., None]
    sp = fbm(42, .5, 80); c *= (.85 + .3 * sp)[..., None]; cr = cracks(43, 7, .0035, .07); h = -jt * 6 - cr * 3 + sp * .5; c = lerp(c, rgb(.13, .13, .1), np.clip(jt * .8 + cr * .7, 0, 1))
    moss = jt * sm(.5, .7, fbm(44, 2., 2)); c = lerp(c, rgb(.14, .17, .07), moss * .8); return c, n * .6 + nrm(ndi.gaussian_filter(h, .8, mode='wrap'), 1.8), .88 - .1 * st
def piso_fab():
    c, n, r = load('Concrete008'); a = fbm(51, 2.3, 1); b = fbm(52, 2., 2); c = sat(c, .6) * rgb(.74, .72, .68); c = c * (.5 + .65 * a)[..., None]; oil = sm(.68, .85, b); c = lerp(c, c * rgb(.35, .32, .3), oil * .85)
    y = fbm(53, .7, 70); cr = cracks(54, 8, .003, .07); c = c * (.86 + .28 * y)[..., None] * (1 - .7 * cr)[..., None]; dust = sm(.45, .8, fbm(55, 1.8, 2)); c = lerp(c, rgb(.40, .36, .30), dust * .3)
    return c, n * .8 + nrm(y * .4 - ndi.gaussian_filter(cr, .7, mode='wrap') * 3, 1.5), np.clip(.82 - oil * .38 - .12 * a + dust * .1, .25, 1)
def concreto():
    c, n, r = load('plaster_grey_04'); c2, n2, r2 = load('Concrete028'); c = sat(c, .55) * 1.05; a = fbm(61, 2.2, 1); s = fbm(62, 1.7, 2, ax=.6, az=6); c = c * (.66 + .5 * s)[..., None]; c = lerp(c, c * gray(c2) * 2.4, .55)
    y, x = np.mgrid[0:N, 0:N] / N; j = (1 - sm(.001, .004, np.abs((y * 2 + .002) % 1 - .002))) ; holes = np.zeros((N, N))
    for hx in (.125, .375, .625, .875):
        for hy in (.12, .38, .62, .88): holes = np.maximum(holes, 1 - sm(.006, .009, np.hypot(x - hx, y - hy)))
    cr = cracks(64, 6, .003, .09); c = c * (1 - .45 * j - .0)[..., None] * (1 - .7 * holes)[..., None] * (1 - .75 * cr)[..., None]
    return c, n * .8 + n2 * .5 + nrm(-j * 2 - holes * 4 - cr * 3, 1.5), np.clip(r * .5 + .45, 0, 1)
def reboco():
    c, n, r = load('PaintedPlaster004'); g = gray(c); c = np.repeat((g / g.mean()) * .72, 3, 2) * rgb(1, .985, .95); b = fbm(71, 1.9, 2); c *= (.84 + .2 * b)[..., None]; s = fbm(72, 1.6, 2, ax=.5, az=7); c = lerp(c, c * rgb(.78, .72, .6), sm(.55, .95, s) * .8)
    f = fbm(73, 1.9, 3); pe = sm(.735, .75, f); edge = sm(.70, .735, f) * (1 - pe); cc, cn, cr_ = load('Concrete034'); under = cc * rgb(.56, .52, .46) * (.7 + .5 * fbm(74, 1.2, 20))[..., None]; c = lerp(c, under, pe); c = lerp(c, c * 1.12, edge)
    k = cracks(75, 9, .0028, .1); mi = cracks(76, 90, .0022, .05) * sm(.6, .75, fbm(77, 2.2, 1)); k = np.maximum(k, mi * .8); c = c * (1 - .62 * k)[..., None]; h = -pe * 5 + edge * 1.5 - k * 3
    return c, n * .7 + nrm(ndi.gaussian_filter(h, .8, mode='wrap'), 1.6), np.clip(.78 + pe * .15 - (1 - pe) * .12 * b, 0, 1)
def tijolo(d, tint, s, seed):
    c, n, r = load(d); c = sat(c, s) * tint; a = fbm(seed, 2., 1); st = fbm(seed + 1, 1.6, 2, ax=.5, az=6); c = c * (.55 + .55 * a)[..., None]; c = lerp(c, c * .45, sm(.55, .95, st) * .75); ef = sm(.66, .9, fbm(seed + 2, 1.7, 3)); c = lerp(c, rgb(.55, .53, .5), ef * .35)
    sp = fbm(seed + 3, .6, 60); return c * (.82 + .36 * sp)[..., None], n + nrm(sp, 1.), np.clip(r * .4 + .55, 0, 1)
def azulejo():
    c, n, r = tile(load('Tiles132A'), 1); g = gray(c); g = g / g.mean(); c = np.repeat(np.clip(g, 0, 1.15) ** .5 * .74, 3, 2) * rgb(.97, 1, .98); dirt = fbm(91, 2., 1); gro = sm(.0, .3, np.linalg.norm(n, axis=-1)); c = lerp(c, rgb(.25, .22, .16), np.clip(gro * .55 + sm(.6, .9, dirt) * .4, 0, .85))
    k = cracks(92, 14, .0022, .04); c *= (1 - .6 * k)[..., None]; return c, n, np.clip(.22 + .5 * sm(.35, .9, dirt) + gro * .4, 0, 1)
def simples(d, tint=(1, 1, 1), s=1., seed=0, mul=.35, rb=0., rs=1., k=1, ns=1., gr=None):
    def f():
        c, n, r = tile(load(d), k) if k > 1 else load(d); a = fbm(seed + 900, 2., 1); c = sat(c, s) * rgb(*tint) * (1 - mul + mul * 1.3 * a)[..., None]
        if gr: q = sm(.55, .9, fbm(seed + 901, 1.7, 2)); c = lerp(c, rgb(*gr), q * .55); r = r * (1 - q * .2) + q * .2
        sp = fbm(seed + 902, .6, 80); c = c * (.92 + .16 * sp)[..., None]; return c, n * ns, np.clip(r * rs + rb, .05, 1)
    return f
def forro():
    c, n, r = load('OfficeCeiling001'); y, x = np.mgrid[0:N, 0:N] / N; c = c * rgb(.78, .76, .7); s = fbm(101, 2.2, 1); ring = np.exp(-((s - .70) / .012)**2); st = sm(.70, .78, s); c = lerp(c, c * rgb(.78, .67, .48), st * .7); c = lerp(c, rgb(.25, .17, .09), ring * .35); sp = fbm(102, .2, 120); return c * (.9 + .2 * sp)[..., None] * (1 - .25 * (sp > .93))[..., None], n, np.clip(r, .7, 1)
def metalpint():
    c, n, r = load('Metal041A'); g = gray(c); c = np.repeat(g / g.mean() * .7, 3, 2); f = np.maximum(fbm(111, 1.5, 4), fbm(112, 1.3, 9) * .93); ch = sm(.83, .845, f); rc, rn = rust_col(113); scr = np.zeros((N, N)); rr = np.random.default_rng(5); im = Image.new('L', (N, N)); d = ImageDraw.Draw(im)
    for _ in range(90): x, y = rr.random(2) * N; a = rr.random() * 6.28; l = rr.random()**2 * 160; d.line([x, y, x + np.cos(a) * l, y + np.sin(a) * l], fill=int(60 + rr.random() * 150))
    scr = np.asarray(im, np.float32) / 255; c = c * (.84 + .22 * fbm(114, 1.8, 2))[..., None]; halo = sm(.74, .84, f) * (1 - ch); c = lerp(c, c * rgb(.7, .5, .33), halo * .8); c = lerp(c, rc, ch); c = lerp(c, rgb(.5, .5, .5), scr * .5)
    return c, n * .6 + lerp(nrm(-ch * 2., 1.4), rn, ch), np.clip(.46 + .45 * ch + .15 * halo - scr * .1, .2, 1)
def ferrugem():
    c, n = rust_col(121); m = sm(.62, .8, fbm(122, 2., 2)); c = lerp(c, rgb(.20, .19, .18), m * .6); return c, n, np.clip(.9 - m * .25, 0, 1)
def ondulada():
    y, x = np.mgrid[0:N, 0:N] / N; w = x * 20 * 2 * np.pi; h = np.cos(w); c0, n0, _ = load('Metal032'); g = gray(c0); c = np.repeat(g / g.mean() * .5, 3, 2) * rgb(.96, 1, 1.02); a = fbm(131, 1.8, 2); st = fbm(132, 1.4, 2, ax=.35, az=9); ru = np.clip(sm(.5, .8, st) * .8 + sm(.66, .8, a), 0, 1); rc, rn = rust_col(133); c = lerp(c, rc, ru)
    seam = 1 - sm(.0015, .005, np.abs((y * 1 + .5) % 1 - .5)); c *= (.68 + .32 * (h * .5 + .5))[..., None] * (1 - .6 * seam)[..., None]; n = np.stack([np.sin(w) * .75, 0 * w], -1) + rn * ru[..., None] * .5; return c, n, np.clip(.42 + ru * .48, 0, 1)
def siding():
    c, n, r = load('PaintedWood009C'); y, x = np.mgrid[0:N, 0:N] / N; k = 12; t = (y * k) % 1; g = gray(c); c = np.repeat(g / g.mean() * .66, 3, 2); sh = 1 - sm(0., .16, t); c = c * (1 - .55 * sh)[..., None]; f = fbm(141, 1.5, 3, ax=3, az=.5); pe = sm(.68, .70, f); c = lerp(c, load('PaintedWood009C')[0] * rgb(.5, .45, .4), pe); d = fbm(142, 1.8, 1); c *= (.68 + .4 * d)[..., None]
    return c, n * .7 + np.stack([0 * t, -.25 - 1.6 * (t < .05)], -1) * 1. + nrm(-pe * 2, 1.2), np.clip(.7 + .2 * pe, 0, 1)
def telha():
    y, x = np.mgrid[0:N, 0:N] / N; k = 12; row = np.floor(y * k); t = (y * k) % 1; off = (row * 37 % 7) / 7; cells = 9; u = (x * cells + off) % 1; id_ = (np.floor((x * cells + off) % cells) * 13 + row * 7).astype(int) % 97; rr = np.random.default_rng(3).random(97); gap = (1 - sm(.0, .03, np.minimum(u, 1 - u))); c = (rgb(.17, .165, .17) + 0 * x[..., None]) * (.6 + .8 * rr[id_])[..., None]; sp = fbm(151, .2, 120); c *= (.55 + .9 * sp)[..., None]; sh = 1 - sm(0, .14, t); c *= (1 - .6 * np.maximum(sh, gap * .9))[..., None]; m = sm(.6, .85, fbm(152, 1.8, 2)); c = lerp(c, rgb(.13, .16, .07), m * .6)
    return c, nrm(sp * .8 - gap * 2, 1.6) + np.stack([0 * t, -.2 - 1.2 * (t < .06)], -1), np.full((N, N), .92)
def manta():
    c, n, r = load('rocky_trail'); g = gray(c); c = np.repeat(g, 3, 2) * rgb(.62, .61, .6); a = fbm(161, 2.2, 1); c = lerp(c, rgb(.10, .10, .105), sm(.35, .6, a) * .7); return c * (.7 + .5 * fbm(162, 1.5, 4))[..., None], n * .7, np.clip(r, .6, 1)
def grama():
    c, n, r = load('leafy_grass'); c2, n2, r2 = load('brown_mud_leaves_01'); m = sm(.45, .62, fbm(171, 1.8, 2)); c = sat(c, .72) * rgb(.60, .66, .5); c2 = sat(c2, .55) * rgb(.5, .5, .48); return lerp(c, c2, m * .85), lerp(n, n2, m), np.clip(lerp(r, r2, m), .5, 1)
def terra():
    c, n, r = load('brown_mud_leaves_01'); c = sat(c, .5) * rgb(.62, .6, .56); w = sm(.55, .8, fbm(181, 2., 1)); return lerp(c, c * .55, w), n, np.clip(r - w * .35, .2, 1)
def papelao():
    y, x = np.mgrid[0:N, 0:N] / N; a = fbm(191, 1.8, 2); f = fbm(192, .7, 30, ax=.3, az=3); c = (rgb(.47, .34, .21) + 0 * x[..., None]) * (.75 + .3 * a + .14 * f)[..., None]; s = sm(.7, .74, fbm(193, 2.3, 1)); c = lerp(c, c * .62, s * .8); cor = np.cos(x * 90 * 2 * np.pi) * .05; return c, nrm(f * .4, 1.) + np.stack([cor, 0 * x], -1), np.full((N, N), .93)
def carpete():
    c, n, r = tile(load('Carpet011'), 2); g = gray(c); c = np.repeat(g / g.mean() * .2, 3, 2) * rgb(.8, .9, 1.15); a = fbm(201, 2., 1); c *= (.6 + .7 * a)[..., None]; return lerp(c, rgb(.14, .12, .1), sm(.6, .85, fbm(202, 2., 2)) * .7), n, np.clip(r, .85, 1)
FT = lambda s, b=True: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if b else ''), s)
def wraptxt(d, xy, t, f, fill, w, lh):
    x, y = xy; ln = ''
    for p in t.split():
        if d.textlength(ln + p, font=f) > w: d.text((x, y), ln, font=f, fill=fill); y += lh; ln = ''
        ln += p + ' '
    d.text((x, y), ln, font=f, fill=fill); return y + lh
def aged(im, seed, amt=1.):
    a = np.asarray(im, np.float32) / 255; st = fbm(seed, 2., 1); c = a * (1 - .32 * amt * sm(.35, .9, st))[..., None]; c = lerp(c, c * rgb(.8, .68, .5), sm(.6, .8, fbm(seed + 1, 2., 2)) * .7 * amt); return c * (.93 + .12 * fbm(seed + 2, .5, 60))[..., None]
def papeis():
    """atlas 4x4: documentos, cartazes e fichas em português"""
    im = Image.new('RGB', (N, N), (225, 220, 205)); d = ImageDraw.Draw(im); rr = np.random.default_rng(8); S = 256
    docs = [('RELATÓRIO DE TURNO', 'Setor de prensas parado. Falha no motor 3. Solicitar manutenção urgente à diretoria.'), ('NOTA FISCAL', 'Metalúrgica Distrito 07 Ltda. 40 cx rolamento 6204. 12 un correia B-52. Total R$ 3.482,90'), ('AVISO DE DISPENSA', 'Comunicamos o encerramento das atividades da unidade a partir do dia 31 de agosto.'), ('ORDEM DE SERVIÇO', 'Trocar válvula da caldeira 2. Não operar sem autorização do supervisor.'), ('LISTA DE ENTREGA', 'Lote 14 — galpão norte, 23h. Não registrar na portaria. Pagar em dinheiro.'), ('CONTROLE DE PONTO', 'Almeida 07:02  17:04  Souza 07:10  17:00  Ferreira 06:55  17:12')]
    for i in range(6):
        x, y = i % 4 * S, i // 4 * S; d.rectangle([x, y, x + S, y + S], fill=(228, 224, 212)); d.text((x + 18, y + 14), docs[i][0], font=FT(17), fill=(30, 30, 40)); d.line([x + 18, y + 38, x + 238, y + 38], fill=(60, 60, 70), width=2); yy = wraptxt(d, (x + 18, y + 48), docs[i][1], FT(13, False), (45, 45, 55), 215, 18)
        while yy < y + 215: w = 120 + rr.random() * 100; d.line([x + 18, yy + 8, x + 18 + w, yy + 8], fill=(140, 138, 135), width=3); yy += 14
        d.text((x + 150, y + 225), 'ass. ____', font=FT(11, False), fill=(40, 50, 120))
    def cart(i, bg, fg, t1, t2, sz=30):
        x, y = i % 4 * S, i // 4 * S; d.rectangle([x, y, x + S, y + S], fill=bg); d.rectangle([x + 8, y + 8, x + S - 8, y + S - 8], outline=fg, width=4); yy = y + 26
        for l in t1.split('|'): w = d.textlength(l, font=FT(sz)); d.text((x + S / 2 - w / 2, yy), l, font=FT(sz), fill=fg); yy += sz + 6
        for l in t2.split('|'): w = d.textlength(l, font=FT(15)); d.text((x + S / 2 - w / 2, yy + 12), l, font=FT(15), fill=fg); yy += 20
    cart(6, (210, 170, 40), (25, 25, 25), 'ATENÇÃO', 'USO OBRIGATÓRIO|DE CAPACETE|E PROTETOR AURICULAR', 36); cart(7, (176, 30, 28), (240, 235, 225), 'PERIGO', 'ALTA TENSÃO|RISCO DE MORTE', 40); cart(8, (30, 90, 60), (235, 235, 225), 'SAÍDA', 'MANTENHA A PORTA|DESOBSTRUÍDA', 42); cart(9, (28, 62, 120), (235, 235, 230), 'CIPA', 'SEGURANÇA É DEVER|DE TODOS|0 DIAS SEM ACIDENTES', 44)
    cart(10, (224, 220, 208), (150, 24, 24), 'DESAPARECIDO', 'VISTO PELA ÚLTIMA VEZ|NO DISTRITO 07|LIGUE 190', 25); cart(11, (220, 216, 200), (40, 40, 40), 'PROIBIDO|FUMAR', 'LEI MUNICIPAL 1.184', 36); cart(12, (205, 200, 185), (40, 40, 45), 'PLANTA BAIXA', 'TÉRREO — PRODUÇÃO|1º — ADMINISTRAÇÃO|2º — DEPÓSITO', 26)
    x, y = S, 3 * S; d.rectangle([x, y, x + S, y + S], fill=(200, 192, 172)); [d.line([x + 20 + j * 24, y + 20, x + 20 + j * 24, y + 236], fill=(90, 90, 110)) for j in range(10)]; [d.line([x + 20, y + 20 + j * 24, x + 236, y + 20 + j * 24], fill=(90, 90, 110)) for j in range(10)]; d.text((x + 30, y + 2), 'DEZEMBRO', font=FT(15), fill=(150, 30, 30)); [d.text((x + 24 + (j % 9) * 24, y + 24 + j // 9 * 24), str(j + 1), font=FT(11, False), fill=(40, 40, 50)) for j in range(31)]
    x = 2 * S; d.rectangle([x, y, x + S, y + S], fill=(190, 186, 176)); [d.text((x + 10 + (k % 2) * 124, y + 10 + k // 2 * 24), ['CRIME', 'aluga-se', 'GREVE NA', 'FÁBRICA', 'vende-se', 'POLÍCIA', 'investiga', 'sumiço de', 'operários', 'no D-07', 'chuva', 'forte', 'economia', 'cai 3%', 'futebol', 'loteria', 'previsão', 'do tempo'][k], font=FT(16 if k % 3 else 20), fill=(40, 40, 42)) for k in range(18)]
    x = 3 * S; d.rectangle([x, y, x + S, y + S], fill=(150, 120, 80)); rr2 = np.random.default_rng(4)
    for _ in range(9): a, b = rr2.random(2) * 180; d.rectangle([x + a + 8, y + b + 8, x + a + 68, y + b + 56], fill=tuple(int(v) for v in 200 + rr2.random(3) * 40)); d.ellipse([x + a + 34, y + b + 10, x + a + 40, y + b + 16], fill=(180, 30, 30))
    return aged(im, 211), nrm(fbm(215, 1.6, 4), .8), np.full((N, N), .88)
def placas():
    """atlas 4x4: painéis, telas, placas externas, viatura"""
    im = Image.new('RGB', (N, N), (60, 62, 64)); d = ImageDraw.Draw(im); S = 256; rr = np.random.default_rng(12)
    def big(i, w, bg, fg, t, sz, sub=None):
        x, y = i % 4 * S, i // 4 * S; d.rectangle([x, y, x + S * w, y + S], fill=bg); yy = y + S / 2 - sz * .62 - (18 if sub else 0); tw = d.textlength(t, font=FT(sz)); d.text((x + S * w / 2 - tw / 2, yy), t, font=FT(sz), fill=fg)
        if sub: tw = d.textlength(sub, font=FT(22)); d.text((x + S * w / 2 - tw / 2, yy + sz + 16), sub, font=FT(22), fill=fg)
    big(0, 4, (44, 52, 58), (214, 210, 196), 'METALÚRGICA DISTRITO 07', 62, 'FUNDADA EM 1958 — PORTARIA PRINCIPAL')
    x, y = 0, S; d.rectangle([x, y, x + S, y + S], fill=(92, 98, 96))
    for j in range(4):
        for k in range(5): cx, cy = x + 34 + k * 46, y + 40 + j * 56; col = [(190, 40, 30), (40, 150, 60), (200, 170, 40), (30, 30, 30), (220, 220, 215)][rr.integers(5)]; d.ellipse([cx - 13, cy - 13, cx + 13, cy + 13], fill=(30, 30, 30)); d.ellipse([cx - 9, cy - 9, cx + 9, cy + 9], fill=col); d.rectangle([cx - 14, cy + 17, cx + 14, cy + 25], fill=(215, 212, 200))
    x = S; d.rectangle([x, y, x + S, y + S], fill=(86, 92, 92))
    for j in range(2):
        for k in range(2):
            cx, cy = x + 66 + k * 124, y + 66 + j * 124; d.ellipse([cx - 52, cy - 52, cx + 52, cy + 52], fill=(24, 24, 24)); d.ellipse([cx - 45, cy - 45, cx + 45, cy + 45], fill=(226, 224, 212))
            for t in range(11): a = np.pi * (.8 + 1.4 * t / 10); d.line([cx + np.cos(a) * 32, cy + np.sin(a) * 32, cx + np.cos(a) * 42, cy + np.sin(a) * 42], fill=(20, 20, 20) if t < 8 else (190, 20, 20), width=3)
            a = np.pi * (.8 + 1.4 * rr.random()); d.line([cx, cy, cx + np.cos(a) * 36, cy + np.sin(a) * 36], fill=(180, 20, 20), width=4)
    x = 2 * S; d.rectangle([x, y, x + S, y + S], fill=(28, 28, 30)); 
    for j in range(5):
        for k in range(14): d.rounded_rectangle([x + 8 + k * 17, y + 70 + j * 24, x + 22 + k * 17, y + 91 + j * 24], 3, fill=(58, 58, 60))
    x = 3 * S; d.rectangle([x, y, x + S, y + S], fill=(12, 16, 15)); [d.text((x + 14, y + 14 + j * 22), t, font=FT(14, False), fill=(40, 110, 70)) for j, t in enumerate(['SISTEMA D-07', '> login: admin', '> acesso negado', 'pressao: 0.0 bar', 'temp: 17 C', 'linha 1: PARADA', 'linha 2: PARADA', 'alarme: desligado', '> _'])]
    y = 2 * S; x = 0; d.rectangle([x, y, x + 2 * S, y + S], fill=(18, 24, 34)); tw = d.textlength('POLÍCIA', font=FT(104)); d.text((x + S - tw / 2, y + 40), 'POLÍCIA', font=FT(104), fill=(236, 238, 240)); tw = d.textlength('DEPTO. — DISTRITO 07', font=FT(26)); d.text((x + S - tw / 2, y + 180), 'DEPTO. — DISTRITO 07', font=FT(26), fill=(196, 166, 70))
    x = 2 * S; d.rectangle([x, y, x + S, y + S], fill=(228, 222, 60)); [d.polygon([(x + k * 64 - 64, y + S), (x + k * 64, y), (x + k * 64 + 32, y), (x + k * 64 - 32, y + S)], fill=(20, 20, 20)) for k in range(6)]
    x = 3 * S; d.rectangle([x, y, x + S, y + S], fill=(206, 178, 22)); [d.text((x + 6, y + 6 + j * 50), 'POLÍCIA NÃO ULTRAPASSE', font=FT(18), fill=(18, 18, 18)) for j in range(5)]
    y = 3 * S; x = 0; d.rectangle([x, y, x + S, y + S], fill=(232, 234, 236)); tw = d.textlength('D07-214', font=FT(52)); d.text((x + S / 2 - tw / 2, y + 96), 'D07-214', font=FT(52), fill=(20, 30, 80)); d.rectangle([x + 4, y + 60, x + S - 4, y + 196], outline=(20, 30, 80), width=5)
    big(13, 1, (32, 92, 52), (238, 238, 232), 'AV. CALDEIRA', 30); big(14, 1, (170, 24, 24), (240, 238, 232), 'PARE', 84)
    x = 3 * S; d.rectangle([x, y, x + S, y + S], fill=(226, 228, 228)); d.ellipse([x + 20, y + 20, x + S - 20, y + S - 20], fill=(168, 22, 22)); d.ellipse([x + 44, y + 44, x + S - 44, y + S - 44], fill=(226, 228, 228)); d.rectangle([x + 108, y + 66, x + 148, y + 190], fill=(25, 25, 28))
    r = np.full((N, N), .5); return aged(im, 221, .6), nrm(fbm(225, 1.4, 6), .5), r
LAYERS = [  # nome, função, metros por repetição, metal
 ('asfalto', asfalto, 4, 0), ('calcada', calcada, 3, 0), ('piso_fab', piso_fab, 5, 0), ('concreto', concreto, 3.2, 0), ('reboco', reboco, 3, 0), ('tijolo', lambda: tijolo('Bricks051', rgb(.72, .66, .62), .62, 81), 1.9, 0), ('tijolo_br', lambda: tijolo('Bricks060', rgb(.62, .6, .55), .8, 85), 1.6, 0),
 ('azulejo', azulejo, 1.4, 0), ('piso_tile', simples('large_floor_tiles_02', (.8, .8, .78), .5, 1, .4, -.15, 1, 1, 1, (.16, .13, .1)), 1.8, 0), ('lajota', simples('floor_tiles_08', (.8, .78, .74), .7, 2, .4), 1.6, 0), ('linoleo', simples('old_linoleum_flooring_01', (.5, .56, .5), .25, 3, .5, 0, 1, 1, 1, (.14, .12, .1)), 2, 0), ('parquet', simples('rectangular_parquet', (.62, .55, .48), .7, 4, .5), 2, 0),
 ('forro', forro, 3.6, 0), ('xadrez', simples('DiamondPlate001', (.7, .68, .64), .4, 5, .5, 0, 1, 1, 1, (.28, .15, .08)), 1, .8), ('metal_pint', metalpint, 1.6, .1), ('metal', simples('Metal009', (.8, .8, .82), .5, 6, .5, .08, 1, 1, 1, (.2, .17, .14)), 1, .85), ('ferrugem', ferrugem, 1.5, .25), ('ondulada', ondulada, 2.4, .35),
 ('madeira', simples('PaintedWood009C', (.6, .55, .48), .8, 7, .5), 2, 0), ('madeira2', simples('Wood048', (.46, .4, .36), .75, 8, .4), 1.5, 0), ('siding', siding, 2.2, 0), ('telha', telha, 2.4, 0), ('manta', manta, 3, 0), ('grama', grama, 3, 0), ('terra', terra, 3, 0), ('brita', simples('rocky_trail', (.62, .62, .62), .5, 9, .5), 3, 0),
 ('papelao', papelao, 1, 0), ('tecido', simples('Fabric031', (1.5, 1.5, 1.5), .2, 10, .4), .5, 0), ('carpete', carpete, 1.5, 0), ('borracha', simples('Rubber004', (.9, .9, .9), .4, 11, .4), .6, 0), ('plastico', simples('Plastic010', (1., 1., 1.), .3, 12, .35, .05), 1, 0), ('papeis', papeis, 1, 0), ('placas', placas, 1, .0)]
def work(i):
    nm, f, m, me = LAYERS[i]; c, n, r = f(); l = np.linalg.norm(n, axis=-1, keepdims=True); n = n / np.maximum(1, l / .92); A = (np.clip(c, 0, 1) * 255).astype(np.uint8); B = np.dstack([np.clip(n * .5 + .5, 0, 1), np.clip(r, 0, 1)]); B = (B * 255).astype(np.uint8)
    for s, q1, q2, d in ((1024, 82, 86, 'hi'), (512, 78, 82, 'lo')):
        os.makedirs(f'{OUT}/{d}', exist_ok=True); Image.fromarray(A).resize((s, s), Image.LANCZOS).save(f'{OUT}/{d}/{nm}_c.webp', quality=q1, method=6); Image.fromarray(B).resize((s, s), Image.LANCZOS).save(f'{OUT}/{d}/{nm}_n.webp', quality=q2, method=6, **({'use_sharp_yuv': True}))
    return nm, m, me, [round(float(v), 4) for v in A.reshape(-1, 3).mean(0) / 255]
if __name__ == '__main__':
    only = sys.argv[3].split(',') if len(sys.argv) > 3 else None; ids = [i for i, l in enumerate(LAYERS) if not only or l[0] in only]
    with ProcessPoolExecutor(4) as ex: R = list(ex.map(work, ids))
    if not only: json.dump([{'n': a, 'm': b, 'me': c, 'avg': d} for a, b, c, d in R], open(f'{OUT}/camadas.json', 'w'))
    print(len(R), 'camadas')
