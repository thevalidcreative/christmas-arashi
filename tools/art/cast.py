"""Paints the body parts of every jointed character. The game poses them live, joint by joint (src/rig).
Writes public/assets/chars/cast.webp, the large menu hero, and src/rig/parts.json with each part's joint.
Run: python3 tools/art/cast.py
"""
import json
from math import cos, pi, sin
from pathlib import Path

from paint import Canvas, lerp, pack, step

PARTS = {}
BLACK, WHITE = (0, 0, 0), (255, 255, 255)


def part(who, name, w, h, pivot, fn, big=False):
    """fn(c, P): P moves a point given relative to the joint onto the canvas. Units are game units."""
    PARTS[f'{who}-{name}'] = (w, h, pivot, fn)


def mix(a, b, t): return tuple(int(lerp(u, v, t)) for u, v in zip(a, b))


class Look:
    """A dark figure with one strong accent, crisp moonlight along its edges and burning eyes."""
    def __init__(s, body, trim, accent, rim, eye, metal=(150, 166, 200), size=1.0, bulk=1.0, arim=None):
        s.body, s.trim, s.accent, s.rim, s.eye, s.metal, s.k, s.b = body, trim, accent, rim, eye, metal, size, bulk
        s.arim = arim or mix(accent, (255, 236, 214), .62)


LOOKS = {
    'ninja': Look((25, 30, 48), (13, 16, 28), (186, 24, 36), (168, 204, 255), (255, 244, 206)),
    'guard': Look((38, 31, 46), (20, 16, 27), (112, 62, 42), (206, 176, 214), (255, 128, 48), (150, 140, 146), 1.05, 1.18),
    'elf': Look((20, 40, 46), (11, 23, 29), (34, 112, 98), (150, 236, 226), (150, 255, 226), (120, 190, 186), 1.0, .94),
    'sentinel': Look((92, 20, 34), (30, 24, 42), (222, 168, 78), (255, 196, 168), (255, 226, 120), (170, 164, 186), 1.12, 1.16),
    'brute': Look((42, 34, 48), (23, 19, 30), (96, 58, 44), (200, 184, 226), (255, 74, 50), (110, 108, 130), 1.5, 1.5),
    'king': Look((46, 26, 42), (24, 14, 27), (156, 24, 38), (255, 168, 128), (255, 150, 50), (120, 112, 134), 2.15, 1.45),
}
THIGH, SHIN, TORSO, UPPER, FORE = 6.3, 6.5, 8.8, 5.1, 5.2


