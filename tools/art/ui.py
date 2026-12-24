"""Paints interface artwork: round controls, icons, panels, overlays, the logo and the app icons.
Needs the fonts from node_modules (npm install).  Run: python3 tools/art/ui.py
"""
from math import cos, pi, sin
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from paint import ASSETS, Canvas, blur, fbm, lerp, pack, smooth, step

D = 3; ROOT = ASSETS.parents[1]; GOLD, GOLD_L, ICE = (206, 156, 78), (255, 240, 190), (232, 242, 255)


def ring(kind):
    """Glass disc behind a control. kind: idle, held or spent (waiting to be ready again)."""
    n = 72; y, x = np.mgrid[0:n * D, 0:n * D].astype('float32') / D; r = np.hypot(x - 36, y - 36); held = kind == 'held'; a = smooth(33.4, 32.6, r)
    fill = lerp(np.array((10, 15, 32), 'float32'), np.array((54, 74, 116), 'float32') if not held else np.array((206, 150, 76), 'float32'), (np.clip((52 - y) / 52, 0, 1) ** 1.7 * .85)[..., None])
    edge = np.exp(-((r - 31.4) / .85) ** 2) * (.62 + .38 * np.clip(-(y - 36) / 32, -1, 1)); bloom = np.exp(-((r - 31.4) / 4) ** 2) * (.5 if held else .16); shine = smooth(24, 27, r) * smooth(30, 27.6, r) * smooth(30, 10, y) * .28
    col = np.array((255, 236, 186) if held else (226, 236, 255), 'float32'); mix = np.clip(edge + shine + bloom * a, 0, 1)[..., None]; alpha = np.maximum(a * (.66 if held else .5) + edge * .5, bloom); rgb = np.where((r > 32.8)[..., None], col, lerp(fill, col, mix))
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), np.clip(alpha, 0, 1) * 255]).astype('uint8'), 'RGBA')


