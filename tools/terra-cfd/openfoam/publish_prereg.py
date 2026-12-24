"""Publica el modelo v5 en la web: story.prediction (escrita antes de medir), story.whatif y la comparación a ciegas.

Uso:  python publish_prereg.py [prediccion.json] [--written 2026-12-23]

Lee lo que calcula prereg_eval.py --json (no simula nada) y sustituye a la parte de régimen de publish_final.py, que
queda como registro de noviembre. Los textos de conclusiones, ideas y pasos se escriben a mano en el JSON de la web.
Una predicción ya publicada (story.prediction.locked) no se vuelve a escribir: solo se le añade lo medido.
"""
import argparse
import json
import os
from pathlib import Path

HERE = Path(__file__).resolve().parent
SUMMARY = HERE.parents[2] / 'control' / 'data' / 'terra-thermal-summary.json'
DATA = Path(os.environ['USERPROFILE']) / 'Desktop' / 'Claude' / 'Datos' / 'Terra'
WI_PARTS = ('CPU', 'GPU', 'RAM', 'BOARD')

TESTS = [
    dict(id='S08', parts=('CPU', 'BOARD', 'GPU'), es='Ventilador del procesador al máximo', en='CPU fan flat out',
         why_es='De unas 1.950 a 2.200 rpm. Es el único cambio gratis que debería enfriar el procesador.',
         why_en='From about 1,950 to 2,200 rpm. It is the only free change that should cool the CPU.',
         see_es='A plena carga el termómetro casi no se moverá: el procesador gasta la mejora en subir unos 2 W. La bajada se calcula a igual potencia.',
         see_en='At full load the reading will barely move: the CPU spends the gain on about 2 W more. The drop is worked out at equal power.'),
    dict(id='S09', parts=('CPU', 'GPU', 'RAM'), es='Ventilador de arriba parado', en='Top fan stopped',
         why_es='Con los canales puestos quizá sobra. Si es así, un ruido menos.',
         why_en='With the ducts fitted it may be unnecessary. If so, one noise less.',
         see_es='Si nada sube medio grado, se puede dejar parado.',
         see_en='If nothing rises by half a degree, it can stay off.'),
    dict(id='S10', parts=('GPU', 'RAM', 'BOARD'), optional=True, es='Ventilador de arriba metiendo aire', en='Top fan blowing in',
         why_es='El modelo dice que la gráfica sube un poco y la memoria baja un poco. Hay que darle la vuelta a mano.',
         why_en='The model says the GPU goes up a little and the RAM comes down a little. The fan has to be turned round by hand.',
         see_es='No enfría el PC y los cambios son pequeños: es la que menos enseña de las tres.',
         see_en='It does not cool the PC and the changes are small: the least telling of the three.'),
]

# Pruebas que se añaden a una predicción ya publicada, antes de medirlas y sin tocar las demás: --add both-off cpu-slow
LATER = [
    dict(id='both-off', parts=('RAM', 'BOARD', 'GPU'), es='Los dos ventiladores de la caja parados', en='Both case fans stopped',
         why_es='Es lo más silencioso que admite este montaje sin tocar los chips.',
         why_en='The quietest this build can get without touching the chips.',
         see_es='El de abajo es el que enfría la memoria: aquí se ve cuánto.',
         see_en='The bottom fan is the one cooling the RAM: this shows by how much.'),
    dict(id='cpu-slow', parts=('CPU', 'BOARD', 'RAM'), es='Ventilador del procesador a 1.400 rpm', en='CPU fan at 1,400 rpm',
         why_es='A plena carga va a unas 1.900. Es el cambio que más debería notarse, así que es el que más exige al modelo.',
         why_en='At full load it runs at about 1,900. It should be the clearest change, so it asks the most of the model.',
         see_es='El procesador ya va pegado a su límite: perderá vatios, no ganará grados. La diferencia se calcula a igual potencia.',
         see_en='The CPU already sits at its limit: it will lose watts, not gain degrees. The difference is worked out at equal power.'),
]

