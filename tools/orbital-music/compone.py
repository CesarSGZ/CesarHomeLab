"""The music of Aniquilación Planetaria, written and recorded here: nothing in it comes from a sample or from anybody else.

    py tools/orbital-music/compone.py [track...]      (needs numpy, scipy, numba and ffmpeg)

Each track lasts 40 bars and has three layers that fit on top of each other: calma (strings, piano, harp, a tune),
alerta (strings that push, low drums) and guerra (big drums, brass, choir). The game mixes them with what is going on.
Every file is the whole loop plus TAIL seconds of the room fading away: the game starts the next turn on top of it.
"""
import subprocess, sys, tempfile, os, json
import numpy as np
from numba import njit
from scipy.signal import fftconvolve, butter, sosfilt, lfilter
import soundfile as sf

SR, TAIL = 48000, 4.0
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'deriva', 'music')
NOTE = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)


def midi(s):
    n, i = NOTE[s[0]], 1
    while s[i] in '#b':
        n += 1 if s[i] == '#' else -1
        i += 1
    return n + 12 * (int(s[i:]) + 1)


def chord(s):
    minor = s.endswith('m')
    r = midi((s[:-1] if minor else s) + '0') % 12
    return r, [r, (r + (3 if minor else 4)) % 12, (r + 7) % 12]


# bpm, chords of A and B, tune of A and B (note:beats), the push of the strings (16 per bar) and the drums.
TRACKS = {
    'menu': dict(bpm=76, A='Dm Bb F C Dm Gm Bb A', B='Bb C Dm Dm Bb C F A',
        a='D4:2 A4:2|Bb4:1.5 A4:.5 F4:2|C5:2 A4:1 C5:1|G4:4|D4:2 A4:2|D5:1.5 C5:.5 Bb4:2|F4:1 Bb4:1 D5:2|C#5:3 A4:1',
        b='D5:2 F5:2|E5:1.5 D5:.5 C5:2|D5:3 A4:1|F4:1 A4:1 D5:2|Bb5:2 A5:1 F5:1|G5:2 E5:2|F5:1.5 E5:.5 C5:2|E5:2 C#5:2',
        push='0..0..2.0..0..1.', big='X.....x.X...x...', small='....o.......o.oo'),
    'verde': dict(bpm=98, A='D C G D Bm G Em A', B='Bb C D D Bb C G A',
        a='D4:1 A4:2 F#4:1|G4:1.5 E4:.5 G4:2|B4:2 D5:1 B4:1|A4:4|B4:1 D5:2 C#5:1|B4:1.5 A4:.5 G4:2|E4:1 G4:1 B4:2|A4:3 C#5:1',
        b='D5:2 F5:2|E5:1.5 D5:.5 C5:2|D5:3 A4:1|F#5:4|F5:2 D5:2|G5:1.5 F5:.5 E5:2|D5:2 B4:2|C#5:2 E5:2',
        push='0.120.120.120.2.', big='X..x..x.X..x..xx', small='..o...o...o.o.oo'),
    'frio': dict(bpm=88, A='Em C G D Em C Am B', B='C D Em G C D B B',
        a='B4:4|G4:2 E5:2|D5:4|A4:2 F#4:2|G4:2 B4:2|E5:3 D5:1|C5:2 E5:2|D#5:4',
        b='E5:2 G5:2|F#5:1.5 E5:.5 D5:2|E5:3 B4:1|D5:2 B4:2|E5:2 C5:2|F#5:2 A5:2|F#5:4|D#5:2 B4:2',
        push='0.2.1.2.0.2.1.2.', big='X.......X..x....', small='....o..o....o...'),
    'fuego': dict(bpm=104, A='Cm Cm Db Cm Ab Fm Db G', B='Ab Bb Cm Cm Ab Db G G',
        a='C4:1.5 Eb4:.5 G4:2|F4:1 Eb4:1 C4:2|Db4:1.5 F4:.5 Ab4:2|G4:4|Ab4:1.5 G4:.5 Eb4:2|F4:1 Ab4:1 C5:2|Db5:2 Ab4:1 F4:1|G4:2 B4:2',
        b='C5:2 Eb5:2|D5:1.5 C5:.5 Bb4:2|C5:3 G4:1|Eb5:2 C5:2|C5:2 Ab4:2|F5:2 Db5:2|D5:4|B4:2 D5:2',
        push='0.000.0.0.000.12', big='X..x..X.X.x...xx', small='o.oo..o.o.oo.ooo'),
    'oro': dict(bpm=94, A='D Eb D Cm Gm Eb Cm D', B='Eb F Gm Gm Eb Cm D D',
        a='A4:1.5 Bb4:.5 A4:2|G4:2 Bb4:2|A4:1 G4:.5 F#4:.5 D4:2|Eb4:2 G4:2|D5:2 Bb4:2|G4:1.5 Bb4:.5 Eb5:2|C5:1 D5:1 Eb5:2|D5:2 F#5:2',
        b='G5:2 Eb5:2|F5:1.5 Eb5:.5 C5:2|D5:3 Bb4:1|D5:2 G5:2|G5:2 Bb4:2|Eb5:2 C5:2|A4:2 D5:2|F#5:4',
        push='0..00.1.0..02.1.', big='X..x..X...x.x...', small='o.o..oo.o.o..ooo'),
}
FORM = 'IIIIAAAAAAAAaaaaaaaaBBBBBBBBAAAAAAAAOOOO'  # intro, tune, tune again, the lift, the tune at its biggest, way out


