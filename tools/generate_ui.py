"""Generates the pixel font, title logo, buttons and touch controls.
Font layout must match src/ui/text.ts.
Run: python3 tools/generate_ui.py
"""
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).parent.parent / 'public/assets/ui'
G = {
    'A': '01110 10001 10001 11111 10001 10001 10001', 'B': '11110 10001 10001 11110 10001 10001 11110',
    'C': '01111 10000 10000 10000 10000 10000 01111', 'D': '11110 10001 10001 10001 10001 10001 11110',
    'E': '11111 10000 10000 11110 10000 10000 11111', 'F': '11111 10000 10000 11110 10000 10000 10000',
    'G': '01111 10000 10000 10011 10001 10001 01111', 'H': '10001 10001 10001 11111 10001 10001 10001',
    'I': '01110 00100 00100 00100 00100 00100 01110', 'J': '00111 00010 00010 00010 00010 10010 01100',
    'K': '10001 10010 10100 11000 10100 10010 10001', 'L': '10000 10000 10000 10000 10000 10000 11111',
    'M': '10001 11011 10101 10101 10001 10001 10001', 'N': '10001 11001 10101 10101 10011 10001 10001',
    'O': '01110 10001 10001 10001 10001 10001 01110', 'P': '11110 10001 10001 11110 10000 10000 10000',
    'Q': '01110 10001 10001 10001 10101 10010 01101', 'R': '11110 10001 10001 11110 10100 10010 10001',
    'S': '01111 10000 10000 01110 00001 00001 11110', 'T': '11111 00100 00100 00100 00100 00100 00100',
    'U': '10001 10001 10001 10001 10001 10001 01110', 'V': '10001 10001 10001 10001 10001 01010 00100',
    'W': '10001 10001 10001 10101 10101 11011 10001', 'X': '10001 10001 01010 00100 01010 10001 10001',
    'Y': '10001 10001 01010 00100 00100 00100 00100', 'Z': '11111 00001 00010 00100 01000 10000 11111',
    '0': '01110 10001 10011 10101 11001 10001 01110', '1': '00100 01100 00100 00100 00100 00100 01110',
    '2': '01110 10001 00001 00110 01000 10000 11111', '3': '11110 00001 00001 01110 00001 00001 11110',
    '4': '00010 00110 01010 10010 11111 00010 00010', '5': '11111 10000 11110 00001 00001 10001 01110',
    '6': '01110 10000 10000 11110 10001 10001 01110', '7': '11111 00001 00010 00100 01000 01000 01000',
    '8': '01110 10001 10001 01110 10001 10001 01110', '9': '01110 10001 10001 01111 00001 00001 01110',
    '/': '00001 00001 00010 00100 01000 10000 10000', ':': '00000 00100 00100 00000 00100 00100 00000',
    '.': '00000 00000 00000 00000 00000 00100 00100', ',': '00000 00000 00000 00000 00100 00100 01000',
    '!': '00100 00100 00100 00100 00100 00000 00100', '?': '01110 10001 00001 00110 00100 00000 00100',
    '-': '00000 00000 00000 01110 00000 00000 00000', '+': '00000 00100 00100 11111 00100 00100 00000',
    "'": '00100 00100 01000 00000 00000 00000 00000', ' ': '00000 00000 00000 00000 00000 00000 00000',
}
CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/:.,!?-+' "


def font():
    """White glyphs with a soft dark outline, 7x9 cells, 16 per row."""
    im = Image.new('RGBA', (7 * 16, 9 * 3)); px = im.load()
    for i, ch in enumerate(CHARS):
        ox, oy = i % 16 * 7 + 1, i // 16 * 9 + 1
        on = [(x, y) for y, r in enumerate(G[ch].split()) for x, b in enumerate(r) if b == '1']
        for x, y in on:
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    px[ox + x + dx, oy + y + dy] = (12, 14, 34, 255)
        for x, y in on:
            px[ox + x, oy + y] = (255, 255, 255, 255)
    im.save(OUT / 'font.png')


def word(text, k, top, bottom, edge):
    """Chunky lettering with snow settled on every upper edge."""
    w = len(text) * 6 * k + 4
    im = Image.new('RGBA', (w, 7 * k + 8)); px = im.load(); on = set()
    for i, ch in enumerate(text):
        for y, r in enumerate(G[ch].split()):
            for x, b in enumerate(r):
                if b == '1':
                    on |= {(2 + (i * 6 + x) * k + a, 5 + y * k + c) for a in range(k) for c in range(k)}
    for x, y in on:
        for dx in range(-2, 3):
            for dy in range(-2, 4):
                if 0 <= x + dx < w and 0 <= y + dy < im.height:
                    px[x + dx, y + dy] = edge + (255,)
    for x, y in on:
        t = (y - 5) / (7 * k)
        px[x, y] = tuple(round(a + (b - a) * t) for a, b in zip(top, bottom)) + (255,)
    for x, y in on:
        if (x, y - 1) not in on:
            depth = 1 + (1 if (x * 5) % 11 < 5 else 0) + (1 if (x * 3) % 13 < 3 else 0)
            for d in range(-2, depth):
                px[x, y + d] = (244, 249, 255, 255) if d < depth - 1 else (176, 200, 236, 255)
    return im


