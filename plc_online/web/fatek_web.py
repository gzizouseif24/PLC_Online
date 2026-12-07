"""Fatek FBs in the web interface: status, RUN / STOP, watch / write, change log, inputs test, R / D data copies.

FATEK protocol on port 0 (plc_online.protocols.fatek). The program copy is not part of the published
protocol (WinProladder only): not offered.
"""
import re
import struct
import time
from pathlib import Path

from plc_online.protocols import fatek as fk
from plc_online.web import tsx_web


def _drv():
    from plc_online.web import drivers
    return drivers


SETTINGS = [{"cle": "port", "nom": "Port COM (port 0 de l'automate)", "defaut": "COM4", "type": "port"},
            {"cle": "baud", "nom": "Vitesse", "defaut": 9600},
            {"cle": "parite", "nom": "Parite (E, O ou N)", "defaut": "E", "type": "texte"},
            {"cle": "bits", "nom": "Bits de donnees (7 ou 8)", "defaut": 7},
            {"cle": "station", "nom": "Station", "defaut": 1}]

HR_END = 3840            # R0..R3839: data registers kept in the copy (above: I/O and system registers)


def open_fatek(settings: dict):
    port = str(settings.get("port") or "COM4").strip()
    parity = str(settings.get("parite") or "E").strip().upper()[:1]
    try:
        baud, bits, station = (int(settings.get(k) or d) for k, d in (("baud", 9600), ("bits", 7), ("station", 1)))
    except (TypeError, ValueError):
        raise _drv().DriverError("Vitesse, bits et station : des nombres") from None
    if parity not in ("E", "O", "N") or bits not in (7, 8):
        raise _drv().DriverError("Parite : E, O ou N ; bits de donnees : 7 ou 8")
    try:
        plc = fk.open_fatek(port, baud, parity, bits, 1, station)
    except Exception as e:
        raise _drv().DriverError(tsx_web.port_error(port, e)) from None
    try:
        plc.status()
    except fk.PlcRefused:
        pass
    except fk.FatekError as e:
        plc.close()
        raise _drv().DriverError(f"L'automate ne repond pas sur {port} ({baud} {bits}{parity}1, station {station}) : "
                                 f"{e}. Cable sur le port 0 ? Reglages du port dans WinProladder ?") from None
    plc.nom = "Fatek FBs"
    return plc


# ---- settings search ----

SPEEDS = (38400, 9600, 19200, 57600, 115200, 4800)
FORMATS = ((7, "E"), (8, "N"), (8, "E"), (7, "O"), (8, "O"))


def _serial(port, baud, bits, parity, dtr):
    import serial
    ser = serial.Serial()
    ser.port, ser.baudrate, ser.bytesize, ser.parity, ser.stopbits, ser.timeout = port, baud, bits, parity, 1, 0.4
    ser.dtr = ser.rts = dtr
    ser.open()
    return ser


def search(port: str, station: int = 1, progress=None, opener=_serial) -> dict:
    """Command 40 at every usual speed / format, DTR and RTS off then on (the bench FBs answers only with them
    off). Each setting gets two frames: the first after opening may be lost."""
    frame = fk.build(station, "40")
    tries = [(b, bits, p, dtr) for b in SPEEDS for bits, p in FORMATS for dtr in (False, True)]
    garbled = []
    for i, (baud, bits, parity, dtr) in enumerate(tries):
        tag = f"{baud} {bits}{parity}1, DTR/RTS {'on' if dtr else 'off'}"
        if progress:
            progress(tag, i, len(tries))
        try:
            ser = opener(port, baud, bits, parity, dtr)
        except Exception as e:
            raise _drv().DriverError(tsx_web.port_error(port, e)) from None
        try:
            time.sleep(0.05)
            for _ in range(2):
                ser.reset_input_buffer()
                ser.write(frame)
                got = ser.read_until(bytes([fk.ETX]))
                if not got:
                    continue
                try:
                    s1 = int(fk.parse(got[got.rfind(fk.STX):], station, "40")[:2], 16)
                except fk.FatekError:
                    garbled.append(tag)
                    continue
                text = (f"Fatek trouve : {baud} bauds, {bits} bits, parite {parity}, station {station}, "
                        f"{'RUN' if s1 & 1 else 'STOP'}.")
                if dtr:
                    text += " Attention : reponse seulement avec DTR/RTS actifs, l'outil les coupe (a signaler)."
                return {"trouve": True, "texte": text,
                        "reglages": {"port": port, "baud": baud, "bits": bits, "parite": parity, "station": station}}
        finally:
            ser.close()
    if garbled:
        text = f"Des octets arrivent mais illisibles ({', '.join(garbled[:3])}) : format non standard ?"
    else:
        text = ("Silence total : WinProladder ferme ? Cable sur le port 0 de l'unite ? Bon port COM "
                "(Gestionnaire de peripheriques) ? Station differente de " + str(station) + " ?")
    return {"trouve": False, "reglages": {}, "texte": f"Aucune reponse ({len(tries)} essais). {text}"}


