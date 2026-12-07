#!/usr/bin/env python3
"""Test du programme de demo "remplissage de cuve" sur S7-1200 (DB_HMI = DB1, acces standard).

    python tools/s71200_tank_test.py --sim                         tout le test sur une cuve simulee (rapide)
    python tools/s71200_tank_test.py --ip 192.168.0.1                       tout le test sur l'automate
    python tools/s71200_tank_test.py --ip 192.168.0.1 --tests T1,T5 --trace  quelques tests, ecritures affichees

Ecrit seulement dans DB1 (bits de commande, Auto_Mode, Level) ; lit DB1 et les sorties Q0.0..Q0.3.
N'ecrit jamais dans Q ni dans les DB d'instance. Avant la premiere ecriture : lecture de DB1 et
confirmation OUI (sauf --oui).

Offsets de DB_HMI (TIA Portal, colonne "Offset") : P1 0.0, P2 2.0, P3 4.0 (UDT_pump, 2 octets), Level 6.0,
valve_cmd 10.0, Auto_Mode 10.1, Auto_Pumps 10.2, Auto_Valve 10.3, Step 12.0, Alarm_Word 14.0.
Si le DB change : --offsets Auto_Mode=10.1,Step=12,... (les tests sans leurs offsets sont marques SAUTE).
Journal du T7 : tank_T7_<date>.csv (separateur ;, virgule decimale, comme les autres CSV de l'outil).
"""
import argparse
import csv
import struct
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from plc_online.protocols.s7 import S7Error  # noqa: E402
from plc_online.protocols.s7tcp import S71200, S7Refused, item_error  # noqa: E402

DB = 1
PUMPS = {"P1": 0, "P2": 2, "P3": 4}                  # byte of each pump struct in DB1
BITS = {"Start": 0, "Stop": 1, "Reset": 2, "Sim_Fault": 3, "Running": 4, "Fault": 5}
FIXED = {"Level": (6, None), "valve_cmd": (10, 0)}
DEFAULT_OFFSETS = {"Auto_Mode": (10, 1), "Auto_Pumps": (10, 2), "Auto_Valve": (10, 3), "Step": (12, None),
                   "Alarm_Word": (14, None)}               # DB_HMI as compiled in TIA Portal
UNKNOWN = ("Auto_Mode", "Auto_Pumps", "Auto_Valve", "Step", "Alarm_Word")
Q_NAMES = ("Q0.0", "Q0.1", "Q0.2", "Q0.3")          # P1, P2, P3, valve
PULSE = 0.3
POLL = 0.1


def parse_offsets(text: str) -> dict:
    """'Auto_Mode=10.1,Step=12' -> {'Auto_Mode': (10, 1), 'Step': (12, None)}."""
    out = {}
    for part in filter(None, (p.strip() for p in (text or "").split(","))):
        name, _, where = part.partition("=")
        name = name.strip()
        if name not in UNKNOWN:
            raise ValueError(f"--offsets : {name!r} inconnu ({', '.join(UNKNOWN)})")
        byte, _, bit = where.strip().partition(".")
        bool_var = name in ("Auto_Mode", "Auto_Pumps", "Auto_Valve")
        if bool_var != bool(bit):
            raise ValueError(f"--offsets : {name} = {where} ({'octet.bit' if bool_var else 'octet pair, sans bit'})")
        out[name] = (int(byte), int(bit) if bit else None)
        if not bool_var and int(byte) % 2:
            raise ValueError(f"--offsets : {name} est un Int / Word, son offset est pair dans un DB standard")
    return out


# ---- PLC access: one snapshot = DB1 + QB0 in one request ----

