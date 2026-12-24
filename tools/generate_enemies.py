"""Generates enemies, traps and pickups in public/assets/sprites.
Frame layouts must match src/config/sprites.ts.
Run: python3 tools/generate_enemies.py
"""
from math import cos, pi, sin
from pathlib import Path

from PIL import Image, ImageDraw

import generate_player as rig
from generate_player import pose

OUT = Path(__file__).parent.parent / 'public/assets/sprites'
S = 8


# ---- Krampus guard: the ninja's skeleton with its own colours and headgear ----

def guard_rows():
    def p(**kw):
        return pose(**{'headgear': 'horns', 'hat': 0, **kw})

    def leg(ph):
        th = 6 + 28 * sin(ph)
        return th, th - (8 + 40 * max(0, cos(ph)))

    idle = [p(lean=4 + b, arm=(24, 60), sword=140, scarf=(-40, .4, i), arm_far=(-14, 20)) for i, b in enumerate((0, 1, 2, 1))]
    walk = [p(lean=10, near=leg(t), far=leg(t + pi), arm=(20 + 8 * sin(t), 56), sword=136, arm_far=(-20 * sin(t), 20),
              scarf=(-56, .5, -t)) for t in (i / 8 * 2 * pi for i in range(8))]
    base = dict(near=(44, -8), far=(-32, -50))
    windup = [p(**base, lean=-4, arm=(120, 170), arm_far=(50, 80), sword=200, scarf=(-40, .5, 0)),
              p(**base, lean=-14, x=-2, arm=(-160, -170), arm_far=(60, 90), sword=-120, scarf=(-30, .5, 1))]
    attack = [p(**base, lean=24, x=3, arm=(100, 90), arm_far=(-30, -10), sword=92, scarf=(-90, .7, 1), slash=(200, 66, 6, 3, 0)),
              p(**base, lean=28, x=4, arm=(62, 46), arm_far=(-40, -20), sword=44, scarf=(-94, .7, 2), slash=(130, 26, 4, 4, 0)),
              p(**base, lean=26, x=4, arm=(48, 30), arm_far=(-40, -20), sword=26, scarf=(-80, .6, 3)),
              p(lean=16, x=2, arm=(30, 40), arm_far=(-20, 10), sword=60, scarf=(-60, .5, 4))]
    hurt = [p(lean=-26, near=(46, 16), far=(16, -14), arm=(70, 100), arm_far=(90, 120), sword=110, scarf=(60, .7, 0)),
            p(lean=-16, near=(36, 4), far=(6, -26), arm=(50, 80), arm_far=(70, 100), sword=90, scarf=(40, .7, 1))]
    death = [p(lean=-30, near=(46, 16), far=(16, -14), arm=(80, 110), arm_far=(100, 130), sword=None, scarf=(60, .7, 0)),
             p(lean=-50, near=(60, 10), far=(40, -10), arm=(100, 130), arm_far=(110, 140), sword=None, hip=43, eye=False),
             p(lean=-74, near=(80, 60), far=(70, 40), arm=(130, 150), arm_far=(140, 160), sword=None, hip=47, eye=False),
             p(lean=-88, near=(88, 82), far=(84, 78), arm=(-80, -88), arm_far=(-84, -90), sword=None, hip=49, eye=False, scarf=(80, .1, 0))]
    return [idle, walk, windup, attack, hurt, death]


def guard():
    rig.NEAR, rig.FAR, rig.RIM = (58, 34, 52), (36, 22, 38), (176, 104, 128)
    rig.RED, rig.RED_D = (74, 128, 84), (42, 82, 62)
    rig.EYE = (255, 92, 60)
    rig.STEEL, rig.STEEL_D = (232, 214, 190), (158, 132, 120)
    rig.SLASH, rig.SLASH_D = (255, 236, 200), (255, 128, 84)
    rows = guard_rows()
    sheet = Image.new('RGBA', (rig.W * 8, rig.H * len(rows)))
    for r, row in enumerate(rows):
        for c, p in enumerate(row):
            sheet.paste(rig.draw_frame(p), (c * rig.W, r * rig.H))
    sheet.save(OUT / 'guard.png')


# ---- Frost snowman: throws snowballs ----

