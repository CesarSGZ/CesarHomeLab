"""Terra thermal bench: run one standard session and log everything at 1 Hz.

Usage:
  python run_session.py --id S01 --config BASE [--ambient 26.5] [--dry]

Standard session (71 min): 5 idle | 12 GPU | 10 cool | 12 CPU | 10 cool |
12 combined (CPU first, GPU joins after 3 min) | 10 cool.
--dry compresses it to ~5 min to check the pipeline.

Paired session (95 min), to test ONE fan change against today's build inside the same run:
  python run_session.py --id S08 --config AB-CPU-FAN --ambient 20 --plan ab --change "Pon el ventilador del procesador al 100 por cien"
5 idle | 25 A | 15 B | 15 A | 15 B | 15 A | 5 cool, CPU and GPU loaded from the first A to the last.
A = as always, B = with the change. The PC says out loud when to switch. ab_analyze.py compares B with the A before and after.
With --fans the change is made by fans.py (one administrator prompt at the start) and nobody has to be there:
  python run_session.py --id S09 --config AB-TOP-OFF --ambient 20 --plan ab --fans top-off

Three changes in one run (147 min, always with fans.py): T top fan off, Q both case fans off, C CPU fan at ~1,400 rpm.
  python run_session.py --id S11 --config TRES-CAMBIOS --ambient 20 --plan three

Outputs go to Desktop/Claude/Datos/Terra/sesiones/<id>/:
  gpu.csv (nvidia-smi), hwinfo.csv (CPU/board temps, power, fans; if HWiNFO shared
  memory is on), markers.csv (real load start/end), session.json (plan + metadata).
"""
import argparse
import csv
import json
import os
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA = Path(os.environ['USERPROFILE']) / 'Desktop' / 'Claude' / 'Datos' / 'Terra' / 'sesiones'
MATLAB = r'C:\Program Files\MATLAB\R2026a\bin\matlab.exe'
LIMITS = {'cpu': 95.0, 'gpu': 88.0, 'ram': 75.0, 'vrm': 95.0}

STANDARD = [  # (phase, start_s, end_s, loads)
    ('idle', 0, 300, []),
    ('gpu', 300, 1020, ['gpu']),
    ('cool_gpu', 1020, 1620, []),
    ('cpu', 1620, 2340, ['cpu']),
    ('cool_cpu', 2340, 2940, []),
    ('combined', 2940, 3660, ['cpu', 'gpu@180']),
    ('cool_combined', 3660, 4260, []),
]
DRY = [
    ('idle', 0, 20, []),
    ('gpu', 20, 80, ['gpu']),
    ('cool_gpu', 80, 110, []),
    ('cpu', 110, 170, ['cpu']),
    ('cool_cpu', 170, 200, []),
    ('combined', 200, 260, ['cpu', 'gpu@20']),
    ('cool_combined', 260, 290, []),
]
PAIRED = [
    ('idle', 0, 300, []),
    ('A1', 300, 1800, ['cpu@0+5100', 'gpu@180+4920']),
    ('B1', 1800, 2700, []),
    ('A2', 2700, 3600, []),
    ('B2', 3600, 4500, []),
    ('A3', 4500, 5400, []),
    ('cool', 5400, 5700, []),
]
# Tres cambios en una sola sesión de 147 min, cada uno dos veces y en espejo: la deriva se cancela alrededor de A2.
def three(idle=60, first=1500, block=900):
    """`first`: primera A. Con el PC ya caliente y cargado bastan 12 min; en frío, 25."""
    start, names = idle + first, ('T1', 'Q1', 'C1', 'A2', 'C2', 'Q2', 'T2', 'A3')
    load = first + block * len(names)
    return [('idle', 0, idle, []), ('A1', idle, start, [f'cpu@0+{load}', f'gpu@{0 if first < 1500 else 30}+{load if first < 1500 else load - 30}']),
            *[(p, start + block * i, start + block * (i + 1), []) for i, p in enumerate(names)],
            ('cool', idle + load, idle + load + 60, [])]


