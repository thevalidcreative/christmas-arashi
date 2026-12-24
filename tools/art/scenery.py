"""Paints the parallax scenery for every environment into public/assets/scenery.
Each has a sky, three layers that repeat every 1024 units, and a dark foreground strip.
Run: python3 tools/art/scenery.py [theme ...]
"""
import sys
from math import cos, pi, sin
from multiprocessing import Pool

import numpy as np
from PIL import Image, ImageDraw

from paint import ASSETS, Pen, blur, fbm, lerp, smooth, step

W, H, D = 1024, 300, 2
C = lambda *v: np.array(v, 'float32')
Y, X = np.mgrid[0:H * D, 0:W * D].astype('float32') / D


class Shapes(Pen):
    """Silhouettes drawn three times so they wrap around the seam."""
    def __init__(self, ss=2):
        self.image = Image.new('L', (W * D * ss, H * D * ss)); super().__init__(ImageDraw.Draw(self.image), D * ss)
    def _s(self, pts): return [((x + self.off) * self.k, y * self.k) for x, y in pts]
    def wrap(self, fn, *a, **k):
        for self.off in (-W, 0, W): fn(self, *a, **k)
    def array(self): return np.asarray(self.image.resize((W * D, H * D), Image.BOX), 'float32') / 255


# ---------- Silhouettes ----------
def pine(q, x, base, h, seed, fill=255, snow=None):
    """A fir with drooping boughs. `snow` is a second set of shapes for what has settled on them."""
    r = np.random.default_rng(seed); q.limb((x, base + 4), (x, base - h * .84), h * .02, h * .006, fill); n = int(10 + h / 12); lean = r.uniform(-.02, .02) * h
    for i in range(n):
        t = i / (n - 1); y = base - h * .07 - (1 - t) * h * .9; w = h * (.03 + .205 * t ** .82); cx = x + lean * (1 - t)
        for s in (1, -1):
            reach = w * r.uniform(.8, 1.12); dy = h * (.028 + .03 * t) * r.uniform(.8, 1.25); teeth = 3 if h < 90 else 5; under = []
            for k in range(teeth): u = 1 - (k + .5) / teeth; under += [(cx + s * reach * (u + .05), y + dy * u ** 1.3 + h * .008), (cx + s * reach * (u - .05), y + dy * u ** 1.3 + h * r.uniform(.022, .04))]
            q.poly((cx, y - h * .055), (cx + s * reach * .5, y + dy * .28 - h * .012), (cx + s * reach, y + dy), *under, (cx, y + h * .035), fill=fill)
            if snow is not None and r.random() < .72:
                snow.off = q.off; a = r.uniform(.2, .5); b = r.uniform(.72, 1.0); snow.path([(cx + s * reach * u, y + dy * u ** 1.5 - h * .008) for u in (a, (a + b) / 2, b)], [h * .003, h * .0095, h * .003])


def dead_tree(q, x, base, h, seed, fill=255):
    r = np.random.default_rng(seed)
    def grow(p, a, L, w, depth):
        for _ in range(3): a += r.uniform(-14, 14); n = step(p, L / 3, a); q.limb(p, n, w, w * .82, fill); p, w = n, w * .82
        if depth:
            for k in range(r.integers(2, 4)): grow(p, a + r.uniform(18, 58) * (1 if k % 2 else -1), L * r.uniform(.55, .78), w * .68, depth - 1)
    grow((x, base), 180 + r.uniform(-6, 6), h * .4, h * .04, 4)
    for s in (-1, 1): q.limb((x, base - h * .06), (x + s * h * .09, base + 3), h * .035, h * .01, fill)


def house(q, x, base, w, h, seed, windows=None, ruined=False):
    r = np.random.default_rng(seed); e = w * .13; roof = h * r.uniform(.75, 1.05)
    if ruined:
        top = [(x - w / 2, base - h * .9), (x - w * .3, base - h * 1.25), (x - w * .12, base - h * 1.05), (x + w * .05, base - h * 1.5), (x + w * .16, base - h * .8), (x + w * .34, base - h * .95), (x + w / 2, base - h * .4)]
        q.poly((x - w / 2, base + 4), *top, (x + w / 2, base + 4)); q.limb((x - w * .3, base - h * 1.2), (x + w * .1, base - h * 1.75), 1, .8); q.limb((x + w * .05, base - h * 1.5), (x + w * .3, base - h * 1.2), 1, .7)
    else:
        q.poly((x - w / 2, base + 4), (x - w / 2, base - h), (x + w / 2, base - h), (x + w / 2, base + 4))
        q.poly((x - w / 2 - e, base - h + 1.5), (x - w * .1, base - h - roof), (x + w * .1, base - h - roof), (x + w / 2 + e, base - h + 1.5)); c = x + w * .24
        q.poly((c - w * .05, base - h), (c - w * .05, base - h - roof * 1.1), (c + w * .06, base - h - roof * 1.1), (c + w * .06, base - h))
    if windows is not None:
        for wx in (-.27, .02, .28):
            if r.random() < (.35 if ruined else .8): windows.append((x + wx * w, base - h * .5, w * .055, h * .17))