SNOW, SHADE, DEEP = (222, 234, 252), (150, 176, 222), (88, 112, 168)
COAL, HAT_L, GLOW = (26, 28, 48), (58, 62, 96), (110, 236, 255)


def snowman_frame(squash=0.0, lean=0.0, arm=-30.0, ball=False, broken=0.0, hop=0.0, eyes=True):
    w, h = 48, 48
    img = Image.new('RGBA', (w * S, h * S)); d = ImageDraw.Draw(img)

    def blob(cx, cy, rx, ry, col):
        d.ellipse([(cx - rx) * S, (cy - ry) * S, (cx + rx) * S, (cy + ry) * S], fill=col + (255,))

    def line(a, b, wd, col):
        d.line([a[0] * S, a[1] * S, b[0] * S, b[1] * S], fill=col + (255,), width=int(wd * S))

    g = 44 - hop
    k = 1 - squash * .25 - broken * .55
    wide = 1 + squash * .18 + broken * .6
    ys = [g - 8 * k, g - 20 * k, g - 29 * k]
    xs = [22, 22 + lean * .5, 22 + lean + broken * 9]
    sh = (xs[1], ys[1])
    for a, front in ((-150, False), (arm, True)):
        r = a * pi / 180
        e = (sh[0] + 13 * sin(r + pi / 2) * (1 - broken * .4), sh[1] - 13 * cos(r + pi / 2) + broken * 10)
        line(sh, e, 1.5, (92, 62, 58))
        line(e, (e[0] + 2.5, e[1] - 3), 1.2, (92, 62, 58))
        if ball and front:
            blob(e[0] + 1, e[1] - 4, 4, 4, DEEP); blob(e[0] + .6, e[1] - 4.5, 3.4, 3.3, (170, 236, 255))
    for x, y, r in zip(xs, ys, (9.5, 7.2, 5.8)):
        blob(x, y, r * wide, r * k, DEEP)
        blob(x - .5, y - .6, (r - .8) * wide, (r - .9) * k, SHADE)
        blob(x - 1.4, y - 1.6, (r - 2.4) * wide, (r - 2.4) * k, SNOW)
    line((xs[1] - 5.5, ys[2] + 5.2 * k), (xs[1] + 6, ys[2] + 5.2 * k), 2.6, (62, 96, 190))
    line((xs[1] - 4, ys[2] + 6 * k), (xs[1] - 7, ys[2] + 13 * k), 2.4, (44, 70, 150))
    hx, hy = xs[2], ys[2]
    if eyes:
        line((hx + .4, hy - 2.4), (hx + 2.4, hy - 1.2), 1.6, GLOW); line((hx + 5.2, hy - 2.4), (hx + 3.8, hy - 1.2), 1.5, GLOW)
    line((hx + 2.6, hy + .8), (hx + 8.6, hy + 1.6), 1.7, (255, 138, 60))
    top = hy - 4.6 * k
    line((hx - 7, top), (hx + 7, top), 1.8, COAL)
    d.rectangle([(hx - 4.4) * S, (top - 7.5) * S, (hx + 4.4) * S, top * S], fill=COAL + (255,))
    line((hx - 4.4, top - 1.8), (hx + 4.4, top - 1.8), 1.7, (62, 96, 190))
    line((hx - 3.6, top - 6.8), (hx - 3.6, top - 3), 1.1, HAT_L)
    return shrink(img, w, h)


def shrink(img, w, h):
    from collections import Counter
    src, out = img.load(), Image.new('RGBA', (w, h)); dst = out.load()
    for y in range(h):
        for x in range(w):
            px = [src[x * S + i, y * S + j] for i in range(1, S, 2) for j in range(1, S, 2)]
            solid = [q for q in px if q[3]]
            if len(solid) >= len(px) * .45:
                dst[x, y] = Counter(solid).most_common(1)[0][0]
    return out