def logo():
    a = word('CHRISTMAS', 3, (255, 236, 170), (240, 160, 84), (42, 18, 38))
    b = word('ARASHI', 6, (242, 78, 88), (150, 24, 54), (30, 10, 30))
    im = Image.new('RGBA', (max(a.width, b.width), a.height + b.height - 4))
    im.alpha_composite(b, ((im.width - b.width) // 2, a.height - 4)); im.alpha_composite(a, ((im.width - a.width) // 2, 0))
    im.save(OUT / 'logo.png')


def buttons():
    im = Image.new('RGBA', (132, 44)); d = ImageDraw.Draw(im)
    for f, (fill, inner, rim, trim) in enumerate((((24, 28, 58), (32, 38, 74), (78, 92, 146), (150, 168, 214)),
                                                  ((128, 26, 48), (164, 38, 60), (240, 190, 116), (255, 232, 170)))):
        y = f * 22
        d.rounded_rectangle([0, y + 2, 131, y + 21], 4, fill=(10, 10, 26)); d.rounded_rectangle([0, y + 1, 131, y + 19], 4, fill=rim)
        d.rounded_rectangle([1, y + 2, 130, y + 18], 3, fill=fill); d.rectangle([4, y + 4, 127, y + 10], fill=inner)
        for x in range(3, 129):
            h = 1 + (1 if (x * 5) % 17 < 9 else 0) + (1 if x % 31 < 8 else 0)
            d.line([x, y, x, y + h], fill=(240, 246, 255)); d.point([x, y + h + 1], fill=(160, 182, 224))
        for x in (6, 125):
            d.polygon([(x - 2, y + 12), (x, y + 10), (x + 2, y + 12), (x, y + 14)], fill=trim)
    im.save(OUT / 'button.png')

    im = Image.new('RGBA', (200, 150)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 3, 199, 149], 7, fill=(8, 8, 22, 235)); d.rounded_rectangle([0, 2, 199, 146], 7, fill=(92, 104, 160, 255))
    d.rounded_rectangle([1, 3, 198, 145], 6, fill=(20, 23, 50, 246)); d.rounded_rectangle([5, 8, 194, 141], 4, outline=(52, 60, 108, 255))
    for x in range(4, 196):
        h = 3 + (1 if (x * 7) % 23 < 12 else 0) + (2 if x % 47 < 11 else 0)
        d.line([x, 0, x, h], fill=(240, 246, 255)); d.point([x, h + 1], fill=(160, 182, 224))
    im.save(OUT / 'panel.png')

    im = Image.new('RGBA', (48, 23)); d = ImageDraw.Draw(im)
    for f, (c, hi) in enumerate((((44, 50, 88), (70, 80, 130)), ((255, 206, 92), (255, 242, 180)))):
        o = f * 24
        pts = [(11.5, 0), (15, 7.5), (23, 8.5), (17, 14), (18.7, 22), (11.5, 18), (4.3, 22), (6, 14), (0, 8.5), (8, 7.5)]
        d.polygon([(o + x, y) for x, y in pts], fill=c); d.polygon([(o + 11.5, 3), (o + 13, 9), (o + 8, 14), (o + 9, 9)], fill=hi)
    im.save(OUT / 'star.png')


def touch():
    """Round translucent buttons: left, right, jump, sword, pause."""
    S, n = 4, 52
    sheet = Image.new('RGBA', (n * 5, n))
    for i in range(5):
        im = Image.new('RGBA', (n * S, n * S)); d = ImageDraw.Draw(im)
        def poly(pts): d.polygon([(x * S, y * S) for x, y in pts], fill=(255, 255, 255, 235))
        d.ellipse([S, S, (n - 1) * S, (n - 1) * S], fill=(214, 226, 255, 215)); d.ellipse([3 * S, 3 * S, (n - 3) * S, (n - 3) * S], fill=(26, 32, 66, 150))
        if i == 0: poly([(16, 26), (31, 14), (31, 38)])
        if i == 1: poly([(36, 26), (21, 14), (21, 38)])
        if i == 2: poly([(26, 12), (39, 27), (31, 27), (31, 39), (21, 39), (21, 27), (13, 27)])
        if i == 3:
            poly([(38, 11), (40, 15), (24, 32), (20, 28)]); poly([(15, 27), (18, 24), (28, 34), (25, 37)]); poly([(17, 32), (20, 35), (14, 41), (11, 38)])
        if i == 4: poly([(18, 16), (23, 16), (23, 36), (18, 36)]); poly([(29, 16), (34, 16), (34, 36), (29, 36)])
        small = im.resize((n, n), Image.BOX); a = small.getchannel('A').point(lambda v: v // 24 * 24)
        small.putalpha(a); sheet.paste(small, (i * n, 0))
    sheet.save(OUT / 'touch.png')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    font(); logo(); buttons(); touch()
