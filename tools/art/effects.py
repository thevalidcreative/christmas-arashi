"""Paints effects, props and pickups into public/assets/fx.
Names must match src/config/art.ts.  Run: python3 tools/art/effects.py
"""
from math import cos, pi, sin

import numpy as np
from PIL import Image

from paint import Canvas, blur, fbm, pack, smooth, step, value_noise

D = 3


def field(w, h, d=D):
    y, x = np.mgrid[0:round(h * d), 0:round(w * d)].astype('float32') / d; return x - w / 2, y - h / 2


def image(rgb, a):
    out = np.zeros(a.shape + (4,), 'uint8'); out[..., :3] = np.clip(rgb, 0, 255); out[..., 3] = np.clip(a, 0, 1) * 255; return Image.fromarray(out, 'RGBA')


def ramp(v, cold=True):
    """Hot core to coloured edge."""
    lo, mid = ((60, 130, 255), (170, 220, 255)) if cold else ((255, 70, 20), (255, 180, 80))
    v = np.clip(v, 0, 1)[..., None]; return np.where(v < .5, np.array(lo) + (np.array(mid) - lo) * v * 2, np.array(mid) + (255 - np.array(mid)) * (v * 2 - 1))


def slash(t, up=False, cold=True, size=74):
    """One frame of a sword arc: a thin bright edge dragging streaks of light."""
    x, y = field(size, size); y = -y if up else y; r, a = np.hypot(x * .94, y * 1.08), np.degrees(np.arctan2(y, x))
    head, tail = -118 + 200 * min(1, t * 1.7 + .32), -118 + 200 * max(0, t * 1.55 - .55)
    u = np.clip((a - tail) / max(1, head - tail), 0, 1); on = (a > tail) & (a < head)
    R, thick = size * .43, size * .3 * (1 - t * .5) * np.sin(pi * u ** 1.5 * .97 + .06)
    d = (R - r) / np.maximum(thick, .1); streak = .55 + .45 * value_noise(r * 5, a * .045, 3, 1)
    body = np.where((d > 0) & (d < 1), np.abs(1 - d) ** 1.1 * streak, 0); edge = np.exp(-((r - R) / .8) ** 2) * np.minimum(1, thick)
    v = (body * .95 + edge * 1.2) * on * smooth(0, .25, u) * (1 - t ** 2 * .75); glow = blur(np.clip(v, 0, 1), 2.6 * D) * .8
    return image(ramp(v * .8 + .28, cold), np.maximum(v, glow))


def burst(t, seed, cold=False, size=48, rays=11):
    """Impact flash: uneven rays, a hot core and an expanding ring."""
    x, y = field(size, size); r, a = np.hypot(x, y) / (size / 2), np.arctan2(y, x); rng = np.random.default_rng(seed); v = np.zeros_like(r)
    for i in range(rays):
        d = np.angle(np.exp(1j * (a - i / rays * 2 * pi - rng.uniform(-.25, .25)))); L = rng.uniform(.5, .98) * (.45 + .55 * min(1, t * 2.4))
        v += np.exp(-(d * r * 22 / (1 - r / L * .6).clip(.15)) ** 2) * smooth(L, L * .3, r) * smooth(t * .75 - .12, t * .75 + .08, r)
    v += np.exp(-(r / (.24 * (1 - t))) ** 2) * 1.4 if t < .9 else 0; v += np.exp(-((r - .25 - .6 * t) / .035) ** 2) * .4 * (1 - t); v *= 1 - t ** 2
    return image(ramp(v, cold), np.maximum(np.clip(v, 0, 1), blur(np.clip(v, 0, 1), 2 * D) * .7))


