"""Original score and sound design for "Every side of the aircraft".

Everything is synthesised here: no samples, no external music. 100 BPM, so one
beat is 18 frames and one bar is 2.4 s; the picture is cut on bars.

    python score.py            -> score.wav (48 kHz, 24 bit, about -14 LUFS)
"""
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

SR = 48000
BEAT, BAR, DUR = 0.6, 2.4, 60.0
N = int(SR * (DUR + 3))
rng = np.random.default_rng(7)
TAU = 2 * np.pi


def t_(d):
    return np.arange(int(d * SR)) / SR


def hz(n):
    """MIDI note to frequency."""
    return 440.0 * 2 ** ((n - 69) / 12)


def env(d, a=.005, r=.05, curve=1.0):
    t = t_(d)
    e = np.minimum(1, t / max(a, 1e-4)) * np.minimum(1, np.maximum(0, d - t) / max(r, 1e-4))
    return e ** curve


def decay(d, k):
    return np.exp(-t_(d) * k)


def filt(x, f, kind='low', order=2):
    f = np.atleast_1d(f) / (SR / 2)
    sos = signal.butter(order, np.clip(f, 1e-5, .999) if len(f) > 1 else min(.999, f[0]), kind, output='sos')
    return signal.sosfilt(sos, x, axis=-1)


def sweep(x, f0, f1, kind='low', q=.7, shape=1.0, block=256):
    """Time varying state-variable filter."""
    n = x.shape[-1]
    u = (np.arange(n) / n) ** shape
    f = f0 * (f1 / f0) ** u
    out = np.empty_like(x)
    ic1 = ic2 = 0.0
    g = np.tan(np.pi * np.clip(f, 10, SR * .45) / SR)
    k = 1 / q
    out = _svf(x, g, k, {'low': 0, 'band': 1, 'high': 2}[kind])
    return out


try:
    from numba import njit

    @njit(cache=False)
    def _svf(x, g, k, mode):
        ic1 = 0.0
        ic2 = 0.0
        o = np.empty_like(x)
        for i in range(x.shape[0]):
            a1 = 1.0 / (1.0 + g[i] * (g[i] + k))
            a2 = g[i] * a1
            a3 = g[i] * a2
            v3 = x[i] - ic2
            v1 = a1 * ic1 + a2 * v3
            v2 = ic2 + a2 * ic1 + a3 * v3
            ic1 = 2 * v1 - ic1
            ic2 = 2 * v2 - ic2
            o[i] = v2 if mode == 0 else (v1 if mode == 1 else x[i] - k * v1 - v2)
        return o
except ImportError:  # slower, same sound
    def _svf(x, g, k, mode):
        ic1 = ic2 = 0.0
        o = np.empty_like(x)
        for i in range(len(x)):
            a1 = 1 / (1 + g[i] * (g[i] + k)); a2 = g[i] * a1; a3 = g[i] * a2
            v3 = x[i] - ic2; v1 = a1 * ic1 + a2 * v3; v2 = ic2 + a2 * ic1 + a3 * v3
            ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2
            o[i] = (v2, v1, x[i] - k * v1 - v2)[mode]
        return o


def saw(f, d, voices=7, det=.12, phase=True):
    """Detuned supersaw, stereo, band limited by polyBLEP."""
    n = int(d * SR)
    f = np.broadcast_to(np.asarray(f, float), (n,))
    out = np.zeros((2, n))
    for v in range(voices):
        c = (v - (voices - 1) / 2) / max(1, (voices - 1) / 2)
        dt = f * 2 ** (c * det / 12) / SR
        p = (np.cumsum(dt) + (rng.random() if phase else 0)) % 1
        s = 2 * p - 1
        m = p < dt
        q = p[m] / dt[m]
        s[m] -= q + q - q * q - 1
        m = p > 1 - dt
        q = (p[m] - 1) / dt[m]
        s[m] -= q * q + q + q + 1
        pan = .5 + .45 * c * (1 if v % 2 else -1)
        out[0] += s * np.sqrt(1 - pan)
        out[1] += s * np.sqrt(pan)
    return out / np.sqrt(voices)


def noise(d):
    return rng.standard_normal(int(d * SR))


def pan(x, p):
    return np.stack([x * np.cos((p + 1) * np.pi / 4), x * np.sin((p + 1) * np.pi / 4)])


class Bus:
    def __init__(self):
        self.x = np.zeros((2, N))

    def add(self, x, at, g=1.0):
        if x.ndim == 1:
            x = np.stack([x, x]) * .7071
        i = int(round(at * SR))
        if i < 0:
            x = x[:, -i:]
            i = 0
        n = min(x.shape[1], N - i)
        if n > 0:
            self.x[:, i:i + n] += x[:, :n] * g


