"""Compara una prueba A-B-A-B-A (run_session.py --plan ab) con la predicción escrita antes de medir.

Uso:  python wide.py S08 && python ab_analyze.py S08 --test S08 [--json salida.json]

De cada bloque se usan los últimos 5 minutos. Cada B se compara con la media de la A de antes y la de después: así la deriva
de la habitación y del propio PC se cancela. Salen dos medidas independientes del mismo cambio (B1 y B2).
El procesador, pegado a su límite, no cambia de grados sino de vatios: se compara (base del chip − habitación) / vatios,
y se pasa a grados con la potencia de la S07 (91,6 W).
La sesión de tres cambios (--plan three) se analiza entera de una vez: cada bloque se compara con la A de antes y la de
después, repartidas según lo lejos que quedan en el tiempo.
  python wide.py S11 && python ab_analyze.py S11 --test three
El resto de piezas se pasa también a igual potencia del procesador, con los °C por vatio del modelo (cpu_watt_C, escritos
antes de medir): si el procesador baja de vatios, la placa y la memoria se enfrían por eso y no por el cambio.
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


THREE = {'T': 'S09_comb', 'Q': 'both-off', 'C': 'cpu-slow'}      # bloque de run_session.py --plan three -> predicción


def blocks(folder):
    meta = json.loads((folder / 'session.json').read_text(encoding='utf-8'))
    rows = list(csv.DictReader(open(folder / 'wide_1hz.csv', encoding='utf-8')))
    out = {}
    for p in meta['plan']:
        if p['phase'] in ('idle', 'cool'):
            continue
        w = [r for r in rows if max(p['start_s'], p['end_s'] - WINDOW_S) <= int(r['t']) < p['end_s']]
        m = {}
        for k, cols in COLS.items():
            v = [float(r[c]) for r in w for c in cols if r.get(c) not in ('', None)]
            if len(v) < 0.8 * len(w):
                raise SystemExit(f"{p['phase']}: faltan datos de {k}")
            m[k] = sum(v) / len(v)
        m['CPU'] = (m['CPU_BASE'] - meta['ambient_C']) / m['PPT'] * P_REF
        m['mid_s'] = p['end_s'] - WINDOW_S / 2
        out[p['phase']] = m
    return meta, out


def paired(b, letter='B'):
    """Cambio de cada bloque frente a la recta entre la A anterior y la siguiente (en A-B-A, la media de las dos)."""
    res = {}
    span = {i: (b[f'{letter}{i}']['mid_s'] - b[f'A{i}']['mid_s']) / (b[f'A{i + 1}']['mid_s'] - b[f'A{i}']['mid_s']) for i in (1, 2)}
    for k in ('GPU', 'GPU_RPM', 'CPU', 'VRM', 'CHIPSET', 'BOARD', 'RAM', 'PPT', 'rpm_cpu', 'rpm_bottom'):
        d = [b[f'{letter}{i}'][k] - (b[f'A{i}'][k] * (1 - span[i]) + b[f'A{i + 1}'][k] * span[i]) for i in (1, 2)]
        res[k] = {'mean': sum(d) / 2, 'each': d, 'spread': abs(d[0] - d[1]) / 2}
    return res


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('session')
    ap.add_argument('--test', required=True, help='S09 (o S08, S10): qué predicción se comprueba; three: los tres cambios')
    ap.add_argument('--pred', default=str(TERRA / 'modelo' / 'prediccion.json'))
    ap.add_argument('--root', default=str(TERRA / 'sesiones'))
    ap.add_argument('--json')
    a = ap.parse_args()
    meta, b = blocks(Path(a.root) / a.session)
    pred = json.loads(Path(a.pred).read_text(encoding='utf-8'))
    tests = THREE if a.test == 'three' else {'B': f'{a.test}_comb'}
    out = [check(paired(b, letter), pred, name, letter) for letter, name in tests.items()]
    if a.json:
        Path(a.json).write_text(json.dumps({'session': a.session, 'change': meta.get('change'), 'tests': out}, indent=1, ensure_ascii=False), encoding='utf-8')


def check(res, pred, name, letter):
    tol = pred['tolerance_C']
    rows = []
    print(f'--- {name}')
    for k, q in pred['predictions'][name].items():
        if k == 'GPU_RPM':
            continue
        raw = res[k]['mean']
        m = raw - (0 if k == 'CPU' else pred.get('cpu_watt_C', {}).get(k, 0) * res['PPT']['mean'])
        ok = q['lo'] - tol <= m <= q['hi'] + tol
        rows.append({'id': k, 'pred': q, 'meas': round(m, 2), 'raw': round(raw, 2), 'each': [round(x, 2) for x in res[k]['each']], 'ok': ok})
        print(f"{k:8} predicho {q['mid']:+.2f} [{q['lo']:+.2f}, {q['hi']:+.2f}]  medido {m:+.2f}  (sin corregir {raw:+.2f}; {letter}1 {res[k]['each'][0]:+.2f}, {letter}2 {res[k]['each'][1]:+.2f})  {'ACIERTA' if ok else 'FALLA'}")
    rpm = {k: round(res[k]['mean']) for k in ('rpm_cpu', 'rpm_bottom', 'GPU_RPM')}
    print(f"vatios del procesador {res['PPT']['mean']:+.1f} W · vueltas: procesador {rpm['rpm_cpu']:+d}, abajo {rpm['rpm_bottom']:+d}, gráfica {rpm['GPU_RPM']:+d}")
    return {'test': name, 'rows': rows, 'ppt_W': round(res['PPT']['mean'], 1), 'rpm': rpm}


if __name__ == '__main__':
    main()
