"""Generates parallax layers, fog and snow in public/assets/backgrounds.
Every layer repeats seamlessly from left to right.
Run: python3 tools/generate_backgrounds.py
"""
import random
from math import pi, sin
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

OUT = Path(__file__).parent.parent / 'public/assets/backgrounds'
W, H = 640, 270
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16


def gradient(stops, steps=26):
    """Vertical gradient with ordered dithering, for a pixel art sky."""
    y = np.linspace(0, 1, H)[:, None]
    t = y * (steps - 1) + np.tile(BAYER, (H // 4 + 1, W // 4))[:H, :W]
    t = np.clip(np.floor(t) / (steps - 1), 0, 1)
    pos = np.linspace(0, 1, len(stops))
    rgb = np.stack([np.interp(t, pos, [s[k] for s in stops]) for k in range(3)], -1)
    return Image.fromarray(rgb.round().astype('uint8'), 'RGB').convert('RGBA')


def layer():
    im = Image.new('RGBA', (W, H))
    return im, ImageDraw.Draw(im)


def wrap(fn):
    for ox in (-W, 0, W):
        fn(ox)


def noise(x, seed, octaves=((1, 1.0), (2, .6), (5, .35), (11, .18))):
    rnd = random.Random(seed)
    return sum(a * sin(2 * pi * k * x / W + rnd.random() * 6.28) for k, a in octaves)


def stars(d, rnd, n, low, col=(170, 190, 232)):
    for _ in range(n):
        x, y = rnd.randrange(W), rnd.randrange(low)
        d.point([x, y], fill=col)
        if rnd.random() < .08:
            for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                d.point([x + a, y + b], fill=tuple(c * 2 // 3 for c in col))


def moon(im, x, y, r, halo, face, crater):
    glow = Image.new('RGBA', im.size); g = ImageDraw.Draw(glow)
    for k, a in ((3.0, 16), (2.2, 22), (1.55, 34)):
        g.ellipse([x - r * k, y - r * k, x + r * k, y + r * k], fill=halo + (a,))
        im.alpha_composite(glow); glow.paste((0, 0, 0, 0), (0, 0, *im.size))
    d = ImageDraw.Draw(im)
    d.ellipse([x - r, y - r, x + r, y + r], fill=face)
    for cx, cy, cr in ((-.35, -.2, .22), (.3, .25, .28), (.15, -.45, .13), (-.25, .45, .15)):
        d.ellipse([x + (cx - cr) * r, y + (cy - cr) * r, x + (cx + cr) * r, y + (cy + cr) * r], fill=crater)


def ridge(d, base, height, seed, col, cap=None):
    for x in range(W):
        y = round(base - height * (.5 + .28 * noise(x, seed)))
        d.line([x, y, x, H], fill=col)
        if cap:
            d.line([x, y, x, y + 3 + (x * 7 % 5)], fill=cap)


def pine(d, x, foot, th, col, snow):
    for k in range(7):
        y = foot - th + k * th / 8
        half = 3 + k * th / 30
        d.polygon([(x, y - th / 14), (x - half, y + th / 6), (x + half, y + th / 6)], fill=col)
        d.line([x - 1, y - 2, x - half * .8, y + th / 6 - 2], fill=snow)
        d.line([x - half, y + th / 6, x - half * .4, y + th / 6], fill=snow)
    d.rectangle([x - 1, foot - th / 7, x + 1, foot], fill=col)


def forest():
    rnd = random.Random(5)
    im = gradient([(16, 22, 56), (30, 46, 96), (62, 88, 146), (122, 146, 194)]); d = ImageDraw.Draw(im)
    stars(d, rnd, 110, 150)
    moon(im, 300, 64, 24, (170, 196, 255), (240, 242, 230), (214, 218, 214))
    im.save(OUT / 'forest_sky.png')

    im, d = layer()
    ridge(d, 215, 90, 3, (70, 94, 150), (132, 156, 206)); ridge(d, 235, 60, 9, (80, 106, 162))
    im.save(OUT / 'forest_hills.png')

    for name, n, lo, hi, col, snow, floor in (('forest_far', 30, 70, 125, (62, 86, 142), (104, 130, 184), 26),
                                              ('forest_near', 15, 120, 205, (42, 60, 108), (78, 102, 158), 14)):
        im, d = layer()
        for i in range(n):
            x, th = (i + rnd.random() * .7) * W / n, rnd.randint(lo, hi)
            wrap(lambda ox: pine(d, x + ox, H - 8, th, col, snow))
        for x in range(W):
            d.line([x, H - floor - round(4 * noise(x, n)), x, H], fill=col)
        im.save(OUT / f'{name}.png')


def cave():
    rnd = random.Random(8)
    im = gradient([(14, 24, 46), (26, 48, 80), (40, 76, 116), (30, 56, 92)]); d = ImageDraw.Draw(im)
    for _ in range(150):
        x, y, w = rnd.randrange(W), rnd.randrange(H), rnd.randint(8, 26)
        c = rnd.choice(((30, 54, 88), (36, 64, 100), (24, 44, 74)))
        wrap(lambda ox: d.polygon([(x + ox, y), (x + ox + w, y + 3), (x + ox + w - 4, y + 9), (x + ox + 3, y + 7)], fill=c))
    im.save(OUT / 'cave_back.png')

    def teeth(d, n, lo, hi, col, edge, up):
        for i in range(n):
            x, h, w = (i + rnd.random() * .8) * W / n, rnd.randint(lo, hi), rnd.randint(7, 17)
            y0, y1 = (H, H - h) if up else (0, h)
            wrap(lambda ox: (d.polygon([(x + ox - w, y0), (x + ox, y1), (x + ox + w, y0)], fill=col),
                             d.line([x + ox - w * .6, y0 + (y1 - y0) * .4, x + ox, y1], fill=edge)))

    im, d = layer()
    teeth(d, 26, 50, 125, (33, 62, 100), (60, 102, 150), False); teeth(d, 22, 36, 90, (33, 62, 100), (60, 102, 150), True)
    im.save(OUT / 'cave_far.png')

    im, d = layer()
    teeth(d, 16, 70, 135, (26, 50, 86), (56, 96, 144), False); teeth(d, 15, 40, 80, (26, 50, 86), (56, 96, 144), True)
    glow = Image.new('RGBA', (W, H)); g = ImageDraw.Draw(glow)
    for i in range(9):
        x, y = round((i + rnd.random() * .6) * W / 9), H - rnd.randint(52, 74)
        cols = rnd.choice((((74, 190, 226), (190, 246, 255)), ((126, 130, 236), (214, 214, 255))))
        for r, a in ((34, 14), (24, 20), (14, 34)):
            glow.paste((0, 0, 0, 0), (0, 0, W, H)); wrap(lambda ox: g.ellipse([x + ox - r, y - r, x + ox + r, y + r], fill=cols[0] + (a,))); im.alpha_composite(glow)
        for dx, h in ((-6, 14), (0, 24), (6, 17)):
            wrap(lambda ox: (d.polygon([(x + ox + dx - 3, y + 12), (x + ox + dx * 1.6, y + 12 - h), (x + ox + dx + 3, y + 12)], fill=cols[0]),
                             d.line([x + ox + dx, y + 10, x + ox + dx * 1.6, y + 13 - h], fill=cols[1])))
        wrap(lambda ox: d.polygon([(x + ox - 20, H), (x + ox - 11, y + 11), (x + ox + 11, y + 11), (x + ox + 20, H)], fill=(26, 50, 86)))
    im.save(OUT / 'cave_near.png')


def castle():
    rnd = random.Random(12)
    im = gradient([(20, 16, 50), (48, 36, 88), (98, 66, 124), (166, 112, 146)]); d = ImageDraw.Draw(im)
    stars(d, rnd, 90, 130, (200, 186, 230)); moon(im, 260, 58, 20, (255, 200, 220), (252, 236, 224), (230, 208, 206))
    im.save(OUT / 'castle_sky.png')

    def window(d, x, y, w, h, lit):
        c = ((255, 196, 104), (255, 232, 160)) if lit else ((38, 32, 68), (38, 32, 68))
        d.rectangle([x, y, x + w, y + h], fill=c[0]); d.point([x, y], fill=c[1]); d.rectangle([x + 1, y + 1, x + w - 1, y + h // 2], fill=c[1])

    def tower(d, x, w, top, col, edge, snow, roof, flag):
        d.rectangle([x, top, x + w, H], fill=col); d.line([x, top, x, H], fill=edge)
        if roof:
            d.polygon([(x - 4, top), (x + w / 2, top - w * 1.35), (x + w + 4, top)], fill=roof)
            d.line([x - 4, top, x + w / 2, top - w * 1.35], fill=snow); d.line([x - 5, top, x + w + 5, top], fill=snow)
        else:
            for bx in range(int(x) - 2, int(x + w), 7):
                d.rectangle([bx, top - 5, bx + 4, top], fill=col); d.line([bx, top - 6, bx + 4, top - 6], fill=snow)
        if flag:
            fx, fy = x + w / 2, top - w * 1.35
            d.line([fx, fy, fx, fy - 9], fill=edge); d.polygon([(fx + 1, fy - 9), (fx + 9, fy - 6), (fx + 1, fy - 4)], fill=(190, 52, 76))

    im, d = layer()
    for i in range(15):
        x, w, top, roof = (i + rnd.random() * .5) * W / 15, rnd.randint(20, 34), rnd.randint(95, 180), rnd.random() < .6
        ws = [(rnd.randint(5, w - 6), rnd.randint(top + 10, H - 30), rnd.random() < .7) for _ in range(5)]
        wrap(lambda ox: (tower(d, x + ox, w, top, (74, 54, 108), (112, 84, 148), (196, 176, 222), (92, 50, 100) if roof else None, roof),
                         [window(d, int(x + ox + a), b, 2, 5, l) for a, b, l in ws]))
    im.save(OUT / 'castle_far.png')

    im, d = layer()
    col, dark, edge = (84, 68, 122), (68, 54, 104), (120, 100, 160)
    d.rectangle([0, 150, W, H], fill=col)
    for y in range(156, H, 9):
        for x in range((y // 9 % 2) * 8, W, 16):
            if rnd.random() < .45:
                d.line([x, y, x + 8, y], fill=dark)
    for x in range(0, W, 20):
        d.rectangle([x, 142, x + 11, 150], fill=col); d.line([x, 141, x + 11, 141], fill=(190, 180, 224)); d.line([x, 142, x, 150], fill=edge)
    for i, x in enumerate(range(16, W, 80)):
        d.pieslice([x, 172, x + 22, 194], 180, 360, fill=(226, 160, 104)); d.rectangle([x, 183, x + 22, 214], fill=(226, 160, 104))
        d.pieslice([x + 3, 176, x + 19, 192], 180, 360, fill=(244, 196, 128)); d.rectangle([x + 3, 184, x + 19, 211], fill=(244, 196, 128))
        d.line([x + 11, 172, x + 11, 214], fill=dark); d.line([x, 192, x + 22, 192], fill=dark); d.line([x - 2, 215, x + 24, 215], fill=(190, 180, 224))
        bx = x + 44
        d.rectangle([bx, 166, bx + 14, 204], fill=(144, 42, 72)); d.polygon([(bx, 204), (bx + 7, 212), (bx + 14, 204)], fill=(144, 42, 72))
        d.line([bx, 166, bx, 204], fill=(176, 52, 74)); d.polygon([(bx + 7, 174), (bx + 11, 188), (bx + 3, 188)], fill=(240, 206, 130)); d.line([bx - 2, 165, bx + 16, 165], fill=(226, 180, 110))
        for t in range(0, 41, 5):
            lx, ly = x + 22 + t * 1.45, 156 + 9 * (1 - ((t - 20) / 20) ** 2)
            d.rectangle([lx, ly, lx + 1, ly + 1], fill=[(255, 96, 96), (255, 220, 120), (120, 214, 255), (130, 230, 150)][t // 5 % 4])
    im.save(OUT / 'castle_near.png')


def fog():
    rng = np.random.default_rng(3); w, h = 512, 96
    x, y = np.meshgrid(np.arange(w), np.arange(h)); total = np.zeros((h, w))
    for k in range(1, 7):
        for _ in range(3):
            total += np.sin(2 * pi * (k * x / w + rng.integers(1, 4) * y / h * .5) + rng.random() * 6.28) / k
    total = (total - total.min()) / np.ptp(total)
    fade = np.sin(np.linspace(0, pi, h))[:, None] ** 1.2
    a = np.floor(np.clip(total ** 1.6 * fade, 0, 1) * 10 + np.tile(BAYER, (h // 4, w // 4)) * .9) / 10
    out = np.full((h, w, 4), 255, 'uint8'); out[..., :3] = (206, 220, 246); out[..., 3] = (np.clip(a, 0, 1) * 170).astype('uint8')
    Image.fromarray(out, 'RGBA').save(OUT / 'fog.png')


def snow():
    rnd = random.Random(31)
    for name, n, size, alpha in (('snow_far', 70, 1, 130), ('snow_mid', 34, 1, 220), ('snow_near', 12, 2, 235)):
        im = Image.new('RGBA', (256, 256)); d = ImageDraw.Draw(im)
        for _ in range(n):
            x, y = rnd.randrange(254), rnd.randrange(254)
            d.rectangle([x, y, x + size - 1, y + size - 1], fill=(238, 245, 255, alpha))
        im.save(OUT / f'{name}.png')


def vignette():
    x, y = np.meshgrid(np.linspace(-1, 1, 160), np.linspace(-1, 1, 68))
    a = np.clip((x ** 2 * .75 + y ** 2 * .6) - .45, 0, 1) * 150
    out = np.zeros((68, 160, 4), 'uint8'); out[..., :3] = (6, 8, 24); out[..., 3] = a
    Image.fromarray(out, 'RGBA').save(OUT / 'vignette.png')


def props():
    sprites = OUT.parent / 'sprites'
    im = Image.new('RGBA', (18, 48)); d = ImageDraw.Draw(im)
    d.rectangle([2, 4, 4, 47], fill=(48, 40, 58)); d.line([2, 4, 2, 47], fill=(82, 70, 92)); d.rectangle([2, 4, 15, 5], fill=(48, 40, 58))
    d.line([5, 11, 10, 6], fill=(48, 40, 58)); d.rectangle([1, 2, 16, 3], fill=(240, 246, 255)); d.rectangle([0, 45, 6, 47], fill=(220, 232, 252))
    im.save(sprites / 'post.png')
    im = Image.new('RGBA', (3, 4)); d = ImageDraw.Draw(im)
    d.point([1, 0], fill=(60, 60, 80)); d.rectangle([0, 1, 2, 3], fill=(255, 255, 255)); im.save(sprites / 'bulb.png')


if __name__ == '__main__':
    forest(); cave(); castle(); fog(); snow(); vignette(); props()