def limbs(who, L):
    k, b = L.k, L.b
    S = lambda c, P, pts, col, rim=None, **o: c.part(lambda q: q.curve([P(x * k, y * k) for x, y in pts]), col, rim or L.rim, **{**dict(rim_w=.42 * k ** .5, rim_a=.95, body=.55, grain=.05), **o})
    line = lambda c, P, a, z, w, col, al=1.0: c.flat(lambda q: q.limb(P(a[0] * k, a[1] * k), P(z[0] * k, z[1] * k), w * k, w * k), col, al)
    # Loose trousers gathered at the knee.
    part(who, 'thigh', 14 * k * b, 14 * k, (7 * k * b, 4 * k), lambda c, P: (
        S(c, P, [(-2.7 * b, -1.6), (0, -2.7), (2.7 * b, -1.6), (3.0 * b, 2.4), (2.4 * b, 5.6), (1.5 * b, THIGH + 1.4), (-1.6 * b, THIGH + 1.4), (-2.7 * b, 5.2), (-3.0 * b, 2)], L.body),
        line(c, P, (-1.2 * b, 1), (-.6 * b, 5.6), .22, BLACK, .4), line(c, P, (1.2 * b, 1.6), (.7 * b, 5.8), .18, BLACK, .35)))
    def shin(c, P):
        S(c, P, [(-1.8 * b, -.9), (0, -1.8), (1.8 * b, -.9), (1.75 * b, 2), (1.35 * b, 5), (1.15 * b, SHIN + .7), (-1.2 * b, SHIN + .7), (-1.75 * b, 4), (-2.0 * b, 1.6)], L.trim)
        for y in (2.2, 3.5, 4.8): line(c, P, (-1.75 * b, y + .5), (1.5 * b, y - .3), .24, L.accent if who in ('ninja', 'sentinel') else mix(L.trim, L.rim, .35), .8)
    part(who, 'shin', 12 * k * b, 14 * k, (6 * k * b, 4 * k), shin)
    part(who, 'foot', 14 * k * b, 8 * k, (5 * k * b, 3.4 * k), lambda c, P: S(c, P, [(-1.5 * b, -1), (.2, -1.6), (1.5 * b, -.8), (3.4 * b, .5), (4.6 * b, 1.3), (4.5 * b, 2.1), (-1.6 * b, 2.1), (-1.9 * b, .6)], L.trim))
    part(who, 'upper', 11 * k * b, 12 * k, (5.5 * k * b, 4 * k), lambda c, P: S(c, P, [(-1.9 * b, -.8), (0, -2.0), (1.9 * b, -.8), (1.8 * b, 2), (1.45 * b, UPPER + .9), (-1.5 * b, UPPER + .9), (-1.9 * b, 2)], L.body))
    def fore(c, P):
        S(c, P, [(-1.5 * b, -.7), (0, -1.5), (1.5 * b, -.7), (1.55 * b, 1.6), (1.1 * b, 4.4), (-1.15 * b, 4.4), (-1.6 * b, 1.6)], L.trim)
        S(c, P, [(-1.75 * b, .8), (1.7 * b, .5), (1.35 * b, 4.0), (-1.35 * b, 4.2)], mix(L.accent, L.trim, .35), L.arim, rim_w=.32 * k ** .5)
        for y in (1.7, 2.9): line(c, P, (-1.5 * b, y + .2), (1.45 * b, y), .16, BLACK, .55)
        c.part(lambda q: q.dot(P(.1 * k, 5.3 * k), 1.45 * k * b ** .7), L.trim, L.rim, rim_w=.35 * k ** .5)
    part(who, 'fore', 11 * k * b, 13 * k, (5.5 * k * b, 4 * k), fore)

    def torso(c, P):
        S(c, P, [(-2.9 * b, .6), (-2.5 * b, -2.6), (-3.7 * b, -6.6), (-2.4 * b, -8.6), (0, -9.4), (2.4 * b, -8.5), (3.6 * b, -6.2), (2.6 * b, -2.6), (3.0 * b, .6), (0, 1.8)], L.body, rim_w=.5 * k ** .5, body=.75)
        if who == 'ninja':
            c.flat(lambda q: q.path([P(-1.6, -8.9), P(1.0, -5.6), P(2.0, -2.2)], [.5, .55, .4]), L.accent); c.flat(lambda q: q.path([P(1.9, -8.5), P(.2, -6.4)], [.45, .4]), mix(L.accent, BLACK, .3))
            c.flat(lambda q: q.path([P(-3.4, -6.4), P(-.6, -3.4), P(1.8, -2.0)], [.3, .34, .3]), (92, 66, 54)); c.part(lambda q: q.dot(P(-1.5, -4.4), .75), (206, 158, 84), (255, 240, 190), rim_w=.25)
        elif who == 'sentinel':
            for y in (-6.6, -5.0, -3.4): c.flat(lambda q: q.limb(P(-1.9 * k * b, (y + .35) * k), P(2.4 * k * b, y * k), .22 * k, .22 * k), L.accent)
            for y in (-7, -5.4, -3.8): c.part(lambda q: q.dot(P(.4 * k * b, y * k), .55 * k), L.accent, (255, 244, 200), rim_w=.25 * k)
        else:
            for x0, y0, x1, y1 in ((-2.8, -6.8, 2.6, -4.2), (-2.4, -4.6, 2.4, -6.8)): c.flat(lambda q: q.path([P(x0 * k * b, y0 * k), P(0, (y0 + y1) / 2 * k + .5), P(x1 * k * b, y1 * k)], [.36 * k] * 3), mix(L.accent, BLACK, .25))
            c.part(lambda q: q.dot(P(.1 * k, -5.6 * k), .95 * k), L.metal, WHITE, rim_w=.3 * k)
        c.part(lambda q: q.limb(P(-2.6 * k * b, -1.7 * k), P(2.7 * k * b, -1.9 * k), 1.0 * k, 1.0 * k), L.accent, L.arim, rim_w=.35 * k ** .5)
        if who != 'ninja': c.part(lambda q: q.dot(P(2.2 * k * b, -1.8 * k), 1.15 * k), L.metal if who != 'sentinel' else L.accent, WHITE, rim_w=.3 * k)
    part(who, 'torso', 15 * k * b, 16 * k, (7.5 * k * b, 12 * k), torso)

    def skirt(c, P): # Split cloth over the thighs, torn on the wicked ones.
        torn = who not in ('ninja', 'sentinel'); n = 7; L2 = 5.4 if not torn else 7.2
        hem = [P(lerp(3.5, -3.7, i / (n - 1)) * k * b, (L2 + ((1.7 if i % 2 else -1.5) if torn else (.5 if i % 2 else -.2))) * k) for i in range(n)]
        c.part(lambda q: q.poly(P(2.7 * k * b, -1.2 * k), *hem, P(-2.8 * k * b, -1.2 * k)), mix(L.body, L.trim, .5), L.rim, rim_w=.38 * k ** .5, body=.6, grain=.07)
        for x in (-1.5, .3, 1.8): c.flat(lambda q: q.path([P(x * .7 * k * b, 0), P(x * k * b, 4 * k)], [.12 * k, .3 * k]), BLACK, .4)
        if who in ('ninja', 'sentinel'): c.flat(lambda q: q.path(hem, [.3 * k] * n), L.accent, .9)
    part(who, 'skirt', 14 * k * b, 14 * k, (7 * k * b, 3 * k), skirt)

    def pad(c, P):
        if who == 'ninja': S(c, P, [(-2.5, .8), (-2.0, -1.5), (0, -2.4), (2.0, -1.5), (2.5, .8), (0, 1.7)], mix(L.body, L.rim, .06)); c.flat(lambda q: q.path([P(-2.2, .7), P(0, 1.35), P(2.2, .7)], [.22] * 3), L.accent)
        elif who == 'sentinel':
            S(c, P, [(-2.8, .3), (-1.6, -1.9), (1.6, -1.9), (2.8, .3), (0, 1.1)], L.accent, (255, 244, 196))
            for x in (-2.1, -1.0, .1, 1.2, 2.2): c.part(lambda q: q.limb(P(x * k, .6 * k), P(x * 1.1 * k, 2.8 * k), .42 * k, .3 * k), L.accent, (255, 244, 196), rim_w=.2 * k)
        elif who == 'elf': S(c, P, [(-2.3, 1.2), (-1.8, -1.4), (.2, -2.2), (2.3, -.9), (1.6, 1.6)], mix(L.body, L.accent, .5))
        else: # Shaggy fur with a bone or iron spike
            for a in (-26, 8): c.part(lambda q: q.limb(P(-.2 * k, -1.2 * k), step(P(-.2 * k, -1.2 * k), 4.4 * k, 180 + a), .85 * k, .08 * k), (164, 146, 132), (255, 240, 220), rim_w=.25 * k)
            pts = [P((2.6 + (1.3 if i % 2 else 0)) * k * b ** .5 * cos(i / 16 * 2 * pi), (2.0 + (1.0 if i % 2 else 0)) * k * sin(i / 16 * 2 * pi)) for i in range(16)]
            c.part(lambda q: q.poly(*pts), (86, 76, 92), (232, 222, 240), rim_w=.35 * k ** .5, body=.7, grain=.16)
    part(who, 'pad', 13 * k * b, 13 * k, (6.5 * k * b, 7 * k), pad)


