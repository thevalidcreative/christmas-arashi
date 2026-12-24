"""Paints every character as a posed, lit figure and packs one atlas per character.
Animation names and frame counts must match src/config/sprites.ts.
Run: python3 tools/art/figures.py [name ...]
"""
import sys
from math import pi, sin, cos
from multiprocessing import Pool

from paint import Canvas, lerp, pack, step

DENSITY = 3
W, H, CX, FEET = 104, 76, 52, 66

# ---------- Looks ----------
NINJA = dict(cloth=(30, 36, 56), dark=(19, 23, 38), accent=(158, 26, 38), accent_d=(98, 16, 30), rim=(150, 190, 244), skin=(38, 44, 66),
             eye=(255, 232, 176), head='hood', weapon='katana', size=1.0, bulk=1.0)
GUARD = dict(cloth=(31, 26, 36), dark=(20, 17, 26), accent=(66, 40, 38), accent_d=(30, 24, 32), rim=(186, 160, 190), skin=(32, 25, 32),
             eye=(255, 86, 40), head='horns', weapon='sabre', size=1.04, bulk=1.14, fur=True, cloak=True, ragged=True)
ELF = dict(cloth=(24, 38, 46), dark=(15, 25, 33), accent=(38, 72, 76), accent_d=(20, 38, 46), rim=(140, 226, 226), skin=(36, 52, 62),
           eye=(140, 255, 240), head='cowl', weapon=None, size=.98, bulk=.92, cloak=True, ragged=True)
SENTINEL = dict(cloth=(78, 20, 32), dark=(34, 28, 46), accent=(214, 166, 84), accent_d=(136, 98, 52), rim=(255, 190, 150), skin=(66, 40, 44),
                eye=(255, 214, 110), head='shako', weapon='sabre', size=1.12, bulk=1.12, shield=True)
BRUTE = dict(cloth=(34, 29, 40), dark=(21, 18, 28), accent=(74, 50, 42), accent_d=(33, 26, 34), rim=(180, 168, 214), skin=(36, 29, 38),
             eye=(255, 70, 50), head='bighorns', weapon='hammer', size=1.42, bulk=1.45, fur=True, ragged=True)
KING = dict(cloth=(34, 23, 36), dark=(20, 14, 25), accent=(138, 24, 36), accent_d=(80, 14, 28), rim=(255, 150, 110), skin=(48, 30, 40),
            eye=(255, 120, 40), head='crown', weapon='hammer', size=1.0, bulk=1.42, fur=True, cloak=True, ragged=True)

THIGH, SHIN, TORSO, UPPER, FORE = 8.0, 8.2, 10.6, 5.8, 5.8


def pose(**kw):
    p = dict(lean=6, near=(14, -4), far=(-12, -20), arm=(-20, 30), arm_far=(25, 70), sword=-60, lift=0, x=0, hip=0, air=0,
             scarf=-96, wave=1.0, phase=0.0, head=0, rot=0, eye=1, open=0)
    p.update(kw); return p


def tween(a, b, t):
    return {k: tuple(lerp(u, v, t) for u, v in zip(a[k], b[k])) if isinstance(a[k], tuple) else lerp(a[k], b[k], t) for k in a}


def keys(n, *frames, loop=False):
    """n frames eased through (time, pose) keys."""
    out = []
    for i in range(n):
        t = i / n if loop else i / max(1, n - 1)
        for (ta, a), (tb, b) in zip(frames, frames[1:]):
            if t <= tb + 1e-6:
                u = 0 if tb == ta else (t - ta) / (tb - ta); out.append(tween(a, b, u * u * (3 - 2 * u))); break
    return out


