"""Modelo v5: calibración, prueba a ciegas y predicciones con su margen para S08, S09 y S10.

Uso:  python prereg_eval.py [--json salida.json] [--old]
      --old usa los casos de noviembre (ventilador de arriba a 2.200 rpm), para comparar

Protocolo, igual que en noviembre: las constantes salen de la S04 (sus tres fases); S05 a ciegas; las dos constantes del
canal del procesador se sacan de la S06 para predecir la S07 y al revés. Para predecir pruebas nuevas, de las dos.

Margen (5-95 %): 2.000 modelos posibles. En cada uno se sortea lo que no se sabe bien (cuánto pesa el disipador del
procesador, cómo mejora con el aire, cuánto manda la placa en la memoria y el error del CFD en el CAMBIO de aire y
de caudal), se recalibra con la S04 y se vuelve a predecir. Regla de acierto, fijada antes de medir: el cambio medido cae
dentro del margen ampliado en 0,5 °C (lo que varía repetir una prueba).
En S08, S09 y S10 con todo cargado, el margen cubre además no saber las vueltas del ventilador de arriba (widen_top_rpm).
"""
import argparse
import json
from pathlib import Path

import numpy as np

import compare
import model4 as M
import prereg as R
import whatif

PH = ('gpu', 'cpu', 'comb')
KEYS = ('GPU', 'CPU', 'VRM', 'CHIPSET', 'BOARD', 'RAM')
TOL = 0.5
OLD_TEST = {('S08', 'comb'): 'cpu-fan-max', ('S09', 'comb'): 'top-off', ('S10', 'comb'): 'top-in'}
OLD_EXTRA = {'bottom-out': 'bottom-out', 'both-flipped': 'both-flipped', 'bottom-slow': 'bottom-slow'}


def load_all(old=False):
    def get(f):
        return compare.load(f) if (Path(f) / 'results.json').exists() else None
    base = {f'{s}_{p}': get(R.old(s, p) if old else R.folder(s, p)) for s in ('S04', 'S05', 'S06', 'S07') for p in PH}
    tests = {(t, p): get(whatif.case_dir(OLD_TEST[t, p], 2.5) if old and (t, p) in OLD_TEST else R.folder('S07', p, t))
             for t in R.TESTS for p in PH}
    extra = {k: get(whatif.case_dir(OLD_EXTRA[k], 2.5) if old and k in OLD_EXTRA else R.folder('S07', 'comb', k)) for k in R.EXTRA}
    return base, tests, extra


def fit(base, meas):
    p = M.calibrate([(base[f'S04_{x}'], meas[f'S04_{x}']) for x in PH])
    duct = {s: M.calibrate_duct(p, [(base[f'{o}_{x}'], meas[f'{o}_{x}']) for o in src for x in PH])
            for s, src in (('S07', ('S06',)), ('S06', ('S07',)), ('new', ('S06', 'S07')))}
    return p, duct


def blind(base, meas):
    p, duct = fit(base, meas)
    cases, groups, part = {}, {'S05': [], 'S06': [], 'S07': [], 'sin_canal': []}, {}
    for s in ('S04', 'S05', 'S06', 'S07'):
        for x in PH:
            k = f'{s}_{x}'
            r, e = M.rows(M.predict_full(p, base[k], meas[k], duct.get(s)), meas[k])
            cases[k] = {'role': 'calib' if s == 'S04' else 'blind', 'rows': r, 'rms_C': e,
                        'P_GPU': round(meas[k]['P_GPU'], 1), 'P_CPU': round(meas[k]['P_CPU'], 1)}
            if s != 'S04':
                groups[s] += [q['err'] for q in r]
                for q in r:
                    part.setdefault(q['id'], []).append(q['err'])
            if s in ('S06', 'S07'):          # lo mismo sin las dos constantes del canal: para enseñarlo, no para usarlo
                groups['sin_canal'] += [q['err'] for q in M.rows(M.predict(p, base[k], meas[k]), meas[k])[0]]
    allb = groups['S05'] + groups['S06'] + groups['S07']
    rms = lambda v: round(float(np.sqrt(np.mean(np.square(v)))), 2)
    return {'params': p, 'duct': duct, 'cases': cases, 'blind_rms_C': rms(allb), 'blind_max_C': round(max(map(abs, allb)), 1),
            'blind_n': len(allb), 'blind_within_2C': round(float(np.mean(np.abs(allb) <= 2)), 3),
            'rms_by_session': {k: rms(v) for k, v in groups.items()}, 'rms_by_part': {k: rms(v) for k, v in part.items()}}