def icon(name):
    c = Canvas(32, 32, D); col, rim = ICE, (255, 255, 255); P = lambda fn, k=col, **o: c.part(fn, k, rim, **{**dict(rim_w=.5, body=.35), **o})
    if name == 'left': P(lambda q: q.poly((22, 6), (8, 16), (22, 26), (18, 16)))
    if name == 'right': P(lambda q: q.poly((10, 6), (24, 16), (10, 26), (14, 16)))
    if name == 'jump': P(lambda q: (q.poly((16, 4), (27, 16), (16, 12), (5, 16)), q.poly((16, 14), (27, 26), (16, 22), (5, 26))))
    if name == 'sword':
        P(lambda q: q.poly((26, 3), (28.6, 5.6), (12.6, 22), (9.8, 19.2))); P(lambda q: q.limb((7, 17), (15, 25), 1.4, 1.4), GOLD); P(lambda q: q.limb((10, 22), (5, 27), 1.5, 1.7), (150, 36, 44))
    if name == 'star': P(lambda q: (q.poly(*[step((16, 16), 13 if i % 2 == 0 else 4.4, i * 45 + (8 if i % 2 == 0 else 0)) for i in range(8)]), q.dot((16, 16), 2.2, fill=0)))
    if name == 'pause': P(lambda q: (q.limb((11, 8), (11, 24), 2.4, 2.4), q.limb((21, 8), (21, 24), 2.4, 2.4)))
    if name == 'play': P(lambda q: q.poly((9, 5), (26, 16), (9, 27)))
    if name == 'back': P(lambda q: q.path([(20, 7), (11, 16), (20, 25)], [2.1, 2.1, 2.1]))
    if name == 'home': P(lambda q: (q.poly((16, 5), (28, 16), (24.5, 16), (24.5, 27), (7.5, 27), (7.5, 16), (4, 16)), q.poly((13, 27), (13, 19), (19, 19), (19, 27), fill=0)))
    if name == 'retry':
        P(lambda q: q.path([(16 + 9.5 * cos(t), 16 + 9.5 * sin(t)) for t in np.linspace(-.6, 4.4, 18)], [1.9] * 18)); P(lambda q: q.poly((18.4, 9.6), (28.4, 11.6), (24.6, 2.4)))
    if name == 'gear': P(lambda q: ([q.limb((16, 16), step((16, 16), 12, i * 45), 2.6, 2.2) for i in range(8)], q.dot((16, 16), 9), q.dot((16, 16), 4, fill=0)))
    if name == 'levels': P(lambda q: [q.poly((x, y), (x + 9, y), (x + 9, y + 9), (x, y + 9)) for x in (5, 18) for y in (5, 18)])
    if name == 'info': P(lambda q: (q.dot((16, 7), 2.5), q.limb((16, 14), (16, 26), 2.4, 2.4)))
    if name == 'lock': P(lambda q: (q.path([(10, 15), (10, 9), (13, 5.4), (19, 5.4), (22, 9), (22, 15)], [1.7] * 6), q.poly((6, 14), (26, 14), (26, 28), (6, 28)), q.dot((16, 20), 2.2, fill=0), q.limb((16, 20), (16, 24), 1, 1, fill=0)), (150, 168, 208))
    if name == 'check': P(lambda q: q.path([(6, 17), (13, 24), (26, 8)], [2.2, 2.4, 2.2]), (150, 226, 160))
    if name == 'install': P(lambda q: (q.limb((16, 5), (16, 17), 2, 2), q.poly((8, 14), (24, 14), (16, 22)), q.path([(6, 21), (6, 27), (26, 27), (26, 21)], [1.6] * 4)))
    if name == 'share': P(lambda q: (q.limb((16, 6), (16, 19), 1.4, 1.4), q.path([(11, 9), (16, 4), (21, 9)], [1.4] * 3), q.path([(11, 13), (7, 13), (7, 28), (25, 28), (25, 13), (21, 13)], [1.4] * 6)))
    if name == 'plus': P(lambda q: (q.path([(7, 7), (25, 7), (25, 25), (7, 25), (7, 7)], [1.3] * 5), q.limb((16, 11), (16, 21), 1.3, 1.3), q.limb((11, 16), (21, 16), 1.3, 1.3)))
    if name == 'expand': P(lambda q: [q.path([(16 + sx * 5, 16 + sy * 11), (16 + sx * 11, 16 + sy * 11), (16 + sx * 11, 16 + sy * 5)], [1.6] * 3) for sx in (-1, 1) for sy in (-1, 1)])
    if name == 'dash': P(lambda q: (q.poly((29, 16), (16, 6), (19.6, 13.4), (12, 13.4), (12, 18.6), (19.6, 18.6), (16, 26)), [q.limb((3, y), (9.4 - abs(y - 16) * .2, y), .5, 1.1) for y in (11, 16, 21)]))
    if name == 'cloak':
        P(lambda q: q.curve([(16, 3), (22, 6), (24, 13), (27, 27), (21, 24.6), (16, 28.6), (11, 24.6), (5, 27), (8, 13), (10, 6)])); c.flat(lambda q: q.curve([(16, 7), (20, 9.4), (20.4, 14), (16, 17.4), (11.6, 14), (12, 9.4)]), (12, 18, 36))
        for x in (13.7, 18.3): c.flat(lambda q: q.dot((x, 12.2), 1.2, .8), (150, 226, 255))
    if name == 'storm':
        for a in range(0, 360, 60): P(lambda q: (q.limb((16, 16), step((16, 16), 13, a), 1.3, .8), [q.limb(step((16, 16), 7.6, a), step(step((16, 16), 7.6, a), 5, a + s), 1, .5) for s in (-50, 50)]), (206, 234, 255))
    if name == 'fan':
        for a, k in ((52, .62), (90, .8), (128, .62)): m = step((3, 16), 20, a); P(lambda q: q.poly(*[step(m, (9 if i % 2 == 0 else 3) * k, i * 45 + 10) for i in range(8)]))
    if name == 'edge':
        P(lambda q: q.poly((27, 3), (29, 5), (14, 24), (9.6, 21))); P(lambda q: q.limb((7, 18), (15.6, 26), 1.3, 1.3), GOLD); P(lambda q: q.limb((10, 23), (5, 28), 1.4, 1.6), (150, 36, 44)); P(lambda q: [q.limb((21 + d, 20 + d), (25 + d, 16 + d), .8, .2) for d in (0, 4)], (255, 214, 130))
    if name == 'heartPlus': P(lambda q: q.poly(*[(16 + 12 * sin(t) ** 3, 14.6 - 11 * (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) / 17) for t in np.linspace(0, 2 * pi, 40)]), (196, 30, 46)); P(lambda q: (q.limb((16, 9), (16, 19), 1.4, 1.4), q.limb((11, 14), (21, 14), 1.4, 1.4)))
    if name == 'skills': P(lambda q: q.poly(*[step((16, 16.8), 13 if i % 2 == 0 else 5.6, 180 + i * 36) for i in range(10)]), (240, 188, 84))
    return c.done()