def smoke(t, seed, size=40):
    x, y = field(size, size); r = np.hypot(x, y * 1.15) / (size / 2); n = fbm(x + seed * 50, y + t * 9, seed, 11, 4)
    a = smooth(.42 + .5 * t, .1 * t, r + (n - .5) * 1.1) * (1 - t) ** 1.1 * 1.25; light = .72 + .5 * np.clip(fbm(x + seed * 50 - 1, y + t * 9 - 2, seed, 11, 4) - n, -.2, .3) * 3
    return image(np.array((214, 226, 248)) * light[..., None], a)


def radial(size, power, col=(255, 255, 255)):
    x, y = field(size, size, 2); return image(np.broadcast_to(col, x.shape + (3,)), np.clip(1 - np.hypot(x, y) / (size / 2), 0, 1) ** power)


def shard(col=(150, 200, 240)):
    c = Canvas(10, 10, D); c.part(lambda q: q.poly((1.5, 5), (5, 1.4), (8.6, 3.6), (6, 8.4)), col, (255, 255, 255), rim_w=.6, body=.8); return c.done()


def icicle(seed):
    c = Canvas(16, 30, D); r = np.random.default_rng(seed); k = r.uniform(-1, 1)
    c.part(lambda q: q.curve([(2, 0), (14, 0), (12.4, 5), (10.4, 12), (8.4 + k, 27), (7.6 + k, 27), (5.4, 13), (3.4, 6)]), (94, 146, 200), (240, 252, 255), rim_w=.7, body=.9, warm=((40, 72, 140), .5), alpha=.94)
    c.flat(lambda q: q.path([(6, 2), (6.6, 10), (7.6 + k, 21)], [.7, .5, .1]), (236, 250, 255), .75, soft=.2)
    c.part(lambda q: q.curve([(0, 0), (16, 0), (14.6, 2.2), (11, 2.8), (8, 3.6), (4, 2.6), (1, 2)]), (196, 212, 238), (255, 255, 255)); return c.done()


def bauble():
    c = Canvas(40, 40, D); m = (20, 21)
    for i in range(10):
        a = i * 36 + 10; c.part(lambda q: q.poly(step(m, 10.5, a - 11), step(m, 17.6, a), step(m, 10.5, a + 11)), (92, 98, 118), (240, 246, 255), rim_w=.4)
    c.part(lambda q: q.dot(m, 12), (122, 16, 28), (255, 150, 130), rim_w=1, body=1.0, warm=((60, 20, 50), .5))
    for y, w in ((-3.4, .5), (3.4, .5)): c.part(lambda q: q.path([(m[0] - 11.2, m[1] + y), (m[0], m[1] + y + 2.2), (m[0] + 11.2, m[1] + y)], [w, w + .25, w]), (198, 150, 72), (255, 240, 190), rim_w=.3)
    for i in range(5): x = -8 + i * 4; c.part(lambda q: q.poly((m[0] + x - 1.2, m[1] + 1.4), (m[0] + x, m[1] - .8), (m[0] + x + 1.2, m[1] + 1.4), (m[0] + x, m[1] + 3.4)), (198, 150, 72), (255, 240, 190), rim_w=.25)
    c.flat(lambda q: q.dot((15.4, 14.6), 2.6, 1.7), (255, 232, 226), .8, soft=.7); c.part(lambda q: (q.limb((20, 7), (20, 9), 2.4, 2.8)), (168, 126, 66), (255, 240, 190)); return c.done()


