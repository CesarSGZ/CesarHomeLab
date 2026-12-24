"""Modelo v5: ventilador de arriba con sus vueltas reales, y predicciones escritas ANTES de medir (S08, S09, S10).

Uso:  python prereg.py --run          simula lo que falte, de uno en uno (se puede cortar y relanzar)
      python prereg.py --streams      saca de la S04 y la S07 las líneas de aire del visor de la web
Después: prereg_eval.py --json → publish_prereg.py; y thermal-bench/dynfit.py --v5 --json → publish_prereg.py --dyn

Qué cambia frente a la campaña de noviembre: allí el ventilador de arriba se supuso a tope (2.200 rpm) porque la placa
no da una lectura válida de «Sistema 2». Esa lectura es falsa en valor (~9.000 rpm) pero sigue segundo a segundo a la del
ventilador de abajo (correlación 0,77-0,99 en S01-S07) y no a la del procesador (~0,2): los dos reciben la misma señal.
Con la misma señal, dos Noctua PWM giran a la misma fracción de su máximo: arriba = abajo · 2200 / 1850 (~1.400 rpm).

Cada prueba nueva cambia UNA cosa sobre el montaje de hoy (S07, los dos canales), con las tres fases de siempre:
  S08  ventilador del procesador al 100 % (2.200 rpm). RETIRADA el 24-12: el de este PC da unas 1.900 a tope y a plena
       carga ya va ahí solo, así que no hay nada que cambiar
  S09  ventilador de arriba parado
  S10  ventilador de arriba metiendo aire
Segundo ventilador en el procesador: presión ×1,25 y ×1,5 además del ×2 ideal (pegados rinden menos que la suma).
"""
import argparse
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import os

from campaign import DATA, HERE, PV, REPO, run
from make_case import phase_steady

CELL, EXT = 2.5, 36
CASOS = DATA / 'cfd-casos'
OUT = CASOS / 'modelo-v5-2.5mm'
PHASES = ('comb', 'cpu', 'gpu')
FULL = {'comb': 'combined'}
TOP_PER_BOTTOM = 2200 / 1850

TESTS = {'S08': ['--rpm', 'CPU_FAN=2200'], 'S09': ['--rpm', 'TOP_FAN=1'], 'S10': ['--flip', 'TOP_FAN']}


def two_fans(factor, rpm=None):
    o = ['--fan-model', 'CPU_FAN=NF-A9x14-x2', '--fan-spec', f'NF-A9x14-x2=2200,50.5,{16.1 * factor:.3f}']
    return o + (['--rpm', f'CPU_FAN={rpm}'] if rpm else [])


EXTRA = {'pp150': two_fans(1.5), 'pp125': two_fans(1.25), 'pp150-1650': two_fans(1.5, 1650),
         'bottom-out': ['--flip', 'BOTTOM_FAN'], 'both-flipped': ['--flip', 'TOP_FAN', '--flip', 'BOTTOM_FAN'],
         'bottom-slow': ['--rpm', 'BOTTOM_FAN=800'],
         # Los otros dos cambios de la sesión de tres (run_session.py --plan three), que se hacen por programa
         'both-off': ['--rpm', 'TOP_FAN=1', '--rpm', 'BOTTOM_FAN=1'], 'cpu-slow': ['--rpm', 'CPU_FAN=1400']}

# Las vueltas del ventilador de arriba se deducen, no se miden. La misma prueba con él a tope (2.200 rpm, lo supuesto en
# noviembre) da el otro extremo: el margen publicado cubre los dos. S08 y S09 a tope ya existen de noviembre; la S10 no
# vale de allí (el caudal de un ventilador del revés se leía con el signo cambiado), así que se repite.
TOP_MAX = {'S10-top2200': ['--rpm', 'TOP_FAN=2200', '--flip', 'TOP_FAN']}


def folder(sid, ph, tag=''):
    return OUT / f'terra-{sid}_{ph}-{CELL:g}mm{"-" + tag if tag else ""}'


def old(sid, ph):
    """Caso de noviembre con la misma malla: de ahí se arranca en caliente."""
    if ph == 'comb':
        return CASOS / 'campana-ext-2.5mm' / f'terra-{sid}-2.5mm-{sid}'
    return CASOS / 'fases-2.5mm' / f'terra-{sid}_{ph}-2.5mm'


def top_rpm(sid, ph):
    return round(phase_steady(sid, FULL.get(ph, ph))['rpm_bottom'] * TOP_PER_BOTTOM)


def simulate(sid, ph, tag, opts, warm):
    target = folder(sid, ph, tag)
    if (target / 'results.json').exists():
        return
    if target.exists():            # se cortó a medias: se empieza de cero
        shutil.rmtree(target)
    base = [] if any(o.startswith('TOP_FAN=') for o in opts) else ['--rpm', f'TOP_FAN={top_rpm(sid, ph)}']
    run([sys.executable, HERE / 'make_case.py', '--config', f'{sid}_{ph}', '--cell', CELL, '--ext', EXT, '--grille-k', 1.0,
         *([f'--tag=-{tag}'] if tag else []), '--out', OUT, *base, *opts], stdout=subprocess.DEVNULL)
    run([sys.executable, HERE / 'run_case.py', target, '--np', '8', '--loops', '4', '--iters', '400', '--warm', warm],
        stdout=subprocess.DEVNULL)
    for p in target.glob('processor*'):        # solo hace falta la última iteración para arrancar otros
        ts = sorted((t for t in p.iterdir() if re.fullmatch(r'\d+', t.name) and t.name != '0'), key=lambda t: int(t.name))
        for t in ts[:-1]:
            shutil.rmtree(t)
    print('listo', target.name, flush=True)


def run_all():
    for ph in PHASES:
        simulate('S07', ph, '', [], old('S07', ph))
    for test, opts in TESTS.items():
        for ph in PHASES:
            simulate('S07', ph, test, opts, folder('S07', ph))
    for sid in ('S04', 'S06', 'S05'):
        for ph in PHASES:
            simulate(sid, ph, '', [], old(sid, ph))
    for tag, opts in {**EXTRA, **TOP_MAX}.items():
        simulate('S07', 'comb', tag, opts, folder('S07', 'comb'))


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--run', action='store_true')
    ap.add_argument('--streams', action='store_true')
    a = ap.parse_args()
    if a.run:
        run_all()
    if a.streams:
        for sid in ('S04', 'S07'):
            run([PV, HERE / 'export_streams.py', folder(sid, 'comb'), REPO / 'control' / 'data' / 'cfd' / f'{sid.lower()}-streams.bin', '700'],
                env=dict(os.environ, PYTHONIOENCODING='utf8'))
