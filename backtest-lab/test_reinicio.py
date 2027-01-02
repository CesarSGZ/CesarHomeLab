"""python -m unittest test_reinicio   (IBKR simulado, sin conexión): liquidar, pausa y reinicio de la libreta"""
import json
import sys
import tempfile
import types
import unittest
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace as N
from unittest import mock

import ibkr_paper as R


def posicion(sim, n, px):
    return N(position=n, marketValue=n * px, contract=N(symbol=sim, currency="USD", secType="STK", primaryExchange="NYSE", exchange=""))


class IBFalso:
    def __init__(self, cuenta="DUX1", valor=100_000, efectivo=None, pos=(), abiertas=0, rechaza=()):
        self.cuenta, self.valor, self.pos, self.abiertas, self.rechaza, self.ordenes = cuenta, valor, list(pos), abiertas, rechaza, []
        self.efectivo = valor if efectivo is None else efectivo

    def connect(self, *a, **k): self.solo_lectura = k["readonly"]
    def disconnect(self): pass
    def sleep(self, s): pass
    def managedAccounts(self): return [self.cuenta]
    def accountSummary(self, c): return [N(tag="NetLiquidation", value=self.valor, currency="EUR"), N(tag="TotalCashValue", value=self.efectivo, currency="EUR")]
    def accountValues(self, c): return [N(tag="CashBalance", currency="EUR", value=self.efectivo), N(tag="CashBalance", currency="USD", value=0)]
    def portfolio(self, c): return self.pos
    def reqAllOpenOrders(self): return [None] * self.abiertas
    def qualifyContracts(self, c): return [c]

    def placeOrder(self, c, o):
        assert not self.solo_lectura
        self.ordenes.append((o.action, c.symbol, o.totalQuantity))
        mal = c.symbol in self.rechaza
        px = 1.0 if c.symbol == "EUR" else 200.0
        return N(contract=c, order=o, isDone=lambda: True, log=[], orderStatus=N(status="Inactive" if mal else "Filled", filled=0 if mal else o.totalQuantity, avgFillPrice=px))


class Reinicio(unittest.TestCase):
    def setUp(self):
        self.libro = Path(tempfile.mkdtemp()) / "libro.json"
        self.libro.write_text(json.dumps({"capitalInicial": 5.0, "asignacion": {"AAA": "precio"}, "cerradas": [1], "plan": {"x": 1}, "nombres": {"precio": "M"}}), encoding="utf-8")
        for p in (mock.patch.object(R, "LIBRO", self.libro), mock.patch.object(R, "log", lambda m: None),
                  mock.patch.object(R, "cambio_eur", lambda d: {"USD": 0.9}), mock.patch.object(R, "wall_street_abierto", lambda: self.abierto)):
            p.start()
            self.addCleanup(p.stop)
        self.abierto = True

    def con(self, ib, f, *a):
        modulo = types.ModuleType("ib_async")
        modulo.IB = lambda: ib
        modulo.MarketOrder = lambda accion, n, tif: N(action=accion, totalQuantity=n)
        modulo.Forex = lambda par: N(symbol=par[:3], currency=par[3:])
        with mock.patch.dict(sys.modules, {"ib_async": modulo}):
            return f(*a)

    def leer(self): return json.loads(self.libro.read_text(encoding="utf-8"))

    def test_simular_no_envia_ni_toca_la_libreta(self):
        ib, antes = IBFalso(pos=[posicion("AAA", 100, 200)]), self.leer()
        self.con(ib, R.liquidar, 4002, False)
        self.assertEqual((ib.ordenes, self.leer()), ([], antes))

    def test_liquidar_vende_todo_cambia_a_euros_y_pausa(self):
        ib = IBFalso(pos=[posicion("AAA", 100, 200), posicion("BBB", -5, 200)])
        self.con(ib, R.liquidar, 4002, True)
        self.assertEqual(ib.ordenes[:2], [("SELL", "AAA", 100), ("BUY", "BBB", 5)])
        self.assertEqual(ib.ordenes[2], ("BUY", "EUR", 17_100))          # (20.000 - 1.000) USD x 0,9
        self.assertIn("pausa", self.leer())
        with mock.patch.object(sys, "argv", ["x", "--ejecutar"]), mock.patch.object(R, "descargar_cartera", side_effect=AssertionError("no debía operar")):
            R.main()

    def test_liquidar_se_niega(self):
        self.abierto = False
        for ib in (IBFalso(pos=[posicion("AAA", 1, 200)]), IBFalso(pos=[posicion("AAA", 1, 200)], abiertas=2), IBFalso(cuenta="U123")):
            with self.assertRaises(SystemExit):
                self.con(ib, R.liquidar, 4002, True)
            self.assertEqual(ib.ordenes, [])
        with self.assertRaises(SystemExit):
            self.con(IBFalso(), R.liquidar, 4001, True)
        self.assertNotIn("pausa", self.leer())

    def test_venta_rechazada_falla_pero_deja_la_pausa(self):
        with self.assertRaises(SystemExit):
            self.con(IBFalso(pos=[posicion("AAA", 1, 200)], rechaza=("AAA",)), R.liquidar, 4002, True)
        self.assertIn("pausa", self.leer())

    def test_reiniciar_estrena_libreta(self):
        self.con(IBFalso(valor=1_000_000), R.reiniciar, 4002, 1_000_000, True)
        n = self.leer()
        self.assertEqual((n["capitalInicial"], n["asignacion"], n["cerradas"], n["nombres"]), (1_000_000, {}, [], {"precio": "M"}))
        self.assertFalse("plan" in n or "pausa" in n)

    def test_reiniciar_se_niega_si_ibkr_no_ha_reiniciado(self):
        antes = self.leer()
        for ib in (IBFalso(valor=800_000), IBFalso(valor=1_000_000, efectivo=300_000), IBFalso(valor=1_000_000, pos=[posicion("AAA", 1, 200)])):
            with self.assertRaises(SystemExit):
                self.con(ib, R.reiniciar, 4002, 1_000_000, True)
        self.con(IBFalso(valor=1_000_000), R.reiniciar, 4002, 1_000_000, False)
        self.assertEqual(self.leer(), antes)


class Horario(unittest.TestCase):
    def test_wall_street(self):
        h = lambda *a: R.wall_street_abierto(datetime(*a, tzinfo=timezone.utc))
        self.assertTrue(h(2027, 1, 5, 14, 40))
        self.assertFalse(h(2027, 1, 5, 14, 30) or h(2027, 1, 5, 20, 55) or h(2027, 1, 9, 16, 0))


if __name__ == "__main__":
    unittest.main()
