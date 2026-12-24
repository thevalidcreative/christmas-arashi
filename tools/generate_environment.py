"""Generates tiles in public/assets/tiles and small effect textures.
Tile layout must match src/systems/LevelView.ts.
Run: python3 tools/generate_environment.py
"""
import random
from math import sin
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).parent.parent / 'public/assets'
T = 16
UP, RIGHT, DOWN, LEFT = 1, 2, 4, 8

THEMES = {
    'forest': dict(fill=(24, 32, 56), dark=(17, 23, 42), light=(38, 50, 82), rim=(70, 92, 142),
                   cap=((240, 246, 255), (190, 210, 242), (124, 152, 204))),
    'cave': dict(fill=(20, 32, 54), dark=(14, 22, 40), light=(32, 52, 84), rim=(74, 128, 176),
                 cap=((196, 238, 255), (118, 186, 228), (62, 110, 162))),
    'castle': dict(fill=(38, 36, 60), dark=(24, 23, 42), light=(56, 54, 84), rim=(98, 96, 140),
                   cap=((236, 240, 255), (184, 196, 234), (120, 130, 184))),
}


def solid(theme, mask, variant):
    c, rnd = THEMES[theme], random.Random(f'{theme}{mask}{variant}')
    im = Image.new('RGBA', (T, T), c['fill']); d = ImageDraw.Draw(im)
    if theme == 'castle':
        for y in (0, 8):
            d.line([0, y + 7, 15, y + 7], fill=c['dark'])
            x = 7 if y == 0 else 15
            d.line([x, y, x, y + 6], fill=c['dark'])
            d.line([0, y, 15, y], fill=c['light']) if variant and y else None
        if variant:
            d.rectangle([9, 2, 13, 4], fill=c['light'])
    else:
        for _ in range(4 + variant * 2):
            x, y, w = rnd.randint(0, 11), rnd.randint(1, 13), rnd.randint(2, 4)
            d.line([x, y, x + w, y], fill=c['light']); d.line([x + 1, y + 1, x + w, y + 1], fill=c['dark'])
        if theme == 'cave' and variant:
            x, y = rnd.randint(4, 10), rnd.randint(6, 11)
            d.line([x, y - 2, x, y + 2], fill=(86, 170, 214)); d.point([x + 1, y], fill=(170, 230, 255))
    if mask & LEFT:
        d.line([0, 0, 0, 15], fill=c['rim']); d.line([1, 0, 1, 15], fill=c['light'])
    if mask & RIGHT:
        d.line([15, 0, 15, 15], fill=c['dark']); d.line([14, 0, 14, 15], fill=c['light'])
    if mask & DOWN:
        d.line([0, 15, 15, 15], fill=c['rim'] if theme == 'cave' else c['dark'])
        if theme == 'cave':
            for x in range(1, 16, 5):
                d.line([x, 13, x, 15], fill=c['cap'][2])
    if mask & UP:
        a, b, e = c['cap']
        for x in range(16):
            if theme == 'forest':
                h = 4 + round(1.5 * sin(x / 16 * 6.283) + .7 * sin(x / 16 * 12.566 + variant * 2))
            elif theme == 'cave':
                h = 1 + (x * 5 + variant * 3) % 3 // 2
            else:
                h = 2 + (1 if (x + variant * 4) % 8 in (2, 3, 4) else 0)
            d.line([x, 0, x, h], fill=a); d.point([x, h], fill=b); d.point([x, h + 1], fill=e)
        # Soften outer corners.
        if mask & LEFT:
            im.putpixel((0, 0), (0, 0, 0, 0))
        if mask & RIGHT:
            im.putpixel((15, 0), (0, 0, 0, 0))
    return im


def platform(theme, piece):
    im = Image.new('RGBA', (T, T)); d = ImageDraw.Draw(im)
    wood = {'forest': ((112, 76, 66), (76, 50, 54), (150, 106, 82)), 'cave': ((82, 134, 184), (50, 88, 138), (160, 214, 246)),
            'castle': ((104, 72, 70), (68, 46, 58), (146, 104, 86))}[theme]
    x0, x1 = (1 if piece == 0 else 0), (14 if piece == 2 else 15)
    d.rectangle([x0, 1, x1, 6], fill=wood[0]); d.line([x0, 6, x1, 6], fill=wood[1]); d.line([x0, 3, x1, 3], fill=wood[2])
    d.line([7, 3, 7, 6], fill=wood[1])
    a, b, _ = THEMES[theme]['cap']
    for x in range(x0, x1 + 1):
        d.line([x, 0, x, 1 + (1 if x % 7 < 3 else 0)], fill=a)
    if piece != 1:
        x = 4 if piece == 0 else 11
        d.line([x, 7, x, 9], fill=wood[1])
        for i, col in enumerate(((255, 96, 96), (255, 214, 104), (112, 210, 255))):
            d.point([2 + i * 5, 8], fill=col)
    else:
        for i, col in enumerate(((112, 210, 255), (255, 96, 96), (255, 214, 104))):
            d.point([2 + i * 5, 8], fill=col)
    return im


def spikes(theme):
    im = Image.new('RGBA', (T, T)); d = ImageDraw.Draw(im)
    mid, hi, lo = {'forest': ((164, 190, 230), (240, 248, 255), (90, 114, 164)), 'cave': ((112, 186, 232), (224, 248, 255), (58, 104, 160)),
                   'castle': ((146, 146, 176), (232, 234, 250), (82, 80, 116))}[theme]
    for i in range(3):
        x, top = 2 + i * 5 + (i > 0), 3 + (i % 2) * 2
        for y in range(top, 16):
            w = (y - top) // 5
            d.line([x - w, y, x + w, y], fill=mid); d.point([x - w, y], fill=hi); d.point([x + w, y], fill=lo)
    return im


def tileset():
    sheet = Image.new('RGBA', (T * 16, T * 7))
    for t, theme in enumerate(THEMES):
        for v in (0, 1):
            for mask in range(16):
                sheet.paste(solid(theme, mask, v), (mask * T, (t * 2 + v) * T))
        for piece in range(3):
            sheet.paste(platform(theme, piece), ((t * 3 + piece) * T, 6 * T))
        sheet.paste(spikes(theme), ((12 + t) * T, 6 * T))
    sheet.save(OUT / 'tiles/tiles.png')


def effects():
    im = Image.new('RGBA', (6, 8)); d = ImageDraw.Draw(im)
    d.ellipse([1, 0, 4, 4], outline=(150, 162, 196)); d.line([2, 4, 2, 7], fill=(92, 102, 140)); d.line([3, 4, 3, 7], fill=(170, 182, 214))
    im.save(OUT / 'sprites/chain.png')
    n = 64
    im = Image.new('RGBA', (n, n)); px = im.load()
    for y in range(n):
        for x in range(n):
            r = (((x - 31.5) ** 2 + (y - 31.5) ** 2) ** .5) / 32
            px[x, y] = (255, 255, 255, round(255 * max(0, 1 - r) ** 2))
    im.save(OUT / 'sprites/glow.png')


if __name__ == '__main__':
    tileset(); effects()
