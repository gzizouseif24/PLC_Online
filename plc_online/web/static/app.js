"use strict";

const REFRESH_MS = 2000;
const $ = (id) => document.getElementById(id);
let brands = {};
let timer = null;
let busy = false;

async function api(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({ erreur: "Reponse illisible du serveur" }));
  if (!res.ok) throw Object.assign(new Error(data.erreur || "Erreur"), { status: res.status });
  return data;
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function setPill(state, text) {
  const p = $("link-pill");
  p.className = "pill " + { on: "pill-on", off: "pill-off", err: "pill-err" }[state];
  p.textContent = text;
}

function setMsg(text, isError) {
  const m = $("connexion-msg");
  m.textContent = text || "";
  m.className = "msg" + (isError ? " err" : "");
}

function renderSettings() {
  const key = $("marque").value;
  const brand = brands[key];
  const box = $("reglages");
  box.replaceChildren();
  for (const r of brand.reglages) {
    const label = el("label", "field");
    label.append(el("span", "", r.nom));
    const input = el("input");
    if (r.type === "port" || r.type === "texte") {
      input.type = "text";
      input.dataset.texte = "1";
      if (r.type === "port") { input.setAttribute("list", "ports"); loadPorts(); }
    } else {
      input.type = "number";
      input.min = "0";
    }
    input.name = r.cle;
    input.value = localStorageGet("reglage-" + key + "-" + r.cle) ?? r.defaut;
    label.append(input);
    box.append(label);
  }
  $("hint-s7").hidden = key !== "s7-300";
  $("hint-tsx").hidden = key !== "tsx";
  $("hint-wago").hidden = key !== "wago";
  $("hint-delta").hidden = key !== "delta";
  $("hint-panasonic").hidden = key !== "panasonic";
  $("hint-logix").hidden = key !== "logix";
  $("hint-mitsubishi").hidden = key !== "mitsubishi";
  $("pana-chercher").hidden = key !== "panasonic";
  $("delta-chercher").hidden = key !== "delta";
  $("fatek-chercher").hidden = key !== "fatek";
  $("omron-chercher").hidden = key !== "omron";
  $("hint-omron").hidden = key !== "omron";
  $("hint-s7200").hidden = key !== "s7-200";
  $("hint-s71200").hidden = key !== "s7-1200";
  $("hint-fatek").hidden = key !== "fatek";
  if (key === "wago") loadCards();
}

async function loadPorts() {
  try {
    const r = await api("GET", "/api/ports");
    $("ports").replaceChildren(...r.ports.map((p) => {
      const o = el("option");
      o.value = p.port;
      o.label = p.port + (p.description ? " — " + p.description : "");
      return o;
    }));
  } catch { /* no list: the port is typed */ }
}

// ---- brand of the connected PLC: what the page shows ----

let family = "s7";
let features = [];

function fxpFamily() {
  /** Brands whose program copy is read only (no restore button). */
  return family === "mitsubishi" || family === "panasonic" || family === "omron" || family === "s7200";
}

function readOnlyProgram() {
  /** Program copies without a restore button. */
  return fxpFamily() && family !== "s7200";
}

function applyBrand(key) {
  const b = brands[key] || {};
  family = b.famille || "s7";
  features = b.fonctions || [];
  for (const e of document.querySelectorAll("[data-fonction]")) e.hidden = !features.includes(e.dataset.fonction);
  fillZones(key);
  testState = {};
  chLog = [];
  const tsx = family === "tsx";
  const fxp = fxpFamily();
  $("prog-hint").textContent = family === "s7200"
    ? "Copie des blocs de l'automate (OB1 programme, DB1 donnees, SDB0 bloc systeme) tels qu'il les donne : a garder, comparer et recharger (STOP). Un projet .mwp se charge avec Micro/WIN. Decodage en instructions : en cours (banc)."
    : family === "omron"
    ? "Copie de la zone programme (FINS 0306, experimental), en lecture seule : a garder et a comparer. Rechargement : CX-Programmer."
    : family === "panasonic"
    ? "Copie des pas du programme (commande RP), en lecture seule : a garder et a comparer. Rechargement : FPWIN GR."
    : fxp
    ? "Copie de la memoire programme (parametres + programme), en lecture seule : a garder et a comparer. Environ 1 minute. Rechargement : GX Developer / GX Works."
    : tsx
    ? "Copie de l'application de l'automate (programme et configuration), comme le transfert automate -> PC de PL7."
    : "Copie de tous les blocs (OB, FB, FC, DB) et de la configuration materielle (SDB).";
  $("import-hint").textContent = fxp
    ? "Copie deja sur le PC : .zip de cette page ou .bin de l'outil en ligne de commande :"
    : tsx
    ? "Programme deja sur le PC : fichier PL7 .stx, copie .tsxbak (outil terminal) ou .zip de cette page :"
    : "Sauvegarde deja sur le PC (autre dossier, cle USB, terminal) ou projet STEP 7 V5 (dossier du .s7p, ou archive .zip) :";
  $("import-fichiers-texte").textContent = tsx ? "Importer un .stx, .tsxbak ou .zip" : fxp ? "Importer un .zip ou un .bin" : "Importer un .zip ou des blocs .bin";
  $("import-fichiers").accept = tsx ? ".stx,.tsxbak,.zip" : ".zip,.bin";
  $("btn-sauver").textContent = tsx || fxp ? "Sauvegarder le programme de l'automate" : "Sauvegarder le programme de la CPU";
  $("col-contenu").textContent = tsx ? "Contenu" : "Blocs";
  const pana = family === "panasonic";
  const logix = family === "logix";
  $("btn-stop").textContent = pana ? "Passer en PROG" : family === "omron" ? "Passer en PROGRAM" : "Passer en STOP";
  const mitsu = family === "mitsubishi";
  const dataLike = family === "delta" || pana || mitsu || family === "omron" || family === "s7200" || family === "fatek";        // .csv data copies of this tool
  $("watch-hint").textContent = logix
    ? "Nom du tag, comme dans Studio 5000 : Recipe_Speed, Recipe[3].Temp, Program:Main.Count. Ecriture : BOOL, entiers, REAL, STRING (pas les tags de securite)."
    : pana
    ? "DT100, WX0 / WY0 / WR10 (mots), X0, X1F, Y3, R901C (bits : mot decimal + bit hexa). Ecriture : DT, WY, WR, Y, R. Format dint pour les compteurs 32 bits."
    : family === "delta"
    ? "D100, M10, X17 et Y0 (en octal), T5 / C2 (valeur), S0. Ecriture : D, M, Y, T, C, S. Le format se change sur chaque ligne : real = flottant 32 bits sur D et D+1 (mot bas en premier), dint = entier 32 bits."
    : family === "s7200"
    ? "Bits : I0.0, Q0.1, M1.2, V100.3, SM0.5. Octets / mots / doubles : VB10, VW100, VD200 (format real), MB, IB, QB, SMB, SMW22. Analogique : AIW0, AQW0. Ecriture : Q, M, V, SM30+, AQ."
    : family === "fatek"
    ? "R100, D10, F0 (mots), RT2 / RC5 (valeur des temporisations / compteurs, RC200+ sur 32 bits), WX0 / WY8 (16 bits en mot), M5, X0, Y3, S0. Formats real et dint : 32 bits sur deux registres. Ecriture : R, D, F, RT, RC, WY, WM, M, Y, S."
    : family === "s71200"
    ? "E/I, A/Q, M, DB10.DBX2.1, DB10.DBW2, DB10.DBD4 (format real). DB globaux sans acces optimise. Pas de T / Z (IEC dans un DB). Ecriture : Q, M, DB."
    : family === "modicon"
    ? "%MW (registres 03), %IW (04), %M (bits 01), %I (02). Lecture seule."
    : family === "omron"
    ? "D100, W10, H5, A400, T5 / C2 (valeur), 0 ou CIO 0 (mot), 0.03 / W10.05 (bit). Ecriture : CIO, W, H, D, T, C, A448+ (en MONITOR ou PROGRAM)."
    : mitsu
    ? "D0..D511, D8000.., M0..M1023, M8000.., X27 et Y17 (en octal), T5 / C2 (valeur, C200..C255 sur 32 bits), S0. Ecriture : D, T, C, M, Y, S."
    : family === "wago"
    ? "IW0 (mot d'entree), QW0 (mot de sortie), I0 (bit d'entree), Q0 (bit de sortie). Ecriture : QW et Q. Format Pt100 pour le 750-461."
    : tsx
    ? "%MW, %MD, %KW, %KD, %SW, %M, %S (le % est facultatif). Ecriture : %MW et %MD. Le format se change sur chaque ligne."
    : "E/I, A/Q, M, DB10.DBW2, T5, Z2. Le format se change sur chaque ligne.";
  $("ajout-adresse").placeholder = logix ? "Recipe_Speed, Program:Main.Count" : pana ? "DT100, WX0, X0, Y0, R10" : family === "delta" ? "D100, M10, X0, Y0" : family === "omron" ? "D100, 0.03, W10, H5, A400" : family === "s7200" ? "VW100, I0.0, Q0.1, SMW22, AIW0" : family === "s71200" ? "I0.0, Q0.1, MW10, DB1.DBD0:real" : family === "fatek" ? "R100, D10:real, M5, X0, Y3, RC5" : family === "modicon" ? "%MW10, %IW0, %M5, %I2" : mitsu ? "D100, M8000, X27, Y0" : family === "wago" ? "IW0, QW0, I0, Q0" : tsx ? "%MW10, %MD4, %M5, %I1.0" : "MW10, E0.0, DB10.DBD4";
  $("titre-params").textContent = logix ? "Automate" : dataLike ? "Automate" : family === "wago" ? "Image process" : tsx ? "Automate" : "Parametres CPU";
  const head = $("table-rack").tHead.rows[0].cells;
  head[0].textContent = tsx || family === "wago" ? "Position" : dataLike ? "" : "Empl.";
  head[3].textContent = family === "wago" || dataLike || logix ? "Module" : tsx ? "Configure (PL7)" : "Configure (HW Config)";
  head[4].textContent = family === "wago" || dataLike ? "Valeurs" : logix ? "Statut" : "En place";
  $("data-hint").textContent = pana
    ? "Copie de tous les registres DT (recettes, compteurs, reglages), sans le programme. Environ 1 a 2 minutes a 9600 bauds."
    : family === "delta"
    ? "Copie de tous les registres D (recettes, compteurs, reglages), sans le programme."
    : family === "fatek"
    ? "Copie des registres de donnees R0..R3839 et D (recettes, compteurs, reglages), sans le programme ni les registres systeme."
    : family === "s7200"
    ? "Copie de toute la memoire V (VB0..fin, recettes, compteurs, reglages), sans le programme."
    : family === "omron"
    ? "Copie des zones D, H et W (recettes, compteurs, reglages), sans le programme. Restauration : passage en MONITOR si l'automate est en RUN."
    : mitsu
    ? "Copie des registres D0..D511 (zone lisible par le port de programmation), sans le programme."
    : "Copie de tous les mots internes %MW et des constantes %KW (recettes, compteurs, reglages), sans le programme.";
  $("data-import-texte").textContent = dataLike ? "Importer un .csv" : "Importer un .dat ou .csv";
  $("data-import-hint").textContent = dataLike ? "Fichier deja sur le PC (.csv de cet outil) :"
    : "Fichier deja sur le PC (transfert de donnees PL7 .dat, ou .csv) :";
  $("data-import").accept = dataLike ? ".csv" : ".dat,.csv";
  watch = loadWatch();
  for (const k of Object.keys(lastValues)) delete lastValues[k];
  diagLoaded = false;
  rackModules = null;
}

function localStorageGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function localStorageSet(key, value) {
  try { localStorage.setItem(key, value); } catch { /* private window: ignore */ }
}

function renderStatus(s) {
  $("etat-vide").hidden = true;
  lastStatus = s;
  $("modele").textContent = s.modele || s.marque;
  $("reference").textContent = s.reference || "";

  const mode = $("mode");
  mode.textContent = s.mode + (s.mode_a_confirmer && s.mode !== "?" ? " ?" : "");
  mode.title = s.mode_a_confirmer ? "Etat lu par la requete 4F, decodage a confirmer sur le banc" : "";
  mode.className = "mode" + (s.mode === "RUN" ? " run" : s.mode === "STOP" || s.mode === "PROG" ? " stop" : "");

  const alerts = $("alertes");
  alerts.replaceChildren(...s.alertes.map((a) => el("div", "alerte", a)));

  const leds = $("voyants");
  leds.replaceChildren(...s.voyants.map((v) => {
    const cls = ["voyant", v.allume && "on", v.clignote && "clignote", v.defaut && "defaut", v.nom === "STOP" && "stop"];
    const d = el("div", cls.filter(Boolean).join(" "));
    d.title = v.texte + (v.allume ? (v.clignote ? " (clignote)" : " (allume)") : " (eteint)");
    d.append(el("span", "led"), el("span", "nom", v.nom));
    if (v.texte !== v.nom) d.append(el("span", "texte", v.texte));
    return d;
  }));

  const dl = $("details");
  dl.replaceChildren(...s.details.flatMap(([k, v]) => [el("dt", "", k), el("dd", "", v)]));

  $("maj").textContent = "Mis a jour a " + new Date().toLocaleTimeString("fr-FR");
  const faults = s.alertes.length;
  if (s.occupe) {
    setPill("off", `${s.marque} — ${s.occupe}...`);
  } else {
    setPill(faults ? "err" : "on", `${s.marque} — ${s.mode}${faults ? " — " + faults + " alerte(s)" : ""}`);
  }
}

let currentTab = localStorageGet("onglet") || "etat-plein";

let lastStatus = null;

function setCpuMsg(text, isError) {
  const m = $("cpu-msg");
  m.textContent = text || "";
  m.className = "msg" + (isError ? " err" : "");
}

async function cpuAction(path, question, done) {
  if (!confirm(question)) return;
  for (const id of ["btn-run", "btn-stop", "btn-horloge", "btn-monitor"]) $(id).disabled = true;
  try {
    const r = await api("POST", path);
    setCpuMsg(done(r));
    setTimeout(refresh, 300);
  } catch (e) {
    setCpuMsg(e.message, true);
  } finally {
    for (const id of ["btn-run", "btn-stop", "btn-horloge", "btn-monitor"]) $(id).disabled = false;
  }
}

function showTab(id) {
  const tab = document.querySelector(`.tab[data-tab="${id}"]`);
  if (!$(id) || !tab || tab.hidden) id = "etat-plein";
  currentTab = id;
  localStorageSet("onglet", id);
  for (const t of document.querySelectorAll(".tab")) {
    const on = t.dataset.tab === id;
    t.classList.toggle("active", on);
    t.setAttribute("aria-selected", on);
  }
  for (const v of document.querySelectorAll(".vue")) v.hidden = v.id !== id;
  if (id === "vue-diag" && !diagLoaded) loadDiagnostic();
  if (id === "vue-watch") { renderRackVars(); startWatch(); } else stopWatch();
  if (id === "vue-prog") loadBackups();
  if (id === "vue-data") loadData();
  if (id === "vue-axes") startAxes(); else stopAxes();
  if (id === "vue-test") startTest(); else stopTest();
  if (id !== "vue-changements") stopChanges();
}

// ---- Changements: one range read again and again, changes logged ----

let chTimer = null, chBusy = false, chLast = null, chLog = [];

function fillZones(key) {
  const zones = (brands[key] || {}).zones || [];
  const sel = $("ch-zone");
  sel.replaceChildren(...zones.map((z) => { const o = el("option", "", z); o.value = z; return o; }));
}

function stopChanges() {
  if (chTimer) clearInterval(chTimer);
  chTimer = null;
  $("btn-ch").textContent = "Demarrer";
}

function toggleChanges(ev) {
  ev.preventDefault();
  if (chTimer) { stopChanges(); return; }
  chLast = null;
  $("btn-ch").textContent = "Arreter";
  readChanges();
  chTimer = setInterval(readChanges, 500);
}

async function readChanges() {
  if (chBusy) return;
  chBusy = true;
  try {
    const r = await api("POST", "/api/bloc", { zone: $("ch-zone").value, debut: Number($("ch-debut").value),
                                                nombre: Number($("ch-nombre").value) });
    const now = new Date().toLocaleTimeString("fr-FR");
    const changed = new Set();
    if (chLast && chLast.adresses.join() === r.adresses.join()) {
      r.valeurs.forEach((v, i) => {
        if (v !== chLast.valeurs[i]) {
          chLog.unshift({ heure: now, adresse: r.adresses[i], avant: chLast.valeurs[i], apres: v });
          changed.add(i);
        }
      });
      chLog = chLog.slice(0, 1000);
    }
    chLast = r;
    rows($("table-ch").tBodies[0], chLog.slice(0, 200), (c) => {
      const tr = el("tr");
      tr.append(cell(c.heure), cell(c.adresse, "mono"), cell(String(c.avant), "mono"), cell(String(c.apres), "mono"));
      return tr;
    }, "Aucun changement pour l'instant.", 4);
    $("ch-valeurs").replaceChildren(...r.adresses.map((a, i) => {
      const d = el("span", "es" + (changed.has(i) ? " flash" : ""), a + " = " + r.valeurs[i]);
      return d;
    }));
    $("ch-msg").textContent = "Lu a " + now;
    $("ch-msg").className = "msg";
  } catch (e) {
    $("ch-msg").textContent = e.message;
    $("ch-msg").className = "msg err";
    stopChanges();
  } finally {
    chBusy = false;
  }
}

function changesCsv() {
  const lines = ["heure;adresse;avant;apres", ...chLog.slice().reverse().map((c) => [c.heure, c.adresse, c.avant, c.apres].join(";"))];
  const a = el("a");
  a.href = URL.createObjectURL(new Blob([lines.join("\n") + "\n"], { type: "text/csv" }));
  a.download = "changements_" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-") + ".csv";
  a.click();
}

// ---- TSX: where are the %I kept? (3 read-only snapshots) ----

async function ioSearch(step) {
  const msg = $("es-msg");
  const buttons = ["btn-es-a", "btn-es-b", "btn-es-c"];
  if (step === "C" && !$("es-entree").value.trim()) {
    msg.textContent = "Indiquer l'entree basculee (ex. %I1.3) avant l'etape 3.";
    msg.className = "msg err";
    return;
  }
  for (const b of buttons) $(b).disabled = true;
  msg.className = "msg";
  try {
    await api("POST", "/api/tsx/chercher-es", { etape: step, positions: $("es-positions").value, entree: $("es-entree").value });
    let j;
    do {
      await new Promise((r) => setTimeout(r, 500));
      j = await api("GET", "/api/tache");
      msg.textContent = (j.nom || "") + " : " + (j.texte || "...");
    } while (!j.fini);
    if (j.erreur) throw new Error(j.erreur);
    const r = j.resultat;
    if (r.etape !== "C") {
      msg.textContent = `Etape ${r.etape} faite (${r.lectures} lectures, segments ${r.segments}). ` +
        (r.etape === "A" ? "Mettre l'entree a 1, puis etape 2." : "Remettre l'entree a 0, puis etape 3.");
      return;
    }
    msg.textContent = `Reponses qui suivent l'entree (0 -> 1 -> 0) : ${r.trouves.length}. Journal complet : ${r.fichier}`;
    $("es-resultat").replaceChildren(...r.trouves.map((f) => {
      const d = el("div", "chip");
      d.textContent = `${f.requete} : 0 = ${f.a0} / 1 = ${f.a1}`;
      return d;
    }));
  } catch (e) {
    msg.textContent = e.message;
    msg.className = "msg err";
  } finally {
    for (const b of buttons) $(b).disabled = false;
  }
}

// ---- Test E/S: each input seen at 1 then back at 0 ----

let testTimer = null, testBusy = false, testState = {};

function startTest() {
  stopTest();
  readTest();
  testTimer = setInterval(readTest, 200);
}

function stopTest() {
  if (testTimer) clearInterval(testTimer);
  testTimer = null;
}

async function readTest() {
  if (testBusy) return;
  testBusy = true;
  try {
    const r = await api("GET", "/api/entrees");
    $("test-cablage").textContent = r.cablage || "";
    $("test-notes").textContent = (r.notes || []).join(" ");
    let total = 0, done = 0;
    const missing = [];
    $("test-unites").replaceChildren(...r.unites.map((u) => {
      const box = el("div", "es-unite");
      box.append(el("h4", "", u.nom));
      const grid = el("div", "es-grille");
      for (const e of u.entrees) {
        let s = testState[e.adresse];
        if (!s) s = testState[e.adresse] = { stuck: e.valeur === 1, seen: e.valeur === 1, ok: false };
        if (e.valeur === 1) s.seen = true;
        else { if (s.seen) s.ok = true; s.stuck = false; }
        total += 1;
        if (s.ok) done += 1; else missing.push(e.adresse);
        grid.append(el("span", "es" + (e.valeur === 1 ? " on" : "") + (s.ok ? " ok" : "") + (s.stuck ? " stuck" : ""),
                       e.adresse));
      }
      box.append(grid);
      return box;
    }));
    $("test-compte").textContent = `${done} / ${total} entrees testees` + (missing.length && missing.length <= 24 ? " - pas vues : " + missing.join(", ") : "");
    $("test-msg").textContent = "";
  } catch (e) {
    $("test-msg").textContent = e.message;
    $("test-msg").className = "msg err";
    stopTest();
  } finally {
    testBusy = false;
  }
}

// ---- Allen-Bradley: Kinetix axes ----

let axesTimer = null;

function startAxes() {
  stopAxes();
  loadAxes();
  axesTimer = setInterval(loadAxes, 1000);
}

function stopAxes() {
  if (axesTimer) clearInterval(axesTimer);
  axesTimer = null;
}

let axesBusy = false;
async function loadAxes() {
  if (axesBusy) return;
  axesBusy = true;
  try {
    const r = await api("GET", "/api/axes");
    $("axes-msg").textContent = "";
    rows($("table-axes").tBodies[0], r.axes, (a) => {
      const tr = el("tr", a.ok ? "" : "ligne-defaut");
      const state = el("span", "badge " + (a.ok ? (a.inhibe ? "bad" : "ok") : "bad"), a.etat);
      const list = el("div");
      for (const t of a.defauts) list.append(el("div", "valeur erreur", t));
      for (const t of a.inhibitions) list.append(el("div", "sub", t));
      for (const t of a.alarmes) list.append(el("div", "sub", t));
      if (!list.childNodes.length) list.append(el("span", "sub", "—"));
      list.title = Object.entries(a.brut).map(([k, v]) => k + " = " + v).join("\n")
        + (a.non_lus.length ? "\n\nnon lus : " + a.non_lus.join(", ") : "");
      tr.append(cell(a.axe, "mono", "Axe"), cell(state, "", "Etat"), cell(list, "", "Defauts"),
                cell(a.bus || "—", "mono", "Bus CC"),
                cell([a.charge_moteur, a.charge_variateur].filter(Boolean).join(" / ") || "—", "mono", "Charge"),
                cell([a.position, a.vitesse].filter(Boolean).join(" / ") || "—", "mono", "Position"));
      return tr;
    }, "Aucun axe AXIS_CIP_DRIVE dans l'automate.", 6);
    rows($("table-axes-histo").tBodies[0], r.historique, (h) => {
      const tr = el("tr");
      tr.append(cell(h.heure, "mono", "Heure"), cell(h.axe, "mono", "Axe"),
                cell((h.actif ? "apparu : " : "disparu : ") + h.texte, h.actif ? "valeur erreur" : "sub", "Evenement"));
      return tr;
    }, "Aucun changement depuis l'ouverture de l'onglet.", 3);
    $("axes-maj").textContent = "Mis a jour a " + new Date().toLocaleTimeString("fr-FR");
  } catch (e) {
    $("axes-msg").textContent = e.message;
    $("axes-msg").className = "msg err";
  } finally {
    axesBusy = false;
  }
}

