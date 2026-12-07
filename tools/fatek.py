#!/usr/bin/env python3
"""Fatek FBs par le port 0 (RS-232, protocole FATEK), sans WinProladder. Tout est aussi dans l'interface web.

    python tools/fatek.py etat                          unite, OS, RUN / STOP, defauts, zones
    python tools/fatek.py lire R100 D10:real M5 X0      lire des adresses
    python tools/fatek.py ecrire R100 1234              ecrire UNE adresse, avec confirmation et relecture
    python tools/fatek.py suivre R100 D10:real X0 --periode 250 [--csv journal.csv]
                                                        une ligne horodatee a chaque changement
    python tools/fatek.py entrees                       entrees integrees de l'unite (X0..)
    python tools/fatek.py run | stop                    RUN / STOP, avec confirmation
    python tools/fatek.py sauvegarder-donnees [F.csv]   R0..R3839 et D dans un CSV
    python tools/fatek.py restaurer-donnees F.csv       reecrire les R / D differents du fichier
    python tools/fatek.py commande 40 [DONNEES]         trame brute (recherche), ex. commande 53
    python tools/fatek.py chercher                      essayer les vitesses / formats / stations courants

Options : --port COM4, --baud 9600, --parite E, --bits 7, --station 1, --trace (trames), --demo.
Adresses : R, D, F (mots), RT / RC (temporisations / compteurs), WX / WY / WM / WS (16 bits en mot),
X, Y, M, S, T, C (bits). Formats : dec, ud, hex, bin, dint et real (32 bits sur deux registres).
"""
import argparse
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from plc_online.protocols import fatek as fk  # noqa: E402
from plc_online.web import fatek_web as w  # noqa: E402


def confirm(question):
    return input(f"{question} (tapez OUI) > ").strip() == "OUI"


def cmd_etat(plc):
    st = w.fatek_status(plc)
    print(f"{st['modele']}\nMode : {st['mode']}")
    for k, v in st["details"]:
        print(f"{k:18} : {v}")
    print("Defauts : " + ("aucun" if not st["alertes"] else ""))
    for a in st["alertes"]:
        print("   " + a)


def cmd_lire(plc, names):
    r = w.read_values(plc, names)
    for n in names:
        print(f"{n:>14} = {r['valeurs'][n]}" if n in r["valeurs"] else f"{n:>14} : {r['erreurs'].get(n)}")


def cmd_ecrire(plc, name, text):
    v = w.FatekVar(name)
    old = v.decode(v.read(plc))
    if not confirm(f"{name} = {old} -> {text} ?"):
        print("Rien ecrit.")
        return
    r = w.write_values(plc, [{"adresse": name, "valeur": text}])["resultats"][0]
    print(f"{name} : avant {r['ancien']}, relu {r['relu']} {'OK' if r['ok'] else '(different : reecrit par le programme ?)'}")


def cmd_suivre(plc, names, period_ms, csv_path=None):
    rows = [w.FatekVar(n) for n in names]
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
        cur = [v.decode(v.read(plc)) for v in rows]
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


def cmd_mode(plc, run):
    if not confirm(f"Passer l'automate en {'RUN' if run else 'STOP'} ? Machine en securite ?"):
        print("Rien fait.")
        return
    plc.run() if run else plc.stop()
    time.sleep(0.3)
    print("Mode : " + ("RUN" if plc.is_running() else "STOP"))


def cmd_sauver(plc, path):
    values = w.read_all(plc, lambda text, *_: print(f"   {text}", end="\r"))
    path = Path(path or f"donnees_fatek_{time.strftime('%Y%m%d_%H%M%S')}.csv")
    path.write_text(w.data_csv(values, plc.nom, time.strftime("%Y-%m-%d %H:%M:%S")), encoding="utf-8")
    print(f"\n{len(values)} mots dans {path.resolve()}")


def cmd_restaurer(plc, path):
    saved, _ = w.parse_data_csv(Path(path).read_text(encoding="utf-8-sig"))
    current = w.read_all(plc)
    diffs = {k: v for k, v in saved.items() if k in current and current[k] != v}
    print(f"{len(saved)} mots dans le fichier, {len(diffs)} differents de l'automate"
          f" ({'RUN' if plc.is_running() else 'STOP'}).")
    for (z, a) in sorted(diffs)[:12]:
        print(f"   {z}{a} : automate {current[(z, a)]}, fichier {diffs[(z, a)]}")
    if not diffs or not confirm(f"Reecrire ces {len(diffs)} mot(s) ?"):
        print("Rien ecrit.")
        return
    for zone, start, length in w.runs(diffs):
        plc.write_words(zone, start, [saved[(zone, a)] for a in range(start, start + length)])
    after = w.read_all(plc)
    wrong = [f"{z}{a}" for z, a in sorted(saved) if (z, a) in after and after[(z, a)] != saved[(z, a)]]
    print("Verification : " + ("OK" if not wrong else "differents apres ecriture : " + ", ".join(wrong[:20])))


