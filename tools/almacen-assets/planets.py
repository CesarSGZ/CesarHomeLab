"""Muelle 9: draws the worlds that are seen through the window, from nothing but noise and a little physics.

py tools/almacen-assets/planets.py [out folder] [id ...] [--small]

Per world, in control/almacen/m/: p_<id>_c.webp the ground as seen from above (longitude by latitude), p_<id>_n.webp the clouds, and p_<id>_m.webp three
grey pictures one under the other: slope to the east, slope to the north, and a mask (0 water, 128 land, more than that light of its own: cities or lava).
"""
import os, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter

HERE = os.path.dirname(os.path.abspath(__file__))
SMALL = '--small' in sys.argv
W, H = (2048, 1024) if SMALL else (4096, 2048)
F = np.float32
rgb = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], F)
st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
lerp = lambda a, b, t: a + (b - a) * t


def grid(w=W, h=H):
    lon = (np.arange(w, dtype=F) + .5) / w * 2 * np.pi - np.pi
    lat = np.pi / 2 - (np.arange(h, dtype=F) + .5) / h * np.pi
    c, s = np.cos(lat)[:, None], np.sin(lat)[:, None]
    return np.stack([np.sin(lon)[None] * c, np.broadcast_to(s, (h, w)), np.cos(lon)[None] * c]).astype(F), lat[:, None], lon[None]


def noise(p, seed):
    i = np.floor(p).astype(np.int32); f = p - i; u = f * f * f * (f * (f * 6 - 15) + 10); out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                n = (i[0] + dx) * 374761393 ^ (i[1] + dy) * 668265263 ^ (i[2] + dz) * 1274126177 ^ seed * 97531
                n = (n ^ (n >> 13)) * 1274126177; n = n ^ (n >> 16)
                a = (n & 1023).astype(F) * (2 * np.pi / 1024); z = ((n >> 10) & 1023).astype(F) / 511.5 - 1; r = np.sqrt(np.maximum(0, 1 - z * z))
                g = r * np.cos(a) * (f[0] - dx) + r * np.sin(a) * (f[1] - dy) + z * (f[2] - dz)
                out = out + g * (u[0] if dx else 1 - u[0]) * (u[1] if dy else 1 - u[1]) * (u[2] if dz else 1 - u[2])
    return out.astype(F)


def fbm(p, o, seed, gain=.5, ridge=False):
    s, a, t = 0, 1., 0
    for k in range(o):
        n = noise(p, seed + k * 17) * 1.5
        if ridge: n = 1 - 2 * np.abs(n)
        s = s + n * a; t += a; a *= gain; p = p * 2.03 + 5.3
    return s / t


vec = lambda p, o, seed: np.stack([fbm(p, o, seed + k * 131) for k in range(3)])
pct = lambda a, q: np.percentile(a[::4, ::4], q)


def craters(h, n, seed, big=.16, deep=1.):
    r = np.random.default_rng(seed); hh, w = h.shape; P, lat, lon = grid(w, hh)
    for k in range(n):
        R = big * (1 - r.random()) ** 1.0 * .5 / (1 + k * 26 / n) + .004; z = r.uniform(-1, 1); a = r.uniform(-np.pi, np.pi); la = np.arcsin(z); y0 = int((np.pi / 2 - la - R * 2.2) / np.pi * hh); y1 = int((np.pi / 2 - la + R * 2.2) / np.pi * hh) + 2; y0 = max(0, y0); y1 = min(hh, y1)
        half = min(np.pi, R * 2.2 / max(.05, np.cos(la))); x0 = int((a - half + np.pi) / (2 * np.pi) * w); x1 = int((a + half + np.pi) / (2 * np.pi) * w) + 2; xs = np.arange(x0, x1) % w
        c = np.array([np.sin(a) * np.cos(la), z, np.cos(a) * np.cos(la)], F); q = P[:, y0:y1][:, :, xs]; d = np.arccos(np.clip(np.tensordot(c, q, 1), -1, 1)) / R; D = deep * R ** .75
        bowl = np.where(d < 1, np.maximum(d * d * 1.5 - 1.15, -.62), 0) + np.where(d >= 1, .35 * np.exp(-(d - 1) * 4.2), 0); peak = .28 * np.exp(-(d * 6) ** 2) if R > .03 else 0; h[y0:y1, xs] = h[y0:y1, xs] * lerp(.55, 1, st(0, 1.05, d)) + (bowl + peak) * D * st(2.2, 1.6, d)
    return h


