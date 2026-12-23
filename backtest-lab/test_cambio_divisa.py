"""python -m unittest test_cambio_divisa   (sin conexión: solo comprueba las cuentas)"""
import unittest

from ibkr_paper import cambios_divisa

FX = {"USD": 0.9363, "GBP": 1.15, "PLN": 0.23}


class CambioDivisa(unittest.TestCase):
    def test_quita_la_deuda_e_ignora_restos(self):
        r = cambios_divisa({"EUR": 1_004_865, "USD": -782_038, "GBP": -54, "PLN": -2_689}, {}, FX, 834_162)
        self.assertEqual([d for d, _ in r], ["USD"])
        self.assertAlmostEqual(r[0][1], 782_038 * FX["USD"], delta=1)

    def test_cuenta_las_ordenes_de_hoy(self):
        self.assertEqual(cambios_divisa({"EUR": 300_000, "USD": 0}, {"USD": -100_000}, FX, 834_162), [("USD", 93_630)])
        self.assertEqual(cambios_divisa({"EUR": 300_000, "USD": 0}, {"USD": 100_000}, FX, 834_162), [("USD", -93_630)])
        self.assertEqual(cambios_divisa({"EUR": 300_000, "USD": -100_000}, {"USD": 100_000}, FX, 834_162), [])

    def test_topes(self):
        self.assertEqual(cambios_divisa({"EUR": 2e6, "USD": -2e6}, {}, FX, 1e6), [("USD", 900_000)])
        self.assertEqual(cambios_divisa({"EUR": 50_000, "USD": -782_038}, {}, FX, 834_162), [("USD", 50_000)])
        self.assertEqual(cambios_divisa({"EUR": -10_000, "USD": -782_038}, {}, FX, 834_162), [])

    def test_sin_cambio_conocido_no_toca_esa_divisa(self):
        self.assertEqual(cambios_divisa({"EUR": 1e5, "JPY": -9e6, "USD": float("0")}, {}, {"JPY": float("nan")}, 1e6), [])

    def test_varias_divisas_no_pasan_de_los_euros(self):
        r = cambios_divisa({"EUR": 100_000, "USD": -80_000, "GBP": -80_000}, {}, FX, 1e6)
        self.assertLessEqual(sum(e for _, e in r), 100_000)


if __name__ == "__main__":
    unittest.main()