class Plant:
    def __init__(self, plc, offsets: dict, clock, log=None):
        self.plc, self.off, self.clock = plc, {**FIXED, **offsets}, clock
        self.log = log or (lambda msg: None)
        ends = [b + (4 if n == "Level" else 2 if bit is None else 1) for n, (b, bit) in self.off.items()]
        self.size = max(ends + [6])

    def has(self, *names) -> bool:
        return all(n in self.off for n in names)

    def snap(self) -> dict:
        db, q = self.plc.read_many([("DB", DB, 0, self.size), ("Q", 0, 0, 1)])
        for what, r in (("DB1", db), ("QB0", q)):
            if isinstance(r, int):
                raise S7Refused(f"lecture {what} : {item_error(r)}")
        s = {"t": self.clock.now(), "Level": struct.unpack(">f", db[6:10])[0], "valve_cmd": db[10] & 1}
        for p, b in PUMPS.items():
            for name, bit in BITS.items():
                s[f"{p}.{name}"] = db[b] >> bit & 1
        for name in ("Auto_Mode", "Auto_Pumps", "Auto_Valve"):
            if name in self.off:
                b, bit = self.off[name]
                s[name] = db[b] >> bit & 1
        for name in ("Step", "Alarm_Word"):
            if name in self.off:
                b = self.off[name][0]
                s[name] = struct.unpack(">h" if name == "Step" else ">H", db[b:b + 2])[0]
        for i, n in enumerate(Q_NAMES):
            s[n] = q[0] >> i & 1
        return s

    def set_bit(self, name: str, value: bool):
        if "." in name:
            p, field = name.split(".")
            byte, bit = PUMPS[p], BITS[field]
        else:
            byte, bit = self.off[name]
        self.log(f"   ecrit DB1.DBX{byte}.{bit} ({name}) = {int(value)}")
        self.plc.write_bit("DB", byte, bit, 1 if value else 0, DB)

    def set_level(self, value: float):
        self.log(f"   ecrit DB1.DBD6 (Level) = {value}")
        self.plc.write_bytes("DB", 6, struct.pack(">f", value), DB)

    def pulse(self, name: str):
        self.set_bit(name, True)
        self.clock.sleep(PULSE)
        self.set_bit(name, False)

    def wait_for(self, cond, timeout: float, poll: float = POLL):
        """First snapshot where cond(s) is true, or None after timeout."""
        end = self.clock.now() + timeout
        while True:
            s = self.snap()
            if cond(s):
                return s
            if self.clock.now() >= end:
                return None
            self.clock.sleep(poll)

    def clean(self) -> list:
        """All commands FALSE, pumps stopped, faults reset, Auto off, Level 50. Returns what is not clean."""
        if self.has("Auto_Mode"):
            self.set_bit("Auto_Mode", False)
        self.set_bit("valve_cmd", False)
        for p in PUMPS:
            for f in ("Start", "Sim_Fault", "Reset"):
                self.set_bit(f"{p}.{f}", False)
        for p in PUMPS:
            self.pulse(f"{p}.Stop")
        for p in PUMPS:
            self.pulse(f"{p}.Reset")
        self.set_level(50.0)
        self.clock.sleep(0.3)
        s = self.snap()
        bad = [k for k in [f"{p}.{f}" for p in PUMPS for f in BITS] + list(Q_NAMES) + ["valve_cmd", "Auto_Mode"]
               if s.get(k)]
        if self.has("Step") and s["Step"] != 0:
            bad.append(f"Step={s['Step']}")
        if abs(s["Level"] - 50) > 1:
            bad.append(f"Level={s['Level']:.2f}")
        return bad


class Clock:
    def now(self):
        return time.monotonic()

    def sleep(self, dt):
        time.sleep(dt)


# ---- tests ----

class Result:
    def __init__(self, name, title):
        self.name, self.title, self.checks, self.skipped = name, title, [], ""

    def check(self, label, ok, measured, expected):
        self.checks.append((label, bool(ok), measured, expected))
        print(f"   {'PASS' if ok else 'FAIL'}  {label} : mesure {measured} ; attendu {expected}")
        return ok

    @property
    def status(self):
        if self.skipped:
            return "SAUTE"
        return "PASS" if self.checks and all(c[1] for c in self.checks) else "FAIL"