def slopes(h, lat, k):
    sx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * h.shape[1] / (4 * np.pi) / np.maximum(.12, np.cos(lat)); sy = -(np.roll(h, -1, 0) - np.roll(h, 1, 0)) * h.shape[0] / (2 * np.pi); sy[0] = sy[-1] = 0; return np.tanh(sx * k), np.tanh(sy * k)


def clouds(P, lat, seed, cover, storms=7, wild=1.):
    """Wisps: noise bent by noise twice, wound up around a few low pressures."""
    r = np.random.default_rng(seed); q = P.copy()
    for k in range(storms):
        la = r.uniform(.35, 1.0) * r.choice([-1, 1]); lo = r.uniform(-np.pi, np.pi); c = np.array([np.sin(lo) * np.cos(la), np.sin(la), np.cos(lo) * np.cos(la)], F); R = r.uniform(.1, .26); d = np.arccos(np.clip(np.tensordot(c, q, 1), -1, 1)); a = np.sign(la) * -5.2 * np.exp(-(d / R) ** 1.4); co, si = np.cos(a), np.sin(a); cr = np.stack([c[1] * q[2] - c[2] * q[1], c[2] * q[0] - c[0] * q[2], c[0] * q[1] - c[1] * q[0]]); dt = np.tensordot(c, q, 1); q = q * co + cr * si + c[:, None, None] * dt * (1 - co)
    s = np.array([1, 1.7, 1], F)[:, None, None]; q1 = q * s; q1 = q1 + vec(q1 * 1.7, 4, seed + 3) * .42 * wild; q2 = q1 + vec(q1 * 5.5, 4, seed + 40) * .11 * wild; big = fbm(q1 * 1.5, 5, seed + 9); mid = fbm(q2 * 4.2, 8, seed + 21, .56); thin = fbm(q2 * np.array([9, 15, 9], F)[:, None, None], 6, seed + 33, .6)
    belt = .16 * np.cos(lat * 6.1) + .1 * np.exp(-(lat / .13) ** 2); v = big * .75 + mid * .72 + thin * .2 + belt; a, b = pct(v, 100 - cover), pct(v, 99.3); return st(a, b, v) ** .85 * (.72 + .28 * st(-.4, .5, thin))