# ---- demo ----

class DemoPort:
    """Serial port answering the FATEK protocol like an FBs-20MC."""

    def __init__(self):
        self.running = True
        self.bits = {"X": [0] * 256, "Y": [0] * 256, "M": [0] * 2002, "S": [0] * 1000, "T": [0] * 256, "C": [0] * 256}
        self.regs = {"R": [0] * 8072, "D": [0] * 4096, "RT": [0] * 256, "RC": [0] * 256, "F": [0] * 8192}
        self.bits["X"][0] = self.bits["X"][2] = 1
        self.bits["M"][10] = 1
        self.regs["R"][100] = 1234
        self.regs["D"][10], self.regs["D"][11] = struct.unpack(">HH", struct.pack(">f", 21.5))[::-1]
        self.regs["RC"][5] = 42
        self.disabled = {"X": set(), "Y": set()}
        self.buf = b""

    def reset_input_buffer(self):
        self.buf = b""

    def read_until(self, end):
        out, self.buf = self.buf, b""
        return out

    def close(self):
        pass

    def _answer(self, code, data):
        self.buf = fk.build(1, code, data)

    def _reg(self, name):
        m = re.match(r"^(D?)(RT|RC|WX|WY|WM|WS|WT|WC|R|D|F)(\d+)$", name)
        double, kind, n = m.group(1) == "D", m.group(2), int(m.group(3))
        if name.startswith("DD") or (name.startswith("D") and kind == "D" and len(name) == 7):
            double, kind = True, "D"
        return kind, n, double

    def _get(self, kind, n, double):
        if kind.startswith("W"):
            area = self.bits[kind[1]]
            v = sum(area[n + i] << i for i in range(16))
            return v
        area = self.regs[kind]
        if n >= len(area) or (double and n + 1 >= len(area) and kind not in ("RT", "RC")):
            raise IndexError
        if double:
            return area[n] | area[n + 1] << 16 if kind not in ("RT", "RC") else area[n]
        return area[n]

    def write(self, frame):
        text = frame[1:-3].decode()
        code, data = text[2:4], text[4:]
        try:
            if code == "40":
                return self._answer(code, f"0{int(self.running):02X}0000")
            if code == "53":
                b = [0x20 | int(self.running), 0x01, 0x02, 0x40, 0x10, 0x00, 1, 0, 1, 0, 0, 64, 0, 64,
                     0x07, 0xD2, 0x03, 0xE8, 0, 0, 0x1F, 0x88, 0x10, 0x00, 0x01, 0x00, 0x01, 0x00]
                return self._answer(code, "0" + "".join(f"{x:02X}" for x in b) + "00" * 36)
            if code == "41":
                self.running = data == "1"
                return self._answer(code, "0")
            if code == "4E":
                return self._answer(code, data)
            if code == "43":
                n = int(data[:2], 16) or 256
                kind, start = data[2], int(data[3:7])
                if start + n > len(self.bits[kind]):
                    return self._answer(code, "A")
                off = self.disabled.get(kind, set())
                return self._answer(code, "0" + "".join("1" if start + i in off else "0" for i in range(n)))
            if code in ("44", "45"):
                n = int(data[:2], 16) or 256
                kind, start = data[2], int(data[3:7])
                area = self.bits[kind]
                if start + n > len(area):
                    return self._answer(code, "A")
                if code == "44":
                    return self._answer(code, "0" + "".join(str(area[start + i]) for i in range(n)))
                for i, c in enumerate(data[7:7 + n]):
                    area[start + i] = int(c)
                return self._answer(code, "0")
            if code in ("46", "47"):
                n = int(data[:2], 16)
                m = re.match(r"^(D?(?:RT|RC|WX|WY|WM|WS|WT|WC)\d{4}|D?[RDF]\d{5})", data[2:])
                name = m.group(1)
                kind, start, double = self._reg(name)
                size = 8 if double else 4
                step = 2 if double and kind not in ("RT", "RC") else 1
                if code == "46":
                    values = [self._get(kind, start + i * step, double) for i in range(n)]
                    return self._answer(code, "0" + "".join(f"{v:0{size}X}" for v in values))
                body = data[2 + len(name):]
                for i in range(n):
                    v = int(body[i * size:(i + 1) * size], 16)
                    a = start + i * step
                    if kind.startswith("W"):
                        area = self.bits[kind[1]]
                        for k in range(16):
                            area[start + 16 * i + k] = v >> k & 1
                        continue
                    if a >= len(self.regs[kind]):
                        return self._answer(code, "A")
                    if double and kind not in ("RT", "RC"):
                        self.regs[kind][a], self.regs[kind][a + 1] = v & 0xFFFF, v >> 16
                    else:
                        self.regs[kind][a] = v
                return self._answer(code, "0")
            return self._answer(code, "4")
        except (IndexError, KeyError, AttributeError, ValueError):
            return self._answer(code, "A")