// ---- program: save, compare, restore ----

let jobTimer = null;

function setProgMsg(text, isError) {
  const m = $("prog-msg");
  m.textContent = text || "";
  m.className = "msg" + (isError ? " err" : "");
}

function showResult(cls, build, boxId = "prog-resultat") {
  const box = $(boxId);
  box.className = "resultat" + (cls ? " " + cls : "");
  box.replaceChildren();
  build(box);
  box.hidden = false;
  box.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function chips(items, cls) {
  const d = el("div", "chips");
  d.append(...items.map((t) => el("span", "chip" + (cls ? " " + cls : ""), t)));
  return d;
}

function setProgButtons(disabled, view = "vue-prog") {
  for (const b of document.querySelectorAll("#" + view + " button")) b.disabled = disabled;
}

// where a background operation shows its progress: Programme tab or Donnees tab
const PROG = { prefix: "", view: "vue-prog", msg: (t, e) => setProgMsg(t, e), reload: () => loadBackups() };
const DATA = { prefix: "data-", view: "vue-data", msg: (t, e) => setDataMsg(t, e), reload: () => loadData() };

// ---- empty error OBs (S7-300 bench test) ----

const ERROR_OBS = [[122, "erreur d'acces a la peripherie", true], [85, "erreur d'execution", true],
                   [86, "defaillance de rack / station DP", true], [82, "alarme de diagnostic", true],
                   [121, "erreur de programmation", false], [80, "erreur de temps (cycle)", false]];

function renderErrorObs() {
  $("ob-liste").replaceChildren(...ERROR_OBS.map(([n, text, on]) => {
    const label = el("label");
    const box = el("input");
    box.type = "checkbox";
    box.value = n;
    box.checked = on;
    label.append(box, el("span", "mono", "OB" + n), el("span", "", text));
    return label;
  }));
}

function loadErrorObs() {
  const obs = [...$("ob-liste").querySelectorAll("input:checked")].map((b) => Number(b.value));
  if (!obs.length) { setProgMsg("Cocher au moins un OB.", true); return; }
  if (!confirm(`Charger les OB vides ${obs.map((n) => "OB" + n).join(", ")} dans la CPU ?\n\n`
               + "Seuls ceux qui n'existent pas encore sont charges. La CPU ne s'arretera plus sur ces erreurs.")) return;
  runJob("/api/programme/ob-erreur", { ob: obs }, (r) => {
    const ok = !r.erreur;
    showResult(ok ? "ok" : "bad", (box) => {
      box.append(el("h4", "", ok ? (r.charges.length ? "OB charges : " + r.charges.join(", ") : "Rien a charger")
                                 : "Chargement arrete : " + r.erreur));
      if (r.deja.length) box.append(el("p", "hint", "Deja dans la CPU (non remplaces) : " + r.deja.join(", ")));
      if (ok && r.charges.length) box.append(el("p", "hint", "Passer la CPU de STOP a RUN si elle est arretee."));
    });
  });
}

function runJob(path, body, onDone, ctx = PROG) {
  ctx.msg("");
  setProgButtons(true, ctx.view);
  api("POST", path, body).then(() => {
    $(ctx.prefix + "tache").hidden = false;
    pollJob(onDone, ctx);
  }).catch((e) => {
    setProgButtons(false, ctx.view);
    ctx.msg(e.message, true);
  });
}

function pollJob(onDone, ctx = PROG) {
  clearTimeout(jobTimer);
  jobTimer = setTimeout(async () => {
    let j;
    try { j = await api("GET", "/api/tache"); } catch (e) { ctx.msg(e.message, true); setProgButtons(false, ctx.view); return; }
    $(ctx.prefix + "tache-nom").textContent = j.nom.charAt(0).toUpperCase() + j.nom.slice(1);
    $(ctx.prefix + "tache-texte").textContent = j.texte || "...";
    const bar = $(ctx.prefix + "tache-barre").parentElement;
    bar.classList.toggle("indet", !j.total);
    $(ctx.prefix + "tache-barre").style.width = j.total ? Math.round(100 * j.fait / j.total) + "%" : "";
    if (!j.fini) return pollJob(onDone, ctx);
    $(ctx.prefix + "tache").hidden = true;
    setProgButtons(false, ctx.view);
    if (j.erreur) ctx.msg(j.erreur, true);
    else onDone(j.resultat);
    ctx.reload();
  }, 400);
}

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}

// STEP 7 V5 project: only the block folders, the program names and the .s7p are needed
const PROJECT_FILE = /(^|\/)(ombstx\/offline|hrs)\/|\.s7p$/i;

async function importBackup(fileList) {
  const files = [...fileList].filter((f) => /\.(bin|zip|stx|tsxbak)$/i.test(f.name) || PROJECT_FILE.test(f.webkitRelativePath || ""));
  if (!files.length) {
    setProgMsg(family === "tsx" ? "Aucun fichier .stx, .tsxbak ou .zip dans la selection."
                                : "Aucun fichier .zip, .bin (OB1.bin, FC1.bin...) ou projet STEP 7 dans la selection.", true);
    return;
  }
  setProgMsg("Import de " + files.length + " fichier(s)...");
  try {
    const fichiers = await Promise.all(files.map(async (f) => ({
      nom: f.webkitRelativePath || f.name, contenu: toBase64(await f.arrayBuffer()) })));
    const r = await api("POST", "/api/programme/importer", { fichiers, note: $("sauver-note").value });
    $("sauver-note").value = "";
    if (r.projet) {
      setProgMsg("Projet STEP 7 " + r.projet + " importe : " +
        r.programmes.map((p) => p.programme + " (" + p.comptes + ")").join(", ") + ".");
    } else {
      setProgMsg("Sauvegarde importee : " + r.comptes + "." + (r.ignores.length ? " Ignores : " + r.ignores.join(", ") : ""));
    }
    loadBackups();
  } catch (e) {
    setProgMsg(e.message, true);
  }
}

async function loadBackups() {
  try {
    const r = await api("GET", "/api/programme/sauvegardes");
    $("prog-dossier").textContent = "Dossier : " + r.dossier;
    rows($("table-sauvegardes").tBodies[0], r.sauvegardes, (b) => {
      const tr = el("tr");
      const actions = el("div", "row-actions");
      for (const [text, fn] of [["Comparer", () => compareBackup(b)],
                                ...(family === "s7" && r.sauvegardes.length > 1 ? [["Comparer a une copie", () => compareWithCopy(b, r.sauvegardes)]] : []),
                                ...(readOnlyProgram() ? [] : [["Restaurer", () => (family === "tsx" || family === "s7200" ? planRestoreTsx(b) : planRestore(b, false))]]),
                                [family === "tsx" || fxpFamily() ? "Details" : "Blocs", () => showBlocks(b)]]) {
        const btn = el("button", "btn small", text);
        btn.type = "button";
        btn.addEventListener("click", fn);
        actions.append(btn);
      }
      const dl = el("a", "btn small", "Telecharger");
      dl.href = "/api/programme/telecharger?id=" + encodeURIComponent(b.id);
      dl.title = "Copie au format .zip (cle USB, e-mail...)";
      actions.append(dl);
      actions.append(deleteButton(b, "/api/programme/supprimer", setProgMsg, loadBackups));
      const cpu = el("div");
      cpu.append(el("span", "", b.modele || "—"), el("span", "sub mono", b.cpu));
      tr.append(cell(b.date, "mono", "Date"), cell(b.note || "—", "", "Note"), cell(cpu, "", "CPU"),
                cell(String(b.resume || b.blocs), "mono", family === "tsx" ? "Contenu" : "Blocs"), cell(actions, "", ""));
      return tr;
    }, "Aucune sauvegarde : cliquez sur Sauvegarder le programme.", 5);
  } catch (e) {
    setProgMsg(e.message, true);
  }
}

function saveProgram(ev) {
  ev.preventDefault();
  runJob("/api/programme/sauvegarder", { note: $("sauver-note").value }, (r) => {
    $("sauver-note").value = "";
    showResult("ok", (box) => {
      box.append(el("h4", "", "Programme sauvegarde"), el("p", "", r.comptes + "."));
    });
  });
}

function compareWithCopy(b, all) {
  const others = all.filter((x) => x.id !== b.id);
  const list = others.map((x, i) => `${i + 1}. ${x.date}${x.note ? " — " + x.note : ""}`).join("\n");
  const pick = prompt(`Comparer la sauvegarde du ${b.date} a quelle copie ? (numero)\n\n${list}`, "1");
  const other = others[Number(pick) - 1];
  if (!other) return;
  api("POST", "/api/programme/comparer-copies", { id: b.id, autre: other.id }).then((r) => {
    showResult(r.identique ? "ok" : "bad", (box) => {
      box.append(el("h4", "", r.identique ? `Copies identiques (${b.date} et ${other.date})`
                                           : `${r.differences.length} bloc(s) different(s) entre ${b.date} et ${other.date}`));
      if (!r.identique) {
        const ul = el("ul");
        ul.append(...r.differences.map((d) => {
          const li = el("li");
          li.append(el("b", "mono", d.bloc + " " + d.verdict), document.createTextNode(d.detail ? "  " + d.detail : ""));
          return li;
        }));
        box.append(ul);
      }
      if (r.valeurs_db.length) {
        box.append(el("p", "hint", "Valeurs actuelles differentes (pas un changement de programme) :"), chips(r.valeurs_db));
      }
    });
  }).catch((e) => showResult("bad", (box) => box.append(el("h4", "", e.message))));
}

function compareBackup(b) {
  runJob("/api/programme/comparer", { id: b.id }, (r) => {
    showResult(r.identique ? "ok" : "bad", (box) => {
      box.append(el("h4", "", r.identique ? "Programme identique a la sauvegarde du " + b.date
                                           : family === "tsx" ? "Programme different de la sauvegarde du " + b.date
                                           : r.differences.length + " bloc(s) different(s) de la sauvegarde du " + b.date));
      if (!r.identique) {
        const ul = el("ul");
        ul.append(...r.differences.map((d) => {
          const li = el("li");
          li.append(el("b", "mono", d.bloc + " " + d.verdict), document.createTextNode(d.detail ? "  " + d.detail : ""));
          return li;
        }));
        box.append(ul);
      }
      if (r.valeurs_db.length) {
        box.append(el("p", "hint", "Valeurs actuelles differentes (normal en marche, pas un changement de programme) :"),
                   chips(r.valeurs_db));
      }
    });
  });
}

