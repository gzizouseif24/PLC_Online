# Fatek FBs

Status: **written from the manual, tested against the simulated FBs-20MC only.** Not checked on a real PLC yet.

Source: FBs-PLC User's Manual II, Appendix 1 "FATEK Communication Protocol" (Appendix 1-1 to 1-18).
Every command frame the driver builds matches the worked examples of that appendix, checksum included
(`tests/test_fatek.py`).

## Link

Port 0 of the main unit (RS-232), FATEK protocol. The PLC is a slave: station 1..254 (FEH), 0 = broadcast,
factory default 1. Serial settings: 9600 baud, 7 data bits, even parity, 1 stop bit by default in this tool
(values of the HMI connection guides, e.g. Maple Systems for the FB / FBs series; not stated in Appendix 1).

Bench, 2026-12-07 (real FBs, USB-RS232 adapter on COM6, WinProladder profile 38400 7E1 station 1):
`tools/fatek.py chercher` found one working setting, **38400 7E1 with DTR and RTS off**. With DTR / RTS on
(pyserial's default) the PLC sent nothing back. The driver now opens the port with both lines off.
First answer to command 40: `02 "01" "40" "0" "01" "43" "00" "1F" 03`: no error, STATUS 1 = 01 (RUN, no fault).

## Frame

```
STX  station(2 hex)  command(2 hex)  data (0..500 chars)  checksum(2 hex)  ETX
02   "01"            "46"            "03R00012"           "75"             03
```

Checksum: sum of the bytes from STX to the end of the data, low 8 bits, as 2 hex digits (LRC).
In a response the data starts with an error code: 0 OK, 2 illegal value, 4 illegal format / cannot execute,
5 / 6 / 7 / 9 cannot RUN (ladder checksum, ID, syntax, function not supported), A illegal address.

Note: in the manual's example of command 44 the response checksum is printed as "1E" in the text row and
"1D" in the hex row; the sum gives 1E.

## Components

| Kind | Name in the frame | Example |
|---|---|---|
| discrete (5 chars) | X Y M S T C + 4 digits | X0050 |
| 16-bit register (6 chars) | R D F + 5 digits; RT RC WX WY WM WS WT WC + 4 digits | R00012, WY0008 |
| 32-bit register (7 chars) | D + the 16-bit name | DR00002, DRC0200 |

WX..WS group 16 discretes; the number must be a multiple of 8. In the watch table the tool accepts the short
form (R12, WY8, M5) and adds the zeros. Formats `dint` and `real` read the 32-bit name (DR, DD, DF).
RC200..RC255 are read as 32-bit counters (FBs counters 200..255 are 32-bit).

## Commands used

| Code | Use | Limit per frame |
|---|---|---|
| 40 | STATUS 1 (RUN, ladder checksum, memory pack, WDT, ID, emergency stop) | |
| 41 | RUN (1) / STOP (0) | |
| 44 / 45 | read / write continuous discretes | 256 |
| 46 / 47 | read / write continuous registers | 64 words (32 for 32-bit) |
| 4E | loop back (Diagnostic) | 256 chars |
| 53 | detailed status: unit type (00 MA, 01 MC), I/O points (00 = 10, 01 = 14, 02 = 20), OS version, ladder size, area sizes | |

Commands 42 (enable / disable / set / reset), 43, 48 and 49 are in the manual but not used.

## Data copies

R0..R3839 and every D (count from command 53). R3840 and above hold the I/O and system registers in the FBs
memory map: not copied, not restored. Restore writes only the words that differ, then reads everything back.

## To check on the bench

- The loop-back test in *Diagnostic*.
- Command 53 on the real unit: type, points and OS bytes; the model name shown.
- RUN / STOP from the tool; the error code when the program cannot run.
- 32-bit values (dint / real): word order on two registers, against WinProladder.
- Units other than 10 / 14 / 20 points: the manual lists only those codes, so the inputs test assumes 12 inputs.

## Sortie lue a 1 mais voyant eteint

Le manuel I (8.2, 8.3, 3.1) donne trois causes, toutes lues par `etat` et l'onglet Diagnostic :

- **Point desactive (Disable)** : commande 43, `1` = desactive. Une sortie desactivee ne suit plus le programme ; seul
  l'utilisateur la force. A reactiver dans WinProladder (Enable).
- **Defaut CPU** : R4049 (etat CPU). Le voyant ERR clignote, Y0..Y3 affichent le code et ces sorties sont coupees.
  Codes 1..10 : fonction non prise en charge, ID, somme ladder, pile, WDT, E/S unite, syntaxe, trop de modules (8),
  trop de points (9), CRC FLASH.
- **Point absent** : Y0..Y255 existent en memoire meme sans sortie physique ; le voyant n'existe que sur l'unite / le
  module qui porte la sortie.

## Rack

La CPU detecte les modules d'extension au demarrage sans pre-configuration (manuel I, 3.1.3), mais le protocole
FATEK n'a pas de commande qui les liste. Le Diagnostic montre les entrees / sorties de l'unite centrale (type et
points de la commande 53) ; les extensions suivent leurs numeros X / Y. Une configuration invalide sort en R4049
(code 8 ou 9).
