"""Synthesises every sound effect and both music tracks in public/assets/audio.

Music is newly arranged from public domain tunes:
  music-village  "Shchedryk" (Mykola Leontovych, 1916), the Carol of the Bells melody
  music-menu     "God Rest Ye Merry, Gentlemen" (traditional)
  music-frost    "In the Bleak Midwinter" (Gustav Holst, 1906)
  music-dark     "Coventry Carol" (traditional, 16th century)
  music-boss     an original battle theme built on the "Shchedryk" figure
  music-ending   "Joy to the World" (after Handel, arr. Lowell Mason, 1848)
Needs numpy and ffmpeg. Run: python3 tools/generate_audio.py
"""
import subprocess
import tempfile
import wave
from pathlib import Path

import numpy as np

OUT = Path(__file__).parent.parent / 'public/assets/audio'
SR = 44100
rng = np.random.default_rng(25)
NOTE = {n: i for i, n in enumerate(('C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'))}


def freq(name):
    return 440 * 2 ** ((NOTE[name[:-1]] + 12 * (int(name[-1]) + 1) - 69) / 12)


def T(sec): return np.arange(int(sec * SR)) / SR
def env(t, attack, decay): return np.minimum(1, t / max(attack, 1e-4)) * np.exp(-t / decay)
def sweep(t, a, b, curve=1.0): return np.sin(2 * np.pi * np.cumsum(a + (b - a) * (t / t[-1]) ** curve) / SR)


def noise(sec, low, high):
    """Band-limited noise."""
    n = int(sec * SR); f = np.fft.rfft(rng.standard_normal(n)); hz = np.fft.rfftfreq(n, 1 / SR)
    f *= 1 / (1 + (low / np.maximum(hz, 1)) ** 4) / (1 + (hz / high) ** 4)
    x = np.fft.irfft(f, n); return x / np.abs(x).max()


def bell(f, sec=1.6, bright=1.0):
    t = T(sec)
    parts = ((1, 1, .9), (2, .5, .55), (3, .28 * bright, .35), (4.2, .2 * bright, .2), (5.4, .12 * bright, .13))
    return sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / (d * sec / 1.6)) for r, a, d in parts) * np.minimum(1, t / .003)


def pluck(f, sec=.7):
    t = T(sec)
    return sum(np.sin(2 * np.pi * f * k * t) / k ** 1.3 * np.exp(-t * (3 + k * 2.2)) for k in range(1, 9)) * np.minimum(1, t / .004)


def pad(f, sec):
    t = T(sec); x = sum(np.sin(2 * np.pi * f * d * k * t + d) / k ** 1.8 for d in (.997, 1, 1.004) for k in (1, 2, 3, 4))
    return x / 3 * np.minimum(1, t / .35) * np.minimum(1, (sec - t) / .35)


def drum(low=62, sec=.7, snap=.25):
    t = T(sec); x = sweep(t, low * 2.2, low, .25) * np.exp(-t / .2)
    n = noise(sec, 200, 2400) * np.exp(-t / .03); return x + snap * n


def shaker(): t = T(.09); return noise(.09, 5000, 12000) * np.exp(-t / .02)


def add(buf, x, at, gain=1.0):
    """Mix in, wrapping past the end so the music loops without a seam."""
    i = int(at * SR) % len(buf); idx = (i + np.arange(len(x))) % len(buf); np.add.at(buf, idx, x * gain)


def room(x, wet=.28, loop=False):
    out = x.copy()
    for d, g in ((.031, .5), (.047, .42), (.073, .36), (.109, .3), (.167, .22), (.241, .15)):
        k = int(d * SR); y = np.roll(x, k)
        if not loop: y[:k] = 0
        out += y * g * wet
    return out


def save(name, x, peak=.8):
    x = x / np.abs(x).max() * peak
    with tempfile.TemporaryDirectory() as tmp:
        p = f'{tmp}/a.wav'
        with wave.open(p, 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', p, '-c:a', 'libmp3lame', '-b:a', '96k',
                        str(OUT / f'{name}.mp3')], check=True)