# ---------- Drawing ----------
def figure(p, look, w=W, h=H, cx=CX, feet=FEET, density=DENSITY):
    c = Canvas(w, h, density); s, b, rim = look['size'], look['bulk'], look['rim']
    th, sh, to, up, fo = (v * s for v in (THIGH, SHIN, TORSO, UPPER, FORE))

    def leg(hip, a):
        knee = step(hip, th, a[0]); ankle = step(knee, sh, a[1]); return knee, ankle, step(ankle, 3.6 * s, a[1] + 78), step(ankle, 1.2 * s, a[1] - 95)
    hip = (cx + p['x'] * s, 0)
    low = max(max(leg(hip, p[k])[i][1] for i in (1, 2)) for k in ('near', 'far')) + 1.0 * s
    grounded = feet - low - p['lift'] * s
    hip = (hip[0], lerp(grounded, feet - p['hip'] * s, p['air']))
    neck = step(hip, to, 180 - p['lean']); up_dir = 180 - p['lean'] - p['head']; head = step(neck, 4.5 * s, up_dir)
    back = lambda q, d: step(q, d * s, up_dir + 90)
    face = lambda q, d: step(q, d * s, up_dir - 90)

    def ribbon(root, ang, n, seg, wid, amp, ph):
        q, pts, ws = root, [root], [wid]
        for i in range(n):
            q = step(q, seg * s, ang + amp * 24 * sin(ph + i * .8) * (.4 + i / n)); pts.append(q)
            ws.append(wid * (1 + .35 * sin(i / n * pi)) * (1 if i < n - 1 else .55))
        return lambda pen: pen.path(pts, [v * s for v in ws])

    if look.get('cloak'):
        a = lerp(-16, p['scarf'], .42)
        tip, tail = step(neck, 22 * s, a), step(neck, 20 * s, a - 26)
        hem = [step(tail, 2.4 * s * (i % 2 * 2 - 1), a) for i in range(2)]
        c.part(lambda q: q.curve([step(neck, 4.6 * s, 100), step(neck, 11 * s, a + 20), tip, step(tip, 3 * s, a - 100), hem[0], hem[1], step(neck, 11 * s, a - 34), step(neck, 4.8 * s, -90)]),
               look['accent_d'], rim, rim_w=.8, body=.7, grain=.05)
    else:
        wid = 1.25 if look['head'] == 'hood' else .95
        c.part(ribbon(back(neck, .8), p['scarf'] + 9, 8, 2.35, wid, p['wave'], p['phase'] + .9), look['accent_d'], (226, 92, 84) if look is NINJA else rim, rim_a=.55)
        c.part(ribbon(back(neck, .8), p['scarf'] - 7, 9, 2.4, wid * 1.1, p['wave'], p['phase']), look['accent'], (255, 128, 108) if look is NINJA else rim, rim_a=.7)

    shoulder = step(neck, 1.6 * s, -p['lean'])

    def arm(a, col, far):
        el = step(shoulder, up, a[0]); ha = step(el, fo, a[1])
        c.part(lambda q: q.limb(shoulder, el, 2.15 * s * b, 1.6 * s * b), col, rim, rim_a=.35 if far else .8)
        c.part(lambda q: (q.limb(el, ha, 1.75 * s * b, 1.15 * s * b), q.dot(ha, 1.35 * s * b)), look['dark'] if not far else col, rim, rim_a=.35 if far else .85)
        if not far:
            for t in (.3, .5, .7): # Forearm wraps
                m = (lerp(el[0], ha[0], t), lerp(el[1], ha[1], t)); c.flat(lambda q: q.limb(step(m, 1.4 * s * b, a[1] + 78), step(m, 1.4 * s * b, a[1] - 102), .22 * s, .22 * s), look['accent'], .75)
        return el, ha

    def draw_leg(a, col, far):
        knee, ankle, toe, heel = leg(hip, a); ra = .35 if far else .8
        c.part(lambda q: q.limb(hip, knee, 2.95 * s * b, 2.05 * s * b), col, rim, rim_a=ra, grain=.04)
        c.part(lambda q: (q.limb(knee, ankle, 2.05 * s * b, 1.15 * s * b), q.path([heel, ankle, toe], [1.05 * s, 1.35 * s, .8 * s])), look['dark'] if not far else col, rim, rim_a=ra)
        if not far:
            for t in (.35, .55, .75):
                m = (lerp(knee[0], ankle[0], t), lerp(knee[1], ankle[1], t)); r = lerp(1.9, 1.2, t) * s * b
                c.flat(lambda q: q.limb(step(m, r, a[1] + 70), step(m, r, a[1] - 110), .2 * s, .2 * s), look['accent'], .55)

    el_far, hand_far = arm(p['arm_far'], look['dark'], True)
    draw_leg(p['far'], look['dark'], True)
    if look['weapon'] == 'katana': # Scabbard across the back
        a0, a1 = step(neck, 5.4 * s, 180 - p['lean'] + 42), step(hip, 6.6 * s, -p['lean'] - 62)
        c.part(lambda q: q.limb(a0, a1, .75 * s, .6 * s), (64, 20, 28), rim)

    # Torso: chest, waist, hips and a skirt of cloth over the thighs.
    f, bk = 90 - p['lean'], -90 - p['lean']
    chest = step(neck, to * .34, -p['lean']); waist = step(neck, to * .74, -p['lean'])
    c.part(lambda q: q.curve([step(neck, 1.7 * s, bk), step(neck, 1.7 * s, f), step(chest, 3.5 * s * b, f), step(waist, 2.7 * s * b, f), step(hip, 3.0 * s * b, f),
                              step(step(hip, 2.6 * s, 0), 2.6 * s * b, 60), step(step(hip, 2.8 * s, 0), 2.6 * s * b, -60), step(hip, 3.1 * s * b, bk), step(waist, 2.8 * s * b, bk), step(chest, 3.8 * s * b, bk)]),
           look['cloth'], rim, rim_w=.7, body=.75, grain=.05)
    c.flat(lambda q: q.path([step(neck, 1.4 * s, f), step(chest, .6 * s, f), step(waist, 1.6 * s * b, bk)], [.3 * s, .34 * s, .2 * s]), look['accent'], .8)
    c.part(lambda q: q.limb(step(waist, 2.8 * s * b, f), step(waist, 2.9 * s * b, bk), .95 * s, .95 * s), look['accent'], (255, 170, 130), rim_a=.5)
    c.part(ribbon(step(waist, 2.2 * s * b, bk), p['scarf'] * .5, 4, 1.7, .75, p['wave'] * .7, p['phase'] + 2), look['accent'], rim, rim_a=.4)
    draw_leg(p['near'], look['cloth'], False)
    if look.get('ragged'): # Torn tunic hanging over the thighs
        knee = step(hip, th * .8, p['near'][0]); tail = step(hip, th * .85, lerp(p['far'][0], p['scarf'], .3))
        n, hem = 7, []
        for i in range(n): t = i / (n - 1); hem.append((lerp(knee[0] + 2.4 * s * b, tail[0] - 2.4 * s * b, t), lerp(knee[1], tail[1], t) + (1.8 if i % 2 else -1.4) * s))
        c.part(lambda q: q.poly(step(hip, 3.1 * s * b, f), *hem, step(hip, 3.2 * s * b, bk)), look['dark'], rim, rim_w=.4, grain=.1)

    if look.get('fur'):
        spikes = [step(step(neck, 1.2 * s, 0), (4.3 if i % 2 else 2.9) * s * b, -125 + i * 14.7) for i in range(18)]
        c.part(lambda q: q.poly(*spikes, step(neck, 1.6 * s, 180)), (74, 66, 76), (226, 218, 228), rim_w=.4, body=.6, grain=.16)

    # ---------- Head ----------
    kind = look['head']
    c.part(lambda q: q.limb(neck, step(neck, 1.6 * s, up_dir), 1.5 * s, 1.5 * s), look['dark'], rim, rim_a=.4)
    if kind in ('hood', 'cowl'):
        droop = step(back(head, 2.4), 6.4 * s, lerp(p['scarf'], up_dir + 118, .45))
        c.part(lambda q: q.curve([step(head, 3.7 * s, up_dir), back(step(head, 2.4 * s, up_dir), 2.7), back(head, 3.4), droop, back(step(head, 2.6 * s, up_dir + 180), 2.6), step(head, 3.5 * s, up_dir + 180), face(step(head, 2.2 * s, up_dir + 180), 2.5), face(head, 3.0), face(step(head, 2.4 * s, up_dir), 2.2)]),
               look['accent'] if kind == 'hood' else look['cloth'], (255, 140, 120) if kind == 'hood' else rim, rim_w=.6, body=.8, grain=.05)
        c.part(lambda q: q.curve([face(step(head, 1.7 * s, up_dir), 1.2), face(step(head, 1.1 * s, up_dir), 3.0), face(step(head, 1.6 * s, up_dir + 180), 2.8), face(step(head, 2.9 * s, up_dir + 180), .8), face(head, .3)]), look['dark'], rim, rim_a=.5)
        if kind == 'hood': # Winter fur around the hood's opening
            c.part(lambda q: [q.dot(m, .82 * s) for m in (face(step(head, 3.3 * s, up_dir), 1.3), face(step(head, 2.4 * s, up_dir), 1.0), face(step(head, 1.3 * s, up_dir), .35), face(head, -.05), face(step(head, 1.3 * s, up_dir + 180), .1), face(step(head, 2.6 * s, up_dir + 180), .6))],
                   (206, 214, 232), (255, 255, 255), rim_w=.35, grain=.06)
    else:
        c.part(lambda q: q.curve([step(head, 3.3 * s, up_dir), back(step(head, 2 * s, up_dir), 2.4), back(head, 3), back(step(head, 2.4 * s, up_dir + 180), 1.9), step(head, 3.7 * s, up_dir + 180), face(step(head, 2.9 * s, up_dir + 180), 2.2), face(step(head, .8 * s, up_dir + 180), 3.3), face(step(head, 1 * s, up_dir), 2.9), face(step(head, 2.5 * s, up_dir), 1.9)]),
               look['skin'], rim, rim_w=.6, body=.8, grain=.06)
    if kind in ('horns', 'bighorns', 'crown'):
        big = {'horns': 1.0, 'bighorns': 1.25, 'crown': 1.55}[kind]
        if p['open'] > .1: c.flat(lambda q: q.poly(face(step(head, 1.5 * s, up_dir + 180), 1.2), face(step(head, 1.2 * s, up_dir + 180), 3.3), face(step(head, (1.6 + 2.2 * p['open']) * s, up_dir + 180), 2.7)), (190, 40, 30))
        c.part(lambda q: q.curve([face(step(head, 2.4 * s, up_dir + 180), 1.2), face(step(head, 3 * s, up_dir + 180), 2.2), face(step(head, 7 * s, up_dir + 180), 1.4), back(step(head, 3 * s, up_dir + 180), .8)]), (108, 96, 98), (220, 206, 206), grain=.1)
        for d, col in ((-1.6, (92, 78, 72)), (.9, (150, 130, 112))):
            q0 = face(step(head, 2.5 * s, up_dir), d); pts, a, seg = [q0], up_dir + (12 if d < 0 else -2), 2.1 * big
            for i in range(7): pts.append(step(pts[-1], seg * s, a)); a += 27; seg *= .94
            c.part(lambda q: q.path(pts, [1.15 * s * big ** .5 * (1 - i / 7.6) for i in range(8)]), col, (255, 232, 206), rim_w=.4)
    if kind == 'crown':
        base = step(head, 3 * s, up_dir)
        c.part(lambda q: [q.poly(face(base, x - .9), step(face(base, x), (3.4 if x == .2 else 2.4) * s, up_dir), face(base, x + .9)) for x in (-2, -.9, .2, 1.3, 2.3)] + [q.limb(face(base, -2.7), face(base, 2.9), .7 * s, .7 * s)], (208, 152, 66), (255, 236, 170), rim_w=.35)
    if kind == 'shako':
        b0, t0 = step(head, 2.0 * s, up_dir), step(head, 9.2 * s, up_dir)
        c.part(lambda q: q.poly(back(b0, 3.2), back(t0, 3.5), face(t0, 3.5), face(b0, 3.2)), look['dark'], rim, rim_w=.7, body=.8)
        for q0, wd in ((b0, .75), (t0, .6)): c.part(lambda q: q.limb(back(q0, 3.4), face(q0, 3.4), wd * s, wd * s), look['accent'], (255, 240, 190), rim_w=.35)
        c.part(lambda q: q.dot(face(step(head, 5.6 * s, up_dir), 1.4), 1.5 * s), look['accent'], (255, 240, 190), rim_w=.4)
        c.part(lambda q: q.curve([face(t0, .8), step(face(t0, .3), 5.6 * s, up_dir + 8), step(face(t0, 1.8), 5 * s, up_dir - 10), face(t0, 1.9)]), (190, 196, 214), (255, 255, 255), grain=.1)
        c.part(lambda q: q.poly(face(step(head, 1.6 * s, up_dir + 180), .8), face(step(head, 1.7 * s, up_dir + 180), 3.2), face(step(head, 3.9 * s, up_dir + 180), 2.6), face(step(head, 3.8 * s, up_dir + 180), 1)), (226, 214, 200), (255, 250, 240))
    if p['eye'] > .2:
        e = face(step(head, .3 * s, up_dir), 1.95); glint = lambda q: q.limb(face(e, -.55), step(face(e, .85), .25 * s, up_dir), .42 * s, .26 * s)
        c.flat(glint, look['eye'], .8 * p['eye'], soft=.9 * s); c.flat(glint, look['eye']); c.flat(lambda q: q.dot(face(e, .2), .28 * s), (255, 255, 250))

    # ---------- Weapon, near arm, shield ----------
    el = step(shoulder, up, p['arm'][0]); hand = step(el, fo, p['arm'][1]); a = p['sword']
    if look['weapon'] == 'katana' and p['open'] < .5:
        g = step(hand, 1.2 * s, a); tip = step(step(g, 17 * s, a), 1.5 * s, a + 90)
        c.part(lambda q: q.limb(step(hand, 3.4 * s, a + 180), g, .55 * s, .6 * s), (72, 22, 30), rim)
        c.part(lambda q: q.path([g, step(step(g, 9 * s, a), .5 * s, a + 90), tip], [.72 * s, .66 * s, .12 * s]), (150, 170, 206), (255, 255, 255), rim_w=.3, rim_a=1)
        c.part(lambda q: q.limb(step(g, 1.3 * s, a + 90), step(g, 1.3 * s, a - 90), .45 * s, .45 * s), (206, 160, 84), (255, 240, 190), rim_w=.3)
    if look['weapon'] == 'sabre' and p['open'] < .5:
        g = step(hand, 1 * s, a); pts = [step(step(g, 16 * s * t, a), 3.2 * s * t * t, a + 90) for t in (0, .25, .5, .75, 1)]
        c.part(lambda q: q.path(pts, [.8 * s, 1.0 * s, 1.15 * s, .95 * s, .1 * s]), (142, 132, 134), (255, 240, 224), rim_w=.32, rim_a=1)
        c.part(lambda q: q.limb(step(g, 1.5 * s, a + 90), step(g, 1.5 * s, a - 90), .5 * s, .5 * s), (120, 88, 60), (250, 210, 150))
    if look['weapon'] == 'hammer':
        end = step(hand, 17 * s, a); butt = step(hand, 5 * s, a + 180)
        c.part(lambda q: q.limb(butt, end, .8 * s, .85 * s), (74, 52, 46), rim)
        corners = [step(step(end, u * s, a), v * s, a + 90) for u, v in ((-3.2, -5.4), (3.2, -5), (3.6, 0), (3.2, 5), (-3.2, 5.4), (-3.4, 0))]
        c.part(lambda q: q.poly(*corners), (84, 82, 100), (226, 230, 250), rim_w=.7, body=.8, grain=.1)
        for v in (-3.4, 3.4): c.part(lambda q: q.limb(step(step(end, -3.2 * s, a), v * s, a + 90), step(step(end, 3.2 * s, a), v * s, a + 90), .55 * s, .55 * s), (176, 126, 62), (255, 226, 160), rim_w=.3)
    arm(p['arm'], look['cloth'], False)
    c.part(lambda q: q.dot(step(shoulder, .4 * s, p['arm'][0]), 2.5 * s * b, 2.2 * s * b), look['cloth'] if look is NINJA else look['accent'], rim, rim_w=.55, body=.8)
    if look.get('shield'):
        m = step(hand_far, 1.5 * s, 90); o = lambda k: [(m[0] + x * s * k, m[1] + y * s * k) for x, y in ((-2.2, -9), (2, -9.6), (3.4, -3), (2.8, 6), (.4, 11), (-2, 6), (-2.9, -3))]
        c.part(lambda q: q.curve(o(1.0)), (176, 130, 64), (255, 232, 170), rim_w=.5); c.part(lambda q: q.curve(o(.8)), (88, 22, 34), (230, 110, 100), rim_w=.5, body=.8)
        c.part(lambda q: q.poly(*[(m[0] + .3 * s + x * s, m[1] + y * s) for x, y in ((0, -5.4), (1.7, -1.4), (.8, -1.4), (2, 2), (-2, 2), (-.8, -1.4), (-1.7, -1.4))]), (218, 172, 90), (255, 244, 200), rim_w=.3)
    im = c.done()
    if p['rot']:
        m = ((hip[0] + neck[0]) / 2 * density, (hip[1] + neck[1]) / 2 * density); im = im.rotate(p['rot'], resample=3, center=m)
    return im


