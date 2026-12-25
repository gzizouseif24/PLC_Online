import unittest

from plc_online.web import omron_web as w


class Port:
    def __init__(self, answer):
        self.answer, self.buf = answer, b""

    def reset_input_buffer(self):
        self.buf = b""

    def write(self, data):
        self.buf = self.answer(data)

    def read_until(self, end):
        return self.buf

    def read(self, n):
        return self.buf

    def close(self):
        pass


def opener(match, answer):
    return lambda port, *setting: Port(answer if setting == match else lambda d: b"")


class OmronSearch(unittest.TestCase):
    def test_host_link_19200(self):
        r = w.search("COM10", opener=opener((19200, 7, "E", 2), lambda d: d))
        self.assertEqual(r["reglages"], {"port": "COM10", "baud": 19200, "unite": 0})

    def test_other_bytes_in_8n1_mean_toolbus(self):
        r = w.search("COM10", opener=opener((115200, 8, "N", 1), lambda d: b"\xAC\x01"))
        self.assertFalse(r["trouve"])
        self.assertIn("Toolbus", r["texte"])

    def test_silence_and_plain_local_echo_are_not_toolbus(self):
        self.assertIn("Silence", w.search("COM10", opener=opener(None, None))["texte"])
        r = w.search("COM10", opener=opener((9600, 8, "N", 1), lambda d: d))
        self.assertNotIn("DIP 4 ON", r["texte"])


if __name__ == "__main__":
    unittest.main()
