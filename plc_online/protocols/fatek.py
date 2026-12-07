"""Fatek FBs series: FATEK communication protocol on a serial port (port 0, RS-232).

Source: FBs-PLC User's Manual II, Appendix 1 "FATEK Communication Protocol" (pages Appendix 1-1 .. 1-18).

Frame (command and response, all ASCII):
    STX(02) station(2 hex) command(2 hex) data(0..500 chars) checksum(2 hex) ETX(03)
    checksum = sum of the bytes from STX to the end of the data, low 8 bits (LRC), in 2 hex digits.
    The response data starts with an error code character: '0' = no error (table ERRORS).
Components (Appendix 1-3):
    discrete      5 chars   X0000  Y0000  M0000  S0000  T0000  C0000
    16-bit reg.   6 chars   R00000 D00000 F00000  RT0000 RC0000  WX0000 WY0000 WM0000 WS0000 WT0000 WC0000
    32-bit reg.   7 chars   DR00000 DD00000 DF00000  DRT0000 DRC0000  DWX0000 ...
    WX/WY/WM/WS: 16 discretes as a word, number a multiple of 8.
Commands used: 40 status, 41 RUN/STOP, 43 ENABLE/DISABLE status of discretes ('1' = disabled), 44 read discretes (1..256), 45 write discretes (1..256),
46 read registers (1..64 words, 32 for 32-bit), 47 write registers (same), 4E loop back, 53 detailed status.
"""
import re
import time

STX, ETX = 0x02, 0x03
ERRORS = {"2": "valeur illegale", "4": "format illegal ou commande impossible",
          "5": "RUN impossible (erreur de somme du programme ladder)",
          "6": "RUN impossible (ID de l'automate different de l'ID du programme)",
          "7": "RUN impossible (erreur de syntaxe du programme)",
          "9": "RUN impossible (fonction non prise en charge)", "A": "adresse illegale (hors de la zone de l'automate)"}
DISCRETES = "XYMSTC"
REG16 = {"R": 5, "D": 5, "F": 5, "RT": 4, "RC": 4, "WX": 4, "WY": 4, "WM": 4, "WS": 4, "WT": 4, "WC": 4}
MAX_BITS, MAX_WORDS = 256, 64
# STATUS 1 of commands 40 / 53 (Appendix 1-6, 1-17)
STATUS1 = {0: "RUN", 1: "pile faible", 2: "erreur de somme du programme ladder", 3: "memory pack utilise",
           4: "chien de garde (WDT) declenche", 5: "ID regle", 6: "arret d'urgence"}
UNIT_TYPES = {0x00: "MA", 0x01: "MC"}
UNIT_POINTS = {0x00: 10, 0x01: 14, 0x02: 20}      # only the codes the manual lists
# built-in inputs / outputs of the FBs main units (FBs catalogue): 10 points 6/4, 14 points 8/6, 20 points 12/8
UNIT_IO = {10: (6, 4), 14: (8, 6), 20: (12, 8)}
# CPU status register R4049 / ERR LED blinking with the code on Y0..Y3 (Manual I, 8.3 and 3.1)
CPU_ERRORS = {1: "fonction non prise en charge par cette CPU", 2: "ID automate different de l'ID du programme",
              3: "erreur de somme du programme ladder", 4: "pile systeme anormale", 5: "chien de garde (WDT)",
              6: "E/S de l'unite centrale depassees", 7: "erreur de syntaxe du programme",
              8: "trop de modules d'extension (32 max.)", 9: "trop de points d'E/S d'extension (256 DI / 256 DO, 64 NI / 64 NO)",
              10: "erreur CRC de la FLASH ROM systeme"}
CPU_STATUS = 4049


class FatekError(Exception):
    """No answer, bad frame: the link is in doubt."""


class PlcRefused(FatekError):
    """The PLC answered with an error code: the link is fine."""


def checksum(frame: bytes) -> bytes:
    return f"{sum(frame) & 0xFF:02X}".encode()


def build(station: int, command: str, data: str = "") -> bytes:
    body = bytes([STX]) + f"{station:02X}{command}{data}".encode("ascii")
    return body + checksum(body) + bytes([ETX])


