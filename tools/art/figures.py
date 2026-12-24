"""Paints the two creatures without a skeleton, frame by frame: the snowman and the wisp.
Everyone else is painted in parts by cast.py. Names and frame counts must match src/config/art.ts.
Run: python3 tools/art/figures.py [name ...]
"""
import sys
from math import pi, sin, cos
from multiprocessing import Pool

from paint import Canvas, pack, step

DENSITY = 3

# ---------- Creatures without a skeleton ----------
def snowman(p):
    """A twisted snowman: heavy packed snow, coal eyes burning with cold fire, branch claws."""
    c = Canvas(64, 64, DENSITY); g = 56 - p.get('hop', 0); sq, lean, br = p.get('squash', 0), p.get('lean', 0), p.get('broken', 0)
    k, wd = 1 - sq * .2 - br * .6, 1 + sq * .13 + br * .7; xs = (30, 30 + lean * .5, 30 + lean + br * 12); ys = (g - 8.4 * k, g - 21 * k, g - 31.5 * k)
    snow, rim = (132, 154, 196), (244, 250, 255)
    def branch(a, far):
        sh = (xs[1] + (2 if not far else -2), ys[1]); el = step(sh, 8, a); ha = step(el, 7, a + (28 if not far else -28))
        col = (52, 40, 44) if not far else (36, 30, 38)
        c.part(lambda q: (q.path([sh, el, ha], [1.0, .75, .5]), [q.limb(ha, step(ha, 3.6, a + d), .42, .12) for d in (-30, 10, 50, 90)]), col, (170, 170, 200), rim_w=.35)
        return ha
    branch(p.get('arm_far', -118), True)
    for x, y, r in zip(xs, ys, (10, 7.6, 5.9)):
        c.part(lambda q: q.curve([(x + r * wd * (1 + .05 * ((i * 7) % 5 - 2) / 2) * cos(i / 9 * 2 * pi), y + r * k * (1 + .06 * ((i * 5) % 4 - 1.5)) * sin(i / 9 * 2 * pi)) for i in range(9)]), snow, rim, rim_w=1.1, body=.8, grain=.05, warm=((60, 84, 150), .6))
    ny = ys[2] + 5.4 * k
    c.part(lambda q: q.path([(xs[1] - 5.6, ny), (xs[1], ny + 1.5), (xs[1] + 6, ny)], [1.5, 1.8, 1.5]), (126, 24, 38), (255, 120, 104), rim_w=.5, grain=.08)
    c.part(lambda q: q.path([(xs[1] - 4.6, ny + .6), (xs[1] - 7.6, ny + 6), (xs[1] - 7, ny + 11)], [1.5, 1.4, 1.1]), (104, 18, 32), (240, 104, 94), rim_w=.5)
    for i in range(2): c.part(lambda q: q.dot((xs[1] + 4.2, ys[1] + 1 + i * 4.2), .85), (24, 24, 34), (130, 140, 170), rim_w=.3)
    hx, hy = xs[2], ys[2]
    if p.get('eyes', 1):
        for x in (1.0, 4.3):
            e = lambda q: q.poly((hx + x - 1.2, hy - 2.4), (hx + x + 1.1, hy - 1.4), (hx + x + .8, hy - .3), (hx + x - 1, hy - .8))
            c.flat(e, (90, 220, 255), .9, soft=1.0); c.flat(e, (200, 250, 255))
        c.flat(lambda q: q.path([(hx + .4, hy + 2.8), (hx + 1.8, hy + 2.2), (hx + 3.2, hy + 3), (hx + 4.6, hy + 2)], [.3, .45, .4, .25]), (20, 26, 48))
    c.part(lambda q: q.path([(hx + 3, hy + .3), (hx + 6.2, hy + .9), (hx + 9.6, hy + 2)], [1.0, .7, .15]), (188, 88, 34), (255, 190, 120), rim_w=.35)
    t = hy - 4.4 * k
    c.part(lambda q: (q.path([(hx - 7.4, t + .5), (hx, t - .3), (hx + 7, t + .6)], [.6, .9, .6]), q.curve([(hx - 4.4, t), (hx - 5, t - 5), (hx - 4, t - 9.4), (hx + 1, t - 10), (hx + 4.6, t - 8.6), (hx + 4.4, t - 4), (hx + 4.6, t)])), (28, 28, 42), (150, 172, 222), rim_w=.6, body=.9)
    c.part(lambda q: q.limb((hx - 4.3, t - 1.8), (hx + 4.4, t - 1.8), .9, .9), (126, 24, 38), (240, 110, 100), rim_w=.4)
    ha = branch(p.get('arm', -60) + 0, False) if br < .5 else None
    if p.get('ball') and ha:
        b = step(ha, 3, 170); c.flat(lambda q: q.dot(b, 4.4), (120, 210, 255), .5, soft=1.4); c.part(lambda q: q.dot(b, 3.2), (150, 200, 240), (255, 255, 255), rim_w=.8)
    return c.done()