def ir(d, k, lo, hi, pre=.012, seed=1):
    r = np.random.default_rng(seed)
    t = t_(d)
    x = r.standard_normal((2, len(t))) * np.exp(-t * k)
    x = filt(filt(x, hi), lo, 'high')
    # The tail gets darker as it dies.
    dark = filt(x, hi * .28)
    w = np.clip(t / d * 2.2, 0, 1)
    x = x * (1 - w) + dark * w * 1.6
    x = np.concatenate([np.zeros((2, int(pre * SR))), x], axis=1)
    return x / np.sqrt((x ** 2).sum(axis=1).mean())


def verb(x, h):
    return np.stack([signal.fftconvolve(x[c], h[c])[:N] for c in range(2)])


hits, sub, pulse, pads, keys, fx, engine, lead = (Bus() for _ in range(8))

# ---------- score map (bars) ----------
# 0-3 open, 3-5 title, 5-8 data, 8-11 power, 11-15 programme, 15-20 avionics, 20-25 finale
T = dict(open=0, hit=2.4, title=7.2, data=12.0, power=19.2, ice=24.0, prog=26.4, plan=31.2, avio=36.0, euro=40.8, raven=43.2, link=45.6, fin=48.0, card=52.8, end=60.0)
# Harmony in D minor / F major: one chord per bar.
D2, F2, A2, BB1, C2, G2, E2 = 38, 41, 45, 34, 36, 43, 40
CH = {
    'Dm': (D2, [50, 57, 62, 65, 69]), 'Bb': (BB1, [46, 53, 58, 62, 65]), 'F': (F2, [48, 53, 57, 60, 65]), 'C': (C2, [48, 55, 60, 64, 67]),
    'Gm': (G2 - 12, [50, 55, 58, 62, 67]), 'Am': (A2 - 12, [52, 57, 60, 64, 69]), 'Dsus': (D2, [50, 57, 62, 64, 69]), 'F9': (F2, [53, 57, 60, 67, 72]), 'Bbmaj': (BB1, [53, 58, 62, 65, 69]), 'D': (D2, [50, 57, 62, 66, 69]),
}
PROG = ['Dm', 'Dm', 'Bb',  'F', 'C',  'Dm', 'Bb', 'F',  'Gm', 'Bb', 'Am',  'Bb', 'F', 'C', 'Dm',  'Dm', 'Dm', 'Bb', 'F', 'C',  'Bbmaj', 'C', 'F9', 'Bbmaj', 'F9']


# ---------- instruments ----------
def boom(d=2.6, f0=150, f1=34, k=2.0, click=.5):
    t = t_(d)
    f = f1 + (f0 - f1) * np.exp(-t * 20)
    x = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t * k)
    c = filt(noise(d), 2400) * np.exp(-t * 60) * click
    b = filt(noise(d), 260) * np.exp(-t * 7) * .55
    return np.tanh((x * 1.5 + c + b) * 1.25)


def impact(size=1.0):
    d = 3.2
    t = t_(d)
    low = boom(d, 190, 31, 1.7, 1.0)
    metal = sum(np.sin(TAU * f * t + p) * np.exp(-t * k) for f, p, k in [(183, 0, 3.2), (317, 1, 4), (489, 2, 5), (731, .5, 6.5), (1187, 1.7, 9)]) * .11
    crack = sweep(noise(d), 9000, 300, 'low', .7, .3) * np.exp(-t * 5.5) * .55
    m = low + metal + crack
    s = np.stack([m + filt(noise(d), [900, 6000], 'band') * np.exp(-t * 6) * .22, m + filt(noise(d), [900, 6000], 'band') * np.exp(-t * 6) * .22])
    return np.tanh(s * .9 * size)


def kick(k=6.5):
    t = t_(.5)
    f = 46 + 130 * np.exp(-t * 34)
    return np.tanh((np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t * k) * 1.6 + filt(noise(.5), 3500) * np.exp(-t * 170) * .5))


def tom(f=82, d=.7):
    t = t_(d)
    p = f * (1 + .9 * np.exp(-t * 26))
    return np.tanh(np.sin(TAU * np.cumsum(p) / SR) * np.exp(-t * 6.5) * 1.3 + filt(noise(d), [200, 1600], 'band') * np.exp(-t * 24) * .55)


def hat(d=.06, f=7500, k=70):
    return filt(noise(d), f, 'high', 3) * np.exp(-t_(d) * k)


def clap():
    d = .4
    t = t_(d)
    e = sum(np.exp(-np.maximum(0, t - o) * 110) * (t >= o) for o in (0, .011, .023)) * .5 + np.exp(-t * 17) * .45
    return filt(noise(d), [900, 5200], 'band') * e


