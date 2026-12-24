"""Generates the original ninja sprite sheet: public/assets/sprites/player.png

Each frame is a posed skeleton drawn large, then reduced to pixel art.
Row order and frame counts must match src/config/playerSprite.ts.
Run: python3 tools/generate_player.py
"""
from collections import Counter
from math import cos, pi, radians, sin
from pathlib import Path

from PIL import Image, ImageDraw

W, H, S = 80, 56, 8          # frame size, supersampling
GROUND, CX = 52, 40          # feet line and centre column inside a frame
COLS = 8

NEAR, FAR, RIM = (30, 38, 64), (18, 23, 42), (104, 140, 200)
RED, RED_D = (214, 44, 62), (140, 26, 48)
WHITE, SNOW_D = (244, 248, 255), (176, 194, 226)
EYE = (255, 226, 130)
STEEL, STEEL_D = (226, 238, 255), (128, 150, 192)
SLASH, SLASH_D = (255, 255, 255), (150, 206, 255)

THIGH, SHIN, TORSO, UPPER, FORE, HEAD, SWORD = 6, 6.5, 9, 5, 5, 4.6, 14


def step(p, length, deg):
    """Move from p; 0 degrees is straight down, positive is forward (right)."""
    return p[0] + length * sin(radians(deg)), p[1] + length * cos(radians(deg))


def pose(**kw):
    base = dict(lean=6, near=(14, -4), far=(-12, -20), arm=(-20, 30), arm_far=(25, 70),
                sword=-60, lift=0.0, x=0.0, scarf=(-100, 1.0, 0.0), hat=-70, head=0,
                slash=None, hip=None, rot=0, eye=True, headgear='santa')
    base.update(kw)
    return base


def leg_points(hip, angles):
    knee = step(hip, THIGH, angles[0])
    ankle = step(knee, SHIN, angles[1])
    toe = step(ankle, 2.6, angles[1] + 80)
    return [hip, knee, ankle, toe]


def draw_frame(p):
    img = Image.new('RGBA', (W * S, H * S))
    d = ImageDraw.Draw(img)

    def dot(c, r, col):
        d.ellipse([(c[0] - r) * S, (c[1] - r) * S, (c[0] + r) * S, (c[1] + r) * S], fill=col + (255,))

    def limb(pts, w, col):
        for a, b in zip(pts, pts[1:]):
            d.line([a[0] * S, a[1] * S, b[0] * S, b[1] * S], fill=col + (255,), width=int(w * S))
        for q in pts:
            dot(q, w / 2, col)

    # Put the lowest foot on the ground line unless the pose sets its own hip.
    hip = (CX + p['x'], 0)
    if p['hip'] is not None:
        hip = (hip[0], p['hip'])
    else:
        low = max(q[1] for k in ('near', 'far') for q in leg_points(hip, p[k]))
        hip = (hip[0], GROUND - 1 - low - p['lift'])

    neck = step(hip, TORSO, 180 - p['lean'])
    head = step(neck, 4.4, 180 - p['lean'] - p['head'])

    # Scarf tails behind everything.
    ang, amp, ph = p['scarf']
    for off, col, n in ((8, RED_D, 6), (-6, RED, 7)):
        q, pts = neck, [neck]
        for i in range(n):
            q = step(q, 2.1, ang + off + amp * 26 * sin(ph + i * 0.95))
            pts.append(q)
        limb(pts, 2.0, col)

    def arm(angles, col):
        sh = step(neck, 1.2, 0)
        el = step(sh, UPPER, angles[0])
        ha = step(el, FORE, angles[1])
        limb([sh, el, ha], 2.7, col)
        return ha

    arm(p['arm_far'], FAR)
    limb(leg_points(hip, p['far']), 3.0, FAR)
    limb(leg_points(hip, p['near']), 3.3, NEAR)
    limb([hip, neck], 5.4, NEAR)
    limb([step(hip, 2.6, -90), step(hip, 2.6, 90)], 1.5, RED)

    # Head, eye slit, Santa hat.
    up = 180 - p['lean'] - p['head']
    dot(head, HEAD, NEAR)
    if p['eye']:
        e = step(head, 0.4, up)
        limb([step(e, 1.3, up - 90), step(e, 3.9, up - 90)], 1.3, EYE)
    if p['headgear'] == 'santa':
        brim = step(head, 3.2, up)
        crown = step(head, 5.6, up)
        tip = step(crown, 6.2, p['hat'])
        d.polygon([(q[0] * S, q[1] * S) for q in
                   (step(brim, 4.4, up + 90), step(crown, 2.2, up), step(brim, 4.4, up - 90))], fill=RED + (255,))
        limb([crown, step(crown, 3.2, p['hat'] - 14)], 3.6, RED)
        limb([step(crown, 3.0, p['hat'] - 14), tip], 2.4, RED)
        dot(tip, 1.6, WHITE)
        limb([step(brim, 4.0, up + 90), step(brim, 4.0, up - 90)], 2.1, WHITE)
    else:  # Curved horns
        for side, col in ((90, STEEL_D), (-90, STEEL)):
            root = step(step(head, 3.2, up), 2.4, up + side)
            mid = step(root, 3.4, up + side * 0.55)
            limb([root, mid], 2.0, col)
            limb([mid, step(mid, 3.6, up - side * 0.2)], 1.3, col)
    limb([step(neck, 2.4, -90), step(neck, 2.4, 90)], 2.6, RED)

    # Sword, then the near arm over its grip.
    sh = step(neck, 1.2, 0)
    hand = step(step(sh, UPPER, p['arm'][0]), FORE, p['arm'][1])
    if p['sword'] is not None:
        end = step(hand, SWORD, p['sword'])
        limb([step(hand, 2.5, p['sword'] + 180), hand], 1.5, RED_D)
        limb([hand, end], 1.7, STEEL)
    arm(p['arm'], NEAR)

    if p['slash']:
        a0, a1, thick, cx, cy = p['slash']
        r, c = 24, (CX + cx, GROUND - 17 + cy)
        n = 40
        outer, inner, edge = [], [], []
        for i in range(n + 1):
            t = i / n
            a = a0 + (a1 - a0) * t
            w = thick * sin(pi * min(1, t ** 1.6))
            outer.append(step(c, r, a)); inner.append(step(c, r - w, a)); edge.append(step(c, r - w * 1.7, a))
        for ring, col in ((edge, SLASH_D), (inner, SLASH)):
            d.polygon([(x * S, y * S) for x, y in outer + ring[::-1]], fill=col + (255,))

    if p['rot']:
        c = ((hip[0] + neck[0]) / 2 * S, (hip[1] + neck[1]) / 2 * S)
        img = img.rotate(p['rot'], Image.NEAREST, center=c)
    return reduce(img)