def heart(full):
    c = Canvas(24, 22, D); pts = [(12 + 9.6 * (16 * sin(t) ** 3) / 16, 10 - 9 * (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) / 17) for t in np.linspace(0, 2 * pi, 40)]
    c.part(lambda q: q.poly(*pts), (176, 24, 40) if full else (32, 36, 58), (255, 170, 150) if full else (120, 134, 176), rim_w=.8, body=.8)
    if full: c.flat(lambda q: q.dot((8, 6.6), 2.4, 1.5), (255, 232, 226), .8, soft=.5)
    return c.done()


def plate(w, h, kind='panel'):
    """Nine-slice glass: a soft shadow, a dark gradient body and one bright hairline along the top."""
    W, H = w * D, h * D; y, x = np.mgrid[0:H, 0:W].astype('float32') / D; pad, rad = 3.2, 4.2; dx, dy = np.abs(x - w / 2) - (w / 2 - pad - rad), np.abs(y - h / 2) - (h / 2 - pad - rad); d = np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) + np.minimum(np.maximum(dx, dy), 0) - rad
    v = np.clip((y - pad) / (h - 2 * pad), 0, 1); looks = dict(panel=((30, 42, 76), (9, 14, 31), (232, 196, 128), .95), card=((26, 36, 64), (10, 15, 32), (140, 168, 224), .9), button=((38, 52, 90), (17, 25, 50), (166, 192, 240), .92), hot=((196, 40, 50), (92, 14, 30), (255, 214, 160), .98)); top, low, line, al = looks[kind]
    body = lerp(np.array(top, 'float32'), np.array(low, 'float32'), v[..., None] ** .8); inside = smooth(.35, -.35, d); sheen = smooth(-4.5, -.6, d) * (1 - v) ** 2 * .22; edge = np.exp(-((d + .55) / .42) ** 2) * (.95 - .72 * v); rgb = lerp(body, np.array(line, 'float32'), np.clip(edge + sheen, 0, 1)[..., None]); shade = np.exp(-(np.maximum(d, 0) / 1.5) ** 1.4) * .5
    if kind == 'hot': rgb = rgb + (np.exp(-((v - 1) / .22) ** 2) * inside)[..., None] * np.array((60, 18, 8), 'float32')
    alpha = np.maximum(inside * al, shade * (1 - inside)); rgb = np.where((inside > .02)[..., None], rgb, np.array((3, 5, 14), 'float32')); return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype('uint8'), 'RGBA')


def stroke(col=((206, 30, 44), (120, 12, 28)), seed=3, w=230, h=40):
    """One dry sweep of a brush."""
    y, x = np.mgrid[0:h * D, 0:w * D].astype('float32') / D; u = x / w; mid = h / 2 + 2.4 * np.sin(u * 2.6 + .4); half = h * .36 * smooth(0, .06, u) * (1 - .5 * smooth(.55, 1, u)); hair = fbm(x * .12, y * 1.6 + 20, seed, 4, 4, .6); dry = smooth(.35, 1.02, u) ** 1.3; d = np.abs(y - mid) - half * (.82 + .36 * hair); a = smooth(.7, -.7, d) * smooth(dry * 1.02 - .12, dry * 1.02 + .12, hair + .16 * (1 - u)) * smooth(1, .93, u)
    c = lerp(np.array(col[0], 'float32'), np.array(col[1], 'float32'), np.clip(u * .8 + (hair - .5) * .5, 0, 1)[..., None]); return Image.fromarray(np.dstack([np.clip(c, 0, 255), np.clip(a, 0, 1) * 255]).astype('uint8'), 'RGBA')