def pluck(n, d=.42, bright=2600, res=2.2):
    """Short filtered saw, the pulse of the film."""
    x = saw(hz(n), d, 5, .10)
    out = np.stack([_svf(x[c], np.tan(np.pi * np.clip(180 + bright * np.exp(-t_(d) * 13), 20, 20000) / SR), 1 / res, 0) for c in range(2)])
    return out * decay(d, 8.5) * env(d, .002, .03)


def bell(n, d=2.6, idx=2.2):
    f = hz(n)
    t = t_(d)
    m = np.sin(TAU * f * 3.01 * t) * idx * np.exp(-t * 5)
    x = np.sin(TAU * f * t + m) * np.exp(-t * 2.2) + .32 * np.sin(TAU * f * 2.004 * t) * np.exp(-t * 3.6)
    return x * env(d, .002, .2)


def pad(notes, d, lo=350, hi=2200, a=.7, r=1.1, det=.16):
    x = sum(saw(hz(n), d, 6, det) for n in notes) / len(notes) ** .6
    x = np.stack([sweep(x[c], lo, hi, 'low', .8, .8) for c in range(2)])
    return x * env(d, a, r, 1.3)


def strings(notes, d, hi=3800, a=.35, r=.8):
    t = t_(d)
    vib = 2 ** (np.sin(TAU * 5.2 * t) * .045 * np.minimum(1, t / .8) / 12)
    x = sum(saw(hz(n) * vib, d, 6, .13) for n in notes) / len(notes) ** .6
    x = filt(filt(x, hi), 160, 'high')
    return x * env(d, a, r, 1.2)


def brass(notes, d, a=.05):
    """The big chord: opens fast, closes slowly."""
    x = sum(saw(hz(n), d, 7, .17) + .5 * saw(hz(n - 12), d, 3, .08) for n in notes) / len(notes) ** .55
    t = t_(d)
    cut = 160 + 3600 * np.minimum(1, t / a) * np.exp(-t * 1.15)
    x = np.stack([_svf(x[c], np.tan(np.pi * cut / SR), 1 / .9, 0) for c in range(2)])
    return np.tanh(x * 1.2) * env(d, .012, .5)


def bass(n, d, bright=420, k=2.4):
    f = hz(n)
    x = saw(f, d, 3, .06).mean(0) * 1.2 + np.sin(TAU * f * t_(d)) * .9
    x = _svf(x, np.tan(np.pi * (90 + bright * np.exp(-t_(d) * k)) / SR), 1 / 1.1, 0)
    return np.tanh(x * 1.5) * env(d, .006, .05)


def riser(d, f0=300, f1=9000, tone=None):
    x = sweep(noise(d), f0, f1, 'band', 1.6, 1.4)
    y = sweep(noise(d), f0, f1, 'band', 1.6, 1.4)
    e = (t_(d) / d) ** 2.4
    s = np.stack([x, y]) * e * 1.7
    if tone:
        f = hz(tone) * 2 ** (np.linspace(0, 1, s.shape[1]) ** 1.6)
        s += saw(f, d, 5, .2) * e * .30
    return s * env(d, .01, .012)


def whoosh(d=1.2, peak=.5, lo=200, hi=5200, p0=-.8, p1=.8, body=.6):
    t = t_(d)
    u = t / d
    e = np.where(u < peak, (u / peak) ** 2.6, np.exp(-(u - peak) / (1 - peak) * 4.2))
    c = lo * (hi / lo) ** np.where(u < peak, (u / peak) ** 1.5, 1 - .75 * (u - peak) / (1 - peak))
    x = _svf(noise(d), np.tan(np.pi * c / SR), 1 / 1.3, 1) + body * filt(noise(d), 180)
    q = p0 + (p1 - p0) * u
    return np.stack([x * np.cos((q + 1) * np.pi / 4), x * np.sin((q + 1) * np.pi / 4)]) * e * env(d, .002, .06)


def jet(d, pass_at, dist=1.0, whine=2400, gain=1.0, p0=-.9, p1=.9, tail=1.0):
    """A jet going past: roar, compressor whine and Doppler shift."""
    t = t_(d)
    x = (t - pass_at) / dist
    near = 1 / np.sqrt(1 + (x * 2.6) ** 2)
    dop = 1 - .30 * x / np.sqrt(1 + x * x)
    roar = filt(noise(d), 420) * 2.4 + filt(noise(d), [300, 2300], 'band') * .9
    # Crackle of reheat after the pass.
    cr = np.maximum(0, filt(noise(d), 900)) ** 2 * filt(noise(d), 3000) * 7
    ph = np.cumsum(whine * dop) / SR
    wh = (np.sin(TAU * ph) + .5 * np.sin(TAU * ph * 1.503) + .3 * np.sin(TAU * ph * 2.01)) * .13 * (1 + .3 * filt(noise(d), 30) * 6)
    after = 1 / (1 + np.exp(-(t - pass_at) * 14))
    e = near ** 1.7 * (1 - after) + np.exp(-np.maximum(0, t - pass_at) / (1.1 * tail)) * after
    s = (roar * (.5 + .5 * after) + cr * after) * e + wh * near ** 1.5 * (1 - .55 * after)
    q = p0 + (p1 - p0) * (np.arctan(x * 2.2) / np.pi + .5)
    return np.stack([s * np.cos((q + 1) * np.pi / 4), s * np.sin((q + 1) * np.pi / 4)]) * gain * env(d, .05, .25)