def eyes(c, P, L, k, spots, h=.95, w=1.15):
    for x, y in spots:
        shape = lambda q: q.curve([P((x - w) * k, (y - h * .95) * k), P((x + w * .7) * k, (y - h * .1) * k), P((x + w) * k, (y + h * .35) * k), P((x + w * .1) * k, (y + h * .75) * k), P((x - w * .8) * k, (y + h * .2) * k)])
        c.flat(shape, L.eye, .75, soft=.75 * k); c.flat(shape, L.eye); c.flat(lambda q: q.dot(P((x + .05) * k, (y - .02) * k), .42 * k * w, .34 * k), WHITE)


def ninja_head(L):
    """A crimson winter hood with a fur brim over a masked face. The joint is the neck."""
    def head(c, P):
        c.part(lambda q: q.curve([P(-1.6, 1.0), P(-4.6, -1.0), P(-5.5, -4.6), P(-4.4, -8.4), P(-1.2, -10.6), P(2.4, -10.0), P(4.6, -7.6), P(5.0, -4.2), P(3.8, -1.0), P(1.6, 1.0)]), L.accent, L.arim, rim_w=.5, body=.85, grain=.04)
        c.flat(lambda q: q.path([P(-3.8, -7.6), P(-4.2, -4.4), P(-2.6, -1.0)], [.2, .5, .2]), (70, 6, 18), .55, soft=.3)
        c.part(lambda q: q.curve([P(.2, -8.4), P(3.4, -8.0), P(5.0, -5.6), P(4.9, -3.0), P(3.2, -.8), P(.6, -.7), P(-1.0, -3.2), P(-1.0, -6.2)]), (10, 12, 22), (110, 140, 190), rim_w=.3, rim_a=.35)
        c.part(lambda q: q.curve([P(-.7, -3.7), P(5.0, -3.4), P(4.5, -1.7), P(2.9, -.3), P(.6, -.4)]), (33, 39, 60), L.rim, rim_w=.3, body=.7); c.flat(lambda q: q.path([P(-.2, -2.6), P(2.4, -2.2), P(4.6, -2.6)], [.12] * 3), BLACK, .5)
        tuft = [P(-.6, .1), P(-1.5, -2.2), P(-1.9, -4.6), P(-1.5, -7.0), P(-.1, -8.9), P(2.0, -9.6), P(3.9, -8.7), P(5.0, -7.0)]
        def fur(q):
            for i, (x, y) in enumerate(tuft): q.dot((x, y), 1.22 - .05 * i); a = 200 + i * 24; q.limb((x, y), step((x, y), 1.75, -a), .7, .15); q.limb((x, y), step((x, y), 1.7, -a + 38), .6, .15)
        c.part(fur, (206, 216, 236), WHITE, rim_w=.38, body=.7, grain=.06)
    part('ninja', 'head', 18, 18, (9.5, 14), head)
    part('ninja', 'eyes', 10, 6, (4, 3), lambda c, P: eyes(c, P, L, 1, ((-.9, 0), (2.1, .05)), 1.05, 1.15))
    # The hood's tip, swinging behind, with a snowball tassel.
    part('ninja', 'tip', 9, 15, (4.5, 3), lambda c, P: (c.part(lambda q: q.curve([P(-2.9, -1.4), P(0, -2.4), P(2.7, -1.2), P(1.7, 2.8), P(1.1, 6.6), P(-.5, 7.0), P(-1.5, 3.2)]), L.accent, L.arim, rim_w=.42, body=.85), c.part(lambda q: [q.dot(P(.3 + 1.25 * cos(i * .9), 8.2 + 1.25 * sin(i * .9)), .95) for i in range(7)] + [q.dot(P(.3, 8.2), 1.5)], (212, 222, 240), WHITE, rim_w=.38, grain=.07)))
    part('ninja', 'weapon', 7, 30, (3.5, 6), lambda c, P: (
        c.part(lambda q: q.limb(P(0, -4.2), P(0, .8), .62, .62), (60, 14, 24), L.arim, rim_w=.25), [c.flat(lambda q: q.limb(P(-.5, y), P(.5, y + .5), .14, .14), (220, 190, 140), .8) for y in (-3.4, -2.2, -1.0)],
        c.part(lambda q: q.path([P(0, 1.2), P(.1, 8), P(.7, 15), P(1.7, 20.6)], [.86, .86, .78, .1]), (134, 156, 198), WHITE, rim_w=.3, rim_a=1, body=.4), c.flat(lambda q: q.path([P(.35, 2), P(.5, 9), P(1.0, 15), P(1.7, 19.8)], [.2, .22, .2, .05]), (244, 250, 255), .95),
        c.part(lambda q: q.limb(P(-1.35, 1.0), P(1.35, 1.0), .5, .5), (214, 164, 82), (255, 244, 200), rim_w=.25)))
    part('ninja', 'sheath', 5, 27, (2.5, 3), lambda c, P: (c.part(lambda q: q.path([P(0, -.6), P(.2, 10), P(1.0, 20)], [.95, .85, .6]), (28, 20, 32), (190, 150, 160), rim_w=.32), [c.flat(lambda q: q.limb(P(-.7, y), P(.8, y), .3, .3), L.accent) for y in (3, 4.2)], c.part(lambda q: q.limb(P(-.8, -.4), P(.8, -.4), .4, .4), (206, 156, 80), (255, 240, 190), rim_w=.2)))