def medallion():
    """The hero's face in a ring, for the HUD."""
    import cast
    if not cast.PARTS: cast.build()
    n = 40; im = Image.new('RGBA', (n * D * 2, n * D * 2)); y, x = np.mgrid[0:im.height, 0:im.width].astype('float32') / (D * 2); r = np.hypot(x - 20, y - 20); body = lerp(np.array((44, 62, 108), 'float32'), np.array((10, 14, 30), 'float32'), np.clip(y / 40, 0, 1)[..., None]); edge = np.exp(-((r - 17.6) / .8) ** 2); rgb = lerp(body, np.array((240, 204, 136), 'float32'), (edge * (.95 - .5 * y / 40))[..., None]); base = Image.fromarray(np.dstack([rgb, smooth(18.6, 18, r) * 255]).astype('uint8'), 'RGBA')
    def put(name, px, py, k, turn=0):
        w, h, (ox, oy), fn = cast.PARTS['ninja-' + name]; c = Canvas(w, h, k, 3); fn(c, lambda a, b: (ox + a, oy + b)); p = c.done(); im.alpha_composite(p, (int(px * D * 2 - ox * k), int(py * D * 2 - oy * k)))
    k = 15.5; put('tip', 11.5, 16.5, k); put('head', 20, 32, k); put('eyes', 24, 20, k); mask = np.asarray(im, 'float32').copy(); mask[..., 3] *= smooth(17.4, 16.8, r); base.alpha_composite(Image.fromarray(mask.astype('uint8'), 'RGBA')); return base.resize((n * D, n * D), Image.LANCZOS)


def bar(kind):
    c = Canvas(24, 10, D)
    if kind == 'track': c.part(lambda q: q.limb((5, 5), (19, 5), 3.4, 3.4), (18, 26, 50), (130, 150, 200), rim_w=.4, rim_a=.5)
    else: c.part(lambda q: q.limb((5, 5), (19, 5), 2.6, 2.6), (206, 150, 70) if kind == 'fill' else (184, 30, 42), (255, 244, 200), rim_w=.6, body=.8)
    return c.done()


def knob(): c = Canvas(18, 18, D); c.part(lambda q: q.dot((9, 9), 7.6), GOLD, GOLD_L, rim_w=.9, body=.7); c.part(lambda q: q.dot((9, 9), 4), (120, 24, 34), (255, 160, 140), rim_w=.6, body=.7); return c.done()


def flourish():
    c = Canvas(120, 14, D)
    for s in (-1, 1): c.part(lambda q: (q.path([(60 + s * 10, 7), (60 + s * 34, 6), (60 + s * 58, 7)], [.7, .5, .1]), q.path([(60 + s * 12, 7), (60 + s * 18, 2.6), (60 + s * 23, 5)], [.6, .5, .2])), GOLD, GOLD_L, rim_w=.3)
    for i in range(6): a = i * 60; c.part(lambda q: (q.limb((60, 7), step((60, 7), 6, a), .55, .4), [q.limb(step((60, 7), 3.8, a), step(step((60, 7), 3.8, a), 1.8, a + d), .35, .25) for d in (-55, 55)]), ICE, (255, 255, 255), rim_w=.3)
    return c.done()


def font(px, weight=900): return ImageFont.truetype(str(ROOT / f'node_modules/@fontsource/cinzel/files/cinzel-latin-{weight}-normal.woff2'), px)