def tick(f=1900):
    t = t_(.09)
    return (np.sin(TAU * f * t) * np.exp(-t * 75) + .5 * np.sin(TAU * f * 1.5 * t) * np.exp(-t * 110)) + filt(noise(.09), 5000, 'high') * np.exp(-t * 260) * .5


def clack(f=620, d=.22):
    """Metal meeting metal."""
    t = t_(d)
    x = sum(np.sin(TAU * f * m * t) * np.exp(-t * k) for m, k in [(1, 26), (1.83, 34), (2.71, 44), (4.1, 60), (5.9, 85)]) * .32
    return x + filt(noise(d), [1500, 8000], 'band') * np.exp(-t * 130) * .9


def blip(n, d=.10):
    t = t_(d)
    return (np.sin(TAU * hz(n) * t) + .3 * np.sin(TAU * hz(n) * 2 * t)) * np.exp(-t * 34) * env(d, .001, .01)


def horn(n, d, bright=1500):
    """The voice of the theme: warm, a little vibrato, swells into the note."""
    t = t_(d)
    f = hz(n) * 2 ** (np.sin(TAU * 4.9 * t) * .10 * np.clip((t - .25) / .5, 0, 1) / 12)
    x = saw(f, d, 4, .07) + .35 * saw(f / 2, d, 2, .05)
    c = (260 + bright * np.minimum(1, t / .16) * (.55 + .45 * np.exp(-t * 1.2)))
    x = np.stack([_svf(x[k], np.tan(np.pi * c / SR), 1 / .8, 0) for k in range(2)])
    return np.tanh(x * 1.1) * env(d, .035, .30)


def theme(t0, notes, g=.34, bright=1500, up=0):
    """Long, short, long: the motif that returns at the title, the plan and the sunrise."""
    at = t0
    for n, b in notes:
        lead.add(horn(n + up, b * BEAT + .22, bright), at, g)
        at += b * BEAT


# ---------- 1. Open: inside the cloud, a heartbeat, then the burst ----------
fx.add(np.stack([filt(noise(2.6), [70, 520], 'band'), filt(noise(2.6), [70, 520], 'band')]) * env(2.6, .5, .1) * 1.0, 0, .55)
for b, g in ((0, .55), (.3, .34), (1.2, .62), (1.5, .38)):
    hits.add(boom(1.0, 90, 40, 5.5, .05), b, g)
pads.add(pad([38, 45, 50], 2.6, 120, 900, .9, .1), 0, .5)
fx.add(riser(2.2, 260, 7000, 50), .2, .62)
engine.add(jet(5.2, 1.85, .42, 1900, 1.0, -.7, .5, .7), .58, 1.0)
hits.add(impact(1.15), T['hit'], 1.0)
keys.add(brass([38, 50, 57, 62, 65], 3.4), T['hit'], .60)
# Time stops: everything low-passes away, one long glass tone and slow ticks of the systems waking up.
pads.add(pad([50, 57, 62, 64, 69], 4.4, 300, 3200, .5, .9, .10), 2.7, .62)
fx.add(whoosh(1.0, .25, 4000, 300, .6, -.6, .3), 2.55, .5)
for i, (tt, n) in enumerate([(3.0, 74), (3.3, 77), (3.6, 81), (3.9, 76), (4.2, 86), (4.5, 81), (4.8, 84), (5.1, 89), (5.4, 86), (5.7, 93)]):
    keys.add(pan(bell(n, 2.0, 1.6), (-1) ** i * .55), tt, .16)
for i in range(16):
    fx.add(pan(blip(86 + [0, 3, 7, 12][i % 4]), np.sin(i) * .7), 3.0 + i * .15, .05 + .008 * (i % 4))
fx.add(whoosh(2.9, .55, 160, 2600, -.5, .7, .5), 2.95, .32)
fx.add(riser(1.0, 400, 9000), 5.22, .55)
engine.add(jet(3.2, .35, .35, 2600, 1.15, -.2, .8, .85), 6.0, 1.05)
hits.add(boom(1.8, 120, 36, 2.6, .5), 6.22, .8)

