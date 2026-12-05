"""Siemens S7-1200 in the web interface: status, watch / write of I, Q, M and DB, CPU inputs test.

Ethernet, S7 base protocol (plc_online.protocols.s7tcp). What the 1200 does not give through it
(program copy, RUN / STOP, clock) needs TIA Portal: see docs/s7-1200.md.
"""
import re
import struct

from plc_online.protocols.s7 import S7Error
from plc_online.protocols.s7_vars import AddressError, Var
from plc_online.protocols.s7tcp import S71200, S7Refused, item_error

SETTINGS = [{"cle": "ip", "nom": "Adresse IP de la CPU", "defaut": "192.168.0.1", "type": "texte"},
            {"cle": "rack", "nom": "Rack", "defaut": 0},
            {"cle": "slot", "nom": "Emplacement CPU", "defaut": 1}]

# order number "6ES7 2xy-1zw..": xy = CPU, z = supply / outputs, w = F for fail-safe
CPUS = {"211": ("CPU 1211C", 6), "212": ("CPU 1212C", 8), "214": ("CPU 1214C", 14), "215": ("CPU 1215C", 14),
        "217": ("CPU 1217C", 14)}
VARIANTS = {"A": "DC/DC/DC", "B": "AC/DC/Rly", "H": "DC/DC/Rly"}
ORDER = re.compile(r"6ES7\s*(21[1-7])-?1([ABH])([A-Z])(\d)", re.IGNORECASE)


def _drv():
    from plc_online.web import drivers
    return drivers


def cpu_model(order: str) -> dict:
    """{'nom': 'CPU 1214C DC/DC/DC', 'entrees': 14} from the order number, {} if unknown."""
    m = ORDER.search(order or "")
    if not m or m.group(1) not in CPUS:
        return {}
    name, inputs = CPUS[m.group(1)]
    if m.group(3).upper() == "F":
        name = name[:-1] + "FC"
    return {"nom": f"{name} {VARIANTS[m.group(2).upper()]}", "entrees": inputs}


def open_s71200(settings: dict):
    ip = str(settings.get("ip") or "").strip()
    if not ip:
        raise _drv().DriverError("Adresse IP de la CPU manquante")
    try:
        rack, slot = int(settings.get("rack") or 0), int(settings.get("slot", 1))
    except (TypeError, ValueError):
        raise _drv().DriverError("Rack et emplacement : des nombres") from None
    try:
        return S71200(ip, rack, slot).open()
    except S7Error as e:
        raise _drv().DriverError(str(e)) from None


# ---- demo: a fake socket that answers like a CPU 1214C ----

def _record_0011(index: int, text: str, a1: int, a2: int) -> bytes:
    return struct.pack(">H", index) + text.encode().ljust(20) + struct.pack(">HHH", 0, a1, a2)