def predict_one(p, duct, cx, m, ref_rpm=None):
    """Predicción en las condiciones de la S07; con la gráfica cargada, su ventilador busca solo su punto."""
    if not M.gpu_on(m):
        return M.predict_full(p, cx, m, duct), None
    t_in, q = cx['GPU']
    n0 = cx['raw']['fans']['gpuFan1']['rpm']
    n = n0
    for _ in range(300):
        pr = M.predict_full(p, dict(cx, GPU=(t_in, q * n / n0)), m, duct)
        new = min(max(whatif.gpu_fan(pr['GPU']), whatif.GPU_RPM_RANGE[0]), whatif.GPU_RPM_RANGE[1])
        if abs(new - n) < 0.2:
            break
        n = 0.8 * n + 0.2 * new
    return pr, n


def mix(c0, c1, f_air, f_q, noise):
    """Caso de prueba con el cambio de aire y de caudal del CFD multiplicado por factores (error del CFD en el cambio)."""
    out = {'raw': c1['raw']}
    for k in KEYS:
        (t0, q0), (t1, q1) = c0[k], c1[k]
        t = t0 + (t1 - t0) * f_air + noise[k]
        out[k] = (t, None if q1 is None else q0 + (q1 - q0) * f_q)
    return out


def deltas(p, duct, c0, c1, m):
    a, na = predict_one(p, duct, c0, m)
    b, nb = predict_one(p, duct, c1, m)
    d = {k: b[k] - a[k] for k in KEYS if a.get(k) is not None and b.get(k) is not None}
    if na is not None:
        d['GPU_RPM'] = nb - na
    return d


def with_margin(base, meas, targets, n=2000, seed=7):
    """targets: {nombre: (caso de referencia, caso nuevo, medidas)} → cambio central y margen 5-95 %."""
    keep = (M.R_FIN_CPU, M.N_FIN, M.W_RAM)
    p, duct = fit(base, meas)
    mid = {k: deltas(p, duct['new'], *v) for k, v in targets.items()}
    rng = np.random.default_rng(seed)
    acc = {k: {q: [] for q in mid[k]} for k in targets}
    for _ in range(n):
        M.R_FIN_CPU, M.N_FIN, M.W_RAM = rng.uniform(0.14, 0.27), rng.uniform(0.5, 0.8), rng.uniform(0.55, 0.85)
        pi, di = fit(base, meas)
        f_air, f_q = rng.uniform(0.6, 1.4), rng.uniform(0.8, 1.2)
        gpu, board = rng.normal(0, 0.1), rng.normal(0, 0.2)
        noise = {'GPU': gpu, 'CPU': rng.normal(0, 0.1), 'VRM': board, 'CHIPSET': board, 'BOARD': board, 'RAM': rng.normal(0, 0.3)}
        # VRM, chipset y placa comparten aire: el mismo error para los tres. model4 lo lee de BOARD
        for k, (c0, c1, m) in targets.items():
            for q, v in deltas(pi, di['new'], c0, mix(c0, c1, f_air, f_q, noise), m).items():
                acc[k][q].append(v)
    M.R_FIN_CPU, M.N_FIN, M.W_RAM = keep
    out = {}
    for k in targets:
        out[k] = {}
        for q, v in acc[k].items():
            lo, hi = np.percentile(v, [5, 95])
            d = 0 if q == 'GPU_RPM' else 2
            out[k][q] = {'mid': round(mid[k][q], d), 'lo': round(float(lo), d), 'hi': round(float(hi), d)}
    return out