def f2(x):
    return f"{x:.2f}"


def t1(pl: Plant, r: Result):
    for i, p in enumerate(PUMPS):
        pl.pulse(f"{p}.Start")
        s = pl.wait_for(lambda s: s[f"{p}.Running"] and s[Q_NAMES[i]], 1.0) or pl.snap()
        r.check(f"{p} apres Start", s[f"{p}.Running"] and s[Q_NAMES[i]],
                f"Running={s[f'{p}.Running']} {Q_NAMES[i]}={s[Q_NAMES[i]]}", "Running=1 Q=1")
        others = [n for j, n in enumerate(Q_NAMES[:3]) if j != i and s[n]]
        r.check(f"{p} seule", not others, "autres Q a 1 : " + (", ".join(others) or "aucune"), "aucune")
        pl.pulse(f"{p}.Stop")
        s = pl.wait_for(lambda s: not s[f"{p}.Running"] and not s[Q_NAMES[i]], 1.0) or pl.snap()
        r.check(f"{p} apres Stop", not s[f"{p}.Running"] and not s[Q_NAMES[i]],
                f"Running={s[f'{p}.Running']} {Q_NAMES[i]}={s[Q_NAMES[i]]}", "Running=0 Q=0")


def t2(pl: Plant, r: Result):
    pl.set_bit("valve_cmd", True)
    s0 = pl.wait_for(lambda s: s["Q0.3"], 1.0) or pl.snap()
    r.check("Q0.3 avec valve_cmd", s0["Q0.3"], f"Q0.3={s0['Q0.3']}", "1")
    pl.clock.sleep(2.0)
    s1 = pl.snap()
    rate = (s0["Level"] - s1["Level"]) / (s1["t"] - s0["t"])
    r.check("niveau baisse", s1["Level"] < s0["Level"], f"{f2(s0['Level'])} -> {f2(s1['Level'])} ({f2(rate)} %/s)",
            "baisse (3 %/s)")
    pl.set_bit("valve_cmd", False)
    s2 = pl.wait_for(lambda s: not s["Q0.3"], 1.0) or pl.snap()
    r.check("Q0.3 apres valve_cmd = 0", not s2["Q0.3"], f"Q0.3={s2['Q0.3']}", "0")
    pl.clock.sleep(1.0)
    s3 = pl.snap()
    r.check("niveau stable vanne fermee", abs(s3["Level"] - s2["Level"]) <= 0.2,
            f"{f2(s2['Level'])} -> {f2(s3['Level'])} en 1 s", "variation <= 0,2 %")


def t3(pl: Plant, r: Result):
    pl.set_level(20.0)
    pl.pulse("P1.Start")
    s0 = pl.wait_for(lambda s: s["P1.Running"], 1.0) or pl.snap()
    pl.clock.sleep(5.0 - (pl.clock.now() - s0["t"]))
    s1 = pl.snap()
    gain = s1["Level"] - s0["Level"]
    dt = s1["t"] - s0["t"]
    r.check("P1 seule pendant 5 s", abs(gain - 10) <= 2, f"+{f2(gain)} % en {f2(dt)} s", "+10 % +/- 2")
    pl.pulse("P2.Start")
    pl.pulse("P3.Start")
    a = pl.wait_for(lambda s: s["P1.Running"] and s["P2.Running"] and s["P3.Running"], 1.0) or pl.snap()
    pl.clock.sleep(3.0)
    b = pl.snap()
    rate = (b["Level"] - a["Level"]) / (b["t"] - a["t"])
    r.check("P1+P2+P3", abs(rate - 6) <= 1, f"{f2(rate)} %/s ({f2(a['Level'])} -> {f2(b['Level'])})", "6 %/s +/- 1")