def fiend_head(who, L):
    k = L.k; big = {'guard': 1.0, 'brute': 1.05, 'king': 1.2}[who]
    def horn(c, P, x, y, a, col, s):
        pts = [P(x * k, y * k)]; seg = 1.75 * s * big
        for i in range(8): pts.append(step(pts[-1], seg * k, a)); a += 23; seg *= .95
        c.part(lambda q: q.path(pts, [1.35 * k * s * (1 - i / 8.4) for i in range(9)]), col, (255, 238, 216), rim_w=.32 * k ** .5, body=.7, grain=.08)
        for i in range(1, 6): c.flat(lambda q: q.limb(step(pts[i], .9 * k * s * (1 - i / 8), a - 90), step(pts[i], .9 * k * s * (1 - i / 8), a + 90), .11 * k, .11 * k), BLACK, .4)
    def head(c, P):
        horn(c, P, -2.6, -7.0, 196, (84, 70, 72), .9)
        c.part(lambda q: q.curve([P(x * k, y * k) for x, y in ((-1.8, 1), (-4.4, -1.6), (-4.7, -5.4), (-2.8, -8.4), (.6, -9.0), (3.4, -7.6), (4.4, -5.2), (6.2, -3.0), (5.6, -1.0), (2.6, .6))]), mix(L.trim, (60, 48, 60), .35), L.rim, rim_w=.45 * k ** .5, body=.8, grain=.09)
        c.part(lambda q: q.curve([P(x * k, y * k) for x, y in ((-1.0, -6.6), (4.2, -6.3), (4.9, -5.2), (1.6, -4.7), (-1.0, -5.2))]), mix(L.trim, L.rim, .2), L.rim, rim_w=.35 * k ** .5)
        beard = [((3.4, -.8), (2.6, 4.4)), ((1.8, -.4), (1.0, 5.6 if who == 'king' else 4.4)), ((.0, 0), (-1.0, 4.2)), ((-1.8, 0), (-2.6, 3.0)), ((4.6, -1.2), (4.4, 2.2))]
        c.part(lambda q: [q.limb(P(a[0] * k, a[1] * k), P(b[0] * k, b[1] * k * (1.5 if who == 'king' else 1)), 1.35 * k, .12 * k) for a, b in beard], (98, 88, 104) if who != 'king' else (134, 120, 128), (242, 232, 244), rim_w=.32 * k ** .5, body=.6, grain=.14)
        for x in (3.0, 4.6): c.part(lambda q: q.poly(P((x - .5) * k, -1.7 * k), P((x + .5) * k, -1.7 * k), P((x + .15) * k, -3.4 * k)), (226, 210, 186), WHITE, rim_w=.18 * k)
        horn(c, P, .8, -7.6, 184, (164, 140, 122), 1.0)
        if who == 'guard': c.part(lambda q: q.curve([P(x * k, y * k) for x, y in ((-4.8, -5.6), (-3.2, -8.8), (.8, -9.6), (3.8, -7.8), (4.6, -6.2), (-.4, -6.6))]), (70, 64, 84), (226, 218, 244), rim_w=.42, body=.8, grain=.06)
        if who == 'king':
            c.part(lambda q: [q.poly(P((x - 1.0) * k, -8.0 * k), P((x + .15) * k, (-12.4 if i % 2 else -10.9) * k), P((x + 1.0) * k, -8.0 * k)) for i, x in enumerate((-3.2, -1.5, .3, 2.1, 3.6))] + [q.path([P(-4.4 * k, -7.7 * k), P(.2 * k, -8.6 * k), P(4.4 * k, -7.4 * k)], [.95 * k] * 3)], (212, 150, 58), (255, 244, 186), rim_w=.32 * k ** .5, body=.9)
            for x in (-2.4, .2, 2.7): c.part(lambda q: q.dot(P(x * k, -8.1 * k), .55 * k), (196, 24, 40), (255, 190, 170), rim_w=.18 * k)
    part(who, 'head', 26 * k, 30 * k, (13 * k, 22 * k), head)
    part(who, 'eyes', 10 * k, 6 * k, (4 * k, 3 * k), lambda c, P: eyes(c, P, L, k, ((-.3, .1), (2.5, .2)), .8, 1.0))