def widen_top_rpm(pred, meas, n):
    """Devuelve el error a ciegas con el ventilador de arriba a tope. El ventilador de arriba gira a unas 1.400 rpm según la señal, pero no está medido. Se repite el cálculo entero
    (calibración incluida) con él a tope y el margen pasa a cubrir los dos. El valor central no se toca."""
    base, tests, extra = load_all(old=True)
    c10 = R.folder('S07', 'comb', 'S10-top2200')
    cases = {'S08_comb': tests['S08', 'comb'], 'S09_comb': tests['S09', 'comb'], 'bottom-slow': extra['bottom-slow'],
             'both-off': extra['both-off'],          # con los dos parados da igual: solo cambia el punto de partida
             'S10_comb': compare.load(c10) if (c10 / 'results.json').exists() else None}
    b = blind(base, meas)
    print(f"arriba a 2.200 rpm: a ciegas rms={b['blind_rms_C']}")
    alt = with_margin(base, meas, {k: (base['S07_comb'], c, meas['S07_comb']) for k, c in cases.items() if c}, n)
    for k, v in alt.items():
        for q, r in v.items():
            t = pred[k][q]
            t.update(top_max_mid=r['mid'], lo=min(t['lo'], r['lo']), hi=max(t['hi'], r['hi']))
        print(f'{k:14} margen con las dos', '  '.join(f"{q} {r['mid']:+g} [{r['lo']:+g}, {r['hi']:+g}]" for q, r in pred[k].items()))
    return b['blind_rms_C']


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--json')
    ap.add_argument('--old', action='store_true')
    ap.add_argument('-n', type=int, default=2000)
    a = ap.parse_args()
    base, tests, extra = load_all(a.old)
    missing = [k for k, v in base.items() if v is None]
    if missing:
        raise SystemExit(f'faltan casos base: {missing}')
    meas = {k: R.phase_steady(k[:3], R.FULL.get(k[4:], k[4:])) for k in base}
    b = blind(base, meas)
    print(f"a ciegas: n={b['blind_n']} rms={b['blind_rms_C']} máx={b['blind_max_C']} ±2 °C: {b['blind_within_2C']:.0%}  por sesión {b['rms_by_session']}  por pieza {b['rms_by_part']}")
    tg = {f'{t}_{x}': (base[f'S07_{x}'], c, meas[f'S07_{x}']) for (t, x), c in tests.items() if c}
    tg.update({k: (base['S07_comb'], c, meas['S07_comb']) for k, c in extra.items() if c})
    pred = with_margin(base, meas, tg, a.n)
    for k, v in pred.items():
        print(f'{k:14}', '  '.join(f"{q} {r['mid']:+g} [{r['lo']:+g}, {r['hi']:+g}]" for q, r in v.items()))
    if not a.old:
        b['blind_rms_top_max_C'] = widen_top_rpm(pred, meas, a.n)
    base_abs = {}
    p, duct = fit(base, meas)
    # °C por vatio del procesador según el modelo, para comparar a igual potencia (el procesador cambia de vatios solo)
    m0 = meas['S07_comb']
    hot, cold = (predict_one(p, duct['new'], base['S07_comb'], dict(m0, P_CPU=m0['P_CPU'] + s))[0] for s in (5, -5))
    per_watt = {k: round((hot[k] - cold[k]) / 10, 3) for k in KEYS}
    print('°C por vatio del procesador', per_watt)
    for x in PH:
        m = meas[f'S07_{x}']
        base_abs[x] = {'P_GPU': round(m['P_GPU'], 1), 'P_CPU': round(m['P_CPU'], 1), 'ambient_C': m['ambient_C'],
                       'cpu_K_per_W': round((m['CPU_BASE'] - m['ambient_C']) / m['P_CPU'], 4),
                       'meas': {k: round(M.meas_of(m, k), 1) for k in KEYS}, 'rpm_gpu': round(m['rpm_gpu'])}
    # aire en los puntos donde irían las sondas (sale del CFD tal cual)
    probes = {x: {'gpu_in': round(base[f'S07_{x}']['GPU'][0], 1), 'cpu_in': round(base[f'S07_{x}']['CPU'][0], 1),
                  'top_out': round(base[f'S07_{x}']['raw']['zone_T_C']['topFan'], 1)} for x in PH}
    print('sondas', probes)
    if a.json:
        if Path(a.json).exists():        # lo ya escrito no cambia: solo se añaden casos nuevos
            pred.update(json.loads(Path(a.json).read_text(encoding='utf-8'))['predictions'])
        out = dict(b, cpu_watt_C=per_watt, tolerance_C=TOL, predictions=pred, s07=base_abs, probes=probes,
                   air_in={k: {q: round(c[q][0], 1) for q in ('GPU', 'CPU')} for k, c in base.items()}, top_rpm={k: R.top_rpm(k[:3], k[4:]) for k in base})
        Path(a.json).write_text(json.dumps(out, indent=1, ensure_ascii=False), encoding='utf-8')


if __name__ == '__main__':
    main()