def ground(id, P, lat, o):
    s = o['seed']; w = vec(P * 1.3, 5, s) * .55; cont = fbm(P * 1.35 + w, 11, s + 5, .53); sea = pct(cont, o['sea']); land = cont - sea; ridge = fbm(P * 4.2 + w * 2, 10, s + 11, .55, True); belt = st(-.12, .34, fbm(P * 1.9 + w, 4, s + 60)); up = st(0, .22, land); h = np.where(land > 0, land * .5 + np.maximum(0, ridge - .05) * .55 * belt * up, 0); fine = fbm(P * 26, 6, s + 80, .6)
    wet = fbm(P * 2.1 + w * 1.4, 6, s + 31) * 1.6 + .1 * np.cos(lat * 6.4) + fine * .22; cold = np.abs(lat) / (np.pi / 2) + fbm(P * 3, 6, s + 45) * .2 + h * .75 + fine * .04; C = o['pal']; k = lambda n: rgb(C[n])[:, None, None]
    dry = lerp(k('sand'), k('rust'), st(-.3, .5, fbm(P * 5 + w, 6, s + 51))); mid = lerp(k('grass'), k('wood'), st(-.05, .4, wet)); g = lerp(dry, mid, st(-.34, .12, wet + (cold - .4) * .35)); g = lerp(g, k('taiga'), st(.5, .66, cold)); g = lerp(g, k('rock'), st(.16, .36, h) * .85); g = g * (1 + fine * .34 + (ridge - .2) * .16); g = lerp(g, k('snow'), np.maximum(st(.73, .83, cold), st(.42, .55, h)))
    deep = lerp(k('shelf'), k('sea'), st(0, .085, -land + fine * .012)); deep = lerp(deep, k('abyss'), st(.06, .4, -land)); ice = st(.86, .9, np.abs(lat) / (np.pi / 2) + fbm(P * 6 + w, 7, s + 71) * .16); deep = lerp(deep, k('snow'), ice); on = st(-.0015, .0015, land); col = lerp(deep, g, on); live = st(.05, .42, fbm(P * 3.1, 4, s + 91)) * st(.7, .45, cold) * st(.24, .02, land) * st(.2, .06, h); dots = st(.34, .62, fbm(P * 95, 3, s + 95, .7)) * .75 + st(.2, .5, fbm(P * 34, 4, s + 97)) * .28; lights = np.clip(live * dots * 1.6, 0, 1) * o.get('lights', 0) * on; mask = np.maximum(on, ice) * .5 + lights * .5; return col, h + fine * .008 * on, mask, clouds(P, lat, s + 200, o['cover'])


def rust(id, P, lat, o):
    s = o['seed']; w = vec(P * 1.6, 5, s) * .5; big = fbm(P * 1.5 + w, 9, s + 4, .54); ridge = fbm(P * 3.3 + w * 1.7, 10, s + 9, .55, True); fine = fbm(P * 24 + w * 5, 7, s + 14, .62); h = big * .5 + np.maximum(0, ridge) * .22 + fine * .02; rift = st(.965, 1., 1 - np.abs(fbm(P * 1.1 + w * .5, 4, s + 77)) * 1.4) * st(.1, .4, fbm(P * 1.3, 3, s + 79)); h = h - rift * .28; h = craters(h.astype(F), 900, s, .2, 1.3)
    C = o['pal']; k = lambda n: rgb(C[n])[:, None, None]; dust = fbm(P * 2.2 + w * 2.2, 8, s + 22, .56); c = lerp(k('a'), k('b'), st(-.35, .35, dust)); c = lerp(c, k('dark'), st(.02, .34, fbm(P * 1.8 + w * 1.6, 8, s + 26, .57) - big * .3) * .85); c = lerp(c, k('pale'), st(.22, .5, dust + ridge * .2) * .55); c = c * (1 + fine * .3); cap = st(.8, .87, np.abs(lat) / (np.pi / 2) + fbm(P * 5 + w * 2, 7, s + 41) * .13); c = lerp(c, k('cap'), cap); return c, h, np.full_like(h, .5), clouds(P, lat, s + 200, 24, 3) * .5


def ice(id, P, lat, o):
    s = o['seed']; w = vec(P * 1.4, 5, s) * .45; big = fbm(P * 1.7 + w, 9, s + 3, .55); fine = fbm(P * 22 + w * 4, 7, s + 8, .6); crack = np.zeros_like(big)
    for k, (f, t, a) in enumerate([(1.3, .022, 1), (2.1, .02, .9), (3.6, .024, .75), (6.5, .035, .5), (12, .05, .35)]): crack = np.maximum(crack, a * np.exp(-(np.abs(noise(P * f + w * (.3 + f * .05) + k * 9.1, s + 100 + k)) / t) ** 1.2) * st(-.35, .15, fbm(P * f * .6, 3, s + 120 + k)))
    C = o['pal']; k = lambda n: rgb(C[n])[:, None, None]; c = lerp(k('blue'), k('white'), st(-.3, .3, big + fine * .18)); c = lerp(c, k('deep'), st(.12, .42, fbm(P * 2.4 + w * 2, 8, s + 30, .56)) * .7); c = lerp(c, k('stain'), np.clip(crack * 1.15, 0, 1) * .8); c = c * (1 + fine * .16); h = big * .16 + fine * .03 + np.sin(np.clip(crack, 0, 1) * np.pi) * .05 - crack * .05; h = craters(h.astype(F), 160, s, .09, .5); return c, h, .5 - .28 * st(.2, .5, big), clouds(P, lat, s + 200, 34, 5) * .85