def tower(q, x, base, w, h, windows=None, seed=0, spire=True, spikes=False):
    r = np.random.default_rng(seed); t = base - h; q.poly((x - w / 2, base + 5), (x - w * .46, t), (x + w * .46, t), (x + w / 2, base + 5)); q.poly((x - w * .62, t - w * .16), (x - w * .5, t + w * .22), (x + w * .5, t + w * .22), (x + w * .62, t - w * .16))
    for i in range(4): c = x - w * .52 + i * w * .347; q.poly((c - w * .085, t), (c - w * .085, t - w * .34), (c + w * .085, t - w * .34), (c + w * .085, t))
    if spire: q.poly((x - w * .5, t - w * .1), (x - w * .1, t - w * 1.0), (x, t - w * r.uniform(1.8, 2.5)), (x + w * .1, t - w * 1.0), (x + w * .5, t - w * .1))
    if spikes:
        for s in (-1, 1): q.path([(x + s * w * .5, t), (x + s * w * .95, t - w * .3), (x + s * w * .8, t - w * .95)], [w * .13, w * .09, .3])
    if windows is not None:
        for i in range(int(h // 26)):
            if r.random() < .62: windows.append((x + r.uniform(-.2, .2) * w, t + 16 + i * 24, max(1.1, w * .05), max(2.6, w * .13)))


def ridge(base, amp, seed, scale=256, rough=.52):
    return base - amp * (fbm(X[0], X[0] * 0 + 3.3, seed, scale, 7, rough, W, True) - .45) * 1.7


# ---------- Turning silhouettes into lit layers ----------
def layer(mask, col, fog, fog_y=(170, 300), rim=(150, 190, 250), rim_a=.5, snow=0.0, tex=.16, seed=1, fog_a=1.0, soft=0):
    if soft: mask = blur(mask, soft * D)
    b = blur(mask, 1.1 * D); gy, gx = np.gradient(b); lit = np.clip((gx * .5 + gy * .86) * 1.1 * D * 2.2, 0, 1)
    c = C(*col) * (1 + tex * 2 * (fbm(X, Y, seed, 32, 5, .6, W) - .5))[..., None]; c = lerp(c, C(*rim), (lit * rim_a)[..., None])
    if snow is not None and not np.isscalar(snow): c = lerp(c, C(*rim) * .94, np.clip(blur(snow, .5 * D) * .85, 0, 1)[..., None])
    elif snow:
        n = fbm(X, Y, seed + 4, 32, 4, .5, W); k = int((2 + snow * 2.4) * D); up = np.clip(mask - np.roll(mask, k, 0), 0, 1); up[:k] = 0; up = blur(up * smooth(.32, .62, n), .7 * D)
        c = lerp(c, C(*rim) * .92, (np.clip(up * 1.15, 0, 1) * min(1, snow) * .9)[..., None])
    f = smooth(*fog_y, Y + 26 * (fbm(X, Y, seed + 9, 128, 4, .5, W) - .5)) * fog_a
    return lerp(c, C(*fog), f[..., None]), mask


def mountains(line, col, snowc, fog, seed, fog_y=(150, 285), sun=1.0):
    """Peaks modelled as a height field and lit from the upper left, so ridges and gullies read as solid rock."""
    depth = Y - line[None]; mask = smooth(-.6, .6, depth); xx = X + depth * .42
    h = fbm(xx, Y * .62, seed, 128, 7, .56, W, True) * 1.0 + fbm(X - depth * .5, Y * .8, seed + 5, 32, 5, .55, W, True) * .3; gy, gx = np.gradient(blur(h / 1.3, .7 * D)); slope = np.clip((gx * .8 + gy * .5) * D * 34, -1.2, 1.2); ao = smooth(.25, .62, h / 1.3)
    light = np.clip(.5 + .5 * slope, 0, 1); hold = smooth(.75, -.35, slope * .5 + smooth(20, 95, depth) + (fbm(X, Y, seed + 8, 32, 4, .5, W) - .5) * .9)
    c = lerp(C(*col) * .55, C(*col) * 1.5, (light * ao)[..., None]); lit = lerp(C(*snowc) * C(.36, .44, .62), C(*snowc) * sun, (light ** .85 * (.55 + .45 * ao))[..., None]); c = lerp(c, lit, (hold * .92)[..., None])
    edge = np.exp(-(depth / 1.3) ** 2); c = lerp(c, np.minimum(C(*snowc) * 1.08, 255), (edge * .5)[..., None]); f = smooth(*fog_y, Y + 18 * (fbm(X, Y, seed + 12, 128, 3, .5, W) - .5)); return lerp(c, C(*fog), f[..., None]), mask


def windows_on(c, boxes, col=(255, 190, 96), a=1.0):
    m = Shapes(1)
    for x, y, w, h in boxes: m.wrap(lambda q: q.poly((x - w, y - h), (x + w, y - h), (x + w, y + h), (x - w, y + h)))
    k = m.array(); glow = np.clip(blur(k, 3 * D) * 2.4, 0, 1)
    c = c + C(*col) * (glow * .55 * a)[..., None]; return lerp(c, C(*col) * 1.05, (k * a)[..., None])


def clouds(seed, lo, hi, scale=256, stretch=2.4, octaves=6): return smooth(lo, hi, fbm(X, Y * stretch, seed, scale, octaves, .55, W))


def sky(top, mid, low, seed, moon=None, stars=1.0, cloud=((60, 76, 120), .5), glow=None, aurora=None, horizon=210):
    t = Y / horizon; c = np.where((t < .55)[..., None], lerp(C(*top), C(*mid), np.clip(t / .55, 0, 1)[..., None]), lerp(C(*mid), C(*low), np.clip((t - .55) / .45, 0, 1)[..., None]))
    r = np.random.default_rng(seed)
    if stars:
        s = np.zeros((H * D, W * D), 'float32'); n = int(520 * stars); ys, xs = (r.random(n) ** 1.4 * horizon * D * .85).astype(int), r.integers(0, W * D, n); s[ys, xs] = r.random(n) ** 3
        c += (np.clip(s + blur(s, .8) * 2.4, 0, 1)[..., None]) * C(205, 220, 255) * smooth(horizon * .9, 20, Y)[..., None]
    if aurora:
        for i, (col, base) in enumerate(aurora):
            line = base + 34 * (fbm(X[0], X[0] * 0 + i * 9, seed + i, 256, 3, .5, W) - .5) * 2; d = line[None] - Y; ray = .45 + .8 * fbm(X, Y * .02, seed + 20 + i, 16, 3, .6, W)
            c += (np.where(d > 0, np.exp(-d / 46), np.exp(d / 5)) * ray * .5)[..., None] * C(*col)
    if moon:
        mx, my, mr, col = moon; d = np.hypot(X - mx, Y - my); disc = smooth(mr + .6, mr - .6, d); face = .8 + .32 * fbm(X, Y, 6, 32, 5); limb = 1 - .28 * np.clip(d / mr, 0, 1) ** 3
        c += (np.exp(-d / (mr * 1.5)) * .5 + np.exp(-d / (mr * 5)) * .24)[..., None] * C(*col); c = lerp(c, C(*col) * (face * limb)[..., None], disc[..., None])
    k = clouds(seed + 3, .46, .82) * cloud[1]; edge = clouds(seed + 3, .5, .6) * (1 - clouds(seed + 3, .6, .8)); c = lerp(c, C(*cloud[0]), k[..., None]); c += (edge * .1 * cloud[1])[..., None] * C(*(moon[3] if moon else low))
    if glow: c += (np.exp(-((Y - glow[1]) / glow[2]) ** 2) * (.7 + .5 * fbm(X, Y, seed + 7, 128, 4, .5, W)))[..., None] * C(*glow[0])
    return c, None


def scatter(seed, n, jitter=.7): r = np.random.default_rng(seed); return [((i + r.uniform(0, jitter)) * W / n, r.random(), int(r.integers(1 << 30))) for i in range(n)]


def drifts(c, m, base, col, fog, rim, seed, snowy=1.0):
    """Rolling snow at the foot of a layer, so it never ends in a ruled line."""
    line = base + 7 - 15 * (fbm(X[0], X[0] * 0 + 7, seed + 40, 256, 5, .5, W)); d = Y - line[None]; k = smooth(-.6, .6, d); bright = lerp(C(*col), C(*rim), .5 if snowy else .12)
    s = lerp(bright, lerp(C(*col), C(*fog), .55), smooth(0, 34, d + 10 * (fbm(X, Y * 3, seed + 41, 64, 4, .5, W) - .5))[..., None]); s = lerp(s, C(*rim), (np.exp(-(d / 1.1) ** 2) * .55)[..., None]); return lerp(c, s, k[..., None]), np.maximum(m, k)


def forest(seed, n, base, hs, col, fog, rim, dead=0.0, **k):
    q, top = Shapes(), Shapes(); snowy = k.pop('snow', 0)
    for x, u, s in scatter(seed, n, 1.1):
        y = base + (s % 13) - 4
        if (s % 100) / 100 < dead: q.wrap(dead_tree, x, y, lerp(*hs, u), s)
        else: q.wrap(pine, x, y, lerp(*hs, u), s, 255, top if snowy else None)
    c, m = layer(q.array(), col, fog, rim=rim, seed=seed, snow=top.array() * min(1, snowy) if snowy else 0, **k); return drifts(c, m, base, col, fog, rim, seed, snowy)


def buildings(fn, seed, n, base, col, fog, rim, lamp=(255, 184, 92), extra=None, lamp_a=1.0, **k):
    q = Shapes(); win = []; fn(q, win, scatter(seed, n))
    snowy = k.get('snow', 0); c, m = layer(q.array(), col, fog, rim=rim, seed=seed, **k); c = windows_on(c, win, lamp, lamp_a); return drifts(c, m, base - 2, col, fog, rim, seed, snowy)


def town(base, ws, hs, ruined=False):
    def fn(q, win, spots):
        for x, u, s in spots:
            w, h = lerp(*ws, u), lerp(*hs, (s % 97) / 97); keep = []; q.wrap(house, x, base, w, h, s, None, ruined); house(Shapes(1).__class__(1) if False else _Null(), x, base, w, h, s, keep, ruined); win += keep
    return fn


class _Null:
    """Collects window positions without drawing."""
    def __getattr__(self, _): return lambda *a, **k: None


def castle(base, ws, hs, spikes=False):
    def fn(q, win, spots):
        for x, u, s in spots:
            w, h = lerp(*ws, u), lerp(*hs, (s % 97) / 97); keep = []; q.wrap(tower, x, base, w, h, None, s, True, spikes); tower(_Null(), x, base, w, h, keep, s); win += keep
            q.wrap(lambda p: p.poly((x, base), (x, base - h * .42), (x + W / len(spots) * 1.8, base - h * .42), (x + W / len(spots) * 1.8, base)))
            for i in range(int(W / len(spots) // 9)): cx = x + 4 + i * 9; q.wrap(lambda p: p.poly((cx, base - h * .42), (cx, base - h * .42 - 5), (cx + 5, base - h * .42 - 5), (cx + 5, base - h * .42)))
    return fn


def cavern(seed, top, bottom, col, fog, rim, crystals=0, glow=(90, 200, 255), **k):
    """Rock walls above and below with hanging and standing stone."""
    r = np.random.default_rng(seed); up = top + 44 * (fbm(X[0], X[0] * 0, seed, 128, 5, .55, W) - .5) * 2; dn = bottom - 40 * (fbm(X[0], X[0] * 0 + 50, seed, 128, 5, .55, W) - .5) * 2
    q = Shapes()
    for x, u, s in scatter(seed + 1, 26): L = 14 + 70 * u ** 2; y0 = up[int(x * D) % (W * D)] - 6; q.wrap(lambda p: p.path([(x, y0), (x + 1, y0 + L * .5), (x, y0 + L)], [3 + L * .13, 1.5 + L * .06, .3]))
    for x, u, s in scatter(seed + 2, 18): L = 10 + 46 * u ** 2; y0 = dn[int(x * D) % (W * D)] + 6; q.wrap(lambda p: p.path([(x, y0), (x, y0 - L * .5), (x + 1, y0 - L)], [4 + L * .15, 2 + L * .07, .4]))
    m = np.maximum(q.array(), np.maximum(smooth(.5, -.5, Y - up[None]), smooth(-.5, .5, Y - dn[None]))); c, m = layer(m, col, fog, rim=rim, seed=seed, tex=.4, **k)
    if crystals:
        g = Shapes()
        for x, u, s in scatter(seed + 3, crystals):
            rr = np.random.default_rng(s); y0 = dn[int(x * D) % (W * D)] + 5 if s % 3 else up[int(x * D) % (W * D)] - 5; a0 = 180 if s % 3 else 0
            for j in range(5): a = a0 + rr.uniform(-42, 42); L = rr.uniform(9, 30); p0 = (x + j * 3 - 6, y0); g.wrap(lambda p: p.poly(step(p0, 2.2, a + 90), step(step(p0, L * .8, a), 2.4, a + 90), step(p0, L, a), step(step(p0, L * .8, a), 2.4, a - 90), step(p0, 2.2, a - 90)))
        k2 = g.array(); f = fbm(X, Y, seed, 8, 3, .5, W); c = lerp(c, C(*glow) * (.45 + .75 * f)[..., None], k2[..., None]); c += np.clip(blur(k2, 9 * D) * 1.5, 0, 1)[..., None] * C(*glow) * .4; m = np.maximum(m, k2)
    return c, m


def hall(seed, base, col, fog, rim, pitch=128, lamp=(255, 150, 60), banners=True, **k):
    """A colonnade with tall arches, banners and hanging braziers."""
    q = Shapes(); n = W // pitch; w = pitch * .17
    q.wrap(lambda p: (p.poly((0, 0), (W, 0), (W, 46), (0, 46)), p.poly((0, base), (W, base), (W, H), (0, H))))
    for i in range(n):
        x = i * pitch
        def col_(p):
            p.poly((x - w / 2, base), (x - w * .42, 60), (x + w * .42, 60), (x + w / 2, base)); p.poly((x - w * .8, base), (x - w * .62, base - 14), (x + w * .62, base - 14), (x + w * .8, base)); p.poly((x - w * .85, 44), (x - w * .5, 74), (x + w * .5, 74), (x + w * .85, 44))
            for s in (0, 1): # Arch spandrels
                e = [(x + (pitch if s else 0) + (-1 if s else 1) * (pitch / 2) * (1 - cos(t * pi / 2 / 8)), 46 + 46 * (1 - sin(t * pi / 2 / 8))) for t in range(9)]; p.poly((x + (pitch if s else 0), 44), (x + pitch / 2, 44), *e[::-1])
        q.wrap(col_)
    c, m = layer(q.array(), col, fog, rim=rim, seed=seed, tex=.3, **k); by = (Y * 2 / 14).astype(int); joint = ((Y * 1 % 14) < .7) | (((X + (Y // 14 % 2) * 11) % 22) < .7); c *= np.where(joint, .78, 1)[..., None]
    if banners:
        b, t = Shapes(), Shapes()
        for i in range(n):
            x = i * pitch + pitch / 2; b.wrap(lambda p: p.poly((x - 13, 40), (x + 13, 40), (x + 13, 128), (x, 114), (x - 13, 128))); t.wrap(lambda p: [p.poly((x - 7 + j, 96 - j * 13), (x, 80 - j * 13), (x + 7 - j, 96 - j * 13)) for j in range(3)])
        kb, kt = b.array(), t.array(); fold = .75 + .35 * np.sin(X * pi * 2 / 8); c = lerp(c, C(112, 18, 32) * fold[..., None], kb[..., None]); c = lerp(c, C(196, 138, 66) * fold[..., None], kt[..., None]); m = np.maximum(m, kb)
    if lamp:
        g = np.zeros_like(X); core = np.zeros_like(X)
        for i in range(n):
            for ox in (-W, 0, W): d = np.hypot(X - i * pitch - ox, (Y - 132) * .8); g += np.exp(-d / 30); core += np.exp(-(np.hypot((X - i * pitch - ox) * 1.6, Y - 130) / 4.4) ** 2)
        c += (g * .55)[..., None] * C(*lamp); c = lerp(c, C(255, 232, 176), np.clip(core, 0, 1)[..., None])
    return c, m


def shafts(c, col, seed, a=.3, slope=.7):
    n = smooth(.5, .8, fbm(X - Y * slope, X * 0, seed, 64, 4, .6, W)) * smooth(300, 40, Y); return c + (n * a)[..., None] * C(*col)


def shine(l, col, seed, a=.24):
    """Moonlight falling between the trees."""
    c, m = l; return shafts(c, col, seed, a, .55), m


def fore(kind, seed, col=(7, 9, 20)):
    """Near, out-of-focus shapes along the bottom of the screen."""
    q = Shapes(1); r = np.random.default_rng(seed)
    for x, u, s in scatter(seed, 13, 1):
        if kind == 'rock': q.wrap(lambda p: p.curve([(x - 40, H + 9), (x - 26, H - 12 - 20 * u), (x + 4, H - 20 - 24 * u), (x + 32, H - 9), (x + 44, H + 9)]))
        if kind == 'pine': q.wrap(pine, x, H + 34, 60 + 22 * u, s)
        if kind == 'thorn': q.wrap(dead_tree, x, H + 6, 34 + 22 * u, s)
        if kind == 'spike': q.wrap(lambda p: p.poly((x - 5, H + 5), (x, H - 22 - 26 * u), (x + 5, H + 5)))
    if kind in ('pine', 'thorn'): # Boughs leaning in from above
        for x, u, s in scatter(seed + 5, 5, 1):
            rr = np.random.default_rng(s); a0 = rr.uniform(-62, 62)
            pts, a = [(x, -9)], a0
            for i in range(9): a *= .88; pts.append(step(pts[-1], (34 + 40 * u) / 9, a))
            def bough(p):
                p.path(pts, [2.4 - i * .24 for i in range(10)])
                for i in range(1, 10):
                    rn = np.random.default_rng(s + i)
                    for d in (-1, 1):
                        for f in ((.0, .5) if kind == 'pine' else (.0,)):
                            q0 = (lerp(pts[i - 1][0], pts[i][0], f), lerp(pts[i - 1][1], pts[i][1], f)); n = (13 - i) * (1.0 if kind == 'pine' else 1.5) * rn.uniform(.8, 1.2)
                            if kind == 'pine' or rn.random() < .55: p.path([q0, step(q0, n, a0 * .5 + d * rn.uniform(34, 52)), step(step(q0, n, a0 * .5 + d * 42), n * .5, d * 14)], [1.3, .9, .15] if kind == 'pine' else [.9, .5, .1])
            q.wrap(bough)
    if kind in ('rock', 'spike'):
        for x, u, s in scatter(seed + 5, 9, 1): q.wrap(lambda p: p.path([(x, -4), (x + 1, 8 + 12 * u), (x, 16 + 30 * u)], [6 + 4 * u, 3 + 2 * u, .3]))
    ground = smooth(-1, 1, Y - (H - 7 - 8 * fbm(X[0], X[0] * 0, seed, 64, 4, .5, W))[None]); m = blur(np.maximum(q.array(), ground), 2.1 * D); return np.broadcast_to(C(*col), m.shape + (3,)), m


N, ICE = (150, 190, 250), (170, 226, 255)
THEMES = {
    'village': lambda: [sky((8, 14, 38), (26, 46, 92), (92, 112, 158), 3, (720, 62, 21, (246, 236, 214)), 1, ((62, 82, 132), .5), ((90, 70, 60), 214, 44)),
                        mountains(ridge(172, 92, 11), (44, 62, 104), (186, 206, 244), (88, 108, 156), 11), buildings(town(226, (38, 66), (20, 34)), 21, 11, 226, (30, 40, 72), (66, 84, 130), N, snow=1, fog_y=(212, 310)),
                        forest(31, 19, 252, (58, 128), (20, 32, 60), (44, 62, 104), (128, 166, 228), snow=.7, fog_y=(216, 320)), fore('pine', 1)],
    'snowfall': lambda: [sky((9, 18, 42), (34, 62, 102), (128, 152, 184), 5, (300, 74, 26, (228, 238, 255)), .5, ((110, 132, 170), .7)),
                         shine(forest(41, 34, 236, (90, 172), (88, 116, 156), (134, 158, 190), (176, 200, 234), snow=.55, fog_y=(110, 262)), (210, 228, 255), 41), shine(forest(43, 20, 250, (130, 220), (48, 72, 110), (98, 124, 162), (150, 180, 226), snow=.7, fog_y=(140, 300)), (190, 214, 255), 43, .16),
                         forest(47, 9, 268, (190, 280), (19, 32, 58), (46, 68, 106), (92, 126, 186), snow=.5, fog_y=(190, 330)), fore('pine', 2)],
    'river': lambda: [sky((12, 24, 62), (52, 88, 138), (196, 176, 170), 7, (560, 128, 15, (255, 226, 180)), .6, ((150, 140, 170), .5), ((120, 74, 44), 190, 36), (((40, 150, 130), 84),)),
                      mountains(ridge(176, 116, 13), (62, 88, 132), (214, 226, 248), (170, 170, 190), 13), river_ice(), forest(53, 18, 258, (44, 108), (15, 31, 54), (54, 86, 122), ICE, snow=.9, fog_y=(226, 330)), fore('rock', 3)],
    'abandoned': lambda: [sky((10, 14, 26), (34, 44, 62), (104, 108, 116), 9, (430, 84, 34, (222, 220, 196)), .4, ((70, 76, 92), .8)),
                          forest(61, 24, 226, (60, 130), (62, 70, 88), (100, 106, 118), (160, 170, 190), dead=1, fog_y=(150, 262)), buildings(town(240, (54, 92), (26, 46), True), 63, 9, 240, (34, 38, 54), (78, 84, 100), (150, 166, 196), snow=1, lamp=(150, 210, 150), lamp_a=.45, fog_y=(196, 300)),
                          forest(67, 11, 262, (110, 200), (13, 16, 27), (40, 46, 62), (120, 138, 172), dead=.85, snow=.7, fog_y=(210, 330)), fore('thorn', 4)],
    'cavern': lambda: [cave_back(), cavern(71, 66, 262, (34, 68, 108), (56, 112, 152), ICE, 9, (120, 224, 255), fog_y=(130, 330), fog_a=.6), cavern(73, 44, 276, (17, 38, 68), (34, 78, 118), (130, 206, 246), 6, (90, 190, 255), fog_y=(170, 340), fog_a=.6),
                       cavern(79, 16, 296, (8, 18, 36), (14, 34, 62), (90, 160, 214), 0, fog_y=(200, 340), fog_a=.6), fore('rock', 5, (4, 9, 20))],
    'mountains': lambda: [sky((6, 12, 36), (30, 56, 112), (150, 170, 208), 11, (820, 70, 17, (240, 244, 255)), 1.6, ((132, 150, 196), .55), None, (((60, 190, 160), 96), ((90, 90, 210), 60))),
                          mountains(ridge(150, 150, 17), (70, 92, 142), (206, 220, 250), (150, 170, 208), 17, (130, 270)), mountains(ridge(196, 136, 19), (44, 62, 106), (178, 200, 242), (112, 134, 182), 19, (170, 300)),
                          mountains(ridge(246, 110, 23, 128), (20, 30, 58), (128, 156, 210), (62, 82, 130), 23, (220, 330)), fore('rock', 6)],
    'shadow': lambda: [sky((5, 8, 20), (20, 24, 52), (62, 52, 88), 13, (640, 70, 24, (190, 176, 226)), .3, ((40, 38, 70), .9)),
                       shine(forest(81, 24, 236, (120, 210), (58, 54, 96), (74, 64, 108), (120, 116, 178), dead=.7, fog_y=(100, 260)), (170, 150, 235), 81, .3), forest(83, 18, 252, (170, 260), (22, 22, 44), (44, 40, 72), (100, 100, 164), dead=.8, fog_y=(160, 310)),
                       eyes(forest(87, 9, 270, (210, 290), (7, 8, 19), (24, 22, 44), (78, 80, 140), dead=.9, fog_y=(220, 350))), fore('thorn', 7, (3, 4, 11))],
    'fortress': lambda: [sky((9, 11, 32), (38, 36, 80), (150, 92, 98), 15, (250, 60, 20, (255, 222, 196)), .7, ((86, 64, 106), .7), ((130, 58, 34), 206, 40)),
                         mountains(ridge(190, 90, 29), (60, 52, 92), (170, 160, 204), (128, 86, 104), 29), buildings(castle(238, (26, 42), (70, 140)), 91, 8, 238, (40, 32, 62), (96, 62, 86), (214, 170, 196), snow=.9, fog_y=(190, 310)),
                         buildings(castle(268, (46, 66), (90, 140)), 93, 5, 268, (18, 16, 34), (52, 36, 58), (170, 140, 190), snow=.9, fog_y=(220, 340)), fore('spike', 8)],
    'dark': lambda: [sky((12, 4, 16), (60, 14, 30), (190, 66, 36), 17, (500, 88, 40, (255, 132, 84)), .2, ((48, 16, 30), .95), ((170, 60, 20), 214, 44)),
                     mountains(ridge(182, 150, 37, 128), (58, 24, 40), (120, 56, 62), (150, 56, 40), 37), buildings(castle(244, (22, 36), (100, 190), True), 95, 9, 244, (32, 13, 27), (110, 36, 34), (255, 130, 90), lamp=(255, 110, 40), fog_y=(190, 310)),
                     forest(97, 12, 266, (90, 190), (11, 6, 14), (60, 20, 26), (214, 90, 66), dead=1, fog_y=(224, 340)), fore('spike', 9, (6, 2, 8))],
    'throne': lambda: [sky((10, 6, 24), (54, 20, 46), (206, 96, 52), 19, (512, 104, 44, (255, 190, 130)), .4, ((60, 22, 44), .9), ((160, 66, 24), 216, 40)),
                       buildings(castle(240, (20, 34), (70, 150), True), 99, 9, 240, (44, 20, 40), (140, 62, 54), (255, 150, 110), fog_y=(180, 300)), hall(101, 262, (38, 24, 44), (96, 44, 50), (255, 180, 130), 128, None, False, fog_y=(200, 330)),
                       hall(103, 284, (15, 10, 22), (44, 22, 34), (240, 150, 100), 256, fog_y=(230, 350)), fore('spike', 10, (6, 3, 9))],
}


def river_ice():
    line = 214 + 5 * (fbm(X[0], X[0] * 0, 5, 128, 4, .5, W) - .5); m = smooth(-.5, .5, Y - line[None]); d = np.clip((Y - line[None]) / 60, 0, 1)
    crack = smooth(.93, .985, fbm(X, Y * 3.4, 6, 64, 5, .5, W, True)); sheen = smooth(.4, .8, fbm(X * 1, Y * 7, 8, 64, 5, .55, W)); c = lerp(C(150, 164, 186), C(38, 84, 122), d[..., None]); c = lerp(c, C(232, 226, 226), (sheen * .5 * (1 - d))[..., None]); return lerp(c, C(228, 244, 255), (crack * .7)[..., None]), m


def cave_back():
    n = fbm(X, Y, 3, 128, 6, .58, W, True); c = lerp(C(10, 26, 50), C(40, 92, 132), (n * smooth(330, 60, np.hypot((X - 512) * .55, Y - 120)))[..., None]); return shafts(c, (120, 200, 235), 4, .55), None


def eyes(l):
    c, m = l; r = np.random.default_rng(3); e = Shapes(1)
    for i in range(16):
        x, y = r.uniform(0, W), r.uniform(150, 226); e.wrap(lambda p: [p.poly((x + s * 2.6 - 1.4, y - .9 * -s), (x + s * 2.6 + 1.4, y - .9 * s), (x + s * 2.6, y + .9)) for s in (-1, 1)])
    k = e.array(); c = lerp(c, C(255, 196, 90), k[..., None]) + np.clip(blur(k, 2.4 * D) * 2, 0, 1)[..., None] * C(200, 110, 30) * .6; return c, np.maximum(m, k)


def save(name, i, rgb, a, quality=80):
    path = ASSETS / f'scenery/{name}_{i}.webp'; path.parent.mkdir(parents=True, exist_ok=True); rgb = np.clip(rgb + (np.random.default_rng(1).random(rgb.shape[:2])[..., None] - .5) * 1.5, 0, 255).astype('uint8')
    im = Image.fromarray(rgb, 'RGB')
    if a is not None: im = Image.fromarray(np.dstack([rgb, (np.clip(a, 0, 1) * 255).astype('uint8')]), 'RGBA')
    im.save(path, quality=quality, method=4); return im


def paint(name):
    parts = THEMES[name](); parts = parts if len(parts) == 5 else parts; out = Image.new('RGBA', (W * D, H * D)); kb = 0
    for i, (rgb, a) in enumerate(parts): im = save(name, i, rgb, a).convert('RGBA'); out.alpha_composite(im); kb += (ASSETS / f'scenery/{name}_{i}.webp').stat().st_size // 1024
    print(name, len(parts), 'layers', kb, 'KB', flush=True); return name, out.resize((960, 281)).convert('RGB')


if __name__ == '__main__':
    with Pool(4) as pool: shots = pool.map(paint, sys.argv[1:] or list(THEMES), chunksize=1)
    if '--' not in sys.argv:
        import os
        if os.environ.get('PREVIEW'):
            o = Image.new('RGB', (1930, 286 * ((len(shots) + 1) // 2)))
            for i, (_, s) in enumerate(shots): o.paste(s, (i % 2 * 966, i // 2 * 286))
            o.save(os.environ['PREVIEW'])