def gift(col, dark, ribbon, glow_rim):
    c = Canvas(24, 24, D)
    c.part(lambda q: q.poly((4, 11), (20, 10.4), (19.6, 22), (4.6, 22.4)), col, glow_rim, rim_w=.6, body=.6, grain=.05); c.flat(lambda q: q.poly((13.6, 11), (20, 10.6), (19.6, 22), (13.8, 22.2)), dark, .55)
    c.part(lambda q: q.poly((3, 8.4), (21, 7.8), (21.2, 11.6), (3, 12)), col, glow_rim, rim_w=.6); c.flat(lambda q: q.poly((3.6, 12), (20.6, 11.6), (20.4, 12.8), (4, 13.2)), (0, 0, 0), .35, soft=.3)
    c.part(lambda q: q.poly((10.4, 8.2), (13.4, 8.1), (13.5, 22.2), (10.6, 22.3)), ribbon, (255, 252, 226), rim_w=.4, body=.8)
    for s in (-1, 1): c.part(lambda q: q.curve([(12, 8), (12 + s * 3, 3.4), (12 + s * 6.6, 3), (12 + s * 6.4, 6.4), (12 + s * 3, 8)]), ribbon, (255, 252, 226), rim_w=.45, body=.9)
    c.part(lambda q: q.dot((12, 7.4), 1.7), ribbon, (255, 255, 240), rim_w=.4); return c.done()


def star(gold=True):
    c = Canvas(26, 26, D); m = (13, 13.4); pts = [step(m, 11 if i % 2 == 0 else 4.7, 180 + i * 36) for i in range(10)]
    a, b, r = ((222, 160, 62), (140, 88, 34), (255, 244, 190)) if gold else ((50, 58, 88), (34, 40, 64), (120, 134, 176))
    c.part(lambda q: q.poly(*pts), a, r, rim_w=.7, body=.7)
    for i in range(0, 10, 2): c.flat(lambda q: q.poly(m, pts[i], pts[i + 1]), b, .55)
    return c.done()


def shuriken():
    c = Canvas(16, 16, D); m = (8, 8)
    c.part(lambda q: q.poly(*[step(m, 7 if i % 2 == 0 else 2.2, i * 45 + (9 if i % 2 == 0 else 0)) for i in range(8)]), (134, 156, 196), (255, 255, 255), rim_w=.5, body=.8); c.flat(lambda q: q.dot(m, 1.1), (24, 30, 50)); return c.done()


def snowball():
    c = Canvas(16, 16, D); c.flat(lambda q: q.dot((8, 8), 6), (110, 200, 255), .55, soft=1.1)
    c.part(lambda q: q.curve([(8 + 4.8 * cos(i * .9) * (1 + .06 * (i % 2)), 8 + 4.7 * sin(i * .9)) for i in range(7)]), (150, 196, 236), (255, 255, 255), rim_w=.9, body=.8, grain=.06); return c.done()


def dart():
    c = Canvas(22, 10, D); c.flat(lambda q: q.limb((3, 5), (17, 5), 2, 2.4), (90, 240, 220), .5, soft=1)
    c.part(lambda q: q.poly((1, 5), (8, 2.8), (20.6, 5), (8, 7.2)), (96, 190, 190), (240, 255, 255), rim_w=.5, body=.8); return c.done()