@njit(cache=True, fastmath=True)
def bowed(L, R, t0, n, freq, players, seed, amp, att, rel, lo, hi, det, vib, noise, pan, width, scoop):
    """Several players on one note: each with its own tuning, vibrato, entry and seat; the louder, the brighter."""
    np.random.seed(seed)
    s1l = s2l = s1r = s2r = 0.0
    m = n + int(rel * 5 * SR)
    m = min(m, len(L) - t0 - 1)
    if m <= 0:
        return
    bl = np.zeros(m); br = np.zeros(m)
    for p in range(players):
        dly = int(np.random.random() * 0.022 * SR); f0 = freq * 2 ** (np.random.normal(0, det) / 1200); ph = np.random.random(); vr = 5.2 + np.random.normal(0, 0.45); vp = np.random.random() * 6.283; a = 1 + np.random.normal(0, 0.12); wob = 0.0
        q = pan + (np.random.random() * 2 - 1) * width; gl = np.cos((q + 1) * 0.7854); gr = np.sin((q + 1) * 0.7854); inc = f0 / SR
        for i in range(dly, m):
            t = (i - dly) / SR
            if i % 32 == 0:
                wob += np.random.normal(0, 0.05) - wob * 0.02
                inc = f0 / SR * 2 ** ((vib * min(1.0, t * 1.6) * np.sin(6.283 * vr * t + vp) + wob * 5 - scoop * np.exp(-t * 28)) / 1200)
            ph += inc
            if ph >= 1: ph -= 1
            v = 2 * ph - 1
            if ph < inc: x = ph / inc; v -= x + x - x * x - 1
            elif ph > 1 - inc: x = (ph - 1) / inc; v -= x * x + x + x + 1
            v *= a * (1 + wob * 0.25); bl[i] += v * gl; br[i] += v * gr
    k = amp / np.sqrt(players); g = 0.0
    for i in range(m):
        t = i / SR; e = (1 - np.exp(-t / att * 2.2)) if i < n else (1 - np.exp(-(n / SR) / att * 2.2)) * np.exp(-(i - n) / SR / rel)
        cut = min(0.45, (lo + (hi - lo) * e * e) / SR); c = 1 - np.exp(-6.283 * cut); w = (np.random.random() * 2 - 1) * noise * (1 + 5 * np.exp(-t * 40))
        s1l += (bl[i] + w - s1l) * c; s2l += (s1l - s2l) * c; s1r += (br[i] + w - s1r) * c; s2r += (s1r - s2r) * c
        L[t0 + i] += s2l * e * k; R[t0 + i] += s2r * e * k


def peak(x, f, g, q):
    a = 10 ** (g / 40); w = 2 * np.pi * f / SR; al = np.sin(w) / 2 / q; c = np.cos(w); b0 = [1 + al * a, -2 * c, 1 - al * a]; a0 = [1 + al / a, -2 * c, 1 - al / a]
    return lfilter(np.array(b0) / a0[0], np.array(a0) / a0[0], x)