def reduce(img):
    src, out = img.load(), Image.new('RGBA', (W, H))
    dst = out.load()
    for y in range(H):
        for x in range(W):
            px = [src[x * S + i, y * S + j] for i in range(1, S, 2) for j in range(1, S, 2)]
            solid = [q for q in px if q[3]]
            if len(solid) >= len(px) * 0.45:
                dst[x, y] = Counter(solid).most_common(1)[0][0]
    # Moonlit rim on the dark body where it meets the air above or behind.
    base = out.copy().load()
    for y in range(1, H):
        for x in range(1, W):
            if base[x, y][:3] == NEAR and base[x, y][3] and (not base[x, y - 1][3] or not base[x - 1, y][3]):
                dst[x, y] = RIM + (255,)
    return out


def idle():
    for i in range(6):
        t = i / 6 * 2 * pi
        b = 0.5 + 0.5 * sin(t)
        yield pose(lean=7 + 2 * b, near=(20 + 4 * b, -8 - 4 * b), far=(-14 - 4 * b, -30 - 2 * b),
                   arm=(-28, 12 + 6 * b), arm_far=(30, 80 + 5 * b), sword=-62 + 4 * b,
                   scarf=(-72, 0.7, t), hat=-58 + 6 * b)


def run():
    for i in range(8):
        t = i / 8 * 2 * pi

        def leg(ph):
            th = 12 + 46 * sin(ph)
            return th, th - (16 + 74 * max(0, cos(ph)))
        yield pose(lean=26, near=leg(t), far=leg(t + pi), arm=(-62 + 10 * sin(t), -48 + 10 * sin(t)),
                   arm_far=(-40 - 14 * sin(t), -10 - 20 * sin(t)), sword=-88 + 5 * sin(t),
                   lift=1.4 * abs(sin(t)), scarf=(-94, 0.75, -t), hat=-84 + 8 * sin(2 * t), head=-14)


def jump():
    yield pose(lean=14, near=(62, -34), far=(-6, -34), arm=(-60, -30), arm_far=(70, 120), sword=-70,
               hip=37, scarf=(-56, 0.5, 0), hat=-74)
    yield pose(lean=10, near=(74, -28), far=(4, -46), arm=(-70, -44), arm_far=(84, 130), sword=-74,
               hip=36, scarf=(-50, 0.5, 1.2), hat=-70)
    yield pose(lean=8, near=(66, -20), far=(10, -50), arm=(-74, -54), arm_far=(76, 110), sword=-80,
               hip=36, scarf=(-62, 0.6, 2.4), hat=-80)


def flip():
    for i in range(6):
        yield pose(lean=34, near=(104, -30), far=(88, -44), arm=(40, 84), arm_far=(50, 96), sword=-120,
                   hip=38, rot=-60 * i, scarf=(-90, 0.8, i), hat=-80, head=20)