THREE = three()
THREE_DRY = [(p, s // 60, e // 60, []) for p, s, e, _ in THREE]     # sin carga: solo comprueba los cambios
THREE_ORDERS = {'T': 'top-off', 'Q': 'both-off', 'C': 'cpu-slow'}
PAIRED_DRY = [
    ('idle', 0, 20, []),
    ('A1', 20, 80, ['cpu@0+240', 'gpu@10+230']),
    ('B1', 80, 125, []),
    ('A2', 125, 170, []),
    ('B2', 170, 215, []),
    ('A3', 215, 260, []),
    ('cool', 260, 330, []),        # nvidia-smi writes its file in ~30 s chunks: leave time for A3 to land
]
# A-B-A-B-A con una sola carga, 54 min: dice de qué chip viene el calor que mueve un cambio de ventiladores.
CPU_ONLY = [
    ('idle', 0, 60, []),
    ('A1', 60, 780, ['cpu@0+3120']),
    ('B1', 780, 1380, []),
    ('A2', 1380, 1980, []),
    ('B2', 1980, 2580, []),
    ('A3', 2580, 3180, []),
    ('cool', 3180, 3240, []),
]
FAN_PYTHON = Path(os.environ['USERPROFILE']) / 'Desktop' / 'Claude' / 'Cache' / 'fan-venv' / 'Scripts' / 'python.exe'   # con pythonnet
GPU_FIELDS = 'timestamp,temperature.gpu,power.draw,fan.speed,clocks.sm,utilization.gpu,pstate,clocks_event_reasons.active'


def log(msg):
    print(f'[{datetime.now():%H:%M:%S}] {msg}', flush=True)


def say(text):
    """Avisa en voz alta (y por pantalla) de que toca cambiar el ventilador. Si no hay voz, no pasa nada."""
    log(f'>>> {text}')
    safe = text.replace("'", "''")
    subprocess.Popen(['powershell', '-NoProfile', '-Command',
                      "[console]::beep(880,400); Add-Type -AssemblyName System.Speech; "
                      f"$v = New-Object System.Speech.Synthesis.SpeechSynthesizer; $v.Speak('{safe}'); $v.Speak('{safe}')"],
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=subprocess.CREATE_NO_WINDOW)


def start_matlab(kind, start_epoch, duration, markers):
    cmd = f"addpath('{HERE.as_posix()}'); load_worker('{kind}', {start_epoch:.3f}, {duration:.1f}, '{markers.as_posix()}')"
    args = [MATLAB, '-batch', cmd]
    if kind == 'gpu':
        args.insert(1, '-singleCompThread')
    return subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                            creationflags=subprocess.CREATE_NO_WINDOW)


def hwinfo_reader():
    sys.path.insert(0, str(HERE))
    try:
        import hwinfo_sm
        hwinfo_sm.read_all()
        return hwinfo_sm
    except Exception as exc:  # noqa: BLE001 - report and continue GPU-only
        log(f'HWiNFO not available ({exc}); CPU temperatures will NOT be logged')
        return None


def start_fans(wait=90):
    """Arranca fans.py como administrador y espera a que conteste."""
    sys.path.insert(0, str(HERE))
    import fans
    if not fans.state():
        log('pidiendo permiso de administrador para mover los ventiladores')
        subprocess.run(['powershell', '-NoProfile', '-Command',
                        f"Start-Process '{FAN_PYTHON}' -Verb RunAs -WindowStyle Hidden -ArgumentList '\"{HERE / 'fans.py'}\" --serve'"],
                       check=True, creationflags=subprocess.CREATE_NO_WINDOW)
    limit = time.time() + wait
    while not fans.state():
        if time.time() > limit:
            raise SystemExit('fans.py no contesta; la prueba no empieza')
        time.sleep(0.5)
    return fans


def cpu_temp(rows):
    for row in rows:
        if row['type'] == 'temp' and row['label'].startswith('CPU (Tctl/Tdie)'):
            return row['value']
    return None


def gpu_temp(rows):
    """Live reading for the safety limit: gpu.csv reaches the disk up to ~40 s late."""
    return next((r['value'] for r in rows if r['type'] == 'temp' and r['label'] == 'Temperatura de la GPU'), None)


def over_limit(rows):
    """RAM y VRM no se protegen solos como el procesador: con los ventiladores de la caja parados, se vigilan aquí."""
    for key, label in (('ram', 'SPD Hub Temperatura'), ('vrm', 'VRM MOS')):
        t = max((r['value'] for r in rows if r['type'] == 'temp' and r['label'] == label), default=None)
        if t is not None and t >= LIMITS[key]:
            return f'{key.upper()} {t:.0f} C >= limit'
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--id', required=True)
    ap.add_argument('--config', required=True)
    ap.add_argument('--ambient', type=float)
    ap.add_argument('--notes', default='')
    ap.add_argument('--dry', action='store_true')
    ap.add_argument('--plan', choices=['standard', 'ab', 'three'], default='standard')
    ap.add_argument('--cpu-only', action='store_true', help='with --plan ab: only the CPU is loaded, 54 min')
    ap.add_argument('--warm', action='store_true', help='with --plan three: the PC is already hot and loaded, so the first A is 12 min')
    ap.add_argument('--change', default='', help='what to switch for the B blocks, said out loud')
    ap.add_argument('--back', default='Vuelve a dejar el ventilador como estaba')
    ap.add_argument('--fans', choices=['cpu-max', 'cpu-slow', 'top-off', 'both-off'], help='let fans.py make the change in the B blocks')
    a = ap.parse_args()
    if a.fans and a.plan != 'ab':
        ap.error('--fans needs --plan ab')
    if a.cpu_only and (a.plan != 'ab' or a.dry):
        ap.error('--cpu-only needs --plan ab, without --dry')
    if a.plan == 'ab' and not (a.change or a.fans):
        ap.error('--plan ab needs --change or --fans')

    orders = THREE_ORDERS if a.plan == 'three' else {'B': a.fans} if a.fans else {}
    if a.plan == 'three':
        plan = THREE_DRY if a.dry else three(10, 720) if a.warm else THREE
    else:
        plan = (PAIRED_DRY if a.dry else CPU_ONLY if a.cpu_only else PAIRED) if a.plan == 'ab' else (DRY if a.dry else STANDARD)
    out = DATA / a.id
    out.mkdir(parents=True, exist_ok=False)
    markers = out / 'markers.csv'
    markers.write_text('kind,start_epoch,end_epoch,iterations\n')
    hw = hwinfo_reader()
    if orders and not hw:
        raise SystemExit('--fans needs HWiNFO: without the CPU temperature the fans are not touched')
    fans = start_fans() if orders else None
    fan_since = fan_ok = time.time()

    lead = 45 if not a.dry else 30  # MATLAB start-up margin before t0
    t0 = time.time() + lead
    meta = {'id': a.id, 'config': a.config, 'ambient_C': a.ambient, 'ambient_source': 'user' if a.ambient else 'pending',
            'notes': a.notes, 'plan_type': a.plan, 'change': a.change or a.fans, 'fans': orders, 'dry_run': a.dry, 't0_epoch': t0,
            't0_local': datetime.fromtimestamp(t0).isoformat(timespec='seconds'),
            'plan': [{'phase': p, 'start_s': s, 'end_s': e, 'loads': l} for p, s, e, l in plan],
            'hwinfo': hw is not None, 'limits_C': LIMITS, 'aborted': None}
    (out / 'session.json').write_text(json.dumps(meta, indent=2))

    gpu_log = subprocess.Popen(['nvidia-smi', f'--query-gpu={GPU_FIELDS}', '--format=csv,nounits', '-lms', '1000',
                                '-f', str(out / 'gpu.csv')], creationflags=subprocess.CREATE_NO_WINDOW)

    # Schedule every load: launch MATLAB `lead` seconds before its phase starts.
    pending = []
    for phase, s, e, loads in plan:
        for load in loads:
            kind, _, offset = load.partition('@')
            offset, _, length = offset.partition('+')        # 'gpu@180' = 180 s late; 'gpu@180+4920' = and for 4920 s
            begin = s + float(offset or 0)
            pending.append({'kind': kind, 'phase': phase, 'start': t0 + begin, 'duration': float(length) if length else e - begin})
    pending.sort(key=lambda item: item['start'])
    running = []

    hw_file = open(out / 'hwinfo.csv', 'w', newline='', encoding='utf8') if hw else None
    hw_csv = csv.writer(hw_file) if hw_file else None
    if hw_csv:
        hw_csv.writerow(['epoch', 'sensor', 'label', 'type', 'unit', 'value'])

    end = t0 + plan[-1][2]
    log(f'session {a.id} ({a.config}) starts at {meta["t0_local"]}, ends ~{datetime.fromtimestamp(end):%H:%M}')
    current = None
    try:
        while time.time() < end:
            now = time.time()
            live_gpu = None
            while pending and pending[0]['start'] - lead <= now:
                job = pending.pop(0)
                running.append(start_matlab(job['kind'], job['start'], job['duration'], markers))
                log(f"launched {job['kind']} load for phase {job['phase']}")
            phase = next((p for p, s, e, _ in plan if t0 + s <= now < t0 + e), None)
            if phase != current and phase:
                log(f'phase -> {phase}')
                fan_since = fan_ok = now
                if fans:
                    pass                                   # lo cambia fans.py, sin avisos
                elif phase[0] == 'B':
                    say(a.change)
                elif phase in ('A2', 'A3'):
                    say(a.back)
                current = phase
            if fans:
                want = orders.get(phase[0], 'normal') if phase else 'normal'
                fans.send(want)
                got = fans.state()
                if got and got['aplicada'] == want:
                    fan_ok = now
                elif got and got['motivo'] or now - fan_ok > 8:      # un fallo suelto de lectura no corta la prueba
                    raise RuntimeError(f"fans: wanted {want}, got {got and (got['aplicada'], got['motivo'])}")
            if hw:
                try:
                    _, rows = hw.read_all()
                    for row in rows:
                        if row['type'] in ('temp', 'fan', 'power', 'usage'):
                            hw_csv.writerow([f'{now:.3f}', row['sensor'], row['label'], row['type'], row['unit'], f"{row['value']:.3f}"])
                    live_gpu = gpu_temp(rows)
                    t = cpu_temp(rows)
                    if over_limit(rows):
                        raise RuntimeError(over_limit(rows))
                    if t is not None and t >= LIMITS['cpu']:
                        raise RuntimeError(f'CPU {t:.1f} C >= limit')
                except RuntimeError:
                    raise
                except Exception as exc:  # noqa: BLE001
                    log(f'HWiNFO read failed: {exc}')
            gpu_t = live_gpu if live_gpu is not None else last_gpu_temp(out / 'gpu.csv')
            if gpu_t is not None and gpu_t >= LIMITS['gpu']:
                raise RuntimeError(f'GPU {gpu_t:.0f} C >= limit')
            time.sleep(max(0.0, 1.0 - (time.time() - now)))
    except (RuntimeError, KeyboardInterrupt) as exc:
        meta['aborted'] = str(exc)
        log(f'ABORT: {exc}')
    finally:
        for proc in running:
            if proc.poll() is None:            # matlab.exe es un lanzador: hay que cerrar también lo que ha abierto
                subprocess.run(['taskkill', '/T', '/F', '/PID', str(proc.pid)], capture_output=True)
        gpu_log.terminate()
        if fans:
            fans.send('quit')                              # deja los ventiladores en manos de la placa
        if hw_file:
            hw_file.close()
        meta['finished_local'] = datetime.now().isoformat(timespec='seconds')
        (out / 'session.json').write_text(json.dumps(meta, indent=2))
    log(f'done -> {out}')


def last_gpu_temp(path):
    try:
        with open(path, 'rb') as fh:
            fh.seek(0, 2)
            fh.seek(max(0, fh.tell() - 400))
            line = fh.read().decode('utf8', 'ignore').strip().splitlines()[-1]
        return float(line.split(',')[1])
    except Exception:  # noqa: BLE001
        return None


if __name__ == '__main__':
    main()
