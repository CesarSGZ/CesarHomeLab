"""Cambia los ventiladores de la placa por programa durante una prueba, sin tocar el PC.

Usa la LibreHardwareMonitorLib que trae FanControl y el controlador PawnIO. Va como administrador:
  <python con pythonnet> fans.py --probe           lista los controles y prueba cada orden unos segundos
  <python con pythonnet> fans.py --serve           obedece a run_session.py hasta que este termina

Órdenes: 'normal' (manda la placa), 'top-off' (el del chipset parado, no el de arriba), 'both-off' (chipset y abajo parados),
'cpu-slow' (procesador a unas 1.400 rpm), 'cpu-max' (procesador al 100 %) y 'quit'.
Seguridad: vuelve a 'normal' si nadie renueva la orden en 10 s, si el procesador llega a 90 °C, si deja de
leerse su temperatura y al salir. Si el proceso se mata a la fuerza, el último valor se queda puesto hasta reiniciar.
"""
import argparse
import json
import os
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
LINK = Path(os.environ['USERPROFILE']) / 'Desktop' / 'Claude' / 'Datos' / 'Terra' / 'ventiladores'
LIB = Path(os.environ['ProgramFiles(x86)']) / 'FanControl'
# orden -> {control de la placa: %}. Controles: 0 procesador, 1 abajo, 2 chipset (no el de arriba: visto el 25-12-2026; 'top-off' para el del chipset y 'both-off' el de abajo y el del chipset). 69 %: ~1.400 rpm en el ensayo sin carga, 1.541 en la S11 a plena carga
ORDERS = {'normal': {}, 'cpu-max': {0: 100.0}, 'cpu-slow': {0: 69.0}, 'top-off': {2: 0.0}, 'both-off': {1: 0.0, 2: 0.0}}
STALE_S = 10
CPU_LIMIT = 90.0


def decide(order, age_s, cpu_c):
    """Orden que se aplica de verdad y el motivo si no es la pedida."""
    if order not in ORDERS:
        return 'normal', f'orden desconocida: {order}'
    if order == 'normal':
        return 'normal', None
    if age_s > STALE_S:
        return 'normal', 'nadie renueva la orden'
    if cpu_c is None:
        return 'normal', 'no se lee la temperatura del procesador'
    if cpu_c >= CPU_LIMIT:
        return 'normal', f'procesador a {cpu_c:.0f} °C'
    return order, None


def send(order):
    """La orden se escribe entera y de golpe; su fecha sirve de latido."""
    LINK.mkdir(parents=True, exist_ok=True)
    tmp = LINK / 'orden.tmp'
    tmp.write_text(order, encoding='utf-8')
    try:
        os.replace(tmp, LINK / 'orden.txt')
    except PermissionError:          # la está leyendo el otro proceso: se renueva al segundo siguiente
        pass


def state(max_age=5):
    """Último estado del servidor, o None si no hay servidor vivo."""
    try:
        s = json.loads((LINK / 'estado.json').read_text(encoding='utf-8'))
        return s if time.time() - s['epoch'] <= max_age else None
    except (OSError, ValueError, KeyError):
        return None


class Board:
    def __init__(self):
        import pythonnet
        cfg = LINK / 'runtimeconfig.json'
        cfg.write_text(json.dumps({'runtimeOptions': {'tfm': 'net10.0', 'framework': {'name': 'Microsoft.WindowsDesktop.App', 'version': '10.0.0'}}}))
        pythonnet.load('coreclr', runtime_config=str(cfg))
        import clr
        sys.path.append(str(LIB))
        clr.AddReference(str(LIB / 'LibreHardwareMonitorLib'))
        from LibreHardwareMonitor.Hardware import Computer
        self.pc = Computer()
        self.pc.IsMotherboardEnabled = True
        self.pc.Open()
        self.chips = [s for h in self.pc.Hardware for s in h.SubHardware]
        self.update()
        sensors = [x for c in self.chips for x in c.Sensors]
        self.controls = sorted((x for x in sensors if x.Control is not None), key=lambda x: (str(x.Hardware.Identifier), x.Index))
        self.rpm = [x for x in sensors if str(x.SensorType) == 'Fan']

    def update(self):
        for c in self.chips:
            c.Update()

    def apply(self, order):
        want = ORDERS[order]
        for i, x in enumerate(self.controls):
            if i in want:
                x.Control.SetSoftware(want[i])
            else:
                x.Control.SetDefault()
        self.update()

    def close(self):
        try:
            self.apply('normal')
        finally:
            self.pc.Close()

    def read(self):
        self.update()
        return {'control': [(x.Name, None if x.Value is None else round(float(x.Value), 1)) for x in self.controls],
                'rpm': [(x.Name, None if x.Value is None else round(float(x.Value))) for x in self.rpm]}


def cpu_now():
    import hwinfo_sm
    try:
        return next(r['value'] for r in hwinfo_sm.read_all()[1] if r['type'] == 'temp' and r['label'].startswith('CPU (Tctl/Tdie)'))
    except Exception:  # noqa: BLE001 - sin lectura, decide() vuelve a lo normal
        return None


def probe(out):
    board = Board()
    try:
        for order, secs in (('normal', 4), ('cpu-slow', 14), ('both-off', 14), ('normal', 14)):
            order, why = decide(order, 0, cpu_now())
            board.apply(order)
            for _ in range(secs // 2):
                time.sleep(2)
                print(json.dumps({'orden': order, 'motivo': why, 'cpu': cpu_now(), **board.read()}, ensure_ascii=False), file=out, flush=True)
    finally:
        board.close()
        print('cerrado: manda la placa', file=out, flush=True)


def serve():
    send('normal')
    board, applied, latched = Board(), None, None
    order, stamp = 'normal', time.time()
    try:
        while True:
            path = LINK / 'orden.txt'
            try:
                order, stamp = path.read_text(encoding='utf-8').strip() or order, path.stat().st_mtime
            except OSError:          # la están escribiendo justo ahora: vale la última leída, que caduca igual (STALE_S)
                pass
            age = time.time() - stamp
            if order == 'quit' or (applied == 'normal' and age > 600):
                break
            cpu = cpu_now()
            real, why = decide(order, age, cpu)
            if cpu is not None and cpu >= CPU_LIMIT:
                latched = why                     # tras un aviso de temperatura no se vuelve a forzar nada
            if latched:
                real, why = 'normal', latched
            if real != applied:
                board.apply(real)
                applied = real
            tmp = LINK / 'estado.tmp'
            tmp.write_text(json.dumps({'epoch': time.time(), 'pedida': order, 'aplicada': real, 'motivo': why, 'cpu': cpu, **board.read()}, ensure_ascii=False), encoding='utf-8')
            try:
                os.replace(tmp, LINK / 'estado.json')
            except PermissionError:
                pass
            time.sleep(1)
    finally:
        board.close()
        (LINK / 'estado.json').unlink(missing_ok=True)


if __name__ == '__main__':
    sys.path.insert(0, str(HERE))
    ap = argparse.ArgumentParser()
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument('--probe', action='store_true')
    g.add_argument('--serve', action='store_true')
    a = ap.parse_args()
    LINK.mkdir(parents=True, exist_ok=True)
    with open(LINK / 'registro.txt', 'w', encoding='utf-8') as out:
        try:
            probe(out) if a.probe else serve()
        except BaseException as exc:
            import traceback
            traceback.print_exc(file=out)
            raise