def cut(x, f, kind, o=2): return sosfilt(butter(o, f, kind, fs=SR, output='sos'), x)


class Hall:
    """A big room: a few first echoes and a tail whose highs die before its lows."""
    def __init__(s, secs=3.1, seed=5):
        r = np.random.default_rng(seed); n = int(secs * 1.35 * SR); t = np.arange(n) / SR; ir = np.zeros((2, n))
        for c in range(2):
            for lo, hi, rt, g in ((40, 250, secs * 1.05, 0.8), (250, 1200, secs, 1), (1200, 4000, secs * 0.72, 0.85), (4000, 11000, secs * 0.4, 0.5)):
                ir[c] += sosfilt(butter(2, (lo, hi), 'bandpass', fs=SR, output='sos'), r.normal(size=n)) * np.exp(-6.9 * t / rt) * g
            ir[c] *= np.minimum(1, t / 0.035)
            for k in range(9): ir[c][int((0.012 + r.random() * 0.06) * SR)] += r.normal(0, 7)
        s.ir = ir / np.sqrt((ir ** 2).sum(1).mean())

    def __call__(s, x): return np.stack([fftconvolve(x[c], s.ir[c])[:x.shape[1]] for c in range(2)])


class Tape:
    def __init__(s, name):
        s.T = TRACKS[name]; s.r = np.random.default_rng(sum(map(ord, name))); s.beat = 60 / s.T['bpm']; s.bar = 4 * s.beat; s.n = int((len(FORM) * s.bar + TAIL) * SR); s.seed = 1; s.b = {}
        s.ch = []; s.tune = {}; A, B = s.T['A'].split(), s.T['B'].split(); seen = 0
        for i, f in enumerate(FORM):
            j = i if f == 'I' else (i - 4) % 8 if f != 'O' else i - 36 + 4
            s.ch.append(chord((B if f == 'B' else A)[j]))
        for k in 'ab': s.tune[k] = [[(midi(n.split(':')[0]), float(n.split(':')[1])) for n in b.split()] for b in s.T[k].split('|')]
        v = [57, 62, 65, 69]; s.voic = []
        for r, tr in s.ch:  # each voice goes to the nearest note of the next chord
            pool = [p for p in range(53, 77) if p % 12 in tr]; new = []
            for q in v: new.append(min((p for p in pool if p not in new), key=lambda p: abs(p - q) + 0.12 * abs(p - (56 + 5 * len(new)))))
            v = sorted(new); s.voic.append(v)

    def bus(s, k):
        if k not in s.b: s.b[k] = np.zeros((2, s.n))
        return s.b[k]

    def play(s, k, t, d, m, amp=1, players=8, att=0.25, rel=0.3, lo=300, hi=2500, det=6, vib=11, noise=0.02, pan=0, width=0.5, scoop=0, human=0.008):
        b = s.bus(k); s.seed += 1; t0 = max(0, int((t + s.r.normal(0, human)) * SR)); bowed(b[0], b[1], t0, int(d * SR), 440 * 2 ** ((m - 69) / 12), players, s.seed, amp * (1 + s.r.normal(0, 0.04)), att, rel, lo, hi, det, vib, noise, pan, width, scoop)

    def add(s, k, t, x, amp=1, pan=0):
        b = s.bus(k); i = int(t * SR)
        if i < 0 or i >= s.n: return
        x = x[:s.n - i]; b[0][i:i + len(x)] += x * amp * np.cos((pan + 1) * 0.7854) * 1.2; b[1][i:i + len(x)] += x * amp * np.sin((pan + 1) * 0.7854) * 1.2

    def piano(s, k, t, m, vel=0.6, d=3.5, pan=0):
        f = 440 * 2 ** ((m - 69) / 12); n = int(d * SR); x = np.arange(n) / SR; o = np.zeros(n); B = 0.0004 * 2 ** ((m - 60) / 14)
        for h in range(1, 13):
            fh = f * h * np.sqrt(1 + B * h * h)
            if fh > 9000: break
            a = np.exp(-(h - 1) * (0.62 - 0.3 * vel)) * (1 if h % 7 else 0.3); T = 2.6 * 2 ** (-(m - 60) / 16) / (1 + 0.42 * (h - 1))
            for dt in (-0.35, 0.3): o += a * np.sin(2 * np.pi * fh * (1 + dt / 1731) * x + s.r.random() * 6) * (0.75 * np.exp(-x / T) + 0.25 * np.exp(-x / T / 3.5))
        o *= 1 - np.exp(-x * 900); ham = cut(s.r.normal(size=2400), 700 + 1800 * vel, 'low') * np.exp(-np.arange(2400) / 350); o[:2400] += ham * 0.5 * vel; o *= np.minimum(1, (n - np.arange(n)) / 4000); s.add(k, t, o, vel * 0.3, pan)

    def harp(s, k, t, m, vel=0.5, pan=0):
        f = 440 * 2 ** ((m - 69) / 12); n = int(2.6 * SR); P = SR / f; N = int(P); e = cut(s.r.uniform(-1, 1, N), 2600 + 3000 * vel, 'low', 1); e -= e.mean(); ex = np.zeros(n); ex[:N] = e; fr = P - N; g = 0.4965 if m < 70 else 0.4945
        a = np.zeros(N + 2); a[0] = 1; a[N] -= g * 2 * (1 - 0.5 * fr - 0.25); a[N + 1] -= g * 2 * (0.5 * fr + 0.25); o = lfilter([1], a, ex); o *= np.minimum(1, (n - np.arange(n)) / 4000); s.add(k, t, o, vel * 0.5, pan)

    def drum(s, k, t, vel=1, f=62, d=1.5, men=3, skin=1, spread=0.013):
        for p in range(men):
            n = int(d * SR); x = np.arange(n) / SR; q = f * (1 + s.r.normal(0, 0.03)); ph = 2 * np.pi * (q * x + q * 0.9 * (1 - np.exp(-x * 26)) / 26); o = np.sin(ph) * np.exp(-x * 4.6 / d)
            for r, a, c in ((1.59, 0.45, 9), (2.14, 0.3, 12), (2.65, 0.2, 16), (3.5, 0.12, 22)): o += a * np.sin(ph * r + s.r.random() * 6) * np.exp(-x * c)
            w = s.r.normal(size=n); o += skin * (cut(w, (900, 5200), 'band', 1) * np.exp(-x * 75) * 0.9 + cut(w, 420, 'low') * np.exp(-x * 32) * 1.6) * (0.35 + 0.65 * vel); s.add(k, max(0, t + abs(s.r.normal(0, spread))), np.tanh(o * (0.8 + vel * 0.7)), vel * 0.42, s.r.uniform(-0.55, 0.55))

    def tick(s, k, t, vel=0.5, lo=5200, d=0.05, pan=0.2):
        n = int(d * 6 * SR); x = np.arange(n) / SR; s.add(k, t + s.r.normal(0, 0.003), cut(s.r.normal(size=n), lo, 'high') * np.exp(-x / d), vel * 0.22, pan)

    def snare(s, k, t, vel=0.6):
        n = int(0.32 * SR); x = np.arange(n) / SR; s.add(k, t + s.r.normal(0, 0.004), (cut(s.r.normal(size=n), (1100, 8200), 'band', 1) * np.exp(-x * 17) + 0.9 * np.sin(2 * np.pi * 188 * x) * np.exp(-x * 34)), vel * 0.4, 0.12)

    def crash(s, k, t, vel=0.7, swell=0):
        n = int(4 * SR); x = np.arange(n) / SR
        for c in (-0.7, 0.7):
            w = s.r.normal(size=n); o = cut(w, 3800, 'high') * np.exp(-x * 1.5) + 0.7 * cut(w, (900, 3800), 'band', 1) * np.exp(-x * 2.6)
            for fq in s.r.uniform(1400, 7600, 26): o += 0.06 * np.sin(2 * np.pi * fq * x + s.r.random() * 6) * np.exp(-x * s.r.uniform(1, 3))
            if swell:
                m = int(swell * SR); o = cut(s.r.normal(size=m), 2600, 'high') * (np.arange(m) / m) ** 3.2
            s.add(k, t - swell, o, vel * 0.2, c)

    def boom(s, k, t, vel=1):
        n = int(3.2 * SR); x = np.arange(n) / SR; s.add(k, t, np.sin(2 * np.pi * (34 * x + 46 * (1 - np.exp(-x * 9)) / 9)) * np.exp(-x * 1.7) + 0.5 * cut(s.r.normal(size=n), 160, 'low') * np.exp(-x * 4), vel * 0.75)

    # ---------- What each family plays ----------
    def strings(s, k, soft=1.0, part='all'):
        for i, v in enumerate(s.voic):
            t = i * s.bar; f = FORM[i]; big = {'I': 0.5, 'A': 0.72, 'a': 0.85, 'B': 1, 'O': 0.55}[f] * (1.2 if 28 <= i < 36 else 1) * soft; hi = 900 + 1900 * big
            for j, m in enumerate(v): s.play(k, t, s.bar * 0.98, m, 0.30 * big, 9, 0.75, 0.55, 260, hi, 7, 12, 0.012, -0.55 + 0.38 * j, 0.35)
            r = 36 + s.ch[i][0]; r = r - 12 if r > 43 else r; s.play(k, t, s.bar * 0.98, r, 0.42 * big, 6, 0.5, 0.5, 160, 620, 5, 6, 0.01, 0.35, 0.25); s.play(k, t, s.bar * 0.98, r + 12, 0.26 * big, 6, 0.5, 0.5, 200, 900, 5, 9, 0.01, 0.2, 0.3)

    def line(s, bars, tune, fn):
        for q, i in enumerate(bars):
            t = i * s.bar
            for m, d in s.tune[tune][q % 8]: fn(t, d * s.beat, m); t += d * s.beat

    def calm(s, quiet=False):
        s.strings('cuerda'); A1, A2, B1, A3 = range(4, 12), range(12, 20), range(20, 28), range(28, 36)
        s.line(A1, 'a', lambda t, d, m: (s.piano('piano', t, m, 0.62, 4, -0.1), s.piano('piano', t, m + 12, 0.36, 3, 0.1)))
        s.line(A2, 'a', lambda t, d, m: s.play('trompa', t, d * 0.97, m, 0.6, 3, 0.09, 0.16, 260, 1350, 4, 5, 0.01, -0.25, 0.12, 25))
        s.line(B1, 'b', lambda t, d, m: (s.play('violin', t, d * 1.0, m, 0.42, 14, 0.16, 0.24, 500, 4300, 7, 15, 0.02, -0.35, 0.4), s.play('coro', t, d, m - 12, 0.4, 10, 0.3, 0.4, 900, 4200, 10, 18, 0.05, 0, 0.7)))
        s.line(A3, 'a', lambda t, d, m: (s.play('violin', t, d, m + 12, 0.44, 14, 0.13, 0.24, 500, 4600, 7, 15, 0.02, -0.35, 0.4), s.play('violin', t, d, m, 0.4, 10, 0.13, 0.24, 400, 3200, 7, 13, 0.02, 0.3, 0.3)))
        for i, v in enumerate(s.voic):  # broken chords, and a counter line of the cellos in the big part
            t = i * s.bar; n = [v[0], v[1], v[2], v[3], v[2] + 12, v[3], v[2], v[1]]; w = 0.3 if FORM[i] in 'IO' else 0.42
            for j, m in enumerate(n): (s.piano if FORM[i] in 'I' else s.harp)('piano' if FORM[i] in 'I' else 'arpa', t + j * s.beat / 2, m + (12 if j % 2 and FORM[i] in 'aB' else 0), w * (1 if j % 4 == 0 else 0.72), pan=0.35 * np.sin(j))
            if FORM[i] == 'B' or 28 <= i < 36:
                for h, m in ((0, v[2] - 12), (2, v[1] - 12 if i % 2 else v[3] - 12)): s.play('chelo', t + h * s.beat, 1.95 * s.beat, m, 0.42, 7, 0.14, 0.25, 260, 1700, 6, 13, 0.02, 0.4, 0.25)
        for i in (4, 12, 20, 28): s.crash('platos', i * s.bar, 0.22, 2.2)

    def alert(s):
        P = s.T['push']
        for i, v in enumerate(s.voic):
            f = FORM[i]; big = {'I': 0.6, 'A': 0.8, 'a': 0.9, 'B': 1, 'O': 0.7}[f]; r = 48 + s.ch[i][0]; r = r - 12 if r > 55 else r; tones = [r, r + 7, r + 12]
            for j, c in enumerate(P):
                t = i * s.bar + j * s.beat / 4; ac = 1.25 if j % 8 == 0 else 1 if j % 4 == 0 else 0.72
                if c != '.':
                    m = tones[int(c)]; s.play('spic', t, 0.075, m, 0.7 * big * ac, 8, 0.012, 0.07, 350, 3000 * ac, 7, 0, 0.12, 0.35, 0.3, human=0.004); s.play('spic', t, 0.075, m + 12, 0.42 * big * ac, 8, 0.01, 0.06, 500, 4200 * ac, 7, 0, 0.12, -0.35, 0.3, human=0.004)
                    if j % 4 == 0 or c == '0': s.play('bajo', t, 0.13, r - 12, 0.75 * big * ac, 3, 0.008, 0.09, 120, 900 * ac, 5, 0, 0.0, 0, 0.1, human=0.002)
                if f != 'I' and j % 2 == 0: s.tick('platos', t, 0.28 * (1.5 if j % 4 == 2 else 0.8), pan=0.35 if j % 4 else -0.3)
            for j, c in enumerate(s.T['big']):
                if c == 'X' or (c == 'x' and i % 2): s.drum('bombo', i * s.bar + j * s.beat / 4, (0.62 if c == 'X' else 0.4) * big, 56, 1.3, 2, 0.6)
            if f in 'aB' or 28 <= i < 36:  # violas that breathe on the off beats
                for j in (2, 6, 10, 14): [s.play('spic', i * s.bar + j * s.beat / 4, 0.16, m, 0.3, 7, 0.02, 0.1, 400, 2300, 7, 0, 0.06, -0.1, 0.4) for m in v[1:]]

    def war(s):
        A1, A2, B1, A3 = range(4, 12), range(12, 20), range(20, 28), range(28, 36)
        for i, v in enumerate(s.voic):
            f = FORM[i]; t0 = i * s.bar; last = i % 4 == 3; big = {'I': 0.75, 'A': 0.88, 'a': 0.95, 'B': 1, 'O': 0.85}[f]
            for j, c in enumerate(s.T['big']):
                t = t0 + j * s.beat / 4
                if c != '.': s.drum('bombo', t, (1 if c == 'X' else 0.66) * big, 58 if c == 'X' else 74, 1.6 if c == 'X' else 1.0, 4)
                if s.T['small'][j] == 'o': s.drum('timbal', t, 0.42 * big, 128 + 18 * (j % 3), 0.5, 2, 1.2); s.snare('caja', t, 0.24 * big)
                if j in (4, 12) and f != 'I': s.snare('caja', t, 0.62 * big); s.drum('timbal', t, 0.6 * big, 104, 0.6, 3, 1.4)
                if last and j >= 8: s.drum('timbal', t, (0.4 + (j - 8) * 0.07) * big, 150 - 7 * (j - 8), 0.6, 3, 1.2); s.snare('caja', t, 0.2 + (j - 8) * 0.05)
            r = 36 + s.ch[i][0]; r = r - 12 if r > 41 else r
            for m, a in ((r, 0.8), (r + 12, 0.62), (r + 19, 0.42)): s.play('metal', t0, s.beat * (3.7 if i % 2 == 0 else 1.7), m, a * big, 4, 0.05, 0.16, 180, 1700, 5, 3, 0.02, 0.3, 0.3, 30)  # trombones and tuba
            if i % 2: [s.play('metal', t0 + s.beat * h, s.beat * 0.4, m, 0.6 * big, 4, 0.02, 0.08, 200, 2100, 5, 0, 0.03, 0.3, 0.3, 20) for h in (2, 2.75, 3.5) for m in (r + 12, r + 19)]
            if f in 'aBO' or 28 <= i < 36: [s.play('coro', t0, s.bar * 0.97, m, 0.62 * big, 9, 0.22, 0.4, 900, 5200, 12, 20, 0.06, 0, 0.8) for m in v]
            if f == 'B' or 28 <= i < 36:  # violins that run over everything
                n = [v[0] + 12, v[1] + 12, v[2] + 12, v[3] + 12, v[2] + 12, v[1] + 12]; [s.play('spic', t0 + j * s.beat / 4, 0.07, n[j % 6], 0.42 * (1.3 if j % 4 == 0 else 0.8), 9, 0.01, 0.06, 700, 5200, 7, 0, 0.1, -0.45, 0.3, human=0.004) for j in range(16)]
        horn = lambda o, a: lambda t, d, m: s.play('metal', t, d * 0.94, m + o, a, 6, 0.045, 0.13, 320, 3000, 5, 6, 0.02, -0.2, 0.35, 35)
        for bars, k, o in ((A1, 'a', 0), (A2, 'a', 0), (B1, 'b', 0), (A3, 'a', 0)): s.line(bars, k, horn(o, 0.95))
        s.line(B1, 'b', horn(-12, 0.7)); s.line(A3, 'a', horn(12, 0.62)); s.line(A3, 'a', lambda t, d, m: s.play('violin', t, d, m + 12, 0.5, 14, 0.08, 0.2, 700, 5600, 7, 15, 0.02, -0.4, 0.35))
        for i in (0, 4, 12, 20, 28, 36): s.crash('platos', i * s.bar, 0.8); s.boom('sub', i * s.bar, 0.9)
        for i in (4, 12, 20, 28, 36): s.crash('platos', i * s.bar, 0.5, 1.8)

    # Each family through its wood or its metal, its place in the hall and its part of the sound.
    def mix(s, hall):
        FX = dict(
            cuerda=(lambda x: peak(peak(peak(cut(x, 45, 'high'), 270, 2.5, 1.2), 1150, -2, 1), 420, 1.5, 2), 0.55, 1), violin=(lambda x: peak(peak(cut(x, 180, 'high'), 480, 2, 1.5), 2600, -3, 1), 0.6, 0.9), chelo=(lambda x: peak(cut(x, 60, 'high'), 230, 2.5, 1.4), 0.5, 0.9),
            spic=(lambda x: peak(peak(cut(x, 90, 'high'), 330, 2, 1.3), 2400, 1.5, 1), 0.34, 1.05), bajo=(lambda x: np.tanh(cut(x, 34, 'high') * 1.4), 0.1, 0.8),
            trompa=(lambda x: peak(peak(cut(x, 80, 'high'), 420, 4, 1.4), 1500, -2, 1), 0.75, 0.95), metal=(lambda x: np.tanh(peak(peak(cut(x, 45, 'high'), 520, 3, 1.2), 1700, 2, 1.2) * 1.15), 0.5, 0.8),
            coro=(lambda x: sum(g * sosfilt(butter(1, (f / 1.13, f * 1.13), 'band', fs=SR, output='sos'), x) for f, g in ((430, 1.1), (760, 1.3), (1150, 1.0), (2700, 0.42), (3400, 0.25))), 0.85, 1.7),
            piano=(lambda x: cut(x, 60, 'high'), 0.5, 0.85), arpa=(lambda x: cut(x, 90, 'high'), 0.55, 0.62), bombo=(lambda x: peak(peak(x, 62, 2.5, 1), 380, -3, 0.8), 0.32, 1.1), timbal=(lambda x: cut(x, 80, 'high'), 0.38, 0.85), caja=(lambda x: cut(x, 160, 'high'), 0.42, 0.7), platos=(lambda x: cut(x, 700, 'high'), 0.4, 0.75), sub=(lambda x: cut(x, 120, 'low'), 0.05, 0.9))
        dry, wet = np.zeros((2, s.n)), np.zeros((2, s.n))
        for k, x in s.b.items():
            f, w, g = FX[k]; y = np.stack([f(x[0]), f(x[1])]) * g; dry += y * (1 - w * 0.45); wet += y * w
        o = dry + hall(cut(wet, 110, 'high')) * 0.62; s.b = {}; return np.stack([cut(c, 28, 'high') + 0.75 * cut(c, 2600, 'high', 1) for c in o])