def elf_head(L):
    def head(c, P):
        c.part(lambda q: q.path([P(-2.0, -4.6), P(-6.4, -6.0), P(-10.2, -8.6)], [1.5, 1.0, .1]), (72, 104, 104), L.rim, rim_w=.32)
        c.part(lambda q: q.curve([P(-1.6, 1.0), P(-4.4, -1.0), P(-5.2, -4.4), P(-6.4, -8.4), P(-9.4, -12.4), P(-3.0, -10.8), P(1.4, -9.8), P(4.6, -7.0), P(5.0, -4.0), P(3.6, -.8), P(1.6, 1.0)]), mix(L.body, L.accent, .55), L.rim, rim_w=.48, body=.85, grain=.05)
        c.part(lambda q: q.curve([P(.6, -7.6), P(3.6, -7.2), P(4.8, -4.8), P(4.4, -2.0), P(2.8, -.6), P(.4, -1.0), P(-.6, -4)]), (8, 16, 20), (90, 150, 150), rim_w=.3, rim_a=.4)
        c.flat(lambda q: q.path([P(-.8, .2), P(-1.0, -4), P(.4, -8.2), P(3.6, -8.4)], [.28] * 4), (196, 214, 150), .8)
    part('elf', 'head', 24, 20, (14, 15), head)
    part('elf', 'eyes', 10, 6, (4, 3), lambda c, P: eyes(c, P, L, 1, ((-.7, 0), (2.0, .05)), .85, 1.0))
    def bow(c, P):
        arc = [P(4.6 - 6.8 * (t * t), 10.6 * t) for t in [i / 10 - 1 for i in range(21)]]
        c.part(lambda q: q.path(arc, [.25 + .75 * (1 - abs(i / 10 - 1)) for i in range(21)]), (74, 54, 50), L.rim, rim_w=.35, body=.8)
        for i in (0, 20): c.part(lambda q: q.dot(arc[i], .7), L.accent, WHITE, rim_w=.25)
    part('elf', 'weapon', 16, 26, (5, 13), bow)
    part('elf', 'arrow', 4, 18, (2, 3), lambda c, P: (c.part(lambda q: q.limb(P(0, 0), P(0, 11), .3, .3), (150, 130, 110), WHITE, rim_w=.2), c.flat(lambda q: q.dot(P(0, 12.4), 1.5), L.eye, .6, soft=.7), c.part(lambda q: q.poly(P(-1, 11), P(0, 14.4), P(1, 11)), (150, 230, 220), WHITE, rim_w=.25)))