def cmd_chercher(port, station):
    """Command 40 at every usual setting; prints every byte received, even a garbled one."""
    import serial
    from plc_online.protocols.modbus import open_serial
    frame = fk.build(station, "40")
    found = []
    for baud in (38400, 9600, 19200, 57600, 115200, 4800):
        for bits, parity in ((7, "E"), (8, "N"), (8, "E"), (7, "O"), (8, "O")):
            try:
                ser = open_serial(port, baud, parity, 1, 0.4, bytesize=bits)
            except serial.SerialException as e:
                from plc_online.web.tsx_web import port_error
                print(f"Erreur : {port_error(port, e)}")
                return
            with ser:
                for dtr in (True, False):
                    ser.dtr = ser.rts = dtr
                    time.sleep(0.05)
                    ser.reset_input_buffer()
                    ser.write(frame)
                    got = ser.read_until(bytes([fk.ETX]))
                    tag = f"{baud:6} {bits}{parity}1 DTR/RTS {'on ' if dtr else 'off'}"
                    if got:
                        try:
                            fk.parse(got[got.rfind(2):], station, "40")
                            print(f"   {tag} : REPONSE VALIDE {got!r}")
                            found.append(tag)
                        except fk.FatekError as e:
                            print(f"   {tag} : octets recus {got!r} ({e})")
                    else:
                        print(f"   {tag} : rien", end="\r")
    print(" " * 60)
    if found:
        print("Reglages qui marchent : " + " ; ".join(found))
    else:
        print("Aucune reponse, a aucun reglage : le probleme est le cable ou le port, pas les reglages.\n"
              "  - WinProladder se connecte-t-il avec ce cable a l'instant (puis le fermer) ?\n"
              "  - Le cable va-t-il bien sur le port 0 de l'unite (pas un port de communication ajoute) ?\n"
              "  - COM6 est-il bien ce cable (Gestionnaire de peripheriques > Ports, debrancher / rebrancher) ?")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("commande", choices=["etat", "lire", "ecrire", "suivre", "entrees", "run", "stop",
                                         "sauvegarder-donnees", "restaurer-donnees", "commande", "chercher"])
    ap.add_argument("args", nargs="*")
    ap.add_argument("--port", default="COM4")
    ap.add_argument("--baud", type=int, default=9600)
    ap.add_argument("--parite", default="E")
    ap.add_argument("--bits", type=int, default=7)
    ap.add_argument("--station", type=int, default=1)
    ap.add_argument("--periode", type=int, default=500)
    ap.add_argument("--csv")
    ap.add_argument("--trace", action="store_true")
    ap.add_argument("--demo", action="store_true", help="FBs-20MC simule")
    a = ap.parse_args()
    if a.commande == "chercher":
        print(f"Recherche sur {a.port}, station {a.station} (environ 30 s)...")
        cmd_chercher(a.port, a.station)
        return 0
    try:
        if a.demo:
            plc = w.demo_fatek()
        else:
            try:
                plc = fk.open_fatek(a.port, a.baud, a.parite, a.bits, 1, a.station, trace=a.trace)
            except Exception as e:                   # serial errors: port missing or held by another program
                from plc_online.web.tsx_web import port_error
                print(f"Erreur : {port_error(a.port, e)}")
                return 1
        with plc:
            c = a.commande
            if c == "etat":
                cmd_etat(plc)
            elif c == "lire":
                cmd_lire(plc, a.args or ap.error("lire : au moins une adresse"))
            elif c == "ecrire":
                if len(a.args) != 2:
                    ap.error("ecrire ADRESSE VALEUR")
                cmd_ecrire(plc, *a.args)
            elif c == "suivre":
                cmd_suivre(plc, a.args or ap.error("suivre : au moins une adresse"), a.periode, a.csv)
            elif c == "entrees":
                cmd_entrees(plc)
            elif c in ("run", "stop"):
                cmd_mode(plc, c == "run")
            elif c == "sauvegarder-donnees":
                cmd_sauver(plc, a.args[0] if a.args else None)
            elif c == "restaurer-donnees":
                cmd_restaurer(plc, a.args[0] if a.args else ap.error("restaurer-donnees FICHIER.csv"))
            else:
                if not a.args:
                    ap.error("commande CODE [DONNEES], ex. commande 53")
                print(plc.command(a.args[0].upper(), a.args[1] if len(a.args) > 1 else ""))
    except KeyboardInterrupt:
        print()
    except (fk.FatekError, ValueError, OSError) as e:
        print(f"Erreur : {e}")
        return 1
    except Exception as e:
        if type(e).__name__ != "DriverError":
            raise
        print(f"Erreur : {e}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