def effects():
    t = T(.16); save('jump', sweep(t, 230, 520, .7) * env(t, .005, .06) + .25 * noise(.16, 500, 3000) * env(t, .01, .04), .4)
    t = T(.22); save('doubleJump', sweep(t, 330, 880, .8) * env(t, .005, .08) + .5 * noise(.22, 900, 5000) * env(t, .03, .06), .42)
    t = T(.12); save('land', noise(.12, 80, 900) * env(t, .002, .03) + .6 * sweep(t, 130, 60) * env(t, .002, .04), .4)
    t = T(.2); save('slash', noise(.2, 1800, 8000) * np.sin(np.pi * np.minimum(1, t / .15)) ** 2 + .2 * sweep(t, 1500, 500) * env(t, .02, .05), .5)
    t = T(.3); save('hit', noise(.3, 300, 5000) * env(t, .001, .03) + .9 * sweep(t, 260, 70, .4) * env(t, .001, .08) + .3 * np.sin(2 * np.pi * 2350 * t) * env(t, .001, .07), .75)
    t = T(.5); save('enemyDown', noise(.5, 200, 3500) * env(t, .002, .1) + .8 * sweep(t, 420, 60, .5) * env(t, .002, .16), .7)
    x = np.zeros(int(.35 * SR)); add(x, bell(freq('D6'), .25), 0); add(x, bell(freq('G#6'), .25), .06); save('notice', x, .3)
    t = T(.25); save('enemySwing', noise(.25, 700, 4200) * np.sin(np.pi * t / .25) ** 2, .45)
    t = T(.2); save('throw', noise(.2, 500, 2600) * np.sin(np.pi * t / .2) ** 2 + .3 * sweep(t, 300, 620) * env(t, .02, .06), .42)
    t = T(.22); save('snowburst', noise(.22, 900, 6500) * env(t, .001, .05), .45)
    t = T(.4); save('hurt', np.sign(sweep(t, 420, 110, .6)) * .4 * env(t, .002, .1) + noise(.4, 150, 1800) * env(t, .001, .06), .6)
    x = np.zeros(int(1.5 * SR))
    for i, n in enumerate(('D5', 'A#4', 'G4', 'D4')): add(x, bell(freq(n), .9), i * .16, .8)
    add(x, drum(48), .5); save('died', room(x), .6)
    x = np.zeros(int(.7 * SR)); add(x, bell(freq('B5'), .4), 0, .7); add(x, bell(freq('E6'), .6), .07); save('gift', x, .42)
    x = np.zeros(int(2 * SR))
    for i, n in enumerate(('G4', 'B4', 'D5', 'G5', 'B5')): add(x, bell(freq(n), 1.2), i * .09, .7)
    save('checkpoint', room(x), .55)
    x = np.zeros(int(.4 * SR))
    for at in (0, .05, .13, .2): tt = T(.06); add(x, noise(.06, 2500, 9000) * np.exp(-tt / .008), at, rng.uniform(.5, 1))
    save('crack', x, .45)
    x = np.zeros(int(.7 * SR)); add(x, noise(.3, 2000, 9000) * env(T(.3), .001, .06), 0)
    for i in range(7): add(x, bell(rng.uniform(2200, 5200), .25), i * .025, .25)
    save('shatter', x, .5)
    x = np.zeros(int(3.4 * SR))
    for at, n, g in ((0, 'G4', 1), (.15, 'B4', 1), (.3, 'D5', 1), (.45, 'G5', 1.1), (.8, 'E5', .9), (.95, 'G5', .9), (1.1, 'B5', 1.2), (1.1, 'G4', .7), (1.1, 'D5', .7)):
        add(x, bell(freq(n), 1.8), at, g)
    save('victory', room(x), .7)
    x = np.zeros(int(.12 * SR)); add(x, pluck(freq('E5'), .1), 0); save('uiMove', x, .25)
    x = np.zeros(int(.35 * SR)); add(x, bell(freq('E5'), .3), 0); add(x, bell(freq('B5'), .3), .05); save('uiSelect', x, .4)


