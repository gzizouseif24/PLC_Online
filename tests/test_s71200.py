import struct
import unittest

from plc_online.protocols import s7tcp
from plc_online.protocols.s7_vars import Var
from plc_online.web import drivers, s71200_web as w


class FrameTests(unittest.TestCase):
    def test_connection_request(self):
        # TSAPs as Snap7 builds them for a PG connection, rack 0 slot 1
        self.assertEqual(s7tcp.remote_tsap(0, 1), 0x0101)
        cr = s7tcp.cotp_cr(0x0100, 0x0101)
        self.assertEqual(cr.hex(" "), "11 e0 00 00 00 01 00 c0 01 0a c1 02 01 00 c2 02 01 01")
        self.assertEqual(s7tcp.tpkt(cr)[:4], b"\x03\x00\x00\x16")

    def test_read_item(self):
        # DB1.DBD4 : 12 0A 10, BYTE, 4, DB 1, area 84, bit address 4*8
        self.assertEqual(s7tcp.item_spec("DB", 1, 4, 4).hex(" "), "12 0a 10 02 00 04 00 01 84 00 00 20")
        self.assertEqual(s7tcp.item_spec("Q", 0, 2, 1, bit=3).hex(" "), "12 0a 10 01 00 01 00 00 82 00 00 13")
        with self.assertRaises(s7tcp.S7Refused):
            s7tcp.item_spec("T", 0, 5, 2)

    def test_cpu_model(self):
        self.assertEqual(w.cpu_model("6ES7 214-1AG40-0XB0"), {"nom": "CPU 1214C DC/DC/DC", "entrees": 14})
        self.assertEqual(w.cpu_model("6ES7 212-1BE40-0XB0")["nom"], "CPU 1212C AC/DC/Rly")
        self.assertEqual(w.cpu_model("6ES7 215-1AF40-0XB0")["nom"], "CPU 1215FC DC/DC/DC")
        self.assertEqual(w.cpu_model("6ES7 315-2AF03-0AB0"), {})


class DemoTests(unittest.TestCase):
    def setUp(self):
        self.plc = w.demo_s71200()

    def test_status(self):
        st = w.s71200_status(self.plc)
        self.assertEqual((st["modele"], st["mode"]), ("CPU 1214C DC/DC/DC", "RUN"))
        d = dict(st["details"])
        self.assertEqual(d["Firmware"], "V4.4.0")
        self.assertEqual(d["Station"], "Ligne 3")          # SZL 001C came in two fragments
        self.assertEqual(d["Acces PUT/GET"], "autorise")
        self.assertEqual(st["alertes"], [])

    def test_read_values_and_item_errors(self):
        r = w.read_values(self.plc, ["MW10", "DB1.DBD0:real", "DB1.DBD4", "I0.2", "DB2.DBW0", "DB9.DBB0", "T5"])
        self.assertEqual(r["valeurs"], {"MW10": "1234", "DB1.DBD0:real": "21.5", "DB1.DBD4": "100000", "I0.2": "1"})
        self.assertIn("optimise", r["erreurs"]["DB2.DBW0"])
        self.assertIn("n'existe pas", r["erreurs"]["DB9.DBB0"])
        self.assertIn("IEC", r["erreurs"]["T5"])

    def test_write(self):
        r = w.write_values(self.plc, [{"adresse": "Q0.3", "valeur": "1"}, {"adresse": "DB1.DBD0:real", "valeur": "3,5".replace(",", ".")}])
        self.assertTrue(all(x["ok"] for x in r["resultats"]))
        self.assertEqual(self.plc.read_bytes("Q", 0, 1), b"\x08")
        with self.assertRaises(drivers.DriverError):
            w.write_values(self.plc, [{"adresse": "I0.0", "valeur": "1"}])

    def test_long_read_is_split(self):
        self.plc.sock.mem["M"][200] = 7
        self.assertEqual(self.plc.read_bytes("M", 0, 256)[200], 7)
        reads = [c for c in self.plc.sock.calls if len(c) > 25 and c[17] == 0x04]
        self.assertGreaterEqual(len(reads), 2)

    def test_many_vars_one_request(self):
        before = len(self.plc.sock.calls)
        self.plc.read_vars([Var("MW10"), Var("DB1.DBD0"), Var("Q0.0"), Var("I0.0")])
        self.assertEqual(len(self.plc.sock.calls) - before, 1)

    def test_put_get_refused(self):
        plc = w.demo_s71200(put_get=False)
        st = w.s71200_status(plc)
        self.assertEqual(dict(st["details"])["Acces PUT/GET"], "refuse")
        self.assertTrue(any("PUT/GET" in a for a in st["alertes"]))

    def test_inputs(self):
        self.plc.cpu = {}
        r = w.inputs(self.plc)
        self.assertEqual(len(r["unites"][0]["entrees"]), 14)
        self.assertEqual([e["valeur"] for e in r["unites"][0]["entrees"][:3]], [1, 0, 1])

    def test_block(self):
        r = w.read_block(self.plc, "MW", 10, 2)
        self.assertEqual(r, {"adresses": ["MW10", "MW12"], "valeurs": [1234, 0]})


class SessionTests(unittest.TestCase):
    def test_web_session(self):
        s = drivers.Session()
        st = s.connect("demo-s7-1200", {})
        self.assertEqual(st["marque"], "Siemens S7-1200")
        self.assertEqual(s.values(["MW10"])["valeurs"], {"MW10": "1234"})
        self.assertEqual(s.block("MB", 10, 2)["valeurs"], [4, 210])
        self.assertEqual(len(s.inputs()["unites"][0]["entrees"]), 14)
        with self.assertRaises(drivers.DriverError):
            s.start_cpu()
        s.disconnect()

    def test_refused_read_keeps_link(self):
        s = drivers.Session(opener=lambda b, st: w.demo_s71200(put_get=False))
        s.connect("s7-1200", {"ip": "x"})
        with self.assertRaises(drivers.DriverError) as e:
            s.values(["MW0"])
        self.assertIn("PUT/GET", str(e.exception))
        self.assertTrue(s.connected)


if __name__ == "__main__":
    unittest.main()