def t4(pl: Plant, r: Result):
    pl.set_level(95.0)
    for p in PUMPS:
        pl.pulse(f"{p}.Start")
    s = pl.wait_for(lambda s: s["Level"] >= 99.99, 5.0) or pl.snap()
    pl.clock.sleep(1.0)
    s2 = pl.snap()
    top = max(s["Level"], s2["Level"])
    r.check("butee haute", abs(s2["Level"] - 100) < 0.01 and top <= 100.0001,
            f"{f2(s['Level'])} puis {f2(s2['Level'])} (pompes {s2['Q0.0']}{s2['Q0.1']}{s2['Q0.2']})", "100,00 et pas plus")
    for p in PUMPS:
        pl.pulse(f"{p}.Stop")
    pl.set_level(5.0)
    pl.set_bit("valve_cmd", True)
    s = pl.wait_for(lambda s: s["Level"] <= 0.01, 5.0) or pl.snap()
    pl.clock.sleep(1.0)
    s2 = pl.snap()
    r.check("butee basse", abs(s2["Level"]) < 0.01 and min(s["Level"], s2["Level"]) >= -0.0001,
            f"{f2(s['Level'])} puis {f2(s2['Level'])} (vanne Q0.3={s2['Q0.3']})", "0,00 et pas moins")
    pl.set_bit("valve_cmd", False)


def t5(pl: Plant, r: Result):
    pl.pulse("P2.Start")
    pl.wait_for(lambda s: s["P2.Running"], 1.0)
    pl.set_bit("P2.Sim_Fault", True)
    t0 = pl.clock.now()
    s = pl.wait_for(lambda s: s["P2.Fault"], 8.0, poll=0.05)
    if s is None:
        s = pl.snap()
        r.check("Fault P2", False, f"pas de Fault apres {f2(pl.clock.now() - t0)} s", "Fault apres 5 s +/- 1")
    else:
        r.check("delai du defaut", abs(s["t"] - t0 - 5) <= 1, f"{f2(s['t'] - t0)} s", "5 s +/- 1")
    s = pl.wait_for(lambda s: not s["P2.Running"] and not s["Q0.1"], 0.5) or pl.snap()
    r.check("P2 arretee", not s["P2.Running"] and not s["Q0.1"], f"Running={s['P2.Running']} Q0.1={s['Q0.1']}", "0 0")
    r.check("Alarm_Word bit 3", s["Alarm_Word"] >> 3 & 1, f"Alarm_Word=16#{s['Alarm_Word']:04X}", "bit 3 = 1")
    pl.set_bit("P2.Sim_Fault", False)
    pl.clock.sleep(0.3)
    s = pl.snap()
    r.check("defaut memorise sans Reset", s["P2.Fault"], f"Fault={s['P2.Fault']} (Sim_Fault=0)", "1")
    pl.pulse("P2.Reset")
    s = pl.wait_for(lambda s: not s["P2.Fault"] and not s["Alarm_Word"] >> 3 & 1, 1.0) or pl.snap()
    r.check("apres Reset", not s["P2.Fault"] and not s["Alarm_Word"] >> 3 & 1,
            f"Fault={s['P2.Fault']} Alarm_Word=16#{s['Alarm_Word']:04X}", "Fault=0, bit 3 = 0")


def t6(pl: Plant, r: Result):
    for level, bit, other in ((96.0, 0, 1), (4.0, 1, 0)):
        pl.set_level(level)
        s = pl.wait_for(lambda s: s["Alarm_Word"] >> bit & 1, 1.0) or pl.snap()
        w = s["Alarm_Word"]
        r.check(f"Level {level:g}", w >> bit & 1 and not w >> other & 1,
                f"Level={f2(s['Level'])} Alarm_Word=16#{w:04X}", f"bit {bit} = 1, bit {other} = 0")