def lava(id, P, lat, o):
    s = o['seed']; w = vec(P * 1.5, 6, s) * .6; big = fbm(P * 1.6 + w, 9, s + 3, .55); fine = fbm(P * 20 + w * 4, 7, s + 8, .6); heat = st(-.1, .3, fbm(P * 1.4 + w * .6, 4, s + 60)); v = np.zeros_like(big)
    for k, (f, t, a) in enumerate([(2.2, .035, 1), (4.7, .04, .9), (9.5, .05, .7), (20, .07, .5)]): v = np.maximum(v, a * np.exp(-(np.abs(noise(P * f + w * (.8 + f * .2) + k * 7.7, s + 100 + k)) / t) ** 1.1) * (.12 + .88 * heat))
    lake = st(.3, .42, fbm(P * 2.6 + w * 1.4, 7, s + 70) * (.5 + .6 * heat)); glow = np.clip(np.maximum(v, lake * (.6 + .5 * fbm(P * 14, 5, s + 75))), 0, 1); C = o['pal']; k = lambda n: rgb(C[n])[:, None, None]; c = lerp(k('crust'), k('ash'), st(-.25, .35, big + fine * .4)); c = lerp(c, k('dust'), st(.15, .5, fbm(P * 3 + w * 2, 7, s + 33)) * .7) * (1 + fine * .4); h = big * .25 + np.maximum(0, fbm(P * 4 + w, 9, s + 40, .55, True)) * .2 + fine * .03 - glow * .05; h = craters(h.astype(F), 260, s, .08, .6); return c, h, .5 + glow * .5, clouds(P, lat, s + 200, 26, 3) * .6