def fall():
    for i in range(3):
        t = i / 3 * 2 * pi
        yield pose(lean=4, near=(40, -14 + 4 * sin(t)), far=(-18, -58), arm=(-104, -120 + 6 * sin(t)),
                   arm_far=(100, 128), sword=-128, hip=37, scarf=(-158, 0.6, t), hat=-138 + 8 * sin(t))


def attack_down():
    base = dict(near=(48, -10), far=(-36, -56), hip=None)
    yield pose(**base, lean=-6, arm=(-150, 170), arm_far=(40, 80), sword=-150, scarf=(-70, .6, 0), hat=-60)
    yield pose(**base, lean=20, x=2, arm=(110, 100), arm_far=(-30, -10), sword=104, scarf=(-96, .8, 1), hat=-90,
               slash=(205, 70, 5, 2, 0))
    yield pose(**base, lean=26, x=3, arm=(66, 50), arm_far=(-50, -30), sword=48, scarf=(-98, .8, 2), hat=-96,
               slash=(150, 28, 4, 3, 0))
    yield pose(**base, lean=26, x=3, arm=(52, 34), arm_far=(-54, -30), sword=30, scarf=(-92, .7, 3), hat=-88)
    yield pose(lean=18, x=2, near=(38, -8), far=(-28, -46), arm=(20, 10), arm_far=(-20, 10), sword=-10,
               scarf=(-84, .7, 4), hat=-76)
    yield pose(lean=10, near=(26, -8), far=(-18, -34), arm=(-16, 10), arm_far=(20, 60), sword=-50,
               scarf=(-76, .7, 5), hat=-64)


def attack_up():
    base = dict(near=(44, -14), far=(-34, -52))
    yield pose(**base, lean=26, arm=(-50, -30), arm_far=(30, 70), sword=-40, scarf=(-80, .6, 0), hat=-80)
    yield pose(**base, lean=14, x=2, arm=(70, 84), arm_far=(-40, -20), sword=84, scarf=(-96, .8, 1), hat=-84,
               slash=(12, 128, 5, 2, 0))
    yield pose(**base, lean=4, x=3, arm=(120, 140), arm_far=(-56, -40), sword=140, scarf=(-84, .8, 2), hat=-60,
               slash=(56, 176, 4, 2, 0))
    yield pose(**base, lean=-2, x=3, arm=(140, 164), arm_far=(-54, -40), sword=164, scarf=(-78, .7, 3), hat=-54)
    yield pose(lean=2, x=1, near=(34, -10), far=(-26, -42), arm=(70, 100), arm_far=(-10, 20), sword=60,
               scarf=(-74, .7, 4), hat=-56)
    yield pose(lean=6, near=(24, -8), far=(-16, -32), arm=(0, 30), arm_far=(20, 60), sword=-40,
               scarf=(-72, .7, 5), hat=-58)


def hurt():
    yield pose(lean=-30, near=(50, 20), far=(20, -10), arm=(70, 100), arm_far=(90, 120), sword=80,
               hip=39, scarf=(70, .8, 0), hat=128, head=-10)
    yield pose(lean=-22, near=(42, 6), far=(10, -24), arm=(50, 80), arm_far=(76, 110), sword=60,
               hip=39, scarf=(50, .8, 1.5), hat=112, head=-10)


def death():
    yield pose(lean=-28, near=(44, 10), far=(12, -16), arm=(80, 110), arm_far=(100, 130), sword=100, hip=39,
               scarf=(60, .8, 0), hat=128)
    yield pose(lean=-8, near=(60, -40), far=(20, -70), arm=(30, 60), arm_far=(50, 80), sword=None, hip=42,
               scarf=(20, .7, 1), hat=-70, eye=False)
    yield pose(lean=24, near=(70, -60), far=(30, -84), arm=(20, 40), arm_far=(40, 60), sword=None, hip=44,
               scarf=(-30, .6, 2), hat=-80, eye=False)
    yield pose(lean=58, near=(40, -80), far=(10, -88), arm=(40, 50), arm_far=(50, 60), sword=None, hip=46,
               scarf=(-70, .4, 3), hat=20, eye=False)
    for ph in (4, 4.4):
        yield pose(lean=88, near=(-78, -88), far=(-84, -92), arm=(70, 88), arm_far=(80, 90), sword=None, hip=49,
                   scarf=(-86, .15, ph), hat=70, eye=False)


ROWS = [idle, run, jump, flip, fall, attack_down, attack_up, hurt, death]

if __name__ == '__main__':
    sheet = Image.new('RGBA', (W * COLS, H * len(ROWS)))
    for r, fn in enumerate(ROWS):
        for c, p in enumerate(fn()):
            sheet.paste(draw_frame(p), (c * W, r * H))
    out = Path(__file__).parent.parent / 'public/assets/sprites/player.png'
    sheet.save(out)
    print(out, sheet.size)
