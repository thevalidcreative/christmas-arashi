"""Shared painting helpers: lit shapes, noise, blur and atlas packing. Needs numpy and Pillow."""
import json
from math import cos, radians, sin
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ASSETS = Path(__file__).resolve().parents[2] / 'public/assets'
LIGHT = (-0.5, -0.86)  # Moonlight comes from the upper left.


def step(p, length, deg):
    """Move from p. 0 degrees is straight down, positive is forward (right)."""
    return p[0] + length * sin(radians(deg)), p[1] + length * cos(radians(deg))


def lerp(a, b, t): return a + (b - a) * t
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def blur(a, r):
    """Gaussian blur of a 0..1 float array."""
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8'), 'L')
    return np.asarray(im.filter(ImageFilter.GaussianBlur(r)), dtype='float32') / 255


class Canvas:
    """Draws in world units on a supersampled image; every shape is lit from its own edges."""

    def __init__(self, w, h, density, ss=2):
        self.k, self.ss, self.size = density * ss, ss, (round(w * density), round(h * density))
        self.im = Image.new('RGBA', (self.size[0] * ss, self.size[1] * ss))

    def mask(self, fn):
        m = Image.new('L', self.im.size); fn(Pen(ImageDraw.Draw(m), self.k)); return m

    def part(self, fn, col, rim=(150, 188, 240), rim_w=.5, rim_a=.85, body=.34, warm=None, grain=0.0, alpha=1.0):
        """fn draws a silhouette with a Pen; shading adds a tight rim light and soft volume."""
        m = self.mask(fn); box = m.getbbox()
        if not box: return
        pad = int(4 * self.k)
        box = (max(0, box[0] - pad), max(0, box[1] - pad), min(m.width, box[2] + pad), min(m.height, box[3] + pad))
        a = np.asarray(m.crop(box), dtype='float32') / 255
        def facing(r):
            b = blur(a, r * self.k); gy, gx = np.gradient(b); return (gx * -LIGHT[0] + gy * -LIGHT[1]) * r * self.k * 2.5
        tight, broad = facing(rim_w), facing(rim_w * 3.6)
        c = np.array(col, 'float32')[None, None] * (1 + body * np.clip(broad, -.75, 1.1))[..., None]
        if grain:
            rng = np.random.default_rng(box[0] * 7 + box[1]); n = blur(rng.random(a.shape), .5 * self.k * .6)
            c *= (1 + grain * (n - n.mean()) / (n.std() + 1e-4))[..., None]
        lit = np.clip(tight, 0, 1)[..., None] * rim_a
        c = c * (1 - lit) + np.array(rim, 'float32') * lit
        if warm: # Bounce light on the side away from the moon.
            w = np.clip(-tight, 0, 1)[..., None] * warm[1]; c = c * (1 - w) + np.array(warm[0], 'float32') * w
        out = np.dstack([np.clip(c, 0, 255), a * 255 * alpha]).astype('uint8')
        self.im.alpha_composite(Image.fromarray(out, 'RGBA'), box[:2])

    def flat(self, fn, col, alpha=1.0, soft=0.0):
        m = self.mask(fn)
        if soft: m = m.filter(ImageFilter.GaussianBlur(soft * self.k))
        layer = Image.new('RGBA', self.im.size, tuple(int(min(255, v)) for v in col) + (0,)); layer.putalpha(m.point(lambda v: int(v * alpha)))
        self.im.alpha_composite(layer)

    def done(self): return self.im.resize(self.size, Image.BOX if self.ss == 2 else Image.LANCZOS)


class Pen:
    """Vector shapes in world units."""

    def __init__(self, d, k): self.d, self.k = d, k
    def _s(self, pts): return [(x * self.k, y * self.k) for x, y in pts]
    def poly(self, *pts, fill=255): self.d.polygon(self._s(pts), fill=fill)
    def dot(self, c, r, ry=None, fill=255):
        ry = ry or r; self.d.ellipse(self._s([(c[0] - r, c[1] - ry), (c[0] + r, c[1] + ry)]), fill=fill)

    def limb(self, a, b, ra, rb, fill=255):
        """Tapered limb with rounded ends."""
        dx, dy = b[0] - a[0], b[1] - a[1]; n = max(1e-3, (dx * dx + dy * dy) ** .5); nx, ny = -dy / n, dx / n
        self.poly((a[0] + nx * ra, a[1] + ny * ra), (b[0] + nx * rb, b[1] + ny * rb), (b[0] - nx * rb, b[1] - ny * rb), (a[0] - nx * ra, a[1] - ny * ra), fill=fill)
        self.dot(a, ra, fill=fill); self.dot(b, rb, fill=fill)

    def path(self, pts, widths, fill=255):
        for i in range(len(pts) - 1): self.limb(pts[i], pts[i + 1], widths[i], widths[i + 1], fill)

    def curve(self, pts, fill=255, n=8):
        """Closed smooth outline through the points (Catmull-Rom)."""
        out, m = [], len(pts)
        for i in range(m):
            p0, p1, p2, p3 = (pts[(i + j - 1) % m] for j in range(4))
            for s in range(n):
                t = s / n
                out.append(tuple(.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t
                                       + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t ** 3) for c in (0, 1)))
        self.poly(*out, fill=fill)