async function showBlocks(b) {
  try {
    const r = await api("GET", "/api/programme/blocs?id=" + encodeURIComponent(b.id));
    showResult("", (box) => {
      if (family === "tsx" || fxpFamily()) {
        box.append(el("h4", "", "Sauvegarde du " + b.date + (b.note ? " — " + b.note : "")));
        const dl = el("dl", "details");
        dl.append(...r.blocs.flatMap((x) => [el("dt", "", x.bloc), el("dd", "", x.taille)]));
        box.append(dl);
        if (r.stl) {
          box.append(el("h4", "", "Programme en STL (decode par l'outil)"));
          box.append(el("p", "hint", `${r.stl.sur} instructions sures, ${r.stl.doute} deduites (marquees ?), ${r.stl.inconnu} groupes d'octets inconnus (??).`));
          box.append(el("pre", "stl", r.stl.texte));
          const save = el("button", "btn small", "Telecharger .awl");
          save.type = "button";
          save.addEventListener("click", () => {
            const a = el("a");
            a.href = URL.createObjectURL(new Blob([r.stl.texte.replace(/\n/g, "\r\n")], { type: "text/plain" }));
            a.download = "programme_" + b.id + ".awl";
            a.click();
          });
          box.append(save);
        }
        return;
      }
      box.append(el("h4", "", "Blocs de la sauvegarde du " + b.date + (b.note ? " — " + b.note : "")));
      const wrap = el("div", "table-wrap");
      const t = el("table", "table");
      const head = el("thead");
      const hr = el("tr");
      hr.append(...["Bloc", "Taille", "Date", "Somme"].map((h) => el("th", "", h)));
      head.append(hr);
      const body = el("tbody");
      body.append(...r.blocs.map((x) => {
        const tr = el("tr");
        tr.append(cell(x.bloc, "mono", "Bloc"), cell(x.taille + " octets", "mono", "Taille"),
                  cell(x.date || "—", "mono", "Date"), cell(x.somme || "—", "mono", "Somme"));
        return tr;
      }));
      t.append(head, body);
      wrap.append(t);
      box.append(wrap);
      const c = r.config;
      if (c && (c.modules.length || c.parametres_cpu.length)) {
        box.append(el("h4", "", "Configuration materielle de la copie" + (c.date ? " (compilee le " + c.date + ")" : "")));
        if (c.erreur) box.append(el("p", "msg err", c.erreur));
        const w2 = el("div", "table-wrap");
        const t2 = el("table", "table");
        const h2 = el("thead");
        const r2 = el("tr");
        r2.append(...["Empl.", "Type", "Adresse", "Module"].map((h) => el("th", "", h)));
        h2.append(r2);
        const b2 = el("tbody");
        b2.append(...c.modules.map((m) => {
          const tr = el("tr");
          tr.append(cell(String(m.emplacement), "mono"), cell(m.type), cell(m.adresse, "mono"), cell(m.nom));
          return tr;
        }));
        t2.append(h2, b2);
        w2.append(t2);
        box.append(w2);
        if (c.parametres_cpu.length) {
          const dl = el("dl", "details");
          dl.append(...c.parametres_cpu.flatMap(([k, v]) => [el("dt", "", k), el("dd", "", v)]));
          box.append(dl);
        }
      }
    });
  } catch (e) {
    setProgMsg(e.message, true);
  }
}

async function planRestore(b, withDb, deleteExtra = false) {
  let plan;
  try {
    plan = await api("POST", "/api/programme/plan", { id: b.id, avec_db: withDb });
  } catch (e) {
    setProgMsg(e.message, true);
    return;
  }
  showResult("", (box) => {
    box.append(el("h4", "", "Restaurer la sauvegarde du " + b.date + (b.note ? " — " + b.note : "")));
    box.append(el("p", "", `Blocs a charger dans la CPU (${plan.charger.length}) :`), chips(plan.charger));
    if (plan.en_trop.length) {
      box.append(el("p", "", "Dans la CPU mais pas dans la sauvegarde :"), chips(plan.en_trop, "warn"));
    }
    const db = el("label", "check");
    const dbBox = el("input");
    dbBox.type = "checkbox";
    dbBox.checked = withDb;
    db.append(dbBox, el("span", "", "Charger aussi les DB (remplace les valeurs actuelles de la machine : compteurs, recettes...)"));
    dbBox.addEventListener("change", () => planRestore(b, dbBox.checked, delBox.checked));
    const del = el("label", "check");
    const delBox = el("input");
    delBox.type = "checkbox";
    delBox.checked = deleteExtra;
    delBox.disabled = !plan.en_trop.length;
    del.append(delBox, el("span", "", "Supprimer de la CPU les blocs absents de la sauvegarde"));
    box.append(db, del);
    box.append(el("p", "hint", "La configuration materielle (SDB) n'est pas modifiee."));
    if (plan.run) box.append(el("p", "avert", "La CPU est en RUN : elle sera mise en STOP pendant le chargement."));
    const go = el("button", "btn btn-danger", "Lancer la restauration");
    go.type = "button";
    go.disabled = !plan.charger.length;
    go.addEventListener("click", () => {
      const lines = [`${plan.charger.length} bloc(s) vont etre charges dans la CPU.`];
      if (plan.run) lines.push("La CPU va passer en STOP : la machine s'arrete.");
      if (dbBox.checked) lines.push("Les DB seront remplacees par celles de la sauvegarde.");
      if (delBox.checked && plan.en_trop.length) lines.push("Blocs supprimes : " + plan.en_trop.join(" "));
      if (!confirm(lines.join("\n") + "\n\nMachine en securite ?")) return;
      runJob("/api/programme/restaurer", { id: b.id, avec_db: dbBox.checked, supprimer_en_trop: delBox.checked },
             (r) => restoreDone(b, r));
    });
    box.append(go);
  });
}

async function planRestoreTsx(b) {
  let plan;
  try {
    plan = await api("POST", "/api/programme/plan", { id: b.id });
  } catch (e) {
    setProgMsg(e.message, true);
    return;
  }
  showResult("", (box) => {
    box.append(el("h4", "", "Restaurer la sauvegarde du " + b.date + (b.note ? " — " + b.note : "")));
    box.append(el("p", "", "A charger dans l'automate : "), chips(plan.charger));
    if (plan.cible) box.append(el("p", "", "Application faite pour : " + plan.cible + "   —   automate connecte : " + plan.automate));
    if (plan.autre_automate) {
      box.append(el("p", "avert", "ATTENTION : l'application a ete faite pour un " + plan.cible +
                    ", l'automate connecte est un " + plan.automate + ". L'automate peut la refuser."));
    }
    box.append(el("p", "hint", "Le programme actuel de l'automate est d'abord copie dans la liste (note \"avant restauration\"). " +
                  "L'automate passe en STOP, l'application est chargee puis relue pour verification."));
    for (const a of plan.avert || []) box.append(el("p", "avert", a));
    if (plan.vide) box.append(el("p", "avert", "L'automate est vide (pas d'application) : rien a copier avant, l'application sera chargee directement."));
    if (plan.run) box.append(el("p", "avert", "L'automate est en RUN : il sera mis en STOP, la machine s'arrete."));
    const go = el("button", "btn btn-danger", "Lancer la restauration");
    go.type = "button";
    go.addEventListener("click", () => {
      const lines = ["L'application va remplacer le programme de l'automate.", "L'automate passe en STOP : la machine s'arrete."];
      if (plan.autre_automate) lines.push("Automate different de celui de l'application (" + plan.cible + ").");
      if (!confirm(lines.join("\n") + "\n\nMachine en securite ?")) return;
      runJob("/api/programme/restaurer", { id: b.id }, (r) => restoreDone(b, r));
    });
    box.append(go);
  });
}

function restoreDone(b, r) {
  const ok = !r.erreur && !r.differences.length;
  showResult(ok ? "ok" : "bad", (box) => {
    if (r.erreur) {
      box.append(el("h4", "", "Restauration arretee : " + r.erreur));
      box.append(el("p", "", "Blocs charges avant l'erreur : " + (r.charges.join(" ") || "aucun")));
      box.append(el("p", "avert", family === "tsx"
        ? "L'automate reste en STOP. Le programme d'avant est dans la liste (note \"avant restauration\")."
        : "La CPU reste en STOP. Relancer la restauration complete avant de redemarrer."));
      return;
    }
    box.append(el("h4", "", ok ? "Restauration terminee : programme identique a la sauvegarde"
                               : "Restauration terminee, mais la relecture differe"));
    box.append(el("p", "", "Blocs charges : "), chips(r.charges));
    if (r.supprimes.length) box.append(el("p", "", "Blocs supprimes : "), chips(r.supprimes, "warn"));
    if (r.differences.length) box.append(el("p", "avert", "Differences : " + r.differences.join(", ")));
    if (r.sauvegarde_avant) box.append(el("p", "hint", "Le programme d'avant est garde dans la liste (note \"avant restauration\")."));
    box.append(el("p", "", family === "tsx" ? "L'automate est en STOP." : "La CPU est en STOP."));
    const start = el("button", "btn btn-primary", family === "tsx" ? "Redemarrer l'automate (RUN)" : "Redemarrer la CPU (RUN)");
    start.type = "button";
    start.addEventListener("click", async () => {
      if (!confirm((family === "tsx" ? "Redemarrer l'automate ?" : "Redemarrer la CPU ?") + " La machine repart.\n\nMachine en securite ?")) return;
      try {
        await api("POST", "/api/cpu/demarrer");
        start.disabled = true;
        start.textContent = "Demarrage demande — verifier le voyant RUN";
        refresh();
      } catch (e) { setProgMsg(e.message, true); }
    });
    box.append(start);
  });
}

// ---- data (TSX %MW / %KW) ----

function setDataMsg(text, isError) {
  const m = $("data-msg");
  m.textContent = text || "";
  m.className = "msg" + (isError ? " err" : "");
}

async function loadData() {
  try {
    const r = await api("GET", "/api/donnees/sauvegardes");
    $("data-dossier").textContent = "Dossier : " + r.dossier;
    rows($("table-donnees").tBodies[0], r.sauvegardes, (b) => {
      const tr = el("tr");
      const actions = el("div", "row-actions");
      const btn = el("button", "btn small", "Restaurer");
      btn.type = "button";
      btn.addEventListener("click", () => planData(b));
      const dl = el("a", "btn small", "Telecharger");
      dl.href = "/api/donnees/telecharger?id=" + encodeURIComponent(b.id);
      actions.append(btn, dl, deleteButton(b, "/api/donnees/supprimer", setDataMsg, loadData));
      tr.append(cell(b.date, "mono", "Date"), cell(b.note || "—", "", "Note"), cell(b.modele || "—", "", "Automate"),
                cell(b.resume || "", "mono", "Contenu"), cell(actions, "", ""));
      return tr;
    }, "Aucune copie des donnees : cliquez sur Sauvegarder les donnees de l'automate.", 5);
  } catch (e) {
    setDataMsg(e.message, true);
  }
}

function deleteButton(b, path, msg, reload) {
  const btn = el("button", "btn small btn-suppr", "Supprimer");
  btn.type = "button";
  btn.title = "Supprimer cette copie du PC (l'automate n'est pas touche)";
  btn.addEventListener("click", async () => {
    if (!confirm(`Supprimer du PC la copie du ${b.date}${b.note ? " (" + b.note + ")" : ""} ?\n\nCette copie sera perdue (l'automate n'est pas touche).`)) return;
    try {
      await api("POST", path, { id: b.id });
      msg("Copie du " + b.date + " supprimee.");
      reload();
    } catch (e) {
      msg(e.message, true);
    }
  });
  return btn;
}

function saveData(ev) {
  ev.preventDefault();
  runJob("/api/donnees/sauvegarder", { note: $("data-note").value }, (r) => {
    $("data-note").value = "";
    showResult("ok", (box) => box.append(el("h4", "", "Donnees sauvegardees : " + r.comptes + ".")), "data-resultat");
  }, DATA);
}

