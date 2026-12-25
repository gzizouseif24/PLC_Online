"use strict";
// Page language: French (as written in the code) or English.
// The page text stays French in app.js and the server; in English every text node and
// title / placeholder / label attribute is translated on the fly (exact text, then
// patterns for messages with numbers, then known phrases inside longer messages).

const I18N = (() => {
  const strip = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
  const norm = (s) => strip(s).replace(/\s+/g, " ").trim();

  // ---- exact texts (also used as phrases inside longer messages) ----
  const EN = {
    // top, connection
    "Non connecte": "Not connected", "Pas connecte": "Not connected", "Connexion": "Connection",
    "Automate": "PLC", "Connecter": "Connect", "Deconnecter": "Disconnect", "Reconnecter": "Reconnect",
    "Deconnecte.": "Disconnected.", "Echec de connexion": "Connection failed", "Liaison perdue": "Link lost",
    "Langue": "Language",
    "Schneider TSX Micro / Premium": "Schneider TSX Micro / Premium",
    "Demo (S7-300 simule)": "Demo (simulated S7-300)", "Demo (TSX simule)": "Demo (simulated TSX)",
    "WAGO 750 (coupleur Ethernet)": "WAGO 750 (Ethernet coupler)",
    "Demo (WAGO 750-352 simule)": "Demo (simulated WAGO 750-352)",
    "Demo (Delta DVP28SV simule)": "Demo (simulated Delta DVP28SV)",
    "(bientot)": "(coming soon)",
    "Adresse MPI": "MPI address", "Rack": "Rack", "Emplacement CPU": "CPU slot", "Port COM": "COM port",
    "Adresse(s) du PC": "PC address(es)", "Adresse IP du coupleur": "Coupler IP address",
    "Mode (ascii ou rtu)": "Mode (ascii or rtu)", "Vitesse": "Baud rate", "Parite (E, O ou N)": "Parity (E, O or N)",
    "Station": "Station",
    "S7-300 : STEP 7 installe, interface PG/PC sur": "S7-300: STEP 7 installed, PG/PC interface set to",
    ", SIMATIC Manager ferme.": ", SIMATIC Manager closed.",
    "TSX : cable": "TSX: cable",
    "sur la prise TER, selecteur dans la meme position qu'avec PL7,": "on the TER port, selector in the same position as with PL7,",
    "PL7 ferme": "PL7 closed", ". 9600 bauds, 8 bits, parite impaire.": ". 9600 baud, 8 bits, odd parity.",
    "Delta : adaptateur RS-485 sur COM2 (+ / -) ou cable RS-232 sur COM1 (mini-DIN),":
      "Delta: RS-485 adapter on COM2 (+ / -) or RS-232 cable on COM1 (mini-DIN),",
    "WPLSoft / ISPSoft ferme": "WPLSoft / ISPSoft closed",
    ". Defaut Delta : ASCII 9600 7E1, station 1. Reglages inconnus : python tools/delta.py chercher.":
      ". Delta default: ASCII 9600 7E1, station 1. Unknown settings: python tools/delta.py chercher.",
    "WAGO : cable Ethernet entre le PC et le coupleur, puis": "WAGO: Ethernet cable between the PC and the coupler, then",
    "Recherche automatique": "Automatic search", "Carte reseau du PC (cote coupleur)": "PC network card (coupler side)",
    "Balayer les reseaux courants": "Sweep common networks", "Adresse IP du PC": "PC IP address",
    "Mettre cette adresse": "Set this address", "Remettre en automatique": "Back to automatic",
    "Fenetre administrateur Windows a accepter. \"Remettre en automatique\" : a faire en partant, pour que le PC retrouve le reseau de l'usine / internet.":
      "A Windows administrator prompt must be accepted. \"Back to automatic\": do it when leaving, so the PC gets the plant network / internet back.",
    "Le PC prend une adresse dans chaque reseau courant (192.168.0/1/2.x, 10.0.0.x...) le temps du balayage. Demande les droits administrateur.":
      "The PC takes an address in each common network (192.168.0/1/2.x, 10.0.0.x...) during the sweep. Needs administrator rights.",
    "Chercher": "Search", "Connectez un automate pour voir son etat.": "Connect a PLC to see its status.",
    "Sans automate : choisir": "Without a PLC: choose", "Demo": "Demo",
    // tabs
    "Etat": "Status", "Diagnostic": "Diagnostics", "Surveillance": "Watch", "Programme": "Program", "Donnees": "Data",
    // data / program
    "Note (facultatif)": "Note (optional)", "ex. recette client avant reglage": "e.g. customer recipe before adjustment",
    "ex. avant modification convoyeur 2": "e.g. before conveyor 2 change",
    "Sauvegarder les donnees de l'automate": "Back up the PLC data",
    "Copie de tous les mots internes %MW et des constantes %KW (recettes, compteurs, reglages), sans le programme.":
      "Copy of all %MW internal words and %KW constants (recipes, counters, settings), without the program.",
    "Copie de tous les registres D (recettes, compteurs, reglages), sans le programme.":
      "Copy of all D registers (recipes, counters, settings), without the program.",
    "Fichier deja sur le PC (transfert de donnees PL7 .dat, ou .csv) :": "File already on the PC (PL7 data transfer .dat, or .csv):",
    "Fichier deja sur le PC (.csv de cet outil) :": "File already on the PC (.csv from this tool):",
    "Importer un .dat ou .csv": "Import a .dat or .csv", "Importer un .csv": "Import a .csv",
    "Donnees sur ce PC": "Data on this PC", "Date": "Date", "Note": "Note", "Contenu": "Content",
    "Sauvegarder le programme de la CPU": "Back up the CPU program",
    "Sauvegarder le programme de l'automate": "Back up the PLC program",
    "Copie de tous les blocs (OB, FB, FC, DB) et de la configuration materielle (SDB).":
      "Copy of all blocks (OB, FB, FC, DB) and of the hardware configuration (SDB).",
    "Copie de l'application de l'automate (programme et configuration), comme le transfert automate -> PC de PL7.":
      "Copy of the PLC application (program and configuration), like the PL7 PLC -> PC transfer.",
    "Sauvegarde deja sur le PC (autre dossier, cle USB, terminal) ou projet STEP 7 V5 (dossier du .s7p, ou archive .zip) :":
      "Backup already on the PC (other folder, USB stick, terminal) or STEP 7 V5 project (.s7p folder, or .zip archive):",
    "Programme deja sur le PC : fichier PL7 .stx, copie .tsxbak (outil terminal) ou .zip de cette page :":
      "Program already on the PC: PL7 .stx file, .tsxbak copy (terminal tool) or .zip from this page:",
    "Importer un .zip ou des blocs .bin": "Import a .zip or .bin blocks", "Importer un dossier": "Import a folder",
    "Importer un .stx, .tsxbak ou .zip": "Import a .stx, .tsxbak or .zip",
    "OB d'erreur vides (banc d'essai sans les modules)": "Empty error OBs (bench test without the modules)",
    "Sans OB122, la CPU passe en STOP au premier acces a un module absent. Ces OB vides la gardent en RUN (le voyant SF reste allume). Seuls les OB absents de la CPU sont charges ; cle de la CPU sur RUN-P ou STOP.":
      "Without OB122 the CPU goes to STOP on the first access to a missing module. These empty OBs keep it in RUN (the SF LED stays on). Only the OBs missing from the CPU are loaded; CPU key switch on RUN-P or STOP.",
    "Charger les OB coches": "Load the ticked OBs",
    "A retirer (ou a valider avec le client) avant de remettre la CPU sur la machine : elle ne s'arretera plus sur un module absent ou une erreur d'execution.":
      "Remove them (or agree with the customer) before putting the CPU back on the machine: it will no longer stop on a missing module or a runtime error.",
    "erreur d'acces a la peripherie": "I/O access error", "erreur d'execution": "runtime error",
    "defaillance de rack / station DP": "rack / DP station failure", "alarme de diagnostic": "diagnostic interrupt",
    "erreur de programmation": "programming error", "erreur de temps (cycle)": "time error (cycle)",
    "erreur de temps (cycle depasse)": "time error (cycle exceeded)", "alarme de diagnostic (module)": "diagnostic interrupt (module)",
    "erreur d'execution (bloc / peripherie absent a la mise a jour)": "runtime error (block / I/O missing at update)",
    "Sauvegardes sur ce PC": "Backups on this PC", "CPU": "CPU", "Blocs": "Blocks",
    "Comparer": "Compare", "Restaurer": "Restore", "Telecharger": "Download", "Supprimer": "Delete",
    "Copie au format .zip (cle USB, e-mail...)": "Copy as .zip (USB stick, e-mail...)",
    "Supprimer cette copie du PC (l'automate n'est pas touche)": "Delete this copy from the PC (the PLC is not touched)",
    "Sauvegarde du programme": "Program backup", "Programme sauvegarde": "Program saved",
    "Aucune sauvegarde : cliquez sur Sauvegarder le programme.": "No backup: click Back up the program.",
    "Aucune copie des donnees : cliquez sur Sauvegarder les donnees de l'automate.": "No data copy: click Back up the PLC data.",
    "sauvegarde du programme": "program backup", "comparaison avec la CPU": "comparison with the CPU",
    "comparaison avec l'automate": "comparison with the PLC",
    "restauration du programme": "program restore", "chargement des OB d'erreur": "loading the error OBs",
    "sauvegarde des donnees": "data backup", "restauration des donnees": "data restore",
    "Programme different de la sauvegarde du": "Program differs from the backup of",
    "bloc(s) different(s) de la sauvegarde du": "block(s) differ from the backup of",
    "Valeurs actuelles differentes (normal en marche, pas un changement de programme) :":
      "Current values differ (normal while running, not a program change):",
    "valeurs actuelles differentes, structure identique": "current values differ, same structure",
    "Blocs de la sauvegarde du": "Blocks of the backup of", "Restaurer la sauvegarde du": "Restore the backup of",
    "Restaurer les donnees du": "Restore the data of", "Sauvegarde du": "Backup of", "Copie du": "Copy of",
    "Charger aussi les DB (remplace les valeurs actuelles de la machine : compteurs, recettes...)":
      "Also load the DBs (replaces the machine's current values: counters, recipes...)",
    "Supprimer de la CPU les blocs absents de la sauvegarde": "Delete from the CPU the blocks missing from the backup",
    "Dans la CPU mais pas dans la sauvegarde :": "In the CPU but not in the backup:",
    "Les DB seront remplacees par celles de la sauvegarde.": "The DBs will be replaced by those of the backup.",
    "La configuration materielle (SDB) n'est pas modifiee.": "The hardware configuration (SDB) is not changed.",
    "La CPU est en RUN : elle sera mise en STOP pendant le chargement.": "The CPU is in RUN: it will be put in STOP during the download.",
    "La CPU est en STOP.": "The CPU is in STOP.", "L'automate est en STOP.": "The PLC is in STOP.",
    "La CPU va passer en STOP : la machine s'arrete.": "The CPU will go to STOP: the machine stops.",
    "L'automate passe en STOP : la machine s'arrete.": "The PLC goes to STOP: the machine stops.",
    "L'automate est en RUN : il sera mis en STOP, la machine s'arrete.": "The PLC is in RUN: it will be put in STOP, the machine stops.",
    "Lancer la restauration": "Start the restore", "Rien a charger": "Nothing to load", "Rien a ecrire": "Nothing to write",
    "Blocs charges :": "Blocks loaded:", "Blocs charges avant l'erreur :": "Blocks loaded before the error:",
    "Blocs supprimes :": "Blocks deleted:", "Chargement arrete :": "Download stopped:", "Restauration arretee :": "Restore stopped:",
    "Restauration terminee : programme identique a la sauvegarde": "Restore finished: program identical to the backup",
    "Restauration terminee, mais la relecture differe": "Restore finished, but the read-back differs",
    "La CPU reste en STOP. Relancer la restauration complete avant de redemarrer.":
      "The CPU stays in STOP. Run the full restore again before restarting.",
    "Redemarrer la CPU (RUN)": "Restart the CPU (RUN)", "Redemarrer la CPU ?": "Restart the CPU?",
    "Redemarrer l'automate (RUN)": "Restart the PLC (RUN)", "Redemarrer l'automate ?": "Restart the PLC?",
    "Relu different :": "Read back different:", "Differences :": "Differences:",
    "A charger dans l'automate :": "To load into the PLC:", "Application faite pour :": "Application made for:",
    "L'application va remplacer le programme de l'automate.": "The application will replace the PLC program.",
    "L'automate passe en STOP, l'application est chargee puis relue pour verification.":
      "The PLC goes to STOP, the application is loaded then read back for checking.",
    "L'automate est vide (pas d'application) : rien a copier avant, l'application sera chargee directement.":
      "The PLC is empty (no application): nothing to copy first, the application will be loaded directly.",
    "Le programme actuel de l'automate est d'abord copie dans la liste (note": "The PLC's current program is first copied into the list (note",
    "Le programme d'avant est garde dans la liste (note": "The previous program is kept in the list (note",
    "L'automate reste en STOP. Le programme d'avant est dans la liste (note": "The PLC stays in STOP. The previous program is in the list (note",
    "ATTENTION : l'application a ete faite pour un": "WARNING: the application was made for a",
    ", l'automate connecte est un": ", the connected PLC is a",
    "Automate different de celui de l'application (": "PLC different from the application's (",
    "Sauvegarde importee :": "Backup imported:", "Donnees importees :": "Data imported:", "Donnees sauvegardees :": "Data saved:",
    "Import de": "Import of", "importe :": "imported:", "Copie prise sur": "Copy taken from",
    "copie importee": "imported copy", "copie de securite": "safety copy", "avant restauration": "before restore",
    "importe depuis des fichiers du PC": "imported from PC files",
    "Aucun fichier .zip, .bin (OB1.bin, FC1.bin...) ou projet STEP 7 dans la selection.":
      "No .zip, .bin file (OB1.bin, FC1.bin...) or STEP 7 project in the selection.",
    "Aucun fichier .stx, .tsxbak ou .zip dans la selection.": "No .stx, .tsxbak or .zip file in the selection.",
    "Aucun fichier .dat ou .csv dans la selection.": "No .dat or .csv file in the selection.",
    "Cocher au moins un OB.": "Tick at least one OB.", "Choisir au moins un OB": "Choose at least one OB",
    "Deja dans la CPU (non remplaces) :": "Already in the CPU (not replaced):",
    "Seuls ceux qui n'existent pas encore sont charges. La CPU ne s'arretera plus sur ces erreurs.":
      "Only those that do not exist yet are loaded. The CPU will no longer stop on these errors.",
    "OB charges :": "OBs loaded:",
    "cle de la CPU sur RUN : la mettre sur RUN-P (ou STOP) pour autoriser le chargement":
      "CPU key switch on RUN: set it to RUN-P (or STOP) to allow downloading",
    "Annule, rien n'a ete ecrit.": "Cancelled, nothing was written.",
    "L'automate est en RUN : le programme peut reecrire certains mots aussitot. Mieux vaut le mettre en STOP avant.":
      "The PLC is in RUN: the program may rewrite some words at once. Better put it in STOP first.",
    "Fonction pas encore disponible pour Delta (programme : capture WPLSoft a faire)":
      "Not available yet for Delta (program: a WPLSoft capture is needed)",
    // watch
    "Adresse": "Address", "Libelle": "Label", "Ajouter": "Add", "Modules en place": "Modules present",
    "Lire le rack pour proposer les entrees / sorties des modules.": "Read the rack to suggest the modules' inputs / outputs.",
    "Lire le rack": "Read the rack",
    "E/I, A/Q, M, DB10.DBW2, T5, Z2. Le format se change sur chaque ligne.": "E/I, A/Q, M, DB10.DBW2, T5, Z2. The format is set on each row.",
    "%MW, %MD, %KW, %KD, %SW, %M, %S (le % est facultatif). Ecriture : %MW et %MD. Le format se change sur chaque ligne.":
      "%MW, %MD, %KW, %KD, %SW, %M, %S (the % is optional). Writing: %MW and %MD. The format is set on each row.",
    "IW0 (mot d'entree), QW0 (mot de sortie), I0 (bit d'entree), Q0 (bit de sortie). Ecriture : QW et Q. Format Pt100 pour le 750-461.":
      "IW0 (input word), QW0 (output word), I0 (input bit), Q0 (output bit). Writing: QW and Q. Pt100 format for the 750-461.",
    "D100, M10, X17 et Y0 (en octal), T5 / C2 (valeur), S0. Ecriture : D, M, Y, T, C, S. Le format se change sur chaque ligne : real = flottant 32 bits sur D et D+1 (mot bas en premier), dint = entier 32 bits.":
      "D100, M10, X17 and Y0 (octal), T5 / C2 (value), S0. Writing: D, M, Y, T, C, S. The format is set on each row: real = 32-bit float on D and D+1 (low word first), dint = 32-bit integer.",
    "Visualiser": "Monitor", "Arreter": "Stop", "Ecrire les valeurs": "Write values", "Exporter": "Export", "Importer": "Import",
    "Vider": "Clear", "Format": "Format", "Valeur": "Value", "Nouvelle valeur": "New value",
    "Visualiser les valeurs (comme les lunettes de TIA Portal / STEP 7)": "Monitor the values (like the glasses in TIA Portal / STEP 7)",
    "Visualisation arretee : cliquer sur les lunettes pour voir les valeurs en direct.": "Monitoring stopped: click the glasses to see live values.",
    "Ajoutez une adresse (ex. MW10) ou importez une table.": "Add an address (e.g. MW10) or import a table.",
    "ex. compteur pieces": "e.g. part counter",
    "Cliquer sur Ajouter pour mettre les voies du module dans la table.": "Click Add to put the module's channels in the table.",
    "Tout ajouter": "Add all", "Aucun module d'entrees / sorties en place.": "No I/O module present.", "Aucun module lu": "No module read",
    "Deja dans la table.": "Already in the table.", "est deja dans la table.": "is already in the table.",
    "Retirer": "Remove", "Retirer toutes les adresses de la table ?": "Remove all addresses from the table?",
    "Tapez une nouvelle valeur dans la colonne de droite, puis Ecrire.": "Type a new value in the right column, then Write.",
    "Ecrire dans l'automate ?": "Write to the PLC?", "Machine en securite ?": "Machine safe?",
    "L'automate peut la refuser.": "The PLC may refuse it.",
    "Automate en RUN : le programme peut reecrire ces valeurs.": "PLC in RUN: the program may rewrite these values.",
    "CPU en RUN : les entrees / sorties sont reecrites a chaque cycle.": "CPU in RUN: the inputs / outputs are rewritten every cycle.",
    "(reecrit par le programme ?)": "(rewritten by the program?)",
    "Format d'affichage": "Display format", "DEC non signe": "unsigned DEC", "pas d'adresse": "no address",
    "# Table de surveillance PLC Online": "# PLC Online watch table",
    "Rien lu": "Nothing read", "valeur illisible": "unreadable value", "valeur erreur": "value error",
    // diagnostic
    "Lecture du tampon de diagnostic, des modules et de la configuration.": "Reading the diagnostic buffer, the modules and the configuration.",
    "Relire": "Read again", "Bits et mots systeme": "System bits and words", "Bits et mots systeme de l'automate.": "System bits and words of the PLC.",
    "Relais et registres speciaux (M1000.., D1000..), entrees / sorties.": "Special relays and registers (M1000.., D1000..), inputs / outputs.",
    "Modules lus dans le coupleur, valeurs de l'image process.": "Modules read from the coupler, process image values.",
    "Signification": "Meaning", "Empl.": "Slot", "Type": "Type", "Adresses": "Addresses",
    "Configure (HW Config)": "Configured (HW Config)", "Configure (PL7)": "Configured (PL7)", "En place": "Present",
    "Tampon de diagnostic": "Diagnostic buffer", "(le plus recent en haut)": "(most recent first)", "ID": "ID",
    "Evenement": "Event", "Classe": "Class", "Parametres CPU": "CPU parameters", "Tampon vide": "Buffer empty",
    "Evenement non repertorie": "Unlisted event", "Image process": "Process image", "Module": "Module", "Valeurs": "Values",
    "Position": "Position", "Configuration materielle non lue.": "Hardware configuration not read.",
    "type non enregistre dans la config chargee": "type not recorded in the loaded config",
    "MODULE DIFFERENT DE LA CONFIGURATION": "MODULE DIFFERENT FROM THE CONFIGURATION",
    "TYPE DIFFERENT DE LA CONFIG, non disponible": "TYPE DIFFERENT FROM THE CONFIG, not available",
    "MODULE ABSENT (rien a cette position)": "MODULE MISSING (nothing in this position)",
    "meme type que configure": "same type as configured", "Module inconnu": "Unknown module",
    "DEFAUT EXTERNE : alimentation capteurs / actionneurs ou voie en defaut": "EXTERNAL FAULT: sensor / actuator supply or faulty channel",
    "position non configuree": "position not configured",
    "Surveillance du cycle": "Cycle monitoring", "par defaut (non modifie dans HW Config)": "default (not changed in HW Config)",
    "Memento de cadence": "Clock memory", "non utilise": "not used", "Remanence": "Retentivity",
    "Alarme cyclique OB35": "Cyclic interrupt OB35", "Non decodes": "Not decoded", "enregistrements": "records",
    "Type :": "Type:", "OB demande": "Requested OB", "Classe de priorite": "Priority class", "Acces": "Access",
    "Adresse accedee": "Address accessed", "Bloc": "Block", "Adresse relative": "Relative address", "Registre en defaut": "Faulty register",
    "erreur externe": "external error", "erreur interne": "internal error",
    "evenement entrant": "incoming event", "evenement sortant": "outgoing event",
    "zone P (peripherie)": "P area (peripheral)", "memoire image des entrees": "process image inputs",
    "memoire image des sorties": "process image outputs",
    "acces bit": "bit access", "acces octet": "byte access", "acces mot": "word access", "acces double mot": "double word access",
    "evenement OB standard": "standard OB event", "erreur synchrone": "synchronous error", "erreur asynchrone": "asynchronous error",
    "changement de mode": "mode change", "evenement de fonctionnement": "operating event", "communication": "communication",
    "systeme H/F": "H/F system", "diagnostic module": "module diagnostics", "evenement utilisateur": "user event",
    "evenement utilisateur libre": "free user event", "module autre que CPU (CP, FM...)": "non-CPU module (CP, FM...)",
    "Etat lu par la requete 4F, decodage a confirmer sur le banc": "Status read with request 4F, decoding to be confirmed on the bench",
    // status
    "Passer en RUN": "Switch to RUN", "Passer en STOP": "Switch to STOP", "Mettre l'horloge a l'heure du PC": "Set the clock to the PC time",
    "Voyants": "LEDs", "Details": "Details", "Defaut groupe": "Group fault", "Forcage actif": "Force active", "Defaut pile": "Battery fault",
    "Defaut bus MPI/DP": "MPI/DP bus fault", "Defaut bus DP": "DP bus fault",
    "Horloge CPU": "CPU clock", "Horloge automate": "PLC clock", "Horloge": "Clock", "Cle": "Key switch", "Protection": "Protection",
    "Somme programme": "Program checksum", "Somme config materielle": "Hardware config checksum",
    "Version materiel": "Hardware version", "N° de serie": "Serial number", "N de serie": "Serial number",
    "(sans mot de passe)": "(no password)", "(decalee)": "(wrong)", "(en defaut)": "(faulty)",
    "(eteint)": "(off)", "(allume)": "(on)", "(clignote)": "(flashing)",
    "Defaut E/S": "I/O fault", "Chien de garde (%S11)": "Watchdog (%S11)", "Pile (%S68)": "Battery (%S68)",
    "Chien de garde": "Watchdog", "Cycle (dernier / max / min)": "Cycle (last / max / min)",
    "Sauvegarde Flash du programme": "Program Flash backup", "%MW sauvegardes en Flash": "%MW saved in Flash",
    "Derniere sauvegarde Flash": "Last Flash backup", "aucune": "none", "aucun": "none",
    "Etat CPU (requete 4F)": "CPU status (request 4F)", "Etat CPU (4F)": "CPU status (4F)", "Application": "Application",
    "Defaut E/S signale par la CPU (voyant I/O) : voir l'onglet Diagnostic": "I/O fault reported by the CPU (I/O LED): see the Diagnostics tab",
    "Voyant ERR clignotant, RUN eteint : c'est l'affichage normal d'une CPU sans application. Pas un defaut materiel : charger l'application (onglet Programme, Restaurer) ou avec PL7.":
      "ERR flashing, RUN off: this is how a CPU without an application shows it. Not a hardware fault: load the application (Programme tab, Restaurer) or with PL7.",
    "RUN impossible : l'automate n'a pas d'application (VIDE). Charger d'abord l'application (onglet Programme, Restaurer) ou avec PL7.":
      "RUN not possible: the PLC has no application (EMPTY). First load the application (Programme tab, Restaurer) or with PL7.",
    "pas d'application": "no application",
    "Pas d'application dans l'automate (vide : programme efface ou chargement refuse)":
      "No application in the PLC (empty: program erased or download refused)",
    "Defauts des modules non lus (requete refusee)": "Module faults not read (request refused)",
    "demarrage a froid": "cold start", "reprise a chaud": "warm restart", "defaut E/S": "I/O fault",
    "debordement chien de garde": "watchdog overflow", "premier cycle apres RUN": "first cycle after RUN",
    "defaut E/S dans la tache": "I/O fault in the task", "depassement periode de tache": "task period overrun",
    "horloge temps reel perdue (heure fausse)": "real-time clock lost (wrong time)", "pile carte memoire": "memory card battery",
    "pile processeur": "processor battery", "chien de garde (ms)": "watchdog (ms)", "duree du dernier cycle (ms)": "last cycle time (ms)",
    "cycle max (ms)": "max cycle (ms)", "cycle min (ms)": "min cycle (ms)", "sauvegarde Flash (%SW96)": "Flash backup (%SW96)",
    "%MW en Flash (%SW97)": "%MW in Flash (%SW97)",
    "entrees / sorties TOR": "digital inputs / outputs", "entrees TOR": "digital inputs", "sorties TOR": "digital outputs",
    "entrees analogiques": "analog inputs", "sorties analogiques": "analog outputs",
    "Entrees TOR": "Digital inputs", "Sorties TOR": "Digital outputs",
    "Entrees analogiques / complexes": "Analog / complex inputs", "Sorties analogiques / complexes": "Analog / complex outputs",
    "Image entrees": "Input image", "Image sorties": "Output image", "Modules": "Modules", "Adresse IP": "IP address",
    "coupleur": "coupler", "coupleur Modbus TCP": "Modbus TCP coupler", "module de fin": "end module",
    "alimentation 24 V": "24 V supply", "module passif": "passive module", "module special": "special module",
    "Dernier code I/O (0x1020)": "Last I/O code (0x1020)", "Dernier code I/O": "Last I/O code",
    "Code d'erreur du voyant I/O (0x1020) non lu": "I/O LED error code (0x1020) not read",
    "rupture de fil ou hors plage haute (LED rouge)": "broken wire or above range (red LED)",
    "court-circuit ou sous -200 °C (LED rouge)": "short circuit or below -200 °C (red LED)",
    "(rupture fil / hors plage)": "(broken wire / out of range)", "court-circuit / < -200 °C": "short circuit / < -200 °C",
    "Un module de taille inconnue : adresses des modules suivants non calculees":
      "A module of unknown size: addresses of the following modules not calculated",
    "le coupleur et le PC doivent etre dans le meme reseau (ex. 192.168.1.10 et 192.168.1.200)":
      "the coupler and the PC must be in the same network (e.g. 192.168.1.10 and 192.168.1.200)",
    "Adresse IP du coupleur inconnue : Recherche automatique d'abord": "Coupler IP address unknown: run Automatic search first",
    "Fonction non disponible pour un coupleur WAGO": "Not available for a WAGO coupler",
    "erreur programme / execution": "program / runtime error", "tension basse": "low voltage",
    "Capacite programme": "Program capacity", "Capacite": "Capacity", "Cycle": "Cycle",
    "Entrees integrees": "Built-in inputs", "Sorties integrees": "Built-in outputs",
    "Entrees d'extension": "Expansion inputs", "Sorties d'extension": "Expansion outputs",
    "RUN (contact toujours ON en RUN)": "RUN (contact always ON in RUN)",
    "erreur de syntaxe du programme (code dans D1004)": "program syntax error (code in D1004)",
    "chien de garde depasse (WDT, pas dans D1008)": "watchdog exceeded (WDT, step in D1008)",
    "tension 24 V insuffisante (LV)": "24 V supply too low (LV)",
    "erreur d'execution (code dans D1067)": "runtime error (code in D1067)",
    "erreur d'execution verrouillee (pas dans D1068)": "latched runtime error (step in D1068)",
    "modules speciaux a droite": "special modules on the right", "entrees X d'extension": "expansion X inputs",
    "sorties Y d'extension": "expansion Y outputs", "version firmware": "firmware version",
    "capacite programme (pas)": "program capacity (steps)", "code d'erreur de syntaxe": "syntax error code",
    "pas du depassement WDT": "step of the WDT overrun", "cycle actuel (0,1 ms)": "current cycle (0.1 ms)",
    "cycle mini (0,1 ms)": "min cycle (0.1 ms)", "cycle maxi (0,1 ms)": "max cycle (0.1 ms)",
    "code d'erreur d'execution": "runtime error code", "pas de l'erreur d'execution": "step of the runtime error",
    "pas de l'erreur d'operande": "step of the operand error", "pas d'instruction END dans le programme": "no END instruction in the program",
    "erreur de conversion BCD": "BCD conversion error", "division par zero": "division by zero",
    "operande hors plage (adresse indexee E / F trop grande ?)": "operand out of range (indexed E / F address too large?)",
    "racine carree d'un nombre negatif": "square root of a negative number",
    "erreur FROM / TO : le module special adresse ne repond pas (absent, en defaut, ou numero de module faux)":
      "FROM / TO error: the addressed special module does not answer (missing, faulty, or wrong module number)",
    "voir la liste des codes du manuel DVP": "see the code list in the DVP manual",
    "erreur de syntaxe / structure du programme": "program syntax / structure error", "operande hors plage dans le programme": "operand out of range in the program",
    "Tension 24 V insuffisante (M1009) : verifier l'alimentation": "24 V supply too low (M1009): check the power supply",
    "(non conserve : defaut au redemarrage)": "(not kept: default at restart)",
    "erreur materielle ou de configuration du coupleur": "coupler hardware or configuration error",
    "erreur de configuration du bus interne (modules)": "internal bus configuration error (modules)",
    "erreur de protocole du bus interne": "internal bus protocol error",
    "erreur physique du bus interne : module defectueux ou module de fin absent": "internal bus physical error: faulty module or end module missing",
    "erreur d'initialisation du bus interne": "internal bus initialisation error",
    "erreur de configuration du bus de terrain (adresse IP...)": "fieldbus configuration error (IP address...)",
    "module non supporte": "unsupported module", "module non supporte / diagnostic": "unsupported module / diagnostics",
    "erreur de programme (coupleur programmable)": "program error (programmable coupler)",
    "MAC ID invalide (remplacer le coupleur)": "invalid MAC ID (replace the coupler)",
    "erreur d'initialisation du materiel Ethernet": "Ethernet hardware initialisation error",
    "erreur d'initialisation TCP/IP": "TCP/IP initialisation error",
    "pas d'adresse IP (configuration reseau / serveur BootP)": "no IP address (network configuration / BootP server)",
    "erreur d'initialisation du protocole applicatif": "application protocol initialisation error",
    "image process trop grande (trop de modules)": "process image too large (too many modules)",
    "adresse IP en double sur le reseau": "duplicate IP address on the network",
    "erreur de construction de l'image process": "process image build error",
    "erreur de correspondance modules / bus de terrain : verifier le fichier EA-config.xml du coupleur":
      "module / fieldbus mapping error: check the coupler's EA-config.xml file",
    "erreur bus de terrain": "fieldbus error", "code inconnu": "unknown code", "Modbus TCP (pas WAGO ?)": "Modbus TCP (not WAGO?)",
    "non lu": "not read", "non lue": "not read", "non disponible": "not available", "format non reconnu": "format not recognised",
    "terminee sans erreur": "finished without error", "pas encore": "not yet",
    // CPU actions
    "Passer la CPU en STOP ? La machine s'arrete, les sorties sont coupees.": "Put the CPU in STOP? The machine stops, the outputs are switched off.",
    "Passer la CPU en RUN ? La machine peut demarrer.": "Put the CPU in RUN? The machine may start.",
    "La machine repart.": "The machine restarts.",
    "Arret demande (STOP).": "Stop requested (STOP).", "Demarrage demande (RUN).": "Start requested (RUN).",
    "Demarrage demande — verifier le voyant RUN": "Start requested — check the RUN LED",
    "Demarrage demande, mais la cle est sur STOP : la CPU restera en STOP (mettre la cle sur RUN ou RUN-P).":
      "Start requested, but the key switch is on STOP: the CPU will stay in STOP (set it to RUN or RUN-P).",
    "Passer la CPU de STOP a RUN si elle est arretee.": "Switch the CPU from STOP to RUN if it is stopped.",
    "Mettre l'horloge de la CPU a l'heure de ce PC (": "Set the CPU clock to this PC's time (",
    "Horloge CPU reglee :": "CPU clock set:",
    // WAGO search
    "Adresse a donner au coupleur": "Address to give the coupler", "Donner cette adresse": "Give this address",
    "Appareils trouves : choisir.": "Devices found: choose.",
    "Adresse en cours d'envoi (fenetre administrateur possible, jusqu'a 60 s)...": "Sending the address (administrator prompt possible, up to 60 s)...",
    "Balayage de 9 reseaux courants (1 minute environ)...": "Sweeping 9 common networks (about 1 minute)...",
    "Changement de l'adresse du PC (fenetre administrateur)...": "Changing the PC address (administrator prompt)...",
    "Retour en automatique (fenetre administrateur)...": "Back to automatic (administrator prompt)...",
    "Recherche en cours (35 s) : ETEINDRE PUIS RALLUMER LE COUPLEUR MAINTENANT (il demande son adresse au demarrage)...":
      "Searching (35 s): SWITCH THE COUPLER OFF AND ON NOW (it asks for its address at startup)...",
    "Le PC prendra .200 dans le meme reseau.": "The PC will take .200 in the same network.",
    "Le PC va prendre une adresse dans chaque reseau courant le temps du balayage": "The PC will take an address in each common network during the sweep",
    "(fenetre administrateur Windows). Continuer ?": "(Windows administrator prompt). Continue?",
    "Carte WAGO vue dans la table ARP :": "WAGO card seen in the ARP table:",
    "Le coupleur n'a pas d'adresse IP et en demande une (mode DHCP / BootP) : choisir l'adresse a lui donner.":
      "The coupler has no IP address and is asking for one (DHCP / BootP mode): choose the address to give it.",
    "Le coupleur a donc probablement une adresse fixe dans un autre reseau : Balayer les reseaux courants.":
      "So the coupler probably has a fixed address in another network: Sweep common networks.",
    "Mettre les micro-interrupteurs d'adresse du coupleur sur une valeur (ex. 10) et le redemarrer.":
      "Set the coupler's address DIP switches to a value (e.g. 10) and restart it.",
    "Ou : eteindre / rallumer le coupleur et relancer (il demande une adresse au demarrage).":
      "Or: switch the coupler off / on and search again (it asks for an address at startup).",
    "Pare-feu Windows : autoriser Python (reseaux prives ET publics), sinon la demande d'adresse n'arrive pas.":
      "Windows firewall: allow Python (private AND public networks), otherwise the address request does not get through.",
    "Rien trouve sur les reseaux du PC (": "Nothing found on the PC's networks (", "Rien dans les reseaux courants (": "Nothing in the common networks (",
    ") et aucune demande d'adresse entendue.": ") and no address request heard.",
    "qui demande une adresse (": "asking for an address (", "Ecoute en partie impossible (": "Listening partly impossible (",
    "Le coupleur n'a pas redemande d'adresse en 60 s : l'eteindre / rallumer pendant l'attente et recommencer.":
      "The coupler did not ask for an address again within 60 s: switch it off / on while waiting and try again.",
    "Pare-feu Windows : autoriser Python.": "Windows firewall: allow Python.",
    "Recherche impossible :": "Search impossible:", "Serveur d'adresse impossible :": "Address server impossible:",
    "changement refuse (fenetre administrateur annulee ?)": "change refused (administrator prompt cancelled?)",
    "changement d'adresse IP : seulement sous Windows": "IP address change: Windows only",
    "Reseau :": "Network:",
    // generic server errors
    "Serveur injoignable :": "Server unreachable:", "Reponse illisible du serveur": "Unreadable server reply",
    "Erreur": "Error", "Erreur interne :": "Internal error:", "Refuse par l'automate :": "Refused by the PLC:", "Refuse :": "Refused:",
    "Operation en cours": "Operation in progress", "Marque non disponible :": "Brand not available:",
    "Sauvegarde inconnue": "Unknown backup", "Sauvegarde introuvable": "Backup not found", "Fichiers trop gros": "Files too large",
    "Fichiers trop gros pour une copie de programme S7-300": "Files too large for an S7-300 program copy",
    "Aucun bloc S7 (OB1.bin, FC1.bin...) ni projet STEP 7 dans les fichiers choisis": "No S7 block (OB1.bin, FC1.bin...) or STEP 7 project in the chosen files",
    "Aucun bloc dans la CPU": "No block in the CPU", "numeros d'OB invalides": "invalid OB numbers",
    "OB d'erreur : S7-300 seulement": "Error OBs: S7-300 only",
    "Sauvegarde des donnees : TSX et Delta seulement pour l'instant": "Data backup: TSX and Delta only for now",
    "Adresse MPI, rack et emplacement : des nombres": "MPI address, rack and slot: numbers",
    "Vitesse et station : des nombres": "Baud rate and station: numbers",
    "lecture refusee par la CPU (adresse hors de la memoire ?)": "read refused by the CPU (address outside memory?)",
    "lecture refusee par l'automate (adresse hors de la zone configuree ?)": "read refused by the PLC (address outside the configured area?)",
    "ecriture refusee (demo)": "write refused (demo)", "adresse hors de la memoire (demo)": "address outside memory (demo)",
    "absent de la demo": "missing from the demo",
    "Identification non lue :": "Identification not read:", "Cle et protection non lues :": "Key switch and protection not read:",
    "Tampon de diagnostic non lu :": "Diagnostic buffer not read:", "Modules en place non lus :": "Modules present not read:",
    "Configuration materielle non lue :": "Hardware configuration not read:", "Parametres CPU non lus :": "CPU parameters not read:",
    "Configuration non lue :": "Configuration not read:", "Modules non lus :": "Modules not read:",
    "Projet STEP 7 illisible :": "Unreadable STEP 7 project:", "fichier zip illisible": "unreadable zip file", "trop gros": "too large",
    "n'est pas un bloc S7 valide": "is not a valid S7 block", "aucun bloc compile (OB, FB, FC, DB)": "no compiled block (OB, FB, FC, DB)",
    "Aucun programme TSX (.stx de PL7, .tsxbak ou .zip) dans les fichiers choisis": "No TSX program (PL7 .stx, .tsxbak or .zip) in the chosen files",
    "Aucun fichier de donnees (.dat de PL7 ou .csv) dans les fichiers choisis": "No data file (PL7 .dat or .csv) in the chosen files",
    "Aucun fichier .csv de donnees Delta dans les fichiers choisis": "No Delta data .csv file in the chosen files",
    "l'automate n'a pas d'application (rien a copier)": "the PLC has no application (nothing to copy)",
    "pyserial manque : pip install pyserial": "pyserial missing: pip install pyserial",
    "Choisir le bon dans la liste.": "Choose the right one in the list.",
    "PL7 ferme ? Cable TSX PCX 1031 branche sur la prise TER, meme position du selecteur qu'avec PL7 ?":
      "PL7 closed? TSX PCX 1031 cable on the TER port, selector in the same position as with PL7?",
    "L'automate ne repond pas sur": "The PLC does not answer on",
    "Fils + / - inverses ? COM2 utilise par le programme ? Essayer python tools/delta.py chercher --port":
      "+ / - wires swapped? COM2 used by the program? Try python tools/delta.py chercher --port",
    "Automate reserve par un autre poste (PL7 connecte ?) : configuration prise dans la":
      "PLC reserved by another station (PL7 connected?): configuration taken from the",
    "Fermer PL7 (ou le deconnecter), ou eteindre / rallumer l'automate pour liberer la reservation, puis Relire.":
      "Close PL7 (or disconnect it), or switch the PLC off / on to release the reservation, then Read again.",
    "Le PC est-il dans le meme reseau (meme debut d'adresse, ex. 192.168.1.x) ? Bouton Chercher.":
      "Is the PC in the same network (same address start, e.g. 192.168.1.x)? Search button.",
    "Pas de reponse de": "No answer from", "sur le port 502": "on port 502",
    "mais le port 502 ne repond pas encore : attendre quelques secondes puis Connecter.":
      "but port 502 does not answer yet: wait a few seconds then Connect.",
    "lecture des %I / %Q pas encore possible sur TSX : lancer une fois python tools/tsx.py chercher-es (voir la doc)":
      "reading %I / %Q not possible yet on TSX: run python tools/tsx.py chercher-es once (see the docs)",
    "adresse TSX non reconnue (ex. %MW10, %MD4, %KW0, %SW30, %M5, %S10)": "TSX address not recognised (e.g. %MW10, %MD4, %KW0, %SW30, %M5, %S10)",
    "adresse Delta : D100, M10, X17 (octal), Y0, T5, C2, S0": "Delta address: D100, M10, X17 (octal), Y0, T5, C2, S0",
    "adresse WAGO : IW0 (mot d'entree), QW0 (mot de sortie), I0 (bit d'entree), Q0 (bit de sortie)":
      "WAGO address: IW0 (input word), QW0 (output word), I0 (input bit), Q0 (output bit)",
    "une entree ne s'ecrit pas : seulement QW / Q": "an input cannot be written: only QW / Q",
    "les entrees X ne s'ecrivent pas": "X inputs cannot be written", "X et Y sont en octal (pas de chiffre 8 ou 9)": "X and Y are octal (no digit 8 or 9)",
    "n'est pas un mot": "is not a word", "hors plage": "out of range", "aucun mot D dans le fichier": "no D word in the file",
    "ligne illisible :": "unreadable line:", "copie illisible :": "unreadable copy:",
    "valeur illisible pour le format": "unreadable value for format", "hors de l'image du coupleur": "outside the coupler image",
    "adresse invalide :": "invalid address:", "ecriture non autorisee sur": "writing not allowed on",
    "ecriture possible sur %MW et %MD seulement": "writing possible on %MW and %MD only",
    "liste des modules (0x2030) refusee par le coupleur": "module list (0x2030) refused by the coupler",
    "pas de reponse (timeout)": "no answer (timeout)", "Requete illisible": "Unreadable request", "Requete trop grosse": "Request too large",
    "Action inconnue": "Unknown action", "Page introuvable": "Page not found",
    "pilote S7ONLINE non ouvert : STEP 7 est-il encore ouvert ? S7onlinx.dll est-il installe ?":
      "S7ONLINE driver not opened: is STEP 7 still open? Is S7onlinx.dll installed?",
    "Le pilote S7ONLINE n'existe que sous Windows.": "The S7ONLINE driver exists only on Windows.",
    "echec initialisation adaptateur :": "adapter initialisation failed:", "pas de CPU a l'adresse MPI": "no CPU at MPI address",
    "passage en STOP refuse :": "switch to STOP refused:", "demarrage refuse :": "start refused:",
    "identification de la CPU non lue (SZL 0111 / 011C)": "CPU identification not read (SZL 0111 / 011C)",
    "la mise a l'heure n'a pas pris": "the clock setting did not take",
    "verification (relecture du programme)": "checking (reading the program back)",
    // TSX module descriptions
    "32 entrees 24 V cc (connecteurs HE10)": "32 inputs 24 V DC (HE10 connectors)", "12 entrees 24 V cc": "12 inputs 24 V DC",
    "8 entrees 120 V ca": "8 inputs 120 V AC", "8 entrees 220 V ca": "8 inputs 220 V AC", "32 sorties relais": "32 relay outputs",
    "32 sorties transistors 24 V cc": "32 transistor outputs 24 V DC", "8 sorties relais": "8 relay outputs",
    "8 sorties transistors 24 V cc": "8 transistor outputs 24 V DC", "4 sorties transistors 24 V cc 2 A": "4 transistor outputs 24 V DC 2 A",
    "16 entrees 24 V cc + 12 sorties relais": "16 inputs 24 V DC + 12 relay outputs",
    "16 entrees 24 V cc + 12 sorties transistors": "16 inputs 24 V DC + 12 transistor outputs",
    "16 entrees + 12 sorties transistors (HE10)": "16 inputs + 12 transistor outputs (HE10)",
    "32 entrees + 32 sorties transistors (HE10)": "32 inputs + 32 transistor outputs (HE10)",
    "4 entrees analogiques (thermocouple, sonde, +/-10 V)": "4 analog inputs (thermocouple, probe, +/-10 V)",
    "8 entrees analogiques tension": "8 analog voltage inputs", "8 entrees analogiques courant": "8 analog current inputs",
    "4 sorties analogiques +/-10 V": "4 analog outputs +/-10 V", "2 sorties analogiques": "2 analog outputs",
    "1 voie de comptage": "1 counting channel", "2 voies de comptage": "2 counting channels",
    // Panasonic FP0R
    "Passer l'automate en PROG ? La machine s'arrete, les sorties sont coupees.": "Put the PLC in PROG? The machine stops, the outputs are switched off.",
    "Arret demande (PROG).": "Stop requested (PROG).",
    "Chercher les reglages": "Find the settings", "Visualisation en cours": "Monitoring", "libelle": "label",
    "registre special, rempli par l'automate (lecture seule). Le cycle maxi DT90024 repart de zero au passage PROG -> RUN.":
      "special register, filled in by the PLC (read only). The max cycle DT90024 restarts from zero on PROG -> RUN.",
    "BCC faux": "wrong BCC", "format de commande": "command format", "commande non supportee": "command not supported",
    "trames multiples": "multiple frames", "parametre invalide": "invalid parameter", "donnee invalide": "invalid data",
    "enregistrement (trop de contacts / registres)": "registration (too many contacts / registers)",
    "donnee manquante": "missing data",
    "Bits de stop (1 ou 2)": "Stop bits (1 or 2)", "2 bits de stop.": "2 stop bits.",
    "Bits de donnees : 7 ou 8, bits de stop : 1 ou 2": "Data bits: 7 or 8, stop bits: 1 or 2", "Bits de donnees (7 ou 8)": "Data bits (7 or 8)",
    "Bits de donnees : 7 ou 8": "Data bits: 7 or 8", "Vitesse, bits et station : des nombres": "Baud rate, bits and station: numbers",
    "Reglages remplis : cliquer sur Connecter.": "Settings filled in: click Connect.",
    "Deconnecter d'abord : le port COM est utilise par la connexion en cours": "Disconnect first: the COM port is used by the current connection",
    "Port COM a renseigner": "COM port to fill in",
    "Cable sur le port outil (mini-DIN 5) ? FPWIN ferme ? Reglages du port changes : bouton Chercher les reglages.":
      "Cable on the tool port (mini-DIN 5)? FPWIN closed? Port settings changed: Find the settings button.",
    "Seulement l'echo de nos trames : le cable renvoie ce qu'il envoie, l'automate ne repond pas. Cable branche sur le port outil ? Automate sous tension ?":
      "Only the echo of our frames: the cable sends back what it sends, the PLC does not answer. Cable on the tool port? PLC powered?",
    "Silence total sur toutes les vitesses. Mauvais port COM (voir le Gestionnaire de peripheriques), cable debranche, ou port outil en mode general (utilise par le programme : F159 MREC / F144 TRNS). Avec FPWIN : Hors ligne -> Registres systeme -> Port outil.":
      "Total silence at every speed. Wrong COM port (see Device Manager), cable unplugged, or tool port in general-purpose mode (used by the program: F159 MREC / F144 TRNS). In FPWIN: Offline -> System registers -> Tool port.",
    "pas en MEWTOCOL : il a ete regle en Modbus dans les registres systeme (412..). Le remettre en MEWTOCOL (liaison ordinateur) avec FPWIN, ou passer par le port USB de l'automate s'il en a un.":
      "not MEWTOCOL: it was set to Modbus in the system registers (412..). Set it back to MEWTOCOL (computer link) with FPWIN, or use the PLC's USB port if it has one.",
    "CPU (E/S integrees)": "CPU (built-in I/O)",
    "Extension 1 (ex. E16P, E32T, E8X, A21 ; vide = inconnue ; aucune)": "Expansion 1 (e.g. E16P, E32T, E8X, A21; empty = unknown; aucune = none)",
    "type non renseigne": "type not given", "adresses du manuel FP0R (4.3)": "addresses from the FP0R manual (4.3)",
    "erreur de verification E/S : extension ajoutee, retiree ou mal enfichee depuis la mise sous tension (DT90010)":
      "I/O verification error: expansion added, removed or badly plugged since power-up (DT90010)",
    "cycle constant depasse - toujours a 1 si le cycle constant n'est pas utilise (registre systeme 34 = 0)":
      "constant scan exceeded - always 1 when constant scan is not used (system register 34 = 0)",
    "selecteur de mode sur RUN": "mode switch on RUN",
    "extensions en erreur de verification E/S (bit 0..2 = extension 1..3)": "expansions with an I/O verification error (bit 0..2 = expansion 1..3)",
    "erreur memoire programme (ROM utilisateur) : probable defaut materiel": "program memory error (user ROM): probably a hardware fault",
    "installation des modules : plus de modules que la limite (voir le manuel materiel)": "unit installation: more units than the limit (see the hardware manual)",
    "erreur des registres systeme : verifier ou initialiser les registres systeme": "system register error: check or initialize the system registers",
    "E/S par extension (8 = FP0-E16, 16 = FP0-E32, 4 = FP0-E8R)": "I/O per expansion (8 = FP0-E16, 16 = FP0-E32, 4 = FP0-E8R)", "module 32 points ou analogique": "32-point or analog module", "Entrees / sorties integrees": "Built-in inputs / outputs",
    "le FP0R ne donne pas le type du module : valeurs lues a ses adresses": "the FP0R does not report the module type: values read at its addresses",
    "tout a 0 (module absent, ou entrees / sorties a 0)": "all 0 (no module, or inputs / outputs at 0)",
    "Demo (Panasonic FP0R simule)": "Demo (simulated Panasonic FP0R)", "Passer en PROG": "Switch to PROG",
    "Panasonic : cable USB / RS-232 sur le port outil (mini-DIN 5),": "Panasonic: USB / RS-232 cable on the tool port (mini-DIN 5),",
    "FPWIN ferme": "FPWIN closed",
    ". Defaut du port outil : 9600 bauds, 8 bits, parite impaire (O), station 1. RUN / PROG a distance : selecteur de l'automate sur RUN.":
      ". Tool port default: 9600 baud, 8 bits, odd parity (O), station 1. Remote RUN / PROG: PLC mode switch on RUN.",
    "DT100, WX0 / WY0 / WR10 (mots), X0, X1F, Y3, R901C (bits : mot decimal + bit hexa). Ecriture : DT, WY, WR, Y, R. Format dint pour les compteurs 32 bits.":
      "DT100, WX0 / WY0 / WR10 (words), X0, X1F, Y3, R901C (bits: decimal word + hex bit). Writing: DT, WY, WR, Y, R. dint format for 32-bit counters.",
    "Copie de tous les registres DT (recettes, compteurs, reglages), sans le programme. Environ 1 a 2 minutes a 9600 bauds.":
      "Copy of all DT registers (recipes, counters, settings), without the program. About 1 to 2 minutes at 9600 baud.",
    "Relais et registres speciaux (R9000.., DT90000..), entrees / sorties integrees.": "Special relays and registers (R9000.., DT90000..), built-in inputs / outputs.",
    "erreur d'autodiagnostic (code dans DT90000)": "self-diagnostic error (code in DT90000)",
    "erreur d'operation, memorisee (adresse dans DT90017)": "operation error, latched (address in DT90017)",
    "erreur d'operation, derniere (adresse dans DT90018)": "operation error, latest (address in DT90018)",
    "erreur de communication port outil / RS-232C": "tool port / RS-232C communication error",
    "erreur de cycle constant": "constant scan error", "toujours ON": "always ON",
    "impulsion au demarrage (1er cycle)": "initial pulse (first scan)", "horloge 1 s": "1 s clock",
    "mode RUN": "RUN mode", "message (F149 MSG)": "message (F149 MSG)", "mode commande a distance": "remote mode",
    "forcage en cours": "forcing active", "code d'autodiagnostic (E..)": "self-diagnostic code (E..)",
    "adresse (pas) de l'erreur d'operation, memorisee": "operation error address (step), latched",
    "adresse (pas) de l'erreur d'operation, derniere": "operation error address (step), latest",
    "cycle actuel (0,1 ms)": "current scan (0.1 ms)",
    "Autodiagnostic": "Self-diagnostics", "Commande a distance": "Remote mode", "oui": "yes", "non": "no",
    "erreur d'autodiagnostic / d'operation": "self-diagnostic / operation error",
    "Code modele (RT)": "Model code (RT)", "Version": "Version", "Reponse RT brute": "Raw RT reply", "Decodage RT": "RT decoding",
    "a confirmer sur un FP0R (le mode affiche vient de R9020)": "to be confirmed on an FP0R (the mode shown comes from R9020)",
    "Etat RT": "RT status", "Cycle constant depasse (R900F)": "Constant scan exceeded (R900F)",
    "Forcage en cours (R9029) : des entrees / sorties sont forcees": "Forcing active (R9029): some inputs / outputs are forced",
    "erreur de syntaxe": "syntax error", "sortie en double": "duplicate output",
    "instructions non appariees (MC/MCE, JP/LBL...)": "unpaired instructions (MC/MCE, JP/LBL...)",
    "parametres incoherents (registres systeme)": "parameter mismatch (system registers)",
    "zone de programme (instruction hors zone)": "program area error (instruction outside the area)",
    "memoire de compilation pleine": "compile memory full", "type d'instruction evoluee": "high-level instruction type error",
    "operandes d'instruction evoluee": "high-level instruction operand error",
    "erreur memoire programme (ROM utilisateur)": "program memory error (user ROM)",
    "trop de modules d'extension": "too many expansion units", "trop de modules enregistres": "too many registered units",
    "erreur d'operation (arret sur erreur d'operation)": "operation error (stop on operation error)",
    "erreur pile de sauvegarde": "backup battery error",
    "erreur definie par le programme (F148 ERR)": "error set by the program (F148 ERR)",
    "voir la liste des codes du manuel FP0R": "see the code list in the FP0R manual",
    "adresse FP0R : DT100, WX0, WY0, WR10, X0, X1F, Y3, R901C": "FP0R address: DT100, WX0, WY0, WR10, X0, X1F, Y3, R901C",
    "format dint : DT seulement": "dint format: DT only", "hors limites 32 bits": "outside 32-bit limits",
    "aucun mot DT dans le fichier": "no DT word in the file",
    "Aucun fichier .csv de donnees FP0R dans les fichiers choisis": "No FP0R data .csv file in the chosen files",
    "Sauvegarde des donnees : TSX, Delta et Panasonic seulement pour l'instant": "Data backup: TSX, Delta and Panasonic only for now",
    "Fonction pas encore disponible pour le FP0R (programme : python tools/panasonic.py programme)":
      "Not available yet for the FP0R (program: python tools/panasonic.py programme)",
    "Cable sur le port outil (mini-DIN 5) ? FPWIN ferme ? Essayer 115200 ou la parite O / N (reglage du port outil dans les registres systeme).":
      "Cable on the tool port (mini-DIN 5)? FPWIN closed? Try 115200 or parity O / N (tool port setting in the system registers).",
    "l'automate a refuse la commande": "the PLC refused the command",
    "mode de l'automate (commande impossible dans ce mode : selecteur RUN / PROG ?)": "PLC mode (command not possible in this mode: RUN / PROG switch?)",
    "protection (mot de passe ou memoire protegee)": "protection (password or protected memory)", "adresse hors plage": "address out of range",
    "Erreur d'autodiagnostic (R9000) : DT90000 =": "Self-diagnostic error (R9000): DT90000 =",
    // Allen-Bradley Logix / Kinetix
    "Allen-Bradley ControlLogix / GuardLogix (Ethernet)": "Allen-Bradley ControlLogix / GuardLogix (Ethernet)",
    "Demo (GuardLogix 5580 + Kinetix 5500 simules)": "Demo (simulated GuardLogix 5580 + Kinetix 5500)",
    "Adresse IP de l'automate": "PLC IP address", "non lus": "not read", "Axes": "Axes", "Axe": "Axis", "Statut": "Status",
    "Allen-Bradley : cable Ethernet sur le reseau de l'automate (port de la CPU ou module 1756-EN2T), PC dans le meme reseau. Emplacement CPU : 0 en general. Necessite":
      "Allen-Bradley: Ethernet cable on the PLC network (CPU port or 1756-EN2T module), PC in the same network. CPU slot: usually 0. Needs",
    "Axes Kinetix lus dans l'automate (tags AXIS_CIP_DRIVE), toutes les secondes. Lecture seule : le reset des defauts se fait par le programme ou Studio 5000. Codes FLT / INHIBIT identiques a l'afficheur du variateur.":
      "Kinetix axes read from the controller (AXIS_CIP_DRIVE tags), every second. Read only: faults are reset by the program or Studio 5000. FLT / INHIBIT codes as on the drive display.",
    "Defauts / inhibitions": "Faults / inhibits", "Bus CC": "DC bus", "Charge moteur / variateur": "Motor / drive load",
    "Position / vitesse": "Position / velocity", "Historique": "History",
    "(depuis l'ouverture de l'onglet, le plus recent en haut)": "(since the tab was opened, most recent first)",
    "Heure": "Time", "Aucun axe AXIS_CIP_DRIVE dans l'automate.": "No AXIS_CIP_DRIVE axis in the controller.",
    "Aucun changement depuis l'ouverture de l'onglet.": "No change since the tab was opened.",
    "Initialisation": "Initializing", "Pre-charge (bus CC en charge)": "Pre-charge (DC bus charging)", "Arrete": "Stopped",
    "Demarrage": "Starting", "En marche": "Running", "Test": "Testing", "Arret en cours": "Stopping",
    "Arret d'urgence": "Aborting", "DEFAUT MAJEUR": "MAJOR FAULT", "Demarrage inhibe": "Start inhibited",
    "Arret (shutdown)": "Shutdown", "DEFAUT": "FAULT",
    "defaut physique de l'axe (variateur / moteur / retour)": "physical axis fault (drive / motor / feedback)",
    "defaut module (connexion variateur)": "module fault (drive connection)", "defaut de configuration": "configuration fault",
    "defaut de groupe d'axes": "motion group fault", "defaut de mouvement": "motion fault",
    "defaut de garde (STO cable)": "guard fault (hardwired STO)", "defaut d'initialisation": "initialization fault",
    "defaut APR (position absolue)": "APR fault (absolute position)", "defaut de securite (STO integre)": "safety fault (integrated STO)",
    "survitesse moteur (limite usine)": "motor overspeed (factory limit)", "survitesse moteur (limite utilisateur)": "motor overspeed (user limit)",
    "surcharge moteur (limite usine)": "motor overload (factory limit)", "surcharge moteur (limite utilisateur)": "motor overload (user limit)",
    "surintensite onduleur": "inverter overcurrent", "surcharge onduleur (limite usine)": "inverter overload (factory limit)",
    "surcharge onduleur (limite utilisateur)": "inverter overload (user limit)", "courant de fuite a la terre": "ground current",
    "perte de phase reseau": "AC phase loss", "echec de pre-charge": "pre-charge failure",
    "bruit sur le retour (limite usine)": "feedback signal noise (factory limit)", "bruit sur le retour (limite utilisateur)": "feedback signal noise (user limit)",
    "perte du signal de retour (limite usine)": "feedback signal loss (factory limit)", "perte du signal de retour (limite utilisateur)": "feedback signal loss (user limit)",
    "communication codeur (limite usine)": "feedback communication (factory limit)", "erreur de position excessive": "excessive position error",
    "erreur de vitesse excessive": "excessive velocity error", "limite de surcouple": "overtorque limit", "limite de sous-couple": "undertorque limit",
    "entree de validation desactivee": "enable input deactivated", "exception demandee par l'automate": "controller initiated exception",
    "(voir le tableau des codes du manuel 2198-UM001)": "(see the fault code table in manual 2198-UM001)",
    "(defaut propre au variateur, voir le manuel 2198-UM001)": "(drive-specific fault, see manual 2198-UM001)",
    "(defaut d'initialisation : configuration / moteur / firmware)": "(initialization fault: configuration / motor / firmware)",
    "(connexion avec le variateur)": "(connection with the drive)",
    "entree de validation (enable) absente": "enable input missing",
    "(propre au variateur : Safe Torque Off le plus souvent)": "(drive-specific: usually Safe Torque Off)",
    "defaut mineur recuperable": "minor recoverable fault", "defaut mineur non recuperable": "minor unrecoverable fault",
    "DEFAUT MAJEUR recuperable": "MAJOR recoverable fault", "DEFAUT MAJEUR non recuperable": "MAJOR unrecoverable fault",
    "defaut mineur": "minor fault", "defaut majeur": "major fault",
    "auto-test / inconnu": "self-test / unknown", "mise a jour firmware": "firmware update", "defaut de connexion E/S": "I/O connection fault",
    "pas de connexion E/S": "no I/O connection", "configuration non valide": "invalid configuration",
    "connecte, au moins une connexion E/S en RUN": "connected, at least one I/O connection in RUN",
    "connecte, connexions E/S en idle": "connected, I/O connections idle", "connexion E/S en defaut": "I/O connection faulted",
    "Automate, modules du chassis 1756 emplacement par emplacement, axes en defaut.": "Controller, 1756 chassis modules slot by slot, faulted axes.",
    "Nom du tag, comme dans Studio 5000 : Recipe_Speed, Recipe[3].Temp, Program:Main.Count. Ecriture : BOOL, entiers, REAL, STRING (pas les tags de securite).":
      "Tag name, as in Studio 5000: Recipe_Speed, Recipe[3].Temp, Program:Main.Count. Writing: BOOL, integers, REAL, STRING (not safety tags).",
    "Mot d'etat (identite)": "Status word (identity)", "Produit": "Product", "Defauts": "Faults", "Mode": "Mode",
    "Axes : automates Allen-Bradley seulement": "Axes: Allen-Bradley controllers only",
    "Fonction non disponible pour un automate Allen-Bradley (programme : Studio 5000)": "Not available for an Allen-Bradley controller (program: Studio 5000)",
    "refuse par l'automate (tag de securite, en lecture seule ou inexistant). Les tags de securite ne s'ecrivent pas de l'exterieur.":
      "refused by the controller (safety tag, read only or missing). Safety tags cannot be written from outside.",
    "nombre attendu (ex. 12.5)": "number expected (e.g. 12.5)", "nombre entier attendu": "integer expected",
    "pycomm3 manque : pip install pycomm3": "pycomm3 missing: pip install pycomm3",
    "Le PC est-il dans le meme reseau que l'automate (meme debut d'adresse) ? Emplacement de la CPU correct ?":
      "Is the PC in the same network as the PLC (same address start)? Correct CPU slot?",
    "Adresse IP de l'automate a renseigner (ex. 192.168.1.10)": "PLC IP address to fill in (e.g. 192.168.1.10)",
    "Emplacement CPU : un nombre": "CPU slot: a number",
    // Mitsubishi FX
    "Mitsubishi FX1N (port de programmation)": "Mitsubishi FX1N (programming port)",
    "Demo (Mitsubishi FX1N-40MR simule)": "Demo (simulated Mitsubishi FX1N-40MR)",
    "Mitsubishi FX : cable SC-09 / USB-SC09 sur le port de programmation (mini-DIN 8 sous le capot),": "Mitsubishi FX: SC-09 / USB-SC09 cable on the programming port (mini-DIN 8 under the cover),",
    "GX Developer / GX Works ferme": "GX Developer / GX Works closed",
    ". 9600 bauds 7E1. Renseigner l'unite de base et les extensions dans l'ordre (le FX ne les signale pas).":
      ". 9600 baud 7E1. Enter the base unit and the expansions in order (the FX does not report them).",
    "Port COM (cable de programmation)": "COM port (programming cable)", "Unite de base (ex. FX1N-40MR)": "Base unit (e.g. FX1N-40MR)",
    "Extension 1 (ex. FX2N-16EX, vide = aucune)": "Expansion 1 (e.g. FX2N-16EX, empty = none)",
    "D0..D511, D8000.., M0..M1023, M8000.., X27 et Y17 (en octal), T5 / C2 (valeur, C200..C255 sur 32 bits), S0. Ecriture : D, T, C, M, Y, S.":
      "D0..D511, D8000.., M0..M1023, M8000.., X27 and Y17 (octal), T5 / C2 (value, C200..C255 32-bit), S0. Writing: D, T, C, M, Y, S.",
    "Copie des registres D0..D511 (zone lisible par le port de programmation), sans le programme.":
      "Copy of registers D0..D511 (the area readable through the programming port), without the program.",
    "Relais et registres speciaux (M8000.., D8000..), entrees / sorties par unite (octal).": "Special relays and registers (M8000.., D8000..), inputs / outputs per unit (octal).",
    "Unite de base": "Base unit", "manuel materiel FX1N (tableaux 1.1 a 1.10)": "FX1N hardware manual (tables 1.1 to 1.10)",
    "modele non reconnu": "model not recognized", "modele non reconnu (ex. FX2N-16EX, FX0N-8ER)": "model not recognized (e.g. FX2N-16EX, FX0N-8ER)",
    "pas d'entrees / sorties X / Y": "no X / Y inputs / outputs", "Extensions": "Expansions",
    "le FX ne dit pas quelles unites sont montees : celles renseignees a la connexion, numerotees en octal a la suite de la base":
      "the FX does not report which units are fitted: the ones given at connection, numbered in octal after the base",
    "RUN (contact ouvert en RUN)": "RUN (contact on in RUN)", "impulsion initiale": "initial pulse",
    "erreur (une des M8060..M8067)": "error (one of M8060..M8067)", "toutes les sorties bloquees": "all outputs disabled",
    "mode RUN / STOP force": "forced RUN / STOP mode", "RUN force": "forced RUN", "STOP force": "forced STOP",
    "cycle constant": "constant scan", "erreur materiel": "hardware error", "erreur de parametre": "parameter error",
    "erreur de structure du programme": "program structure error", "erreur d'execution": "runtime error",
    "erreur d'execution memorisee": "runtime error latched", "chien de garde (ms)": "watchdog (ms)",
    "type et version de la CPU": "CPU type and version", "capacite memoire (k pas)": "memory capacity (k steps)",
    "type de memoire": "memory type", "numero de l'indicateur d'erreur (M8060..M8067)": "number of the error flag (M8060..M8067)",
    "cycle actuel (x 0.1 ms)": "current scan (x 0.1 ms)", "cycle mini (x 0.1 ms)": "min scan (x 0.1 ms)", "cycle maxi (x 0.1 ms)": "max scan (x 0.1 ms)",
    "duree du cycle constant (ms)": "constant scan time (ms)", "code erreur materiel": "hardware error code",
    "code erreur de parametre": "parameter error code", "code erreur de syntaxe": "syntax error code",
    "code erreur de structure": "structure error code", "code erreur d'execution": "runtime error code",
    "pas de l'erreur d'execution memorisee": "step of the latched runtime error", "pas de l'erreur (M8065..M8067)": "error step (M8065..M8067)",
    "erreur (clignote : programme, fixe : CPU)": "error (flashing: program, steady: CPU)",
    "Memoire": "Memory", "Type de memoire": "Memory type", "memoire interne": "built-in memory", "non reglee": "not set",
    "erreur RAM": "RAM error", "erreur du circuit de calcul": "operation circuit error",
    "erreur de bus d'E/S (extension mal enfichee ?)": "I/O bus error (expansion badly plugged?)",
    "defaut 24 V d'une unite d'extension": "24 V failure of an extension unit", "chien de garde (cycle plus long que D8000)": "watchdog (scan longer than D8000)",
    "somme de controle du programme fausse": "program sum check error", "capacite memoire mal reglee": "memory capacity setting error",
    "M8034 a 1 : toutes les sorties sont bloquees (le programme tourne, les sorties restent a 0)":
      "M8034 is 1: all outputs are disabled (the program runs, the outputs stay at 0)",
    "les entrees X ne s'ecrivent pas (l'automate les relit a chaque cycle)": "X inputs cannot be written (the PLC reads them every scan)",
    "Le selecteur RUN / STOP de l'automate peut l'emporter : essayer avec le selecteur sur STOP.": "The PLC's RUN / STOP switch can take priority: try with the switch on STOP.",
    "Voyant ERROR allume : erreur programme ou parametre, voir Diagnostic.": "ERROR LED on: program or parameter error, see Diagnostic.",
    "saut sans destination (CJ / CALL : pointeur P absent ou apres END)": "jump without destination (CJ / CALL: pointer P missing or after END)",
    "plus de 5 CALL imbriques": "more than 5 nested CALLs", "plus de 2 interruptions imbriquees": "more than 2 nested interrupts",
    "plus de 5 FOR / NEXT imbriques": "more than 5 nested FOR / NEXT", "operande d'un type non accepte par l'instruction": "operand of a type the instruction does not accept",
    "operande hors zone (souvent un index V / Z trop grand, ou un nombre de mots n trop grand : BMOV, FMOV...)":
      "operand out of range (often an index V / Z too large, or a word count n too large: BMOV, FMOV...)",
    "registre fichier hors de la zone reglee": "file register outside the set area",
    "erreur FROM / TO (bloc special absent ou mal numerote)": "FROM / TO error (special block missing or wrong number)",
    "autre erreur (IRET / SRET manquant, FOR / NEXT mal places)": "other error (IRET / SRET missing, FOR / NEXT misplaced)",
    "Copie de la memoire programme (parametres + programme), en lecture seule : a garder et a comparer. Environ 1 minute. Rechargement : GX Developer / GX Works.":
      "Copy of the program memory (parameters + program), read only: to keep and compare. About 1 minute. Loading back: GX Developer / GX Works.",
    "Copie deja sur le PC : .zip de cette page ou .bin de l'outil en ligne de commande :": "Copy already on the PC: .zip from this page or .bin from the command-line tool:",
    "Copie des pas du programme (commande RP), en lecture seule : a garder et a comparer. Rechargement : FPWIN GR.":
      "Copy of the program steps (RP command), read only: to keep and compare. Loading back: FPWIN GR.",
    "Rechargement d'un programme dans le FP0R : pas encore valide, utiliser FPWIN GR. La copie sert a comparer et a garder une trace.":
      "Loading a program into the FP0R: not validated yet, use FPWIN GR. The copy is for comparing and keeping a record.",
    "Aucune copie de programme reconnue (.zip de cette page ou .bin de l'outil en ligne de commande)": "No program copy recognized (.zip from this page or .bin from the command-line tool)",
    "Importer un .zip ou un .bin": "Import a .zip or a .bin",
    "Lecture du programme refusee par l'automate : programme protege par mot-cle (les D / M / X / Y restent lisibles)":
      "Program read refused by the PLC: program protected by a keyword (D / M / X / Y stay readable)",
    "Rechargement d'un programme dans un FX : pas encore valide, utiliser GX Developer / GX Works. La copie sert a comparer et a garder une trace.":
      "Loading a program into an FX: not validated yet, use GX Developer / GX Works. The copy is for comparing and keeping a record.",
    "parametres": "parameters",
    // Changements / Test E/S
    "Changements": "Changes", "Test E/S": "I/O test",
    "Relit une plage de l'automate en continu et note chaque valeur qui change, avec l'heure : pour trouver le registre d'un reglage ou suivre un defaut fugitif. Lecture seule.":
      "Reads a range of the PLC again and again and logs every value that changes, with the time: to find the register of a setting or follow an intermittent fault. Read only.",
    "Debut": "Start", "Nombre (max 256)": "Count (max 256)", "Demarrer": "Start", "Arreter": "Stop",
    "Effacer le journal": "Clear the log", "Journal en .csv": "Log as .csv", "Journal": "Log",
    "(le plus recent en haut)": "(most recent first)", "Valeurs": "Values", "Avant": "Before", "Apres": "After",
    "Aucun changement pour l'instant.": "No change so far.",
    "Mettre chaque entree a 1 puis la relacher : elle passe au vert. Lecture toutes les 0,2 s, rien n'est ecrit. Les unites viennent des reglages de connexion (modele de CPU et extensions).":
      "Switch each input to 1 then release it: it turns green. Read every 0.2 s, nothing is written. The units come from the connection settings (CPU model and expansions).",
    "Recommencer": "Start again",
    "Gris : pas encore vue. Jaune : a 1 maintenant. Vert : vue a 1 puis a 0. Rouge : deja a 1 au depart (a relacher, ou entree en court-circuit).":
      "Grey: not seen yet. Yellow: at 1 now. Green: seen at 1 then at 0. Red: already at 1 at the start (to release, or a shorted input).",
    "Entrees integrees": "Built-in inputs", "Entrees d'extension": "Expansion inputs",
    "CPU (C10, C14, C16, C32 ; vide = inconnue)": "CPU (C10, C14, C16, C32; empty = unknown)",
    "Modele de CPU non renseigne : X0..XF affichees (C10 : X0..X5, C14 / C16 : X0..X7).": "CPU model not given: X0..XF shown (C10: X0..X5, C14 / C16: X0..X7).",
    "Entrees 24 V DC, polarite libre sur COM (8 entrees par commun, les deux bornes COM sont reliees). Connecteur E16P : X0 X1 / X2 X3 / X4 X5 / X6 X7 / COM COM (docs/fp0r.md).":
      "24 V DC inputs, either polarity on COM (8 inputs per common, the two COM pins are joined). E16P connector: X0 X1 / X2 X3 / X4 X5 / X6 X7 / COM COM (docs/fp0r.md).",
    "Entrees sur le commun S/S (manuel materiel FX1N 5.1.2). NPN ou contact vers 0V : S/S relie au 24V. PNP ou contact vers +24V : S/S relie au 0V.":
      "Inputs on the S/S common (FX1N hardware manual 5.1.2). NPN or contact to 0V: S/S to 24V. PNP or contact to +24V: S/S to 0V.",
    "Ecouter l'IHM": "Listen to the HMI",
    "Reglages inconnus : bouton Chercher les reglages ; IHM branchee sur le RS-485 : Ecouter l'IHM.": "Unknown settings: Find the settings button; HMI on the RS-485: Listen to the HMI.",
    "Aucune trame lue. Adaptateur branche en parallele sur D+ / D- de l'IHM (essayer d'inverser) ? IHM allumee (en erreur de communication, elle interroge toujours) ?":
      "No frame heard. Adapter wired in parallel on the HMI's D+ / D- (try swapping)? HMI on (in communication error, it keeps polling)?",
    "constantes": "constants", "voyant I/O": "I/O LED", "taille image": "image size", "entrees (mots)": "inputs (words)",
    "Lecture toutes les": "Read every",
    "Intervalle entre deux lectures. Plus court = plus de requetes sur le cable : avec peu d'adresses, 250 ms suit un mouvement rapide.":
      "Time between two reads. Shorter = more requests on the cable: with few addresses, 250 ms follows a fast movement.",
    "Maintenir": "Hold", "Arreter le maintien": "Stop holding", "Valeurs d'avant remises.": "Previous values put back.",
    "Journal des changements": "Change log", "Effacer": "Clear",
    "Chaque valeur qui change pendant la visualisation, avec l'heure : pour un defaut fugitif.": "Every value that changes while monitoring, with the time: for an intermittent fault.",
    "Aucun changement depuis l'ouverture de la table.": "No change since the table was opened.", "Libelle": "Label",
    "Comparer a une copie": "Compare with a copy", "Configuration materielle de la copie": "Hardware configuration of the copy",
    "Comparaison de deux copies : S7-300 seulement pour l'instant": "Comparing two copies: S7-300 only for now",
    "Valeurs actuelles differentes (pas un changement de programme) :": "Different current values (not a program change):",
    // Omron
    "Omron CJ1M (port peripherique, Host Link)": "Omron CJ1M (peripheral port, Host Link)", "Demo (Omron CJ1M simule)": "Demo (simulated Omron CJ1M)",
    "Port COM (port peripherique)": "COM port (peripheral port)", "Numero d'unite Host Link": "Host Link unit number",
    "Passer en MONITOR": "Switch to MONITOR", "Passer en PROGRAM": "Switch to PROGRAM", "MONITOR demande.": "MONITOR requested.",
    "Arret demande (PROGRAM).": "Stop requested (PROGRAM).",
    "Passer l'automate en MONITOR ? Le programme continue de tourner, les ecritures sont acceptees.": "Switch the PLC to MONITOR? The program keeps running, writes are accepted.",
    "Pas de Host Link, mais des octets reviennent en 8N1 a": "No Host Link, but bytes come back in 8N1 at",
    "bauds : le port est probablement en Toolbus (protocole de CX-Programmer), que l'outil ne parle pas. Mettre le port en Host Link (DIP 4 ON). Octets recus :":
      "baud: the port is probably in Toolbus (CX-Programmer's protocol), which the tool does not speak. Set the port to Host Link (DIP 4 ON). Bytes received:",
    "Des octets arrivent mais ce n'est pas l'echo attendu :": "Bytes arrive but they are not the expected echo:",
    "Omron trouve en Host Link :": "Omron found in Host Link:",
    ": Host Link puis Toolbus (environ 15 s)...": ": Host Link then Toolbus (about 15 s)...",
    "Silence total : CX-Programmer ferme ? Bon port COM ? Automate sous tension ? Numero d'unite Host Link different de":
      "Total silence: CX-Programmer closed? Right COM port? PLC powered? Host Link unit number other than",
    "Si CX-Programmer se connecte en Toolbus, l'outil ne peut pas : bouton Chercher les reglages.":
      "If CX-Programmer connects in Toolbus, the tool cannot: Find the settings button.",
    "Omron : cable CS1W-CN226 / USB-serie sur le port peripherique,": "Omron: CS1W-CN226 / USB-serial cable on the peripheral port,",
    "CX-Programmer ferme": "CX-Programmer closed",
    ". Port en Host Link 9600 7E2, unite 0 (DIP 4 ON). En RUN l'automate refuse les ecritures : passer en MONITOR.": ". Port in Host Link 9600 7E2, unit 0 (DIP 4 ON). In RUN the PLC refuses writes: switch to MONITOR.",
    "D100, W10, H5, A400, T5 / C2 (valeur), 0 ou CIO 0 (mot), 0.03 / W10.05 (bit). Ecriture : CIO, W, H, D, T, C, A448+ (en MONITOR ou PROGRAM).":
      "D100, W10, H5, A400, T5 / C2 (value), 0 or CIO 0 (word), 0.03 / W10.05 (bit). Writing: CIO, W, H, D, T, C, A448+ (in MONITOR or PROGRAM).",
    "Copie des zones D, H et W (recettes, compteurs, reglages), sans le programme. Restauration : passage en MONITOR si l'automate est en RUN.":
      "Copy of the D, H and W areas (recipes, counters, settings), without the program. Restore: switches to MONITOR if the PLC is in RUN.",
    "Copie de la zone programme (FINS 0306, experimental), en lecture seule : a garder et a comparer. Rechargement : CX-Programmer.":
      "Copy of the program area (FINS 0306, experimental), read only: to keep and compare. Loading back: CX-Programmer.",
    "Journal d'erreurs, erreurs fatales / non fatales, cartes de la table E/S avec leurs mots CIO, reglages automate.":
      "Error log, fatal / non-fatal errors, cards of the I/O table with their CIO words, PLC settings.",
    "En RUN l'automate refuse les ecritures : passer en MONITOR (bouton Passer en MONITOR, le programme continue de tourner)":
      "In RUN the PLC refuses writes: switch to MONITOR (Switch to MONITOR button, the program keeps running)",
    "RUN / MONITOR": "RUN / MONITOR", "fixe : erreur fatale, clignote : non fatale": "steady: fatal error, flashing: non-fatal",
    "table E/S enregistree": "registered I/O table", "carte inconnue de l'outil : taille et mots CIO non calcules": "card unknown to the tool: size and CIO words not computed",
    "Aucune carte d'entrees connue dans la table E/S.": "No known input card in the I/O table.",
    "passage en MONITOR (le programme continue)": "switching to MONITOR (the program keeps running)", "lecture des mots de l'automate": "reading the PLC's words",
    "16 entrees CC": "16 DC inputs", "16 sorties relais": "16 relay outputs", "Pile": "Battery", "presente": "present", "Pile absente": "Battery missing",
    "Modicon / Modbus (RTU ou TCP, lecture seule)": "Modicon / Modbus (RTU or TCP, read only)", "Demo (esclave Modbus simule)": "Demo (simulated Modbus slave)",
    "Adresse IP (Modbus TCP ; vide = liaison serie)": "IP address (Modbus TCP; empty = serial link)", "Port COM (Modbus RTU)": "COM port (Modbus RTU)",
    "Esclave / unite Modbus": "Modbus slave / unit", "lecture seule": "read only",
    "lecture seule (%MW 03, %IW 04, %M 01, %I 02)": "read only (%MW 03, %IW 04, %M 01, %I 02)",
    "%MW (registres 03), %IW (04), %M (bits 01), %I (02). Lecture seule.": "%MW (registers 03), %IW (04), %M (bits 01), %I (02). Read only.",
    "Modicon / Modbus : lecture seule dans cet outil": "Modicon / Modbus: read only in this tool",
    "Modbus generique : pas de diagnostic propre a l'automate": "Generic Modbus: no PLC-specific diagnostics",
    "Recherche des %I (pour le developpement de l'outil)": "Search for the %I (for the tool's development)",
    "Trouve ou le TSX garde l'etat des entrees, pour afficher les %I en direct dans une version future. Lecture seule. Il faut une entree que l'on peut faire passer de 0 a 1. Chaque etape dure environ 1 minute.":
      "Finds where the TSX keeps the input states, to show live %I in a future version. Read only. You need one input you can switch from 0 to 1. Each step takes about 1 minute.",
    "Positions des modules d'entrees": "Positions of the input modules", "Entree basculee (ex. %I1.3)": "Input switched (e.g. %I1.3)",
    "1. Lire, entree a 0": "1. Read, input at 0", "2. Lire, entree a 1": "2. Read, input at 1", "3. Lire, entree revenue a 0": "3. Read, input back at 0",
    "Indiquer l'entree basculee (ex. %I1.3) avant l'etape 3.": "Give the input switched (e.g. %I1.3) before step 3.",
    "Faire les etapes dans l'ordre : A, B puis C": "Do the steps in order: A, B then C",
    // Fatek
    "Fatek FBs (port 0, protocole FATEK)": "Fatek FBs (port 0, FATEK protocol)", "Demo (Fatek FBs-20MC simule)": "Demo (simulated Fatek FBs-20MC)",
    "Port COM (port 0 de l'automate)": "COM port (PLC port 0)", "Bits de donnees (7 ou 8)": "Data bits (7 or 8)",
    "Fatek FBs : cable RS-232 sur le port 0 de l'unite,": "Fatek FBs: RS-232 cable on the main unit's port 0,",
    "WinProladder ferme": "WinProladder closed",
    ". Protocole FATEK, station 1 (defaut usine). Reglages du port : ceux de la connexion WinProladder, ou bouton Chercher les reglages. RUN / STOP a distance ; copie du programme : WinProladder.":
      ". FATEK protocol, station 1 (factory default). Port settings: those of the WinProladder connection, or the Find the settings button. Remote RUN / STOP; program copy: WinProladder.",
    "R100, D10, F0 (mots), RT2 / RC5 (valeur des temporisations / compteurs, RC200+ sur 32 bits), WX0 / WY8 (16 bits en mot), M5, X0, Y3, S0. Formats real et dint : 32 bits sur deux registres. Ecriture : R, D, F, RT, RC, WY, WM, M, Y, S.":
      "R100, D10, F0 (words), RT2 / RC5 (timer / counter values, RC200+ on 32 bits), WX0 / WY8 (16 bits as a word), M5, X0, Y3, S0. Real and dint formats: 32 bits on two registers. Writing: R, D, F, RT, RC, WY, WM, M, Y, S.",
    "Copie des registres de donnees R0..R3839 et D (recettes, compteurs, reglages), sans le programme ni les registres systeme.":
      "Copy of the data registers R0..R3839 and D (recipes, counters, settings), without the program or the system registers.",
    "Etat de l'automate (commandes 53 et 43, R4049) : unite, OS, defauts CPU, points desactives, entrees / sorties de l'unite.":
      "PLC state (commands 53 and 43, R4049): main unit, OS, CPU faults, disabled points, main unit inputs / outputs.",
    "Etat CPU (R4049)": "CPU status (R4049)", "aucun defaut": "no fault", "code non documente": "undocumented code",
    "Points desactives": "Disabled points", "Points desactives (commande 43)": "Disabled points (command 43)",
    "E/S declarees (commande 53)": "Declared I/O (command 53)", "Modules d'extension": "Expansion modules",
    "detectes par la CPU au demarrage, non listes par le protocole FATEK ; leurs X / Y suivent ceux de l'unite. Configuration invalide : R4049 code 8 ou 9.":
      "detected by the CPU at power-up, not listed by the FATEK protocol; their X / Y follow those of the main unit. Invalid configuration: R4049 code 8 or 9.",
    "Ils ne suivent plus le programme ni l'entree reelle ; les reactiver dans WinProladder (Enable).":
      "They no longer follow the program or the real input; enable them again in WinProladder (Enable).",
    "Le voyant ERR clignote et Y0..Y3 affichent le code (ces sorties sont alors coupees).":
      "The ERR LED blinks and Y0..Y3 show the code (those outputs are then cut off).",
    "Etat (STATUS 1)": "State (STATUS 1)", "Programme ladder": "Ladder program", "Zones": "Areas",
    "E/S de l'unite (capacite)": "Unit I/O (capacity)", "Etat detaille (commande 53)": "Detailed state (command 53)",
    "Test de boucle (4E)": "Loop-back test (4E)", "copie du programme : WinProladder": "program copy: WinProladder",
    "Pile faible": "Battery low", "Erreur de somme du programme ladder : recharger le programme": "Ladder program checksum error: load the program again",
    "Chien de garde (WDT) declenche : cycle trop long": "Watchdog (WDT) tripped: scan too long", "Arret d'urgence actif": "Emergency stop active",
    "Modules d'extension : surveiller leurs X dans l'onglet Surveillance.": "Expansion modules: watch their X in the Watch tab.",
    "Unite non reconnue : 12 entrees supposees (X0..X11).": "Unit not recognized: 12 inputs assumed (X0..X11).",
    "Entrees 24 V DC : commun S/S relie au 0 V (capteurs PNP) ou au +24 V (capteurs NPN). Voir le schema de l'unite.":
      "24 V DC inputs: common S/S tied to 0 V (PNP sensors) or to +24 V (NPN sensors). See the unit wiring diagram.",
    "adresse illegale (hors de la zone de l'automate)": "illegal address (outside the PLC area)",
    "Fatek FBs : fonction non disponible (copie du programme : WinProladder)": "Fatek FBs: function not available (program copy: WinProladder)",
    // S7-1200
    "Siemens S7-1200 (Ethernet)": "Siemens S7-1200 (Ethernet)", "Demo (S7-1200 CPU 1214C simule)": "Demo (simulated S7-1200 CPU 1214C)",
    "Adresse IP de la CPU": "CPU IP address", "Adresse IP de la CPU manquante": "CPU IP address missing",
    "S7-1200 : cable Ethernet, PC dans le meme sous-reseau que la CPU,": "S7-1200: Ethernet cable, PC in the same subnet as the CPU,",
    "TIA Portal : \"Permettre l'acces via PUT/GET\"": "TIA Portal: \"Permit access with PUT/GET\"",
    "coche (Protection & Securite) et DB lus sans \"Acces optimise au bloc\". Lecture / ecriture des I, Q, M et DB ; copie du programme et RUN / STOP : TIA Portal.":
      "ticked (Protection & Security) and DBs read without \"Optimized block access\". Read / write of I, Q, M and DB; program copy and RUN / STOP: TIA Portal.",
    "E/I, A/Q, M, DB10.DBX2.1, DB10.DBW2, DB10.DBD4 (format real). DB globaux sans acces optimise. Pas de T / Z (IEC dans un DB). Ecriture : Q, M, DB.":
      "E/I, A/Q, M, DB10.DBX2.1, DB10.DBW2, DB10.DBD4 (real format). Global DBs without optimized access. No T / Z (IEC in a DB). Writing: Q, M, DB.",
    "Acces PUT/GET": "PUT/GET access", "autorise": "allowed", "refuse": "refused", "Non disponible": "Not available",
    "copie du programme, RUN / STOP, horloge : TIA Portal": "program copy, RUN / STOP, clock: TIA Portal",
    "Etat (SZL 0424)": "State (SZL 0424)", "Liaison": "Link", "Nom de la CPU": "CPU name", "Listes SZL disponibles": "Available SZL lists",
    "Modules d'extension (SM) et signal board : non listes par ce protocole ; surveiller leurs adresses (voir la vue des appareils de TIA Portal) dans l'onglet Surveillance.":
      "Expansion modules (SM) and signal board: not listed by this protocol; watch their addresses (see the TIA Portal device view) in the Watch tab.",
    "CPU non reconnue : 14 entrees supposees (I0.0..I1.5).": "CPU not recognized: 14 inputs assumed (I0.0..I1.5).",
    "Entrees 24 V DC, commun 1M : relie au 0 V (capteurs PNP) ou au +24 V (capteurs NPN). Voir le schema de la CPU.":
      "24 V DC inputs, common 1M: tied to 0 V (PNP sensors) or to +24 V (NPN sensors). See the CPU wiring diagram.",
    "S7-1200 : pas de T / Z (temporisations IEC dans un DB : DB5.DBD0...)": "S7-1200: no T / Z (IEC timers in a DB: DB5.DBD0...)",
    "les entrees I sont ecrites par la CPU a chaque cycle : ecrire Q, M ou DB": "the I inputs are written by the CPU every cycle: write Q, M or DB",
    "S7-1200 : fonction non disponible par ce protocole (copie du programme, RUN / STOP et horloge : TIA Portal)":
      "S7-1200: function not available through this protocol (program copy, RUN / STOP and clock: TIA Portal)",
    "adresse hors de la zone (DB trop court, ou DB a acces optimise : decocher \"Acces optimise au bloc\" dans les proprietes du DB)":
      "address outside the area (DB too short, or DB with optimized access: untick \"Optimized block access\" in the DB properties)",
    "objet inexistant (ce DB n'existe pas dans la CPU)": "object does not exist (this DB is not in the CPU)",
    "acces refuse (protection de la CPU, ou PUT/GET non autorise)": "access refused (CPU protection, or PUT/GET not allowed)",
    "fonction refusee par la CPU : dans TIA Portal, proprietes de la CPU > Protection & Securite > Mecanismes de connexion, cocher \"Permettre l'acces via PUT/GET\", puis charger la configuration":
      "function refused by the CPU: in TIA Portal, CPU properties > Protection & Security > Connection mechanisms, tick \"Permit access with PUT/GET\", then download the configuration",
    // S7-200
    "Siemens S7-200 (cable RS-232/PPI)": "Siemens S7-200 (RS-232/PPI cable)", "Demo (S7-200 CPU 224 simule)": "Demo (simulated S7-200 CPU 224)",
    "Port COM (cable RS-232/PPI)": "COM port (RS-232/PPI cable)", "Adresse PPI de l'automate": "PLC PPI address", "Adresse PPI du PC": "PC PPI address",
    "S7-200 : cable RS-232/PPI sur un port COM (commutateurs : 9600 bauds, mode PPI),": "S7-200: RS-232/PPI cable on a COM port (switches: 9600 baud, PPI mode),",
    "Micro/WIN ferme": "Micro/WIN closed",
    ". Automate a l'adresse 2 par defaut. RUN / STOP a distance : selecteur sur TERM.": ". PLC at address 2 by default. Remote RUN / STOP: switch on TERM.",
    "Copie des blocs de l'automate (OB1 programme, DB1 donnees, SDB0 bloc systeme) tels qu'il les donne : a garder, comparer et recharger (STOP). Un projet .mwp se charge avec Micro/WIN. Decodage en instructions : en cours (banc).":
      "Copy of the PLC's blocks (OB1 program, DB1 data, SDB0 system block) as it gives them: to keep, compare and load back (STOP). A .mwp project is loaded with Micro/WIN. Decoding into instructions: in progress (bench).",
    "DB1 remet les valeurs initiales de la memoire V (bloc de donnees de Micro/WIN) : faire d'abord une copie des donnees (onglet Donnees) si des reglages ont change.":
      "DB1 puts back the initial values of V memory (Micro/WIN data block): first copy the data (Donnees tab) if settings have changed.",
    "Programme en STL (decode par l'outil)": "Program in STL (decoded by the tool)",
    "Telecharger .awl": "Download .awl",
    "SDB2 n'est pas recharge : la CPU le garde elle-meme en EEPROM.": "SDB2 is not loaded: the CPU keeps it in its EEPROM itself.",
    "l'automate reste en RUN (selecteur sur RUN ? le mettre sur STOP ou TERM)": "the PLC stays in RUN (switch on RUN? set it to STOP or TERM)",
    "Bits : I0.0, Q0.1, M1.2, V100.3, SM0.5. Octets / mots / doubles : VB10, VW100, VD200 (format real), MB, IB, QB, SMB, SMW22. Analogique : AIW0, AQW0. Ecriture : Q, M, V, SM30+, AQ.":
      "Bits: I0.0, Q0.1, M1.2, V100.3, SM0.5. Bytes / words / doubles: VB10, VW100, VD200 (real format), MB, IB, QB, SMB, SMW22. Analog: AIW0, AQW0. Writing: Q, M, V, SM30+, AQ.",
    "Copie de toute la memoire V (VB0..fin, recettes, compteurs, reglages), sans le programme.": "Copy of the whole V memory (VB0..end, recipes, counters, settings), without the program.",
    "Bits speciaux (SM) expliques, CPU et modules d'extension (SMB8..SMB21) avec leurs adresses et valeurs.": "Special bits (SM) explained, CPU and expansion modules (SMB8..SMB21) with their addresses and values.",
    "toujours a 1 (RUN)": "always 1 (RUN)", "premier cycle": "first scan", "donnees remanentes perdues": "retentive data lost",
    "passage en RUN a la mise sous tension": "RUN entered at power-up", "horloge de cycle": "scan clock",
    "selecteur sur RUN (0 = TERM)": "switch on RUN (0 = TERM)", "depassement / valeur invalide": "overflow / invalid value",
    "division par zero": "division by zero", "probleme de programmation a l'execution": "run-time programming problem",
    "forcage en cours": "forcing active", "erreur d'E/S": "I/O error", "trop d'E/S TOR sur le bus": "too many digital I/O on the bus",
    "trop d'E/S analogiques sur le bus": "too many analog I/O on the bus", "trop de modules intelligents": "too many intelligent modules",
    "erreur de configuration": "configuration error", "defaut bus ou parite": "bus fault or parity error", "hors plage": "out of range",
    "pas d'alimentation utilisateur": "no user power", "fusible": "blown fuse", "bornier mal enfiche": "terminal block loose",
    "module TOR": "digital module", "module analogique": "analog module", "module intelligent": "intelligent module",
    "Selecteur": "Switch", "Forcage": "Forcing", "Memoire V": "V memory", "Taille PDU": "PDU size",
    "cycle dernier / mini / maxi": "scan last / min / max", "erreurs de parite sur le bus d'extension": "parity errors on the expansion bus",
    "les entrees (I, AI) ne s'ecrivent pas": "inputs (I, AI) cannot be written", "SMB0..SMB29 en lecture seule (manuel, annexe D)": "SMB0..SMB29 are read only (manual, appendix D)",
    "Aucun bloc lu (programme protege par mot de passe ?)": "No block read (program protected by a password?)",
    "Entrees 24 V, commun 1M / 2M : relie au 0 V (logique positive, capteurs PNP) ou au +24 V (logique negative, capteurs NPN). Voir le schema du module.":
      "24 V inputs, common 1M / 2M: to 0 V (sinking inputs, PNP sensors) or to +24 V (sourcing inputs, NPN sensors). See the module's wiring diagram.",
    "Rechargement d'un programme dans un S7-200 : pas encore valide (capture de Micro/WIN a faire au banc, docs/s7-200.md). Utiliser Micro/WIN. La copie sert a comparer et a garder une trace.":
      "Loading a program into an S7-200: not validated yet (Micro/WIN capture to do on the bench, docs/s7-200.md). Use Micro/WIN. The copy is for comparing and keeping a record.",
    "Autres stations sur la ligne": "Other stations on the line", "Echanges repetes": "Repeated exchanges", "reponse sans acquittement E5": "reply without the E5 acknowledgement",
    "En RUN le programme recalcule les sorties a chaque cycle. Pour tester une sortie : passer l'automate en STOP, puis ecrire Q (test des sorties en STOP, annule au passage en RUN).":
      "In RUN the program recomputes the outputs every scan. To test an output: put the PLC in STOP, then write Q (outputs test in STOP, cancelled when going to RUN).",
    // short words, used inside longer texts
    "entrees": "inputs", "sorties": "outputs", "entree": "input", "sortie": "output", "voies": "channels", "voie": "channel",
    "mots": "words", "octets": "bytes", "octet": "byte", "alerte(s)": "alert(s)", "differents": "different",
    "emplacement(s) en defaut": "faulty slot(s)", "en defaut": "faulty", "dans le rack": "in rack",
    "allume": "on", "eteint": "off", "clignote": "flashing", "decalee": "wrong",
    "relais": "relay", "transistors": "transistors", "analogiques": "analog", "tension": "voltage", "courant": "current",
    "thermocouple": "thermocouple", "sonde": "probe", "de comptage": "counting",
    "mini": "min", "maxi": "max", "connecteurs": "connectors", "integrees": "built-in",
    "dossier": "folder", "Dossier": "Folder", "importe de": "imported from", "faite pour": "made for",
    "station": "station", "niveau": "level", "classe": "class", "zone": "area",
  };

  // ---- messages with numbers or names inside ----
  const PATTERNS = [
    [/^Mis a jour a (.+)$/, "Updated at $1"], [/^Lu a (.+)$/, "Read at $1"],
    [/^Dossier : (.+)$/, "Folder: $1", true], [/^Empl\. (\d+)$/, "Slot $1"], [/^empl\. (\d+) octet (\d+)$/, "slot $1 byte $2"],
    [/^(\d+) pas$/, "$1 steps"], [/^niveau (\d+)(.*)$/, (m, n, rest) => `level ${n}${phrases(rest)}`], [/^(\d+) emplacement\(s\) en defaut dans le rack (\d+)$/, "$1 faulty slot(s) in rack $2"],
    [/^Configuration materielle compilee le (.+)\.$/, "Hardware configuration compiled on $1."],
    [/^Horloge CPU decalee : (.+) \(PC : (.+)\) — les dates du tampon de diagnostic sont fausses$/,
      "CPU clock is off: $1 (PC: $2) — diagnostic buffer dates are wrong"],
    [/^(\S+) allume : (.+)$/, "$1 on: $2"], [/^Copie du (.+) supprimee\.$/, "Copy of $1 deleted."],
    [/^lecture ([A-Z%].*)$/, "reading $1"], [/^chargement ([A-Z%].*)$/, "loading $1"],
    [/^suppression ([A-Z%].*)$/, "deleting $1"], [/^ecriture ([A-Z%].*)$/, "writing $1"],
    [/^(\d+) adresse\(s\) ajoutee\(s\)\.$/, "$1 address(es) added."],
    [/^(\d+) adresse\(s\) importee\(s\) depuis (.+)\.$/, "$1 address(es) imported from $2.", true],
    [/^(.+) remis en automatique \(DHCP\)\.$/, "$1 set back to automatic (DHCP)."],
    [/^(\d+) bloc\(s\) vont etre charges dans la CPU\.$/, "$1 block(s) will be loaded into the CPU."],
    [/^(\d+) (\S+) differents de la copie \(sur (\d+)\)\. Seuls ceux-la seront ecrits :$/, "$1 $2 differ from the copy (out of $3). Only these will be written:"],
    [/^(\d+) (\S+) de la copie n'existent pas dans l'automate \(il a (\d+) (\S+)\) : ignores\.$/, "$1 $2 of the copy do not exist in the PLC (it has $3 $4): skipped."],
    [/^(\d+) %KW de la copie non ecrits \(constantes : restauration pas encore validee\)\.$/, "$1 %KW of the copy not written (constants: restore not validated yet)."],
    [/^(\d+) (\S+) differents apres ecriture \(reecrits par le programme \?\)$/, "$1 $2 different after writing (rewritten by the program?)"],
    [/^(\d+) valeur\(s\) ecrite\(s\) et relue\(s\)\.$/, "$1 value(s) written and read back."],
    [/^(\d+) coupleurs WAGO trouves : choisir\.$/, "$1 WAGO couplers found: choose."],
    [/^\.\.\. et (\d+) autres\.$/, "... and $1 more."],
    [/^Adresse (\S+) reprise : cliquer sur Connecter\.$/, "Address $1 taken: click Connect."],
    [/^Blocs a charger dans la CPU \((\d+)\) :$/, "Blocks to load into the CPU ($1):"],
    [/^Charger les OB vides (.+) dans la CPU \?$/, "Load the empty OBs $1 into the CPU?"],
    [/^Coupleur trouve en (\S+), PC garde (.+) : Connecter\.$/, "Coupler found at $1, PC keeps $2: Connect."],
    [/^Coupleur en (\S+), PC en (.+) : Connecter\.$/, "Coupler at $1, PC at $2: Connect."],
    [/^Ecrire (\d+) (\S+) dans l'automate \?$/, "Write $1 $2 to the PLC?"], [/^Ecrire ces (\d+) (\S+)$/, "Write these $1 $2"],
    [/^Lecture des (\S+) de l'automate\.\.\.$/, "Reading the PLC's $1..."], [/^PC en (\S+) sur (.+)\.$/, "PC at $1 on $2."],
    [/^Restauration terminee : (\d+) (\S+) ecrits et verifies\.$/, "Restore finished: $1 $2 written and checked."],
    [/^Rien a restaurer : les (\d+) (\S+) de l'automate sont deja identiques a la copie\.$/, "Nothing to restore: the PLC's $1 $2 already match the copy."],
    [/^Supprimer du PC la copie du (.+) \?$/, "Delete the copy of $1 from the PC?"],
    [/^Cette copie sera perdue \(l'automate n'est pas touche\)\.$/, "This copy will be lost (the PLC is not touched)."],
    [/^Adresse (\S+) donnee \((.+)\), mais le port 502/, "Address $1 given ($2), but port 502"],
    [/^module (\d+) (entrees|sorties) TOR/, (m, n, k) => `module ${n} digital ${k === "entrees" ? "inputs" : "outputs"}`],
    [/^(\d+) mots \+ (\d+) bits$/, "$1 words + $2 bits"], [/^(\d+) voies$/, "$1 channels"],
    [/^(\d+) (entrees|sorties)( .*)?$/, (m, n, k, rest) => `${n} ${k === "entrees" ? "inputs" : "outputs"}${rest ? " " + phrases(rest.trim()) : ""}`],
    [/^lecture D : (\d+) mots$/, "reading D: $1 words"],
    [/^Chien de garde depasse \(M1008\) : programme trop long ou boucle, au pas D1008 = (.+)$/, "Watchdog exceeded (M1008): program too long or a loop, at step D1008 = $1"],
    [/^Erreur d'execution \(M1067 = (.+?)\) : D1067 = (.+?), au pas D1068 = (.+)$/, "Runtime error (M1067 = $1): D1067 = $2, at step D1068 = $3"],
    [/^Erreur de syntaxe du programme \(M1004\) : D1004 = (.+)$/, "Program syntax error (M1004): D1004 = $1"],
    [/^Supprimer (.+) \?$/, "Delete $1?"],
    [/^(Erreur materiel|Erreur de parametre|Erreur de syntaxe|Erreur de structure du programme|Erreur d'execution) \(M(\d+)\) : (.*)$/,
      (m, k, n, rest) => `${{"Erreur materiel": "Hardware error", "Erreur de parametre": "Parameter error", "Erreur de syntaxe": "Syntax error", "Erreur de structure du programme": "Program structure error", "Erreur d'execution": "Runtime error"}[k]} (M${n}): ${phrases(rest.replace(/, au pas (\d+) \(D8069\)/, ", at step $1 (D8069)"))}`],
    [/^FX1N V(.+)$/, "FX1N V$1"],
    [/^Aucun bloc lu\. Blocs annonces par l'automate : (.*)$/, (m, r) => "No block read. Blocks listed by the PLC: " + r.replace(" ; refus : ", "; refused: ").replace("Programme protege par mot de passe ? (journal des trames : bouton Diagnostic)", "Program protected by a password? (frame log: Diagnostics)")],
    [/^(\d+) depuis la connexion \(une repetition = trame perdue ou brouillee, puis reussie\)$/, "$1 since connecting (a repeat = frame lost or garbled, then successful)"],
    [/^(.*) \(apres (\d+) essais ; journal des trames : (.+)\)$/, (m, e, n, p) => `${phrases(e)} (after ${n} tries; frame log: ${p})`],
    [/^(\d+) trame\(s\) ignoree\(s\) \(automate en maitre PPI \/ NETR-NETW, ou IHM\), derniere : (.*)$/, "$1 frame(s) skipped (PLC as PPI master / NETR-NETW, or HMI), last: $2"],
    [/^identification CPU : (.+)$/, "CPU identification: $1"], [/^memoire V : (\d+) octets$/, "V memory: $1 bytes"],
    [/^firmware (.+) \(brut (\d+)\), memoire V : (\d+) octets$/, "firmware $1 (raw $2), V memory: $3 bytes"],
    [/^(\d+) octets \(VB0\.\.VB(\d+)\)$/, "$1 bytes (VB0..VB$2)"], [/^TERM ou STOP \(SM0\.7 = 0\)$/, "TERM or STOP (SM0.7 = 0)"],
    [/^Module (\d) : (.*) \((SMB\d+)\)$/, (m, n, r, s) => `Module ${n}: ${phrases(r)} (${s})`],
    [/^lecture V : (\d+) \/ (\d+) octets$/, "reading V: $1 / $2 bytes"], [/^liste des blocs (\w+)$/, "list of the $1 blocks"],
    [/^lecture (OB|DB|SDB)(\d+) : (\d+) octets$/, "reading $1$2: $3 bytes"],
    [/^(OB|DB|SDB)(\d+) modifie \(premier octet different : (\d+)\)$/, "$1$2 changed (first different byte: $3)"],
    [/^L'automate ne repond pas sur (\S+) \((\d+) 8E1, adresse (\d+)\) : (.*)$/, (m, p, b, a, r) => `The PLC does not answer on ${p} (${b} 8E1, address ${a}): ` + r.replace(/Cable RS-232\/PPI.*$/, "RS-232/PPI cable: switches on 9600 and PPI mode? Micro/WIN closed? PLC switch on RUN or TERM (not in Freeport mode)?")],
    [/^Etape ([AB]) faite \((\d+) lectures, segments (.+)\)\. (.*)$/, (m, s, n, g, r) => `Step ${s} done (${n} reads, segments ${g}). ` + (r.startsWith("Mettre") ? "Switch the input to 1, then step 2." : "Switch the input back to 0, then step 3.")],
    [/^Reponses qui suivent l'entree \(0 -> 1 -> 0\) : (\d+)\. Journal complet : (.+)$/, "Answers that follow the input (0 -> 1 -> 0): $1. Full log: $2"],
    [/^Erreur (fatale|non fatale) : (.*)$/, (m, k, r) => `${k === "fatale" ? "Fatal" : "Non-fatal"} error: ${phrases(r)}`],
    [/^Erreur la plus grave : code (\w+) : (.*)$/, (m, c, r) => `Most serious error: code ${c}: ${phrases(r)}`],
    [/^Rack (\d+) emplacement (\d+) \((.+)\)$/, "Rack $1 slot $2 ($3)"],
    [/^code (\w+) \/ (\w+) : (.*)$/, (m, a, b, r) => `code ${a} / ${b}: ${phrases(r)}`],
    [/^journal (\d+)$/, "log $1"], [/^(\S+) voie (\d+)$/, "$1 channel $2"],
    [/^L'automate ne repond pas sur (\S+) \((\d+) 7E2, unite (\d+)\) : (.*)$/, (m, p, b, u, r) => `The PLC does not answer on ${p} (${b} 7E2, unit ${u}): ${r.replace(/Port peripherique en Host Link.*$/, "Peripheral port in Host Link (DIP 4 ON)? CX-Programmer closed? Right COM port?")}`],
    [/^Maintien en cours \(reecrit toutes les 0,5 s\) : (.*)$/, "Holding (written again every 0.5 s): $1"],
    [/^Maintien arrete : (.*)$/, (m, r) => "Holding stopped: " + phrases(r)],
    [/^Copies identiques \((.+) et (.+)\)$/, "Identical copies ($1 and $2)"],
    [/^(\d+) bloc\(s\) different\(s\) entre (.+) et (.+)$/, "$1 different block(s) between $2 and $3"],
    [/^Configuration materielle de la copie \(compilee le (.+)\)$/, "Hardware configuration of the copy (compiled on $1)"],
    [/^(.+), fonction (\d\d)$/, (m, n, f) => `${phrases(n)}, function ${f}`],
    [/^Delta trouve : (.+), station (\d+)\.(.*)$/, (m, f, st, rest) => `Delta found: ${f}, station ${st}.${phrases(rest)}`],
    [/^L'IHM parle en (\S+ \d+ \S+) a la station (\d+) \((\d+) trames\)\.(.*)$/, (m, f, st, n, rest) => `The HMI talks ${f} to station ${st} (${n} frames).` + rest.replace(/Reglages a mettre dans l'automate \(Surveillance, ou au demarrage du programme sous M1002\) :/, "Settings to put in the PLC (Watch, or at program start under M1002):").replace("Vitesse non prise en charge par le DVP.", "Speed not supported by the DVP.")],
    [/^Ecoute de la ligne sur (\S*) \(environ 1 min\)\.\.\.$/, "Listening to the line on $1 (about 1 min)..."],
    [/^Recherche sur (\S*) : formats, vitesses et stations \(environ 1 min\)\.\.\.$/, "Searching on $1: formats, speeds and stations (about 1 min)..."],
    [/^(\d+) \/ (\d+) entrees testees( - pas vues : (.*))?$/, (m, a, b, r, l) => `${a} / ${b} inputs tested` + (l ? " - not seen: " + l : "")],
    [/^Extension (\d) : type non renseigne, pas testee\.$/, "Expansion $1: type not given, not tested."],
    [/^Extension (\d) \((.+)\)$/, "Expansion $1 ($2)"], [/^lecture du programme : (\d+) \/ (\d+) octets$/, "reading the program: $1 / $2 bytes"],
    [/^lecture du programme : pas (\d+)\.\.(\d+)$/, "reading the program: steps $1..$2"],
    [/^pas (\d+)(\.\.(\d+))?$/, (m, a, r, b) => b ? `steps ${a}..${b}` : `step ${a}`], [/^Bloc special n° (\d+)$/, "Special block no. $1"], [/^Extension (\d)$/, "Expansion $1"],
    [/^Extension (\d) (entree|sortie)$/, (m, n, k) => `Expansion ${n} ${k === "entree" ? "input" : "output"}`],
    [/^Unite de base (entree|sortie)$/, (m, k) => `Base unit ${k === "entree" ? "input" : "output"}`],
    [/^(\S+) : hors de la zone lisible par le port de programmation \((.+)\)$/, (m, a, z) => `${a}: outside the area readable through the programming port (${z.replace(/ et /g, " and ")})`],
    [/^(\S+) : X et Y sont en octal .*$/, "$1: X and Y are octal (X0..X7, X10..X17, ... no 8 or 9)"],
    [/^L'automate est reste en (RUN|STOP) \(commande par M8035 \/ M8036 \/ M8037\)\. (.*)$/, (m, k, rest) => `The PLC stayed in ${k} (command by M8035 / M8036 / M8037). ${phrases(rest)}`],
    [/^L'automate ne repond pas sur (\S+) \((\d+) 7E1\) : (.*)$/, (m, p, b, rest) => `The PLC does not answer on ${p} (${b} 7E1): ${rest.replace(/Cable SC-09.*$/, "SC-09 / USB-SC09 cable on the programming port (mini-DIN 8 under the cover)? GX Developer / GX Works closed? Right COM port?")}`],
    [/^Axe (\S+) : (.*)$/, (m, a, rest) => `Axis ${a}: ${phrases(rest)}`],
    [/^Emplacement (\d+) \((.+?)\) : (.*)$/, (m, n, mod, rest) => `Slot ${n} (${mod}): ${phrases(rest)}`],
    [/^Automate : (.*)$/, (m, rest) => `Controller: ${phrases(rest)}`],
    [/^(apparu|disparu) : (.*)$/, (m, k, rest) => `${k === "apparu" ? "appeared" : "cleared"}: ${phrases(rest)}`],
    [/^INHIBIT S(\d+) entree de validation \(enable\) absente$/, "INHIBIT S$1 enable input missing"],
    [/^INIT FLT bit (\d+) (.*)$/, (m, b, rest) => `INIT FLT bit ${b} ${phrases(rest)}`],
    [/^defaut module bit (\d+) (.*)$/, (m, b, rest) => `module fault bit ${b} ${phrases(rest)}`],
    [/^defaut STO cable \(GuardFaults bit (\d+)\)$/, "hardwired STO fault (GuardFaults bit $1)"],
    [/^defaut de securite integre \(AxisSafetyFaults bit (\d+)\)$/, "integrated safety fault (AxisSafetyFaults bit $1)"],
    [/^ALARME ([SM]\d+) ?(.*)$/, (m, c, rest) => `ALARM ${c}${rest ? " " + phrases(rest) : ""}`],
    [/^Pas de reponse de (\S+) : (.*)$/, (m, ip, rest) => `No answer from ${ip}: ${phrases(rest)}`],
    [/^Erreur d'operation \(R9007 \/ R9008\) au pas (\d+) \(DT90017 \/ DT90018\)$/, "Operation error (R9007 / R9008) at step $1 (DT90017 / DT90018)"],
    [/^(\d+)k pas$/, "$1k steps"], [/^Extension (\d)$/, "Expansion $1"],
    [/^extension (\d) (W[XY]\d+)$/, "expansion $1 $2"],
    [/^extension (\d) entree (X\w+)$/, "expansion $1 input $2"], [/^extension (\d) sortie (Y\w+)$/, "expansion $1 output $2"], [/^entree X(\w)$/, "input X$1"], [/^sortie Y(\w)$/, "output Y$1"],
    [/^Recherche sur (\S*) : toutes les vitesses, parites et stations \(environ 1 min 30\)\.\.\.$/, "Searching on $1: every speed, parity and station (about 1.5 min)..."],
    [/^FP0R trouve : (\d+) bauds, (\d) bits, parite (\w), station (\d+)\.(.*)$/, (m, b, n, p, st, rest) => `FP0R found: ${b} baud, ${n} bits, parity ${p}, station ${st}.${phrases(rest)}`],
    [/^Aucune reponse \((\d+) essais\)\. (.*)$/, (m, n, rest) => `No answer (${n} tries). ${translateLine(rest)}`],
    [/^Le port outil repond en Modbus RTU \((\d+) bauds, (\S+), station 1\), (.*)$/, (m, b, f, rest) => `The tool port answers in Modbus RTU (${b} baud, ${f}, station 1), ${phrases(rest)}`],
    [/^Des octets arrivent mais illisibles \((.*?)\) : (.*)$/, (m, l, rest) => `Bytes arrive but unreadable (${l}): ${rest.includes("autre protocole") ? "another protocol on the tool port (general-purpose mode / programmed PC link), or another device on the line." : rest}`], [/^lecture DT : (\d+) \/ (\d+) mots$/, "reading DT: $1 / $2 words"],
  ];

  // ---- phrases replaced inside longer texts, longest first ----
  const keys = Object.keys(EN).map((k) => [norm(k), EN[k]]);
  const exact = new Map(keys);
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // whole texts only: too common to swap inside a sentence
  const EXACT_ONLY = new Set(["aucun", "aucune", "Application", "Cycle", "Station", "station", "classe", "zone",
                              "niveau", "dossier", "Dossier", "Module", "Modules", "Format", "Type", "Date", "Note"]);
  const phraseRe = new RegExp("(?<![\\w%-])(" + keys.map((k) => k[0]).filter((k) => k.length >= 4 && !EXACT_ONLY.has(k))
    .sort((a, b) => b.length - a.length).map(esc).join("|") + ")(?![\\w-])", "g");
  function phrases(s) {
    return s.replace(phraseRe, (m) => exact.get(m) ?? m);
  }

  const cache = new Map();
  function translateLine(line) {
    const m = line.match(/^(\s*)([\s\S]*?)(\s*)$/);
    const core = norm(m[2]);
    if (!core || !/[a-z]/i.test(core)) return line;
    let out = cache.get(core);
    if (out === undefined) {
      out = exact.get(core);
      if (out === undefined) {
        for (const [re, rep, final] of PATTERNS) {
          if (re.test(core)) {
            out = core.replace(re, rep);
            if (!final) out = phrases(out);
            break;
          }
        }
      }
      if (out === undefined) out = phrases(core);
      out = out.replace(/ ([:?;!])(?=\s|$)/g, "$1");        // French spacing before : ? ;
      if (cache.size > 5000) cache.clear();
      cache.set(core, out);
    }
    return m[1] + out + m[3];
  }

  // page text: one text, whatever its line breaks
  const tx = (text) => (lang === "en" && typeof text === "string" && text ? translateLine(text) : text);
  // dialogs: one text per paragraph / line
  function t(text) {
    if (lang !== "en" || typeof text !== "string" || !text) return text;
    return text.split("\n").map(translateLine).join("\n");
  }

  // ---- applying it to the page ----
  const ATTRS = ["title", "placeholder", "aria-label", "label"];
  const SKIP = new Set(["SCRIPT", "STYLE", "TEXTAREA"]);
  let lang = "fr";
  try { lang = localStorage.getItem("langue") === "en" ? "en" : "fr"; } catch { /* default */ }

  function doText(node) {
    if (!node.parentElement || SKIP.has(node.parentElement.tagName) || node.parentElement.closest("[data-no-i18n]")) return;
    if (node.data !== node.__out) node.__src = node.data;       // new text written by the page
    const out = tx(node.__src);
    node.__out = out;
    if (node.data !== out) node.data = out;
  }

  function doAttrs(e) {
    if (e.closest("[data-no-i18n]")) return;
    e.__src = e.__src || {};
    e.__out = e.__out || {};
    for (const a of ATTRS) {
      if (!e.hasAttribute(a)) continue;
      const v = e.getAttribute(a);
      if (v !== e.__out[a]) e.__src[a] = v;
      const out = tx(e.__src[a]);
      e.__out[a] = out;
      if (v !== out) e.setAttribute(a, out);
    }
  }

  function walk(root) {
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1 || SKIP.has(root.tagName)) return;
    doAttrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n;
    while ((n = w.nextNode())) n.nodeType === 3 ? doText(n) : doAttrs(n);
  }

  const observer = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === "characterData") doText(m.target);
      else if (m.type === "attributes") doAttrs(m.target);
      else m.addedNodes.forEach(walk);
    }
  });

  function apply() {
    document.documentElement.lang = lang;
    walk(document.body);
  }

  function setLang(l) {
    lang = l === "en" ? "en" : "fr";
    try { localStorage.setItem("langue", lang); } catch { /* not kept */ }
    apply();
  }

  // dialogs written by app.js
  for (const name of ["alert", "confirm", "prompt"]) {
    const orig = window[name].bind(window);
    window[name] = (msg, ...rest) => orig(t(String(msg ?? "")), ...rest);
  }

  document.addEventListener("DOMContentLoaded", () => {
    const sel = document.getElementById("langue");
    if (sel) {
      sel.value = lang;
      sel.addEventListener("change", () => setLang(sel.value));
    }
    apply();
    observer.observe(document.body, { subtree: true, childList: true, characterData: true,
                                      attributes: true, attributeFilter: ATTRS });
  });

  return { t, setLang, get lang() { return lang; } };
})();