def sentinel_head(L):
    k = L.k; T = lambda pts: [(x * k, y * k) for x, y in pts]
    def head(c, P):
        c.part(lambda q: q.curve([P(*p) for p in T([(-1.6, 1), (-4.0, -1.2), (-4.2, -4.4), (-1, -6.2), (3.4, -5.6), (4.3, -3.8), (4.0, -1), (1.8, .8)])]), (126, 88, 78), (255, 224, 200), rim_w=.4, body=.8)
        c.part(lambda q: q.poly(*[P(*p) for p in T([(-3.4, -.8), (4.4, -.8), (3.6, 2.6), (1.8, 3.4), (-.6, 2.8), (-3.2, 1.2)])]), (214, 210, 224), WHITE, rim_w=.35, grain=.1)
        c.part(lambda q: q.poly(*[P(*p) for p in T([(.2, -1.6), (4.5, -1.5), (4.3, .1), (.4, .1)])]), (240, 232, 214), WHITE, rim_w=.25)
        for x in (1.1, 2.0, 2.9, 3.7): c.flat(lambda q: q.limb(P(x * k, -1.5 * k), P(x * k, 0), .09 * k, .09 * k), (50, 24, 30), .9)
        c.part(lambda q: q.path([P(*p) for p in T([(.6, -2.2), (2.6, -1.9), (5.4, -2.6)])], [.2 * k, .7 * k, .1 * k]), (40, 28, 36), L.rim, rim_w=.25)
        c.part(lambda q: q.poly(*[P(*p) for p in T([(-4.4, -4.6), (-4.0, -13.4), (4.6, -13.4), (4.6, -4.6)])]), L.trim, L.rim, rim_w=.5, body=.9, grain=.05)
        for y, w in ((-5.0, .75), (-13.0, .6)): c.part(lambda q: q.path([P(-4.6 * k, y * k), P(.2 * k, (y + .5) * k), P(4.9 * k, y * k)], [w * k] * 3), L.accent, (255, 246, 206), rim_w=.3)
        c.part(lambda q: q.poly(P(-1 * k, -5 * k), P(6.4 * k, -4.4 * k), P(4.6 * k, -5.8 * k)), (20, 14, 24), L.rim, rim_w=.3)
        c.part(lambda q: q.poly(*[step(P(1.8 * k, -9 * k), (2.6 if i % 2 == 0 else 1.1) * k, 180 + i * 36) for i in range(10)]), L.accent, (255, 246, 206), rim_w=.3)
        c.part(lambda q: q.curve([P(*p) for p in T([(-.6, -13), (-2.2, -17), (-.4, -20.4), (1.8, -17.4), (1.2, -13)])]), (196, 30, 44), (255, 170, 150), rim_w=.4, grain=.12)
    part('sentinel', 'head', 20 * k, 30 * k, (9.5 * k, 24 * k), head)
    part('sentinel', 'eyes', 10 * k, 6 * k, (4 * k, 3 * k), lambda c, P: eyes(c, P, L, k, ((-.2, .3), (2.3, .3)), .7, .85))
    def shield(c, P):
        o = lambda s: [P(x * k * s, y * k * s) for x, y in ((-3.0, -9.4), (0, -10.4), (3.4, -9.4), (4.0, -2), (3.0, 5.4), (.2, 11), (-2.8, 5.4), (-3.6, -2))]
        c.part(lambda q: q.curve(o(1)), (206, 150, 68), (255, 244, 196), rim_w=.5, body=.9); c.part(lambda q: q.curve(o(.82)), (118, 20, 34), (255, 130, 116), rim_w=.5, body=.9)
        c.part(lambda q: [q.poly(P((-2 + j * .35) * k, (2.6 - j * 3) * k), P(.2 * k, (-1.4 - j * 3) * k), P((2.4 - j * .35) * k, (2.6 - j * 3) * k)) for j in range(3)], (226, 176, 90), (255, 248, 210), rim_w=.3)
    part('sentinel', 'shield', 11 * k, 25 * k, (5.5 * k, 12 * k), shield)


