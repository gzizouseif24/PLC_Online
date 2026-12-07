#!/usr/bin/env python3
"""Siemens S7-1200 par Ethernet (protocole S7 de base, port 102), sans TIA Portal. Tout est aussi dans l'interface web.

    python tools/s71200.py etat                        CPU, firmware, RUN / STOP, acces PUT/GET
    python tools/s71200.py lire MW10 DB1.DBD0:real I0.0    lire des adresses
    python tools/s71200.py ecrire DB1.DBW2 1234        ecrire UNE adresse, avec confirmation et relecture
    python tools/s71200.py suivre DB1.DBD0:real I0.0 --periode 250 [--csv journal.csv]
                                                       une ligne horodatee a chaque changement
    python tools/s71200.py entrees                     entrees integrees de la CPU (I0.0..)
    python tools/s71200.py szl ID [INDEX]              liste systeme brute (recherche), ex. szl 0011

Options : --ip 192.168.0.1, --rack 0, --emplacement 1, --trace (trames), --demo (CPU simulee).
Dans TIA Portal : proprietes de la CPU > Protection & Securite > Mecanismes de connexion,
"Permettre l'acces via PUT/GET" coche ; DB lus : "Acces optimise au bloc" decoche.
"""
import argparse
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from plc_online.protocols import s7tcp  # noqa: E402
from plc_online.protocols.s7 import S7Error  # noqa: E402
from plc_online.protocols.s7_vars import AddressError  # noqa: E402
from plc_online.web import s71200_web as w  # noqa: E402


def cmd_etat(plc):
    st = w.s71200_status(plc)
    print(f"{st['modele']}   {st.get('reference', '')}\nMode : {st['mode']}")
    for k, v in st["details"]:
        print(f"{k:16} : {v}")
    for a in st["alertes"]:
        print("ATTENTION : " + a)


def cmd_lire(plc, names):
    r = w.read_values(plc, names)
    for n in names:
        print(f"{n:>18} = {r['valeurs'][n]}" if n in r["valeurs"] else f"{n:>18} : {r['erreurs'].get(n)}")


def cmd_ecrire(plc, name, text):
    old = w.read_values(plc, [name])
    if name not in old["valeurs"]:
        print(f"{name} : {old['erreurs'].get(name)}")
        return
    if input(f"{name} = {old['valeurs'][name]} -> {text} ? Taper OUI : ").strip() != "OUI":
        print("Rien ecrit.")
        return
    r = w.write_values(plc, [{"adresse": name, "valeur": text}])["resultats"][0]
    print(f"{name} : avant {r['ancien']}, relu {r['relu']} {'OK' if r['ok'] else '(different : reecrit par le programme ?)'}")


def cmd_suivre(plc, names, period_ms, csv_path=None):
    print(f"(Ctrl+C pour arreter ; lecture toutes les {period_ms} ms)")
    print("heure         " + "  ".join(f"{n:>14}" for n in names))
    out = None
    if csv_path:
        out = open(csv_path, "a", encoding="utf-8-sig", newline="")
        out.write("heure;" + ";".join(names) + "\n")
        print(f"(journal CSV : {Path(csv_path).resolve()})")
    old = None
    while True:
        t0 = time.time()
        r = w.read_values(plc, names)
        cur = [r["valeurs"].get(n, "?") for n in names]
        if cur != old:
            stamp = time.strftime("%H:%M:%S") + f".{int(t0 * 1000) % 1000:03d}"
            print(stamp + "  " + "  ".join(f"{c:>14}" for c in cur))
            if out:
                out.write(stamp + ";" + ";".join(c.replace(".", ",") for c in cur) + "\n")
                out.flush()
            old = cur
        time.sleep(max(0.0, period_ms / 1000 - (time.time() - t0)))


def cmd_entrees(plc):
    r = w.inputs(plc)
    for u in r["unites"]:
        print(u["nom"])
        print("   " + "  ".join(f"{e['adresse']}={e['valeur']}" for e in u["entrees"]))
    for n in r["notes"]:
        print(n)


def cmd_szl(plc, szl_id, index):
    raw = plc.read_szl_raw(szl_id, index)
    print(f"SZL {szl_id:04X} index {index:04X} : {len(raw)} octets")
    for i in range(0, len(raw), 16):
        print(f"   {i:04X}  {raw[i:i + 16].hex(' ')}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("commande", choices=["etat", "lire", "ecrire", "suivre", "entrees", "szl"])
    ap.add_argument("args", nargs="*")
    ap.add_argument("--ip", default="192.168.0.1")
    ap.add_argument("--rack", type=int, default=0)
    ap.add_argument("--emplacement", type=int, default=1)
    ap.add_argument("--periode", type=int, default=500, help="ms entre deux lectures (suivre)")
    ap.add_argument("--csv", help="suivre : enregistrer aussi dans ce fichier")
    ap.add_argument("--trace", action="store_true")
    ap.add_argument("--demo", action="store_true", help="CPU 1214C simulee")
    a = ap.parse_args()
    try:
        if a.demo:
            plc = w.demo_s71200()
        else:
            plc = s7tcp.S71200(a.ip, a.rack, a.emplacement, log=print if a.trace else None).open()
        with plc:
            if a.commande == "etat":
                cmd_etat(plc)
            elif a.commande == "lire":
                cmd_lire(plc, a.args or ap.error("lire : au moins une adresse"))
            elif a.commande == "ecrire":
                if len(a.args) != 2:
                    ap.error("ecrire ADRESSE VALEUR")
                cmd_ecrire(plc, *a.args)
            elif a.commande == "suivre":
                cmd_suivre(plc, a.args or ap.error("suivre : au moins une adresse"), a.periode, a.csv)
            elif a.commande == "entrees":
                cmd_entrees(plc)
            else:
                if not a.args:
                    ap.error("szl ID [INDEX], en hexa : szl 0011")
                cmd_szl(plc, int(a.args[0], 16), int(a.args[1], 16) if len(a.args) > 1 else 0)
    except KeyboardInterrupt:
        print()
    except (S7Error, AddressError, ValueError) as e:
        print(f"Erreur : {e}")
        return 1
    except Exception as e:                                  # DriverError from the web helpers
        if type(e).__name__ != "DriverError":
            raise
        print(f"Erreur : {e}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
