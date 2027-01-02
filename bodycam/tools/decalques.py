"""Atlas 4x4 de decalques com alfa (rachaduras, infiltração, pichação, marcas de tiro...)."""
import os, math, numpy as np; from PIL import Image, ImageDraw, ImageFont, ImageFilter; from scipy.ndimage import gaussian_filter as gf, map_coordinates
AQ = os.path.dirname(os.path.abspath(__file__)); N = 512; r = np.random.default_rng(11); Y, X = np.mgrid[0:N, 0:N] / N; D = np.hypot(X - .5, Y - .5)
def fb(s, o=5, ax=1, ay=1): return sum(gf(r.normal(size=(N, N)), (s * ay / 2**i, s * ax / 2**i), mode='wrap') * 1. / max(1e-9, gf(r.normal(size=(N, N)), (s * ay / 2**i, s * ax / 2**i), mode='wrap').std()) / 1.7**i for i in range(o)) / 2
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def cel(c, a): c = np.broadcast_to(np.asarray(c, float), (N, N, 3)) if np.ndim(c) == 1 else c; return np.dstack([np.clip(c, 0, 1), np.clip(a, 0, 1)])
def tr(seed, pts, w, depth, im, rr):
    d = ImageDraw.Draw(im)
    for (x, y, a) in pts:
        L = rr.uniform(.18, .5) * N * (.62**depth)
        for k in range(int(L / 7)):
            a += rr.normal(0, .28); nx, ny = x + math.cos(a) * 7, y + math.sin(a) * 7; d.line([x, y, nx, ny], fill=255, width=max(1, int(w))); x, y = nx, ny
            if depth < 3 and rr.random() < .07: tr(0, [(x, y, a + rr.choice([-1, 1]) * rr.uniform(.5, 1.3))], w * .7, depth + 1, im, rr)
def racha(seed, n, w): im = Image.new('L', (N, N)); rr = np.random.default_rng(seed); tr(0, [(N * rr.uniform(.35, .65), N * rr.uniform(.35, .65), a) for a in np.linspace(0, 6.28, n, endpoint=False) + rr.uniform(0, 6)], w, 0, im, rr); return np.asarray(im.filter(ImageFilter.GaussianBlur(.8)), float) / 255
C = [None] * 16; bd = ss(.5, .40, np.maximum(abs(X - .5), abs(Y - .5)))
c = racha(3, 5, 4); C[0] = cel((.06, .055, .05), (c * .95 + gf(c, 5) * .9) * bd); c = racha(5, 2, 5); C[1] = cel((.05, .05, .045), (c * .95 + gf(c, 6) * 1.1) * bd)
st = fb(60, 4, .22, 3); col = gf(r.random((1, N)), (0, 3)).repeat(N, 0); col = (col - col.min()) / np.ptp(col); ln = ss(.25, .9, col) * (1 - Y)**.8; C[2] = cel(np.dstack([.16 + .05 * st, .125 + .04 * st, .08 + .03 * st]), ss(.05, .95, ln + .22 * st) * .8 * ss(0, .04, Y) * ss(.5, .3, abs(X - .5)))
m = fb(70); k = ss(.48, .18, D + .09 * m); ring = np.exp(-((D + .09 * m - .36) / .018)**2); mo = ss(.3, 1.2, fb(9)) * k; C[3] = cel(np.dstack([.30 - .2 * mo, .25 - .16 * mo, .15 - .09 * mo]), k * .42 + ring * .4 + mo * .55)
k = ss(.47, .12, D + .11 * fb(50)); C[4] = cel((.03, .028, .026), k * .78); tw = sum(np.exp(-((X - q) / .035)**4) for q in (.27, .73)) * (.55 + .45 * np.sign(np.sin(Y * 190 + np.sin(X * 60)))) * ss(-.6, .8, fb(40)); C[5] = cel((.025, .025, .025), tw * .7 * ss(.5, .3, abs(Y - .5)))
im = Image.new('RGBA', (N, N)); d = ImageDraw.Draw(im)
for i in range(150):
    x, y = r.normal(.5, .19, 2) * N; a = r.uniform(0, 6.28); L = r.uniform(7, 17); w = L * r.uniform(.28, .45); q = [(x + math.cos(a) * L * u * math.cos(0) - math.sin(a) * w * v, y + math.sin(a) * L * u + math.cos(a) * w * v) for u, v in ((-1, 0), (-.5, .8), (.2, .9), (1, 0), (.2, -.9), (-.5, -.8))]; t = r.uniform(.5, 1.1); d.polygon(q, fill=tuple(int(v * t) for v in ((118, 82, 38), (96, 62, 30), (128, 104, 48), (74, 66, 34))[r.integers(4)]) + (255,)); d.line([q[0], q[3]], fill=(50, 36, 20, 255), width=1)
