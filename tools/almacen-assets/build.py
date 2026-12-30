"""Muelle 9: turns scanned models and surfaces (Poly Haven, CC0) into the small packs the game loads.

py tools/almacen-assets/build.py <folder with modelos/ texturas/ luces/> [id ...]

One pack per model (control/almacen/m/<id>.m9): a JSON head, then the mesh (fewer triangles, same outline) and its three pictures in WebP.
What goes in and how small is in list.json. Surfaces go out as <id>_c, _n and _m.webp and the light as a small RGBE picture.
"""
import heapq, io, json, os, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'control', 'almacen', 'm')
KIND = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def matrix(n, shut=()):
    if any(k in n.get('name', '') for k in shut):
        n = {**n, 'rotation': [0, 0, 0, 1]}
    if 'matrix' in n:
        return np.array(n['matrix'], float).reshape(4, 4).T
    x, y, z, w = n.get('rotation', [0, 0, 0, 1])
    r = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    m = np.eye(4)
    m[:3, :3] = r * np.array(n.get('scale', [1, 1, 1]))
    m[:3, 3] = n.get('translation', [0, 0, 0])
    return m


def read(path, only=None, shut=()):
    """Every piece of the model, one mesh per material."""
    g = json.load(open(path, encoding='utf8'))
    base = os.path.dirname(path)
    bufs = [open(os.path.join(base, b['uri']), 'rb').read() for b in g['buffers']]

    def acc(i):
        a = g['accessors'][i]
        v = g['bufferViews'][a['bufferView']]
        t, n = KIND[a['componentType']], WIDE[a['type']]
        off, step = v.get('byteOffset', 0) + a.get('byteOffset', 0), v.get('byteStride', 0)
        size = np.dtype(t).itemsize * n
        raw = bufs[v['buffer']]
        if step and step != size:
            return np.stack([np.frombuffer(raw, t, n, off + k * step) for k in range(a['count'])])
        return np.frombuffer(raw, t, a['count'] * n, off).reshape(-1, n)

    parts = {}

    def walk(i, m):
        n = g['nodes'][i]
        m = m @ matrix(n, shut)
        if 'mesh' in n and (not only or any(o in n.get('name', '') for o in only)):
            q = np.linalg.inv(m[:3, :3]).T
            for p in g['meshes'][n['mesh']]['primitives']:
                a = p['attributes']
                P = acc(a['POSITION']) @ m[:3, :3].T + m[:3, 3]
                N = acc(a['NORMAL']) @ q.T
                N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
                U = acc(a['TEXCOORD_0']).astype(float)
                I = acc(p['indices']).reshape(-1, 3).astype(int)
                parts.setdefault(p.get('material', 0), []).append((P, N, U, I))
        for c in n.get('children', []):
            walk(c, m)

    for r in g['scenes'][g.get('scene', 0)]['nodes']:
        walk(r, np.eye(4))
    out = []
    for k, l in parts.items():
        at, I = 0, []
        for P, N, U, J in l:
            I.append(J + at)
            at += len(P)
        out.append((g['materials'][k], *(np.concatenate([x[j] for x in l]) for j in range(3)), np.concatenate(I)))

    def picture(mat, what):
        t = mat.get('normalTexture') if what == 'n' else mat.get('pbrMetallicRoughness', {}).get('baseColorTexture' if what == 'c' else 'metallicRoughnessTexture')
        return os.path.join(base, g['images'][g['textures'][t['index']]['source']]['uri']) if t else None

    return out, picture