def t7(pl: Plant, r: Result, csv_path: Path):
    pl.set_level(70.0)
    pl.set_bit("Auto_Mode", True)
    t0 = pl.clock.now()
    log, seen = [], []
    while pl.clock.now() - t0 < 120:
        s = pl.snap()
        log.append(s)
        if not seen or seen[-1] != s["Step"]:
            seen.append(s["Step"])
        if seen[-4:] == [1, 2, 3, 1] and len(log) >= 2 and log[-2]["Step"] == 1:
            break                                         # back in step 1 for two samples: one full cycle
        pl.clock.sleep(0.2 - (pl.clock.now() - s["t"]) % 0.2)
    pl.set_bit("Auto_Mode", False)
    with open(csv_path, "w", encoding="utf-8-sig", newline="") as f:
        out = csv.writer(f, delimiter=";")
        out.writerow(["temps_s", "heure", "Step", "Level"] + [f"{q}" for q in Q_NAMES])
        wall = time.time() - (pl.clock.now() - t0)
        for s in log:
            out.writerow([f"{s['t'] - t0:.3f}".replace(".", ","),
                          time.strftime("%H:%M:%S", time.localtime(wall + s["t"] - t0)),
                          s["Step"], f"{s['Level']:.3f}".replace(".", ",")] + [s[q] for q in Q_NAMES])
    print(f"   journal : {csv_path} ({len(log)} lignes)")

    steps = [x for x in seen if x != 0] if seen and seen[0] == 0 else seen
    r.check("ordre des etapes", steps[:4] == [1, 2, 3, 1], " -> ".join(map(str, seen)), "1 -> 2 -> 3 -> 1")
    edges = [(a, b) for a, b in zip(log, log[1:]) if a["Step"] != b["Step"]]

    def edge(frm, to):
        return next(((a, b) for a, b in edges if a["Step"] == frm and b["Step"] == to), None)
    e12, e23, e31 = edge(1, 2), edge(2, 3), edge(3, 1)
    if e12:
        # pumps stop at the switch: the step 2 level is the switching level
        r.check("passage 1 -> 2 a 80 %", 78.5 <= e12[0]["Level"] < 80 and 80 <= e12[1]["Level"] <= 80.5,
                f"dernier en etape 1 : {f2(e12[0]['Level'])}, premier en etape 2 : {f2(e12[1]['Level'])}",
                "etape 1 < 80 (78,5..80), etape 2 dans 80..80,5")
    if e23:
        mix = e23[1]["t"] - (e12[1]["t"] if e12 else log[0]["t"])
        r.check("temps de melange", abs(mix - 5) <= 0.5, f"{f2(mix)} s", "5 s +/- 0,5 (echantillons 200 ms)")
    if e31:
        # 200 ms between samples: -0,6 % while draining, then up to +1,2 % once the pumps restart
        r.check("passage 3 -> 1 a 20 %", 20 < e31[0]["Level"] <= 20.9 and 19.1 <= e31[1]["Level"] <= 21.5,
                f"dernier en etape 3 : {f2(e31[0]['Level'])}, premier en etape 1 : {f2(e31[1]['Level'])}",
                "etape 3 > 20 (20..20,9), etape 1 dans 19,1..21,5")
    # outputs per step; the first sample of a new step may be read before the outputs follow
    first = {id(b) for _, b in edges}
    wrong, edge_only = [], []
    for s in log:
        pumps = s["Q0.0"] + s["Q0.1"] + s["Q0.2"]
        ok = {1: pumps == 3 and not s["Q0.3"], 2: pumps == 0 and not s["Q0.3"], 3: pumps == 0 and s["Q0.3"]}.get(
            s["Step"], pumps == 0 and not s["Q0.3"])
        if not ok:
            (edge_only if id(s) in first else wrong).append(
                f"t={f2(s['t'] - t0)} Step={s['Step']} Q={s['Q0.0']}{s['Q0.1']}{s['Q0.2']}{s['Q0.3']}")
    r.check("pompes seulement en etape 1, vanne seulement en etape 3", not wrong,
            f"{len(wrong)} echantillon(s) faux" + (" : " + "; ".join(wrong[:5]) if wrong else ""),
            "etape 1 : Q0.0-2=1 Q0.3=0 ; 2 : tout a 0 ; 3 : Q0.3=1 seule")
    if edge_only:
        print(f"   note : {len(edge_only)} echantillon(s) en retard d'un cycle au changement d'etape : {'; '.join(edge_only)}")