# ---------- 2. Title ----------
hits.add(impact(1.25), T['title'], 1.0)
keys.add(brass([41, 48, 53, 57, 60, 65], 2.6), T['title'], .60)
keys.add(brass([36, 48, 55, 60, 64, 67], 2.6), T['title'] + BAR, .52)
pads.add(strings([65, 69, 72], 2.6), T['title'], .30)
pads.add(strings([64, 67, 72, 76], 2.7), T['title'] + BAR, .32)
theme(T['title'], [(69, 1.5), (72, .5), (77, 2), (76, 1.5), (74, .5), (72, 2)], .30)
engine.add(jet(3.6, 1.2, .30, 2300, 1.0, -.6, .6, .8), T['title'], .95)
fx.add(whoosh(1.0, .5, 500, 7000, .4, -.4, .8), T['title'] + .75, .8)
hits.add(boom(1.5, 140, 38, 3, .6), T['title'] + 1.2, .8)
fx.add(riser(1.6, 300, 8000, 55), T['data'] - 1.6, .5)


# ---------- rhythm ----------
def groove(t0, bars, four=True, hats=True, claps=True, toms=False, g=1.0):
    for b in range(bars):
        o = t0 + b * BAR
        for k in range(4):
            if four or k in (0, 2):
                hits.add(kick(), o + k * BEAT, .82 * g)
            if claps and k in (1, 3):
                fx.add(clap(), o + k * BEAT, .32 * g)
            if hats:
                for h in range(4):
                    fx.add(pan(hat(k=95 if h % 2 else 60), .3 * (-1) ** h), o + k * BEAT + h * BEAT / 4, (.05, .035, .085, .04)[h] * g)
        if toms:
            for s, f in ((0, 82), (.45, 82), (.9, 98), (1.5, 82), (1.8, 110), (2.1, 98)):
                hits.add(tom(f), o + s, .42 * g)


ARP = [0, 2, 4, 2, 3, 1, 4, 2, 0, 3, 4, 1, 3, 2, 4, 3]


def arp(t0, bars, g=.25, bright=2200, up=12, sweep_to=None, div=4):
    n = bars * 4 * div
    for i in range(n):
        at = t0 + i * BEAT / div
        ch = CH[PROG[int(at / BAR + 1e-6) % len(PROG)]][1]
        note = ch[ARP[i % 16] % len(ch)] + up
        b = bright if sweep_to is None else bright * (sweep_to / bright) ** (i / n)
        a = 1 if i % 4 == 0 else (.62 if i % 2 else .8)
        pulse.add(pluck(note, .40, b) * a, at, g)


def bassline(t0, bars, g=.5, pat=(0, .3, .6, .9, 1.2, 1.5, 1.8, 2.1), bright=420):
    for b in range(bars):
        o = t0 + b * BAR
        root = CH[PROG[int(o / BAR + 1e-6) % len(PROG)]][0]
        for i, p in enumerate(pat):
            oct_ = 12 if i % 4 == 3 else 0
            sub.add(bass(root + oct_, .27, bright), o + p, g)


# ---------- 3. Data: 924 parts, each with its place ----------
hits.add(impact(.9), T['data'], .85)
arp(T['data'], 3, .30, 1700, 12, 5200)
bassline(T['data'], 3, .42)
groove(T['data'], 2, True, True, False, g=1.0)
groove(T['data'] + 2 * BAR, 1, True, True, True, g=1.1)
# Parts landing: hundreds of small clicks, dense as they lay flat, stack into bars and assemble.
for t0, d, n, f0, f1 in ((12.65, .95, 90, 900, 2600), (14.35, 1.35, 150, 1200, 3600), (16.9, 1.35, 130, 500, 1700)):
    for i in range(n):
        u = rng.beta(2, 1.6)
        x = clack(f0 + (f1 - f0) * rng.random(), .06) if i % 3 else tick(1200 + 2600 * rng.random())
        fx.add(pan(x, rng.uniform(-.9, .9)), t0 + u * d, .085 + .07 * rng.random())
for i in range(12):
    keys.add(pan(bell([62, 65, 69, 72, 74, 77, 81, 84, 86, 89, 93, 96][i], 1.2, 1.2), i / 6 - 1), 15.3 + i * .083, .085)
fx.add(whoosh(1.0, .7, 300, 5000, -.7, .6, .7), 16.55, .7)
hits.add(boom(1.4, 120, 40, 3.2, .4), 17.85, .6)
fx.add(whoosh(1.1, .85, 200, 4200, -.5, .3, .8), T['power'] - 1.05, .6)

