"""Level layouts in shorthand, expanded to the text maps in src/levels/maps.

Segments run left to right, separated by "|":
  12@13:...    12 tiles of ground whose surface is row 13 (~ after it: slippery ice)
  4            a pit 4 tiles wide           5^15   a pit with spikes on a floor at row 15
Items follow the colon, positioned by tiles from the segment's left edge:
  g5           stands on the ground at 5    *5+3   three rows above the ground    *2@8   at row 8
  =1@9x4       platform at row 9, 4 wide    %1@9x3 crumbling platform             #2@4x3y2  block 3x2
  S3>9         spinning blade on a rail    B3  iron bell that drops from the ceiling
  H0@11>8      raft moving right to 8       V1@6v11  raft moving down to row 11
  T4           ceiling 4 rows deep          i3, o3 hang from that ceiling
Run: python3 tools/levels/design.py
"""
import re
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / 'src/levels/maps'
LEVELS = {
    '01-village': (17, '''26@13:P3 l10 *14 *16 *18 | 3:*1@9 | 16@13:*4 g9 l13 | 6@11:*3 | 13@13:C2 =7@10x4 *8@9 *9@9 | 3 | 18@13:g6 *9 c12 g15 | 5@11 | 6@9:*2 *3 | 11@13:l5 =2@10x3 | 4:*1@9 *2@9
        | 17@13:C2 g8 =9@10x4 *10@9 *11@9 l15 | 4^15:=1@11x2 | 14@13:s10 *5 | 5@11:*2 | 14@13:g6 l10 | 17@13:#5@2x2y8 #10@2x2y8 *8@3 *8@6 l14 | 22@13:*3 *5 l8 X15'''),
    '02-snowfall': (17, '''20@13:P3 l8 *12 | 4^15:*1@9 | 10@12:g6 | 5:=1@10x3 *2@9 | 9@10:e6 *2 | 15@13:C2 #8@4x3 o9@5 *13 | 5^15:=1@10x3 | 14@13:g4 g10 =3@9x5 *4@8 *6@8 | 8:H0@12>7 *3@8 | 9@9:s6 *2 | 13@13:l3 c6 e10 | 7^15:=0@11x2 =4@9x2 *5@8
        | 12@11:C2 g8 | 7:%0@11x3 %4@10x3 *5@9 | 18@13:#6@3x3 o7@4 g12 =11@9x4 *12@8 | 4@10 | 5@7:*2 e3 | 9@13:^3 ^4 *7 | 14@13:C2 g7 g11 =6@9x4 *8@8 | 6^15:=2@10x2 *2@7 | 8@13:C2 | 6@6:*2 *4 | 16@13:S3>12 *8+3 | 21@13:l5 g9 X16'''),
    '03-river': (17, '''18@13:P3 l7 *11 | 16@13~:*3 g9 *13 | 8:H0@12>7 *4@8 | 12@13~:^6 *9 | 5 | 10@11~:s7 *3 | 14@13:C3 g9 l12 | 11:H0@12>10 *3@8 *8@8 | 9@12~:e6 | 6:%0@11x2 %3@10x3 *4@9 | 14@13~:^4 ^5 *8 g11 | 8:V3@6v12 *4@5
        | 10@8~:g6 *3 | 13@13:C3 c7 l10 | 13:H0@12>6 H7@9>12 *9@6 | 9@11~:e4 *7 | 7^15:=2@9x3 *3@8 | 18@13~:^5 g9 ^13 *15 | 6:%1@11x4 | 15@13:#4@2x2y8 #9@2x2y8 *7@2 *7@5 | 14@13~:S3>11 *7+3 | 22@13:C2 g8 l11 X17'''),
    '04-abandoned': (17, '''18@13:P3 l7 *11 | 12@13:n8 | 5@10:*2 | 14@13:^3 ^4 g8 =8@9x5 *9@8 *11@8 s12@8 | 4 | 16@13:C2 =4@10x3 =8@7x5 *9@6 *11@6 g10 e14 | 8^15:=0@10x2 %3@9x2 =6@10x2 *3@6 | 14@11:n6 c10 *12 | 6@8:*1 e4
        | 18@13:#0@13x1 l4 g8 ^12 ^13 *16 =10@9x4 | 7:V2@7v13 *3@4 | 14@13:C2 #5@4x3 o6@5 n11 | 5^15 | 8@11:s5 | 4@8:*1 *2 | 15@13:g4 n10 =5@9x4 *6@8 *7@8 c12 | 9:H0@12>8 *4@8 | 14@13:C3 e8 =6@9x4 g8@8 *7@8 | 4 | 7@13:C2 | 5@5:*2 | 17@13:T5 B4 B8 B12 *6 *10 | 22@13:g6 l9 X17'''),
    '05-cavern': (17, '''16@13:P3 T3 l7 *11 | 14@13:T4 i5 i9 *11 g8 | 5:T3 *2@9 | 12@12:T4 i4 i7 w8@8 | 10@10:T2 *4 e7 | 6^15:T2 =2@9x2 *2@8 | 15@13:T4 C2 i6 i8 i10 *12 | 9:T3 H0@12>8 i3 i6 *4@8 | 12@11:T3 g6 c9 | 8:T2 %0@11x2 %3@9x2 %6@8x2 *6@7
        | 10@7:T1 *3 s7 | 16@13:T3 C3 i7 i9 ^11 *13 w8@7 | 8:T2 V2@6v12 *3@4 | 12@8~:T3 i4 i7 g8 | 10^15:T3 =1@10x2 =5@11x2 =8@9x2 i5 *6@7 | 14@12:T4 C2 e8 i6 i11 *9 | 7:T3 %1@12x2 %4@11x2 | 18@13:T5 g5 w9@9 i7 i11 i12 *14 | 15@13:T3 B5 B10 *8 | 8@13:T1 C3 | 6@6:T1 *3 | 10@13:T3 i5 | 20@13:T3 l5 X15'''),
    '06-mountains': (44, '''18@40:P3 l7 *11 | 4 | 10@38:g6 *2 | 5:=1@36x3 *2@35 | 9@34:e6 | 12@31:C2 =7@28x3 *8@27 | 6@25:*2 g4 | 7:V2@19v25 *3@17 | 10@19:s7 *3 | 8:%0@18x2 %3@17x2 %6@16x2 *3@13 | 12@15:C2 g8 | 10:H0@14>9 *5@10 | 8@13~:w5@9 *2 | 6^17:=2@11x2
        | 12@13:e8 c4 | 16@20:l3 C5 =9@17x4 *10@16 g11 | 9:%1@19x2 %4@18x2 %7@17x2 *4@14 | 9@16~:n5 | 6:=1@13x2 =4@10x2 *4@9 | 10@9:C2 w6@5 | 9:H0@9>8 *4@5 | 8@8:s5 *2 | 7:=1@12x2 =4@15x2 *4@14 | 8@17:C2 | 6@9:*2 *4 | 13@17:S2>9 *6+3 | 24@17:g6 l9 X18'''),
    '07-shadow': (17, '''18@13:P3 l7 *11 | 5^15 | 13@13:n7 *10 | 5@10:e3 | 14@13:#4@4x3 o5@5 ^9 ^10 *12 | 6:%0@11x2 %3@10x2 *3@7 | 16@12:C2 l4 g9 w12@7 =6@8x4 *7@7 | 8^15:H0@11>7 *4@7 | 13@13:b8 *4 | 4@9:*1 | 15@13:l2 f6 f9 *7 e12 | 7:V2@7v12 *3@4
        | 10@9:n5 *8 | 16@13:C3 #7@3x3 o8@4 w12@7 g11 c14 | 9^15:=1@10x2 %4@8x2 =7@10x2 *4@7 | 14@13:b7 f12 *10 =4@8x4 e5@7 | 5 | 8@10:s5 *2 | 18@13:C2 l4 n9 g14 #6@4x3 o7@5 *12 | 6^15:%0@10x2 %4@10x2 *2@7 | 8@13:C2 | 7@5:*3 | 14@13:S2>11 *7+3 | 20@13:w5@8 l8 X15'''),
    '08-fortress': (17, '''18@13:P3 l7 *11 n15 | 5@10:*2 | 6^15:=2@8x2 *2@7 | 16@13:T4 f4 f7 *5 n11 o13 | 8:T3 H0@12>7 o4 *4@6 | 12@11:T3 C2 b8 | 8:T2 %0@10x2 %3@8x2 %6@7x2 *6@6 | 10@6:e3 s7 *5 | 18@13:l3 g6 n10 ^13 ^14 *16 =8@9x4 *9@8 | 7:V1@6v12 *2@4
        | 14@8:C2 f6 f8 *7 n11 | 9^15:H0@10>8 *4@6 | 15@13:T4 C2 o5 o9 f7 *12 g13 | 6:T3 %1@11x2 %4@9x2 | 10@9:T2 b6 *3 | 16@13:T5 f3 f5 f7 n11 c14 w9@8 | 10:T3 H0@12>9 o3 o7 *5@7 | 14@12:C2 l4 b9 e12 | 5@9:*2 | 17@13:T5 C1 B5 B9 B13 *7 *11 | 14@13:T2 #4@2x2y8 #9@2x2y8 *7@4 *7@6 | 21@13:n5 l8 X16'''),
    '09-dark': (17, '''18@13:P3 l7 *11 | 6^15:%0@11x2 %4@11x2 *2@8 | 13@12:b8 *3 | 9:V1@7v12 V6@5v11 *4@4 | 12@8:e4 n8 *10 | 14@13:C2 w6@8 w10@7 ^8 ^9 *12 | 10^15:H0@11>4 H5@8>9 *7@5 | 15@13:T4 o4 f6 o8 f10 *7 n13 | 7:T2 %0@11x2 %3@9x2 %5@7x2 *5@6 | 10@6:s6 *3 g8
        | 16@13:C2 l4 b9 w12@8 *14 =5@9x3 *6@8 | 8^15:=0@10x2 %3@8x2 =6@10x2 *3@5 | 14@11~:n6 ^9 g12 *10 | 11:H0@10>10 *3@6 *8@6 | 12@10:C2 b7 e10 | 9:%0@9x2 %3@11x2 %6@9x2 *3@7 | 16@13:T4 f3 o5 f7 o9 f11 *8 c14 | 6:T3 V2@6v12 *3@5 | 18@12:C2 n6 b11 w9@6 s15 *4 | 8@13:C2 | 6@5:e4 *2 | 17@13:T4 B4 S6>13 *9+3 | 22@13:l7 X16'''),
    '10-battle': (17, '''18@13:P3 l7 *11 | 5^15:%1@11x3 | 14@12:n5 e10 *7 | 8:H0@11>7 *4@7 | 14@13:T4 o4 f7 o10 *8 b12 | 6:%0@11x2 %3@9x3 *4@8 | 14@13:C5 l3 *8 *10 | 3@13:T9 | 46@13:C2 =8@9x6 *10@8 =32@9x6 *34@8 K30 X23 | 3@13:T13'''),
}