def word(text, px, top, low, snow=True, seed=1):
    """Metal lettering with settled snow."""
    f = font(px); l, t, r, b = f.getbbox(text); pad = px // 3; W, H = r - l + pad * 2, b - t + pad * 2; m = Image.new('L', (W, H)); ImageDraw.Draw(m).text((pad - l, pad - t), text, font=f, fill=255); a = np.asarray(m, 'float32') / 255; y, x = np.mgrid[0:H, 0:W].astype('float32')
    v = np.clip((y - pad) / (b - t), 0, 1); c = lerp(np.array(top, 'float32'), np.array(low, 'float32'), v[..., None]); c *= (.9 + .3 * fbm(x, y, seed, 32, 5))[..., None]; k = px / 60; gy, gx = np.gradient(blur(a, 1.4 * k)); lit = np.clip((gx * .5 + gy * .86) * 5 * k, -1, 1); c = c * (1 + .7 * np.clip(lit, -1, 0))[..., None]; c = lerp(c, np.array((255, 248, 226), 'float32'), np.clip(lit, 0, 1)[..., None] * .85)
    out = np.dstack([c, a * 255])
    if snow:
        s = np.zeros_like(a); d = int(px * .1); above = np.clip(a - np.roll(a, d, 0), 0, 1); bulge = np.clip(np.roll(a, -int(px * .035), 0) - a, 0, 1); s = np.clip(blur(np.maximum(above * smooth(.35, .6, fbm(x, y, seed + 3, 16 * k, 3)), bulge * .9), .9 * k) * 1.7 - .35, 0, 1); out[..., :3] = lerp(out[..., :3], np.array((236, 243, 255), 'float32'), s[..., None]); out[..., 3] = np.maximum(out[..., 3], s * 255)
    glow = blur(np.pad(a, 0), px * .1); base = np.zeros_like(out); base[..., :3] = (6, 9, 22); base[..., 3] = np.clip(glow * 2.0, 0, 1) * 215; im = Image.fromarray(base.astype('uint8'), 'RGBA'); im.alpha_composite(Image.fromarray(np.clip(out, 0, 255).astype('uint8'), 'RGBA')); return im