def checkpoint(lit):
    """A shrine fir: asleep and blue until touched, then hung with warm lights."""
    c = Canvas(58, 80, D, 3); r = np.random.default_rng(4); m, h = 29, 66; g, rim = ((20, 52, 46), (130, 206, 190)) if lit else ((22, 34, 54), (122, 152, 204)); bulbs = []
    c.part(lambda q: q.limb((m, 78), (m, 30), 2.2, .9), (44, 32, 34), (150, 130, 130), grain=.12)
    for i in range(11):
        t = i / 10; y = 15 + t * 54; half = 3.4 + 20 * t ** .85; boughs, snow = [], []; k = r.uniform(.8, 1.15)
        for s in (-1, 1):
            for j in range(2):
                reach = half * (1 - j * .34) * r.uniform(.9, 1.08); dy = 3.2 + 3 * t - j; under = []
                for n in range(4): u = 1 - (n + .5) / 4; under += [(m + s * reach * (u + .05), y + dy * u ** 1.3 + 1), (m + s * reach * (u - .04), y + dy * u ** 1.3 + r.uniform(2.2, 3.6))]
                boughs.append([(m, y - 3.4), (m + s * reach * .55, y + dy * .3 - 1), (m + s * reach, y + dy), *under, (m, y + 2.4)])
            a = r.uniform(.3, .6); snow.append([(m + s * half * u, y + 4.4 * u ** 1.5 - .5) for u in (a, a + .2, min(1, a + .42))]); bulbs += [(m + s * half * r.uniform(.2, .95), y + r.uniform(2, 5)) for _ in range(2)]
        c.part(lambda q: [q.poly(*b) for b in boughs], [int(v * k) for v in g], rim, rim_w=.4, rim_a=.5, body=.6, grain=.1); c.part(lambda q: [q.path(b, [.4, 1.15, .3]) for b in snow], (190, 206, 236) if lit else (128, 148, 192), (255, 255, 255), rim_w=.4, body=.8)
    if lit:
        for i, b in enumerate(bulbs): col = ((255, 206, 110), (255, 112, 86), (255, 232, 170), (130, 220, 255))[i % 4]; c.flat(lambda q: q.dot(b, 1.9), col, .6, soft=1.1); c.flat(lambda q: q.dot(b, .62), (255, 250, 228))
        c.flat(lambda q: q.dot((m, 9.6), 7), (255, 206, 110), .6, soft=2.2)
    c.part(lambda q: q.poly(*[step((m, 9.6), 6.2 if i % 2 == 0 else 2.5, 180 + i * 36) for i in range(10)]), (246, 184, 78) if lit else (66, 78, 112), (255, 250, 214) if lit else (170, 190, 230), rim_w=.5, body=.8)
    c.part(lambda q: q.curve([(12, 80), (16, 76.4), (24, 74.8), (34, 74.6), (42, 76.6), (46, 80)]), (156, 178, 218), (255, 255, 255), rim_w=.6, body=.8); return c.done()


def sack():
    c = Canvas(76, 70, D); r = np.random.default_rng(2)
    for x, y, w, col, rib, a in ((20, 24, 10, (40, 78, 128), (222, 230, 246), -.2), (54, 22, 11, (34, 92, 66), (226, 176, 88), .22), (37, 15, 11, (136, 24, 36), (240, 196, 106), .05)):
        R = lambda px, py: (x + px * cos(a) - py * sin(a), y + px * sin(a) + py * cos(a)); c.part(lambda q: q.poly(R(-w, -w), R(w, -w), R(w, w), R(-w, w)), col, (230, 226, 240), rim_w=.6, body=.6)
        c.part(lambda q: q.limb(R(0, -w), R(0, w), 1.3, 1.3), rib, (255, 250, 226), rim_w=.35); c.part(lambda q: q.limb(R(-w, 0), R(w, 0), 1.2, 1.2), rib, (255, 250, 226), rim_w=.35)
    c.part(lambda q: q.curve([(12, 32), (5, 46), (6, 62), (20, 68.6), (40, 69), (60, 68), (71, 60), (71, 45), (63, 32), (38, 29)]), (96, 18, 28), (255, 132, 110), rim_w=1.1, body=.9, grain=.05)
    for a, b, m in (((20, 36), (14, 62), (12, 50)), ((34, 35), (32, 66), (29, 50)), ((50, 35), (56, 64), (55, 50)), ((61, 37), (66, 56), (65, 47))): c.flat(lambda q: q.path([a, m, b], [.4, 1.1, .2]), (38, 6, 16), .6, soft=.8)
    c.part(lambda q: q.path([(11, 33), (22, 29.4), (38, 28.4), (54, 29.4), (65, 33)], [3.2, 3.9, 4.2, 3.9, 3.2]), (188, 198, 220), (255, 255, 255), rim_w=.8, grain=.1); return c.done()