def demo_fatek():
    plc = fk.Fatek(DemoPort(), 1)
    plc.nom = "Fatek FBs (demo)"
    return plc


# ---- status ----

def model(st: dict) -> str:
    points = fk.UNIT_POINTS.get(st["points"])
    kind = fk.UNIT_TYPES.get(st["type"])
    if points and kind:
        return f"FBs-{points}{kind}"
    return f"Fatek FBs (unite 16#{st['type']:02X}, points 16#{st['points']:02X})"


def disabled_points(plc) -> list:
    """['Y0', ...]: discretes DISABLED with command 43. A disabled output no longer follows the program and
    keeps the state forced by the user (Manual I, 8.2); None when the PLC refuses the command."""
    out = []
    try:
        for kind in "XY":
            out += [f"{kind}{i}" for i, off in enumerate(plc.read_disabled(kind, 0, 256)) if off]
    except fk.PlcRefused:
        return None
    return out


def cpu_error(plc):
    """(raw R4049, text) or None when R4049 cannot be read."""
    try:
        v = plc.read_words("R", fk.CPU_STATUS, 1)[0]
    except fk.PlcRefused:
        return None
    if not v:
        return v, "aucun defaut"
    return v, fk.CPU_ERRORS.get(v & 0xFF, "code non documente")


def fatek_status(plc) -> dict:
    out = {"marque": "Fatek FBs", "alertes": [], "voyants": [], "details": [], "reference": ""}
    try:
        st = plc.detailed_status()
        plc.detail = st
        out["modele"] = model(st)
        s1 = st["status1"]
        out["details"] += [("OS", f"V{st['os'] >> 4}.{st['os'] & 0xF}X"), ("Programme ladder", f"{st['ladder']} mots"),
                           ("Zones", f"M {st['M']}, S {st['S']}, R {st['R']}, D {st['D']}, T {st['T']}, C {st['C']}")]
    except fk.PlcRefused:
        s1 = plc.status()                              # command 53 not on every OS: 40 has STATUS 1 too
        out["modele"] = "Fatek FBs"
    out["mode"] = "RUN" if s1 & 1 else "STOP"
    out["details"].insert(0, ("Etat (STATUS 1)", f"16#{s1:02X} : " + (", ".join(fk.status_bits(s1)) or "STOP")))
    for bit, text in ((1, "Pile faible"), (2, "Erreur de somme du programme ladder : recharger le programme"),
                      (4, "Chien de garde (WDT) declenche : cycle trop long"), (6, "Arret d'urgence actif")):
        if s1 >> bit & 1:
            out["alertes"].append(text)
    err = cpu_error(plc)
    if err:
        out["details"].append(("Etat CPU (R4049)", f"16#{err[0]:04X} : {err[1]}"))
        if err[0]:
            out["alertes"].append(f"R4049 = 16#{err[0]:04X} : {err[1]}. Le voyant ERR clignote et Y0..Y3 affichent "
                                  "le code (ces sorties sont alors coupees).")
    off = disabled_points(plc)
    plc.disabled = off
    if off:
        out["details"].append(("Points desactives", ", ".join(off[:24]) + (" ..." if len(off) > 24 else "")))
        out["alertes"].append(f"{len(off)} point(s) desactive(s) (Disable) : {', '.join(off[:12])}"
                              f"{' ...' if len(off) > 12 else ''}. Ils ne suivent plus le programme ni l'entree reelle ; "
                              "les reactiver dans WinProladder (Enable).")
    out["voyants"] = [{"nom": "RUN", "texte": "RUN", "allume": bool(s1 & 1), "clignote": False, "defaut": False},
                      {"nom": "ERR", "texte": "Defaut", "allume": bool(s1 & 0x56) or bool(err and err[0]),
                       "clignote": False, "defaut": bool(s1 & 0x56) or bool(err and err[0])}]
    out["details"].append(("Liaison", f"station {plc.station}"))
    out["details"].append(("Non disponible", "copie du programme : WinProladder"))
    return out


