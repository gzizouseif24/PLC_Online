"""Siemens S7-1200 over Ethernet: the S7 "base" protocol on ISO-on-TCP (RFC 1006, TCP port 102).

No TIA Portal, no DLL: plain sockets. The S7-1200 answers the base protocol only as an HMI
would use it (Snap7 compatibility table, snap7.sourceforge.net/snap7_client.html):
  - read / write of I, Q, M and DB (global DBs, "Optimized block access" off),
  - read SZL (system status lists),
  - no timers / counters (the 1200 has IEC timers in DBs), no clock, no RUN / STOP,
    no block list / upload / download: those need the newer S7comm-plus protocol (TIA Portal).
In TIA Portal, CPU properties > Protection & Security: "Permit access with PUT/GET
communication from remote partner" must be ticked, or every read is refused.

Frames (all big-endian):
  TPKT   03 00 <length 2B>                          (RFC 1006)
  COTP   CR: 11 E0 0000 0001 00 C0 01 0A C1 02 <local TSAP> C2 02 <remote TSAP>; CC answers D0
         DT: 02 F0 80
  S7     32 <ROSCTR> 0000 <PDU ref 2B> <param len 2B> <data len 2B> [error class, code if ROSCTR 2/3]
         ROSCTR 1 job, 3 ack with data, 7 userdata (SZL)
Remote TSAP = connection type (1 = PG) << 8 | rack * 32 + slot. S7-1200: rack 0, slot 1
(slot 0 is accepted too by some firmware; the driver tries it if slot 1 is refused).
"""
import socket
import struct

from plc_online.protocols.s7 import S7Error, parse_component, parse_identity, parse_szl
from plc_online.protocols.s7_vars import AREA_CODES, plan_reads, split_values

PORT = 102
LOCAL_TSAP = 0x0100
PG = 1

# item return codes (byte 0 of each item in a read / write answer)
ITEM_CODES = {
    0x01: "defaut materiel",
    0x03: "acces refuse (protection de la CPU, ou PUT/GET non autorise)",
    0x05: "adresse hors de la zone (DB trop court, ou DB a acces optimise : decocher \"Acces optimise au bloc\" "
          "dans les proprietes du DB)",
    0x06: "type de donnee non pris en charge",
    0x07: "type de donnee incoherent",
    0x0A: "objet inexistant (ce DB n'existe pas dans la CPU)",
}
# error class / code in the S7 header of an ack
HEADER_CODES = {
    0x8104: "fonction refusee par la CPU : dans TIA Portal, proprietes de la CPU > Protection & Securite > "
            "Mecanismes de connexion, cocher \"Permettre l'acces via PUT/GET\", puis charger la configuration",
    0x8500: "trame trop longue pour la CPU",
    0x8701: "requete incorrecte",
    0xD602: "acces refuse (protection de la CPU)",
}
# low nibble of byte 3 of the SZL 0x0424 record (manual A5E02790053, SSL-ID W#16#xy24)
MODES = {0: "?", 1: "STOP", 2: "STOP", 3: "STOP", 4: "STOP", 5: "DEMARRAGE", 6: "DEMARRAGE", 7: "DEMARRAGE",
         8: "RUN", 10: "ARRET (HOLD)", 13: "DEFAUT"}


class S7Refused(S7Error):
    """The CPU answered but refused the request: the link is still good."""


def item_error(code: int) -> str:
    return ITEM_CODES.get(code, f"refuse par la CPU (code {code:02X})")


def tpkt(payload: bytes) -> bytes:
    return b"\x03\x00" + struct.pack(">H", len(payload) + 4) + payload


def cotp_cr(local: int, remote: int) -> bytes:
    body = (b"\xE0\x00\x00\x00\x01\x00" + b"\xC0\x01\x0A" + b"\xC1\x02" + struct.pack(">H", local)
            + b"\xC2\x02" + struct.pack(">H", remote))
    return bytes([len(body)]) + body


def s7_header(rosctr: int, ref: int, param: bytes, data: bytes = b"") -> bytes:
    return struct.pack(">BBHHHH", 0x32, rosctr, 0, ref, len(param), len(data)) + param + data


def item_spec(area: str, db: int, start: int, count: int, bit=None) -> bytes:
    """Read / write variable item: 12 0A 10 <transport> <count 2B> <db 2B> <area> <bit address 3B>."""
    if area not in ("I", "Q", "M", "DB"):
        raise S7Refused(f"zone {area} : pas sur S7-1200 (I, Q, M et DB seulement)")
    address = start * 8 + (bit or 0)
    return (bytes([0x12, 0x0A, 0x10, 0x01 if bit is not None else 0x02]) + struct.pack(">HH", count, db)
            + bytes([AREA_CODES[area]]) + address.to_bytes(3, "big"))


def remote_tsap(rack: int, slot: int, kind: int = PG) -> int:
    return kind << 8 | (rack * 0x20 + slot)