WHATIF = [
    ('pp125', dict(es='Segundo ventilador en el procesador, caso prudente', en='Second CPU fan, cautious case',
     note_es='Otro NF-A9x14 detrás del primero. Dos ventiladores pegados rinden menos que la suma: aquí se cuenta un 25 % más de presión. Falta ver si cabe en el canal.',
     note_en='Another NF-A9x14 behind the first. Two fans back to back give less than the sum: this counts 25 % more pressure. Whether it fits in the duct is still open.')),
    ('pp150', dict(es='Segundo ventilador en el procesador, caso bueno', en='Second CPU fan, good case',
     note_es='Lo mismo con un 50 % más de presión, lo mejor que cabe esperar con los dos tan juntos. Dos ventiladores iguales suenan unos 3 dB más que uno.',
     note_en='The same with 50 % more pressure, the best to expect with the two so close. Two equal fans are about 3 dB louder than one.')),
    ('pp150-1650', dict(es='Segundo ventilador, los dos a 1.650 rpm', en='Second CPU fan, both at 1,650 rpm',
     note_es='El segundo ventilador usado para bajar el ruido en vez de la temperatura.',
     note_en='The second fan used to cut noise instead of temperature.')),
    ('S09_comb', dict(free=True, es='Ventilador de arriba parado', en='Top fan stopped',
     note_es='El aire caliente sale igual por la rejilla de arriba, empujado por el de abajo y por la gráfica.',
     note_en='The hot air still leaves through the top grille, pushed by the bottom fan and the GPU.')),
    ('S10_comb', dict(free=True, es='Ventilador de arriba metiendo aire', en='Top fan blowing in',
     note_es='Entra aire frío sobre la memoria, pero empuja contra lo que expulsa la gráfica.',
     note_en='Cool air reaches the RAM, but it pushes against what the GPU blows out.')),
    ('bottom-out', dict(free=True, es='Ventilador de abajo sacando aire', en='Bottom fan blowing out',
     note_es='El de abajo es el que trae aire fresco a la placa y la memoria: al revés, lo pierden.',
     note_en='The bottom fan is what brings fresh air to the board and RAM: reversed, they lose it.')),
    ('both-flipped', dict(free=True, es='Los dos ventiladores de la caja al revés', en='Both case fans reversed',
     note_es='Los dos efectos anteriores a la vez.', note_en='Both effects above at once.')),
    ('bottom-slow', dict(free=True, es='Ventilador de abajo a 800 rpm', en='Bottom fan at 800 rpm',
     note_es='Menos ruido abajo, a costa de menos aire fresco para la memoria.',
     note_en='Less noise at the bottom, at the cost of less fresh air for the RAM.')),
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('json', nargs='?', default=str(DATA / 'modelo' / 'prediccion.json'))
    ap.add_argument('--written')
    ap.add_argument('--add', nargs='+', choices=[t['id'] for t in LATER], help='añade pruebas nuevas a la predicción publicada')
    ap.add_argument('--dyn', help='salida de dynfit.py --v5 --json: cambia las curvas minuto a minuto')
    a = ap.parse_args()
    v = json.loads(Path(a.json).read_text(encoding='utf-8'))
    d = json.loads(SUMMARY.read_text(encoding='utf-8'))
    s = d['story']
    P = v['predictions']
    q = lambda k, part: {x: round(P[k][part][x], 1) for x in ('mid', 'lo', 'hi')}

    if a.add:
        have = {t['id'] for t in s['prediction']['tests']}
        if have & set(a.add) or not a.written:
            raise SystemExit(f'ya publicadas: {sorted(have & set(a.add))}; hace falta --written')
        s['prediction']['tests'][1:1] = [{**{k: x for k, x in t.items() if k != 'parts'}, 'status': 'pending', 'written': a.written,
                                          'parts': [{'id': k, **q(t['id'], k)} for k in t['parts']]} for t in LATER if t['id'] in a.add]
        SUMMARY.write_text(json.dumps(d, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        print('añadidas', a.add)
        return
    if s.get('prediction', {}).get('locked'):
        raise SystemExit('la predicción publicada está cerrada: no se cambia después de escribirla')
    tests = [{**{k: x for k, x in t.items() if k != 'parts'}, 'status': 'pending',
              'parts': [{'id': k, **q(f"{t['id']}_comb", k)} for k in t['parts']]} for t in TESTS if f"{t['id']}_comb" in P]
    s['prediction'] = {'written': a.written or s['updated'], 'tolerance_C': v['tolerance_C'],
                       **{k: v[k] for k in ('blind_rms_C', 'blind_n', 'blind_within_2C', 'blind_max_C', 'rms_by_session', 'rms_by_part', 'blind_rms_top_max_C')},
                       'air': {'S04': {'gpu_in': v['air_in']['S04_comb']['GPU'], 'cpu_in': v['air_in']['S04_comb']['CPU']},
                               'S07': {'gpu_in': v['air_in']['S07_comb']['GPU'], 'cpu_in': v['air_in']['S07_comb']['CPU']}},
                       'tests': tests}
    s['whatif'] = {**{k: s['whatif'][k] for k in ('cell_mm', 'recommendation_es', 'recommendation_en')},
                   'rows': [{'id': k, **t, 'values': {p: q(k, p) for p in WI_PARTS}} for k, t in WHATIF if k in P]}

    fm = s['final_model']
    calib = [q['err'] for k, c in v['cases'].items() if k.startswith('S04') for q in c['rows']]
    err = {'S04': round((sum(e * e for e in calib) / len(calib)) ** 0.5, 2), **v['rms_by_session']}
    for e in next(m for m in fm['models'] if m['id'] == 'MDL-CFD-STEADY-03')['errors']:
        e['value_C'] = err[e['es'][:3]]
    rows = fm['coupling']['rows']
    for r in rows:
        c = v['cases'][r['case']]
        r.update(rows=c['rows'], rms_C=c['rms_C'])
    s['final_model']['coupling']['rms_C'] = v['blind_rms_C']
    for m in d['model_lineage']:
        if m['id'] == 'MDL-CFD-STEADY-03':
            m['validation_rmse_C'] = v['blind_rms_C']
            m['score_rows'] = [{'label_en': f'{x} (blind)', 'rmse_C': v['rms_by_session'][x], 'fit_pct': None} for x in ('S07', 'S06', 'S05')]
    if a.dyn:
        dyn = json.loads(Path(a.dyn).read_text(encoding='utf-8'))['sessions']
        for x in s['final_model']['dynamic']['sessions']:
            y = dyn[x['id']]
            x.update(gpu_rmse=y['gpu_rmse'], cpu_rmse=y['cpu_rmse'], trace={k: y['trace'][k] for k in x['trace']})
        for e in next(m for m in fm['models'] if m['id'] == 'MDL-SYS-DYN-03')['errors']:
            e['value_C'] = dyn[e['es'][:3]]['gpu_rmse' if 'gráfica' in e['es'] else 'cpu_rmse']
        for m in d['model_lineage']:
            if m['id'] == 'MDL-SYS-DYN-03':
                for r in m['score_rows']:
                    sid, chip = r['label_en'].split()
                    r.update(rmse_C=dyn[sid][f'{chip.lower()}_rmse'], fit_pct=dyn[sid][f'{chip.lower()}_fit_pct'])
    SUMMARY.write_text(json.dumps(d, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print('ok', [t['id'] for t in tests], [r['id'] for r in s['whatif']['rows']])


if __name__ == '__main__':
    main()