def snowman():
    f = snowman_frame
    rows = [
        [f(squash=.25 * (1 + sin(i / 4 * 2 * pi)), arm=-30 + 4 * sin(i / 4 * 2 * pi)) for i in range(4)],
        [f(squash=.9), f(hop=1, lean=1, squash=-.1), f(hop=3, lean=2, squash=-.2), f(hop=3, lean=1), f(squash=.5), f(squash=1.1)],
        [f(lean=-1, arm=-70, ball=True), f(lean=-4, arm=-120, ball=True, squash=.4), f(lean=-5, arm=-135, ball=True, squash=.6)],
        [f(lean=6, arm=6, squash=-.2), f(lean=7, arm=30), f(lean=3, arm=0)],
        [f(lean=-7, arm=-80, squash=.3), f(lean=-4, arm=-60)],
        [f(lean=-7, arm=-80, eyes=False), f(broken=.35, eyes=False), f(broken=.7, eyes=False), f(broken=1, eyes=False)],
    ]
    sheet = Image.new('RGBA', (48 * 6, 48 * len(rows)))
    for r, row in enumerate(rows):
        for c, im in enumerate(row):
            sheet.paste(im, (c * 48, r * 48))
    sheet.save(OUT / 'snowman.png')


# ---- Props ----

def draw_small(w, h, fn):
    img = Image.new('RGBA', (w * S, h * S)); d = ImageDraw.Draw(img)
    sc = lambda pts: [(x * S, y * S) for x, y in pts]
    fn(lambda x, y, rx, ry, c: d.ellipse([(x - rx) * S, (y - ry) * S, (x + rx) * S, (y + ry) * S], fill=c + (255,)),
       lambda pts, wd, c: d.line(sc(pts), fill=c + (255,), width=int(wd * S)),
       lambda pts, c: d.polygon(sc(pts), fill=c + (255,)))
    return shrink(img, w, h)


def strip(frames, name):
    w, h = frames[0].size
    out = Image.new('RGBA', (w * len(frames), h))
    for i, im in enumerate(frames):
        out.paste(im, (i * w, 0))
    out.save(OUT / name)


def gift(body, dark, light, ribbon, ribbon_d):
    im = Image.new('RGBA', (16, 16)); d = ImageDraw.Draw(im)
    d.rectangle([2, 7, 13, 15], fill=body); d.rectangle([10, 7, 13, 15], fill=dark)
    d.rectangle([1, 5, 14, 8], fill=body); d.line([1, 5, 14, 5], fill=light); d.line([2, 9, 13, 9], fill=dark)
    d.rectangle([7, 5, 8, 15], fill=ribbon); d.line([8, 6, 8, 15], fill=ribbon_d)
    d.ellipse([3, 1, 7, 4], outline=ribbon); d.ellipse([8, 1, 12, 4], outline=ribbon); d.rectangle([7, 3, 8, 5], fill=ribbon_d)
    return im


def tree(lit, blink):
    def fn(blob, line, poly):
        g, gl, sn = ((38, 92, 74), (62, 134, 96), (232, 242, 255)) if lit else ((36, 50, 78), (48, 66, 100), (150, 172, 214))
        poly([(14, 47), (18, 47), (18, 40), (14, 40)], (70, 46, 50))
        for y, w in ((42, 13), (33, 10.5), (24, 8)):
            poly([(16, y - 15), (16 - w, y), (16 + w, y)], g)
            poly([(16, y - 15), (16 - w, y), (16 - w * .3, y)], gl)
            line([(16 - w, y), (16 - w * .55, y - 1.4), (16, y), (16 + w * .5, y - 1.4), (16 + w, y)], 1.6, sn)
        cols = [(255, 92, 92), (255, 214, 104), (112, 210, 255), (255, 150, 220)]
        for i, (x, y) in enumerate(((11, 38), (20, 37), (15, 33), (12, 28), (20, 28), (16, 22), (22, 41), (8, 41))):
            blob(x, y, 1.3, 1.3, (cols[(i + blink) % 4] if lit else (72, 84, 116)))
        star = (255, 232, 130) if lit else (96, 108, 140)
        poly([(16, 4), (17.6, 8), (21, 9), (17.6, 10.4), (16, 14), (14.4, 10.4), (11, 9), (14.4, 8)], star)
    return draw_small(32, 48, fn)


def icicle():
    def whole(blob, line, poly):
        poly([(2, 0), (12, 0), (9.4, 10), (7, 23)], (108, 158, 220))
        poly([(3, 0), (8, 0), (7.2, 12), (7, 22)], (188, 226, 255))
        line([(4.6, 1), (6, 9)], 1.2, (246, 252, 255))
    return draw_small(14, 24, whole)