def unit_io(d):
    """(inputs, outputs) of the main unit from command 53, None when the unit code is not in the manual."""
    return fk.UNIT_IO.get(fk.UNIT_POINTS.get(d["points"])) if d else None


def io_row(plc, pos, kind, count, label, off):
    try:
        bits = plc.read_bits(kind, 0, count)
        values, ok, etat = " ".join(str(int(b)) for b in bits), True, "ok"
    except fk.FatekError as e:
        values, ok, etat = f"non lu ({e})", False, "non lu"
    forced = [f"{kind}{i}" for i in range(count) if f"{kind}{i}" in (off or [])]
    if forced:
        ok, etat = False, "desactive"
    return {"emplacement": pos, "type": label, "adresse": f"{kind}0..{kind}{count - 1}",
            "configure": {"code": "", "nom": label, "references": f"{count} voies"},
            "en_place": {"code": "", "nom": values, "references": ("desactives : " + ", ".join(forced)) if forced else ""},
            "etat": etat, "ok": ok,
            "variables": [{"adresse": f"{kind}{i}", "libelle": f"{label} {i}"} for i in range(count)]}


def fatek_diagnostic(plc) -> dict:
    st = fatek_status(plc)
    rows = list(st["details"])
    d = getattr(plc, "detail", None)
    if d:
        rows += [("E/S declarees (commande 53)", f"DI {d['di']}, DO {d['do']}, AI {d['ai']}, AO {d['ao']}"),
                 ("Etat detaille (commande 53)", d["brut"][:56] + "...")]
    try:
        rows.append(("Test de boucle (4E)", "OK" if plc.loop_back() else "reponse differente"))
    except fk.FatekError as e:
        rows.append(("Test de boucle (4E)", str(e)))
    io = unit_io(d)
    name = model(d) if d else "Fatek FBs"
    off = getattr(plc, "disabled", None)
    if io:
        modules = [io_row(plc, 0, "X", io[0], f"{name} entrees", off), io_row(plc, 0, "Y", io[1], f"{name} sorties", off)]
    else:
        modules = [io_row(plc, 0, "X", 16, "Unite (type inconnu) X0..X15", off),
                   io_row(plc, 0, "Y", 16, "Unite (type inconnu) Y0..Y15", off)]
    systeme = []
    err = cpu_error(plc)
    if err:
        systeme.append({"adresse": "R4049", "valeur": f"{err[0]}  (16#{err[0]:04X})", "texte": f"Etat CPU : {err[1]}",
                        "ok": not err[0]})
    if off is not None:
        systeme.append({"adresse": "X / Y", "valeur": str(len(off)),
                        "texte": "Points desactives (commande 43)" + (" : " + ", ".join(off[:24]) if off else ""),
                        "ok": not off})
    rows.append(("Modules d'extension", "detectes par la CPU au demarrage, non listes par le protocole FATEK ; "
                                        "leurs X / Y suivent ceux de l'unite. Configuration invalide : R4049 code 8 ou 9."))
    return {"alertes": st["alertes"], "config_compilee": "", "modules": modules, "systeme": systeme, "parametres_cpu": rows}