def logo():
    a, b = word('CHRISTMAS', 78, (255, 236, 186), (178, 112, 48), True, 4), word('ARASHI', 190, (246, 86, 74), (112, 12, 28), True, 9); W = max(a.width, b.width); o = Image.new('RGBA', (W, a.height + b.height - 96)); o.alpha_composite(b, ((W - b.width) // 2, a.height - 96)); o.alpha_composite(a, ((W - a.width) // 2, 0)); o = o.crop(o.getbbox()); o.save(ASSETS / 'ui/logo.webp', quality=90); print('logo', o.size)


def overlays():
    y, x = np.mgrid[0:144, 0:256].astype('float32'); d = np.hypot((x - 127.5) / 128, (y - 71.5) / 72); a = smooth(.62, 1.45, d) * .85; Image.fromarray(np.dstack([np.full_like(a, 2), np.full_like(a, 4), np.full_like(a, 14), a * 255]).astype('uint8'), 'RGBA').save(ASSETS / 'fx/vignette.webp', lossless=True)
    y, x = np.mgrid[0:256, 0:256].astype('float32'); a = smooth(9, 34, np.hypot(x - 127.5, y - 127.5)); Image.fromarray(np.dstack([a * 0 + 2, a * 0 + 3, a * 0 + 10, a * 255]).astype('uint8'), 'RGBA').save(ASSETS / 'fx/dark.webp', quality=90)
    y, x = np.mgrid[0:160, 0:1024].astype('float32'); n = fbm(x, y * 2.2, 5, 256, 5, .55, 1024); a = smooth(.42, .8, n) * np.sin(np.pi * y / 160) ** 1.4 * .8; Image.fromarray(np.dstack([a * 0 + 255] * 3 + [a * 255]).astype('uint8'), 'RGBA').save(ASSETS / 'fx/fog.webp', quality=70)


def medallion_head():
    """The hero's head, large, for the app icon."""
    import cast
    if not cast.PARTS: cast.build()
    k = 46; im = Image.new('RGBA', (30 * k, 26 * k))
    c = Canvas(30, 26, k, 2)
    for name, px, py, a in (('tip', 13.6, 11.6, .62), ('head', 16.5, 20, 0), ('eyes', 18.1, 15.1, 0)): cast.PARTS['ninja-' + name][3](c, lambda u, v: (px + u * cos(a) - v * sin(a), py + u * sin(a) + v * cos(a)))
    im = c.done()
    return im.crop(im.getbbox())


def app_icons():
    import json
    out = ROOT / 'public/icons'; out.mkdir(exist_ok=True); S = 1024; sky = Image.open(ASSETS / 'scenery/village_0.webp').convert('RGBA'); y, x = np.mgrid[0:S, 0:S].astype('float32'); bg = lerp(np.array((44, 74, 134), 'float32'), np.array((8, 12, 32), 'float32'), np.clip(np.hypot(x - 512, y - 430) / 720, 0, 1)[..., None]); d = np.hypot(x - 560, y - 400); moon = smooth(292, 288, d); bg = bg + (np.exp(-d / 330) * 110)[..., None] * np.array((1, .9, .7)); bg = lerp(bg, np.array((250, 236, 204), 'float32') * (.84 + .2 * fbm(x, y, 6, 256, 5))[..., None], moon[..., None])
    im = Image.fromarray(np.clip(bg, 0, 255).astype('uint8'), 'RGB').convert('RGBA'); hero = medallion_head(); k = 700 / hero.height; hero = hero.resize((int(hero.width * k), 700), Image.LANCZOS)
    g = Canvas(256, 256, 4); r = np.random.default_rng(3); g.part(lambda q: q.curve([(-10, 214), (50, 204), (128, 210), (200, 202), (266, 212), (270, 280), (-14, 280)]), (120, 144, 196), (255, 255, 255), rim_w=1.6, grain=.03); im.alpha_composite(hero, (512 - hero.width // 2 - 20, 168)); im.alpha_composite(g.done())
    for i in range(90): a = r.uniform(2, 7); cx, cy = r.uniform(0, S, 2); ImageDraw.Draw(im, 'RGBA').ellipse((cx - a, cy - a, cx + a, cy + a), fill=(255, 255, 255, int(r.uniform(60, 190))))
    im = im.convert('RGB'); im.save(out / 'maskable-512.png') if False else None
    for n in (192, 512): im.resize((n, n), Image.LANCZOS).save(out / f'icon-{n}.png'); im.resize((n, n), Image.LANCZOS).save(out / f'maskable-{n}.png')
    im.resize((180, 180), Image.LANCZOS).save(out / 'apple-touch-icon.png'); im.resize((64, 64), Image.LANCZOS).save(ROOT / 'public/favicon.png'); print('icons')


def splashes():
    """iOS launch pictures (one per common screen size, both ways up)."""
    out = ROOT / 'public/icons'; lg = Image.open(ASSETS / 'ui/logo.webp').convert('RGBA'); layers = [Image.open(ASSETS / f'scenery/village_{i}.webp').convert('RGBA') for i in range(4)]; base = Image.new('RGBA', layers[0].size)
    for l in layers: base.alpha_composite(l)
    for w, h in ((750, 1334), (828, 1792), (1170, 2532), (1179, 2556), (1290, 2796), (1206, 2622), (1320, 2868)):
        for W, H in ((h, w), (w, h)):
            k = max(H / base.height, W / base.width); b = base.resize((int(base.width * k) + 1, int(base.height * k) + 1)); x = min(b.width - W, max(0, int(720 * 2 * k - W * .6))); im = b.crop((x, 0, x + W, H)); lw = int(min(W * .72, H * .9)); l = lg.resize((lw, int(lg.height * lw / lg.width)), Image.LANCZOS); im.alpha_composite(l, ((W - lw) // 2, int(H * .3 - l.height * .3))); im.convert('RGB').save(out / f'splash-{W}x{H}.jpg', quality=72)
    print('splashes')


if __name__ == '__main__':
    f = {f'ring-{k}': ring(k) for k in ('idle', 'held')}
    f |= {f'icon-{n}': icon(n) for n in ('left', 'right', 'jump', 'sword', 'star', 'pause', 'play', 'back', 'home', 'retry', 'gear', 'levels', 'info', 'lock', 'check', 'install', 'share', 'plus', 'expand', 'dash', 'cloak', 'storm', 'fan', 'edge', 'heartPlus', 'skills')}
    f |= {'heart': heart(True), 'heartEmpty': heart(False), 'track': bar('track'), 'fill': bar('fill'), 'fillRed': bar('red'), 'knob': knob(), 'flourish': flourish(), 'medallion': medallion(), 'stroke': stroke(), 'strokeDark': stroke(((30, 42, 78), (12, 18, 38)), 9)}
    pack(f, 'ui/ui', 1024, 92); (ASSETS / 'ui').mkdir(exist_ok=True)
    for name, im in dict(button=plate(60, 40, 'button'), buttonHot=plate(60, 40, 'hot'), panel=plate(80, 80, 'panel'), card=plate(60, 60, 'card')).items(): im.save(ASSETS / f'ui/{name}.webp', lossless=True)
    overlays(); logo(); app_icons(); splashes()