# ---------- Animations ----------
def run_pose(t, amp=1.0, lean=22, **kw):
    def leg(ph):
        th = 10 + 48 * amp * sin(ph); return th, th - (14 + 78 * amp * max(0, cos(ph)) ** 1.2 + 10 * max(0, -sin(ph)))
    return pose(**{**dict(lean=lean + 2 * sin(2 * t), near=leg(t), far=leg(t + pi), arm=(-58 + 14 * sin(t), -44 + 12 * sin(t)), arm_far=(-18 - 46 * sin(t), 44 - 40 * sin(t)),
                sword=-82 + 6 * sin(t), lift=1.6 * abs(sin(t)), scarf=-92, wave=.8, phase=-t, head=-12), **kw})


def ninja():
    idle = [pose(lean=7 + 1.6 * sin(t), near=(22 + 2 * sin(t), -9 - 2 * sin(t)), far=(-15 - 2 * sin(t), -31), arm=(-30, 14 + 5 * sin(t)), arm_far=(30, 82 + 4 * sin(t)), sword=-64 + 3 * sin(t), scarf=-70, wave=.7, phase=t)
            for t in (i / 12 * 2 * pi for i in range(12))]
    crouch = pose(lean=18, near=(52, -30), far=(10, -46), arm=(-50, -20), arm_far=(40, 90), sword=-74, scarf=-70)
    rise = pose(lean=13, near=(72, -26), far=(-8, -36), arm=(-66, -40), arm_far=(76, 126), sword=-72, hip=17, air=1, scarf=-44, wave=.6)
    top = pose(lean=8, near=(68, -18), far=(8, -52), arm=(-78, -58), arm_far=(76, 106), sword=-82, hip=17, air=1, scarf=-64, wave=.8, phase=2)
    drop = pose(lean=3, near=(38, -16), far=(-18, -60), arm=(-108, -124), arm_far=(102, 130), sword=-130, hip=17, air=1, scarf=-150, wave=.6)
    stance = dict(near=(46, -8), far=(-36, -56)); ready = pose(lean=8, near=(24, -9), far=(-18, -34), arm=(-20, 14), arm_far=(22, 64), sword=-56, scarf=-74, wave=.7, phase=5)
    down = keys(9, (0, pose(**stance, lean=-4, arm=(196, 214), arm_far=(46, 84), sword=226, scarf=-66)), (.14, pose(**stance, lean=-2, x=1, arm=(190, 200), arm_far=(30, 60), sword=206, scarf=-72)),
                (.34, pose(**stance, lean=22, x=3, arm=(100, 84), arm_far=(-36, -14), sword=82, scarf=-96, phase=1)), (.52, pose(**stance, lean=27, x=4, arm=(54, 34), arm_far=(-54, -34), sword=24, scarf=-100, phase=2)),
                (.72, pose(**stance, lean=25, x=4, arm=(46, 26), arm_far=(-52, -30), sword=14, scarf=-92, phase=3)), (1, ready))
    upward = keys(9, (0, pose(**stance, lean=27, arm=(-54, -34), arm_far=(34, 74), sword=-46, scarf=-80)), (.14, pose(**stance, lean=24, x=1, arm=(-30, -10), arm_far=(10, 40), sword=-20, scarf=-84)),
                  (.34, pose(**stance, lean=12, x=3, arm=(84, 96), arm_far=(-44, -22), sword=98, scarf=-94, phase=1)), (.52, pose(**stance, lean=2, x=4, arm=(136, 156), arm_far=(-58, -42), sword=160, scarf=-82, phase=2)),
                  (.72, pose(**stance, lean=-1, x=4, arm=(142, 166), arm_far=(-56, -40), sword=172, scarf=-76, phase=3)), (1, {**ready, 'sword': 60}))
    fling = keys(6, (0, pose(lean=-8, near=(34, -6), far=(-26, -42), arm=(-40, -10), arm_far=(170, 220), sword=-60, scarf=-70)), (.4, pose(lean=20, x=2, near=(44, -8), far=(-34, -54), arm=(-60, -30), arm_far=(96, 92), sword=-76, scarf=-94)),
                 (1, pose(lean=14, x=1, near=(34, -8), far=(-26, -46), arm=(-40, -6), arm_far=(50, 60), sword=-66, scarf=-84)))
    ouch = pose(lean=-28, near=(48, 18), far=(18, -12), arm=(74, 104), arm_far=(92, 124), sword=86, scarf=52, wave=.6, head=-10)
    knees = pose(lean=16, near=(66, -66), far=(28, -86), arm=(18, 40), arm_far=(36, 60), sword=0, open=1, scarf=-30, wave=.4, eye=.6)
    flat = pose(lean=86, near=(-80, -88), far=(-86, -92), arm=(74, 88), arm_far=(84, 92), sword=0, open=1, hip=2.4, air=1, scarf=-84, wave=.1, eye=0, head=-4)
    return dict(idle=idle, run=[run_pose(i / 12 * 2 * pi) for i in range(12)], jump=keys(5, (0, crouch), (.35, rise), (1, top)),
                doubleJump=[pose(lean=38, near=(108, -30), far=(92, -44), arm=(46, 88), arm_far=(54, 98), sword=-122, hip=17, air=1, rot=-45 * i, scarf=-92, wave=.9, phase=i, head=18) for i in range(8)],
                fall=[{**drop, 'phase': i / 4 * 2 * pi} for i in range(4)], attack1=down, attack2=upward, throw=fling,
                hurt=keys(4, (0, ouch), (1, {**ouch, 'lean': -20, 'near': (40, 4), 'far': (8, -26), 'phase': 1.4})),
                death=keys(12, (0, ouch), (.3, {**ouch, 'lean': -10, 'near': (58, -34), 'far': (20, -66), 'open': 1}), (.55, knees), (.8, {**flat, 'lean': 62, 'hip': 6, 'near': (-30, -84), 'far': (-50, -88)}), (1, flat)))