# ---- values ----

WORD_FORMATS = ["dec", "ud", "hex", "bin"]
DOUBLE_FORMATS = ["dint", "real"]


class FatekVar:
    """R100, D10:real, M5, X0, Y3, RT2, RC5, WY8 (16 outputs as a word). RC200..RC255 are 32-bit counters."""

    def __init__(self, text: str):
        self.text = text
        address, _, fmt = text.partition(":")
        self.kind, self.n, what = fk.parse_address(address)
        self.bit = what == "bit"
        fmt = fmt.strip().lower()
        self.double = fmt in DOUBLE_FORMATS or (self.kind == "RC" and self.n >= 200)
        self.format = fmt or ("bool" if self.bit else "dint" if self.double else "dec")
        if self.bit and fmt:
            raise ValueError(f"{address} est un bit : pas de format")
        if not self.bit and self.format not in WORD_FORMATS + DOUBLE_FORMATS:
            raise ValueError(f"format {fmt} : {', '.join(WORD_FORMATS + DOUBLE_FORMATS)}")
        if self.double and self.kind.startswith("W"):
            raise ValueError(f"{address} : format 32 bits sur R, D, F, RT ou RC")
        self.name = address.strip().upper()

    def read(self, plc):
        if self.bit:
            return int(plc.read_bits(self.kind, self.n, 1)[0])
        return plc.read_words(self.kind, self.n, 1, self.double)[0]

    def write(self, plc, value):
        if self.bit:
            plc.write_bits(self.kind, self.n, [value])
        else:
            plc.write_words(self.kind, self.n, [value], self.double)

    def decode(self, v) -> str:
        if self.bit:
            return str(int(v))
        bits = 32 if self.double else 16
        if self.format == "real":
            return f"{struct.unpack('>f', struct.pack('>I', v))[0]:.7g}"
        if self.format == "hex":
            return f"16#{v:0{bits // 4}X}"
        if self.format == "bin":
            b = f"{v:0{bits}b}"
            return "2#" + "_".join(b[i:i + 4] for i in range(0, bits, 4))
        if self.format == "ud":
            return str(v)
        return str(v - (1 << bits) if v >> (bits - 1) else v)

    def encode(self, text: str) -> int:
        t = text.strip().replace(",", ".") if self.format == "real" else text.strip().upper().replace("_", "")
        if self.bit:
            if t not in ("0", "1"):
                raise ValueError(f"{self.name} est un bit : 0 ou 1")
            return int(t)
        if self.format == "real":
            return struct.unpack(">I", struct.pack(">f", float(t)))[0]
        bits = 32 if self.double else 16
        v = int(t[3:], 16) if t.startswith("16#") else int(t[2:], 2) if t.startswith("2#") else int(t)
        if not -(1 << bits - 1) <= v < (1 << bits):
            raise ValueError(f"{v} ne tient pas sur {bits} bits")
        return v & ((1 << bits) - 1)


def read_values(plc, texts) -> dict:
    out = {"valeurs": {}, "erreurs": {}}
    for t in [str(t) for t in texts][:_drv().MAX_WATCH]:
        try:
            v = FatekVar(t)
            out["valeurs"][t] = v.decode(v.read(plc))
        except ValueError as e:
            out["erreurs"][t] = str(e)
        except fk.PlcRefused as e:
            out["erreurs"][t] = str(e)
    return out


def write_values(plc, items) -> dict:
    pairs = []
    for it in items:
        try:
            v = FatekVar(str(it.get("adresse", "")))
            if v.kind in ("X", "WX", "T", "C"):
                raise ValueError("X : entrees lues par l'automate a chaque cycle ; T / C : bits d'etat "
                                 "(ecrire RT / RC)")
            pairs.append((v, v.encode(str(it.get("valeur", "")))))
        except ValueError as e:
            raise _drv().DriverError(f"{it.get('adresse', '')} : {e}") from None
    if not pairs:
        raise _drv().DriverError("Rien a ecrire")
    out = []
    for v, value in pairs:
        old = v.decode(v.read(plc))
        v.write(plc, value)
        got = v.decode(v.read(plc))
        wanted = v.decode(value)
        out.append({"adresse": v.text, "ancien": old, "demande": wanted, "relu": got, "ok": got == wanted})
    return {"resultats": out, "run": plc.is_running()}