def arms():
    def sabre(L, col):
        k = L.k
        return lambda c, P: (c.part(lambda q: q.limb(P(0, -2.6 * k), P(0, .8 * k), .6 * k, .6 * k), (54, 38, 42), L.rim, rim_w=.25),
                             c.part(lambda q: q.curve([P(-1.0 * k, 1 * k), P(1.0 * k, 1 * k), P(1.5 * k, 8 * k), P(3.4 * k, 14.4 * k), P(5.4 * k, 18.4 * k), P(1.6 * k, 15.6 * k), P(-.5 * k, 9 * k)]), col, WHITE, rim_w=.36, rim_a=1, body=.6),
                             c.part(lambda q: q.path([P(-1.6 * k, .7 * k), P(0, 1.2 * k), P(1.7 * k, .5 * k)], [.5 * k] * 3), (150, 104, 62) if col[2] < 160 else (214, 164, 82), (255, 240, 200), rim_w=.25))
    for w in ('guard', 'sentinel'): k = LOOKS[w].k; part(w, 'weapon', 13 * k, 28 * k, (4 * k, 5 * k), sabre(LOOKS[w], LOOKS[w].metal))
    def hammer(L):
        k = L.k * .78
        def fn(c, P):
            c.part(lambda q: q.limb(P(0, -5 * k), P(0, 17 * k), .85 * k, .95 * k), (82, 56, 48), (232, 196, 168), rim_w=.32 * k, grain=.1)
            for y in (-1.4, .4, 2.2): c.flat(lambda q: q.limb(P(-.8 * k, y * k), P(.8 * k, (y + .7) * k), .25 * k, .25 * k), (24, 16, 22), .8)
            c.part(lambda q: q.poly(P(-6.6 * k, 14.6 * k), P(-5.4 * k, 13.4 * k), P(5.4 * k, 13.4 * k), P(6.6 * k, 14.6 * k), P(6.6 * k, 21.4 * k), P(5.4 * k, 22.6 * k), P(-5.4 * k, 22.6 * k), P(-6.6 * k, 21.4 * k)), (96, 96, 120), (238, 242, 255), rim_w=.6 * k ** .5, body=.9, grain=.1)
            for x in (-4.2, 4.2): c.part(lambda q: q.limb(P(x * k, 13.3 * k), P(x * k, 22.7 * k), .8 * k, .8 * k), (190, 134, 62), (255, 238, 180), rim_w=.32 * k ** .5)
            c.part(lambda q: q.poly(*[step(P(0, 18 * k), (2.9 if i % 2 == 0 else 1.2) * k, 180 + i * 60 / 2) for i in range(12)]), (150, 210, 246), WHITE, rim_w=.3 * k ** .5)
        return k, fn
    for w in ('brute', 'king'): k, fn = hammer(LOOKS[w]); part(w, 'weapon', 16 * k, 32 * k, (8 * k, 7 * k), fn)


