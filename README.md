# PLC Online

A maintenance tool that connects a PC to PLCs of several brands, **without the vendor software**:
status and faults, live values, input test, program and data backups.

It runs as a local web page (French or English) and also as one command-line tool per brand.
Both use the same library.

## Start

```
pip install -r requirements.txt
python -m plc_online.web
```

The browser opens on `http://localhost:8000`. The server only listens on this PC.

- **Siemens S7-300:** use **32-bit Python** (`py -3.14-32 -m plc_online.web`), because the MPI
  driver DLLs are 32-bit.
- Options: `--port 8000`, `--sans-navigateur` (don't open the browser), `--sauvegardes FOLDER`.
- Copies are saved in `~/PLC Online/sauvegardes/<brand>/`.
- To try the tool without a PLC, pick a **Demo** in the list. Demos are only listed for brands
  that have not yet been tested on a real PLC.

## Supported PLCs

| Brand | Connection | Default settings | Tested on a real PLC |
|---|---|---|---|
| Siemens S7-300 | USB MPI adapter + STEP 7 driver (Windows) | MPI 2, rack 0, slot 2 | yes (315-2 DP) |
| Fatek FBs | RS-232 on port 0, FATEK protocol | 9600 7E1, station 1 (bench: 38400) | link only (status read) |
| Siemens S7-1200 | Ethernet, S7 protocol (port 102, no Siemens software) | IP, rack 0, slot 1 | partly (DB and Q read/write, tank demo program) |
| Siemens S7-200 | RS-232/PPI cable on a COM port (no Siemens software) | 9600 8E1, address 2 | yes (CPU 224, bench) |
| Schneider TSX Micro / Premium | TSX PCX 1031 cable, TER port | 9600 8O1 | yes (TSX 3721) |
| WAGO 750 (Ethernet coupler) | Ethernet, Modbus TCP | automatic search | yes (750-352) |
| Panasonic FP0R | tool port (mini-DIN 5) | 9600 8O1, station 1 | yes |
| Mitsubishi FX1N | SC-09 / USB-SC09 cable, programming port (mini-DIN 8) | 9600 7E1 | yes (FX1N-40MR) |
| Delta DVP | COM1 RS-232 or COM2 RS-485 | ASCII 9600 7E1, station 1 | partly (reads, on a machine with 2 special modules) |
| Omron CJ1M | peripheral port, Host Link | 9600 7E2, unit 0, DIP 4 ON | partly (reads) |
| Allen-Bradley ControlLogix / GuardLogix | Ethernet (EtherNet/IP) | IP + CPU slot | not yet |
| Modicon / any Modbus slave | Modbus RTU or TCP, read only | 19200 8E1, slave 1 | not yet |

Always **close the vendor software** first (STEP 7, PL7, FPWIN, GX Developer, CX-Programmer…):
it would hold the same port.

## The tabs

| Tab | What it does |
|---|---|
| **Etat** | Model, RUN / STOP, LEDs, active faults in plain words, scan time, clock. Buttons: RUN / STOP, set the clock to the PC time. |
| **Diagnostic** | System bits / registers explained, error log or diagnostic buffer, rack: each module with its addresses and live values. |
| **Surveillance** | Watch table: any address, live, with a format per row (dec, hex, bin…). Writing with confirmation and read-back. |
| **Changements** | Reads a whole range (e.g. D0..D199) again and again and logs every value that changes, with the time. Use it to find which register a setting uses. |
| **Test E/S** | Wiring check: every input of every unit. An input turns green once it has been seen at 1 then back at 0, with the wiring notes. |
| **Programme** | Save the program with a note, compare the PLC with a copy, download / import copies. Restore: S7-300, TSX and S7-200. |
| **Donnees** | Copy of the data words (recipes, counters, settings) to CSV, then restore only the words that changed. |
| **Axes** | Allen-Bradley only: Kinetix drives, faults (same codes as the drive display), inhibits, fault history. Read only. |

In the **Surveillance** tab:
- **Journal des changements** records every change with the time and exports it to CSV. Use it
  for intermittent faults.
- **Lecture toutes les** sets the refresh: 250 ms to 2 s. With a few addresses, 250 ms follows a
  fast movement (each address is one request on the cable).
- **Maintenir** writes the values again every 0.5 s until you stop. When you stop, it offers to
  put the old values back. It is **not a real force**: the program can still change the value
  in between.

Not every tab exists for every brand. The page shows only the tabs that work with the connected PLC.

## Safety

- Every write, RUN / STOP and restore asks for confirmation. Values are read back after writing.
- Before a program restore, save the PLC first (Programme tab). The TSX restore does it by itself.
- The program copies for Panasonic, Mitsubishi and Omron are **read only**: to compare and keep a record.
  Load programs with the vendor software.
- **Omron** refuses writes in RUN: use the **Passer en MONITOR** button (the program keeps running).
- Allen-Bradley safety tags and Kinetix drives are never written.

## Notes per brand

- **Siemens S7-300**:
  - Needs STEP 7 installed, for its S7ONLINE driver.
  - "Set PG/PC Interface" must be `USB.S7USB.1`, and SIMATIC Manager must be closed.
  - Restore loads OB, FB and FC, and DB only if asked. It never loads the hardware configuration.
  - A STEP 7 V5 project (its folder or a `.zip` archive) can be imported as a copy.
- **Fatek FBs**:
  - Pure Python, FATEK protocol from the FBs manual (Appendix 1): no WinProladder needed (close it, it holds the port).
  - Status (unit FBs-20MC..., OS, RUN / STOP, battery, ladder checksum, watchdog, emergency stop), remote RUN / STOP,
    watch and write of R, D, F, RT, RC, WX..WS, X, Y, M, S (formats dint and real on two registers), change log,
    built-in inputs test, data copies of R0..R3839 and D (save, compare, restore).
  - The program copy is not in the published protocol: WinProladder.
  - Port 0 settings: as in the WinProladder connection (bench PLC: 38400 7E1, station 1). The tool keeps DTR / RTS
    off: the bench PLC does not answer with them on. `tools/fatek.py chercher` tries every usual setting.
- **Siemens S7-1200**:
  - Pure Python over Ethernet (S7 base protocol, ISO-on-TCP port 102): no TIA Portal needed on the laptop.
  - In TIA Portal, once per CPU: *Protection & Security > Connection mechanisms > Permit access with PUT/GET*
    ticked, and *Optimized block access* unticked on each DB you want to read. Otherwise reads are refused
    and the page says which setting is missing.
  - Status (CPU model, firmware, names, RUN / STOP), watch and write of I, Q, M and DB, change log,
    test of the CPU's built-in inputs.
  - Not possible through this protocol: program copy / restore, RUN / STOP, clock, module list. Those need
    S7comm-plus (TIA Portal). Timers and counters are IEC instances in DBs: read them as DB addresses.
  - Bench (2026-12-05, real S7-1200 at 192.168.0.1, rack 0 slot 1, PUT/GET on): connection, DB1 bit / REAL / Int /
    Word read and write and Q read all work. `tools/s71200_tank_test.py` drives the tank-filling demo program
    (DB_HMI = DB1) through tests T1..T9 and passed 9 / 9. See [docs/s7-1200.md](docs/s7-1200.md).
- **Siemens S7-200**:
  - Pure Python over the RS-232/PPI cable: no Micro/WIN, no 32-bit Python.
  - CPU, modules (SMB8..SMB21) and their addresses, faults (SM bits), V memory copies.
  - Program copies: OB1 (program with its SBR / INT), DB1 (data block), SDB0 (system block). Restore
    loads them back in STOP. SDB2 is listed by the CPU but cannot be uploaded, so it is not copied.
  - A Micro/WIN project (`.mwp`) is source: load it with Micro/WIN. The tool restores its own copies.
  - In Micro/WIN, **Upload** (up arrow) reads the PLC. **Download** (down arrow) replaces its program.
  - Remote RUN / STOP needs the switch on TERM.
  - The program is decoded into STL (*Details* of a copy, `.awl` download). Bit logic, timers, S / R, CALL,
    moves, word compares and increments are decoded. Other instructions show as `?? <hex>` until they are matched with a Micro/WIN export,
    see [docs/s7-200.md](docs/s7-200.md).
- **TSX**:
  - Program and data copies also read PL7 files (`.stx`, `.dat`).
  - Live `%I` / `%Q` are not readable yet. The *Recherche des %I* wizard at the bottom of the
    Diagnostic tab collects what is needed.
- **Panasonic FP0R**:
  - If the link is lost, the **Chercher les reglages** button tries every speed, format and station.
  - Enter the CPU model and the expansion units at connection: the FP0R does not report them.
  - Details: [docs/fp0r.md](docs/fp0r.md).
- **Mitsubishi FX1N**:
  - Enter the base unit and the expansions in order. I/O numbers are octal (X0..X7, X10…).
  - Readable areas: D0..D511, M0..M1023, and the special M8000.. / D8000...
  - RUN / STOP uses M8035..M8037; the PLC's own RUN / STOP switch may take priority.
  - Details: [docs/mitsubishi.md](docs/mitsubishi.md).
- **Delta DVP**:
  - **Chercher les reglages** finds the format and station.
  - **Ecouter l'IHM** listens to an HMI on the RS-485 line and gives the settings to use.
  - 32-bit values use two registers, low word first: watch `D238:real` (float on D238 + D239) or
    `D238:dint` (32-bit integer). A plain `D238` shows only the low half.
- **Omron CJ1M**:
  - Cards are named from the PLC's I/O table. Known codes: CJ1W-ID211, CJ1W-OC211.
  - For a new card, add its code in `plc_online/protocols/hostlink.py` (`IO_UNIT_CODES`).
  - Details: [docs/omron.md](docs/omron.md).
- **WAGO**:
  - **Recherche automatique** finds the coupler and can give the PC an address in its network.
- **Allen-Bradley**:
  - Needs `pycomm3` (in `requirements.txt`).
  - The PC must be in the same network as the controller.

## Command-line tools

The same functions are available in a terminal, with French prompts. They are useful without a browser or for scripts.

```
python tools/<brand>.py --help
```

| Tool | Commands |
|---|---|
| `tools/siemens.py` (32-bit Python) | etat, diagnostic, modules, config, sauvegarder-config, sauvegarder-programme, comparer, restaurer, importer-projet, surveiller, ecrire, lire |
| `tools/fatek.py` | chercher, etat, lire, ecrire, suivre (`--csv`), entrees, run, stop, sauvegarder-donnees, restaurer-donnees, commande (`--trace`, `--demo`) |
| `tools/s71200.py` | etat, lire, ecrire, suivre (`--csv`), entrees, szl (`--trace`, `--demo`) |
| `tools/s71200_tank_test.py` | tests T1..T9 of the tank demo program (`--ip`, `--tests T1,T5`, `--sim`, `--trace`); T7 log in CSV |
| `tools/s7200.py` | etat, lire, ecrire, televerser, charger, stl, brut (`--trace` shows every PPI frame) |
| `tools/tsx.py` | etat, lire, surveiller, ecrire, run, stop, horloge, sauvegarder, comparer, restaurer, sauvegarder-donnees, restaurer-donnees, chercher-es |
| `tools/omron.py` | etat, erreurs, parametres, lire, surveiller, ecrire, run, monitor, programme, sauvegarder-donnees, restaurer-donnees, sauvegarder, comparer |
| `tools/panasonic.py` | chercher, scan, ecrire, programme, test-entrees |
| `tools/mitsubishi.py` | info, lire, ecrire, test-entrees, programme |
| `tools/delta.py` | chercher, ecouter-ihm, etat, lire, surveiller, suivre, ecrire, horloge, sauvegarder-donnees, restaurer-donnees |
| `tools/wago.py` | chercher, etat, surveiller, registres |
| `tools/modicon.py` | read %MW / %IW / %M / %I (RTU with `--port`, TCP with `--ip`) |

Each of these has its equivalent in the web page.

## Folder layout

```
plc_online/protocols/   one module per protocol (s7*, s7tcp, ppi, fatek, unitelway, hostlink, mewtocol, melsec_fx, delta, modbus, wago, logix)
plc_online/web/         web server (standard library only), one module per brand, page in static/
tools/                  command-line tools, one per brand
tests/                  tests against simulated PLCs, no hardware needed
docs/                   protocol notes, bench results, technical report
research/               discovery scripts and bench samples (not needed day to day)
vendor/libnodave/       libnodave.dll (32-bit, for the S7-300)
exemples/               sample watch table
```

## Documentation

- [Architecture](docs/architecture.md)
- [Web interface: status per brand](docs/interface.md)
- Protocol notes:
  - [S7-300](docs/s7-300.md)
  - [S7-1200](docs/s7-1200.md)
  - [Fatek FBs](docs/fatek.md)
  - [S7-200](docs/s7-200.md)
  - [TSX / Uni-Telway](docs/unitelway.md)
  - [Omron](docs/omron.md)
  - [Panasonic FP0R](docs/fp0r.md)
  - [Mitsubishi FX](docs/mitsubishi.md)
- [Technical report and field notes](docs/rapport-technique-2026-10-23.md)
- [Understanding the PLC logic](docs/logique.md)

## Tests

```
python -m unittest discover tests
```

No hardware needed: every protocol is tested against simulated PLCs and against real replies
recorded on the bench.