def soldier(sword=136, arm=(22, 58), shield=False, heavy=False):
    """Shared movement set for armed enemies."""
    k = .72 if heavy else .8; far = (64, 88) if shield else (-14, 18)
    idle = [pose(lean=4 + 1.4 * sin(t), near=(18, -6), far=(-16, -26), arm=(arm[0], arm[1] + 4 * sin(t)), arm_far=(far[0], far[1] + 3 * sin(t)), sword=sword + 3 * sin(t), scarf=-38, wave=.5, phase=t) for t in (i / 8 * 2 * pi for i in range(8))]
    walk = [run_pose(i / 10 * 2 * pi, amp=k * .74, lean=9, arm=(arm[0] + 7 * sin(i / 10 * 2 * pi), arm[1]), sword=sword, scarf=-54, wave=.6, head=-4, lift=.5 * abs(sin(i / 10 * 2 * pi)),
                     **(dict(arm_far=far) if shield else dict(arm_far=(-24 * sin(i / 10 * 2 * pi), 20)))) for i in range(10)]
    st = dict(near=(44, -8), far=(-34, -52)); fa = (50, 82)
    up = pose(**st, lean=-13, x=-2, arm=(198, 206), arm_far=fa, sword=222, scarf=-30, wave=.5, phase=1, open=0)
    strike = keys(6, (0, pose(**st, lean=2, arm=(170, 176), arm_far=(20, 50), sword=180, scarf=-60)), (.3, pose(**st, lean=24, x=3, arm=(92, 76), arm_far=(-30, -8), sword=70, scarf=-92)),
                  (.55, pose(**st, lean=30, x=5, arm=(54, 34), arm_far=(-42, -20), sword=26, scarf=-96, phase=1)), (.8, pose(**st, lean=28, x=5, arm=(48, 30), arm_far=(-40, -18), sword=22, scarf=-84, phase=2)),
                  (1, pose(lean=16, x=2, near=(34, -8), far=(-26, -44), arm=(32, 46), arm_far=far, sword=80, scarf=-60, phase=3)))
    ouch = pose(lean=-24, near=(44, 16), far=(14, -14), arm=(72, 102), arm_far=(90, 122), sword=110, scarf=54, wave=.6)
    fallen = pose(lean=-87, near=(88, 82), far=(84, 78), arm=(-80, -88), arm_far=(-84, -90), sword=-88, hip=2.6, air=1, eye=0, scarf=80, wave=.1)
    return dict(idle=idle, walk=walk, windup=keys(5, (0, idle[0]), (1, up)), attack=strike, hurt=keys(3, (0, ouch), (1, {**ouch, 'lean': -14})),
                death=keys(9, (0, ouch), (.45, {**fallen, 'lean': -52, 'near': (66, 20), 'far': (48, 0), 'hip': 9, 'eye': .5}), (1, fallen)))