def level_music():
    """40 bars of the four-note bell figure in G minor, 3/4, 168 bpm, building and thinning."""
    beat = 60 / 168; bar = 3 * beat; bars = 40; buf = np.zeros(int(bars * bar * SR))
    figure = lambda a, b, c: ((0, a), (1, b), (1.5, a), (2, c))
    low, high = figure('A#4', 'A4', 'G4'), figure('D5', 'C5', 'A#4')
    roots = ('G2', 'F2', 'D#2', 'D2')
    chords = (('G3', 'A#3', 'D4'), ('F3', 'A3', 'D4'), ('D#3', 'G3', 'A#3'), ('D3', 'G3', 'A#3'))
    for b in range(bars):
        s, at, k = b // 8, b * bar, b % 4
        # The ostinato runs throughout; it moves up in the middle sections.
        for o, n in (high if s in (2, 3) else low): add(buf, pluck(freq(n), .6), at + o * beat, .5)
        if s in (1, 3): 
            for o, n in low: add(buf, bell(freq(n) * 2, .9), at + o * beat, .2)
        if s == 2:
            line = (('G5', 'G5', 'F5', 'D#5'), ('F5', 'F5', 'D#5', 'D5'), ('D#5', 'D#5', 'D5', 'C5'), ('D5', 'D5', 'C5', 'A#4'))[k]
            for o, n in zip((0, 1, 1.5, 2), line): add(buf, bell(freq(n), 1.0), at + o * beat, .3)
        if s == 3 and k == 3:
            for i, n in enumerate(('D5', 'E5', 'F#5', 'G5', 'A5', 'A#5')): add(buf, bell(freq(n), .6), at + i * beat / 2, .3)
        if s > 0 or k == 0:
            for i in (0, 1, 2) if s in (2, 3) else (0,): add(buf, pluck(freq(roots[k]), 1.0), at + i * beat, .9)
        if b % 2 == 0 or s > 1:
            for n in chords[k]: add(buf, pad(freq(n), bar * 1.15), at, .085)
        if s in (1, 2, 3):
            add(buf, drum(56), at, .85)
            if s > 1: add(buf, drum(74, .4), at + 2 * beat, .45)
            if s == 3: add(buf, drum(74, .4), at + 2.5 * beat, .35)
            for i in range(6): add(buf, shaker(), at + i * beat / 2, .1 if i % 2 else .17)
        elif k == 0: add(buf, drum(48, 1.0, .1), at, .7)
    save('music-village', room(buf, .3, True), .62)


