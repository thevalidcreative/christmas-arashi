"""Paints the ground, platforms, spikes, buildings and trees of every level from its text map.
Writes public/assets/levels/<id>/<n>.webp (512 units wide each), map.json (light positions) and a card picture.
Run: python3 tools/art/terrain.py [level ...]   after changing a map in src/levels/maps.
"""
import hashlib
import json
import sys
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image

from paint import ASSETS, Canvas, blur, fbm, lerp, smooth, step, stones

MAPS = Path(__file__).resolve().parents[2] / 'src/levels/maps'
T, D, CHUNK = 16, 3, 512


def D_of(name): return 2.5 if name == '06-mountains' else 3


def use(name):
    """Pixels per unit. The tall mountain level is a little coarser, to fit in a phone's memory."""
    global D
    D = D_of(name)


WARM, COLD, RED, GREEN = 0xffb050, 0x70d8ff, 0xff5a3a, 0x90e0a0
C = lambda *v: np.array(v, 'float32')


def look(rock, rim, scene, snow=(206, 220, 246), cap=6.5, kind='rock', props=(), wall=None, wood=(66, 48, 44), pit=(4, 8, 20), lamp=WARM, spikes='ice', density=1.0):
    return dict(rock=rock, rim=rim, scene=scene, snow=snow, cap=cap, kind=kind, props=props, wall=wall, wood=wood, pit=pit, lamp=lamp, spikes=spikes, density=density)


LOOKS = {
    '01-village': look((44, 52, 82), (160, 192, 246), 'village', props=('cottage', 'pine', 'pine', 'fence', 'string', 'tree_lit', 'logs', 'sign')),
    '02-snowfall': look((40, 52, 78), (176, 206, 248), 'snowfall', cap=8, props=('pine', 'pine', 'pine', 'logs', 'stump', 'fence')),
    '03-river': look((42, 66, 98), (178, 226, 255), 'river', cap=5, props=('pine', 'pine', 'boat', 'fence', 'icerock', 'icerock'), pit='water'),
    '04-abandoned': look((40, 42, 56), (160, 174, 202), 'abandoned', props=('ruin', 'dead', 'dead', 'grave', 'fence', 'grave', 'logs'), lamp=GREEN),
    '05-cavern': look((26, 48, 78), (134, 212, 248), 'cavern', (160, 214, 240), 3.2, props=('crystal', 'icicles_up', 'icerock', 'crystal', 'lantern_old', 'icicles_up'), wall=((20, 50, 84), 'rock'), lamp=COLD),
    '06-mountains': look((50, 62, 98), (188, 208, 252), 'mountains', cap=7.5, props=('pine', 'icerock', 'icerock', 'flag', 'cairn')),
    '07-shadow': look((25, 24, 44), (118, 116, 180), 'shadow', (124, 128, 176), 4.5, props=('dead', 'dead', 'thorn', 'grave', 'pine', 'thorn'), lamp=0xc8a0ff),
    '08-fortress': look((52, 44, 72), (218, 184, 216), 'fortress', cap=5.5, kind='brick', props=('banner', 'statue', 'brazier', 'crates', 'string', 'candles'), wall=((58, 48, 84), 'brick'), spikes='iron'),
    '09-dark': look((40, 20, 32), (255, 132, 96), 'dark', (120, 84, 92), 3.4, props=('thorn', 'spire', 'dead', 'brazier', 'grave', 'thorn'), wall=((36, 14, 26), 'brick'), pit='ember', lamp=RED, spikes='iron'),
    '10-battle': look((44, 28, 44), (255, 178, 130), 'throne', (150, 122, 142), 3, kind='brick', props=('brazier', 'statue', 'candles', 'spire'), wall=((38, 22, 40), 'brick'), pit='ember', lamp=0xff9040, spikes='iron', density=.8),
}


# ---------- Things that stand on the ground. Each returns (image, lights); its base is the bottom centre. ----------
def new(w, h): c = Canvas(w, h, D, 2); c.w, c.h = w, h; return c


def snow_on(c, L, pts, w=1.4): c.part(lambda q: q.path(pts, [w * .7] + [w] * (len(pts) - 2) + [w * .7]), L['snow'], (255, 255, 255), rim_w=.4, body=.6)