def crate():
    """Breakable ice-bound crate hiding a gift."""
    c = Canvas(20, 20, D); c.part(lambda q: q.poly((1, 1), (19, 1), (19, 19), (1, 19)), (58, 42, 40), (190, 166, 160), grain=.12, rim_w=.6)
    for y in (6.6, 12.6): c.flat(lambda q: q.limb((1.6, y), (18.4, y), .25, .25), (16, 12, 16), .8)
    c.part(lambda q: q.limb((3, 17), (17, 3), 1.3, 1.3), (78, 56, 50), (214, 190, 176), rim_w=.4, grain=.1)
    for p, q2 in (((2.2, 2.2), (17.8, 2.2)), ((2.2, 17.8), (17.8, 17.8)), ((2.2, 2.2), (2.2, 17.8)), ((17.8, 2.2), (17.8, 17.8))): c.part(lambda q: q.limb(p, q2, 1.2, 1.2), (70, 50, 46), (214, 190, 176), rim_w=.4, grain=.1)
    c.part(lambda q: q.curve([(0, 1.6), (4, -.6), (12, -.8), (20, 1), (18, 3), (14, 2.6), (11, 5.2), (8, 2.8), (4, 3.8)]), (176, 196, 230), (255, 255, 255)); return c.done()


def raft(w, ice):
    """Moving platform."""
    c = Canvas(w, 20, D); r = np.random.default_rng(w)
    if ice: c.part(lambda q: q.curve([(1, 4), (w - 1, 4), (w - 4, 10), (w * .7, 15), (w * .5, 18.6), (w * .3, 14), (4, 10)]), (62, 108, 158), (214, 242, 255), rim_w=.7, body=.8, grain=.08)
    else:
        for i in range(3): c.part(lambda q: q.limb((2, 5 + i * 2.7), (w - 2, 5 + i * 2.7), 1.5, 1.5), (62, 46, 44), (190, 168, 160), grain=.14, rim_w=.4)
        for x in (6, w - 6): c.part(lambda q: q.limb((x, 3), (x, 13), 1.5, 1.5), (52, 50, 64), (190, 196, 220), rim_w=.4)
    top = [(0, 4.6)] + [(x, 1.4 + r.uniform(-.7, .7)) for x in np.linspace(3, w - 3, 7)] + [(w, 4.6)] + [(x, 5.6 + r.uniform(-.8, 1.8)) for x in np.linspace(w - 3, 3, 9)]
    c.part(lambda q: q.curve(top), (178, 198, 232), (255, 255, 255), rim_w=.6, body=.5); return c.done()


def flame(t):
    x, y = field(26, 58); y = (29 - y) / 58; n = fbm(x + 40, y * 50 + 0 - t * 34 + 200, 5, 9, 4); w = 9 * (1 - y) ** .7 * (.55 + .45 * smooth(0, .12, y))
    v = smooth(1, .1, np.abs(x + (n - .5) * 13 * y) / np.maximum(w, .1)) * smooth(1, .45, y + (n - .5) * .7) * (y > 0); return image(ramp(v * .95 + .1), np.clip(v * 1.2, 0, 1))


def crumble():
    c = Canvas(18, 14, D); c.part(lambda q: q.poly((1, 3), (17, 3), (16, 8), (12, 10.6), (8, 9), (5, 12), (2, 8)), (74, 116, 164), (220, 244, 255), rim_w=.6, body=.7, grain=.12)
    for a in ([(5, 3), (7, 6), (5.4, 10)], [(12, 3), (11, 6), (13, 9)], [(7, 6), (11, 6)]): c.flat(lambda q: q.path(a, [.35] * len(a)), (14, 28, 58), .9)
    c.part(lambda q: q.curve([(.6, 3.4), (4, 1.6), (9, 2.1), (14, 1.5), (17.4, 3.4), (13, 4.6), (9, 4), (4, 4.8)]), (190, 210, 240), (255, 255, 255), rim_w=.5); return c.done()


def streak():
    x, y = field(60, 3); return image(np.broadcast_to((236, 244, 255), x.shape + (3,)), np.exp(-(y / .55) ** 2) * np.sin(np.pi * (x / 60 + .5)) ** 2 * .8)


