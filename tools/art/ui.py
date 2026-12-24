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
    """Glass disc behind a control. kind: idle or held."""
    n = 72; y, x = np.mgrid[0:n * D, 0:n * D].astype('float32') / D; r = np.hypot(x - 36, y - 36); held = kind == 'held'; a = smooth(33.2, 32.4, r)
    fill = lerp(np.array((22, 34, 66), 'float32'), np.array((66, 96, 150), 'float32') if not held else np.array((190, 132, 60), 'float32'), np.clip((60 - y) / 60, 0, 1)[..., None] ** 1.6)
    edge = np.exp(-((r - 31.2) / 1.0) ** 2); inner = np.exp(-((r - 27.4) / .5) ** 2) * .35; col = np.array((255, 232, 176) if held else (196, 216, 250), 'float32'); mix = np.clip(edge + inner, 0, 1)[..., None]
    alpha = a * (.62 if held else .42) + edge * .5; shadow = np.clip(np.exp(-((r - 32) / 2.2) ** 2) * (r > 32.4), 0, 1) * .4; rgb = lerp(fill, col, mix); alpha2 = np.maximum(alpha * a, shadow); rgb = np.where((a > .5)[..., None], rgb, 0)
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), np.clip(alpha2, 0, 1) * 255]).astype('uint8'), 'RGBA')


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
    return c.done()


def heart(full):
    c = Canvas(24, 22, D); pts = [(12 + 9.6 * (16 * sin(t) ** 3) / 16, 10 - 9 * (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) / 17) for t in np.linspace(0, 2 * pi, 40)]
    c.part(lambda q: q.poly(*pts), (176, 24, 40) if full else (32, 36, 58), (255, 170, 150) if full else (120, 134, 176), rim_w=.8, body=.8)
    if full: c.flat(lambda q: q.dot((8, 6.6), 2.4, 1.5), (255, 232, 226), .8, soft=.5)
    return c.done()


def plate(w, h, hot=False, gold=True, alpha=.86):
    """Nine-slice panel: dark frosted glass, a fine metal edge and cut corners."""
    n = 9; pts = lambda i: [(n + i * .4, i), (w - n - i * .4, i), (w - i, n + i * .4), (w - i, h - n - i * .4), (w - n - i * .4, h - i), (n + i * .4, h - i), (i, h - n - i * .4), (i, n + i * .4)]
    c = Canvas(w, h, D); edge, light = (GOLD, GOLD_L) if gold else ((104, 126, 176), (214, 228, 255)); c.flat(lambda q: q.poly(*pts(.4)), edge); c.flat(lambda q: q.poly(*pts(1.4)), (0, 0, 0)); im = c.done(); a = np.asarray(im, 'float32').copy(); y = np.mgrid[0:a.shape[0], 0:a.shape[1]][0] / a.shape[0]
    inside = (a[..., 0] < 40) & (a[..., 3] > 200); top, low = ((120, 34, 42), (58, 14, 28)) if hot else ((34, 50, 88), (13, 20, 42)); body = lerp(np.array(top, 'float32'), np.array(low, 'float32'), y[..., None]); a[..., :3] = np.where(inside[..., None], body, a[..., :3] * (1.25 - .5 * y[..., None])); a[..., 3] = np.where(inside, 255 * alpha, a[..., 3])
    im = Image.fromarray(np.clip(a, 0, 255).astype('uint8'), 'RGBA'); g = Canvas(w, h, D); g.flat(lambda q: q.path([p for p in pts(3)] + [pts(3)[0]], [.22] * 9), light, .4); im.alpha_composite(g.done()); return im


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


def app_icons():
    import json
    out = ROOT / 'public/icons'; out.mkdir(exist_ok=True); S = 1024; sky = Image.open(ASSETS / 'scenery/village_0.webp').convert('RGBA'); y, x = np.mgrid[0:S, 0:S].astype('float32'); bg = lerp(np.array((44, 74, 134), 'float32'), np.array((8, 12, 32), 'float32'), np.clip(np.hypot(x - 512, y - 430) / 720, 0, 1)[..., None]); d = np.hypot(x - 560, y - 400); moon = smooth(292, 288, d); bg = bg + (np.exp(-d / 330) * 110)[..., None] * np.array((1, .9, .7)); bg = lerp(bg, np.array((250, 236, 204), 'float32') * (.84 + .2 * fbm(x, y, 6, 256, 5))[..., None], moon[..., None])
    im = Image.fromarray(np.clip(bg, 0, 255).astype('uint8'), 'RGB').convert('RGBA'); import figures; p = dict(figures.ninja()['idle'][2]); p['sword'] = 128; p['arm'] = (30, 74); hero = figures.figure(p, figures.NINJA, density=14); box = hero.getbbox(); hero = hero.crop(box); k = 700 / hero.height; hero = hero.resize((int(hero.width * k), 700), Image.LANCZOS)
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
    f |= {f'icon-{n}': icon(n) for n in ('left', 'right', 'jump', 'sword', 'star', 'pause', 'play', 'back', 'home', 'retry', 'gear', 'levels', 'info', 'lock', 'check', 'install', 'share', 'plus', 'expand')}
    f |= {'heart': heart(True), 'heartEmpty': heart(False), 'track': bar('track'), 'fill': bar('fill'), 'fillRed': bar('red'), 'knob': knob(), 'flourish': flourish()}
    pack(f, 'ui/ui', 1024, 92); (ASSETS / 'ui').mkdir(exist_ok=True)
    for name, im in dict(button=plate(60, 36), buttonHot=plate(60, 36, True), panel=plate(80, 80, False, True, .93), card=plate(60, 60, False, False, .9)).items(): im.save(ASSETS / f'ui/{name}.webp', lossless=True)
    overlays(); logo(); app_icons(); splashes()
