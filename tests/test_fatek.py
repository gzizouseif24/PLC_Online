import time
import unittest

from plc_online.protocols import fatek as fk
from plc_online.web import drivers, fatek_web as w


class FrameTests(unittest.TestCase):
    """Worked examples of the FBs manual, Appendix 1 (command frames and checksums)."""

    def test_commands_from_the_manual(self):
        cases = [("40", "", "0140C7"), ("41", "1", "01411F9"), ("42", "1X0016", "0142" + "1X001619"),
                 ("43", "07Y0010", "014307Y00104B"), ("44", "06X0050", "014406X00504E"),
                 ("45", "04Y00001001", "014504Y000010010B"), ("46", "03R00012", "014603R0001275"),
                 ("47", "02WY0008AAAA5555", "014702WY0008AAAA555580"),
                 ("48", "03R00001Y0009DWM0000", "014803R00001Y0009DWM00003F"),
                 ("49", "04Y00001Y00010WM00085555DR00002000000FF", "014904Y00001Y00010WM00085555DR00002000000FF3C"),
                 ("4E", "ABCDEFG", "014EABCDEFGB8"), ("53", "", "0153CB")]
        for code, data, text in cases:
            self.assertEqual(fk.build(1, code, data), b"\x02" + text.encode() + b"\x03", code)

    def test_responses_from_the_manual(self):
        self.assertEqual(fk.parse(b"\x0201400290000" + b"22\x03", 1, "40")[:2], "29")
        self.assertEqual(fk.parse(b"\x020146010A57FC4000189\x03", 1, "46"), "10A57FC40001")
        self.assertEqual(fk.parse(b"\x02014805C341003547BAC5\x03", 1, "48"), "5C341003547BA")
        self.assertEqual(fk.parse(b"\x0201410F8\x03", 1, "41"), "")
        with self.assertRaises(fk.FatekError):
            fk.parse(b"\x0201410F9\x03", 1, "41")                  # wrong checksum
        with self.assertRaises(fk.PlcRefused) as e:
            fk.parse(fk.build(1, "46", "A"), 1, "46")
        self.assertIn("adresse illegale", str(e.exception))

    def test_disabled_status_from_the_manual(self):
        # Appendix 1-8: Y10..Y16, Y10 / Y12 / Y16 disabled -> "1010001"
        self.assertEqual(fk.build(1, "43", "07Y0010"), b"\x02014307Y00104B\x03")
        self.assertEqual(fk.parse(b"\x020143010100014D\x03", 1, "43"), "1010001")

    def test_names(self):
        self.assertEqual(fk.register_name("R", 12), "R00012")
        self.assertEqual(fk.register_name("R", 2, True), "DR00002")
        self.assertEqual(fk.register_name("WY", 8), "WY0008")
        self.assertEqual(fk.register_name("RC", 200, True), "DRC0200")
        self.assertEqual(fk.discrete_name("X", 50), "X0050")
        with self.assertRaises(ValueError):
            fk.register_name("WX", 3)


class DemoTests(unittest.TestCase):
    def setUp(self):
        self.plc = w.demo_fatek()

    def test_status(self):
        st = w.fatek_status(self.plc)
        self.assertEqual((st["modele"], st["mode"]), ("FBs-20MC", "RUN"))
        self.assertIn(("OS", "V4.0X"), st["details"])

    def test_values(self):
        r = w.read_values(self.plc, ["R100", "D10:real", "M10", "X2", "RC5", "WX0", "R9000"])
        self.assertEqual(r["valeurs"], {"R100": "1234", "D10:real": "21.5", "M10": "1", "X2": "1", "RC5": "42", "WX0": "5"})
        self.assertIn("adresse illegale", r["erreurs"]["R9000"])

    def test_write(self):
        r = w.write_values(self.plc, [{"adresse": "D20:real", "valeur": "3,25"}, {"adresse": "R5", "valeur": "-7"},
                                      {"adresse": "Y3", "valeur": "1"}, {"adresse": "RC200", "valeur": "100000"}])
        self.assertTrue(all(x["ok"] for x in r["resultats"]), r)
        with self.assertRaises(drivers.DriverError):
            w.write_values(self.plc, [{"adresse": "X0", "valeur": "1"}])

    def test_inputs_and_block(self):
        r = w.inputs(self.plc)
        self.assertEqual(len(r["unites"][0]["entrees"]), 12)           # FBs-20MC: 12 inputs
        self.assertEqual(w.read_block(self.plc, "R", 99, 3)["valeurs"], [0, 1234, 0])

    def test_disabled_output_and_cpu_error_are_reported(self):
        port = self.plc.port
        port.disabled["Y"].add(0)
        port.regs["R"][4049] = 8
        st = w.fatek_status(self.plc)
        self.assertTrue(any("Y0" in a and "desactive" in a for a in st["alertes"]), st["alertes"])
        self.assertTrue(any("trop de modules" in a for a in st["alertes"]), st["alertes"])
        d = w.fatek_diagnostic(self.plc)
        outs = d["modules"][1]
        self.assertEqual((outs["adresse"], outs["etat"]), ("Y0..Y7", "desactive"))
        self.assertEqual(len(d["modules"][0]["variables"]), 12)
        self.assertEqual([x["ok"] for x in d["systeme"]], [False, False])

    def test_clean_plc_has_no_alert(self):
        st = w.fatek_status(self.plc)
        self.assertEqual(st["alertes"], [])
        self.assertIn(("Etat CPU (R4049)", "16#0000 : aucun defaut"), st["details"])

    def test_long_reads_are_split(self):
        self.assertEqual(len(self.plc.read_words("D", 0, 200)), 200)
        self.assertEqual(len(self.plc.read_bits("M", 0, 600)), 600)