def gate():
    c = Canvas(24, 74, D)
    for x in (4, 9.3, 14.7, 20): c.part(lambda q: (q.limb((x, 0), (x, 66), 1.2, 1.2), q.poly((x - 2, 65), (x, 73), (x + 2, 65))), (62, 58, 78), (214, 206, 236), rim_w=.4)
    for y in (8, 28, 48): c.part(lambda q: q.limb((1.4, y), (22.6, y), 1.5, 1.5), (54, 50, 70), (214, 206, 236), rim_w=.4)
    return c.done()


def vent():
    c = Canvas(24, 10, D); c.part(lambda q: q.curve([(1, 10), (3, 5), (8, 3), (16, 3), (21, 5), (23, 10)]), (44, 52, 74), (170, 200, 240), grain=.12); c.flat(lambda q: q.dot((12, 4.6), 5, 1.4), (110, 200, 255), .8, soft=.4); return c.done()


def chain():
    c = Canvas(6, 12, D); c.part(lambda q: (q.dot((3, 3.4), 2.1, 3.4), q.dot((3, 3.4), .9, 2.1, fill=0)), (84, 92, 116), (220, 230, 250), rim_w=.35); c.part(lambda q: q.limb((3, 6.6), (3, 11.4), .75, .75), (70, 78, 102), (200, 212, 240), rim_w=.3); return c.done()


def wave(t):
    x, y = field(40, 40); y = (20 - y) / 40; n = fbm(x + 90, y * 40 + t * 20, 8, 7, 4); h = .85 * np.exp(-((x + 3) / 9) ** 2) * (.8 + .4 * n); v = smooth(h, h * .25, y) * (y > 0) * smooth(20, 12, np.abs(x)); return image(ramp(v * .9 + .1 * n, False), v)


def bell():
    c = Canvas(60, 60, D); m = 30
    c.part(lambda q: q.dot((m, 51), 4.4), (128, 88, 40), (255, 230, 170)); c.part(lambda q: q.curve([(m, 6), (m + 9, 9), (m + 13, 22), (m + 15, 37), (m + 22, 46), (m + 21, 50), (m, 52), (m - 21, 50), (m - 22, 46), (m - 15, 37), (m - 13, 22), (m - 9, 9)]), (176, 120, 50), (255, 244, 196), rim_w=1.2, body=1.0, grain=.05, warm=((90, 40, 40), .6))
    for y, w in ((40, 16), (22, 12)): c.part(lambda q: q.path([(m - w, y), (m, y + 2), (m + w, y)], [.8, 1, .8]), (206, 150, 70), (255, 250, 210), rim_w=.3)
    c.part(lambda q: (q.dot((m, 4), 3.4), q.dot((m, 4), 1.8, fill=0)), (150, 104, 48), (255, 236, 180), rim_w=.4); return c.done()


def alert(lost=False):
    """The mark over an enemy: ! when it sees you, ? when it gives up."""
    c = Canvas(14, 20, D); col, rim = ((255, 206, 84), (255, 250, 214)) if not lost else ((150, 190, 240), (240, 250, 255)); c.flat(lambda q: q.dot((7, 9), 6, 8), (255, 120, 40) if not lost else (90, 150, 230), .35, soft=2)
    if lost: shape = lambda q: (q.path([(3.6, 6), (4.6, 3.2), (7.4, 2.4), (10, 4.2), (9.8, 7), (7.4, 9), (7, 12)], [1.3] * 7), q.dot((7, 16), 1.6))
    else: shape = lambda q: (q.poly((4.6, 2), (9.4, 2), (8.2, 12.4), (5.8, 12.4)), q.dot((7, 16), 1.7))
    c.part(shape, col, rim, rim_w=.5, body=.5); return c.done()