def gas(id, P, lat, o):
    """A giant: jets that run east and west at different speeds, whirls between them, and everything carried along for a while."""
    s = o['seed']; r = np.random.default_rng(s); w, h = 2048, 1024; Q, la, lo = grid(w, h); psi = fbm(Q * np.array([4, 11, 4], F)[:, None, None], 3, s + 1, .3) * .017 + fbm(Q * np.array([12, 26, 12], F)[:, None, None], 2, s + 2, .3) * .0042
    for k in range(26):
        z = r.uniform(-.85, .85); a = r.uniform(-np.pi, np.pi); R = r.uniform(.018, .05); 
        if k == 0: z, a, R = -.34, 1.2, .15
        c = np.arcsin(z); dx = np.angle(np.exp(1j * (lo - a))) * np.cos(c); d2 = (dx / 1.7) ** 2 + (la - c) ** 2; psi += (.062 if k == 0 else .016 * r.choice([-1, 1])) * R / .05 * np.exp(-d2 / R ** 2)
    psi = gaussian_filter(psi, 2, mode=('nearest', 'wrap'))
    n = 9; jet = .62 * np.cos(la * 13.5 + .6 * np.sin(la * 5)) * np.exp(-(la / 1.1) ** 4) + .4 * np.exp(-(la / .12) ** 2); u = -np.gradient(psi, np.pi / h, axis=0) * -1; v = np.gradient(psi, 2 * np.pi / w, axis=1) / np.maximum(.2, np.cos(la)); u = u * .85 + jet; v = v * .85; u = u.astype(F); v = v.astype(F)
    Y, X = np.meshgrid(np.arange(H, dtype=F) * h / H, np.arange(W, dtype=F) * w / W, indexing='ij'); X, Y = X.copy(), Y.copy(); dt = .05
    for k in range(34):
        a = map_coordinates(u, [Y, X % w], order=1, mode='grid-wrap'); b = map_coordinates(v, [Y, X % w], order=1, mode='nearest'); X -= a * dt * w / (2 * np.pi); Y = np.clip(Y + b * dt * h / np.pi, 0, h - 1)
    sl = np.pi / 2 - (Y + .5) / h * np.pi; sn = (X + .5) / w * 2 * np.pi - np.pi; S = np.stack([np.sin(sn) * np.cos(sl), np.sin(sl), np.cos(sn) * np.cos(sl)]).astype(F); fil = fbm(S * np.array([7, 60, 7], F)[:, None, None], 6, s + 20, .58); puff = fbm(S * np.array([22, 34, 22], F)[:, None, None], 6, s + 26, .6); y = sl + fil * .045 + fbm(S * 4, 4, s + 30) * .06
    pal = [rgb(c) for c in o['bands']]; m = 60; stops = np.linspace(-1.6, 1.6, m); pick = r.integers(0, len(pal), m); tab = np.array([pal[i] * r.uniform(.86, 1.1) for i in pick]); fine = np.linspace(-1.6, 1.6, 1200); t2 = np.stack([gaussian_filter(np.interp(fine, stops, tab[:, k]), 7) for k in range(3)]); c = np.stack([np.interp(y, fine, t2[k]).astype(F) for k in range(3)]); c = c * (1 + fil * .26 + puff * .06); spot = np.exp(-((np.angle(np.exp(1j * (sn - 1.2))) * .94 / 1.75) ** 2 + (sl + .347) ** 2) / .0135); c = lerp(c, rgb(o['spot'])[:, None, None] * (1 + fil * .3), np.clip(spot * 1.2, 0, .9)); pole = st(1., 1.45, np.abs(lat)); c = lerp(c, rgb(o['pole'])[:, None, None] * (1 + puff * .3), pole * .8); return c, fil * .02, np.full_like(fil, .5), None


def moon(id, P, lat, o):
    s = 5; big = fbm(P * 1.5, 7, s, .55); fine = fbm(P * 16, 6, s + 4, .6); h = craters((big * .1 + fine * .012).astype(F), 2600, s, .24, 1.2); mare = st(.06, .3, fbm(P * 1.2 + vec(P * 2, 4, 9) * .3, 6, s + 9)); c = lerp(rgb('#9a958d'), rgb('#55534f'), mare[..., None]).transpose(2, 0, 1) * (1 + fine * .25 + np.clip(h, -.12, .12) * 1.5); return c, h, np.full_like(h, .5), None


def sky(out):
    """Behind everything: a band of faraway stars with its lanes of dust. The near ones are drawn by the game."""
    global W, H; W, H = 2048, 1024; x = (np.arange(W, dtype=F) + .5) / W * 2 - 1; y = 1 - (np.arange(H, dtype=F) + .5) / H * 2; a = np.pi * x[None] * np.ones((H, 1), F); P = np.stack([np.cos(a), np.sin(a), y[:, None] * 1.6 * np.ones((1, W), F)]).astype(F); w = vec(P * 1.6, 5, 7) * .5; b = P[2] + .28 * np.sin(a + .6) + w[2] * .35; core = np.exp(-(b / .34) ** 2) * (.45 + .55 * np.exp(-((a - .9) / 1.3) ** 2)); lane = st(.05, .42, fbm(P * 2.6 + w * 1.6, 9, 11, .57) + .34 * np.exp(-((b + .03) / .1) ** 2) - .06); mist = np.clip(core * (.8 + fbm(P * 6 + w * 3, 8, 21, .6)) * (1 - lane * .86), 0, 2); veil = st(.05, .6, fbm(P * 1.5 + w * 2, 8, 31, .55)) * .16; warm = rgb('#ffe3c4')[:, None, None]; cold = rgb('#8fa9e8')[:, None, None]; c = mist * lerp(cold, warm, st(.2, .9, core)) * .62 + veil * rgb('#4a5fb0')[:, None, None] * .35 + mist * lane * rgb('#a0503c')[:, None, None] * .5
    grain = st(.3, .75, noise(P * 150, 5) * 1.5) * mist * .4; Image.fromarray((np.clip(np.moveaxis(c + grain, 0, -1), 0, 1) ** (1 / 1.7) * 255).astype(np.uint8)).save(f'{out}/p_cielo_c.webp', quality=82, method=5); return 'cielo', [round(os.path.getsize(f'{out}/p_cielo_c.webp') / 1e3)]