async function planData(b) {
  const zn = family === "omron" ? "mots" : family === "s7200" ? "VB" : family === "fatek" ? "R / D" : family === "delta" || family === "mitsubishi" ? "D" : family === "panasonic" ? "DT" : "%MW";
  setDataMsg(`Lecture des ${zn} de l'automate...`);
  let plan;
  try {
    plan = await api("POST", "/api/donnees/plan", { id: b.id });
    setDataMsg("");
  } catch (e) {
    setDataMsg(e.message, true);
    return;
  }
  showResult("", (box) => {
    box.append(el("h4", "", "Restaurer les donnees du " + b.date + (b.note ? " — " + b.note : "")));
    if (plan.automate_fichier && plan.automate_fichier !== plan.automate) {
      box.append(el("p", "avert", "Copie prise sur " + plan.automate_fichier + ", automate connecte : " + plan.automate + "."));
    }
    if (!plan.differents) {
      box.append(el("p", "", `Rien a restaurer : les ${plan.mots - plan.hors_zone} ${zn} de l'automate sont deja identiques a la copie.`));
      return;
    }
    box.append(el("p", "", `${plan.differents} ${zn} differents de la copie (sur ${plan.mots}). Seuls ceux-la seront ecrits :`));
    const wrap = el("div", "table-wrap");
    const t = el("table", "table");
    const head = el("thead");
    const hr = el("tr");
    hr.append(...["Adresse", "Automate", "Copie"].map((h) => el("th", "", h)));
    head.append(hr);
    const body = el("tbody");
    body.append(...plan.exemples.map((x) => {
      const tr = el("tr");
      tr.append(cell(x.adresse, "mono", "Adresse"), cell(String(x.automate), "mono", "Automate"), cell(String(x.fichier), "mono", "Copie"));
      return tr;
    }));
    t.append(head, body);
    wrap.append(t);
    box.append(wrap);
    if (plan.differents > plan.exemples.length) box.append(el("p", "hint", `... et ${plan.differents - plan.exemples.length} autres.`));
    if (plan.hors_zone) box.append(el("p", "avert", `${plan.hors_zone} ${zn} de la copie n'existent pas dans l'automate (il a ${plan.zone_automate} ${zn}) : ignores.`));
    if (plan.kw_ignores) box.append(el("p", "hint", `${plan.kw_ignores} %KW de la copie non ecrits (constantes : restauration pas encore validee).`));
    if (plan.run) box.append(el("p", "avert", "L'automate est en RUN : le programme peut reecrire certains mots aussitot. Mieux vaut le mettre en STOP avant."));
    const go = el("button", "btn btn-danger", `Ecrire ces ${plan.differents} ${zn}`);
    go.type = "button";
    go.addEventListener("click", () => {
      if (!confirm(`Ecrire ${plan.differents} ${zn} dans l'automate ?\n\nMachine en securite ?`)) return;
      runJob("/api/donnees/restaurer", { id: b.id }, (r) => {
        const ok = !r.nb_differents_apres;
        showResult(ok ? "ok" : "bad", (rbox) => {
          rbox.append(el("h4", "", ok ? `Restauration terminee : ${r.ecrits} ${zn} ecrits et verifies.`
                                      : `${r.nb_differents_apres} ${zn} differents apres ecriture (reecrits par le programme ?)`));
          if (!ok) rbox.append(chips(r.differents_apres, "warn"));
        }, "data-resultat");
      }, DATA);
    });
    box.append(go);
  }, "data-resultat");
}

async function importData(fileList) {
  const files = [...fileList].filter((f) => (["delta", "panasonic", "mitsubishi", "omron", "s7200", "fatek"].includes(family) ? /\.csv$/i : /\.(dat|csv)$/i).test(f.name));
  if (!files.length) {
    setDataMsg("Aucun fichier .dat ou .csv dans la selection.", true);
    return;
  }
  try {
    const fichiers = await Promise.all(files.map(async (f) => ({ nom: f.name, contenu: toBase64(await f.arrayBuffer()) })));
    const r = await api("POST", "/api/donnees/importer", { fichiers, note: $("data-note").value });
    $("data-note").value = "";
    setDataMsg("Donnees importees : " + r.comptes + ".");
    loadData();
  } catch (e) {
    setDataMsg(e.message, true);
  }
}

// ---- watch table ----

let WATCH_MS = Number(localStorageGet("periode-surveillance")) || 1000;   // the user picks 250 ms .. 2 s
let watch = loadWatch();          // [{adresse, libelle}]
let watchTimer = null;
let watchBusy = false;
let monitoring = localStorageGet("visualiser") === "1";      // off by default, like TIA Portal
const lastValues = {};

const FORMAT_NAMES = { dec: "DEC", ud: "DEC non signe", hex: "HEX", bin: "BIN", real: "REAL", char: "CHAR",
                       s5time: "S5TIME", bcd: "BCD", pt100: "Pt100 (°C)", dint: "DINT (32 bits)" };

function formatsFor(adresse) {
  /** Formats that fit the size of the address ([] for a bit: always 0 / 1). */
  const a = adresse.toUpperCase();
  if (family === "logix") return [];
  if (family === "wago") return /^[IQ]W\d+$/.test(a) ? ["dec", "pt100", "ud", "hex", "bin"] : [];
  if (family === "delta") return /^D\d+$/.test(a) ? ["dec", "ud", "hex", "bin", "real", "dint"]
    : /^[TC]\d+$/.test(a) ? ["dec", "ud", "hex", "bin"] : [];
  if (family === "mitsubishi") return /^[DTC]\d+$/.test(a) ? ["dec", "ud", "hex", "bin"] : [];
  if (family === "omron") return /\./.test(a) ? [] : ["dec", "ud", "hex", "bin"];
  if (family === "s7200") return /^(SM|[IQMV])D\d+$/.test(a) ? ["dec", "ud", "hex", "bin", "real"]
    : /^(SM|AI|AQ|[IQMV])[BW]\d+$/.test(a) ? ["dec", "ud", "hex", "bin"] : [];
  if (family === "fatek") return /^(R|D|F|RT|RC)\d+$/.test(a) ? ["dec", "ud", "hex", "bin", "dint", "real"]
    : /^W[XYMSTC]\d+$/.test(a) ? ["dec", "ud", "hex", "bin"] : [];
  if (family === "modicon") return /^%?[MI]W\d+$/.test(a) ? ["dec", "ud", "hex", "bin"] : [];
  if (family === "panasonic") return /^DT\d+$/.test(a) ? ["dec", "ud", "hex", "bin", "dint"]
    : /^W[XYR]\d+$/.test(a) ? ["dec", "ud", "hex", "bin"] : [];
  if (family === "tsx") {
    const z = a.replace(/^%/, "").replace(/\d+$/, "");
    if (/^[IQ]W\d+\.\d+$/.test(a.replace(/^%/, ""))) return ["dec", "ud", "hex", "bin"];
    if (z === "MD" || z === "KD") return ["dec", "ud", "hex", "bin", "real"];
    if (["MW", "KW", "SW"].includes(z)) return ["dec", "ud", "hex", "bin", "char"];
    return [];
  }
  if (/^[TZC]\d+$/.test(a)) return a[0] === "T" ? ["s5time", "hex", "dec"] : ["bcd", "hex", "dec"];
  if (/\.\d$/.test(a) && !/DB[BWD]\d+$/.test(a)) return [];
  if (/^([EIAQM]D|DB\d+\.DBD)/.test(a)) return ["dec", "ud", "hex", "bin", "real", "char"];
  if (/^([EIAQM]B|DB\d+\.DBB)/.test(a)) return ["dec", "hex", "bin", "char"];      // a byte has no sign
  return ["dec", "ud", "hex", "bin", "char"];
}

function fullAddress(w) {
  return w.adresse + (w.format ? ":" + w.format : "");
}

function splitAddress(text) {
  if (family === "logix") return { adresse: text.trim(), format: "" };     // Program:Main.Tag has a colon
  const [adresse, format = ""] = text.trim().split(":");
  const formats = formatsFor(adresse);
  const f = format.toLowerCase();
  return { adresse, format: formats.includes(f) ? f : (formats[0] || "") };
}

// one watch table per family: S7 and TSX addresses do not mix
const watchKey = () => (family === "s7" ? "table-surveillance" : "table-surveillance-" + family);

function loadWatch() {
  try {
    const rows = JSON.parse(localStorageGet(watchKey())) || [];
    return rows.map((w) => ({ ...splitAddress(w.format ? w.adresse + ":" + w.format : w.adresse), libelle: w.libelle || "" }));
  } catch { return []; }
}
function saveWatch() {
  localStorageSet(watchKey(), JSON.stringify(watch));
}

function setWatchMsg(text, isError) {
  const m = $("watch-msg");
  m.textContent = text || "";
  m.className = "msg" + (isError ? " err" : "");
}

function renderWatchRows() {
  const tbody = $("table-watch").tBodies[0];
  if (!watch.length) {
    const tr = el("tr");
    const td = cell("Ajoutez une adresse (ex. MW10) ou importez une table.", "empty");
    td.colSpan = 6;
    tr.append(td);
    tbody.replaceChildren(tr);
    return;
  }
  tbody.replaceChildren(...watch.map((w, i) => {
    const tr = el("tr");
    tr.dataset.adresse = fullAddress(w);
    const label = el("input", "libelle");
    label.value = w.libelle || "";
    label.placeholder = "libelle";
    label.addEventListener("change", () => { w.libelle = label.value; saveWatch(); });
    const value = el("span", "valeur", (monitoring && lastValues[fullAddress(w)]) || "—");
    const formats = formatsFor(w.adresse);
    let fmt;
    if (formats.length) {
      fmt = el("select", "format");
      fmt.title = "Format d'affichage";
      for (const f of formats) {
        const o = el("option", "", FORMAT_NAMES[f]);
        o.value = f;
        fmt.append(o);
      }
      fmt.value = w.format;
      fmt.addEventListener("change", () => {
        w.format = fmt.value;
        saveWatch();
        renderWatchRows();
        readWatch();
      });
    } else {
      fmt = el("span", "sub", family === "logix" ? "—" : "BOOL");
    }
    const input = el("input", "nouvelle");
    input.placeholder = "—";
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") writeValues(); });
    const del = el("button", "icon-btn", "×");
    del.type = "button";
    del.title = "Retirer " + w.adresse;
    del.addEventListener("click", () => { watch.splice(i, 1); saveWatch(); renderWatchRows(); });
    tr.append(cell(w.adresse, "mono", "Adresse"), cell(label, "", "Libelle"), cell(fmt, "", "Format"), cell(value, "", "Valeur"),
              cell(input, "", "Nouvelle"), cell(del, "", ""));
    return tr;
  }));
}

function renderWatchValues(r) {
  for (const tr of $("table-watch").tBodies[0].rows) {
    const a = tr.dataset.adresse;
    if (!a) continue;
    const span = tr.querySelector(".valeur");
    if (a in r.erreurs) {
      span.textContent = r.erreurs[a];
      span.className = "valeur erreur";
    } else if (a in r.valeurs) {
      const v = r.valeurs[a];
      const changed = a in lastValues && lastValues[a] !== v;
      span.textContent = v;
      span.className = "valeur" + (v === "1" ? " bit1" : "");
      if (changed) {
        void span.offsetWidth;
        span.classList.add("changed");
        const w = watch.find((x) => fullAddress(x) === a);
        watchLog.unshift({ heure: new Date().toLocaleTimeString("fr-FR"), adresse: a, libelle: w ? w.libelle || "" : "",
                           avant: lastValues[a], apres: v });
        watchLog = watchLog.slice(0, 1000);
        renderWatchLog();
      }
      lastValues[a] = v;
    }
  }
  $("watch-maj").textContent = "Lu a " + new Date().toLocaleTimeString("fr-FR");
}