def wait_step(pl, step, timeout):
    return pl.wait_for(lambda s: s["Step"] == step, timeout)


def t8(pl: Plant, r: Result):
    pl.set_level(20.0)                    # 10 s of filling before 80 %: the 5 s fault comes first
    pl.set_bit("Auto_Mode", True)
    if not r.check("etape 1 atteinte", wait_step(pl, 1, 3.0), f"Step={pl.snap()['Step']}", "1"):
        return
    pl.set_bit("P1.Sim_Fault", True)
    t0 = pl.clock.now()
    s = wait_step(pl, 0, 8.0)
    if s is None:
        s = pl.snap()
        r.check("retour a l'etape 0", False, f"Step={s['Step']} apres {f2(pl.clock.now() - t0)} s", "0 en ~5 s")
        return
    r.check("retour a l'etape 0", s["t"] - t0 <= 6.5, f"{f2(s['t'] - t0)} s, P1.Fault={s['P1.Fault']}", "<= ~5 s (+1,5)")
    s = pl.wait_for(lambda s: not (s["Q0.0"] or s["Q0.1"] or s["Q0.2"]), 0.5) or pl.snap()
    r.check("pompes arretees", not (s["Q0.0"] or s["Q0.1"] or s["Q0.2"]), f"Q0.0-2={s['Q0.0']}{s['Q0.1']}{s['Q0.2']}", "000")


def t9(pl: Plant, r: Result):
    for step, level in ((1, 50.0), (2, 79.0), (3, 79.0)):
        if step > 1:
            pl.clean()
        pl.set_level(level)
        pl.set_bit("Auto_Mode", True)
        if not wait_step(pl, step, 12.0):
            r.check(f"etape {step} atteinte", False, f"Step={pl.snap()['Step']}", str(step))
            continue
        pl.set_bit("Auto_Mode", False)
        t0 = pl.clock.now()
        s = wait_step(pl, 0, 2.0) or pl.snap()
        r.check(f"Auto_Mode = 0 en etape {step}", s["Step"] == 0, f"Step={s['Step']} en {f2(s['t'] - t0)} s", "Step=0")
        pl.clock.sleep(0.3)
        s = pl.snap()
        outs = f"{s['Q0.0']}{s['Q0.1']}{s['Q0.2']}{s['Q0.3']}"
        if outs != "0000":
            print(f"   ATTENTION (hors cahier des charges) : sorties Q0.0-3={outs} apres l'arret de l'auto")


TESTS = [("T1", "Pompes en manuel", t1, ()), ("T2", "Vanne en manuel", t2, ()), ("T3", "Debits", t3, ()),
         ("T4", "Butees 0 / 100", t4, ()), ("T5", "Defaut pompe", t5, ("Alarm_Word",)),
         ("T6", "Alarmes de niveau", t6, ("Alarm_Word",)), ("T7", "Cycle auto", t7, ("Auto_Mode", "Step")),
         ("T8", "Arret auto sur defaut", t8, ("Auto_Mode", "Step")), ("T9", "Auto_Mode coupe", t9, ("Auto_Mode", "Step"))]


def run(pl: Plant, which, csv_dir: Path) -> list:
    results = []
    for name, title, fn, needs in TESTS:
        if name not in which:
            continue
        r = Result(name, title)
        results.append(r)
        print(f"\n{name} {title}")
        missing = [n for n in needs if not pl.has(n)]
        if missing:
            r.skipped = "offset inconnu : " + ", ".join(missing)
            print(f"   SAUTE ({r.skipped})")
            continue
        bad = pl.clean()
        if bad:
            r.skipped = "etat initial pas propre : " + ", ".join(bad)
            print(f"   SAUTE ({r.skipped})")
            continue
        try:
            if fn is t7:
                fn(pl, r, csv_dir / f"tank_T7_{time.strftime('%Y%m%d_%H%M%S')}.csv")
            else:
                fn(pl, r)
        except S7Refused as e:
            r.check("lecture / ecriture", False, str(e), "acceptee")
    bad = pl.clean()
    print("\nRetour a l'etat propre : " + ("OK" if not bad else "PAS PROPRE : " + ", ".join(bad)))
    return results