def simplify(P, U, I, want):
    """Quadric edge collapse onto one end. The seams of the picture and the open edges only slide along themselves."""
    key = np.round(P / (np.ptp(P, axis=0).max() + 1e-9) * 2e5).astype(np.int64)
    _, first, weld = np.unique(key, axis=0, return_index=True, return_inverse=True)
    weld = weld.reshape(-1)
    X = P[first]
    T = [tuple(t) for t in I.tolist() if len({weld[t[0]], weld[t[1]], weld[t[2]]}) == 3]
    W = weld.tolist()
    Q = np.zeros((len(X), 4, 4))
    F = [set() for _ in range(len(X))]
    for i, t in enumerate(T):
        a, b, c = (X[W[k]] for k in t)
        n = np.cross(b - a, c - a)
        s = np.linalg.norm(n)
        if s > 1e-12:
            n = n / s
            q = np.append(n, -n @ a)
            K = np.outer(q, q) * s
            for k in t:
                Q[W[k]] += K
        for k in t:
            F[W[k]].add(i)
    alive = [True] * len(T)
    left = len(T)
    X1 = np.c_[X, np.ones(len(X))]
    H, stamp = [], [0] * len(X)

    def near(u):
        o = {}
        for f in F[u]:
            for k in T[f]:
                w = W[k]
                if w != u:
                    o[w] = o.get(w, 0) + 1
        return o

    def push(u):
        best = None
        for v in near(u):
            c = float(X1[v] @ (Q[u] + Q[v]) @ X1[v]) + 1e-9 * float(((X[u] - X[v]) ** 2).sum())
            if best is None or c < best[0]:
                best = (c, v)
        N = near(u)
        for v in N:
            c = float(X1[v] @ (Q[u] + Q[v]) @ X1[v]) + 1e-9 * float(((X[u] - X[v]) ** 2).sum())
            if c <= best[0] * 4 + 1e-12:
                heapq.heappush(H, (c, u, v, stamp[u], stamp[v]))

    for u in range(len(X)):
        if F[u]:
            push(u)
    while left > want and H:
        c, u, v, a, b = heapq.heappop(H)
        if stamp[u] != a or stamp[v] != b or not F[u] or not F[v]:
            continue
        N = near(u)
        if v not in N:
            continue
        rim = [w for w, k in N.items() if k == 1]
        if rim and N[v] != 1:
            continue
        both = [f for f in F[u] if any(W[k] == v for k in T[f])]
        go = {}
        for f in both:
            wu = next(k for k in T[f] if W[k] == u)
            go.setdefault(wu, next(k for k in T[f] if W[k] == v))
        rest = [f for f in F[u] if f not in both]
        ok, new = True, []
        for f in rest:
            t = T[f]
            wu = next(k for k in t if W[k] == u)
            if wu not in go:
                ok = False
                break
            n = tuple(go[k] if k == wu else k for k in t)
            p, q, r = (X[W[k]] for k in t)
            p2, q2, r2 = (X[W[k]] for k in n)
            n0, n1 = np.cross(q - p, r - p), np.cross(q2 - p2, r2 - p2)
            d = float(n0 @ n1)
            if d < 0.25 * float(np.linalg.norm(n0) * np.linalg.norm(n1)):
                ok = False
                break
            new.append((f, n))
        if not ok:
            continue
        for f in both:
            alive[f] = False
            left -= 1
            for k in T[f]:
                F[W[k]].discard(f)
        for f, n in new:
            T[f] = n
            F[v].add(f)
        F[u] = set()
        Q[v] += Q[u]
        stamp[u] += 1
        stamp[v] += 1
        push(v)
        for w in near(v):
            c = float(X1[v] @ (Q[w] + Q[v]) @ X1[v]) + 1e-9
            heapq.heappush(H, (c, w, v, stamp[w], stamp[v]))
    return np.array([t for i, t in enumerate(T) if alive[i]], int)