def target():
    """Four hooked blades closing on the enemy a Speed Kill would strike."""
    c = Canvas(52, 52, D); m = (26, 26); shape = lambda q: [q.curve([step(m, 23, a - 16), step(m, 23.6, a), step(m, 20.6, a + 22), step(m, 17.5, a + 6), step(m, 19.4, a - 6)]) for a in range(45, 405, 90)]
    c.flat(shape, (255, 60, 40), .8, soft=1.6); c.part(shape, (236, 52, 48), (255, 232, 214), rim_w=.5, body=.5); return c.done()


def saw():
    """A snowflake of steel."""
    c = Canvas(30, 30, D); m = (15, 15); c.part(lambda q: q.poly(*[step(m, 13.6 if i % 2 == 0 else 9.6, i * 15 + (9 if i % 2 == 0 else 0)) for i in range(24)]), (110, 130, 166), (255, 255, 255), rim_w=.55, body=.7, grain=.05)
    c.part(lambda q: q.dot(m, 9), (46, 56, 84), (150, 180, 226), rim_w=.4, rim_a=.6)
    for a in range(0, 360, 60): c.part(lambda q: (q.limb(m, step(m, 8, a), .8, .6), [q.limb(step(m, 4.8, a), step(step(m, 4.8, a), 2.8, a + s), .5, .3) for s in (-52, 52)]), (178, 208, 244), (255, 255, 255), rim_w=.3)
    c.part(lambda q: q.dot(m, 2.3), (196, 146, 72), (255, 242, 196), rim_w=.4); return c.done()


def rail():
    c = Canvas(16, 4, D); c.flat(lambda q: q.poly((0, 1.1), (16, 1.1), (16, 2.9), (0, 2.9)), (24, 28, 44)); c.flat(lambda q: q.poly((0, 1.1), (16, 1.1), (16, 1.5), (0, 1.5)), (126, 146, 190), .9)
    for x in (4, 12): c.flat(lambda q: q.dot((x, 2.1), .55), (140, 156, 196))
    return c.done()


def crusher():
    """A great iron bell, frozen over, with teeth around its mouth."""
    c = Canvas(36, 34, D); m = 18
    for x in (6.5, 11, 15.6, 20.4, 25, 29.5): c.part(lambda q: q.poly((x - 2, 26), (x, 33), (x + 2, 26)), (150, 164, 196), (255, 255, 255), rim_w=.4, body=.8)
    c.part(lambda q: q.curve([(m, 2.4), (m + 6.4, 4.2), (m + 9, 12), (m + 11, 20), (m + 15, 25.4), (m + 14.4, 28), (m, 29), (m - 14.4, 28), (m - 15, 25.4), (m - 11, 20), (m - 9, 12), (m - 6.4, 4.2)]), (62, 64, 88), (206, 222, 255), rim_w=.8, body=1.0, grain=.09, warm=((90, 50, 50), .4))
    for y, w in ((22.4, 11.4), (10.4, 7.6)): c.part(lambda q: q.path([(m - w, y), (m, y + 1.5), (m + w, y)], [.85, 1, .85]), (176, 126, 62), (255, 238, 184), rim_w=.35)
    c.part(lambda q: q.poly(*[step((m, 16.6), 3.4 if i % 2 == 0 else 1.4, i * 30) for i in range(12)]), (150, 204, 240), (255, 255, 255), rim_w=.3)
    c.part(lambda q: q.curve([(m - 7, 5.4), (m - 4, 2), (m + 1, 1.2), (m + 6, 3), (m + 7.6, 6.4), (m + 4, 5.4), (m + 2, 8), (m - 2, 5.8), (m - 4.4, 8.4)]), (196, 212, 240), (255, 255, 255), rim_w=.5)
    c.part(lambda q: (q.dot((m, 1.8), 2.2), q.dot((m, 1.8), 1, fill=0)), (90, 96, 122), (220, 230, 250), rim_w=.3); return c.done()


