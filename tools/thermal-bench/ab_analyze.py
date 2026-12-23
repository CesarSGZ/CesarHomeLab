"""Compara una prueba A-B-A-B-A (run_session.py --plan ab) con la predicción escrita antes de medir.

Uso:  python wide.py S08 && python ab_analyze.py S08 --test S08 [--json salida.json]

De cada bloque se usan los últimos 5 minutos. Cada B se compara con la media de la A de antes y la de después: así la deriva
de la habitación y del propio PC se cancela. Salen dos medidas independientes del mismo cambio (B1 y B2).
El procesador, pegado a su límite, no cambia de grados sino de vatios: se compara (base del chip − habitación) / vatios,
y se pasa a grados con la potencia de la S07 (91,6 W).
Acierta si el cambio medido cae dentro del margen predicho ampliado en la tolerancia (0,5 °C). La regla no se toca después.
"""
import argparse
import csv
import json
import os
from pathlib import Path

TERRA = Path(os.environ['USERPROFILE']) / 'Desktop' / 'Claude' / 'Datos' / 'Terra'
WINDOW_S = 300
P_REF = 91.6
COLS = {'GPU': ['smi_t'], 'VRM': ['vrm_mos'], 'CHIPSET': ['chipset'], 'BOARD': ['board_sys1'], 'RAM': ['ram1', 'ram3'],
        'GPU_RPM': ['gpu_fan1_rpm'], 'PPT': ['cpu_ppt'], 'CPU_BASE': ['cpu_base'], 'rpm_cpu': ['cpu_fan_rpm'], 'rpm_bottom': ['sys1_fan_rpm']}


def blocks(folder):
    meta = json.loads((folder / 'session.json').read_text(encoding='utf-8'))
    rows = list(csv.DictReader(open(folder / 'wide_1hz.csv', encoding='utf-8')))
    out = {}
    for p in meta['plan']:
        if p['phase'][0] not in 'AB':
            continue
        w = [r for r in rows if max(p['start_s'], p['end_s'] - WINDOW_S) <= int(r['t']) < p['end_s']]
        m = {}
        for k, cols in COLS.items():
            v = [float(r[c]) for r in w for c in cols if r.get(c) not in ('', None)]
            if len(v) < 0.8 * len(w):
                raise SystemExit(f"{p['phase']}: faltan datos de {k}")
            m[k] = sum(v) / len(v)
        m['CPU'] = (m['CPU_BASE'] - meta['ambient_C']) / m['PPT'] * P_REF
        out[p['phase']] = m
    return meta, out


def paired(b):
    res = {}
    for k in ('GPU', 'GPU_RPM', 'CPU', 'VRM', 'CHIPSET', 'BOARD', 'RAM', 'PPT', 'rpm_cpu'):
        d = [b[f'B{i}'][k] - (b[f'A{i}'][k] + b[f'A{i + 1}'][k]) / 2 for i in (1, 2)]
        res[k] = {'mean': sum(d) / 2, 'each': d, 'spread': abs(d[0] - d[1]) / 2}
    return res


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('session')
    ap.add_argument('--test', required=True, help='S08, S09 o S10: qué predicción se comprueba')
    ap.add_argument('--pred', default=str(TERRA / 'modelo' / 'prediccion.json'))
    ap.add_argument('--root', default=str(TERRA / 'sesiones'))
    ap.add_argument('--json')
    a = ap.parse_args()
    meta, b = blocks(Path(a.root) / a.session)
    res = paired(b)
    pred = json.loads(Path(a.pred).read_text(encoding='utf-8'))
    tol = pred['tolerance_C']
    rows = []
    for k, q in pred['predictions'][f'{a.test}_comb'].items():
        if k == 'GPU_RPM':
            continue
        m = res[k]['mean']
        ok = q['lo'] - tol <= m <= q['hi'] + tol
        rows.append({'id': k, 'pred': q, 'meas': round(m, 2), 'each': [round(x, 2) for x in res[k]['each']], 'ok': ok})
        print(f"{k:8} predicho {q['mid']:+.2f} [{q['lo']:+.2f}, {q['hi']:+.2f}]  medido {m:+.2f}  (B1 {res[k]['each'][0]:+.2f}, B2 {res[k]['each'][1]:+.2f})  {'ACIERTA' if ok else 'FALLA'}")
    print(f"vatios del procesador {res['PPT']['mean']:+.1f} W · su ventilador {res['rpm_cpu']['mean']:+.0f} rpm · ventilador de la gráfica {res['GPU_RPM']['mean']:+.0f} rpm")
    if a.test == 'S08' and res['rpm_cpu']['mean'] < 150:
        print('OJO: el ventilador del procesador no subió como tocaba; la prueba no vale.')
    if a.json:
        Path(a.json).write_text(json.dumps({'session': a.session, 'test': a.test, 'change': meta.get('change'), 'rows': rows}, indent=1, ensure_ascii=False), encoding='utf-8')


if __name__ == '__main__':
    main()