def parse(frame: bytes, station: int, command: str) -> str:
    """Response frame -> data after the error code; PlcRefused on an error code."""
    if len(frame) < 9 or frame[0] != STX or frame[-1] != ETX:
        raise FatekError(f"trame incomplete : {frame!r}")
    body, cks = frame[:-3], frame[-3:-1]
    if checksum(body) != cks.upper():
        raise FatekError(f"somme de controle fausse : {frame!r}")
    text = body[1:].decode("ascii", "replace")
    if text[2:4] != command:
        raise FatekError(f"reponse a une autre commande : {frame!r}")
    if int(text[:2], 16) != station:
        raise FatekError(f"reponse d'une autre station ({text[:2]}) : {frame!r}")
    if command == "4E":                                  # loop back: data sent back as is, no error code
        return text[4:]
    code = text[4:5]
    if code != "0":
        raise PlcRefused(ERRORS.get(code, f"erreur {code}"))
    return text[5:]


def discrete_name(kind: str, n: int) -> str:
    if kind not in DISCRETES or not 0 <= n <= 9999:
        raise ValueError(f"discret {kind}{n} : X, Y, M, S, T ou C, 0..9999")
    return f"{kind}{n:04d}"


def register_name(kind: str, n: int, double: bool = False) -> str:
    """('R', 12) -> 'R00012'; ('R', 12, True) -> 'DR00012'; ('WY', 8) -> 'WY0008'."""
    if kind not in REG16:
        raise ValueError(f"registre {kind} : {', '.join(REG16)}")
    digits = REG16[kind]
    if not 0 <= n < 10 ** digits:
        raise ValueError(f"{kind}{n} : numero trop grand")
    if kind.startswith("W") and n % 8:
        raise ValueError(f"{kind}{n} : le numero d'un {kind} est un multiple de 8")
    return ("D" if double else "") + f"{kind}{n:0{digits}d}"


def status_bits(byte: int) -> list:
    return [text for bit, text in STATUS1.items() if byte >> bit & 1]