def summary(results):
    print("\nTest  Resultat  Description")
    for r in results:
        failed = [c for c in r.checks if not c[1]]
        print(f"{r.name:5} {r.status:9} {r.title}" + (f"  ({r.skipped})" if r.skipped else ""))
        for label, _, measured, expected in failed:
            print(f"{'':16}- {label} : mesure {measured} ; attendu {expected}")
    n = {k: sum(r.status == k for r in results) for k in ("PASS", "FAIL", "SAUTE")}
    print(f"\n{n['PASS']} PASS, {n['FAIL']} FAIL, {n['SAUTE']} SAUTE")
    return n["FAIL"] == 0


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--ip", default="192.168.0.1")
    ap.add_argument("--rack", type=int, default=0)
    ap.add_argument("--emplacement", type=int, default=1)
    ap.add_argument("--offsets", default="", help="si DB_HMI change, ex. Auto_Mode=10.1,Step=12 (defaut : offsets de TIA Portal)")
    ap.add_argument("--tests", default=",".join(t[0] for t in TESTS))
    ap.add_argument("--csv-dir", default=".")
    ap.add_argument("--oui", action="store_true", help="pas de confirmation avant d'ecrire")
    ap.add_argument("--trace", action="store_true", help="afficher chaque ecriture")
    ap.add_argument("--sim", action="store_true", help="cuve simulee (temps virtuel), pas d'automate")
    a = ap.parse_args(argv)
    try:
        offsets = parse_offsets(a.offsets) if a.offsets else dict(DEFAULT_OFFSETS)
    except ValueError as e:
        print(e)
        return 2
    which = {t.strip().upper() for t in a.tests.split(",")}
    log = print if a.trace else None
    if a.sim:
        from tools.s71200_tank_sim import TankSim
        sim = TankSim()
        plc, clock = sim, sim
    else:
        try:
            plc = S71200(a.ip, a.rack, a.emplacement).open()
        except S7Error as e:
            print(f"Connexion impossible : {e}")
            return 1
        clock = Clock()
    pl = Plant(plc, offsets, clock, log)
    try:
        s = pl.snap()
    except S7Error as e:
        print(f"Lecture de DB1 impossible : {e}")
        return 1
    print(f"Connecte. DB1 lu sur {pl.size} octets : Level={f2(s['Level'])}, valve_cmd={s['valve_cmd']}, "
          + ", ".join(f"{p} Running={s[p + '.Running']} Fault={s[p + '.Fault']}" for p in PUMPS)
          + "".join(f", {n}={s[n]}" for n in ("Auto_Mode", "Step", "Alarm_Word") if n in s)
          + f", Q0.0-3={s['Q0.0']}{s['Q0.1']}{s['Q0.2']}{s['Q0.3']}")
    missing = [n for n in UNKNOWN if n not in offsets]
    if missing:
        print(f"Offsets non donnes : {', '.join(missing)} (tests qui en ont besoin : sautes ; Auto_Mode non remis a 0)")
    if not a.sim and not a.oui:
        if input("Le test ecrit dans DB1 (commandes, Auto_Mode, Level) et fait tourner la cuve. Taper OUI : ").strip() != "OUI":
            print("Rien ecrit.")
            return 1
    try:
        results = run(pl, which, Path(a.csv_dir))
    except KeyboardInterrupt:
        print("\nInterrompu : remise a l'etat propre")
        pl.clean()
        return 1
    finally:
        if not a.sim:
            plc.close()
    return 0 if summary(results) else 1


if __name__ == "__main__":
    sys.exit(main())