class S71200:
    """One ISO-on-TCP connection. `sock` lets tests and the demo pass a fake socket."""

    def __init__(self, ip: str, rack: int = 0, slot: int = 1, port: int = PORT, timeout: float = 3.0,
                 sock=None, log=None):
        self.ip, self.rack, self.slot, self.port, self.timeout = ip, rack, slot, port, timeout
        self.sock, self.log = sock, log or (lambda msg: None)
        self.pdu_size, self.ref = 240, 0
        self.nom = f"S7-1200 {ip}"

    # ---- link ----

    def open(self):
        slots = [self.slot] + ([0] if self.slot == 1 and self.sock is None else [])
        last = None
        for slot in slots:
            try:
                self._connect(slot)
                self.slot = slot
                return self
            except S7Refused as e:
                last = e
                self.close()
        raise last

    def _connect(self, slot: int):
        if self.sock is None:
            try:
                self.sock = socket.create_connection((self.ip, self.port), self.timeout)
            except OSError as e:
                raise S7Error(f"pas de reponse de {self.ip}:{self.port} ({e}) : cable, adresse IP, sous-reseau du PC ?") from None
            self.sock.settimeout(self.timeout)
        self._send(cotp_cr(LOCAL_TSAP, remote_tsap(self.rack, slot)))
        cc = self._recv()
        if len(cc) < 2 or cc[1] != 0xD0:
            raise S7Refused(f"connexion refusee par la CPU (rack {self.rack}, emplacement {slot}) : {cc[:8].hex(' ')}")
        param = b"\xF0\x00" + struct.pack(">HHH", 1, 1, 480)
        answer = self._job(param, rosctr=1)
        self.pdu_size = struct.unpack(">H", answer[0][6:8])[0] if len(answer[0]) >= 8 else 240
        self.log(f"   connecte : rack {self.rack}, emplacement {slot}, PDU {self.pdu_size} octets")

    def close(self):
        if self.sock is not None:
            try:
                self.sock.close()
            except OSError:
                pass
        self.sock = None

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.close()

    def _send(self, cotp: bytes, payload: bytes = b""):
        frame = tpkt(cotp + payload)
        self.log(f"-> {frame.hex(' ')}")
        try:
            self.sock.sendall(frame)
        except OSError as e:
            raise S7Error(f"envoi impossible : {e}") from None

    def _read_exact(self, n: int) -> bytes:
        out = b""
        while len(out) < n:
            try:
                chunk = self.sock.recv(n - len(out))
            except socket.timeout:
                raise S7Error("pas de reponse de la CPU (delai depasse)") from None
            except OSError as e:
                raise S7Error(f"liaison coupee : {e}") from None
            if not chunk:
                raise S7Error("la CPU a ferme la connexion")
            out += chunk
        return out

    def _recv(self) -> bytes:
        """One TPKT; returns the COTP part and what follows."""
        head = self._read_exact(4)
        if head[0] != 3:
            raise S7Error(f"trame inattendue : {head.hex(' ')}")
        body = self._read_exact(struct.unpack(">H", head[2:4])[0] - 4)
        self.log(f"<- {(head + body).hex(' ')}")
        return body

    def _job(self, param: bytes, data: bytes = b"", rosctr: int = 1):
        """Send one S7 PDU, return (param, data) of the answer."""
        self.ref = self.ref % 0xFFFF + 1
        self._send(b"\x02\xF0\x80", s7_header(rosctr, self.ref, param, data))
        body = self._recv()
        if len(body) < 3 or body[1] != 0xF0:
            raise S7Error(f"trame COTP inattendue : {body[:8].hex(' ')}")
        pdu = body[3:]
        if len(pdu) < 10 or pdu[0] != 0x32:
            raise S7Error(f"reponse S7 inattendue : {pdu[:12].hex(' ')}")
        kind = pdu[1]
        head = 12 if kind in (2, 3) else 10
        plen, dlen = struct.unpack(">HH", pdu[6:10])
        if kind in (2, 3):
            err = struct.unpack(">H", pdu[10:12])[0]
            if err:
                raise S7Refused(HEADER_CODES.get(err, f"refuse par la CPU (erreur {err:04X})"))
        return pdu[head:head + plen], pdu[head + plen:head + plen + dlen]

    # ---- data ----

    def read_many(self, requests):
        """requests = [(area, db, start, count)] -> [bytes or int item code], several per PDU."""
        results = [None] * len(requests)
        jobs = []                      # (index in requests, area, db, start, count) split to fit a PDU
        room = self.pdu_size - 20      # answer: 14 B header + 4 B item header + fill byte, even
        for i, (area, db, start, count) in enumerate(requests):
            for off in range(0, count, room):
                jobs.append((i, area, db, start + off, min(room, count - off)))
        parts = {}
        while jobs:
            batch, ask, answer = [], 14, 14
            while jobs and len(batch) < 20 and ask + 12 <= self.pdu_size and answer + 4 + jobs[0][4] + 1 <= self.pdu_size:
                job = jobs.pop(0)
                batch.append(job)
                ask += 12
                answer += 4 + job[4] + 1
            if not batch:
                batch.append(jobs.pop(0))
            param = bytes([0x04, len(batch)]) + b"".join(item_spec(a, db, s, n) for _, a, db, s, n in batch)
            _, data = self._job(param)
            pos = 0
            for k, (i, *_rest) in enumerate(batch):
                if pos + 4 > len(data):
                    raise S7Error(f"reponse de lecture tronquee : {data.hex(' ')}")
                code, ts, length = data[pos], data[pos + 1], struct.unpack(">H", data[pos + 2:pos + 4])[0]
                if code != 0xFF:
                    parts.setdefault(i, []).append(code)
                    pos += 4
                    continue
                n = length // 8 if ts in (0x03, 0x04, 0x05) else length
                if ts == 0x03:
                    n = 1
                parts.setdefault(i, []).append(data[pos + 4:pos + 4 + n])
                pos += 4 + n + (n % 2 if k < len(batch) - 1 else 0)
        for i, chunks in parts.items():
            bad = [c for c in chunks if isinstance(c, int)]
            results[i] = bad[0] if bad else b"".join(chunks)
        return results

    def read_bytes(self, area: str, start: int, count: int, db: int = 0) -> bytes:
        r = self.read_many([(area, db, start, count)])[0]
        if isinstance(r, int):
            raise S7Refused(f"{area}{db or ''} {start}..{start + count - 1} : {item_error(r)}")
        return r

    def _write(self, spec: bytes, data: bytes):
        param = bytes([0x05, 1]) + spec
        _, answer = self._job(param, data)
        if not answer or answer[0] != 0xFF:
            raise S7Refused(item_error(answer[0] if answer else 0))

    def write_bytes(self, area: str, start: int, data: bytes, db: int = 0):
        room = self.pdu_size - 28
        for off in range(0, len(data), room):
            part = data[off:off + room]
            self._write(item_spec(area, db, start + off, len(part)),
                        b"\x00\x04" + struct.pack(">H", len(part) * 8) + part)

    def write_bit(self, area: str, byte: int, bit: int, value: int, db: int = 0):
        self._write(item_spec(area, db, byte, 1, bit), b"\x00\x03\x00\x01" + bytes([1 if value else 0]))

    def read_vars(self, variables) -> dict:
        """{Var: bytes or int item code} for watch table variables (plc_online.protocols.s7_vars)."""
        plan = plan_reads(variables)
        out = {}
        for read, r in zip(plan, self.read_many([(a, db, s, n) for a, db, s, n, _ in plan])):
            if isinstance(r, int) or r is None:
                out.update({v: r for v in read[4]})
            else:
                out.update(split_values(read, r))
        return out

    def write_var(self, var, data: bytes):
        if var.bit is not None:
            self.write_bit(var.area, var.start, var.bit, data[0], var.db)
        else:
            self.write_bytes(var.area, var.start, data, var.db)

    # ---- system status lists ----

    def read_szl_raw(self, szl_id: int, index: int = 0) -> bytes:
        """Whole SZL answer (header + records), following the fragments."""
        param = bytes([0x00, 0x01, 0x12, 0x04, 0x11, 0x44, 0x01, 0x00])
        p, data = self._job(param, b"\xFF\x09\x00\x04" + struct.pack(">HH", szl_id, index), rosctr=7)
        out = b""
        for _ in range(64):
            if len(p) >= 12 and struct.unpack(">H", p[10:12])[0]:
                raise S7Refused(f"SZL {szl_id:04X} index {index:04X} refusee (erreur {p[10]:02X}{p[11]:02X})")
            if not data or data[0] != 0xFF:
                code = data[0] if data else 0
                raise S7Refused(f"SZL {szl_id:04X} index {index:04X} : "
                                + ("liste non disponible sur cette CPU" if code == 0x0A else item_error(code)))
            length = struct.unpack(">H", data[2:4])[0]
            out += data[4:4 + length]
            if len(p) < 10 or p[9] == 0:                # last data unit
                return out
            seq = p[7]
            p, data = self._job(bytes([0x00, 0x01, 0x12, 0x08, 0x12, 0x44, 0x01, seq, 0, 0, 0, 0]),
                                b"\x0A\x00\x00\x00", rosctr=7)
        raise S7Error(f"SZL {szl_id:04X} : trop de fragments")

    def read_szl(self, szl_id: int, index: int = 0):
        return parse_szl(self.read_szl_raw(szl_id, index), szl_id)

    def identity(self) -> dict:
        """Order number, hardware and firmware versions (SZL 0x0011), names (SZL 0x001C)."""
        info = parse_identity(self.read_szl(0x0011, 0)[1])
        try:
            info.update(parse_component(self.read_szl(0x001C, 0)[1]))
        except S7Refused as e:
            self.log(f"   SZL 001C : {e}")
        return info

    def mode(self) -> tuple:
        """(mode text, raw byte) from SZL 0x0424."""
        records = self.read_szl(0x0424, 0)[1]
        if not records or len(records[0]) < 4:
            raise S7Error("etat de fonctionnement vide (SZL 0424)")
        raw = records[0][3]
        return MODES.get(raw & 0x0F, "?"), raw