def value_noise(x, y, seed, scale, period=None):
    """Smooth noise in 0..1, continuous in world coordinates. A period (a multiple of scale) makes it repeat along x."""
    x, y = np.asarray(x, 'float32') / scale, np.asarray(y, 'float32') / scale
    xf, yf = np.floor(x), np.floor(y); xi, yi = xf.astype('int32'), yf.astype('int32'); fx, fy = x - xf, y - yf
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy); wrap = max(1, round(period / scale)) if period else None
    # Hash each lattice point once, then look the values up per pixel.
    x0, y0 = int(xi.min()), int(yi.min()); a = np.arange(x0, int(xi.max()) + 2, dtype='int64'); b = np.arange(y0, int(yi.max()) + 2, dtype='int64')[:, None]
    if wrap: a = a % wrap
    n = (a * 374761393 + b * 668265263 + seed * 1442695041) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff; table = (((n ^ (n >> 16)) & 0xffff) / 65535).astype('float32').ravel(); w = a.size
    k = (yi - y0) * w + (xi - x0); top = table.take(k); top += (table.take(k + 1) - top) * fx; low = table.take(k + w); low += (table.take(k + w + 1) - low) * fx
    return top + (low - top) * fy


def fbm(x, y, seed, scale, octaves=5, gain=.5, period=None, ridged=False):
    total, amp, norm = 0, 1, 0
    for o in range(octaves):
        n = value_noise(x, y, seed + o * 17, scale / 2 ** o, period)
        total = total + amp * (1 - np.abs(2 * n - 1) if ridged else n); norm += amp; amp *= gain
    return total / norm


def stones(x, y, seed, w, h):
    """Irregular blocks (a jittered cell pattern). Returns a random tone per block, the distance to its edge, and the offset from its centre."""
    u, v = x / w, y / h; cx, cy = np.floor(u).astype('int64'), np.floor(v).astype('int64'); best = np.full(x.shape, 9., 'float32'); second = best.copy(); tone = np.zeros(x.shape, 'float32'); ox, oy = tone.copy(), tone.copy()
    def rnd(a, b, k): n = (a * 374761393 + b * 668265263 + (seed + k) * 1442695041) & 0xffffffff; n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff; return (((n ^ (n >> 16)) & 0xffff) / 65535).astype('float32')
    for j in (-1, 0, 1):
        for i in (-1, 0, 1):
            a, b = cx + i, cy + j; dx, dy = (a + .12 + .76 * rnd(a, b, 1) - u).astype('float32'), (b + .12 + .76 * rnd(a, b, 2) - v).astype('float32'); d = np.abs(dx) ** 1.5 + np.abs(dy) ** 1.5; near = d < best
            second = np.where(near, best, np.minimum(second, d)); tone = np.where(near, rnd(a, b, 3), tone); ox, oy = np.where(near, dx, ox), np.where(near, dy, oy); best = np.where(near, d, best)
    return tone, second - best, ox, oy


def pack(frames, name, width=2048, quality=88):
    """Trim frames and write name.webp plus a Phaser JSON atlas. frames: {key: (image, density)}."""
    items = []
    for key, im in frames.items():
        box = im.getbbox() or (0, 0, 1, 1); items.append((key, im.crop(box), box, im.size))
    items.sort(key=lambda i: -i[1].height)
    x = y = shelf = 0; placed = []
    for key, im, box, size in items:
        if x + im.width + 2 > width: x, y, shelf = 0, y + shelf, 0
        placed.append((key, im, box, size, x, y)); x += im.width + 2; shelf = max(shelf, im.height + 2)
    used = max(p[4] + p[1].width for p in placed) + 2
    sheet = Image.new('RGBA', (used, y + shelf)); data = {}
    for key, im, box, size, px, py in placed:
        sheet.paste(im, (px, py))
        data[key] = dict(frame=dict(x=px, y=py, w=im.width, h=im.height), rotated=False, trimmed=True,
                         spriteSourceSize=dict(x=box[0], y=box[1], w=im.width, h=im.height), sourceSize=dict(w=size[0], h=size[1]))
    path = ASSETS / name; path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(f'{path}.webp', quality=quality, method=4, exact=False)
    Path(f'{path}.json').write_text(json.dumps(dict(frames=data, meta=dict(image=f'{path.name}.webp', size=dict(w=sheet.width, h=sheet.height), scale='1')), separators=(',', ':')))
    print(name, sheet.size, f'{Path(f"{path}.webp").stat().st_size // 1024} KB', flush=True)