async function readWatch() {
  if (watchBusy || !watch.length) return;
  watchBusy = true;
  try {
    renderWatchValues(await api("POST", "/api/valeurs", { adresses: watch.map(fullAddress) }));
  } catch (e) {
    setWatchMsg(e.message, true);
    if (e.status === 409 || e.status === 502) { stopWatch(); stopPolling(); setConnected(false); }
  } finally {
    watchBusy = false;
  }
}

function setMonitoring(on) {
  monitoring = on;
  localStorageSet("visualiser", on ? "1" : "0");
  $("btn-visu").setAttribute("aria-pressed", String(on));
  $("visu-texte").textContent = on ? "Visualisation en cours" : "Visualiser";
  $("table-watch").classList.toggle("off", !on);
  if (!on) $("watch-maj").textContent = "Visualisation arretee : cliquer sur les lunettes pour voir les valeurs en direct.";
  if (!$("vue-watch").hidden) startWatch();
}

function setWatchPeriod(ms) {
  WATCH_MS = ms;
  localStorageSet("periode-surveillance", String(ms));
  if (watchTimer) startWatch();
}

function startWatch() {
  stopWatch();
  renderWatchRows();
  if (!monitoring) return;
  readWatch();
  watchTimer = setInterval(readWatch, WATCH_MS);
}
function stopWatch() {
  if (watchTimer) clearInterval(watchTimer);
  watchTimer = null;
}

function addWatch(text, libelle) {
  if (!text.trim()) return false;
  const row = splitAddress(text);
  if (watch.some((w) => fullAddress(w).toUpperCase() === fullAddress(row).toUpperCase())) {
    setWatchMsg(row.adresse + " est deja dans la table.", true);
    return false;
  }
  watch.push({ ...row, libelle: (libelle || "").trim() });
  return true;
}

// ---- journal of the watch table: every change, with the time (intermittent faults) ----

let watchLog = [];

function renderWatchLog() {
  $("watch-journal-compte").textContent = watchLog.length ? `(${watchLog.length})` : "";
  rows($("table-watch-journal").tBodies[0], watchLog.slice(0, 200), (c) => {
    const tr = el("tr");
    tr.append(cell(c.heure), cell(c.adresse, "mono"), cell(c.libelle), cell(String(c.avant), "mono"), cell(String(c.apres), "mono"));
    return tr;
  }, "Aucun changement depuis l'ouverture de la table.", 5);
}

function watchLogCsv() {
  const lines = ["heure;adresse;libelle;avant;apres",
                 ...watchLog.slice().reverse().map((c) => [c.heure, c.adresse, c.libelle, c.avant, c.apres].join(";"))];
  const a = el("a");
  a.href = URL.createObjectURL(new Blob([lines.join("\n") + "\n"], { type: "text/csv" }));
  a.download = "journal_surveillance_" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-") + ".csv";
  a.click();
}

// ---- hold: write the same values again and again until stopped (like "modify permanently") ----

let holdTimer = null, holdItems = null, holdBefore = null;

function stopHold(askRestore) {
  if (holdTimer) clearInterval(holdTimer);
  holdTimer = null;
  $("watch-maintien").hidden = true;
  const before = holdBefore, items = holdItems;
  holdItems = holdBefore = null;
  if (!askRestore || !before || !before.length) return;
  const lines = before.map((b) => `  ${b.adresse} = ${b.avant}`).join("\n");
  if (!confirm(`Maintien arrete. Remettre les valeurs d'avant ?\n\n${lines}`)) return;
  api("POST", "/api/ecrire", { ecritures: before.map((b) => ({ adresse: b.adresse, valeur: b.avant })) })
    .then(() => setWatchMsg("Valeurs d'avant remises."))
    .catch((e) => setWatchMsg(e.message, true));
}

function startHold(items, results) {
  holdItems = items.map(({ adresse, valeur }) => ({ adresse, valeur }));
  holdBefore = results.map((x) => ({ adresse: x.adresse, avant: x.avant ?? x.ancien })).filter((x) => x.avant !== undefined && x.avant !== null && x.avant !== "?");
  $("watch-maintien").hidden = false;
  $("watch-maintien-texte").textContent = "Maintien en cours (reecrit toutes les 0,5 s) : "
    + holdItems.map((x) => `${x.adresse} = ${x.valeur}`).join(", ");
  holdTimer = setInterval(async () => {
    try {
      await api("POST", "/api/ecrire", { ecritures: holdItems });
    } catch (e) {
      stopHold(false);
      setWatchMsg("Maintien arrete : " + e.message, true);
    }
  }, 500);
}

async function writeValues() {
  const items = [];
  for (const tr of $("table-watch").tBodies[0].rows) {
    const input = tr.querySelector("input.nouvelle");
    if (input && input.value.trim() !== "") items.push({ adresse: tr.dataset.adresse, valeur: input.value.trim(), input });
  }
  if (!items.length) {
    setWatchMsg("Tapez une nouvelle valeur dans la colonne de droite, puis Ecrire.", true);
    return;
  }
  const lines = items.map((it) => `  ${it.adresse} : ${lastValues[it.adresse] ?? "?"}  ->  ${it.valeur}`).join("\n");
  const hold = $("watch-maintenir").checked;
  if (hold && holdTimer) stopHold(false);
  if (!confirm(`${hold ? "Maintenir (reecrire en continu jusqu'a Arreter)" : "Ecrire dans l'automate"} ?\n\n${lines}\n\nMachine en securite ?`)) {
    setWatchMsg("Annule, rien n'a ete ecrit.");
    return;
  }
  try {
    const r = await api("POST", "/api/ecrire", { ecritures: items.map(({ adresse, valeur }) => ({ adresse, valeur })) });
    const bad = r.resultats.filter((x) => !x.ok);
    for (const it of items) if (!bad.some((b) => b.adresse === it.adresse)) it.input.value = "";
    let text = bad.length
      ? "Relu different : " + bad.map((b) => `${b.adresse} = ${b.relu ?? "?"}`).join(", ") + " (reecrit par le programme ?)"
      : `${r.resultats.length} valeur(s) ecrite(s) et relue(s).`;
    const io = family === "s7" && items.some((it) => /^[EIAQ]/i.test(it.adresse) && !/^DB/i.test(it.adresse));
    if (r.run && io) text += " CPU en RUN : les entrees / sorties sont reecrites a chaque cycle.";
    else if (r.run) text += " Automate en RUN : le programme peut reecrire ces valeurs.";
    if (r.note) text += " " + r.note;
    setWatchMsg(text, bad.length > 0);
    if (hold) startHold(items, r.resultats);
    if (monitoring) readWatch();
  } catch (e) {
    setWatchMsg(e.message, true);
  }
}

function exportWatch() {
  const text = "# Table de surveillance PLC Online\n" + watch.map((w) => (fullAddress(w) + " " + (w.libelle || "")).trim()).join("\n") + "\n";
  const a = el("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  a.download = "table_surveillance.txt";
  a.click();
  URL.revokeObjectURL(a.href);
}

async function importWatch(file) {
  const text = await file.text();
  let added = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.split("#")[0].trim();
    if (!line) continue;
    const [adresse, ...rest] = line.split(/\s+/);
    if (addWatch(adresse, rest.join(" "))) added++;
  }
  saveWatch();
  setWatchMsg(`${added} adresse(s) importee(s) depuis ${file.name}.`);
  startWatch();
}

let diagLoaded = false;

function cell(text, cls, label) {
  const td = el("td", cls);
  if (label) td.dataset.label = label;
  if (text instanceof Node) td.append(text); else td.textContent = text ?? "";
  return td;
}

function moduleCell(m) {
  const box = el("div");
  if (!m) { box.append(el("span", "sub", "—")); return box; }
  box.append(el("span", "", m.nom), el("span", "sub mono", [m.code, m.references].filter(Boolean).join(" · ")));
  return box;
}

function rows(tbody, items, render, emptyText, cols) {
  if (!items.length) {
    const tr = el("tr");
    const td = cell(emptyText, "empty");
    td.colSpan = cols;
    tr.append(td);
    tbody.replaceChildren(tr);
    return;
  }
  tbody.replaceChildren(...items.map(render));
}

// ---- WAGO: couplers on the network ----

function wagoMsg(text, isError) {
  const m = $("chercher-msg");
  m.textContent = text;
  m.className = "msg" + (isError ? " err" : "");
}

function wagoIpInput() {
  return $("reglages").querySelector("input[name=ip]");
}

function useIp(ip) {
  const input = wagoIpInput();
  if (input) input.value = ip;
  wagoMsg(`Adresse ${ip} reprise : cliquer sur Connecter.`);
}

async function loadCards() {
  try {
    const r = await api("GET", "/api/reseau/cartes");
    $("wago-carte-box").hidden = !r.windows;
    const saved = localStorageGet("wago-carte");
    $("wago-carte").replaceChildren(...r.cartes.map((c) => {
      const o = el("option");
      o.value = c.nom;
      const ips = c.adresses.map((a) => a.ip).join(", ") || "pas d'adresse";
      o.textContent = `${c.nom} (${c.etat}) — ${ips}`;
      if (c.nom === saved || (!saved && c.etat === "connecte" && /ethernet/i.test(c.nom + c.description))) o.selected = true;
      return o;
    }));
  } catch { $("wago-carte-box").hidden = true; }
}

function card() {
  const c = $("wago-carte").value;
  if (c) localStorageSet("wago-carte", c);
  return c;
}

async function wagoAction(btn, text, work) {
  const btns = ["btn-auto", "btn-balayer", "btn-ip-pc", "btn-pc-auto"].map($);
  for (const b of btns) b.disabled = true;
  wagoMsg(text);
  try {
    await work();
  } catch (e) {
    wagoMsg(e.message, true);
  } finally {
    for (const b of btns) b.disabled = false;
    loadCards();
  }
}

function deviceRows(found) {
  return found.map((t) => {
    const row = el("div", "trouve");
    const b = el("button", "btn" + (t.wago ? " btn-primary" : ""), "Utiliser");
    b.type = "button";
    b.addEventListener("click", () => useIp(t.ip));
    row.append(el("span", "mono", t.ip), el("span", "grow", t.modele + (t.firmware ? " — firmware " + t.firmware : "")), b);
    return row;
  });
}

function requestRows(requests) {
  return requests.map((d) => {
    const row = el("div", "trouve");
    const ip = el("input");
    ip.value = localStorageGet("wago-ip-donnee") || "192.168.1.10";
    ip.setAttribute("aria-label", "Adresse a donner au coupleur");
    const b = el("button", "btn btn-primary", "Donner cette adresse");
    b.type = "button";
    b.addEventListener("click", () => wagoAction(b, "Adresse en cours d'envoi (fenetre administrateur possible, jusqu'a 60 s)...", async () => {
      localStorageSet("wago-ip-donnee", ip.value.trim());
      const pcIp = ip.value.trim().split(".").slice(0, 3).join(".") + ".200";
      const r = await api("POST", "/api/wago/donner", { carte: card(), mac: d.mac, ip: ip.value.trim(), ip_pc: pcIp });
      wagoMsg(r.texte, !r.ok);
      if (r.ok) useIp(r.ip);
    }));
    row.append(el("span", "mono", d.mac), el("span", "grow", (d.wago ? "Coupleur WAGO" : "Appareil") + " qui demande une adresse (" + d.type + ")"), ip, b);
    return row;
  });
}