def build(height, text):
    segments = [s.strip() for s in text.split('|')]; widths = [int(re.match(r'\d+', s)[0]) for s in segments]
    grid = [['.'] * sum(widths) for _ in range(height)]; x0 = 0
    def put(ch, x, y):
        assert grid[y][x] == '.', f'{ch} at {x},{y} overlaps {grid[y][x]}'; grid[y][x] = ch
    for seg, width in zip(segments, widths):
        head, _, items = seg.partition(':'); m = re.match(r'\d+(?:@(\d+)(~)?|\^(\d+))?', head); top = int(m[1] or m[3] or height); items = items.split(); ceiling = 0
        for it in items:
            if it[0] == 'T':
                ceiling = int(it[1:])
                for y in range(ceiling):
                    for x in range(width): grid[y][x0 + x] = '#'
        for y in range(top, height):
            for x in range(width): grid[y][x0 + x] = '~' if m[2] and y == top else '#'
        if m[3]:
            for x in range(width): put('^', x0 + x, top - 1)
        for it in items:
            k = re.match(r'(.)(\d+)(?:@(\d+))?(?:\+(\d+))?(?:x(\d+))?(?:y(\d+))?(?:>(\d+))?(?:v(\d+))?$', it); ch, dx = it[0], int(it[1:] if ch_only(it) else k[2])
            if ch == 'T': continue
            x = x0 + dx; y = int(k[3]) if k[3] else ceiling if ch in 'ioB' else top - 1 - int(k[4] or 0)
            if ch in '=%#':
                for yy in range(int(k[6] or 1)):
                    for xx in range(int(k[5] or 1)):
                        if grid[y + yy][x + xx] != '#': put(ch, x + xx, y + yy)
            else: put(ch, x, y)
            if ch == 'H': put('h', x0 + int(k[7]), y)
            if ch == 'V': put('v', x, int(k[8]))
            if ch == 'S': put(')', x0 + int(k[7]), y)
        x0 += width
    return '\n'.join(''.join(r) for r in grid) + '\n'


def ch_only(it): return it[1:].isdigit()


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (height, text) in LEVELS.items():
        try: out = build(height, text)
        except AssertionError as e: raise SystemExit(f'{name}: {e}')
        (OUT / f'{name}.txt').write_text(out); print(name, len(out.split('\n')[0]), 'x', height, 'gifts', out.count('*') + out.count('c'))