# ---------- 4. Power: the engine opens, six checks ----------
hits.add(impact(.95), T['power'], .85)
engine.add(np.stack([filt(noise(5.2), 240), filt(noise(5.2), 240)]) * env(5.2, .1, .3) * np.exp(-t_(5.2) * .5), T['power'], .9)
# The propeller spins down: eight blades, each pass a thud.
for i, b in enumerate(np.cumsum(.062 * 1.055 ** np.arange(26))):
    fx.add(pan(boom(.10, 120 - i * 1.6, 62, 30, .3), .5 * np.sin(i)), T['power'] + b, .34 * .965 ** i)
arp(T['power'], 2, .29, 2100, 12, 4800)
bassline(T['power'], 2, .44)
groove(T['power'], 2, False, True, True, True, g=1.05)
for i in range(4):
    fx.add(pan(clack(300 + 60 * i, .4), (-1) ** i * .5), T['power'] + .25 + i * .14, .20)
for i in range(6):
    at = T['power'] + 1.8 + i * .3
    fx.add(pan(tick(1700 * 2 ** (i * 2 / 12)), i / 3 - .85), at, .5)
    keys.add(pan(bell([69, 70, 74, 77, 81, 86][i], 1.6, 1.0), i / 3 - .85), at, .2)
# Icing: air, a frozen high note, ice breaking off.
at = T['ice']
engine.add(np.stack([filt(noise(2.5), [120, 1900], 'band'), filt(noise(2.5), [120, 1900], 'band')]) * env(2.5, .05, .1), at, .55)
engine.add(saw(hz(36) * (1 + .004 * np.sin(TAU * 6 * t_(2.5))), 2.5, 5, .3) * env(2.5, .1, .2) * (1 + .6 * signal.square(TAU * 26 * t_(2.5)) * .5), at, .13)
pads.add(strings([81, 88, 93], 2.0, 9000, .5, .2), at, .16)
hits.add(boom(1.2, 110, 38, 3, .3), at, .75)
for i in range(70):
    fx.add(pan(tick(3200 + 3600 * rng.random()) * .8, rng.uniform(-.9, .9)), at + .15 + 1.45 * rng.random() ** .7, .035)
hits.add(impact(.8), at + 1.75, .6)
for i in range(46):
    fx.add(pan(clack(1800 + 3800 * rng.random(), .12), rng.uniform(-1, 1)), at + 1.72 + rng.exponential(.14), .13)

# ---------- 5. Programme: refuelling, golden hour ----------
at = T['prog']
pads.add(pad([46, 53, 58, 62, 65, 70], 2.8, 400, 3400, .25, .5), at, .55)
pads.add(pad([41, 53, 57, 60, 65, 69], 2.8, 600, 4200, .3, .5), at + BAR, .60)
pads.add(strings([65, 70, 74], 2.6), at, .22)
pads.add(strings([69, 72, 77], 2.7), at + BAR, .30)
engine.add(np.stack([filt(noise(5.0), 300), filt(noise(5.0), 300)]) * env(5.0, .15, .8), at, .85)
fx.add(clack(420, .5), at + .60, .95)
hits.add(boom(1.6, 100, 36, 2.6, .5), at + .60, .75)
fx.add(sweep(noise(1.6), 500, 2600, 'band', 2.0) * env(1.6, .3, .7), at + .8, .14)
fx.add(whoosh(2.2, .6, 160, 3000, .6, -.5, .8), at + .75, .5)
for b, s in ((1, 0), (1, .6), (1, 1.2), (1, 1.5), (1, 1.8), (1, 2.1)):
    hits.add(tom(82 + 14 * (s > 1.3)), at + BAR + s, .5)
bassline(at + BAR, 1, .36, (0, .6, 1.2, 1.8), 300)
fx.add(riser(1.2, 300, 8000, 60), T['plan'] - 1.2, .5)
# The plan from above: full groove.
at = T['plan']
hits.add(impact(1.0), at, .85)
arp(at, 2, .26, 2600, 12, 4600)
bassline(at, 2, .50)
groove(at, 2, True, True, True, True)
pads.add(strings([67, 72, 76], 2.6), at, .26)
pads.add(strings([69, 74, 77, 81], 2.6), at + BAR, .30)
theme(at, [(76, 1.5), (74, .5), (79, 2), (77, 1.5), (76, .5), (74, 2)], .30, 1900)
for i, (s, p) in enumerate([(0, -.7), (.55, -.5), (.95, -.3), (1.45, -.1), (1.9, .1)]):
    engine.add(whoosh(1.5, .3, 220, 2600, p, p + .7, .5), at + s, .36)
fx.add(riser(1.8, 9000, 200), T['avio'] - 1.75, .35)