def glue(x, drive):
    """The end of the desk: what is loud comes down a little, all together, and nothing goes over the top."""
    lv = np.sqrt(lfilter([1 - np.exp(-1 / (0.08 * SR))], [1, -np.exp(-1 / (0.08 * SR))], (x ** 2).mean(0))) + 1e-9; x = x * drive / np.sqrt((x ** 2).mean() + 1e-12); lv = lv * drive / np.sqrt((lv ** 2).mean() + 1e-12); g = np.minimum(1, (drive * 1.1 / lv) ** 0.4); x = x * g
    p = np.abs(x).max(0); n = int(0.004 * SR); from_ = np.maximum.reduce([np.roll(p, k) for k in range(-n, n, 12)]); lim = np.minimum(1, 0.84 / np.maximum(from_, 1e-9)); w = np.hanning(2 * n); lim = np.convolve(lim, w / w.sum(), 'same'); return np.clip(x * lim, -0.89, 0.89)


def save(name, x, kb=128):
    f = os.path.join(tempfile.gettempdir(), f'orb-{name}-{os.getpid()}.wav'); sf.write(f, x.T, SR, subtype='PCM_24'); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', f'{kb}k', os.path.join(OUT, f'{name}.mp3')], check=True); os.remove(f)
    b = [np.sqrt((sosfilt(butter(4, q, 'band', fs=SR, output='sos'), x.mean(0)) ** 2).mean()) for q in ((30, 120), (120, 500), (500, 2000), (2000, 8000), (8000, 16000))]; print(name, f'{x.shape[1] / SR:.1f}s', 'rms %.1f dB' % (20 * np.log10(np.sqrt((x ** 2).mean()))), 'peak %.2f' % np.abs(x).max(), 'bands', ' '.join(f'{20 * np.log10(v + 1e-9):.0f}' for v in b), flush=True)