def streak_cut(t):
    """One long stroke straight through an enemy."""
    x, y = field(96, 26); u = x / 96 + .5; head, tail = min(1, t * 2.6 + .3), max(0, t * 1.5 - .35); on = smooth(tail, tail + .16, u) * smooth(head, head - .05, u)
    w = 5.5 * np.sin(np.pi * np.clip(u, .01, .99)) ** .8 * (1 - t) ** .8 + .25; v = np.exp(-(np.abs(y - 2.2 * np.sin(u * 3)) / w) ** 1.6) * on * (1 - t ** 3); return image(ramp(v * .9 + .22), np.maximum(v, blur(np.clip(v, 0, 1), 2 * D) * .8))


def nova(t):
    """A ring of frost racing outwards."""
    x, y = field(130, 130, 2); r, a = np.hypot(x, y) / 65, np.arctan2(y, x); n = value_noise(a * 6 + 40, r * 5 + 9, 3, 1); R = .12 + .8 * (1 - (1 - t) ** 2.2)
    v = np.exp(-((r - R) / (.055 * (1.2 - t))) ** 2) * (.6 + .7 * n) + smooth(R, 0, r) * (1 - t) ** 1.5 * .5 * n + np.abs(np.cos(a * 6)) ** 60 * smooth(R, R * .4, r) * (r < R) * .8 * (1 - t); v *= (1 - t ** 2.2) * smooth(1, .93, r)
    return image(ramp(v * .8 + .1), np.clip(v, 0, 1))


def dash_line(t):
    x, y = field(80, 30); r = np.random.default_rng(5); v = np.zeros_like(x)
    for i in range(9):
        cy, x0, L = r.uniform(-11, 11), r.uniform(-34, 0), r.uniform(18, 44); u = (x - x0 + t * 26) / L; v += np.exp(-((y - cy) / r.uniform(.35, 1.0)) ** 2) * np.where((u > 0) & (u < 1), np.sin(np.pi * np.clip(u, 0, 1)) ** 1.3, 0)
    v *= (1 - t) ** 1.2; return image(ramp(v * .7 + .1), v)


if __name__ == '__main__':
    N = 6; f = {}
    for i in range(N):
        t = i / N; f |= {f'slash{i}': slash(t), f'slashUp{i}': slash(t, True), f'claw{i}': slash(t, cold=False, size=74), f'burst{i}': burst(t, 5), f'frostBurst{i}': burst(t, 9, True), f'smoke{i}': smoke(t, 2), f'flame{i}': flame(t), f'wave{i}': wave(t), f'streakCut{i}': streak_cut(t), f'nova{i}': nova(t).resize((195, 195), Image.LANCZOS), f'dashLine{i}': dash_line(t)}
    f |= {'glow': radial(96, 2.2), 'flake': radial(10, 1.1), 'dot': radial(10, .5), 'shard': shard(), 'emberShard': shard((190, 70, 40)), 'icicle': icicle(1), 'bauble': bauble(), 'chain': chain(),
          'gift0': gift((132, 24, 36), (70, 10, 24), (226, 176, 88), (255, 160, 140)), 'gift1': gift((34, 70, 122), (16, 34, 74), (214, 224, 244), (170, 206, 255)), 'gift2': gift((28, 86, 64), (12, 44, 38), (178, 36, 44), (160, 236, 190)),
          'star': star(), 'starEmpty': star(False), 'shuriken': shuriken(), 'snowball': snowball(), 'dart': dart(), 'treeDark': checkpoint(False), 'treeLit': checkpoint(True), 'sack': sack(), 'crate': crate(),
          'raftIce': raft(48, True), 'raftWood': raft(48, False), 'vent': vent(), 'crumble': crumble(), 'streak': streak(), 'gate': gate(), 'bell': bell(), 'alert': alert(), 'lost': alert(True), 'target': target(), 'saw': saw(), 'rail': rail(), 'crusher': crusher()}
    pack(f, 'fx/fx')