def menu_music():
    """A slow, sparse setting in E minor."""
    beat = 60 / 84
    tune = [(1, 'E4'), (1, 'E4'), (1, 'B4'), (1, 'B4'), (1, 'A4'), (1, 'G4'), (1, 'F#4'), (1, 'E4'), (1, 'D4'), (1, 'E4'), (1, 'F#4'), (1, 'G4'), (1, 'A4'), (3, 'B4')]
    end = [(1, 'B4'), (1, 'C5'), (1, 'A4'), (1, 'B4'), (1, 'C5'), (1, 'D5'), (1, 'E5'), (1, 'B4'), (1, 'A4'), (1, 'G4'), (1, 'E4'), (1, 'F#4'), (1, 'G4'), (2, 'A4'),
           (1, 'G4'), (1, 'A4'), (2, 'B4'), (1, 'C5'), (1, 'B4'), (1, 'B4'), (1, 'A4'), (1, 'G4'), (1, 'F#4'), (2, 'E4'), (.5, 'G4'), (.5, 'F#4'), (1, 'E4'), (2, 'A4'),
           (1, 'G4'), (1, 'A4'), (1, 'B4'), (1, 'C5'), (1, 'D5'), (1, 'E5'), (1, 'B4'), (1, 'A4'), (1, 'G4'), (1, 'F#4'), (3, 'E4')]
    notes = tune + tune + end; total = sum(d for d, _ in notes); total = int(np.ceil(total / 4) * 4) + 4
    buf = np.zeros(int(total * beat * SR)); at = 0
    for d, n in notes:
        add(buf, bell(freq(n), 2.4, .7), at * beat, .5); add(buf, pluck(freq(n) / 2, 1.2), at * beat, .2); at += d
    prog = (('E2', 'E3', 'G3', 'B3'), ('E2', 'E3', 'G3', 'B3'), ('C2', 'E3', 'G3', 'C4'), ('B1', 'D#3', 'F#3', 'B3'))
    for b in range(total // 4):
        c = prog[b % 4]; add(buf, pluck(freq(c[0]) * 2, 2.2), b * 4 * beat, .5)
        for n in c[1:]: add(buf, pad(freq(n), 4.4 * beat), b * 4 * beat, .07)
    add(buf, noise(total * beat, 200, 900) * (.6 + .4 * np.sin(2 * np.pi * 3 * np.arange(len(buf)) / len(buf))), 0, .035)
    save('music-menu', room(buf, .4, True), .5)


def more_effects():
    t = T(.3); x = noise(.3, 1800, 9000) * env(t, .001, .025) + sum(np.sin(2 * np.pi * f * t) * env(t, .001, d) for f, d in ((1870, .11), (2790, .08), (4130, .05))) * .5; save('block', x, .5)
    t = T(.24); save('star', noise(.24, 2500, 10000) * np.sin(np.pi * np.minimum(1, t / .2)) ** 2 * (.6 + .4 * np.sin(2 * np.pi * 42 * t)), .4)
    t = T(.45); x = noise(.45, 150, 2600) * env(t, .001, .06) + .7 * sweep(t, 240, 70, .5) * env(t, .001, .07)
    for at in (.05, .1, .17): k = T(.08); add(x, noise(.08, 600, 4000) * np.exp(-k / .015), at, .5)
    save('crate', x, .6)
    t = T(.8); save('vent', noise(.8, 900, 7000) * np.minimum(1, t / .05) * np.exp(-t / .4) + .3 * sweep(t, 90, 60) * env(t, .02, .3), .34)
    t = T(2.0); save('gust', noise(2.0, 180, 1100) * np.sin(np.pi * t / 2) ** 1.5, .45)
    t = T(.7); save('wisp', (sweep(t, 620, 1240, .5) + .6 * sweep(t, 930, 1850, .5)) * np.sin(np.pi * t / .7) ** 2 * (.7 + .3 * np.sin(2 * np.pi * 17 * t)) + .3 * noise(.7, 2000, 8000) * np.sin(np.pi * t / .7) ** 2, .3)
    t = T(1.7); g = np.cumsum(62 + 26 * np.sin(np.pi * t / 1.7) + 7 * noise(1.7, 1, 14)) / SR; x = np.tanh(3 * sum(np.sin(2 * np.pi * g * k) / k ** .8 for k in range(1, 9))) * (.7 + .3 * np.sin(2 * np.pi * 27 * t)) + .5 * noise(1.7, 120, 900); save('roar', room(x * np.minimum(1, t / .12) * np.minimum(1, (1.7 - t) / .5), .5), .7)
    t = T(.9); save('slam', sweep(t, 150, 34, .35) * env(t, .001, .25) * 1.3 + noise(.9, 60, 1400) * env(t, .001, .12), .85)
    t = T(1.0); x = noise(1.0, 80, 2200) * env(t, .001, .16) + sweep(t, 110, 38, .4) * env(t, .001, .22)
    for i in range(9): k = T(.12); add(x, noise(.12, 300, 3000) * np.exp(-k / .03), .1 + i * .07, rng.uniform(.15, .45))
    save('crash', x, .8)


def ambience():
    n = 12; k = np.arange(n * SR) / SR; loop = lambda c, p=0: .5 + .5 * np.sin(2 * np.pi * c * k / n + p)
    save('amb-wind', noise(n, 140, 620) * (.35 + .65 * loop(2)) + .5 * noise(n, 500, 1500) * loop(3, 1.3) ** 2 + .16 * noise(n, 1500, 3200) * loop(5, 2) ** 3, .5)
    x = noise(n, 40, 220) * (.6 + .4 * loop(1)) * .8
    for _ in range(11): add(x, bell(rng.uniform(900, 2300), .5) * .5, rng.uniform(0, n), rng.uniform(.12, .5))
    save('amb-cave', room(x, .9, True), .45)
    x = noise(n, 60, 420) * (.6 + .4 * loop(2)) * .5 + .14 * noise(n, 800, 3000) * (.5 + .5 * loop(7))
    for _ in range(80): m = rng.uniform(.01, .05); t = T(m); add(x, noise(m, 900, 7000) * np.exp(-t / (m / 4)), rng.uniform(0, n), rng.uniform(.1, .7))
    save('amb-fire', x, .4)


def tune(buf, notes, beat, voice, gain, start=0, shift=1.0):
    at = start
    for d, n in notes:
        if n: add(buf, voice(freq(n) * shift, d * beat), at * beat, gain)
        at += d
    return at


def frost_music():
    """Slow and glassy, in F major."""
    beat = 60 / 76; A = [(1.5, 'A4'), (.5, 'A#4'), (1, 'C5'), (1, 'A4'), (2, 'G4'), (2, 'F4'), (1.5, 'G4'), (.5, 'A4'), (1, 'G4'), (1, 'D4'), (4, 'G4')]; A2 = A[:6] + [(1.5, 'G4'), (.5, 'A4'), (1, 'G4'), (1, 'F4'), (4, 'F4')]
    B = [(1.5, 'A#4'), (.5, 'A4'), (1, 'A#4'), (1, 'C5'), (1, 'D5'), (1, 'D5'), (2, 'A4'), (1, 'C5'), (1, 'A4'), (1, 'G4'), (1, 'F4'), (4, 'E4')]; notes = A + A2 + B + A2; total = 72; buf = np.zeros(int(total * beat * SR))
    tune(buf, notes, beat, lambda f, d: bell(f * 2, max(1.6, d * 1.6), .5), .34); tune(buf, notes, beat, lambda f, d: pad(f, d * 1.3 + .4), .13)
    prog = (('F2', 'A3', 'C4', 'F4'), ('D2', 'A3', 'D4', 'F4'), ('G2', 'A#3', 'D4', 'G4'), ('C2', 'G3', 'C4', 'E4'))
    for b in range(total // 4):
        c = prog[b % 4] if b % 8 != 7 else prog[0]; add(buf, pluck(freq(c[0]) * 2, 2.4), b * 4 * beat, .34)
        for n in c[1:]: add(buf, pad(freq(n), 4.5 * beat), b * 4 * beat, .06)
        for i, n in enumerate((c[1], c[2], c[3], c[2], c[1], c[2], c[3], c[2])): add(buf, pluck(freq(n) * 2, .8), (b * 4 + i / 2) * beat, .1)
        if b > 7: add(buf, drum(46, 1.0, .05), b * 4 * beat, .35)
    save('music-frost', room(buf, .5, True), .5)


def dark_music():
    """The Coventry Carol over a low drone, in G minor."""
    beat = 60 / 92; A = [(1, 'G4'), (1, 'G4'), (1, 'F#4'), (2, 'G4'), (1, 'A#4'), (2, 'A4'), (1, 'G4'), (3, 'F#4'), (1, 'G4'), (1, 'A4'), (1, 'A#4'), (1, 'C5'), (2, 'A4'), (3, 'G4'), (3, None)]; B = [(1, 'D5'), (1, 'C5'), (1, 'A#4'), (1, 'A4'), (1, 'A#4'), (1, 'C5'), (2, 'A#4'), (1, 'A4'), (3, 'G4'), (1, 'G4'), (1, 'A#4'), (1, 'A4'), (2, 'F4'), (1, 'G4'), (3, 'D4'), (3, None)]
    total = 96; buf = np.zeros(int(total * beat * SR)); at = tune(buf, A, beat, lambda f, d: pad(f, d * 1.25 + .3), .2); at = 24; tune(buf, B, beat, lambda f, d: bell(f, max(1.4, d), .6), .32, 24); tune(buf, A, beat, lambda f, d: bell(f, max(1.4, d), .5), .3, 48); tune(buf, A, beat, lambda f, d: pad(f / 2, d * 1.25 + .3), .2, 48); tune(buf, B, beat, lambda f, d: pad(f, d * 1.25 + .3), .17, 72)
    roots = ('G2', 'G2', 'D#2', 'D2', 'C2', 'D2', 'G2', 'G2')
    for b in range(total // 3):
        r = freq(roots[b % 8]); add(buf, pad(r, 3.6 * beat), b * 3 * beat, .3); add(buf, pad(r * 1.5, 3.6 * beat), b * 3 * beat, .1); add(buf, drum(44, .9, .12), b * 3 * beat, .6); add(buf, drum(58, .5, .1), (b * 3 + 2) * beat, .3)
        if b >= 8:
            for i in range(6): add(buf, pluck(r * (2 if i % 2 else 4), .35), (b * 3 + i / 2) * beat, .13)
    save('music-dark', room(buf, .5, True), .55)


def boss_music():
    """Driving strings, war drums and the four-note bell figure pushed hard."""
    beat = 60 / 148; bars = 32; buf = np.zeros(int(bars * 4 * beat * SR)); roots = ('G2', 'G2', 'D#2', 'F2', 'G2', 'G2', 'C2', 'D2')
    for b in range(bars):
        s, at, r = b // 8, b * 4, freq(roots[b % 8])
        for i in range(8): add(buf, pluck(r * (2 if i in (3, 6) else 1), .4), (at + i / 2) * beat, .7); add(buf, np.tanh(2.4 * pluck(r * 2, .22)), (at + i / 2) * beat, .22)
        for o, g in ((0, 1.1), (1.5, .8), (2.5, .9), (3.5, .5)): add(buf, drum(50, .6, .3), (at + o) * beat, g)
        for o in (1, 3): add(buf, noise(.18, 700, 6000) * np.exp(-T(.18) / .05), (at + o) * beat, .42)
        for i in range(8): add(buf, shaker(), (at + i / 2) * beat, .15)
        fig = ('A#4', 'A4', 'A#4', 'G4') if b % 2 == 0 else ('A#4', 'C5', 'D5', 'A4')
        if s in (0, 1, 3):
            for rep in (0, 2):
                for o, n in zip((0, .5, .75, 1), fig): add(buf, pluck(freq(n) * (2 if s == 3 else 1), .4), (at + rep + o) * beat, .42)
        if s in (1, 3): 
            for o, n in zip((0, 1.5, 2, 3), (('G5', 'F5', 'D#5', 'D5'), ('D5', 'C5', 'A#4', 'C5'), ('D#5', 'D5', 'C5', 'A#4'), ('F5', 'D#5', 'D5', 'C5'))[b % 4]): add(buf, np.tanh(1.8 * pad(freq(n), 1.6 * beat)), (at + o) * beat, .24)
        if s == 2:
            for n in ('G3', 'A#3', 'D4', 'G4') if b % 2 == 0 else ('F#3', 'A3', 'D4', 'F#4'): add(buf, pad(freq(n), 4.4 * beat), at * beat, .16)
            add(buf, bell(freq(('G4', 'D5', 'A#4', 'F#4')[b % 4]), 2.4), at * beat, .5)
    save('music-boss', room(buf, .22, True), .68)


def ending_music():
    beat = 60 / 104; v = [(2, 'D5'), (1.5, 'C#5'), (.5, 'B4'), (3, 'A4'), (1, 'G4'), (2, 'F#4'), (2, 'E4'), (3, 'D4'), (1, 'A4'), (3, 'B4'), (1, 'B4'), (3, 'C#5'), (1, 'C#5'), (3, 'D5'), (1, 'D5')]
    w = [(1, 'D5'), (1, 'C#5'), (1, 'B4'), (1, 'A4'), (1.5, 'A4'), (.5, 'G4'), (1, 'F#4'), (1, 'D5')] * 2 + [(1, 'D5')] + [(1, 'F#4')] * 3 + [(.5, 'F#4'), (.5, 'G4'), (3, 'A4'), (.5, 'G4'), (.5, 'F#4'), (1, 'E4'), (1, 'E4'), (1, 'E4'), (.5, 'E4'), (.5, 'F#4'), (3, 'G4'), (.5, 'F#4'), (.5, 'E4'), (1, 'D4'), (2, 'D5'), (1, 'B4'), (1.5, 'A4'), (.5, 'G4'), (1, 'F#4'), (1, 'G4'), (2, 'F#4'), (2, 'E4'), (4, 'D4')]
    notes = v + w; total = int(np.ceil(sum(d for d, _ in notes) / 4) * 4); buf = np.zeros(int(total * beat * SR)); tune(buf, notes, beat, lambda f, d: bell(f * 2, max(1.2, d * 1.2), .7), .32); tune(buf, notes, beat, lambda f, d: pad(f, d * 1.1 + .25), .2)
    for b in range(total // 4):
        r = ('D2', 'A2', 'G2', 'D2')[b % 4]; c = dict(D2=('D3', 'F#3', 'A3'), A2=('C#3', 'E3', 'A3'), G2=('D3', 'G3', 'B3'))[r]
        for i in (0, 2): add(buf, pluck(freq(r) * 2, 1.2), (b * 4 + i) * beat, .5)
        for n in c: add(buf, pad(freq(n), 4.4 * beat), b * 4 * beat, .08)
        for i in range(8): add(buf, shaker(), (b * 4 + i / 2) * beat, .12); add(buf, bell(freq('D7') * (1 if i % 2 else .75), .3), (b * 4 + i / 2) * beat, .03)
        add(buf, drum(56, .7, .15), b * 4 * beat, .5)
    save('music-ending', room(buf, .4, True), .58)


def powers():
    """Sounds of the newer moves: air, steel, ice and a low thump under each so they feel strong."""
    ring = lambda f, sec, g=1: g * sum(np.sin(2 * np.pi * f * r * T(sec)) * np.exp(-T(sec) * d) for r, d in ((1, 5), (2.76, 8), (5.4, 13), (8.9, 20)))
    t = T(.34); save('dash', noise(.34, 500, 7000) * np.sin(np.pi * np.minimum(1, t / .3) ** .55) ** 2 + .7 * sweep(t, 190, 55, .5) * env(t, .003, .07) + .2 * sweep(t, 900, 2600) * env(t, .02, .06), .6)
    t = T(.16); save('wallGrab', noise(.16, 900, 5200) * env(t, .002, .035) + .5 * sweep(t, 160, 90) * env(t, .001, .03), .4)
    t = T(.24); save('wallJump', noise(.24, 400, 3600) * env(t, .002, .05) + .6 * sweep(t, 180, 460, .7) * env(t, .004, .07), .5)
    x = np.zeros(int(1.1 * SR)); t = T(.5); add(x, noise(.5, 1500, 11000) * env(t, .001, .07), 0, 1.0); add(x, sweep(t, 230, 42, .5) * env(t, .001, .15), .015, 1.5); add(x, ring(1980, .9), .01, .5); add(x, ring(2960, .7), .03, .3); save('execute', room(x, .35), .85)
    x = np.zeros(int(.8 * SR)); t = T(.4); add(x, noise(.4, 2200, 9000) * env(t, .001, .05), 0); add(x, sweep(t, 180, 48, .5) * env(t, .001, .12), .01, 1.3); add(x, ring(1480, .6), .02, .35); save('silent', room(x, .3), .75)
    x = np.zeros(int(1.3 * SR)); t = T(.9); add(x, noise(.9, 300, 3800) * np.sin(np.pi * t / .9) ** 3, 0, .8)
    for i, n in enumerate(('B5', 'G5', 'E5', 'B4')): add(x, bell(freq(n), .8), .05 + i * .07, .32)
    save('cloak', room(x, .5), .5)
    x = np.zeros(int(2.4 * SR)); t = T(2); add(x, noise(2, 200, 6000) * np.minimum(1, t / .05) * np.exp(-t / .6), 0, 1.0); add(x, sweep(T(1), 150, 32, .6) * env(T(1), .002, .3), 0, 1.6)
    for i in range(16): add(x, bell(rng.uniform(1800, 5600), .5), .04 + i * .045, .2)
    save('storm', room(x, .5), .85)
    x = np.zeros(int(.8 * SR)); add(x, drum(44, .6, .8), 0, 1.4); add(x, ring(310, .7), 0, .4); add(x, noise(.4, 1200, 7000) * env(T(.4), .001, .07), .01, .4); save('crush', x, .7)


def job(i):
    """Each piece has its own noise seed, so pieces can be made in parallel and still repeat exactly."""
    global rng
    rng = np.random.default_rng(25 + i); JOBS[i]()


JOBS = (effects, more_effects, ambience, level_music, menu_music, frost_music, dark_music, boss_music, ending_music, powers)

if __name__ == '__main__':
    from multiprocessing import Pool
    OUT.mkdir(parents=True, exist_ok=True)
    with Pool(5) as pool: pool.map(job, range(len(JOBS)), chunksize=1)