def finales(hall):
    for name, line, ch in (('victoria', 'D4:.5 D4:.5 A4:1 F#4:.5 A4:.5 D5:1 C5:2 E5:2 D5:6', 'D Bb C D'), ('derrota', 'A4:2 F4:1 E4:1 D4:2 Bb3:2 A3:6', 'Dm Gm A Dm')):
        TRACKS[name] = dict(TRACKS['menu'], bpm=92 if name == 'victoria' else 66); s = Tape(name); s.n = int((16 * s.beat + TAIL) * SR); t = 0
        for n in line.split():
            p, d = n.split(':'); d = float(d) * s.beat; m = midi(p); s.play('metal', t, d * 0.96, m, 1, 6, 0.05, 0.3, 320, 3000 if name == 'victoria' else 1300, 5, 6, 0.02, -0.2, 0.3, 30); s.play('violin', t, d, m + 12, 0.5, 14, 0.12, 0.4, 500, 4500, 7, 15, 0.02, -0.3, 0.4); t += d
        for i, c in enumerate(ch.split()):
            r, tr = chord(c); at = (0, 4, 6, 8)[i] * s.beat; d = (4, 2, 2, 6)[i] * s.beat; low = 36 + r - (12 if r > 6 else 0)
            for m in [low, low + 12, *(p for p in range(55, 72) if p % 12 in tr)]: s.play('cuerda', at, d, m, 0.4, 8, 0.2, 0.6, 260, 2300, 7, 12, 0.02, 0, 0.6); s.play('coro', at, d, m, 0.4, 8, 0.25, 0.6, 900, 4600, 11, 18, 0.05, 0, 0.8)
            s.drum('bombo', at, 1, 56, 2, 4); s.boom('sub', at, 0.8)
            if name == 'victoria': s.crash('platos', at, 0.7)
        save(name, glue(s.mix(hall), 0.17))


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); hall = Hall()
    for name in sys.argv[1:] or [*TRACKS, 'finales']:
        if name == 'finales': finales(hall); continue
        if name == 'menu':
            s = Tape(name); s.calm(); calm = s.mix(hall); s.alert(); al = s.mix(hall); s.war(); wr = s.mix(hall); n = s.n; r = lambda x: x / np.sqrt((x ** 2).mean()); t = np.arange(n) / SR / s.bar
            up = np.interp(t, [0, 11, 12, 19, 20, 27, 28, 36, 38, 40], [0, 0, 0.35, 0.45, 0.75, 0.85, 1, 1, 0.35, 0.2]); save(name, glue(r(calm) + r(al) * 0.62 * np.interp(t, [0, 3, 4, 20, 36, 40], [0.1, 0.25, 0.4, 0.8, 0.9, 0.3]) + r(wr) * 1.15 * up, 0.15), 144)
        else:
            s = Tape(name)
            for part, fn, lv in (('calma', s.calm, 0.1), ('alerta', s.alert, 0.075), ('guerra', s.war, 0.13)): fn(); save(f'{name}-{part}', glue(s.mix(hall), lv))
        print(name, 'loop', len(FORM) * Tape(name).bar)