def bauble():
    def fn(blob, line, poly):
        for i in range(8):
            a = i / 8 * 2 * pi + .2
            c, s = cos(a), sin(a)
            poly([(16 + 15 * c, 16 + 15 * s), (16 + 10 * c - 3 * s, 16 + 10 * s + 3 * c), (16 + 10 * c + 3 * s, 16 + 10 * s - 3 * c)], (206, 220, 244))
        blob(16, 16, 11, 11, (112, 20, 44)); blob(15.2, 15.2, 9.8, 9.8, (190, 36, 58)); blob(13, 12.6, 4.6, 4.2, (240, 96, 100))
        blob(11.6, 11, 1.7, 1.5, (255, 220, 214))
        line([(5.6, 17), (12, 19.4), (20, 19.4), (26.4, 17)], 1.8, (255, 208, 110))
    return draw_small(32, 32, fn)


def sack():
    def fn(blob, line, poly):
        for x, y, c, r in ((12, 20, (68, 140, 210), (240, 244, 255)), (40, 19, (74, 160, 110), (255, 214, 104)), (26, 12, (214, 52, 70), (255, 226, 130))):
            poly([(x - 8, y - 7), (x + 8, y - 9), (x + 9, y + 9), (x - 7, y + 10)], c)
            line([(x, y - 8), (x + 1, y + 10)], 2.4, r); line([(x - 7.5, y), (x + 8.5, y - 1)], 2.2, r)
        blob(28, 40, 24, 17, (96, 22, 42)); blob(27, 39.4, 22.4, 15.6, (166, 34, 54)); blob(20, 35, 11, 8, (206, 58, 72))
        line([(6, 28), (16, 25), (28, 26), (40, 25), (49, 28)], 5.4, (190, 206, 236)); line([(6, 27), (16, 24), (28, 25), (40, 24), (49, 27)], 3.6, (244, 248, 255))
        line([(34, 44), (40, 34)], 1.5, (120, 24, 44)); line([(18, 50), (26, 42)], 1.5, (120, 24, 44))
    return draw_small(56, 56, fn)


def lantern():
    def fn(blob, line, poly):
        line([(8, 0), (8, 5)], 1.4, (52, 44, 62))
        poly([(3, 8), (8, 4), (13, 8)], (52, 44, 62)); poly([(4, 8), (12, 8), (12, 18), (4, 18)], (255, 186, 84))
        poly([(6, 10), (10, 10), (10, 17), (6, 17)], (255, 238, 170))
        line([(4, 8), (4, 18)], 1.3, (52, 44, 62)); line([(12, 8), (12, 18)], 1.3, (52, 44, 62)); line([(2.6, 18.6), (13.4, 18.6)], 2, (52, 44, 62))
    return draw_small(16, 22, fn)


def snowball():
    def fn(blob, line, poly):
        blob(6, 6, 5.4, 5.4, (76, 140, 214)); blob(5.6, 5.6, 4.4, 4.4, (170, 232, 255)); blob(4.6, 4.4, 2, 1.8, (255, 255, 255))
    return draw_small(12, 12, fn)


def alert():
    im = Image.new('RGBA', (5, 11)); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 4, 10], fill=(60, 16, 30)); d.rectangle([1, 1, 3, 6], fill=(255, 214, 96)); d.rectangle([1, 8, 3, 9], fill=(255, 214, 96))
    im.save(OUT / 'alert.png')


if __name__ == '__main__':
    guard(); snowman(); alert()
    strip([gift((214, 50, 68), (150, 28, 52), (255, 134, 130), (255, 226, 130), (214, 160, 70)),
           gift((56, 128, 206), (36, 84, 156), (140, 200, 255), (244, 248, 255), (176, 194, 226)),
           gift((62, 150, 100), (36, 100, 76), (140, 220, 160), (232, 62, 78), (160, 30, 52))], 'gifts.png')
    strip([tree(False, 0), tree(True, 0), tree(True, 1), tree(True, 2), tree(True, 3)], 'checkpoint.png')
    strip([icicle()], 'icicle.png'); strip([bauble()], 'bauble.png'); strip([sack()], 'sack.png')
    strip([lantern()], 'lantern.png'); strip([snowball()], 'snowball.png')