class SessionTests(unittest.TestCase):
    def test_run_stop_and_data_copy(self):
        import tempfile
        with tempfile.TemporaryDirectory() as d:
            s = drivers.Session(backups=d)
            s.connect("demo-fatek", {})
            s.stop_cpu()
            self.assertEqual(s.status()["mode"], "STOP")
            s.start_cpu()
            job = s.data_save("test")
            while not s.job_state().get("fini"):
                time.sleep(0.01)
            copy = s.data_list()["sauvegardes"][0]
            self.assertIn("3840 R, 4096 D", copy["resume"])
            s.write([{"adresse": "R100", "valeur": "7"}])
            plan = s.data_plan(copy["id"])
            self.assertEqual(plan["differents"], 1)
            s.data_restore(copy["id"])
            while not s.job_state().get("fini"):
                time.sleep(0.01)
            self.assertEqual(s.values(["R100"])["valeurs"]["R100"], "1234")
            self.assertTrue(job)


if __name__ == "__main__":
    unittest.main()


class RetryTests(unittest.TestCase):
    def test_first_frame_lost_then_answer(self):
        port = w.DemoPort()
        real_write, lost = port.write, []

        def write(frame):
            if not lost:
                lost.append(frame)                  # first frame after opening: no answer
                port.buf = b""
                return
            real_write(frame)
        port.write = write
        plc = fk.Fatek(port, 1)
        self.assertEqual(plc.read_words("R", 100, 1), [1234])

    def test_error_code_is_not_retried(self):
        port = w.DemoPort()
        sent = []
        real_write = port.write
        port.write = lambda f: (sent.append(f), real_write(f))
        with self.assertRaises(fk.PlcRefused):
            fk.Fatek(port, 1).read_words("R", 9000, 1)
        self.assertEqual(len(sent), 1)


class SearchTests(unittest.TestCase):
    def opener(self, answer_on):
        """Fake PLC at 38400 7E1 that answers only with DTR/RTS off and loses the first frame after opening."""
        opened = []

        def open_port(port, baud, bits, parity, dtr):
            demo = w.DemoPort()
            ok = (baud, bits, parity, dtr) == answer_on
            state = {"first": True}

            class Port:
                def reset_input_buffer(self):
                    demo.buf = b""

                def write(self, frame):
                    if ok and not state["first"]:
                        demo.write(frame)
                    state["first"] = False

                def read_until(self, end):
                    return demo.read_until(end)

                def close(self):
                    pass
            opened.append((baud, bits, parity, dtr))
            return Port()
        return open_port, opened

    def test_finds_bench_settings(self):
        opener, opened = self.opener((38400, 7, "E", False))
        r = w.search("COM6", 1, opener=opener)
        self.assertTrue(r["trouve"], r)
        self.assertEqual(r["reglages"], {"port": "COM6", "baud": 38400, "bits": 7, "parite": "E", "station": 1})
        self.assertEqual(len(opened), 1)

    def test_nothing(self):
        opener, opened = self.opener(None)
        r = w.search("COM6", 1, opener=opener)
        self.assertFalse(r["trouve"])
        self.assertIn("Silence total", r["texte"])
        self.assertEqual(len(opened), len(w.SPEEDS) * len(w.FORMATS) * 2)