EARTH = dict(sand='#b8925e', rust='#94653a', grass='#6f7238', wood='#24401d', taiga='#3a4630', rock='#6b5d4f', snow='#eef3f6', shelf='#1f7f8d', sea='#0c3a63', abyss='#061a3a')
ALIEN = dict(sand='#a99a63', rust='#7c6a3c', grass='#4c7a4a', wood='#134a3c', taiga='#2d5a50', rock='#5c5f56', snow='#e9f6ee', shelf='#3fb39a', sea='#0c5f5c', abyss='#05302f')
WORLDS = {
    '0': (ground, dict(seed=41, sea=60, cover=52, lights=1, pal=EARTH), 8), '6': (ground, dict(seed=87, sea=52, cover=46, lights=.8, pal=ALIEN), 8),
    '3': (rust, dict(seed=23, pal=dict(a='#8f4526', b='#c4753f', dark='#4a2a22', pale='#dba878', cap='#f1ece6')), 10), '2': (ice, dict(seed=61, pal=dict(blue='#a9cfe0', white='#eef6fa', deep='#4f8fb0', stain='#7d5a4a')), 7),
    '5': (lava, dict(seed=71, pal=dict(crust='#16110f', ash='#3a302c', dust='#5a4034')), 7), '1': (gas, dict(seed=13, bands=['#e9d6b2', '#c99a63', '#f3e8d0', '#a86f42', '#dcb98a', '#8a5636', '#efe0c4'], spot='#b4532e', pole='#8d7a6a'), 5),
    '4': (gas, dict(seed=33, bands=['#8f86c9', '#5b4c9a', '#c9c3ea', '#6d62b4', '#a79bd8', '#45387c', '#b9a6dc'], spot='#e6d3f2', pole='#4a4482'), 5), 'luna': (moon, {}, 9),
}


def one(a):
    id, out = a; global W, H
    if id == 'cielo': return sky(out)
    f, o, k = WORLDS[id]
    if id == 'luna': W, H = 2048, 1024
    P, lat, lon = grid(); c, h, m, n = f(id, P, lat, o); im = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)); w2, h2 = (1024, 512) if id == 'luna' else (2048, 1024); im(np.moveaxis(c, 0, -1)).save(f'{out}/p_{id}_c.webp', quality=84, method=5); sx, sy = slopes(gaussian_filter(h, .7), lat, k * .35); small = lambda a: np.asarray(Image.fromarray(a.astype(F)).resize((w2, h2), Image.BOX))
    if f is not gas: im(np.concatenate([small(sx) * .5 + .5, small(sy) * .5 + .5, small(m)])).save(f'{out}/p_{id}_m.webp', quality=o.get('q', 46), method=5)
    if n is not None: im(n).save(f'{out}/p_{id}_n.webp', quality=74, method=5)
    return id, [round(os.path.getsize(f'{out}/p_{id}_{x}.webp') / 1e3) for x in 'cmn' if os.path.exists(f'{out}/p_{id}_{x}.webp')]


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]; out = args[0] if args else os.path.join(HERE, '../../control/almacen/m'); os.makedirs(out, exist_ok=True); ids = args[1:] or [*WORLDS, 'cielo']
    with ProcessPoolExecutor(2) as ex:
        for r in ex.map(one, [(i, out) for i in ids]): print(*r, flush=True)