def webp(im, n, q):
    if max(im.size) != n:
        im = im.resize((n, n) if im.size[0] == im.size[1] else (n * im.size[0] // max(im.size), n * im.size[1] // max(im.size)), Image.LANCZOS)
    b = io.BytesIO()
    im.save(b, 'WEBP', quality=q, method=6)
    return b.getvalue()


def model(job):
    src, name, o = job
    parts, picture = read(f"{src}/modelos/{o.get('from', name)}/{o.get('from', name)}.gltf", o.get('nodes'), o.get('shut', ()))
    parts = [p for p in parts if not any(s in p[0]['name'].lower() for s in o.get('drop', ['glass'])) or p[0]['name'].lower().endswith(tuple(o.get('keep', ['~'])))]
    turn = np.radians(o.get('turn', [0, 0, 0]))
    R = np.eye(3)
    for ax, t in enumerate(turn):
        c, s = np.cos(t), np.sin(t)
        m = np.eye(3)
        i, j = [(1, 2), (2, 0), (0, 1)][ax]
        m[i, i], m[i, j], m[j, i], m[j, j] = c, -s, s, c
        R = m @ R
    allp = np.concatenate([p[1][np.unique(p[4])] for p in parts]) @ R.T
    lo, hi = allp.min(0), allp.max(0)
    if 'fit' in o:
        w, h = o['fit']
        k = min(h / (hi[1] - lo[1]), w / max(hi[0] - lo[0], hi[2] - lo[2]))
    else:
        k = o.get('scale', 2.6)
    mid = np.array([(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2])
    total = sum(len(p[4]) for p in parts)
    head, blob, n = {'parts': [], 'box': [round(float(x), 4) for x in np.concatenate([(lo - mid) * k, (hi - mid) * k])]}, [], 0

    def add(b):
        nonlocal n
        b = bytes(b) + b'\0' * (-len(b) % 4)
        blob.append(b)
        n += len(b)
        return n - len(b)

    done = 0
    for mat, P, N, U, I in parts:
        P = (P @ R.T - mid) * k
        N = N @ R.T
        want = o.get('tris', 3000)
        if total > want:
            I = simplify(P, U, I, max(60, int(want * len(I) / total)))
        used, I2 = np.unique(I, return_inverse=True)
        P, N, U, I2 = P[used], N[used], U[used], I2.reshape(-1)
        a, b = P.min(0), P.max(0)
        qp = np.round((P - a) / (b - a + 1e-9) * 65535).astype('<u2')
        qn = np.round(np.c_[N, np.zeros(len(N))] * 127).astype('i1')
        ua, ub = U.min(0), U.max(0)
        qu = np.round((U - ua) / (ub - ua + 1e-9) * 65535).astype('<u2')
        s = {'n': len(P), 'i': len(I2), 'lo': [float(x) for x in a], 'hi': [float(x) for x in b], 'ulo': [float(x) for x in ua], 'uhi': [float(x) for x in ub], 'p': add(qp.tobytes()), 'nn': add(qn.tobytes()), 'u': add(qu.tobytes()), 'ix': add(I2.astype('<u2' if len(P) < 65536 else '<u4').tobytes()), 'tex': {}}
        done += len(I2) // 3
        if mat.get('alphaMode') == 'MASK':
            s['cut'] = 1
        size = o.get('tex', 512)
        for w, q in (('c', 82), ('n', 86), ('m', 80)):
            f = picture(mat, w)
            if f:
                im = Image.open(f)
                im = im.convert('RGBA' if w == 'c' and s.get('cut') else 'RGB')
                if w == 'c':
                    a = np.asarray(im.convert('RGB'), float) / 255
                    px = a[np.clip((U[:, 1] % 1 * a.shape[0]).astype(int), 0, a.shape[0] - 1), np.clip((U[:, 0] % 1 * a.shape[1]).astype(int), 0, a.shape[1] - 1)] ** 2.2
                    g, sat = px @ [.2126, .7152, .0722], (px.max(1) - px.min(1)) / (px.max(1) + .002)
                    s['lum'] = [round(float(np.percentile(g, 65)), 4), round(float(np.percentile(g[sat > .45], 65)) if (sat > .45).sum() > 40 else float(np.percentile(g, 65)), 4)]
                d = webp(im, size if w == 'c' else o.get('tex2', size), q)
                s['tex'][w] = [add(d), len(d)]
        head['parts'].append(s)
    j = json.dumps(head, separators=(',', ':')).encode()
    j += b' ' * (-len(j) % 4)
    with open(f'{OUT}/{name}.m9', 'wb') as f:
        f.write(len(j).to_bytes(4, 'little') + j + b''.join(blob))
    return f"{name:28} {total:7} -> {done:6} tris  {os.path.getsize(f'{OUT}/{name}.m9') // 1024:5} KB  {[round(float(x), 2) for x in (hi - lo) * k]}"


def surface(job):
    src, name, o = job
    t = 0
    for a, b, q in (('Diffuse', 'c', 80), ('nor_gl', 'n', 82), ('arm', 'm', 76)):
        d = webp(Image.open(f"{src}/texturas/{name}_{a}.jpg").convert('RGB'), o.get('tex', 1024) if b != 'm' else 512, q)
        open(f'{OUT}/{name}_{b}.webp', 'wb').write(d)
        t += len(d)
    c = np.asarray(Image.open(f"{src}/texturas/{name}_Diffuse.jpg").convert('RGB').resize((1, 1), Image.BOX))[0, 0]
    return f'{name:28} {t // 1024:5} KB  media {c.tolist()}'


def light(job):
    src, name, o = job
    d = open(f'{src}/luces/{name}.hdr', 'rb').read()
    i = d.index(b'\n\n') + 2
    j = d.index(b'\n', i)
    s = d[i:j].split()
    h, w = int(s[1]), int(s[3])
    p, im = j + 1, np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        p += 4
        for c in range(4):
            x = 0
            while x < w:
                k = d[p]
                if k > 128:
                    im[y, x:x + k - 128, c] = d[p + 1]
                    x += k - 128
                    p += 2
                else:
                    im[y, x:x + k, c] = np.frombuffer(d, np.uint8, k, p + 1)
                    x += k
                    p += 1 + k
    f = im[..., :3].astype(float) * np.exp2(im[..., 3:].astype(float) - 136)
    k = w // 256
    f = f[:h // k * k].reshape(h // k, k, 256, k, 3).mean((1, 3))
    f = np.minimum(f, 60)
    f /= f.mean()
    e = np.ceil(np.log2(f.max(2) + 1e-9))
    q = np.dstack([np.clip(f / np.exp2(e)[..., None] * 255, 0, 255), e + 128]).astype(np.uint8)
    # As an opaque picture: colour above, exponent below, so nothing is lost on the way through a canvas.
    Image.fromarray(np.vstack([q[..., :3], np.repeat(q[..., 3:], 3, 2)])).save(f'{OUT}/{name}.webp', lossless=True, method=6)
    return f"{name:28} {os.path.getsize(f'{OUT}/{name}.webp') // 1024:5} KB"


def run(j):
    try:
        return {'m': model, 's': surface, 'l': light}[j[0]](j[1:])
    except Exception as e:
        import traceback
        return f'MAL {j[2]} {traceback.format_exc()[-300:]}'


if __name__ == '__main__':
    src, only = sys.argv[1], sys.argv[2:]
    L = json.load(open(f'{HERE}/list.json', encoding='utf8'))
    os.makedirs(OUT, exist_ok=True)
    jobs = [(k, src, n, o) for k, g in (('m', 'models'), ('s', 'surfaces'), ('l', 'lights')) for n, o in L[g].items() if not only or n in only]
    with ProcessPoolExecutor(8) as ex:
        for r in ex.map(run, jobs):
            print(r, flush=True)