async function autoSearch() {
  await wagoAction($("btn-auto"), "Recherche en cours (35 s) : ETEINDRE PUIS RALLUMER LE COUPLEUR MAINTENANT (il demande son adresse au demarrage)...", async () => {
    const r = await api("POST", "/api/wago/auto", {});
    const wago = r.trouves.filter((t) => t.wago);
    const rows = deviceRows(r.trouves).concat(requestRows(r.demandes));
    $("chercher-liste").replaceChildren(...rows);
    if (wago.length === 1) { useIp(wago[0].ip); return; }
    if (wago.length) { wagoMsg(`${wago.length} coupleurs WAGO trouves : choisir.`); return; }
    if (r.demandes.length) {
      wagoMsg("Le coupleur n'a pas d'adresse IP et en demande une (mode DHCP / BootP) : choisir l'adresse a lui donner. "
              + "Le PC prendra .200 dans le meme reseau.");
      return;
    }
    let text = "Rien trouve sur les reseaux du PC (" + (r.reseaux.join(", ") || "aucun") + ") et aucune demande d'adresse entendue. ";
    if (r.arp.length) text += "Carte WAGO vue dans la table ARP : " + r.arp.map((a) => a.ip).join(", ") + ". ";
    if (r.erreurs.length) text += "Ecoute en partie impossible (" + r.erreurs.join("; ") + "). ";
    text += "Pare-feu Windows : autoriser Python (reseaux prives ET publics), sinon la demande d'adresse n'arrive pas. ";
    text += "Le coupleur a donc probablement une adresse fixe dans un autre reseau : Balayer les reseaux courants. "
      + "Ou : eteindre / rallumer le coupleur et relancer (il demande une adresse au demarrage).";
    wagoMsg(text, true);
  });
}

async function sweepNetworks() {
  if (!confirm("Le PC va prendre une adresse dans chaque reseau courant le temps du balayage "
               + "(fenetre administrateur Windows). Continuer ?")) return;
  await wagoAction($("btn-balayer"), "Balayage de 9 reseaux courants (1 minute environ)...", async () => {
    const r = await api("POST", "/api/wago/balayer", { carte: card() });
    $("chercher-liste").replaceChildren(...deviceRows(r.trouves));
    const wago = r.trouves.filter((t) => t.wago);
    if (wago.length === 1) { useIp(wago[0].ip); wagoMsg(`Coupleur trouve en ${wago[0].ip}, PC garde ${r.pc.join(", ")} : Connecter.`); return; }
    wagoMsg(r.trouves.length ? "Appareils trouves : choisir." : "Rien dans les reseaux courants ("
      + r.reseaux.join(", ") + ")." + (r.remis_auto ? " PC remis en automatique." : "")
      + " Mettre les micro-interrupteurs d'adresse du coupleur sur une valeur (ex. 10) et le redemarrer.", !r.trouves.length);
  });
}

// ---- Panasonic: tool port settings unknown ----

async function searchFp0r() {
  const btn = $("btn-pana-chercher");
  const msg = $("pana-msg");
  const port = (document.querySelector('#reglages input[name="port"]') || {}).value || "";
  btn.disabled = true;
  msg.className = "msg";
  msg.textContent = "Recherche sur " + port + " : toutes les vitesses, parites et stations (environ 1 min 30)...";
  try {
    const r = await api("POST", "/api/panasonic/chercher", { port });
    msg.textContent = r.texte + (r.trouve ? " Reglages remplis : cliquer sur Connecter." : "");
    msg.className = "msg" + (r.trouve ? "" : " err");
    if (r.trouve) {
      for (const [k, v] of Object.entries(r.reglages)) {
        const input = document.querySelector(`#reglages input[name="${k}"]`);
        if (input) input.value = v;
        localStorageSet("reglage-panasonic-" + k, String(v));
      }
    }
  } catch (e) {
    msg.textContent = e.message;
    msg.className = "msg err";
  } finally {
    btn.disabled = false;
  }
}

async function searchDelta(kind) {
  const msg = $("delta-msg");
  const port = (document.querySelector('#reglages input[name="port"]') || {}).value || "";
  for (const b of ["btn-delta-chercher", "btn-delta-ihm"]) $(b).disabled = true;
  msg.className = "msg";
  msg.textContent = kind === "ihm" ? "Ecoute de la ligne sur " + port + " (environ 1 min)..."
    : "Recherche sur " + port + " : formats, vitesses et stations (environ 1 min)...";
  try {
    const r = await api("POST", kind === "ihm" ? "/api/delta/ecouter-ihm" : "/api/delta/chercher", { port });
    msg.textContent = r.texte + (r.trouve ? " Reglages remplis : cliquer sur Connecter." : "");
    msg.className = "msg" + (r.trouve ? "" : " err");
    for (const [k, v] of Object.entries(r.reglages || {})) {
      const input = document.querySelector(`#reglages input[name="${k}"]`);
      if (input) input.value = v;
      localStorageSet("reglage-delta-" + k, String(v));
    }
  } catch (e) {
    msg.textContent = e.message;
    msg.className = "msg err";
  } finally {
    for (const b of ["btn-delta-chercher", "btn-delta-ihm"]) $(b).disabled = false;
  }
}

async function searchFatek() {
  const msg = $("fatek-msg");
  const field = (name) => (document.querySelector(`#reglages input[name="${name}"]`) || {}).value || "";
  const port = field("port");
  $("btn-fatek-chercher").disabled = true;
  msg.className = "msg";
  msg.textContent = "Recherche sur " + port + " : vitesses et formats (environ 1 min)...";
  try {
    const r = await api("POST", "/api/fatek/chercher", { port, station: Number(field("station") || 1) });
    msg.textContent = r.texte + (r.trouve ? " Reglages remplis : cliquer sur Connecter." : "");
    msg.className = "msg" + (r.trouve ? "" : " err");
    for (const [k, v] of Object.entries(r.reglages || {})) {
      const input = document.querySelector(`#reglages input[name="${k}"]`);
      if (input) input.value = v;
      localStorageSet("reglage-fatek-" + k, String(v));
    }
  } catch (e) {
    msg.textContent = e.message;
    msg.className = "msg err";
  } finally {
    $("btn-fatek-chercher").disabled = false;
  }
}

async function searchOmron() {
  const msg = $("omron-msg");
  const field = (name) => (document.querySelector(`#reglages input[name="${name}"]`) || {}).value || "";
  const port = field("port");
  $("btn-omron-chercher").disabled = true;
  msg.className = "msg";
  msg.textContent = "Recherche sur " + port + " : Host Link puis Toolbus (environ 15 s)...";
  try {
    const r = await api("POST", "/api/omron/chercher", { port, unite: Number(field("unite") || 0) });
    msg.textContent = r.texte + (r.trouve ? " Reglages remplis : cliquer sur Connecter." : "");
    msg.className = "msg" + (r.trouve ? "" : " err");
    for (const [k, v] of Object.entries(r.reglages || {})) {
      const input = document.querySelector(`#reglages input[name="${k}"]`);
      if (input) input.value = v;
      localStorageSet("reglage-omron-" + k, String(v));
    }
  } catch (e) {
    msg.textContent = e.message;
    msg.className = "msg err";
  } finally {
    $("btn-omron-chercher").disabled = false;
  }
}

async function searchWago() {
  await autoSearch();
}

// ---- rack modules offered in the watch table ----

let rackModules = null;          // rack rows of the last diagnostic read

function renderRackVars() {
  const list = $("rack-vars-list");
  if (!rackModules) {
    $("rack-vars-info").textContent = "Lire le rack pour proposer les entrees / sorties des modules en place.";
    list.replaceChildren();
    return;
  }
  const mods = rackModules.filter((m) => m.variables && m.variables.length);
  $("rack-vars-info").textContent = mods.length
    ? "Cliquer sur Ajouter pour mettre les voies du module dans la table."
    : "Aucun module d'entrees / sorties en place.";
  const rows = mods.map((m) => {
    const name = family === "wago" ? `${m.configure.nom} ${m.type}`
      : (m.en_place && m.en_place.nom) || (m.configure && m.configure.nom) || m.type;
    const first = m.variables[0].adresse, last = m.variables[m.variables.length - 1].adresse;
    const strip = (a) => a.split(":")[0];
    const btn = el("button", "btn", "Ajouter");
    btn.type = "button";
    btn.addEventListener("click", () => addRackVars([m]));
    const row = el("div", "rack-var");
    row.append(el("span", "mono", (family === "s7" ? "Empl. " : "Pos ") + m.emplacement),
               el("span", "grow", name + (m.ok ? "" : "  (en defaut)")),
               el("span", "mono", strip(first) + (first === last ? "" : " ... " + strip(last))), btn);
    return row;
  });
  if (mods.length > 1) {
    const all = el("button", "btn btn-primary", "Tout ajouter");
    all.type = "button";
    all.addEventListener("click", () => addRackVars(mods));
    const row = el("div", "rack-var");
    row.append(el("span", "grow", ""), all);
    rows.push(row);
  }
  list.replaceChildren(...rows);
}

function addRackVars(mods) {
  let added = 0;
  for (const m of mods) for (const v of m.variables) if (addWatch(v.adresse, v.libelle)) added++;
  saveWatch();
  renderWatchRows();
  setWatchMsg(added ? `${added} adresse(s) ajoutee(s).` : "Deja dans la table.");
  if (monitoring) readWatch();
}

function renderDiagnostic(d) {
  rackModules = d.modules || null;
  renderRackVars();
  $("diag-alertes").replaceChildren(...d.alertes.map((a) => el("div", "alerte", a)));
  $("diag-info").textContent = family === "logix" ? "Automate, modules du chassis 1756 emplacement par emplacement, axes en defaut."
    : family === "panasonic" ? "Relais et registres speciaux (R9000.., DT90000..), entrees / sorties integrees."
    : family === "delta" ? "Relais et registres speciaux (M1000.., D1000..), entrees / sorties."
    : family === "fatek" ? "Etat de l'automate (commandes 53 et 43, R4049) : unite, OS, defauts CPU, points desactives, entrees / sorties de l'unite."
    : family === "s7200" ? "Bits speciaux (SM) expliques, CPU et modules d'extension (SMB8..SMB21) avec leurs adresses et valeurs."
    : family === "omron" ? "Journal d'erreurs, erreurs fatales / non fatales, cartes de la table E/S avec leurs mots CIO, reglages automate."
    : family === "mitsubishi" ? "Relais et registres speciaux (M8000.., D8000..), entrees / sorties par unite (octal)."
    : family === "wago" ? "Modules lus dans le coupleur, valeurs de l'image process."
    : d.systeme ? "Bits et mots systeme de l'automate."
    : d.config_compilee ? "Configuration materielle compilee le " + d.config_compilee + "."
    : "Configuration materielle non lue.";
  $("sec-rack").hidden = !d.modules;
  $("sec-events").hidden = !d.evenements;
  $("sec-systeme").hidden = !d.systeme;
  if (d.systeme) {
    rows($("table-systeme").tBodies[0], d.systeme, (x) => {
      const tr = el("tr", x.ok ? "" : "bad");
      tr.append(cell(x.adresse, "mono", "Adresse"), cell(x.valeur, "mono", "Valeur"), cell(x.texte, "", "Signification"),
                cell(el("span", "badge " + (x.ok ? "ok" : "bad"), x.ok ? "OK" : "DEFAUT"), "", "Etat"));
      return tr;
    }, "Rien lu", 4);
  }
  $("params").replaceChildren(...d.parametres_cpu.flatMap(([k, v]) => [el("dt", "", k), el("dd", "", v)]));
  if (!d.modules) return;

  rows($("table-rack").tBodies[0], d.modules, (m) => {
    const tr = el("tr", m.ok ? "" : "bad");
    const state = el("span", "badge " + (m.ok ? "ok" : "bad"), m.ok ? "OK" : m.etat);
    tr.append(cell(String(m.emplacement), "mono", "Empl."), cell(m.type, "", "Type"), cell(m.adresse, "mono", "Adresses"),
              cell(moduleCell(m.configure), "", "Configure"), cell(moduleCell(m.en_place), "", "En place"),
              cell(state, "", "Etat"));
    return tr;
  }, "Aucun module lu", 6);

  if (!d.evenements) return;                      // TSX: no diagnostic buffer
  rows($("table-events").tBodies[0], d.evenements, (e) => {
    const tr = el("tr");
    tr.title = "Info : " + e.info;
    const text = el("span", "", e.texte);
    const box = el("div");
    box.append(text);
    if (e.details && e.details.length) {
      for (const [k, v] of e.details) box.append(el("span", "sub", `${k} : ${v}`));
    } else if (!e.entrant) box.append(el("span", "sub", "evenement sortant"));
    tr.append(cell(e.date, "mono", "Date"), cell(e.id, "mono", "ID"), cell(box, "", "Evenement"),
              cell(e.classe, "", "Classe"));
    return tr;
  }, "Tampon vide", 4);

  $("params").replaceChildren(...d.parametres_cpu.flatMap(([k, v]) => [el("dt", "", k), el("dd", "", v)]));
}