class DemoSocket:
    """Answers TPKT / COTP / S7 frames from memory. put_get=False refuses reads like a CPU
    without "Permit access with PUT/GET"; DB 2 is 'optimized' (absolute access refused)."""
    FRAGMENT = 100

    def __init__(self, put_get=True):
        self.put_get, self.running = put_get, True
        self.mem = {"I": bytearray(16), "Q": bytearray(16), "M": bytearray(256)}
        self.dbs = {1: bytearray(64), 10: bytearray(32)}
        self.optimized = {2}
        self.mem["I"][0] = 0b00000101
        self.mem["M"][10:12] = (1234).to_bytes(2, "big")
        self.dbs[1][0:4] = struct.pack(">f", 21.5)
        self.dbs[1][4:8] = (100000).to_bytes(4, "big")
        self.inbox, self.pending = b"", b""
        self.szl_left = b""
        self.calls = []

    def settimeout(self, t):
        pass

    def close(self):
        pass

    def sendall(self, frame):
        self.calls.append(bytes(frame))
        body = bytes(frame[4:])
        if body[1] == 0xE0:                                  # connection request
            remote = struct.unpack(">H", body[-2:])[0]
            self.pending += self._tpkt(b"\x11\xD0" + body[2:]) if remote & 0x1F in (0, 1) else self._tpkt(b"\x06\x80\x00\x00\x00\x01\x00")
            return
        self.pending += self._tpkt(b"\x02\xF0\x80" + self._s7(body[3:]))

    def recv(self, n):
        out, self.pending = self.pending[:n], self.pending[n:]
        return out

    @staticmethod
    def _tpkt(payload):
        return b"\x03\x00" + struct.pack(">H", len(payload) + 4) + payload

    @staticmethod
    def _ack(ref, param, data=b"", err=0):
        return struct.pack(">BBHHHHH", 0x32, 3, 0, ref, len(param), len(data), err) + param + data

    def _area(self, code, db):
        if code == 0x84:
            if db in self.optimized:
                return 0x05
            return self.dbs.get(db, 0x0A)
        return self.mem.get({0x81: "I", 0x82: "Q", 0x83: "M"}.get(code, ""), 0x05)

    def _s7(self, pdu):
        kind, ref = pdu[1], struct.unpack(">H", pdu[4:6])[0]
        plen, dlen = struct.unpack(">HH", pdu[6:10])
        param, data = pdu[10:10 + plen], pdu[10 + plen:10 + plen + dlen]
        if kind == 7:
            return self._userdata(ref, param, data)
        if param[0] == 0xF0:
            return self._ack(ref, param[:6] + struct.pack(">H", 240))
        if not self.put_get:
            return self._ack(ref, b"", err=0x8104)
        items = [param[2 + 12 * i:14 + 12 * i] for i in range(param[1])]
        if param[0] == 0x04:
            out = b""
            for k, it in enumerate(items):
                count, db, code = struct.unpack(">HH", it[4:8])[0], struct.unpack(">H", it[6:8])[0], it[8]
                start = int.from_bytes(it[9:12], "big") // 8
                zone = self._area(code, db)
                if isinstance(zone, int) or start + count > len(zone):
                    out += bytes([zone if isinstance(zone, int) else 0x05, 0, 0, 0])
                    continue
                part = bytes(zone[start:start + count])
                out += bytes([0xFF, 0x04]) + struct.pack(">H", count * 8) + part
                if count % 2 and k < len(items) - 1:
                    out += b"\x00"
            return self._ack(ref, param[:2], out)
        if param[0] == 0x05:
            it = items[0]
            code, db = it[8], struct.unpack(">H", it[6:8])[0]
            address = int.from_bytes(it[9:12], "big")
            zone = self._area(code, db)
            if isinstance(zone, int) or code == 0x81:
                return self._ack(ref, param[:2], bytes([zone if isinstance(zone, int) else 0x03]))
            if it[3] == 0x01:                               # bit
                byte, bit = divmod(address, 8)
                zone[byte] = zone[byte] | 1 << bit if data[4] else zone[byte] & ~(1 << bit)
            else:
                n = struct.unpack(">H", data[2:4])[0] // 8
                zone[address // 8:address // 8 + n] = data[4:4 + n]
            return self._ack(ref, param[:2], b"\xFF")
        return self._ack(ref, b"", err=0x8104)

    def _szl(self, szl_id):
        if szl_id == 0x0011:
            recs = [_record_0011(1, "6ES7 214-1AG40-0XB0", 0x0000, 0x0000),
                    _record_0011(6, "6ES7 214-1AG40-0XB0", ord("V") << 8 | 1, 0),
                    _record_0011(7, "", ord("V") << 8 | 4, 0x0400)]
            size = 28
        elif szl_id == 0x001C:
            recs = [struct.pack(">H", i) + t.encode().ljust(32, b"\x00")
                    for i, t in ((1, "Ligne 3"), (2, "PLC_1"), (5, "S V-L9X12345 2021"))]
            size = 34
        elif szl_id == 0x0000:
            recs = [struct.pack(">H", i) for i in (0x0000, 0x0011, 0x001C, 0x0424)]
            size = 2
        elif szl_id == 0x0424:
            recs = [bytes([0x51, 0x01 if self.running else 0x02, 0xFF, 0x08 if self.running else 0x04]) + bytes(16)]
            size = 20
        else:
            return None
        return struct.pack(">HHHH", szl_id, 0, size, len(recs)) + b"".join(recs)

    def _userdata(self, ref, param, data):
        method, seq = param[4], param[7]
        if method == 0x11:                                   # first request
            szl = self._szl(struct.unpack(">H", data[4:6])[0])
            if szl is None:
                return self._userdata_answer(ref, 0, b"\x0A\x00\x00\x00", last=True)
            self.szl_left = szl
        part, self.szl_left = self.szl_left[:self.FRAGMENT], self.szl_left[self.FRAGMENT:]
        return self._userdata_answer(ref, seq + 1, b"\xFF\x09" + struct.pack(">H", len(part)) + part,
                                     last=not self.szl_left)

    @staticmethod
    def _userdata_answer(ref, seq, data, last):
        param = bytes([0, 1, 0x12, 0x08, 0x12, 0x84, 0x01, seq, 0x00 if last else 0x01, 0, 0, 0])
        return struct.pack(">BBHHHH", 0x32, 7, 0, ref, len(param), len(data)) + param + data


def demo_s71200(put_get=True):
    plc = S71200("192.168.0.1 (demo)", sock=DemoSocket(put_get)).open()
    plc.nom = "S7-1200 (demo)"
    return plc


# ---- status ----

def s71200_status(plc) -> dict:
    out = {"marque": "Siemens S7-1200", "alertes": [], "voyants": [], "details": []}
    try:
        info = plc.identity()
        out["reference"] = info.get("reference", "")
        out["modele"] = cpu_model(out["reference"]).get("nom") or info.get("nom_module") or "CPU S7-1200"
        for key, label in (("firmware", "Firmware"), ("materiel", "Version materiel"), ("nom_automate", "Station"),
                           ("nom_module", "Nom de la CPU"), ("numero_serie", "N° de serie")):
            if info.get(key):
                out["details"].append((label, info[key]))
        plc.cpu = cpu_model(out["reference"])
    except S7Refused as e:
        out["modele"], out["reference"] = "CPU S7-1200", ""
        out["alertes"].append(f"Identification non lue : {e}")
    try:
        mode, raw = plc.mode()
        out["mode"] = "STOP" if mode != "RUN" and "STOP" in mode else mode
        out["details"].append(("Etat (SZL 0424)", f"{mode} (16#{raw:02X})"))
    except S7Refused as e:
        out["mode"] = "?"
        out["alertes"].append(f"Mode RUN / STOP non lu : {e}")
    out["details"].append(("Liaison", f"{plc.ip}, rack {plc.rack}, emplacement {plc.slot}, PDU {plc.pdu_size} octets"))
    try:
        plc.read_bytes("M", 0, 1)
        out["details"].append(("Acces PUT/GET", "autorise"))
    except S7Refused as e:
        out["details"].append(("Acces PUT/GET", "refuse"))
        out["alertes"].append(f"Lecture des donnees refusee : {e}")
    out["details"].append(("Non disponible", "copie du programme, RUN / STOP, horloge : TIA Portal"))
    return out


def s71200_diagnostic(plc) -> dict:
    st = s71200_status(plc)
    rows = list(st["details"])
    try:
        raw = plc.read_szl_raw(0x0000, 0)
        ids = [struct.unpack(">H", raw[8 + 2 * i:10 + 2 * i])[0] for i in range(struct.unpack(">H", raw[6:8])[0])]
        rows.append(("Listes SZL disponibles", " ".join(f"{i:04X}" for i in ids)))
    except S7Error as e:
        rows.append(("Listes SZL disponibles", str(e)))
    return {"alertes": st["alertes"], "config_compilee": "", "modules": [], "systeme": [],
            "parametres_cpu": rows}


# ---- values ----

def _var(text):
    v = Var(str(text))
    if v.area in ("T", "C"):
        raise AddressError("S7-1200 : pas de T / Z (temporisations IEC dans un DB : DB5.DBD0...)")
    return v


def read_values(plc, texts) -> dict:
    variables, errors = [], {}
    for t in [str(t) for t in texts][:_drv().MAX_WATCH]:
        try:
            variables.append(_var(t))
        except AddressError as e:
            errors[t] = str(e)
    raw = plc.read_vars(variables) if variables else {}
    values = {}
    for v in variables:
        r = raw.get(v)
        if isinstance(r, (bytes, bytearray)):
            values[v.text] = v.decode(r)
        else:
            errors[v.text] = item_error(r) if isinstance(r, int) else "pas de reponse"
    return {"valeurs": values, "erreurs": errors}


def write_values(plc, items) -> dict:
    pairs = []
    for it in items:
        try:
            var = _var(it.get("adresse", ""))
            if var.area == "I":
                raise AddressError("les entrees I sont ecrites par la CPU a chaque cycle : ecrire Q, M ou DB")
            pairs.append((var, var.encode(str(it.get("valeur", "")))))
        except (AddressError, ValueError) as e:
            raise _drv().DriverError(f"{it.get('adresse', '')} : {e}") from None
    if not pairs:
        raise _drv().DriverError("Rien a ecrire")
    variables = [v for v, _ in pairs]
    old = plc.read_vars(variables)
    for v, data in pairs:
        plc.write_var(v, data)
    back = plc.read_vars(variables)

    def text(v, r):
        return v.decode(r) if isinstance(r, (bytes, bytearray)) else None
    out = []
    for v, data in pairs:
        wanted = str(data[0]) if v.bit is not None else v.decode(data)
        got = text(v, back.get(v))
        out.append({"adresse": v.text, "ancien": text(v, old.get(v)), "demande": wanted, "relu": got, "ok": got == wanted})
    return {"resultats": out}


def inputs(plc) -> dict:
    cpu = getattr(plc, "cpu", None) or cpu_model(plc.identity().get("reference", ""))
    count = cpu.get("entrees") or 14
    raw = plc.read_bytes("I", 0, (count + 7) // 8)
    notes = [] if cpu else ["CPU non reconnue : 14 entrees supposees (I0.0..I1.5)."]
    notes.append("Modules d'extension (SM) et signal board : non listes par ce protocole ; surveiller leurs adresses "
                 "(voir la vue des appareils de TIA Portal) dans l'onglet Surveillance.")
    return {"unites": [{"nom": f"{cpu.get('nom', 'CPU S7-1200')} (entrees integrees)",
                        "entrees": [{"adresse": f"I{k // 8}.{k % 8}", "valeur": raw[k // 8] >> (k % 8) & 1}
                                    for k in range(count)]}],
            "notes": notes, "cablage": "Entrees 24 V DC, commun 1M : relie au 0 V (capteurs PNP) ou au +24 V "
                                       "(capteurs NPN). Voir le schema de la CPU."}


def read_block(plc, zone, start, count) -> dict:
    size = 2 if zone.endswith("W") else 1
    raw = plc.read_bytes(zone[0], start, count * size)
    values = list(struct.unpack(f">{count}h", raw)) if size == 2 else list(raw)
    return {"adresses": [f"{zone}{start + i * size}" for i in range(count)], "valeurs": values}


class S71200Ops:
    def __init__(self, session):
        self.s = session

    def status(self, plc):
        return s71200_status(plc)

    def diagnostic(self):
        return self.s._call(s71200_diagnostic)

    def values(self, texts):
        return self.s._call(lambda plc: read_values(plc, texts))

    def write(self, items):
        return self.s._call(lambda plc: write_values(plc, items))

    def __getattr__(self, name):
        raise _drv().DriverError("S7-1200 : fonction non disponible par ce protocole (copie du programme, "
                                 "RUN / STOP et horloge : TIA Portal)")
