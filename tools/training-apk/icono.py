"""Dibuja el icono en píxeles y escribe los tres vectores de Android: fondo, dibujo y silueta. Uso: python icono.py [vista.png]"""
import sys

P = 2  # dp por píxel: 54 x 54 píxeles en el lienzo de 108. Lo seguro es un círculo de 33 píxeles en el centro.
N = 108 // P
HEART = """
.....#####.......#####.....
...#########...#########...
..###########.###########..
.#########################.
.#########################.
###########################
###########################
###########################
###########################
###########################
###########################
.#########################.
.#########################.
..#######################..
...#####################...
....###################....
.....#################.....
......###############......
.......#############.......
........###########........
.........#########.........
..........#######..........
...........#####...........
............###............
.............#.............""".strip().split('\n')
OUT, DEEP, MID, MAIN, LIGHT, SHINE = '#1B0A3F', '#7A22D6', '#9A3CF5', '#BC5CFF', '#DDA0FF', '#F6EBFF'
IRON, IRON_LIGHT, IRON_DARK = '#E9DDFF', '#FFFFFF', '#A78BDB'

heart = {(x, y) for y, row in enumerate(HEART) for x, c in enumerate(row) if c == '#'}
w, h = len(HEART[0]), len(HEART)
ox, oy = (N - w) // 2, (N - h) // 2 + 1
heart = {(x + ox, y + oy) for x, y in heart}

def grow(s, corners=False):
    near = [(1, 0), (-1, 0), (0, 1), (0, -1)] + ([(1, 1), (1, -1), (-1, 1), (-1, -1)] if corners else [])
    return s | {(x + a, y + b) for x, y in s for a, b in near}

def box(x, y, a, b):
    return {(i, j) for i in range(x, x + a) for j in range(y, y + b)}

# La mancuerna, de lado a lado del corazón: tope, disco pequeño, disco grande y barra. Es simétrica alrededor de c.
c, m = N / 2, oy + 11
def pair(dx, wide, tall):
    return box(int(c + dx), m - tall // 2, wide, tall) | box(int(c - dx - wide), m - tall // 2, wide, tall)
bar, big, small, tip = box(int(c) - 9, m - 1, 18, 3), pair(9, 3, 11), pair(12, 2, 7), pair(14, 2, 3)
bell = bar | big | small | tip

art = {}
for p in grow(heart) | grow(bell): art[p] = OUT
for x, y in heart:
    edge_r = (x + 1, y) not in heart or (x + 2, y) not in heart or (x, y + 1) not in heart or (x + 1, y + 1) not in heart
    edge_l = (x - 1, y) not in heart or (x, y - 1) not in heart
    d = (x - ox) / w + (y - oy) / h
    art[x, y] = DEEP if edge_r and d > .75 else LIGHT if edge_l and d < .95 else MID if d > 1.12 or (d > .98 and (x + y) % 2) else MAIN
for x, y in box(ox + 4, oy + 3, 4, 2) | box(ox + 3, oy + 4, 2, 3): art[x, y] = SHINE
for p in grow(bell): art[p] = OUT
for part in (bar, big, small, tip):
    xs = {x for x, _ in part}; top, low = min(y for _, y in part), max(y for _, y in part)
    for x, y in part:
        left = (x - 1, y) not in part
        art[x, y] = IRON_DARK if y == low or (part is not bar and (x + 1, y) not in part) else IRON_LIGHT if y == top or left else IRON

def ground(x, y):
    # Morado que se aclara hacia arriba, a escalones y con trama, como en los juegos antiguos.
    tones = ['#5B21B6', '#4C1A9E', '#3E1486', '#310F6E', '#270B5A']
    t = y / N * 4.4 - .1; k = int(max(0, t)); f = max(0, t) - k
    return tones[min(4, k + (1 if f > .8 or (f > .55 and (x + y) % 2) else 0))]

def path(pixels):
    out, seen = [], set()
    for x, y in sorted(pixels, key=lambda p: (p[1], p[0])):
        if (x, y) in seen: continue
        a = 1
        while (x + a, y) in pixels and (x + a, y) not in seen: a += 1
        b = 1
        while all((i, y + b) in pixels and (i, y + b) not in seen for i in range(x, x + a)): b += 1
        seen |= box(x, y, a, b); out.append(f'M{x*P},{y*P}h{a*P}v{b*P}h-{a*P}z')
    return ''.join(out)

def vector(name, layers):
    body = '\n'.join(f'    <path android:fillColor="{color}" android:pathData="{path(px)}" />' for color, px in layers)
    open(f'res/drawable/{name}.xml', 'w', encoding='utf-8', newline='\n').write(
        '<?xml version="1.0" encoding="utf-8"?>\n<!-- Generado por icono.py -->\n<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">\n' + body + '\n</vector>\n')

def by_color(pixels, first):
    groups = {}
    for p, color in pixels.items(): groups.setdefault(color, set()).add(p)
    # El color de abajo va entero: así no se ven rendijas entre píxeles.
    return [(first, set(pixels))] + [(k, v) for k, v in groups.items() if k != first]

back = {(x, y): ground(x, y) for x in range(N) for y in range(N)}
vector('fondo_icono', by_color(back, '#3E1486'))
vector('corazon', by_color(art, OUT))
vector('silueta', [('#FFFFFFFF', (heart - grow(bell)) | bell)])

if len(sys.argv) > 1:
    from PIL import Image, ImageDraw
    rgb = lambda s: tuple(int(s[i:i + 2], 16) for i in (1, 3, 5))
    S, full = 12, Image.new('RGB', (N * 12, N * 12))
    d = ImageDraw.Draw(full)
    for (x, y), color in {**back, **art}.items(): d.rectangle([x * S, y * S, x * S + S - 1, y * S + S - 1], fill=rgb(color))
    a = N * S // 6; seen = full.crop((a, a, N * S - a, N * S - a)); n = seen.size[0]
    sheet = Image.new('RGB', (n * 2 + 260, n + 40), '#20242c')
    for i, r in enumerate((n // 2, n // 4)):
        mask = Image.new('L', (n, n), 0); ImageDraw.Draw(mask).rounded_rectangle([0, 0, n - 1, n - 1], r, fill=255); sheet.paste(seen, (20 + i * (n + 20), 20), mask)
        for j, q in enumerate((144, 72)):
            sheet.paste(seen.resize((q, q), Image.LANCZOS), (n * 2 + 60 + i * 0, 20 + i * 240 + j * 160), mask.resize((q, q), Image.LANCZOS))
    sheet.save(sys.argv[1])