def snowman_set():
    f = lambda **k: k; S = lambda i, n: sin(i / n * 2 * pi)
    return dict(idle=[f(squash=.25 * (1 + S(i, 8)), arm=62 + 5 * S(i, 8), arm_far=-70 - 4 * S(i, 8)) for i in range(8)],
                walk=[f(squash=q, hop=h, lean=l, arm=62 + h * 5, arm_far=-70 - h * 5) for q, h, l in ((.9, 0, 0), (.3, 1, 1), (-.3, 3, 2), (-.4, 4.4, 2), (-.2, 3.6, 1.6), (0, 1.6, .8), (.8, 0, 0), (1.1, 0, 0), (.6, 0, 0), (.4, 0, 0))],
                windup=[f(lean=-1.2 * i, arm=70 + 27 * i, squash=.12 * i, ball=1) for i in range(5)],
                attack=[f(lean=1, arm=130, squash=0), f(lean=7, arm=80, squash=-.1), f(lean=8, arm=48), f(lean=6, arm=40), f(lean=3, arm=50), f(lean=1, arm=58)],
                hurt=[f(lean=-7, arm=110, squash=.3), f(lean=-5, arm=96), f(lean=-2, arm=80)],
                death=[f(lean=-7, arm=110)] + [f(lean=-2, broken=i / 8, eyes=0, arm=60) for i in range(1, 9)])


def wisp(p):
    """A frost spirit: a cracked ice mask trailing cold flame."""
    c = Canvas(48, 48, DENSITY); t, m = p['t'], (26, 23 + p.get('dy', 0)); d = p.get('dead', 0); fury = p.get('fury', 0); glow = (255, 120, 90) if fury else (96, 200, 255)
    c.flat(lambda q: q.dot(m, 11 * (1 - d)), glow, .34, soft=3)
    for j, (r, col) in enumerate((((3.6), (44, 86, 150)), ((2.6), (90, 160, 220)), ((1.6), (190, 236, 255)))):
        for s in (-1, 0, 1):
            pts = [(m[0] - 2 - i * 2.5 * (1 + fury * .4), m[1] + s * 2.6 + sin(t + i * .9 + s * 2 + j) * (i * .55)) for i in range(7)]
            c.flat(lambda q: q.path(pts, [r * (1 - i / 6.6) for i in range(7)]), col if not fury else (col[2], col[1] // 2, col[0] // 2), .62 * (1 - d), soft=.35)
    if d < .7:
        c.part(lambda q: q.curve([(m[0] - 4.6, m[1] - 4.6), (m[0] - 1, m[1] - 7.4), (m[0] + 4, m[1] - 5.6), (m[0] + 6, m[1] - .6), (m[0] + 4.4, m[1] + 4), (m[0] + 1.6, m[1] + 7.4), (m[0] - 2.4, m[1] + 4), (m[0] - 5, m[1])]), (120, 156, 204), (255, 255, 255), rim_w=.7, body=.8, grain=.06, alpha=1 - d)
        for h in ((-3, -5.6, -7.4, -12.4), (2.4, -6.4, .4, -13)): c.part(lambda q: q.limb((m[0] + h[0], m[1] + h[1]), (m[0] + h[2], m[1] + h[3]), 1.2, .12), (92, 130, 186), (240, 250, 255), rim_w=.4, alpha=1 - d)
        for x in (.2, 4): c.flat(lambda q: q.poly((m[0] + x - 1.3, m[1] - 2.2), (m[0] + x + 1.2, m[1] - 1), (m[0] + x + .6, m[1] + .5), (m[0] + x - 1, m[1] - .2)), (12, 18, 40)); c.flat(lambda q: q.dot((m[0] + x, m[1] - .8), .62), glow)
        c.flat(lambda q: q.path([(m[0] + .2, m[1] + 3.2), (m[0] + 2, m[1] + 2.4), (m[0] + 3.8, m[1] + 3)], [.25, .5, .25]), (12, 18, 40))
    return c.done()


def wisp_set():
    ph = lambda i, n: i / n * 2 * pi
    return dict(idle=[dict(t=ph(i, 8), dy=1.2 * sin(ph(i, 8))) for i in range(8)], windup=[dict(t=ph(i, 4) * 2, fury=1) for i in range(4)],
                attack=[dict(t=ph(i, 4) * 2, fury=1, dy=0) for i in range(4)], hurt=[dict(t=1, dy=-1), dict(t=2)], death=[dict(t=i, dead=i / 6) for i in range(6)])


SETS = {'snowman': (snowman_set, snowman), 'wisp': (wisp_set, wisp)}


def render(job):
    name, key, p = job; return name, key, SETS[name][1](p)


if __name__ == '__main__':
    names = sys.argv[1:] or list(SETS)
    jobs = [(n, f'{a}{i}', p) for n in names for a, ps in SETS[n][0]().items() for i, p in enumerate(ps)]
    with Pool() as pool:
        done = pool.map(render, jobs, chunksize=4)
        pool.starmap(pack, [({k: im for m, k, im in done if m == n}, f'chars/{n}') for n in names], chunksize=1)