def elf():
    a = soldier(sword=0, arm=(16, 60)); st = dict(near=(38, -8), far=(-30, -48))
    a['windup'] = keys(5, (0, a['idle'][0]), (1, pose(**st, lean=-12, x=-1, arm=(210, 236), arm_far=(74, 90), scarf=-30, phase=1)))
    a['attack'] = keys(6, (0, pose(**st, lean=0, arm=(170, 190), arm_far=(30, 60), scarf=-60)), (.4, pose(**st, lean=22, x=3, arm=(88, 80), arm_far=(-40, -20), scarf=-94)), (1, pose(lean=12, near=(28, -8), far=(-22, -40), arm=(40, 56), arm_far=(-10, 20), scarf=-60)))
    return a


def king():
    a = soldier(sword=150, arm=(26, 66), heavy=True); st = dict(near=(46, -10), far=(-36, -54))
    a['charge'] = [run_pose(i / 8 * 2 * pi, amp=.86, lean=34, arm=(-52, -30), sword=-60, scarf=-88, head=16, open=.8) for i in range(8)]
    a['stun'] = [pose(lean=24 + 5 * sin(t), near=(58, -52), far=(10, -66), arm=(16 + 5 * sin(t), 30), arm_far=(30, 40 + 6 * sin(t)), sword=60, scarf=-24, wave=.4, phase=t, head=18, eye=.5, open=.6) for t in (i / 8 * 2 * pi for i in range(8))]
    a['roar'] = keys(8, (0, a['idle'][0]), (.4, pose(**st, lean=14, arm=(40, 60), arm_far=(40, 80), sword=110, scarf=-30, head=10)), (.65, pose(**st, lean=-20, arm=(-60, -100), arm_far=(100, 150), sword=-150, scarf=-60, head=-16, open=1)), (1, pose(**st, lean=-18, arm=(-64, -104), arm_far=(104, 154), sword=-154, scarf=-70, head=-18, open=1, phase=2)))
    return a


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


SETS = {
    'player': (ninja, lambda p: figure(p, NINJA)),
    'guard': (soldier, lambda p: figure(p, GUARD)),
    'elf': (elf, lambda p: figure(p, ELF)),
    'sentinel': (lambda: soldier(shield=True), lambda p: figure(p, SENTINEL)),
    'brute': (lambda: soldier(sword=150, arm=(26, 66), heavy=True), lambda p: figure(p, BRUTE, 140, 104, 66, 94, 2.5)),
    'king': (king, lambda p: figure(p, {**KING, 'size': 2.05}, 214, 156, 104, 142, 2)),
    'snowman': (snowman_set, snowman),
    'wisp': (wisp_set, wisp),
}


def render(job):
    name, key, p = job; return name, key, SETS[name][1](p)


if __name__ == '__main__':
    names = sys.argv[1:] or list(SETS)
    jobs = [(n, f'{a}{i}', p) for n in names for a, ps in SETS[n][0]().items() for i, p in enumerate(ps)]
    with Pool() as pool:
        done = pool.map(render, jobs, chunksize=4)
        pool.starmap(pack, [({k: im for m, k, im in done if m == n}, f'chars/{n}') for n in names], chunksize=1)
