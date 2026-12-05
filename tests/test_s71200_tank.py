import contextlib
import io
import tempfile
import unittest

from tools import s71200_tank_sim as sim
from tools import s71200_tank_test as tank


class TankTestScript(unittest.TestCase):
    def run_sim(self, *args, **sim_kw):
        orig = sim.TankSim.__init__
        sim.TankSim.__init__ = lambda self, **k: orig(self, **sim_kw)
        try:
            with tempfile.TemporaryDirectory() as d, contextlib.redirect_stdout(io.StringIO()) as out:
                code = tank.main(["--sim", "--csv-dir", d, *args])
        finally:
            sim.TankSim.__init__ = orig
        return code, out.getvalue()

    def test_all_pass_on_the_simulated_program(self):
        code, out = self.run_sim()
        self.assertEqual(code, 0, out)
        self.assertIn("9 PASS, 0 FAIL, 0 SAUTE", out)

    def test_wrong_program_is_reported(self):
        code, out = self.run_sim(pump_rate=2.6, fault_delay=7.0)
        self.assertEqual(code, 1)
        self.assertIn("mesure 7.0", out)
        self.assertIn("3 FAIL", out)

    def test_missing_offsets_skip(self):
        code, out = self.run_sim("--offsets", "Step=12,Alarm_Word=14", "--tests", "T7")
        self.assertIn("SAUTE", out)

    def test_offsets(self):
        self.assertEqual(tank.parse_offsets("Auto_Mode=10.1,Step=12"), {"Auto_Mode": (10, 1), "Step": (12, None)})
        for bad in ("Step=13", "Auto_Mode=10", "Foo=1.0"):
            with self.assertRaises(ValueError):
                tank.parse_offsets(bad)


if __name__ == "__main__":
    unittest.main()