class Fatek:
    """One FBs PLC on a serial port (an object with write() and read_until())."""

    def __init__(self, port, station: int = 1, log=None):
        self.port, self.station = port, station
        self.log = log or (lambda msg: None)
        self.nom = "Fatek FBs"

    def close(self):
        try:
            self.port.close()
        except Exception:
            pass

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.close()

    TRIES = 3

    def command(self, code: str, data: str = "") -> str:
        """One command; resent up to TRIES times when nothing (or a damaged frame) comes back.
        An error code from the PLC (PlcRefused) is not retried."""
        frame = build(self.station, code, data)
        last = None
        for attempt in range(1, self.TRIES + 1):
            self.log(f"-> {frame!r}" + (f"  (essai {attempt})" if attempt > 1 else ""))
            if hasattr(self.port, "reset_input_buffer"):
                self.port.reset_input_buffer()
            try:
                self.port.write(frame)
                answer = self.port.read_until(bytes([ETX]))
            except OSError as e:
                raise FatekError(f"port serie : {e}") from None
            self.log(f"<- {answer!r}")
            if not answer:
                last = FatekError("pas de reponse (cable, vitesse, parite, station ?)")
                continue
            start = answer.rfind(bytes([STX]))
            try:
                return parse(answer[start:] if start >= 0 else answer, self.station, code)
            except PlcRefused:
                raise
            except FatekError as e:
                last = e
        raise last

    # ---- status, RUN / STOP ----

    def status(self) -> int:
        """STATUS 1 byte of command 40 (bits: STATUS1)."""
        return int(self.command("40")[:2], 16)

    def detailed_status(self) -> dict:
        """Command 53: main unit, OS version, sizes of each area."""
        raw = self.command("53")
        b = [int(raw[i:i + 2], 16) for i in range(0, len(raw) - 1, 2)]
        if len(b) < 28:
            raise FatekError(f"etat detaille trop court : {raw}")

        def word(i):                                  # STATUS i (1-based) Hi, STATUS i+1 Lo
            return b[i - 1] << 8 | b[i]
        return {"status1": b[0], "type": b[1], "points": b[2], "os": b[3], "ladder": word(5),
                "di": word(7), "do": word(9), "ai": word(11), "ao": word(13), "M": word(15), "S": word(17),
                "L": word(19), "R": word(21), "D": word(23), "T": word(25), "C": word(27), "brut": raw}

    def run(self):
        self.command("41", "1")

    def stop(self):
        self.command("41", "0")

    def is_running(self) -> bool:
        return bool(self.status() & 1)

    def loop_back(self, text: str = "PLCONLINE") -> bool:
        return self.command("4E", text) == text

    # ---- data ----

    def read_bits(self, kind: str, start: int, count: int) -> list:
        out = []
        while count > 0:
            n = min(count, MAX_BITS)
            raw = self.command("44", f"{n % 256:02X}{discrete_name(kind, start)}")
            if len(raw) < n:
                raise FatekError(f"reponse courte : {raw}")
            out += [c == "1" for c in raw[:n]]
            start, count = start + n, count - n
        return out

    def read_disabled(self, kind: str, start: int, count: int) -> list:
        """Command 43: True for each discrete that is DISABLED (out of the program's control, Manual I 8.2)."""
        out = []
        while count > 0:
            n = min(count, MAX_BITS)
            raw = self.command("43", f"{n % 256:02X}{discrete_name(kind, start)}")
            if len(raw) < n:
                raise FatekError(f"reponse courte : {raw}")
            out += [c == "1" for c in raw[:n]]
            start, count = start + n, count - n
        return out

    def write_bits(self, kind: str, start: int, values):
        values = list(values)
        for off in range(0, len(values), MAX_BITS):
            part = values[off:off + MAX_BITS]
            self.command("45", f"{len(part) % 256:02X}{discrete_name(kind, start + off)}"
                         + "".join("1" if v else "0" for v in part))

    def read_words(self, kind: str, start: int, count: int, double: bool = False) -> list:
        """16-bit (or 32-bit with double=True) registers, unsigned."""
        size, per = (8, MAX_WORDS // 2) if double else (4, MAX_WORDS)
        step = 2 if double and not kind.startswith(("RT", "RC")) else 1
        out = []
        while count > 0:
            n = min(count, per)
            raw = self.command("46", f"{n:02X}{register_name(kind, start, double)}")
            if len(raw) < n * size:
                raise FatekError(f"reponse courte : {raw}")
            out += [int(raw[i * size:(i + 1) * size], 16) for i in range(n)]
            start, count = start + n * step, count - n
        return out

    def write_words(self, kind: str, start: int, values, double: bool = False):
        size, per = (8, MAX_WORDS // 2) if double else (4, MAX_WORDS)
        step = 2 if double and not kind.startswith(("RT", "RC")) else 1
        values = list(values)
        for off in range(0, len(values), per):
            part = values[off:off + per]
            self.command("47", f"{len(part):02X}{register_name(kind, start + off * step, double)}"
                         + "".join(f"{v & (0xFFFFFFFF if double else 0xFFFF):0{size}X}" for v in part))


def open_fatek(port_name: str, baud=9600, parity="E", bits=7, stop=1, station=1, timeout=0.5, trace=False):
    """DTR and RTS are kept off from the moment the port opens: on the bench FBs (38400 7E1, 2026-12-07) the PLC
    answers only with both lines off (tools/fatek.py chercher), as WinProladder drives them."""
    import serial
    ser = serial.Serial()
    ser.port, ser.baudrate, ser.bytesize, ser.parity, ser.stopbits, ser.timeout = port_name, baud, bits, parity, stop, timeout
    ser.dtr = ser.rts = False
    ser.open()
    time.sleep(0.1)                                    # let the adapter and the PLC port settle
    ser.reset_input_buffer()
    return Fatek(ser, station, log=print if trace else None)


ADDRESS = re.compile(r"^(RT|RC|WX|WY|WM|WS|WT|WC|R|D|F|X|Y|M|S|T|C)(\d+)$")


def parse_address(text: str) -> tuple:
    """'R12' -> ('R', 12, 'mot'); 'M5' -> ('M', 5, 'bit')."""
    m = ADDRESS.match(text.strip().upper())
    if not m:
        raise ValueError(f"adresse non comprise : {text!r} (ex. R100, D10, M5, X0, Y3, RT2, RC5, WY8)")
    kind, n = m.group(1), int(m.group(2))
    if kind in DISCRETES:
        discrete_name(kind, n)
        return kind, n, "bit"
    register_name(kind, n)
    return kind, n, "mot"