def pine(L, r, lit=False):
    """A heavy fir: layered boughs that droop under clumps of snow."""
    h = r.uniform(70, 124) if not lit else 88; w = h * .66; c = new(w + 6, h); m = (w + 6) / 2; g = [v * .5 + a for v, a in zip(L['rock'], (0, 16, 13))]; lights, bulbs = [], []
    c.part(lambda q: q.limb((m, h + 2), (m, h * .2), h * .028, h * .008), (34, 27, 32), L['rim'], grain=.15); n = int(9 + h / 11)
    for i in range(n):
        t = i / (n - 1); y = h * .045 + t * h * .84; half = w * (.045 + .43 * t ** .85); shade = .62 + .5 * r.random(); col = [v * shade for v in g]; boughs, snow = [], []
        for s in (-1, 1):
            for j in range(3):
                reach = half * (1 - j * .27) * r.uniform(.86, 1.08); dy = h * (.05 + .035 * t) * r.uniform(.8, 1.2) - j * h * .012; tip = (m + s * reach, y + dy); root = (m + s * reach * .08, y - h * .035); teeth = max(3, int(reach / 4)); under = []
                for k in range(teeth): u = 1 - (k + .5) / teeth; under += [(m + s * reach * (u + .04), y + dy * u ** 1.3 + h * .012), (m + s * reach * (u - .03), y + dy * u ** 1.3 + h * r.uniform(.03, .05))]
                boughs.append([root, (m + s * reach * .55, y + dy * .32 - h * .012), tip, *under, (m, y + h * .02)])
                if r.random() < .78: a, b = sorted(r.uniform(.25, .95, 2)); b = max(b, a + .28); snow.append([(m + s * reach * u, y + dy * u ** 1.5 - h * .014) for u in (a, (a + b) / 2, min(1, b))])
        c.part(lambda q: [q.poly(*b) for b in boughs], col, L['rim'], rim_w=.4, rim_a=.32, body=.5, grain=.2)
        if snow: c.part(lambda q: [q.path(s, [.5, h * .0135, .4]) for s in snow], [v * .9 for v in L['snow']], (255, 255, 255), rim_w=.45, body=.8)
        if lit:
            for _ in range(2 + i // 3): x = m + r.uniform(-.85, .85) * half; bulbs.append((x, y + h * .045, ((255, 206, 110), (255, 110, 84), (140, 206, 255))[r.integers(3)]))
    for x, y, col in bulbs: c.flat(lambda q: q.dot((x, y), 2), col, .55, soft=1.1); c.flat(lambda q: q.dot((x, y), .66), (255, 250, 232))
    if lit: lights.append((0, -h * .5, WARM, 2.0))
    return c.done(), lights


def dead(L, r):
    h = r.uniform(70, 120); c = new(h * .95, h); col = [v * .5 for v in L['rock']]
    def grow(p, a, n, w, k, q):
        for _ in range(3): a += r2.uniform(-15, 15); e = step(p, n / 3, a); q.limb(p, e, w, w * .84); p, w = e, w * .84
        if k:
            for j in range(r2.integers(2, 4)): grow(p, a + r2.uniform(20, 58) * (1 if j % 2 else -1), n * r2.uniform(.55, .75), w * .66, k - 1, q)
    seed = int(r.integers(1 << 30)); r2 = np.random.default_rng(seed)
    c.part(lambda q: (grow((h * .47, h), 180, h * .4, h * .042, 4, q), q.limb((h * .47, h * .95), (h * .36, h), 3, 1), q.limb((h * .47, h * .95), (h * .59, h), 3, 1)), col, L['rim'], rim_w=.45, rim_a=.6, grain=.2)
    return c.done(), []


def cottage(L, r, ruined=False):
    w, h = r.uniform(84, 112), r.uniform(38, 46); W, H = w + 30, h * 2.35 + 14; c = new(W, H); m, wall = W / 2, H - h; top = wall - h * .95; e = 9; stone, wood = [v * .82 for v in L['rock']], [v * .8 for v in L['wood']]; lights = []
    x0, x1 = m - w / 2, m + w / 2
    if not ruined:
        c.part(lambda q: q.poly((m + w * .22, H - h), (m + w * .22, top - 9), (m + w * .34, top - 9), (m + w * .34, H - h)), stone, L['rim'], grain=.2, rim_w=.6); snow_on(c, L, [(m + w * .2, top - 10), (m + w * .28, top - 11), (m + w * .36, top - 10)], 2)
    c.part(lambda q: q.poly((x0, H), (x0, wall - 2), *([(m, top + 4)] if not ruined else [(m - w * .2, wall - 16), (m - w * .06, wall - 4), (m + w * .1, wall - 20), (m + w * .2, wall + 5)]), (x1, wall - 2 if not ruined else wall + 12), (x1, H)), wood, L['rim'], rim_w=.7, body=.3, grain=.14)
    for i in range(int(h // 5)): c.flat(lambda q: q.limb((x0 + 1, wall + i * 5 + 3), (x1 - 1, wall + i * 5 + 3), .28, .28), (12, 10, 18), .55)
    for x in (x0 + 2, m, x1 - 2): c.part(lambda q: q.limb((x, wall if not ruined else wall + 13), (x, H), 1.7, 1.7), [v * .75 for v in wood], L['rim'], rim_w=.4, grain=.12)
    c.part(lambda q: q.poly((x0 - 2, H), (x0 - 1, H - 7), (x1 + 1, H - 7), (x1 + 2, H)), stone, L['rim'], grain=.25, rim_w=.5)
    dx = m - w * .2; c.part(lambda q: (q.poly((dx - 7, H), (dx - 7, H - 21), (dx + 7, H - 21), (dx + 7, H)), q.dot((dx, H - 21), 7, 5)), (52, 24, 28) if not ruined else (12, 11, 20), L['rim'], rim_w=.4, grain=.1); c.flat(lambda q: q.dot((dx + 4.6, H - 12), .8), (220, 170, 90))
    if not ruined: # Wreath
        c.part(lambda q: [q.dot((dx + 3.4 * np.cos(a), H - 18 + 3.4 * np.sin(a)), 1.3) for a in np.arange(0, 6.3, .5)], (28, 74, 50), (130, 200, 160), rim_w=.3); c.flat(lambda q: q.dot((dx, H - 14.4), 1.2), (200, 40, 48))
    for wx in (m + w * .13, m + w * .34):
        y = H - h * .52; glow = not ruined or (r.random() < .5); c.part(lambda q: q.poly((wx - 7, y - 8.4), (wx + 7, y - 8.4), (wx + 7, y + 7), (wx - 7, y + 7)), [v * .6 for v in wood], L['rim'], rim_w=.4)
        c.flat(lambda q: q.poly((wx - 5.4, y - 6.8), (wx + 5.4, y - 6.8), (wx + 5.4, y + 5.4), (wx - 5.4, y + 5.4)), (255, 190, 92) if glow and not ruined else (96, 150, 110) if glow else (10, 11, 20))
        if glow: c.flat(lambda q: q.dot((wx, y + 2), 4.4, 3.6), (255, 236, 170) if not ruined else (170, 230, 180), .7, soft=1.6); lights.append((wx - m, y - H, WARM if not ruined else GREEN, 1.5 if not ruined else .8))
        c.part(lambda q: (q.limb((wx, y - 7), (wx, y + 5.6), .55, .55), q.limb((wx - 5.6, y - 1), (wx + 5.6, y - 1), .55, .55)), [v * .6 for v in wood], L['rim'], rim_a=.2); snow_on(c, L, [(wx - 7.4, y + 7.4), (wx, y + 6.8), (wx + 7.4, y + 7.4)], 1.3)
    if ruined:
        for a, b in (((x0, wall - 2), (m - w * .1, top + 10)), ((m - w * .1, top + 10), (m + w * .16, wall - 8)), ((x0 + 14, wall - 12), (x0 + 20, wall + 4))): c.part(lambda q: q.limb(a, b, 1.6, 1.4), wood, L['rim'], rim_w=.4, grain=.12)
        snow_on(c, L, [(x0 - 2, wall - 3), (m - w * .2, wall - 17), (m - w * .08, wall - 6)], 2)
    else:
        c.part(lambda q: q.poly((x0 - e, wall + 4), (m, top), (x1 + e, wall + 4), (x1 + e - 3, wall + 8), (m, top + 8), (x0 - e + 3, wall + 8)), [v * .7 for v in wood], L['rim'], rim_w=.6)
        c.part(lambda q: q.curve([(x0 - e - 1, wall + 4), (lerp(x0, m, .3), lerp(wall, top, .36) - 3), (m - 6, top - 5), (m + 6, top - 5), (lerp(x1, m, .3), lerp(wall, top, .36) - 3), (x1 + e + 1, wall + 4), (x1 + 2, wall + 4.4), (lerp(x1, m, .4), lerp(wall, top, .3) + 3.6), (m, top + 5), (lerp(x0, m, .4), lerp(wall, top, .3) + 3.2), (x0 - 2, wall + 4.6)]), L['snow'], (255, 255, 255), rim_w=1.0, body=.8, grain=.04)
        for i in range(13): # Icicles and fairy lights along the eaves
            t = i / 12; s = -1 if t < .5 else 1; u = abs(t - .5) * 2; x = m + s * u * (w / 2 + e - 2); y = lerp(top + 7, wall + 8, u); col = ((255, 206, 110), (255, 96, 80), (120, 214, 150))[i % 3]; c.flat(lambda q: q.dot((x, y + 1), 1.8), col, .6, soft=1); c.flat(lambda q: q.dot((x, y + 1), .7), (255, 248, 224))
    return c.done(), lights


def fence(L, r):
    w = r.integers(3, 6) * 12; c = new(w + 6, 24); y = 24
    for yy in (11, 17): c.part(lambda q: q.limb((2, yy), (w + 4, yy + r.uniform(-.6, .6)), 1, 1), L['wood'], L['rim'], rim_w=.35, grain=.12)
    for i in range(w // 12 + 1): x = 3 + i * 12; t = r.uniform(4, 7); c.part(lambda q: q.poly((x - 1.8, y), (x - 1.8, t + 2), (x, t), (x + 1.8, t + 2), (x + 1.8, y)), L['wood'], L['rim'], rim_w=.4, grain=.12); snow_on(c, L, [(x - 2, t + 1), (x, t), (x + 2, t + 1)], 1.3)
    return c.done(), []


def lamp(L, r=None):
    c = new(30, 60); col = (30, 28, 42); bulb = tuple((L['lamp'] >> s) & 255 for s in (16, 8, 0))
    c.part(lambda q: (q.limb((9, 60), (9, 12), 1.4, 1.1), q.limb((9, 60), (9, 54), 3, 1.5), q.path([(9, 14), (12, 8), (19, 7), (21, 11)], [1.1, 1, .9, .7])), col, L['rim'], rim_w=.4)
    c.part(lambda q: q.poly((16, 14), (21, 10), (26, 14), (25, 26), (17, 26)), col, L['rim'], rim_w=.4); c.flat(lambda q: q.poly((17.6, 15), (24.4, 15), (23.8, 24.4), (18.2, 24.4)), bulb); c.flat(lambda q: q.dot((21, 20.4), 2, 3), (255, 250, 226), .95, soft=.6)
    c.flat(lambda q: (q.limb((21, 14), (21, 25), .3, .3)), col); snow_on(c, L, [(15.4, 13.6), (21, 9.8), (26.6, 13.6)], 1.3); c.part(lambda q: q.path([(5, 32), (9, 30), (13, 32), (11, 36), (9, 33), (7, 36)], [.8] * 6), (150, 26, 36), (255, 140, 120), rim_w=.3)
    return c.done(), [(6, -40, L['lamp'], 2.4)]


def string(L, r):
    w = 84; c = new(w, 54); lights = []
    for x in (4, w - 4): c.part(lambda q: q.limb((x, 54), (x, 6), 1.4, 1), L['wood'], L['rim'], rim_w=.35); snow_on(c, L, [(x - 1.6, 6), (x, 5), (x + 1.6, 6)], 1.2)
    y = lambda t: 8 + 13 * (1 - (2 * t - 1) ** 2); c.flat(lambda q: q.path([(4 + (w - 8) * t, y(t)) for t in np.linspace(0, 1, 13)], [.3] * 13), (16, 16, 26))
    for i in range(1, 10):
        t = i / 10; x, yy = 4 + (w - 8) * t, y(t) + 2; col = ((255, 90, 76), (255, 206, 110), (110, 200, 255), (120, 224, 150))[i % 4]; c.flat(lambda q: q.dot((x, yy), 3), col, .5, soft=1.4); c.part(lambda q: q.dot((x, yy), 1.2, 1.6), col, (255, 255, 255), rim_w=.4)
        if i % 3 == 0: lights.append((x - w / 2, yy - 54, (col[0] << 16) | (col[1] << 8) | col[2], .7))
    return c.done(), lights


def logs(L, r):
    c = new(44, 24)
    for x, y in ((9, 18), (22, 18), (35, 18), (15.5, 8), (28.5, 8)):
        c.part(lambda q: q.dot((x, y), 6), L['wood'], L['rim'], rim_w=.5, grain=.15)
        for k in (4, 2): c.flat(lambda q: (q.dot((x, y), k), q.dot((x, y), k - .5, fill=0)), (24, 16, 20), .5)
    snow_on(c, L, [(8, 3), (16, 1.8), (28, 1.8), (36, 3.4)], 2); return c.done(), []


def stump(L, r):
    c = new(30, 20); c.part(lambda q: q.poly((3, 20), (7, 13), (8, 5), (22, 5), (23, 13), (27, 20)), L['wood'], L['rim'], grain=.2); snow_on(c, L, [(7, 5), (15, 3.4), (23, 5)], 2.2); return c.done(), []


def sign(L, r):
    c = new(30, 34); c.part(lambda q: q.limb((15, 34), (15, 4), 1.5, 1.3), L['wood'], L['rim'], grain=.12); c.part(lambda q: q.poly((4, 8), (23, 8), (28, 13), (23, 18), (4, 18)), L['wood'], L['rim'], rim_w=.5, grain=.14)
    for y in (11.6, 14.6): c.flat(lambda q: q.limb((8, y), (20, y), .5, .5), (18, 14, 20), .7)
    snow_on(c, L, [(3, 7.6), (14, 6.6), (24, 7.8)], 1.5); return c.done(), []


def boat(L, r):
    c = new(66, 26); c.part(lambda q: q.curve([(3, 8), (10, 21), (26, 25), (46, 25), (58, 20), (64, 6), (50, 12), (20, 13)]), L['wood'], L['rim'], rim_w=.6, body=.6, grain=.12)
    for y in (16, 20): c.flat(lambda q: q.path([(9, y), (32, y + 2.4), (58, y - 1)], [.25] * 3), (14, 12, 18), .7)
    snow_on(c, L, [(4, 8), (20, 11.6), (48, 11), (62, 6.4)], 1.8); return c.done(), []


def icerock(L, r):
    """A cluster of leaning, faceted boulders under snow."""
    w, h = r.uniform(40, 66), r.uniform(26, 50); c = new(w + 8, h); base = [v * .8 + a for v, a in zip(L['rock'], (0, 10, 24))]
    for k, (cx, s) in enumerate(((.26, .62), (.78, .5), (.5, 1.0))):
        x, hh, ww = 4 + w * cx, h * s * .94, w * (.2 + .16 * s); lean = r.uniform(-.25, .25) * ww; top = [(x - ww * .34 + lean, h - hh * .86), (x + ww * .06 + lean, h - hh), (x + ww * .5 + lean * .6, h - hh * .74)]; crease = (x - ww * .04 + lean * .5, h - hh * .56); foot = (x + ww * .05, h + 1)
        c.part(lambda q: q.poly((x - ww, h + 1), (x - ww * .84, h - hh * .42), *top, (x + ww * .9, h - hh * .34), (x + ww, h + 1)), base, L['rim'], rim_w=.6, body=.45, grain=.05)
        c.flat(lambda q: q.poly(top[1], top[2], (x + ww * .9, h - hh * .34), (x + ww, h + 1), foot, crease), (4, 9, 26), .42); c.flat(lambda q: q.poly((x - ww * .84, h - hh * .42), top[0], crease, (x - ww * .4, h - hh * .2)), [min(255, v * 1.5 + 18) for v in base], .4)
        c.flat(lambda q: q.path([top[1], crease, foot], [.2, .32, .15]), L['rim'], .45); snow_on(c, L, [(x - ww * .8, h - hh * .45), top[0], top[1], (x + ww * .3 + lean, h - hh * .88)], 1.9)
    return c.done(), []


def crystal(L, r):
    c = new(52, 48); pts = [(26 + r.uniform(-12, 12), r.uniform(-38, 38), r.uniform(18, 44)) for _ in range(6)]; c.flat(lambda q: q.dot((26, 34), 18, 14), (70, 190, 250), .3, soft=6)
    for x, a, n in sorted(pts, key=lambda p: -p[2]):
        b, a = (x, 49), 180 - a; w = 2 + n * .06; tip = step(b, n, a); s1, s2 = step(step(b, n * .78, a), w, a + 90), step(step(b, n * .78, a), w, a - 90); c.part(lambda q: q.poly(step(b, w, a + 90), s1, tip, s2, step(b, w, a - 90)), (52, 142, 196), (226, 252, 255), rim_w=.6, body=.7)
        c.flat(lambda q: q.poly(step(b, .4, a - 90), step(step(b, n * .8, a), .4, a - 90), tip, s2, step(b, w, a - 90)), (16, 60, 116), .5); c.flat(lambda q: q.limb(step(b, n * .2, a), step(b, n * .74, a), .35, .3), (214, 250, 255), .8)
    return c.done(), [(0, -18, COLD, 1.7)]


def grave(L, r):
    c = new(24, 30); t = r.uniform(-1.5, 1.5); stone = [v * 1.05 for v in L['rock']]
    if r.random() < .5: c.part(lambda q: q.curve([(3, 32), (3 + t, 10), (12 + t, 3), (21 + t, 10), (21, 32)]), stone, L['rim'], rim_w=.6, grain=.2); snow_on(c, L, [(5 + t, 8), (12 + t, 3.4), (19 + t, 8)], 1.7)
    else: c.part(lambda q: (q.limb((12, 30), (12 + t, 4), 2.2, 2), q.limb((4 + t, 12), (20 + t, 11), 2, 2)), stone, L['rim'], rim_w=.5, grain=.2); snow_on(c, L, [(4 + t, 10), (12 + t, 9.4), (20 + t, 9)], 1.2)
    return c.done(), []


def thorn(L, r):
    c = new(56, 34); col = [v * .55 for v in L['rock']]
    for i in range(5):
        x, a, p, ws, n = 8 + i * 10, 180 + r.uniform(-34, 34), None, [], []; p = (x, 35); n = [p]
        for j in range(6): a += r.uniform(8, 26) * (1 if i % 2 else -1); p = step(p, 6, a); n.append(p)
        c.part(lambda q: (q.path(n, [2.2 - k * .34 for k in range(7)]), [q.limb(n[k], step(n[k], 3.4, 180 + 90 * (1 if k % 2 else -1)), .7, .1) for k in range(1, 6)]), col, L['rim'], rim_w=.4, rim_a=.6)
    return c.done(), []


def flag(L, r):
    c = new(44, 70); c.part(lambda q: q.limb((8, 70), (8, 3), 1.3, .8), L['wood'], L['rim'], rim_w=.35); c.part(lambda q: q.curve([(8, 6), (20, 4), (32, 9), (42, 7), (36, 15), (41, 22), (30, 22), (18, 18), (8, 21)]), (128, 22, 34), (255, 140, 120), rim_w=.6, body=.9); return c.done(), []


def cairn(L, r):
    c = new(30, 34); y = 34
    for w in (13, 10, 7.4, 4.6): c.part(lambda q: q.dot((15 + r.uniform(-1, 1), y - 4), w, 4.4), L['rock'], L['rim'], rim_w=.6, grain=.2); y -= 7.4
    snow_on(c, L, [(11.6, y + 3), (15, y + 1.4), (18.4, y + 3)], 1.4); return c.done(), []


def banner(L, r):
    c = new(34, 92); c.part(lambda q: (q.limb((17, 92), (17, 4), 1.6, 1.2), q.limb((3, 9), (31, 9), 1.1, 1.1)), (46, 40, 58), L['rim'], rim_w=.4); c.part(lambda q: q.poly((5, 10), (29, 10), (29, 58), (17, 50), (5, 58)), (116, 18, 32), (255, 150, 124), rim_w=.6, body=.6, grain=.06)
    for j in range(3): c.part(lambda q: q.poly((11 + j * 1.6, 40 - j * 8), (17, 30 - j * 8), (23 - j * 1.6, 40 - j * 8)), (204, 150, 74), (255, 240, 190), rim_w=.3)
    snow_on(c, L, [(3, 8), (17, 7.4), (31, 8)], 1.2); return c.done(), []


def statue(L, r):
    """A stone nutcracker on guard, its spear grounded."""
    c = new(44, 92); s = [v * 1.15 for v in L['rock']]; P = lambda fn, k=1.0, **o: c.part(fn, [v * k for v in s], L['rim'], **{**dict(rim_w=.6, body=.8, grain=.045), **o})
    P(lambda q: q.poly((5, 92), (8, 82), (36, 82), (39, 92)), .85); P(lambda q: q.poly((10, 82), (11, 75), (33, 75), (34, 82)), 1.05)
    for x in (17, 27): P(lambda q: q.poly((x - 4, 75), (x - 3.2, 55), (x + 3.4, 55), (x + 4, 75)), .8); P(lambda q: q.poly((x - 4.6, 75), (x - 3.6, 68), (x + 3.8, 68), (x + 5.4, 75)), .62)
    P(lambda q: q.limb((36, 84), (36, 16), .9, .75), .8); P(lambda q: q.poly((33.6, 18), (36, 6), (38.4, 18), (36, 21)), 1.2)
    P(lambda q: q.curve([(12, 58), (13, 46), (11.4, 36), (16, 31.6), (28, 31.6), (32.6, 36), (31, 46), (32, 58)])); P(lambda q: q.limb((13.4, 47.6), (30.6, 47.6), 1.3, 1.3), 1.3)
    for a in ((15, 34, 28, 46), (29, 34, 16, 46)): c.flat(lambda q: q.limb(a[:2], a[2:], .55, .55), (0, 0, 0), .35)
    P(lambda q: q.path([(12.4, 36), (8.6, 46), (10.6, 55)], [3, 2.6, 2.2]), .9); P(lambda q: q.path([(31.6, 36), (36, 43), (36, 48)], [3, 2.5, 2.3]), .9)
    P(lambda q: q.curve([(17, 32), (16.6, 24), (27.4, 24), (27, 32), (22, 34)]), .95); P(lambda q: q.poly((18.4, 29), (25.6, 29), (24.4, 35), (22, 37), (19.6, 35)), 1.25)
    for x in (19.8, 24.2): c.flat(lambda q: q.dot((x, 26.8), .9, .7), (0, 0, 0), .6)
    P(lambda q: q.poly((15.4, 24.4), (15, 8), (29, 8), (28.6, 24.4)), .72); P(lambda q: q.limb((14.6, 23.6), (29.4, 23.6), 1.1, 1.1), 1.3); P(lambda q: q.poly(*[step((22, 15.6), 3.6 if i % 2 == 0 else 1.5, 180 + i * 36) for i in range(10)]), 1.4)
    snow_on(c, L, [(14.6, 8), (22, 6.4), (29.4, 8)], 1.9); snow_on(c, L, [(9.4, 35), (13, 32.4), (16, 32)], 1.5); snow_on(c, L, [(6, 82), (22, 81), (38, 82)], 1.3); return c.done(), []


def brazier(L, r):
    c = new(30, 48); c.part(lambda q: (q.limb((15, 48), (15, 22), 1.6, 1.8), q.limb((8, 48), (15, 40), 1.2, 1.4), q.limb((22, 48), (15, 40), 1.2, 1.4), q.poly((4, 15), (26, 15), (21, 25), (9, 25))), (40, 34, 48), L['rim'], rim_w=.5)
    for col, s in (((255, 90, 30), 1), ((255, 170, 60), .68), ((255, 244, 190), .36)): c.flat(lambda q: q.curve([(15 - 9 * s, 15), (15 - 7 * s, 15 - 6 * s), (15 - 3 * s, 15 - 6 * s), (15 + 1 * s, 15 - 15 * s), (15 + 4 * s, 15 - 7 * s), (15 + 8 * s, 15 - 7 * s), (15 + 9 * s, 15)]), col, .95, soft=.5)
    return c.done(), [(0, -38, L['lamp'], 2.3)]


def crates(L, r):
    c = new(46, 38)
    for x, y, s in ((12, 28, 9), (33, 27, 10), (20, 10, 8)):
        c.part(lambda q: q.poly((x - s, y - s), (x + s, y - s), (x + s, y + s), (x - s, y + s)), L['wood'], L['rim'], rim_w=.5, grain=.15); c.part(lambda q: (q.limb((x - s + 2, y + s - 2), (x + s - 2, y - s + 2), 1.1, 1.1), q.limb((x - s + 1, y - s + 1), (x + s - 1, y - s + 1), 1, 1), q.limb((x - s + 1, y + s - 1), (x + s - 1, y + s - 1), 1, 1)), [v * 1.2 for v in L['wood']], L['rim'], rim_w=.35)
        snow_on(c, L, [(x - s, y - s), (x, y - s - .8), (x + s, y - s)], 1.4)
    return c.done(), []


def spire(L, r):
    h = r.uniform(60, 110); c = new(34, h); c.part(lambda q: q.poly((2, h), (9, h * .5), (13, h * .22), (18, 0), (21, h * .3), (25, h * .55), (32, h)), [v * .8 for v in L['rock']], L['rim'], rim_w=.7, body=.7, grain=.2)
    for i in range(4): y = h * (.35 + i * .16); c.flat(lambda q: q.path([(13 + i, y), (17, y + 5), (15, y + 10)], [.4, .7, .2]), (255, 110, 50), .9, soft=.3)
    return c.done(), [(0, -h * .4, L['lamp'], .9)]


def candles(L, r):
    c = new(40, 34)
    for i in range(6): x, h = 5 + i * 6, r.uniform(9, 24); c.part(lambda q: q.poly((x - 2, 34), (x - 1.9, 34 - h), (x + 1.9, 34 - h), (x + 2, 34)), (150, 122, 104), (255, 232, 196), rim_w=.5, grain=.05); c.flat(lambda q: q.dot((x, 31 - h), 2.6, 3.6), (255, 150, 60), .55, soft=1.2); c.flat(lambda q: q.curve([(x - .9, 34 - h), (x, 29 - h), (x + .9, 34 - h)]), (255, 240, 190))
    return c.done(), [(0, -22, L['lamp'], 1.5)]


def icicles_up(L, r):
    w = r.uniform(26, 48); c = new(w, 46)
    for i in range(int(w // 6)): x, h = 4 + i * 6 + r.uniform(-1, 1), r.uniform(8, 42) * (1 - abs(i / (w // 6) - .5)); c.part(lambda q: q.curve([(x - 3.6, 47), (x - 1.6, 46 - h * .6), (x, 46 - h), (x + 1.6, 46 - h * .6), (x + 3.6, 47)]), [v * .9 + a for v, a in zip(L['rock'], (6, 26, 44))], L['rim'], rim_w=.7, body=.8, grain=.08)
    return c.done(), []


def lantern_old(L, r):
    """A miner's lamp left on a crate."""
    c = new(26, 36); c.part(lambda q: q.poly((3, 20), (23, 20), (23, 36), (3, 36)), L['wood'], L['rim'], rim_w=.5, grain=.15); c.part(lambda q: q.limb((5, 34), (21, 22), 1.1, 1.1), L['wood'], L['rim'], rim_w=.35); c.part(lambda q: (q.limb((9, 19), (17, 19), 1.2, 1.2), q.limb((9.6, 8), (16.4, 8), 1.2, 1.2), q.path([(10, 7), (13, 3), (16, 7)], [.5] * 3)), (60, 52, 58), L['rim'], rim_w=.35); c.flat(lambda q: q.poly((10, 9), (16, 9), (16.6, 18), (9.4, 18)), (255, 180, 84)); c.flat(lambda q: q.dot((13, 14), 1.6, 2.6), (255, 246, 214), soft=.4)
    return c.done(), [(0, -22, WARM, 1.6)]


PROPS = dict(icicles_up=icicles_up, lantern_old=lantern_old, pine=pine, tree_lit=lambda L, r: pine(L, r, True), dead=dead, cottage=cottage, ruin=lambda L, r: cottage(L, r, True), fence=fence, string=string, logs=logs, stump=stump, sign=sign, boat=boat, icerock=icerock, crystal=crystal,
             grave=grave, thorn=thorn, flag=flag, cairn=cairn, banner=banner, statue=statue, brazier=brazier, crates=crates, spire=spire, candles=candles)


def tuft(L, r):
    """Frosted grass, right at the front."""
    c = new(18, 14); warm = L['spikes'] == 'iron'
    lean = r.uniform(-22, 22)
    for _ in range(r.integers(5, 11)):
        x, a, n = 9 + r.uniform(-4, 4), 180 + lean + r.uniform(-24, 24), r.uniform(3, 9); mid = step((x, 14), n * .55, a); tip = step(mid, n * .5, a + r.uniform(-26, 26)); c.part(lambda q: q.path([(x, 14.4), mid, tip], [.7, .5, .08]), [v * .42 for v in L['rock']], L['rim'], rim_w=.25, rim_a=.8); c.flat(lambda q: q.limb(mid, tip, .2, .08), L['snow'], .7 if not warm else .35)
    return c.done()


def roots(L, r):
    """Roots and frozen vines hanging from a ledge."""
    n = r.uniform(12, 34); c = new(14, n + 4)
    for _ in range(r.integers(1, 4)):
        p = [(7 + r.uniform(-4, 4), 0)]; k = n * r.uniform(.5, 1)
        for i in range(5): p.append((p[-1][0] + r.uniform(-1.7, 1.7), p[-1][1] + k / 5))
        c.part(lambda q: q.path(p, [1.0, .85, .7, .5, .35, .1]), [v * .36 for v in L['rock']], L['rim'], rim_w=.25, rim_a=.55)
        for q0 in p[1:4]: c.flat(lambda q: q.limb(q0, (q0[0] + r.uniform(-3, 3), q0[1] + r.uniform(2, 5)), .3, .06), [v * .4 for v in L['rock']])
    return c.done()


def spikes_image(L, r):
    c = new(18, 18); iron = L['spikes'] == 'iron'
    for x, h, lean in sorted(((3.4, r.uniform(9, 12), -1.6), (14.6, r.uniform(9, 12), 1.6), (9, r.uniform(13, 16), r.uniform(-1, 1))), key=lambda s: -s[1]):
        w = 1.7 if iron else 2.6; c.part(lambda q: q.poly((x - w, 18.4), (x + lean, 18 - h), (x + w, 18.4)), (92, 88, 106) if iron else (108, 162, 214), (255, 255, 255) if not iron else (255, 224, 210), rim_w=.6, body=.9); c.flat(lambda q: q.poly((x + lean * .5, 18.4), (x + lean, 18 - h), (x + w, 18.4)), (10, 16, 40), .4)
    if iron: c.part(lambda q: q.limb((0, 17.4), (18, 17.4), 1.2, 1.2), (48, 44, 60), L['rim'], rim_w=.4)
    return c.done()


def slab(L, width, r):
    """One-way platform: planks, or carved stone in the castles."""
    w = width * T; c = new(w + 6, 24); x1 = w + 4
    if L['kind'] == 'brick' or L['spikes'] == 'iron':
        c.part(lambda q: q.poly((3, 4), (x1 - 1, 4), (x1 - 2, 11), (4, 11)), [v * 1.1 for v in L['rock']], L['rim'], rim_w=.6, grain=.18)
        for x in (9, x1 - 9): c.part(lambda q: q.poly((x - 4, 10), (x + 4, 10), (x + 1.4, 19), (x - 1.4, 19)), L['rock'], L['rim'], rim_w=.5, grain=.15)
    else:
        for i in range(2): c.part(lambda q: q.limb((4, 6 + i * 3), (x1 - 2, 6 + i * 3 + r.uniform(-.3, .3)), 1.6, 1.6), L['wood'], L['rim'], rim_w=.4, grain=.15)
        for x in (8, x1 - 8): c.part(lambda q: (q.limb((x, 4), (x, 14), 1.6, 1.3)), [v * .8 for v in L['wood']], L['rim'], rim_w=.4, grain=.15)
        for i in range(width * 2): x = r.uniform(6, w); n = r.uniform(3, 8); c.part(lambda q: q.poly((x - 1.1, 9), (x, 9 + n), (x + 1.1, 9)), (120, 170, 216), (255, 255, 255), rim_w=.35)
    n = width * 3; tops = [(3 + (w - 0) * i / n, 2.4 + r.uniform(-.6, .5)) for i in range(n + 1)]; lows = [(x, 5.4 + r.uniform(-.6, 1.8)) for x, _ in tops[::-1]]
    c.part(lambda q: q.curve([(1.4, 4.4), *tops, (x1 + .6, 4.4), *lows], n=4), L['snow'], (255, 255, 255), rim_w=.6, body=.6); return c.done()


# ---------- Ground ----------
def carve(L, x, y, seed, rough=1.0):
    """Colour of cut rock or masonry before light from outside. Returns colour and relief."""
    if L['kind'] == 'brick':
        wob = (fbm(x, y, seed + 21, 32, 3) - .5) * 2.4; yy = y + wob; row = np.floor(yy / 8); bx = (x + wob + (row % 2) * 9 + (row * 5) % 7) % 18; key = np.floor((x + wob + (row % 2) * 9 + (row * 5) % 7) / 18); tone = ((key * 7349 + row * 9151) % 17) / 17; edge = np.minimum(np.minimum(bx, 18 - bx), np.minimum(yy % 8, 8 - yy % 8)); chip = fbm(x, y, seed + 3, 8, 4, .6)
        high = smooth(.1, 1.7, edge + (chip - .5) * 1.6) * (.75 + .5 * tone) + chip * .3; joint = smooth(.15, .95, edge + (chip - .5) * 1.2)
    else:
        bend = (fbm(x, y, seed + 21, 32, 3) - .5) * 11; tone, edge, ox, oy = stones(x + bend, y + bend * .5, seed, 25, 15); t2, e2, _, _ = stones(x - bend, y + bend, seed + 7, 9, 6.5); grit = fbm(x, y, seed + 3, 8, 4, .62)
        high = smooth(0, .3, edge) * .8 + tone * .6 - (oy * .55 + ox * .25) + smooth(0, .22, e2) * .24 + t2 * .22 + grit * .42; joint = smooth(.0, .085, edge + (grit - .5) * .07) * (.6 + .4 * smooth(0, .07, e2))
    gy, gx = np.gradient(blur(np.clip(high / 2.4, 0, 1), .42 * D) * 2.4); face = np.clip((gx * .55 + gy * .84) * D * 1.05 * rough, -.62, 1.15)
    return C(*L['rock']) * ((.62 + .5 * tone) * (.35 + .65 * joint))[..., None], face


def ground(rows, L, x0, seed):
    """Terrain for one chunk, painted with padding so neighbouring chunks match exactly."""
    H, W = len(rows), len(rows[0]); PAD = 4; tx0 = x0 // T; n = CHUNK // T; K = int(T * D)
    at = lambda x, y: rows[min(max(y, 0), H - 1)][min(max(x, 0), W - 1)]
    grid = lambda f: np.array([[1.0 if f(tx0 + x - PAD, y - PAD) else 0 for x in range(n + 2 * PAD)] for y in range(H + 2 * PAD)], 'float32')
    solid = grid(lambda x, y: at(x, y) in '#~'); icy = grid(lambda x, y: 0 <= y < H and at(x, y) == '~'); up = lambda g: np.kron(g, np.ones((K, K), 'float32'))
    S, ice = up(solid), up(icy); y, x = np.mgrid[0:S.shape[0], 0:S.shape[1]].astype('float32') / D; x += x0 - PAD * T; y -= PAD * T; fy = y % T
    open_above = np.vstack([np.zeros((1, solid.shape[1]), 'float32'), 1 - solid[:-1]]); surface = solid * open_above; top = up(surface); below_open = up((1 - solid) * np.vstack([solid[1:], solid[-1:]]))
    base, face = carve(L, x, y, seed)
    # Outline: true where feet stand, broken and bulging down the sides.
    near_top = np.clip(blur(top, 2.4 * D) * 1.9, 0, 1); big, _, _, _ = stones(x, y, seed + 31, 13, 11); rough = (big - .5) * .62 + (fbm(x, y, seed + 32, 8, 3) - .5) * .5; a = smooth(.46, .54, blur(S, 3.0 * D) * (1 - near_top) + blur(S, 1.2 * D) * near_top + rough * lerp(.62, .02, near_top))
    # Light reaches a little way in, then the rock sinks into darkness with only its shapes left.
    deep = np.clip((blur(S, 24 * D) - .5) * 1.75, 0, 1); deep = np.clip(deep + (fbm(x, y, seed + 4, 64, 4) - .5) * .5, 0, 1); reach = (1 - deep) ** 1.1; c = base * (.42 + 1.5 * reach + face * (.4 + 1.7 * reach))[..., None]
    night = C(*L['rock']) * .16 + C(2, 3, 9); c = lerp(night * (1 + .8 * face)[..., None], c, np.clip(reach * 1.5 + .12, 0, 1)[..., None])
    ey, ex = np.gradient(blur(a, .75 * D)); lit = np.clip((ex * .6 + ey * .8) * D * 1.9, 0, 1); c = lerp(c, C(*L['rim']), (lit * .8 * (.55 + .6 * np.clip(face + .5, 0, 1)))[..., None])
    if L['scene'] in ('dark', 'throne'): vein = smooth(.9, .98, fbm(x, y, seed + 9, 32, 4, .5, None, True)) * smooth(1, .35, deep) * smooth(8, 20, fy + 16 * (1 - top)); c = lerp(c, C(255, 96, 34), (vein * .85)[..., None]) + C(120, 30, 8) * np.clip(blur(vein, 2.2 * D) * 1.6, 0, 1)[..., None]
    # Ice sheet.
    streak = smooth(.45, .9, fbm(x - fy * 1.5, y * .2, seed + 7, 16, 4, .6)); crack = smooth(.93, .985, fbm(x + fy, y * 2, seed + 8, 32, 4, .5, None, True)); sheet = blur(ice, .7 * D) * smooth(14.5 + 4 * (rough), 7, fy) * a
    c = lerp(c, (lerp(C(46, 112, 168), C(170, 224, 250), streak[..., None]) * (1.12 - fy / 20)[..., None]), (sheet * .95)[..., None]); c = lerp(c, C(226, 248, 255), (crack * sheet * .7)[..., None]); c = lerp(c, C(250, 254, 255), (ice * smooth(1.5, .3, fy) * a)[..., None])
    # Settled snow: rounded banks above the edge, hollows and a few tongues below it.
    line = lambda k, s: value(x, seed + k, s); bank = .55 * line(3, 32) + .3 * line(5, 16) + .15 * line(6, 8); tongue = smooth(.66, .95, line(4, 8)) * 4.5; thick = L['cap'] * (.45 + .95 * bank) + tongue * (L['cap'] / 7); rise = .8 + 3.0 * bank * min(1, L['cap'] / 5)
    lip = blur(up(surface), 1.1 * D); cover = np.maximum(top * smooth(thick + .4, thick - .4, fy), smooth(.12, .3, lip) * (1 - S) * smooth(thick * .72, thick * .45, fy) * up(np.maximum(np.roll(surface, 1, 1), np.roll(surface, -1, 1)))); above = below_open * smooth(T - rise - .4, T - rise + .4, fy); soft = 1 - np.maximum(ice, up(np.vstack([icy[1:], icy[-1:]])))
    snow = smooth(.42, .58, blur(np.maximum(cover, above) * soft, .75 * D)); shadow = np.clip(blur(np.roll(snow, int(3.2 * D), 0), 1.6 * D) - snow, 0, 1); c *= (1 - .72 * shadow * (S > 0))[..., None]
    sy, sx = np.gradient(blur(snow, 1.5 * D)); glowing = np.clip((sx * .35 + sy * .94) * D * 2.6, 0, 1); drop = np.clip((np.where(below_open > 0, fy - T, fy) + rise) / np.maximum(thick + rise, 1), 0, 1); sc = lerp(C(*L['snow']) * .96, C(*L['snow']) * C(.36, .43, .6), (drop ** 1.15)[..., None]) * (.93 + .14 * fbm(x, y, seed + 6, 8, 3))[..., None]; sc = lerp(sc, np.minimum(C(*L['snow']) * 1.22 + 14, 255), (glowing * .95)[..., None])
    c = lerp(c, sc, snow[..., None]); a = np.maximum(a, snow); cut = slice(PAD * K, -PAD * K); c, a = c[cut, cut], a[cut, cut]
    return Image.fromarray(np.dstack([np.clip(c, 0, 255), np.clip(a, 0, 1) * 255]).astype('uint8'), 'RGBA')


def value(x, seed, scale):
    from paint import value_noise
    return value_noise(x, x * 0, seed, scale)


def back(rows, L, x0, seed):
    """Walls behind roofed sections, and whatever lies at the bottom of the pits."""
    H, W = len(rows), len(rows[0]); PAD = 4; K = int(T * D); tx0 = x0 // T; n = CHUNK // T + 2 * PAD; cols = [min(max(tx0 + i - PAD, 0), W - 1) for i in range(n)]
    y, x = np.mgrid[0:H * K, 0:n * K].astype('float32') / D; x += x0 - PAD * T; out = np.zeros(x.shape + (4,), 'float32')
    if L['wall']:
        col, kind = L['wall']; roof = np.array([1.0 if rows[0][c] == '#' else 0 for c in cols], 'float32'); m = blur(np.broadcast_to(np.kron(roof, np.ones(K, 'float32')), x.shape), 5 * D); m = smooth(.4, .6, m + (fbm(x, y, seed, 32, 5) - .5) * .8)
        base, face = carve({**L, 'kind': kind, 'rock': col}, x * .62, y * .62, seed + 50, .8); murk = fbm(x, y, seed + 1, 128, 5, .55); c = base * ((.5 + .34 * face) * (.45 + .95 * murk) * (1.1 - .7 * np.abs(y / (H * T) - .45) * 2))[..., None]; out[..., :3] = c; out[..., 3] = m * 244
    pit = np.array([0.0 if any(rows[yy][c] in '#~' for yy in range(H - 5, H)) else 1 for c in cols], 'float32'); m = np.broadcast_to(np.kron(pit, np.ones(K, 'float32')), x.shape); floor = H * T
    if L['pit'] == 'water': d = y - (floor - 24 + fbm(x, x * 0, seed, 16, 2) * 2); a = smooth(0, 1, d) * m * .92; c = lerp(C(34, 92, 130), C(6, 22, 48), np.clip(d / 24, 0, 1)[..., None]); glint = np.exp(-((d - .8) / .9) ** 2) + .5 * smooth(.72, .9, fbm(x, y * 6, seed + 2, 16, 3)) * (d > 0); c = lerp(c, C(200, 240, 255), np.clip(glint, 0, 1)[..., None])
    else:
        a = smooth(floor - 74, floor - 6, y + 20 * (fbm(x, y, seed + 2, 32, 4) - .5)) * m
        if L['pit'] == 'ember': c = lerp(C(20, 6, 14), C(226, 72, 26), (smooth(floor - 40, floor, y) * (.4 + .9 * fbm(x, y * 2, seed + 3, 16, 4)))[..., None])
        else: c = np.broadcast_to(C(*L['pit']), x.shape + (3,))
    a = a[..., None]; out[..., :3] = out[..., :3] * (1 - a) + c * a; out[..., 3] = np.maximum(out[..., 3], a[..., 0] * 255); cut = slice(PAD * K, -PAD * K)
    return Image.fromarray(np.clip(out[:, cut], 0, 255).astype('uint8'), 'RGBA')


def runs(row, chars):
    out, start = [], None
    for i, ch in enumerate(row + '\0'):
        if ch in chars and start is None: start = i
        if ch not in chars and start is not None: out.append((start, i - start)); start = None
    return out


def recede(im):
    """Scenery stands back from the action: darker and flatter, except where it glows."""
    a = np.asarray(im, 'float32').copy(); bright = a[..., :3].max(2); keep = smooth(205, 250, a[..., 0]) * smooth(60, 130, bright - a[..., 2]); a[..., :3] *= lerp(C(.52, .6, .76), C(1, 1, 1), keep[..., None]); return Image.fromarray(a.astype('uint8'), 'RGBA')


def plan(name):
    """Decide what stands where. Returns everything the chunk painters need."""
    text = (MAPS / f'{name}.txt').read_bytes(); rows = text.decode().split(); H, W = len(rows), len(rows[0]); L = LOOKS[name]; seed = int(name[:2]) * 101; r = np.random.default_rng(seed); solid = lambda x, y: 0 <= x < W and 0 <= y < H and rows[y][x] in '#~'
    use(name); behind, front, lights = [], [], []
    def stand(kind, cx, fy, variant):
        im, ls = PROPS[kind](L, np.random.default_rng(seed * 97 + variant)) if kind != 'lamp' else lamp(L)
        if kind != 'lamp': im = recede(im)
        behind.append((im, round((cx * D) - im.width / 2), round((fy + 2.2) * D) - im.height)); lights.extend([round(cx + lx, 1), round(fy + 2 + ly, 1), tint, size] for lx, ly, tint, size in ls)
    busy = {i for i, col in enumerate(zip(*rows)) for ch in col if ch in 'CXPc' for i in range(i - 3, i + 4)}; hall = next((i for i, ch in enumerate(''.join('K' if 'K' in c else '.' for c in map(''.join, zip(*rows)))) if ch == 'K'), None); v = 0; last = None
    for y in range(1, H):
        surface = ''.join('x' if solid(x, y) and not solid(x, y - 1) and rows[y - 1][x] != '^' else '.' for x in range(W))
        for x0, n in runs(surface, 'x'):
            x = x0 + r.uniform(.6, 2.4)
            while x < x0 + n - .8:
                head = next((k for k in range(1, 9) if solid(int(x), y - 1 - k)), 9); options = [p for p in L['props'] if p != last]; kind = options[r.integers(len(options))]; need = dict(cottage=(7.5, 8), ruin=(7.5, 7), pine=(3, 7), tree_lit=(3, 6), dead=(4, 7), string=(5.4, 4), banner=(2, 6), statue=(2.4, 6), spire=(2, 7), flag=(2, 5)).get(kind, (2.6, 3)); w = need[0]
                if x - x0 >= w / 2 - .5 and x0 + n - x >= w / 2 - .5 and head >= need[1] and int(x) not in busy: v += 1; last = kind; stand(kind, x * T, y * T, v % 7 if kind in ('pine', 'dead', 'thorn', 'icerock') else v); x += w * r.uniform(.55, 1.0) + r.uniform(.4, 2.4) / L['density']
                else: x += 1.1
        for x, ch in enumerate(rows[y]):
            if ch == 'l': stand('lamp', x * T + 8, (y + 1) * T, 0)
            if ch == '^': front.append((spikes_image(L, r), round(x * T * D - D), round((y + 1) * T * D - 17.5 * D)))
        for x, n in runs(rows[y], '='): front.append((slab(L, n, r), round((x * T - 3) * D), round((y * T - 3) * D)))
    for y in range(1, H): # Frosted grass along the edge of the snow, in front of everyone's feet.
        for x0, n in runs(''.join('x' if solid(x, y) and not solid(x, y - 1) and rows[y][x] == '#' and rows[y - 1][x] not in '^S)' else '.' for x in range(W)), 'x'):
            x = r.uniform(.1, 1.5)
            while x < n - .3: im = tuft(L, r); front.append((im, round((x0 + x) * T * D - im.width / 2), round((y * T + 1.6) * D - im.height))); x += r.uniform(1.2, 6.5)
    if L['scene'] in ('village', 'snowfall', 'abandoned', 'shadow', 'mountains', 'dark'):
        for y in range(H - 1):
            for x0, n in runs(''.join('x' if solid(x, y) and rows[y + 1][x] not in '#~ioB' else '.' for x in range(W)), 'x'):
                for _ in range(int(n * .35)): im = roots(L, r); front.append((im, round((x0 + r.uniform(.2, n - .2)) * T * D - im.width / 2), round(((y + 1) * T - 2) * D)))
    for y in range(H - 1): # Icicles under ledges
        for x0, n in runs(''.join('x' if solid(x, y) and rows[y + 1][x] not in '#~ioB' else '.' for x in range(W)), 'x'):
            for _ in range(int(n * 1.5)):
                x = (x0 + r.uniform(.1, n - .1)) * T; h = r.uniform(4, 15) if r.random() < .3 else r.uniform(3, 7); c = new(8, h + 4); warm = L['spikes'] == 'iron' and L['wall']; col = L['rock'] if warm else (104, 156, 204); c.part(lambda q: q.path([(4, 0), (4, h * .5), (4.3, h + 3)], [2.2, 1.2, .1]), col, L['rim'] if warm else (250, 255, 255), rim_w=.5, body=.8); front.append((c.done(), round((x - 4) * D), round((y + 1) * T * D - 2 * D)))
    return name, hashlib.sha1(text).hexdigest()[:12], rows, behind, front, lights


def paint_chunk(name, rows, i, behind, front):
    use(name); L, seed, ox = LOOKS[name], int(name[:2]) * 101, int(i * CHUNK * D); im = back(rows, L, i * CHUNK, seed)
    def drop(items):
        for p, px, py in items: # Only touch the pixels the item covers.
            x, y = px - ox, py; box = (max(0, -x), max(0, -y), min(p.width, im.width - x), min(p.height, im.height - y))
            if box[2] > box[0] and box[3] > box[1]: im.alpha_composite(p, (x + box[0], y + box[1]), box)
    drop(behind); im.alpha_composite(ground(rows, L, i * CHUNK, seed)); drop(front); path = ASSETS / f'levels/{name}/{i}.webp'; path.parent.mkdir(parents=True, exist_ok=True); im.save(path, quality=80, method=4)


def finish(name, digest, rows, lights):
    use(name)
    folder, count = ASSETS / 'levels' / name, chunks(rows)
    for old in folder.glob('*.webp'):
        if int(old.stem) >= count: old.unlink()
    whole = Image.new('RGBA', (int(count * CHUNK * D), int(len(rows) * T * D)))
    for i in range(count): whole.paste(Image.open(folder / f'{i}.webp').convert('RGBA'), (int(i * CHUNK * D), 0))
    (folder / 'map.json').write_text(json.dumps(dict(hash=digest, chunks=count, density=D, lights=lights), separators=(',', ':'))); card(name, LOOKS[name], whole, len(rows), rows)
    print(name, count, 'chunks', sum(f.stat().st_size for f in folder.iterdir()) // 1024, 'KB', len(lights), 'lights', flush=True)


def chunks(rows): return -(-len(rows[0]) * T // CHUNK)


CARD_AT = {'01-village': 12, '02-snowfall': 38, '03-river': 14, '04-abandoned': 34, '05-cavern': 66, '06-mountains': 108, '07-shadow': 62, '08-fortress': 112, '09-dark': 70, '10-battle': 88}


def scene_shot(name, L, whole, H, tx, vw=480, vh=270, hero=('player', 'idle0')):
    """A still of the finished level, for cards and icons."""
    Q = 2; out = Image.new('RGBA', (vw * Q, vh * Q)); base = max(0, H * T - vh) if H <= 17 else 12 * T
    for i in range(4):
        lay = Image.open(ASSETS / f'scenery/{L["scene"]}_{i}.webp').convert('RGBA'); out.alpha_composite(lay.crop((200 * i, lay.height - vh * Q, 200 * i + vw * Q, lay.height)))
    out.alpha_composite(whole.crop((int(tx * T * D), int(base * D), int((tx * T + vw) * D), int((base + vh) * D))).resize((vw * Q, vh * Q), Image.LANCZOS)); return out


def card(name, L, whole, H, rows): p = ASSETS / f'ui/cards/{name}.webp'; p.parent.mkdir(parents=True, exist_ok=True); scene_shot(name, L, whole, H, CARD_AT[name]).crop((160, 20, 960, 540)).resize((400, 260), Image.LANCZOS).convert('RGB').save(p, quality=82)


def menu_ledge():
    """The snowy outcrop the hero stands on in the menu."""
    use('menu'); rows = ['.' * 32] * 3 + ['.' * 7 + '#' * 25] * 2 + ['.' * 9 + '#' * 23] * 2 + ['.' * 11 + '#' * 21] * 3; L = {**LOOKS['01-village'], 'cap': 8}; im = ground(rows, L, 0, 77); r = np.random.default_rng(5)
    for x in (128, 150, 236, 300, 372, 420, 470): t = tuft(L, r); im.alpha_composite(t, (int(x * D), int(49.6 * D - t.height)))
    a = np.asarray(im.crop((90 * D, 36 * D, 512 * D, 160 * D)), 'float32').copy(); y = np.arange(a.shape[0]) / a.shape[0]; a[..., 3] *= smooth(1, .5, y)[:, None]; Image.fromarray(a.astype('uint8'), 'RGBA').save(ASSETS / 'ui/ledge.webp', quality=88)


if __name__ == '__main__':
    if sys.argv[1:] == ['menu']: menu_ledge(); sys.exit()
    with Pool(4) as pool:
        plans = pool.map(plan, sys.argv[1:] or list(LOOKS), chunksize=1)
        near = lambda n, items, i: [t for t in items if t[1] + t[0].width > i * CHUNK * D_of(n) and t[1] < (i + 1) * CHUNK * D_of(n)]
        pool.starmap(paint_chunk, [(n, rows, i, near(n, b, i), near(n, f, i)) for n, _, rows, b, f, _ in plans for i in range(chunks(rows))], chunksize=1)
        pool.starmap(finish, [(n, h, rows, ls) for n, h, rows, _, _, ls in plans], chunksize=1)