def read_block(plc, zone, start, count) -> dict:
    if zone in fk.DISCRETES:
        values = [int(b) for b in plc.read_bits(zone, start, count)]
    else:
        values = [v - 0x10000 if v >> 15 else v for v in plc.read_words(zone, start, count)]
    return {"adresses": [f"{zone}{start + i}" for i in range(count)], "valeurs": values}


def inputs(plc) -> dict:
    d = getattr(plc, "detail", None)
    if d is None:
        try:
            d = plc.detailed_status()
        except fk.PlcRefused:
            d = None
    io = unit_io(d)
    count = io[0] if io else 12
    notes = [] if io else ["Unite non reconnue : 12 entrees supposees (X0..X11)."]
    notes.append("Modules d'extension : surveiller leurs X dans l'onglet Surveillance.")
    raw = plc.read_bits("X", 0, count)
    return {"unites": [{"nom": f"{model(d) if d else 'Fatek FBs'} (entrees integrees)",
                        "entrees": [{"adresse": f"X{i}", "valeur": int(b)} for i, b in enumerate(raw)]}],
            "notes": notes, "cablage": "Entrees 24 V DC : commun S/S relie au 0 V (capteurs PNP) ou au +24 V "
                                       "(capteurs NPN). Voir le schema de l'unite."}


# ---- R / D data copies ----

def data_csv(values: dict, plc: str, stamp: str) -> str:
    lines = [f"# date;{stamp}", f"# automate;{plc}", "zone;adresse;valeur;signe;hex"]
    for (zone, a), v in sorted(values.items()):
        lines.append(f"{zone};{a};{v};{v - 0x10000 if v >> 15 else v};{v:04X}")
    return "\n".join(lines) + "\n"


def parse_data_csv(text: str) -> tuple:
    out, plc = {}, ""
    for line in text.splitlines():
        line = line.strip()
        if line.startswith("# automate;"):
            plc = line.split(";", 1)[1]
        if not line or line.startswith("#") or line.lower().startswith("zone;"):
            continue
        parts = line.split(";")
        zone = parts[0].strip().upper()
        if len(parts) < 3 or zone not in ("R", "D"):
            continue
        try:
            a = int(parts[1])
            out[(zone, a)] = int(parts[2]) & 0xFFFF
        except ValueError:
            raise _drv().DriverError(f"ligne illisible : {line}") from None
        if zone == "R" and a >= HR_END:
            raise _drv().DriverError(f"R{a} : hors des registres de donnees R0..R{HR_END - 1}")
    if not out:
        raise _drv().DriverError("aucun registre R ou D dans le fichier")
    return out, plc


def read_all(plc, progress=None) -> dict:
    d = getattr(plc, "detail", None) or plc.detailed_status()
    out = {}
    for zone, count in (("R", min(HR_END, d["R"])), ("D", d["D"])):
        for start in range(0, count, fk.MAX_WORDS):
            if progress:
                progress(f"lecture {zone}{start}", 0, 0)
            for i, v in enumerate(plc.read_words(zone, start, min(fk.MAX_WORDS, count - start))):
                out[(zone, start + i)] = v
    return out


def runs(keys) -> list:
    """[(zone, start, length)] of consecutive addresses."""
    out = []
    for zone, a in sorted(keys):
        if out and out[-1][0] == zone and out[-1][1] + out[-1][2] == a and out[-1][2] < fk.MAX_WORDS:
            out[-1][2] += 1
        else:
            out.append([zone, a, 1])
    return out