# ---------- 6. Avionics: silence, then the network wakes up ----------
at = T['avio']
hits.add(boom(3.4, 70, 29, 1.2, .1), at, .95)
pads.add(pad([38, 50, 57], 5.2, 90, 700, 1.2, .8), at, .50)
# The pulse runs from the nose to the tail.
fx.add(np.stack([sweep(noise(2.0), 300, 5200, 'band', 5), sweep(noise(2.0), 300, 5200, 'band', 5)]) * env(2.0, .6, .3), at + .15, .20)
for i in range(22):
    s = .25 + 1.85 * (i / 22) ** .8
    fx.add(pan(blip([74, 81, 86, 89, 93, 86, 81, 77][i % 8]), (i % 7) / 3 - 1), at + s, .10)
for i in range(3):
    keys.add(pan(bell([74, 77, 81][i], 3.0, 1.8), i - 1), at + .3 + .6 * i, .15)
hits.add(boom(1.8, 120, 36, 2.4, .4), at + BAR, .75)
pads.add(pad([50, 57, 62, 65, 69], 2.8, 300, 3000, .4, .5), at + BAR, .50)
arp(at + BAR, 1, .20, 700, 12, 2600)
for k in range(4):
    hits.add(kick(8), at + BAR + k * BEAT, .5)
fx.add(riser(.9, 400, 9500, 62), T['euro'] - .9, .5)
for i, (tt, nn) in enumerate(((T['euro'], [46, 53, 58, 62, 65]), (T['raven'], [41, 53, 57, 60, 65]))):
    hits.add(impact(1.1), tt, .9)
    keys.add(brass(nn, 2.4), tt, .50)
    fx.add(whoosh(1.3, .42, 400, 7000, (-.9, .9)[i], (.9, -.9)[i], .8), tt - .55, .85)
    pads.add(strings([n + 12 for n in nn[2:]], 2.6), tt, .24)
arp(T['euro'], 2, .26, 2600, 12, 4200)
bassline(T['euro'], 2, .50)
groove(T['euro'], 2, True, True, True, True)
fx.add(riser(.8, 400, 9500, 60), T['raven'] - .8, .40)
# Three aircraft, one network.
at = T['link']
hits.add(boom(2.6, 110, 33, 1.8, .4), at, .85)
pads.add(pad([48, 55, 60, 64, 67, 72], 2.8, 500, 3600, .3, .4), at, .55)
arp(at, 1, .24, 3000, 24, 5200, 4)
for i in range(16):
    fx.add(pan(blip([79, 84, 88, 91][i % 4]), (-.8, .1, .8)[i % 3]), at + i * .15, .10)
hits.add(tom(82), at + 1.2, .4)
hits.add(tom(98), at + 1.5, .45)
hits.add(tom(110), at + 1.8, .5)
hits.add(tom(123), at + 2.1, .55)
fx.add(riser(1.6, 300, 10000, 60), T['fin'] - 1.6, .6)

# ---------- 7. Finale: sunrise ----------
at = T['fin']
hits.add(impact(1.25), at, 1.0)
keys.add(brass([46, 53, 58, 62, 65, 69], 2.6), at, .52)
keys.add(brass([48, 55, 60, 64, 67, 72], 2.6), at + BAR, .55)
pads.add(strings([65, 69, 74], 2.6), at, .36)
pads.add(strings([67, 72, 76, 79], 2.6), at + BAR, .42)
theme(at, [(74, 1.5), (77, .5), (81, 2), (79, 1.5), (76, .5), (84, 2)], .34, 2200)
arp(at, 2, .22, 3200, 12, 5200)
bassline(at, 2, .50)
groove(at, 1, True, True, True, True)
groove(at + BAR, 1, False, True, True, True, .9)
engine.add(np.stack([filt(noise(5.0), 260), filt(noise(5.0), 260)]) * env(5.0, .4, .2) * (.5 + .5 * t_(5.0) / 5), at, .7)
engine.add(jet(5.4, 4.15, .55, 1500, 1.35, -.15, .15, .55), at, 1.1)
fx.add(riser(1.3, 200, 5000), T['card'] - 1.3, .45)
at = T['card']
hits.add(impact(1.3), at, 1.0)
keys.add(brass([41, 48, 53, 57, 60, 65, 72], 4.2), at, .60)
pads.add(strings([69, 72, 77, 81], 3.4, 4200, .1, 1.4), at, .42)
pads.add(pad([41, 53, 57, 60, 67, 72], 7.6, 500, 2600, .3, 4.2), at, .60)
engine.add(jet(3.6, .95, .45, 2100, .8, -.9, .9, .9), at, .85)
theme(at, [(81, 3.2), (79, .8), (77, 5)], .30, 1900)
for i, (s, n) in enumerate([(0, 77), (.6, 81), (1.2, 84), (1.8, 89), (2.4, 86), (3.0, 84), (3.6, 81), (4.2, 77), (4.8, 84)]):
    keys.add(pan(bell(n, 3.4, 1.3), (-1) ** i * .4), at + s, .27 * .94 ** i)