def cloth():
    """Strips for ropes: they run left to right from the neck to the torn end."""
    def ribbon(L, w, h, col, tail):
        def fn(c, P):
            top = [P(x * w, -h * (.34 + .16 * sin(x * pi))) for x in (0, .25, .5, .75, .94)]; low = [P(x * w, h * (.34 + .16 * sin(x * pi))) for x in (.96, .75, .5, .25, 0)]
            end = [P(w * 1.0, -h * .28), P(w * (.94 if tail < 3 else .9), 0), P(w * .99, h * .3)] if tail < 3 else [P(w * (1.0 if i % 2 else .9), h * lerp(-.36, .36, i / 6)) for i in range(7)]
            c.part(lambda q: q.poly(*top, *end, *low), col, mix(col, (255, 226, 206), .66), rim_w=.4, body=.8, grain=.05)
            for y in (-.12, .14): c.flat(lambda q: q.path([P(w * .05, h * y), P(w * .5, h * y * 1.4), P(w * .9, h * y)], [.12, h * .035, .08]), BLACK, .35)
        return fn
    N = LOOKS['ninja']; part('ninja', 'scarf', 34, 6, (1, 3), ribbon(N, 32, 4.6, N.accent, 1)); part('ninja', 'scarfBack', 30, 5, (1, 2.5), ribbon(N, 28, 3.8, mix(N.accent, BLACK, .38), 1))
    for w, n, h in (('guard', 24, 13), ('elf', 23, 12), ('king', 30, 14)):
        L = LOOKS[w]; k = L.k; part(w, 'cape', (n + 2) * k, (h + 2) * k, (1 * k, (h + 2) * k / 2), ribbon(L, n * k, h * k, mix(L.accent, L.trim, .55 if w != 'king' else .15), 7))


def build():
    for who, L in LOOKS.items(): limbs(who, L)
    ninja_head(LOOKS['ninja']); elf_head(LOOKS['elf']); sentinel_head(LOOKS['sentinel']); arms(); cloth()
    for w in ('guard', 'brute', 'king'): fiend_head(w, LOOKS[w])


def render(job):
    key, density = job; w, h, (px, py), fn = PARTS[key]; c = Canvas(w, h, density, 3); fn(c, lambda x, y: (px + x, py + y)); return c.done()


if __name__ == '__main__':
    from multiprocessing import Pool
    build(); jobs = [(k, 4 if not k.startswith(('king', 'brute')) else 3) for k in PARTS]; hero = [(k, 11) for k in PARTS if k.startswith('ninja')]
    with Pool() as pool: small, large = pool.map(render, jobs), pool.map(render, hero)
    pack({k: im for (k, _), im in zip(jobs, small)}, 'chars/cast', 1024, 92); pack({k: im for (k, _), im in zip(hero, large)}, 'ui/hero', 1024, 90)
    data = {k: [round(p[0] / w, 4), round(p[1] / h, 4), d] for (k, d) in jobs for w, h, p, _ in [PARTS[k]]}
    (Path(__file__).resolve().parents[2] / 'src/rig/parts.json').write_text(json.dumps(data, separators=(',', ':')) + '\n')