class FatekOps:
    def __init__(self, session):
        self.s = session

    @property
    def data(self) -> Path:
        return self.s.tsx_backups.parent / "fatek" / "donnees"

    def status(self, plc):
        return fatek_status(plc)

    def diagnostic(self):
        return self.s._call(fatek_diagnostic)

    def values(self, texts):
        return self.s._call(lambda plc: read_values(plc, texts))

    def write(self, items):
        return self.s._call(lambda plc: write_values(plc, items))

    def _mode(self, run):
        def go(plc):
            plc.run() if run else plc.stop()
            time.sleep(0.3)
            if plc.is_running() != run:
                raise _drv().DriverError(f"L'automate est reste en {'STOP' if run else 'RUN'}")
            return {"ok": True}
        return self.s._call(go)

    def start_cpu(self):
        return self._mode(True)

    def stop_cpu(self):
        return self._mode(False)

    def data_list(self):
        return {"dossier": str(self.data), "sauvegardes": tsx_web.list_copies(self.data, tsx_web.DATA_FILE)}

    def data_save(self, note):
        def work(plc, progress):
            values = read_all(plc, progress)
            text = data_csv(values, plc.nom, time.strftime("%Y-%m-%d %H:%M:%S"))
            n = {z: sum(1 for k in values if k[0] == z) for z in ("R", "D")}
            return tsx_web.save_data(self.data, text, plc.nom, note, f"{n['R']} R, {n['D']} D")
        return self.s.start_job("sauvegarde des donnees", work)

    def _saved(self, backup_id):
        path = _drv().backup_path(self.data, backup_id)
        try:
            return parse_data_csv((path / tsx_web.DATA_FILE).read_text(encoding="utf-8"))
        except OSError as e:
            raise _drv().DriverError(f"copie illisible : {e}") from None

    def data_plan(self, backup_id):
        saved, plc_in_file = self._saved(backup_id)

        def run(plc):
            current = read_all(plc)
            diffs = {k: v for k, v in saved.items() if k in current and current[k] != v}

            def s16(v):
                return v - 0x10000 if v >> 15 else v
            return {"zone": "R / D", "mots": len(saved), "differents": len(diffs), "zone_automate": len(current),
                    "hors_zone": sum(1 for k in saved if k not in current), "kw_ignores": 0,
                    "automate_fichier": plc_in_file, "automate": plc.nom, "run": plc.is_running(),
                    "exemples": [{"adresse": f"{z}{a}", "automate": s16(current[(z, a)]), "fichier": s16(diffs[(z, a)])}
                                 for z, a in sorted(diffs)[:12]]}
        return self.s._call(run)

    def data_restore(self, backup_id):
        saved, _ = self._saved(backup_id)

        def work(plc, progress):
            progress("lecture des R et D de l'automate", 0, 0)
            current = read_all(plc)
            diffs = {k: v for k, v in saved.items() if k in current and current[k] != v}
            todo = runs(diffs)
            for i, (zone, start, length) in enumerate(todo, 1):
                progress(f"ecriture {zone}{start} ({length} mot(s))", i, len(todo))
                plc.write_words(zone, start, [saved[(zone, a)] for a in range(start, start + length)])
            progress("verification", len(todo), len(todo))
            after = read_all(plc)
            wrong = [f"{z}{a}" for z, a in sorted(saved) if (z, a) in after and after[(z, a)] != saved[(z, a)]]
            return {"ecrits": len(diffs), "differents_apres": wrong[:20], "nb_differents_apres": len(wrong)}
        return self.s.start_job("restauration des donnees", work)

    def data_export(self, backup_id):
        return _drv().export_zip(self.data, backup_id, "donnees_fatek")

    def data_import(self, files, note):
        made, ignored = [], []
        for name, data in files:
            base = Path(name.replace("\\", "/")).name
            if not base.lower().endswith(".csv"):
                ignored.append(base)
                continue
            values, plc = parse_data_csv(data.decode("utf-8", "replace"))
            text = data_csv(values, plc or "", time.strftime("%Y-%m-%d %H:%M:%S"))
            made.append(tsx_web.save_data(self.data, text, plc or "", note or f"importe de {base}", f"{len(values)} mots"))
        if not made:
            raise _drv().DriverError("Aucun fichier .csv de donnees Fatek dans les fichiers choisis")
        return {"id": made[-1]["id"], "comptes": ", ".join(m["comptes"] for m in made), "ignores": ignored}

    def __getattr__(self, name):
        raise _drv().DriverError("Fatek FBs : fonction non disponible (copie du programme : WinProladder)")