hits.add(boom(3.0, 80, 29, 1.4, .1), at + BAR, .55)
sub.add(np.sin(TAU * hz(29) * t_(6.0)) * env(6.0, .1, 4.0), at + .05, .40)

# ---------- mix ----------
hall, room = ir(4.2, 1.35, 180, 7500, .028, 3), ir(1.1, 5.5, 250, 9000, .008, 5)
duck = np.ones(N)
imp = np.abs(hits.x).max(0)
e = signal.lfilter([1 - np.exp(-1 / (.006 * SR))], [1, -np.exp(-1 / (.006 * SR))], imp)
r = np.exp(-1 / (.16 * SR))


@njit(cache=False)
def follow(x, r):
    o = np.empty_like(x)
    v = 0.0
    for i in range(x.shape[0]):
        v = max(x[i], v * r)
        o[i] = v
    return o


duck = 1 - .62 * np.clip(follow(e, r) * 1.6, 0, 1)
dry = lead.x * (.6 + .4 * duck) * .85 + hits.x * .95 + sub.x * duck * .92 + pulse.x * duck * 1.0 + pads.x * (.35 + .65 * duck) * .80 + keys.x * .95 + fx.x * .92 + engine.x * (.45 + .55 * duck) * .62
wet = verb(lead.x * .55 + pads.x * .30 + keys.x * .42 + pulse.x * .16 + fx.x * .16 + engine.x * .10 + filt(hits.x, 200, 'high') * .20, hall) * .52 + verb(pulse.x * .18 + fx.x * .22 + hits.x * .06, room) * .42
mix = dry + wet
mix = filt(mix, 26, 'high')
# Low end in mono, a little air on top.
lo = filt(mix, 130)
mix = mix - lo + lo.mean(0)
mix = mix + filt(mix, 8000, 'high') * .35


def kweight(x):
    b, a = signal.bilinear_zpk, None
    sos1 = signal.iirfilter(2, 1500, btype='high', ftype='butter', fs=SR, output='sos')
    return x * 1.0 + signal.sosfilt(sos1, x, axis=-1) * .58


def lufs(x):
    y = filt(kweight(x), 38, 'high')
    w, h = int(.4 * SR), int(.1 * SR)
    p = np.array([(y[:, i:i + w] ** 2).mean(1).sum() for i in range(0, y.shape[1] - w, h)])
    l = -.691 + 10 * np.log10(p + 1e-12)
    g = l > -70
    th = -.691 + 10 * np.log10(p[g].mean()) - 10
    return -.691 + 10 * np.log10(p[g & (l > th)].mean())


def limiter(x, ceil=.89, look=.004, rel=.09):
    pk = np.abs(x).max(0)
    n = int(look * SR)
    from scipy.ndimage import maximum_filter1d
    pk = maximum_filter1d(pk, 2 * n + 1)
    g = np.minimum(1, ceil / np.maximum(pk, 1e-9))
    inv = follow(1 / g, np.exp(-1 / (rel * SR)))
    g = 1 / np.maximum(inv, 1)
    g = np.convolve(g, np.hanning(n + 2)[1:-1] / np.hanning(n + 2)[1:-1].sum(), 'same')
    return np.clip(x * g, -ceil, ceil)


mix = mix[:, :int(DUR * SR)]
for _ in range(3):
    mix *= 10 ** ((-14.0 - lufs(mix)) / 20)
    mix = limiter(np.tanh(mix * .9) / .9 if _ == 0 else mix)
f = int(.9 * SR)
mix[:, -f:] *= np.linspace(1, 0, f) ** 1.5
mix[:, :240] *= np.linspace(0, 1, 240)
out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).with_name('score.wav')
sf.write(out, mix.T, SR, subtype='PCM_24')
seg = [('open', 0, 7.2), ('title', 7.2, 12), ('data', 12, 19.2), ('power', 19.2, 24), ('ice', 24, 26.4), ('prog', 26.4, 31.2), ('plan', 31.2, 36), ('avio', 36, 40.8), ('swap', 40.8, 45.6), ('link', 45.6, 48), ('fin', 48, 52.8), ('card', 52.8, 60)]
print(f'{out}  {lufs(mix):.1f} LUFS, peak {20 * np.log10(np.abs(mix).max()):.1f} dBFS')
print('  '.join(f'{k} {lufs(mix[:, int(a * SR):int(b * SR)]):.1f}' for k, a, b in seg))