async function loadDiagnostic() {
  const btn = $("btn-diag");
  btn.disabled = true;
  $("diag-msg").textContent = "Lecture en cours...";
  $("diag-msg").className = "msg";
  try {
    renderDiagnostic(await api("GET", "/api/diagnostic"));
    diagLoaded = true;
    $("diag-msg").textContent = "Lu a " + new Date().toLocaleTimeString("fr-FR");
  } catch (e) {
    $("diag-msg").textContent = e.message;
    $("diag-msg").className = "msg err";
  } finally {
    btn.disabled = false;
  }
}

function setConnected(connected) {
  $("btn-deconnecter").hidden = !connected;
  $("btn-connecter").textContent = connected ? "Reconnecter" : "Connecter";
  $("tabs").hidden = !connected;
  if (connected) showTab(currentTab);
  if (!connected) {
    stopWatch();
    stopAxes();
    stopTest();
    stopChanges();
    stopHold(false);
    $("etat-vide").hidden = false;
    for (const v of document.querySelectorAll(".vue")) v.hidden = true;
    diagLoaded = false;
    setPill("off", "Non connecte");
  }
}

function startPolling() {
  stopPolling();
  timer = setInterval(refresh, REFRESH_MS);
}
function stopPolling() {
  if (timer) clearInterval(timer);
  timer = null;
}

async function refresh() {
  if (busy) return;
  busy = true;
  try {
    const s = await api("GET", "/api/etat");
    if (!s.connecte) throw Object.assign(new Error("Pas connecte"), { status: 409 });
    renderStatus(s);
  } catch (e) {
    stopPolling();
    setConnected(false);
    if (e.status !== 409) {
      setPill("err", "Liaison perdue");
      setMsg(e.message, true);
    }
  } finally {
    busy = false;
  }
}

async function connect(ev) {
  ev.preventDefault();
  const marque = $("marque").value;
  const reglages = {};
  for (const input of $("reglages").querySelectorAll("input")) {
    reglages[input.name] = input.dataset.texte ? input.value.trim() : Number(input.value);
    localStorageSet("reglage-" + marque + "-" + input.name, input.value);
  }
  localStorageSet("marque", marque);
  const btn = $("btn-connecter");
  btn.disabled = true;
  setMsg("Connexion...");
  stopPolling();
  try {
    diagLoaded = false;
    const s = await api("POST", "/api/connexion", { marque, reglages });
    applyBrand(marque);
    renderStatus(s);
    setConnected(true);
    setMsg("");
    startPolling();
  } catch (e) {
    setConnected(false);
    setPill("err", "Echec de connexion");
    setMsg(e.message, true);
  } finally {
    btn.disabled = false;
  }
}

async function disconnect() {
  stopPolling();
  try { await api("POST", "/api/deconnexion"); } catch { /* already closed */ }
  setConnected(false);
  setMsg("Deconnecte.");
}

async function init() {
  brands = await api("GET", "/api/marques");
  const select = $("marque");
  for (const [key, b] of Object.entries(brands)) {
    if (b.cache) continue;                     // demo of a brand already tested on a real PLC
    const opt = el("option", "", b.nom + (b.disponible ? "" : " (bientot)"));
    opt.value = key;
    opt.disabled = !b.disponible;
    select.append(opt);
  }
  const saved = localStorageGet("marque");
  if (saved && brands[saved]?.disponible && !brands[saved].cache) select.value = saved;
  select.addEventListener("change", renderSettings);
  renderSettings();
  $("form-connexion").addEventListener("submit", connect);
  $("btn-deconnecter").addEventListener("click", disconnect);
  $("btn-diag").addEventListener("click", loadDiagnostic);
  $("btn-chercher").addEventListener("click", searchWago);
  $("form-changements").addEventListener("submit", toggleChanges);
  $("btn-maintien-stop").addEventListener("click", () => stopHold(true));
  $("btn-journal-effacer").addEventListener("click", () => { watchLog = []; renderWatchLog(); });
  $("watch-periode").value = String(WATCH_MS);
  $("watch-periode").addEventListener("change", (e) => setWatchPeriod(Number(e.target.value)));
  $("btn-journal-csv").addEventListener("click", watchLogCsv);
  $("btn-ch-effacer").addEventListener("click", () => { chLog = []; rows($("table-ch").tBodies[0], [], null, "Aucun changement pour l'instant.", 4); });
  $("btn-ch-csv").addEventListener("click", changesCsv);
  $("btn-es-a").addEventListener("click", () => ioSearch("A"));
  $("btn-es-b").addEventListener("click", () => ioSearch("B"));
  $("btn-es-c").addEventListener("click", () => ioSearch("C"));
  $("btn-test-reset").addEventListener("click", () => { testState = {}; readTest(); });
  renderErrorObs();
  $("btn-ob-erreur").addEventListener("click", loadErrorObs);
  $("btn-auto").addEventListener("click", autoSearch);
  $("btn-balayer").addEventListener("click", sweepNetworks);
  $("btn-ip-pc").addEventListener("click", () => wagoAction($("btn-ip-pc"), "Changement de l'adresse du PC (fenetre administrateur)...", async () => {
    const ip = $("wago-ip-pc").value.trim();
    await api("POST", "/api/reseau/adresse", { carte: card(), ip });
    wagoMsg(`PC en ${ip} sur ${card()}.`);
  }));
  $("btn-pc-auto").addEventListener("click", () => wagoAction($("btn-pc-auto"), "Retour en automatique (fenetre administrateur)...", async () => {
    await api("POST", "/api/reseau/auto", { carte: card() });
    wagoMsg(`${card()} remis en automatique (DHCP).`);
  }));
  $("btn-rack-vars").addEventListener("click", async () => {
    const b = $("btn-rack-vars");
    b.disabled = true;
    $("rack-vars-info").textContent = "Lecture du rack...";
    await loadDiagnostic();
    b.disabled = false;
    if (!rackModules) $("rack-vars-info").textContent = $("diag-msg").textContent || "Rack non lu.";
  });
  for (const t of document.querySelectorAll(".tab")) t.addEventListener("click", () => showTab(t.dataset.tab));
  $("form-ajout").addEventListener("submit", (ev) => {
    ev.preventDefault();
    if (addWatch($("ajout-adresse").value, $("ajout-libelle").value)) {
      saveWatch();
      $("ajout-adresse").value = "";
      $("ajout-libelle").value = "";
      setWatchMsg("");
      startWatch();
    }
    $("ajout-adresse").focus();
  });
  $("btn-visu").addEventListener("click", () => setMonitoring(!monitoring));
  $("btn-pana-chercher").addEventListener("click", searchFp0r);
  $("btn-delta-chercher").addEventListener("click", () => searchDelta("chercher"));
  $("btn-fatek-chercher").addEventListener("click", searchFatek);
  $("btn-omron-chercher").addEventListener("click", searchOmron);
  $("btn-delta-ihm").addEventListener("click", () => searchDelta("ihm"));
  setMonitoring(monitoring);
  $("btn-ecrire").addEventListener("click", writeValues);
  $("form-sauver").addEventListener("submit", saveProgram);
  $("btn-run").addEventListener("click", () => cpuAction("/api/cpu/demarrer",
    "Passer la CPU en RUN ? La machine peut demarrer.\n\nMachine en securite ?",
    () => lastStatus && lastStatus.cle === "STOP"
      ? "Demarrage demande, mais la cle est sur STOP : la CPU restera en STOP (mettre la cle sur RUN ou RUN-P)."
      : "Demarrage demande (RUN)."));
  $("btn-stop").addEventListener("click", () => cpuAction("/api/cpu/arreter",
    family === "panasonic" || family === "omron"
      ? `Passer l'automate en ${family === "omron" ? "PROGRAM" : "PROG"} ? La machine s'arrete, les sorties sont coupees.\n\nMachine en securite ?`
      : "Passer la CPU en STOP ? La machine s'arrete, les sorties sont coupees.\n\nMachine en securite ?",
    () => family === "panasonic" ? "Arret demande (PROG)." : family === "omron" ? "Arret demande (PROGRAM)." : "Arret demande (STOP)."));
  $("btn-monitor").addEventListener("click", () => cpuAction("/api/cpu/monitor",
    "Passer l'automate en MONITOR ? Le programme continue de tourner, les ecritures sont acceptees.",
    () => "MONITOR demande."));
  $("btn-horloge").addEventListener("click", () => cpuAction("/api/cpu/horloge",
    "Mettre l'horloge de la CPU a l'heure de ce PC (" + new Date().toLocaleString("fr-FR") + ") ?",
    (r) => "Horloge CPU reglee : " + r.horloge.slice(0, 19)));
  $("import-fichiers").addEventListener("change", (ev) => { importBackup(ev.target.files); ev.target.value = ""; });
  $("import-dossier").addEventListener("change", (ev) => { importBackup(ev.target.files); ev.target.value = ""; });
  $("btn-exporter").addEventListener("click", exportWatch);
  $("form-data").addEventListener("submit", saveData);
  $("data-import").addEventListener("change", (ev) => { importData(ev.target.files); ev.target.value = ""; });
  $("fichier-table").addEventListener("change", (ev) => {
    if (ev.target.files[0]) importWatch(ev.target.files[0]);
    ev.target.value = "";
  });
  $("btn-vider").addEventListener("click", () => {
    if (watch.length && confirm("Retirer toutes les adresses de la table ?")) { watch = []; saveWatch(); renderWatchRows(); }
  });

  // already connected (page reloaded): show the state straight away
  const s = await api("GET", "/api/etat").catch(() => ({ connecte: false }));
  if (s.connecte && s.connexion && brands[s.connexion.marque]) {
    select.value = s.connexion.marque;
    renderSettings();
  }
  if (s.connecte) {
    applyBrand(s.connexion ? s.connexion.marque : select.value);
    renderStatus(s);
    setConnected(true);
    startPolling();
  } else {
    setConnected(false);
  }
}

init().catch((e) => setMsg("Serveur injoignable : " + e.message, true));