C[6] = np.asarray(im, float) / 255
def picha(txt, cor, seed, sz):
    rr = np.random.default_rng(seed); im = Image.new('L', (N, N)); d = ImageDraw.Draw(im); f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if os.path.exists('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf') else 'DejaVuSans-Bold.ttf', sz); y = N * .5 - len(txt) * sz * .55
    for t in txt: d.text((N * .5, y + sz * .5), t, font=f, fill=255, anchor='mm', stroke_width=5); y += sz * 1.1
    a = np.asarray(im, float) / 255; dx, dy = fb(45) * 9 + 26 * (Y - .5), fb(45) * 9 - 22 * (X - .5); a = map_coordinates(a, [Y * N + dy, X * N + dx], order=1, mode='constant'); core = gf(a, 2.2); inn = gf(a, 9); drip = np.zeros((N, N)); xs = rr.integers(60, N - 60, 16)
    for x in xs: ys = np.nonzero(a[:, x] > .5)[0]; drip[ys[-1]:min(N, ys[-1] + rr.integers(20, 130)), x - 1:x + 2] = 1 if len(ys) else 0
    return cel(np.asarray(cor), (ss(.25, .7, core) * (.72 + .2 * fb(30)) * (1 - .55 * ss(.85, 1, inn)) + gf(a, 14) * .18 + gf(drip, 1) * .8) * (1 - .6 * ss(.9, 1.7, fb(12))))
C[7] = picha(['D07', 'VIVE'], (.55, .05, .05), 1, 150); C[8] = picha(['NINGUÉM', 'ESQUECE'], (.08, .09, .12), 2, 86)
w = ss(-.9, .3, fb(10) + .5 * fb(50)); C[9] = cel((.72, .71, .66), w * ss(.5, .46, abs(X - .5)) * ss(.5, .495, abs(Y - .5)) * .86); ar = ((abs(X - .5) < .06) & (Y > .42) & (Y < .97)) | ((Y > .05) & (Y < .45) & (abs(X - .5) < (Y - .05) * .55)); C[10] = cel((.72, .71, .66), gf(ar.astype(float), 1) * w * .86)
g = (np.sin(X * 125) * np.sin(Y * 125) > .1) * 1.; g = gf(g, 1.2); rim = ss(.45, .44, D); R2 = ss(.40, .41, D); v = .16 + .09 * g * (1 - R2) + .06 * R2 - .12 * np.exp(-((D - .405) / .006)**2); C[11] = cel(np.dstack([v * 1.05, v, v * .93]) + .03 * fb(20)[..., None], rim)
A_ = np.arctan2(Y - .5, X - .5); an = np.interp(A_, np.linspace(-np.pi, np.pi, 40), np.r_[(q := r.normal(0, 1, 39)), q[0]]); s = D * (1 + .22 * an); C[12] = cel(np.dstack([.08 + .5 * ss(.07, .15, s)] * 3) * [1, .97, .92], np.maximum(ss(.085, .06, s), ss(.30, .10, s) * .8 * ss(-.5, .7, fb(12) + .6)))
C[13] = cel(np.dstack([.03 + .42 * np.exp(-((D - .095) / .022)**2)] * 3), np.maximum(ss(.125, .10, D), ss(.26, .12, s) * .45))
im = Image.new('L', (N, N)); d = ImageDraw.Draw(im); rays = np.sort(r.uniform(0, 6.283, 17)); 
for a in rays: L = r.uniform(.28, .49) * N; p = [(N / 2 + math.cos(a + .05 * math.sin(k)) * L * k / 9, N / 2 + math.sin(a + .05 * math.sin(k)) * L * k / 9) for k in range(10)]; d.line(p, fill=230, width=2)
for q in (.05, .09, .15, .22, .31): 
    for a, b in zip(rays, np.r_[rays[1:], rays[0] + 6.283]):
        if r.random() < .75: R_ = q * N * r.uniform(.85, 1.15); d.line([(N / 2 + math.cos(a) * R_, N / 2 + math.sin(a) * R_), (N / 2 + math.cos(b) * R_ * .96, N / 2 + math.sin(b) * R_ * .96)], fill=190, width=2)
a = np.asarray(im.filter(ImageFilter.GaussianBlur(.7)), float) / 255; C[14] = cel((.85, .9, .92), a * .8 + ss(.06, .02, D) + ss(.5, .0, D) * .12)
im = Image.new('L', (N, N)); d = ImageDraw.Draw(im)
for i in range(90): a, q = r.uniform(0, 6.283), abs(r.normal(0, .17)); z = r.uniform(1.5, 15) * (1 - q * 1.7); x, y = N / 2 + math.cos(a) * q * N, N / 2 + math.sin(a) * q * N; d.ellipse([x - z, y - z, x + z, y + z], fill=255); d.line([x, y, x + math.cos(a) * z * 2.2, y + math.sin(a) * z * 2.2], fill=255, width=max(1, int(z * .5)))
a = gf(np.asarray(im, float) / 255, 2.4); C[15] = cel((.13, .012, .010), ss(.35, .6, a) * .9)
AT = np.zeros((N * 4, N * 4, 4)); [AT.__setitem__((slice(i // 4 * N, i // 4 * N + N), slice(i % 4 * N, i % 4 * N + N)), c) for i, c in enumerate(C)]; AT[..., :3] = np.clip(AT[..., :3], 0, 1)**(1 / 1.35); im = Image.fromarray((np.clip(AT, 0, 1) * 255).astype(np.uint8)); im.save(AQ + '/../assets/tex/hi/decalques.webp', quality=84, alpha_quality=88, method=5, exact=True); im.resize((1024, 1024), Image.LANCZOS).save(AQ + '/../assets/tex/lo/decalques.webp', quality=82, alpha_quality=88, method=5, exact=True); bg = Image.new('RGBA', im.size, (150, 146, 138, 255)); bg.alpha_composite(im); bg.resize((900, 900)).convert('RGB').save(os.environ.get('PREV', '/dev/null') if os.environ.get('PREV') else '/tmp/x.png')
