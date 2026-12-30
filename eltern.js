
/* =========================================================
   LERNTRAINER – ELTERNZENTRALE
   VERSION 1.5.2

   INHALTSVERZEICHNIS

   01 – Konstanten und Programmzustände
   02 – Einstellungsdefinitionen
   03 – Hilfsfunktionen
   04 – Lokaler Speicher
   05 – Erscheinungsbild
   06 – Backend-Kommunikation
   07 – Anmeldung und Sicherheit
   08 – Navigation
   09 – Dashboard und Datenaktualisierung
   10 – Zeitraumauswahl
   11 – Statistikbalken
   12 – Zeitdashboard
   13 – Schulfachübersicht
   14 – Leistungsstatistik
   15 – Schwächenanalyse
   16 – Fachbezogene Einstellungen
   17 – Allgemeine Verwaltung
   18 – Zeiterfassungseinstellungen
   19 – Speicherung und Performance
   20 – Browserereignisse
   21 – Initialisierung\n   
   22 – Historische Backend-Kommunikation\n   
   23 – Backend-Kompatibilitätstests
   28 – Zeitübersicht – Klappfunktionstests
   29 – Heutiger Fortschritt – Lernzeittests
   30 – Heutiger Fortschritt – Farbtests

   ========================================================= */

"use strict";

/* =========================================================
   01 – KONSTANTEN UND PROGRAMMZUSTÄNDE
   ========================================================= */

const elternUmgebung = window.LerntrainerServer;
const ELTERN_API = elternUmgebung.api;

const ELTERN_VERSION = "1.5.2";

const ELTERN_SERVER_VERSIONEN = [
  "1.5",
  "1.5.1",
  "1.5.2"
];

const STORAGE = {
  zugang: "lerntrainer_eltern_zugang",
  design: "lerntrainer_eltern_design"
};

const Eltern = {

  schluessel: "",
  daten: null,

  zeitraum: "heute",
  seite: "startseite",
  fach: "mathematik",
  fachansicht: "statistik",

  design: "dark",

  beschaeftigt: false,
  geaendert: false,

  verwaltungsregler: new Map()

};

const $ = id => document.getElementById(id);

let elternLernzeitzielRegler = null;

/* =========================================================
   02 – EINSTELLUNGSDEFINITIONEN
   ========================================================= */

const RECHENARTEN_EINSTELLUNGEN = [
  { key: "Addition", name: "Addition", felder: [
    { key: "Zahlenraum_Addition", name: "Zahlenraum Addition", schritt: 10 }
  ], zusammenfassung: ([max]) => "Bis " + max },
  { key: "Subtraktion", name: "Subtraktion", felder: [
    { key: "Zahlenraum_Subtraktion", name: "Zahlenraum Subtraktion", schritt: 10 }
  ], zusammenfassung: ([max]) => "Bis " + max },
  { key: "Multiplikation", name: "Multiplikation", aufsteigend: true, felder: [
    { key: "Einmaleins_Min", name: "Einmaleins – Minimum", schritt: 1 },
    { key: "Einmaleins_Max", name: "Einmaleins – Maximum", schritt: 1 }
  ], zusammenfassung: ([min, max]) => min + "–" + max }
];

for (const { key, name, schluessel, optional } of [
  { key: "Division", name: "Division", schluessel: ["Division_Max", "Divisor_Max", "Quotient_Max"],
    optional: [false, false, true] },
  { key: "Division_mit_Rest", name: "Division mit Rest",
    schluessel: ["Division_Rest_Max", "Divisor_Rest_Max", "Quotient_Rest_Max"], optional: [true, true, true] }
]) {
  const namen = ["Dividend", "Divisor", "Quotient"];
  RECHENARTEN_EINSTELLUNGEN.push({ key, name,
    felder: schluessel.map((key, index) => ({
      key, name: "Maximaler " + namen[index], schritt: index === 0 ? 10 : 1, optional: optional[index]
    })),
    zusammenfassung: werte => namen.map((name, i) => werte[i] === undefined ? "" : name + ": " + werte[i])
      .filter(Boolean).join(" · ") || "Gemeinsame Divisionsgrenzen"
  });
}

const PLATZHALTER_EINSTELLUNGEN = RECHENARTEN_EINSTELLUNGEN.map(art => ({
  ...art,
  key: Platzhalter.schluessel(art.key),
  schalterText: "Platzhalter – " + art.name,
  felder: art.felder.map(feld => ({ ...feld, key: Platzhalter.schluessel(feld.key), optional: true }))
}));

const RUNDEN_ZAHLENRAUM = { key: "Runden_Zahlenraum", name: "Zahlenraum", schritt: 100, optional: true };

const EINSTELLUNGEN = [

  {
    gruppe: "Tagestraining",
    key: "Tagesziel",
    name: "Aufgaben pro Tag",
    typ: "zahl",
    einheit: "Aufgaben"
  },
  {
    gruppe: "Tagestraining",
    key: "Schwaechenanteil",
    name: "Schwächenanteil",
    typ: "regler",
    einheit: "%",
    info: "Anteil gezielter Schwächenaufgaben im Tagestraining."
  },
  {
    gruppe: "Tagestraining",
    key: "Aufgabenauswahl_Tag",
    name: "Aufgabenauswahl",
    typ: "regler",
    auswahl: true,
    schritt: 5,
    optional: true
  },
  {
    gruppe: "Ueben",
    key: "Schwaechenanteil_Ueben",
    name: "Schwächenanteil",
    typ: "regler",
    einheit: "%",
    info: "Anteil gezielter Schwächenaufgaben beim freien Üben."
  },
  {
    gruppe: "Ueben",
    key: "Aufgabenauswahl_Frei",
    name: "Aufgabenauswahl",
    typ: "regler",
    auswahl: true,
    schritt: 5,
    optional: true
  },

  ...RECHENARTEN_EINSTELLUNGEN.flatMap(({ key, name, felder }) => [
    { gruppe: "Rechenarten", key, name, typ: "schalter" },
    ...felder.map(feld => ({ gruppe: "Rechenarten", typ: "zahl", ...feld }))
  ]),

  { gruppe: "Rechenarten", key: Platzhalter.typ, name: "Platzhalteraufgaben", typ: "schalter", optional: true },
  { gruppe: "Rechenarten", key: "Platzhalter_Position", name: "Platzhalterposition", typ: "regler", optional: true },
  ...PLATZHALTER_EINSTELLUNGEN.flatMap(({ key, name, felder }) => [
    { gruppe: "Rechenarten", key, name, typ: "schalter", optional: true },
    ...felder.map(feld => ({ gruppe: "Rechenarten", typ: "zahl", ...feld }))
  ]),
  { gruppe: "Rechenarten", key: Runden.typ, name: "Runden", typ: "schalter", optional: true },
  { gruppe: "Rechenarten", typ: "zahl", ...RUNDEN_ZAHLENRAUM },
  ...Runden.stellen.map(({ name }) => ({
    gruppe: "Rechenarten", key: Runden.schluessel(name), name: "Auf " + name + " runden",
    typ: "schalter", optional: true
  })),

  {
    gruppe: "Gold",
    key: "Gold_Versuch1",
    name: "Erster Versuch richtig",
    typ: "zahl"
  },
  {
    gruppe: "Gold",
    key: "Gold_Versuch2",
    name: "Zweiter Versuch richtig",
    typ: "zahl"
  },
  {
    gruppe: "Gold",
    key: "Gold_Versuch3",
    name: "Dritter Versuch richtig",
    typ: "zahl"
  },
  {
    gruppe: "Gold",
    key: "Gold_Hilfe",
    name: "Mit Lösungshilfe",
    typ: "zahl"
  },
  {
    gruppe: "Gold",
    key: "Gold_Tagesziel",
    name: "Tagesziel abgeschlossen",
    typ: "zahl"
  },
  {
    gruppe: "Gold",
    goldBereich: "Freies Üben",
    key: "Uebungsbonus_Aufgaben",
    name: "Aufgaben bis zum Bonus",
    typ: "zahl"
  },
  {
    gruppe: "Gold",
    goldBereich: "Freies Üben",
    key: "Uebungsbonus_Gold",
    name: "Gold pro Übungsbonus",
    typ: "zahl"
  },

  {
    gruppe: "Gewichtung",
    key: "Gewicht_Fehlerquote",
    name: "Fehlerquote",
    typ: "regler",
    einheit: "%"
  },
  {
    gruppe: "Gewichtung",
    key: "Gewicht_Versuche",
    name: "Benötigte Versuche",
    typ: "regler",
    einheit: "%"
  },
  {
    gruppe: "Gewichtung",
    key: "Gewicht_Rechenzeit",
    name: "Rechenzeit",
    typ: "regler",
    einheit: "%"
  },
  {
    gruppe: "Gewichtung",
    key: "Gewicht_RichtigInFolge",
    name: "Richtige Antworten in Folge",
    typ: "regler",
    einheit: "%"
  }

];

const EINSTELLUNGSGRUPPEN = [

  "Tagestraining",
  "Ueben",
  "Rechenarten",
  "Gold",
  "Gewichtung"

];

const GEWICHTUNGSKEYS = [

  "Gewicht_Fehlerquote",
  "Gewicht_Versuche",
  "Gewicht_Rechenzeit",
  "Gewicht_RichtigInFolge"

];

/* =========================================================
   03 – HILFSFUNKTIONEN
   ========================================================= */

function zahl(wert) {

  const n = Number(wert);

  return Number.isFinite(n) ? n : 0;

}

function zahlText(wert) {

  return zahl(wert).toLocaleString("de-DE");

}

function prozent(wert) {

  return Math.max(
    0,
    Math.min(100, zahl(wert))
  );

}

function prozentText(wert) {

  return Math.round(prozent(wert)) + " %";

}

function anteil(teil, gesamt) {

  return gesamt > 0
    ? teil / gesamt * 100
    : 0;

}

function zeitText(sekunden) {

  const s = Math.max(
    0,
    Math.floor(zahl(sekunden))
  );

  const stunden = Math.floor(s / 3600);
  const minuten = Math.floor(s % 3600 / 60);
  const rest = s % 60;

  if (stunden > 0) {

    return stunden + " Std. " +
      minuten + " Min.";

  }

  if (minuten > 0) {

    return minuten + " Min. " +
      rest + " Sek.";

  }

  return rest + " Sek.";

}

function datumText(wert) {

  if (!wert) return "–";

  const teile = String(wert).split("-");

  if (teile.length !== 3) {

    return String(wert);

  }

  return teile[2] + "." +
    teile[1] + "." +
    teile[0];

}

function nameText(wert) {

  return String(wert || "")
    .replace(/_/g, " ");

}

function textSetzen(id, text) {

  const element = $(id);

  if (element) {

    element.textContent = text;

  }

}

function balkenSetzen(id, wert) {

  const element = $(id);

  if (element) {

    element.style.width =
      prozent(wert) + "%";

  }

}

function elementErstellen(
  typ,
  klasse,
  text
) {

  const element =
    document.createElement(typ);

  if (klasse) {

    element.className = klasse;

  }

  if (text !== undefined) {

    element.textContent = text;

  }

  return element;

}

function leertext(container, text) {

  container.appendChild(
    elementErstellen(
      "p",
      "leertext",
      text
    )
  );

}

function meldung(id, text, typ = "") {

  const element = $(id);

  if (!element) return;

  element.textContent = text;

  element.className =
    "meldung" + (typ ? " " + typ : "");

  element.hidden = !text;

}

function beschaeftigtSetzen(wert) {

    Eltern.beschaeftigt = Boolean(wert);

  elternLernzeitzielSperrungAktualisieren();

  verwaltungsreglerAktualisieren();

  if ($("aktualisierenButton")) {

    $("aktualisierenButton").disabled =
      Eltern.beschaeftigt;

  }

  if ($("gewichtungSumme")) {

    gewichtungAktualisieren();

  }

}

/* =========================================================
   04 – LOKALER SPEICHER
   ========================================================= */

function speicherLesen(key) {

  try {

    return localStorage.getItem(key);

  } catch {

    return null;

  }

}

function speicherSchreiben(key, wert) {

  try {

    localStorage.setItem(key, wert);

    return true;

  } catch {

    return false;

  }

}

function speicherLoeschen(key) {

  try {

    localStorage.removeItem(key);

  } catch {

    // Browser erlaubt keinen lokalen Speicher.

  }

}

/* =========================================================
   05 – ERSCHEINUNGSBILD
   ========================================================= */

function designSetzen(
  design,
  speichern = true
) {

  Eltern.design =
    design === "light"
      ? "light"
      : "dark";

  document.documentElement.dataset.theme =
    Eltern.design;

  const meta = document.querySelector(
    'meta[name="theme-color"]'
  );

  if (meta) {

    meta.content =
      Eltern.design === "dark"
        ? "#111827"
        : "#14243c";

  }

  document.querySelectorAll(
    "[data-design]"
  ).forEach(button => {

    const aktiv =
      button.dataset.design === Eltern.design;

    button.classList.toggle(
      "aktiv",
      aktiv
    );

    button.setAttribute(
      "aria-pressed",
      String(aktiv)
    );

  });

  if (speichern) {

    const ok = speicherSchreiben(
      STORAGE.design,
      Eltern.design
    );

    textSetzen(
      "designHinweis",
      ok
        ? "Die Auswahl wird nur auf diesem Gerät und in diesem Browser gespeichert."
        : "Der Browser erlaubt keine dauerhafte Speicherung. Die Auswahl gilt bis zum Schließen der Seite."
    );

  }

}

function designEinrichten() {

  const karte = elementErstellen(
    "article",
    "karte"
  );

  karte.appendChild(
    elementErstellen(
      "h2",
      "",
      "Erscheinungsbild"
    )
  );

  const auswahl = elementErstellen(
    "div",
    "design-auswahl"
  );

  [
    ["dark", "Dunkel"],
    ["light", "Hell"]
  ].forEach(([wert, name]) => {

    const button = elementErstellen(
      "button",
      "",
      name
    );

    button.type = "button";
    button.dataset.design = wert;

    button.addEventListener(
      "click",
      () => designSetzen(wert)
    );

    auswahl.appendChild(button);

  });

  karte.appendChild(auswahl);

  const hinweis = elementErstellen(
    "p",
    "design-hinweis",
    "Die Auswahl gilt nur für dieses Gerät und diesen Browser."
  );

  hinweis.id = "designHinweis";

  karte.appendChild(hinweis);

   const verwaltung = $("verwaltungEinstellungen");

  verwaltung.appendChild(karte);

  designSetzen(
    speicherLesen(STORAGE.design) || "dark",
    false
  );

  return karte;

}

/* =========================================================
   06 – BACKEND-KOMMUNIKATION
   ========================================================= */

let kopfLadeanfragen = 0;

function kopfLadeanfragenAktualisieren(anzahl) {
  kopfLadeanfragen += anzahl;
  const laedt = kopfLadeanfragen > 0;
  $("ladeAnzeige").classList.toggle("aktiv", laedt);
  textSetzen("kopfStatusText", laedt ? "Daten werden geladen." : "");
}

async function apiAnfrage(
  aktion,
  methode = "GET",
  daten = null,
  zeitlimit = 45000
) {

  const parameter = new URLSearchParams();

  parameter.set("aktion", aktion);

  parameter.set(
    "schluessel",
    Eltern.schluessel
  );

  let url = ELTERN_API;

  const optionen = {

    method: methode,
    cache: "no-store",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "follow"

  };

  if (methode === "GET") {

    parameter.set(
      "zeitraum",
      daten?.zeitraumOverride || Eltern.zeitraum
    );

    if (
      aktion === "eltern_historie" &&
      daten &&
      daten.datum
    ) {

      parameter.set(
        "datum",
        daten.datum
      );

    }

    if (aktion === "eltern_sicherung_vorgang") parameter.set("vorgangId", daten.vorgangId);
    if (aktion === "eltern_archiv" && daten?.konflikte) {
      parameter.set("konflikte", daten.konflikte);
      if (daten.konflikte === "seite") parameter.set("seite", String(daten.seite));
    }

    parameter.set(
      "_",
      String(Date.now())
    );

    url += "?" + parameter.toString();

  } else {

    parameter.set(
      "daten",
      JSON.stringify(daten || {})
    );

    optionen.body = parameter;

  }

  const controller = new AbortController();

  optionen.signal = controller.signal;

  const timeout = setTimeout(
    () => controller.abort(),
    zeitlimit
  );

  const ladeanfrage = methode === "GET" || aktion === "eltern_sicherung_export";
  if (ladeanfrage) kopfLadeanfragenAktualisieren(1);
  try {

    const antwort = await fetch(
      url,
      optionen
    );

    if (!antwort.ok) {

      throw new Error(
        "Server nicht erreichbar."
      );

    }

    const ergebnis = await antwort.json();

    if (ergebnis.status === "VERWEIGERT") {

      const fehler = new Error(
        "Der Eltern-Zugangsschlüssel ist ungültig."
      );

      fehler.zugangVerweigert = true;

      throw fehler;

    }

    if (ergebnis.status !== "OK") {

      const fehler = new Error(
        ergebnis.meldung ||
        "Die Anfrage konnte nicht verarbeitet werden."
      );
      fehler.code = ergebnis.code;
      throw fehler;

    }

    return ergebnis;

  } catch (fehler) {

    if (fehler.name === "AbortError") {

      throw new Error(
        aktion.startsWith("eltern_sicherung") ? "Zeitüberschreitung beim Serverkontakt." :
          "Zeitüberschreitung. Bitte erneut versuchen."
      );

    }

    throw fehler;

  } finally {

    clearTimeout(timeout);
    if (ladeanfrage) kopfLadeanfragenAktualisieren(-1);

  }

}

function zugangsfehlerBehandeln(fehler) {

  if (!fehler.zugangVerweigert) {

    return false;

  }

  abmelden(true);

  meldung(
    "loginMeldung",
    fehler.message,
    "fehler"
  );

  return true;

}

/* =========================================================
   07 – ANMELDUNG UND SICHERHEIT
   ========================================================= */

async function anmelden(
  schluessel,
  merken = false
) {

  if (Eltern.beschaeftigt) return;

  beschaeftigtSetzen(true);

  Eltern.schluessel =
    String(schluessel || "").trim();

  $("loginButton").disabled = true;

  textSetzen(
    "loginButton",
    "Anmeldung läuft ..."
  );

  meldung("loginMeldung", "");

  try {

    if (!Eltern.schluessel) {

      throw new Error(
        "Bitte Zugangsschlüssel eingeben."
      );

    }

    Eltern.zeitraum = "heute";
    if (typeof ElternHistorie !== "undefined") ElternHistorie.datum = ElternHistorie.heute();
    let wiederanlauf = false;
    try {
      await dashboardAbrufen();
    } catch (fehler) {
      const archivGesperrt = fehler.message.startsWith("ARCHIV_UNGEKLAERT:");
      if (!archivGesperrt && fehler.code !== "WIEDERHERSTELLUNG_OFFEN") throw fehler;
      const status = await apiAnfrage("eltern_sicherung");
      if (!status.wiederherstellung && !archivGesperrt) {
        await dashboardAbrufen();
      } else {
        Eltern.daten = null;
        Eltern.tagesdaten = null;
        wiederanlauf = true;
      }
    }

    let gespeichert = true;

    if (merken) {

      gespeichert = speicherSchreiben(
        STORAGE.zugang,
        Eltern.schluessel
      );

    } else {

      speicherLoeschen(STORAGE.zugang);

    }

    $("elternSchluessel").value = "";

    $("anmeldung").hidden = true;
    $("elternApp").hidden = false;
    quarantaeneWarnungAktualisieren();

    Eltern.geaendert = false;

    if (wiederanlauf) {
      await seiteAnzeigen("verwaltungsseite", true);
      $("datenverwaltungDetails").open = true;
    } else {
      seiteAnzeigen("startseite", true);
      allesAnzeigen();
    }

    if (!gespeichert) {

      meldung(
        "appMeldung",
        "Die Anmeldung konnte nicht dauerhaft gespeichert werden.",
        "hinweis"
      );

    }

  } catch (fehler) {

    Eltern.schluessel = "";
    Eltern.daten = null;
  Eltern.tagesdaten = null;

    $("elternApp").hidden = true;
    $("anmeldung").hidden = false;

    if (fehler.zugangVerweigert) {

      speicherLoeschen(STORAGE.zugang);

    }

    meldung(
      "loginMeldung",
      fehler.message,
      "fehler"
    );

    } finally {

    beschaeftigtSetzen(false);

    elternHistorieAnzeigeAktualisieren();

    $("loginButton").disabled = false;

    textSetzen(
      "loginButton",
      "Anmelden"
    );

  }

}

async function abmelden(erzwungen = false) {
  if (
    !erzwungen &&
    !(await aenderungenVerwerfen())
  ) return;

  fachVerwaltungEntwurf=null; fachVerwaltungGespeichert=null;
  document.getElementById("fachVerwaltungListe").replaceChildren();
  document.getElementById("fachVerwaltungSpeichern").disabled=true;

  speicherLoeschen(STORAGE.zugang);

  Eltern.schluessel = "";
  Eltern.daten = null;
  Eltern.tagesdaten = null;
  Eltern.geaendert = false;
  Eltern.zeitraum = "heute";
  Eltern.fachansicht = "statistik";
  Eltern.fach = "mathematik";

  $("elternApp").hidden = true;
  $("anmeldung").hidden = false;

  $("elternSchluessel").value = "";
  $("zugangMerken").checked = false;

  meldung("loginMeldung", "");
  meldung("appMeldung", "");
  meldung("speicherMeldung", "");

    verwaltungsreglerZuruecksetzen();

  elternLernzeitzielZuruecksetzen();

    elternHistorieAnzeigeAktualisieren();

  // Zeitübersicht bei Abmeldung einklappen.

  const zeituebersicht =
    $("startseite").querySelector("details");

  if (zeituebersicht) {

    zeituebersicht.open = false;

  }

  // Das Erscheinungsbild bleibt erhalten.

}

/* =========================================================
   08 – NAVIGATION
   ========================================================= */

function aenderungenVorhanden() {

  if (Eltern.geaendert) {

    return true;

  }

  return [...Eltern.verwaltungsregler.values()]

    .some(regler => regler.geaendert());

}

function aenderungenZuruecksetzen() {
  Eltern.geaendert = false;
  einstellungenAnzeigen();
  verwaltungsreglerVerwerfen();
  gewichtungAktualisieren();
  meldung("speicherMeldung", "");
}

async function aenderungenVerwerfen() {
  if (!aenderungenVorhanden()) return true;
  if (Eltern.beschaeftigt) return false;
  const dialog = $("aenderungenDialog");
  if (dialog.open) return false;
  const wahl = await LerntrainerUI.dialogEntscheidung(dialog, "cancel");
  if (wahl === "discard") {
    aenderungenZuruecksetzen();
    return true;
  }
  if (wahl !== "save") return false;
  if (Eltern.geaendert && !(await einstellungenSpeichern())) return false;
  for (const regler of Eltern.verwaltungsregler.values()) {
    if (regler.geaendert()) await regler.speichern();
  }
  return !aenderungenVorhanden();
}

function fachSpeicherleisteAktualisieren() {
  $("fachSpeicherleiste").hidden = !(Eltern.seite === "fachseite" && Eltern.fachansicht === "einstellungen");
}

async function seiteAnzeigen(
  seite,
  erzwungen = false
) {

  if (
    !erzwungen &&
    !(await aenderungenVerwerfen())
  ) return;

  Eltern.seite = seite;
  fachSpeicherleisteAktualisieren();
  elternBereicheSchliessen();

  [
    "startseite",
    "fachseite",
    "verwaltungsseite",
    "platzhalterseite"
  ].forEach(id => {

    $(id).hidden = id !== seite;

  });

  $("zurueckButton").hidden =
    seite === "startseite";

  $("verwaltungButton").hidden =
    seite === "verwaltungsseite";

  if (seite === "startseite") {

    textSetzen(
      "seitenTitel",
      "Lerntrainer"
    );

  } else if (seite === "fachseite") {

    const fach = aktuellesFach();

    textSetzen(
      "seitenTitel",
      fach ? fach.name : "Schulfach"
    );

  } else if (seite === "platzhalterseite") {
    textSetzen("seitenTitel", Eltern.platzhalterName);
  } else {

    textSetzen(
      "seitenTitel",
      "Verwaltung"
    );

    verwaltungAnzeigen();

  }

  window.scrollTo(0, 0);

}

function aktuellesFach() {

  return Eltern.daten?.faecher.find(
    fach => fach.id === Eltern.fach
  );

}

async function fachOeffnen(id) {

  if (Eltern.beschaeftigt) return;

  if (!(await aenderungenVerwerfen())) return;

  const platzhalter = ELTERN_PLATZHALTER.find(f => f.id === id);
  if (platzhalter && !Eltern.daten.faecher.some(f => f.id === id)) {
    Eltern.platzhalterName = platzhalter.name;
    seiteAnzeigen("platzhalterseite", true);
    return;
  }
  Eltern.fach = id;

  fachAnzeigen();

  fachansichtAnzeigen(
    "statistik",
    true
  );

  seiteAnzeigen(
    "fachseite",
    true
  );

}

async function fachansichtAnzeigen(
  ansicht,
  erzwungen = false
) {

  if (
    !erzwungen &&
    !(await aenderungenVerwerfen())
  ) return;

  Eltern.fachansicht = ansicht;
  fachSpeicherleisteAktualisieren();
  elternBereicheSchliessen();

  $("fachStatistik").hidden =
    ansicht !== "statistik";

  $("fachSchwaechen").hidden =
    ansicht !== "schwaechen";

  $("fachEinstellungen").hidden =
    ansicht !== "einstellungen";

  document.querySelectorAll(
    "[data-fachansicht]"
  ).forEach(button => {

    const aktiv =
      button.dataset.fachansicht === ansicht;

    button.classList.toggle(
      "aktiv",
      aktiv
    );

    button.setAttribute(
      "aria-pressed",
      String(aktiv)
    );

  });

}

/* =========================================================
   09 – DASHBOARD UND DATENAKTUALISIERUNG
   ========================================================= */

async function dashboardAbrufen(fachlisteAktualisieren = false) {

  const historie =

    typeof ElternHistorie !== "undefined"

      ? ElternHistorie

      : null;

  const datum = historie

    ? historie.datum || historie.heute()

    : null;

  const ergebnis = await elternDashboardDatenAbrufen(

    apiAnfrage,

    Eltern.zeitraum,

    datum,

    historie

  );

  // Tageswerte separat abrufen, ohne den gewählten Statistikzeitraum zu ändern.
  const istHeute = Eltern.zeitraum === "heute" && (!historie || datum === historie.heute());
  let tagesdaten = ergebnis.daten;
  if (!istHeute) {
    const tag = await elternDashboardDatenAbrufen(
      (aktion, methode = "GET", daten = null) => apiAnfrage(aktion, methode, {...daten, zeitraumOverride: "heute"}),
      "heute", historie ? historie.heute() : null, historie
    );
    tagesdaten = tag.daten;
  }
  if (historie) {

    if (ergebnis.historisch) {

      historie.uebernehmen(ergebnis.daten);

    } else {

      historie.zuruecksetzen();

    }

  }

  if (!fachVerwaltungEntwurf || fachlisteAktualisieren) await fachVerwaltungLaden(fachlisteAktualisieren);
  Eltern.tagesdaten = tagesdaten;
  Eltern.daten = ergebnis.daten;
  return ergebnis.daten;

}

async function dashboardLaden(fachlisteAktualisieren = false) {

  if (Eltern.beschaeftigt) return false;

  beschaeftigtSetzen(true);

  meldung("appMeldung", "");

  try {

    await dashboardAbrufen(fachlisteAktualisieren);

    allesAnzeigen();

    return true;

  } catch (fehler) {
    if (fehler.message.startsWith("ARCHIV_UNGEKLAERT:")) {
      $("archivStartHinweis").hidden = true;
      document.querySelector("#startseite .zeituebersicht").hidden = true;
      if (typeof ElternHistorie !== "undefined") ElternHistorie.zuruecksetzen();
    }

    if (!zugangsfehlerBehandeln(fehler)) {

      meldung(
        "appMeldung",
        fehler.message,
        "fehler"
      );

    }

    return false;

  } finally {

    beschaeftigtSetzen(false);

    elternHistorieAnzeigeAktualisieren();

  }

}

function allesAnzeigen() {

  if (!Eltern.daten) return;

  zeitraumButtonsAktualisieren();

  zeitdashboardAnzeigen();
  archivKonfliktHinweis();

  fachKachelnAnzeigen($("fachKacheln"), elternKachelZustand());

  fachAnzeigen();

  verwaltungAnzeigen();

  elternHistorieAnzeigeAktualisieren();

}

/* =========================================================
   10 – ZEITRAUMAUSWAHL
   ========================================================= */

function zeitraumButtonsAktualisieren() {

  document.querySelectorAll(
    "[data-zeitraum]"
  ).forEach(button => {

    const aktiv =
      button.dataset.zeitraum ===
      Eltern.zeitraum;

    button.classList.toggle(
      "aktiv",
      aktiv
    );

    button.setAttribute(
      "aria-pressed",
      String(aktiv)
    );

  });

}

async function zeitraumWaehlen(zeitraum) {

  if (Eltern.beschaeftigt) return;

  /* -----------------------------------------------------
     Historiennavigation – Backend ab Version 1.5.2
     ----------------------------------------------------- */

  if (

    typeof ElternHistorie !== "undefined" &&

    Eltern.daten?.diagramm &&

    Eltern.daten?.kalender

  ) {

    const typ = zeitraum === "heute"
      ? "tag"
      : zeitraum;

    const datum = zeitraum === "heute"
      ? ElternHistorie.heute()
      : ElternHistorie.datum ||
        ElternHistorie.heute();

    return await ElternHistorie.wechseln(
      typ,
      datum
    );

  }

  /* -----------------------------------------------------
     Bisherige Navigation – Backend Version 1.5
     ----------------------------------------------------- */

  if (zeitraum === Eltern.zeitraum) return;

  if (!(await aenderungenVerwerfen())) return;

  const vorher = Eltern.zeitraum;

  Eltern.zeitraum = zeitraum;

  zeitraumButtonsAktualisieren();

  const ok = await dashboardLaden();

  if (!ok && Eltern.schluessel) {

    Eltern.zeitraum = vorher;

    zeitraumButtonsAktualisieren();

  }

}

/* =========================================================
   11 – STATISTIKBALKEN
   ========================================================= */

function statistikBalken(
  container,
  name,
  wert,
  prozentwert,
  farbe = "var(--blau)",
  info = "",
  schwaeche = false
) {

  const eintrag = elementErstellen(
    "div",
    schwaeche
      ? "balken-eintrag schwaeche-eintrag"
      : "balken-eintrag"
  );

  const kopf = elementErstellen(
    "div",
    "balken-kopf"
  );

  kopf.appendChild(
    elementErstellen("span", "", name)
  );

  kopf.appendChild(
    elementErstellen("span", "", wert)
  );

  const hintergrund = elementErstellen(
    "div",
    "balken-hintergrund"
  );

  const fuellung = elementErstellen(
    "div",
    "balken-fuellung"
  );

  fuellung.style.width =
    prozent(prozentwert) + "%";

  fuellung.style.background = farbe;

  hintergrund.appendChild(fuellung);

  eintrag.appendChild(kopf);
  eintrag.appendChild(hintergrund);

  if (info) {

    eintrag.appendChild(
      elementErstellen(
        "div",
        "balken-info",
        info
      )
    );

  }

  container.appendChild(eintrag);

}

/* =========================================================
   12 – ZEITDASHBOARD
   ========================================================= */

let archivAnfrageOffen = false;
let archivLetzteEntscheidung = null;
let archivAufklappenBearbeitet = false;
let archivLadeStand = 0;
let archivKonfliktSeite = 0;

function archivKonfliktHinweis() {
  const anzahl = Eltern.daten?.offeneArchivkonflikte || 0;
  $("archivStartHinweis").hidden = anzahl === 0;
  textSetzen("archivStartText", anzahl === 1
    ? "1 Zeitkonflikt bearbeiten" : anzahl + " Zeitkonflikte bearbeiten");
}

async function archivVerwaltungLaden(oeffnen = false, seite = 0) {
  const details = $("datenverwaltungDetails");
  if (!details.open) return;
  const stand = ++archivLadeStand;
  $("archivKonfliktButton").hidden = true;
  $("archivKonfliktBereich").hidden = true;
  meldung("archivMeldung", "");
  try {
    const daten = await apiAnfrage("eltern_archiv", "GET", { konflikte: oeffnen ? "seite" : "status", seite });
    if (stand !== archivLadeStand || !details.open) return;
    textSetzen("archivAutomatikStatus", daten.integritaetsfehler
      ? "Gesperrt" : (daten.automatikAktiv ? "Aktiv" : "Inaktiv"));
    textSetzen("archivLetzterErfolg", daten.letzterErfolg
      ? new Intl.DateTimeFormat("de-DE", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Berlin" })
        .format(new Date(daten.letzterErfolg)) : "Noch kein Lauf erfasst");
    textSetzen("archivOffeneKonflikte", String(daten.offeneKonflikte));
    if (Eltern.daten) {
      Eltern.daten.offeneArchivkonflikte = daten.offeneKonflikte;
      archivKonfliktHinweis();
    }
    if (daten.integritaetsfehler) {
      meldung("archivMeldung", daten.integritaetsfehler, "fehler");
      return;
    }
    $("archivKonfliktButton").hidden = !daten.offeneKonflikte || oeffnen;
    $("archivKonfliktBereich").hidden = !oeffnen || !daten.gruppen.length;
    if (oeffnen) {
      archivKonfliktSeite = daten.seite ?? 0;
      const seiten = daten.seiten ?? 1;
      $("archivSeitenNavigation").hidden = seiten <= 1;
      $("archivVorherigeSeite").disabled = archivKonfliktSeite === 0;
      $("archivNaechsteSeite").disabled = archivKonfliktSeite >= seiten - 1;
      textSetzen("archivSeitenstand", "Seite " + (archivKonfliktSeite + 1) + " von " + seiten);
      archivKonflikteAnzeigen(daten.gruppen, seiten > 1);
    }
  } catch (fehler) {
    if (stand === archivLadeStand && details.open) {
      meldung("archivMeldung", fehler.message, "fehler");
    }
  }
}

function archivZeitTeile(millisekunden) {
  const sekunden = Math.floor(millisekunden / 1000);
  return { minuten: Math.floor(sekunden / 60), sekunden: sekunden % 60 };
}

function archivZeitText(millisekunden) {
  const { minuten, sekunden } = archivZeitTeile(millisekunden);
  return minuten + " Min. " + sekunden + " Sek.";
}

function archivZielMillis(minutenText, sekundenText, bisherMillis) {
  if (!/^\d+$/.test(minutenText) || !/^\d+$/.test(sekundenText)) return null;
  const minuten = Number(minutenText);
  const sekunden = Number(sekundenText);
  if (sekunden > 59 || minuten > 1440 || (minuten === 1440 && sekunden !== 0)) return null;
  const vorher = archivZeitTeile(bisherMillis);
  return minuten === vorher.minuten && sekunden === vorher.sekunden
    ? bisherMillis : (minuten * 60 + sekunden) * 1000;
}

function archivZeitEingabe(titel, wert, maximum, gesperrt) {
  const label = elementErstellen("label", "", titel);
  const eingabe = document.createElement("input");
  eingabe.type = "number";
  eingabe.inputMode = "numeric";
  eingabe.required = true;
  eingabe.min = "0";
  eingabe.max = String(maximum);
  eingabe.step = "1";
  eingabe.value = String(wert);
  eingabe.disabled = gesperrt;
  eingabe.addEventListener("input", () => eingabe.setCustomValidity(""));
  label.append(eingabe);
  return { label, eingabe };
}

function archivKonflikteAnzeigen(gruppen, mehrereSeiten = false) {
  const liste = $("archivKonfliktListe");
  liste.replaceChildren();
  const kontrollfelder = new Map();
  const auswahlButton = $("archivAlleAuswaehlen");
  const verwerfenButton = $("archivAlleVerwerfen");
  const ausgewaehlt = () => gruppen.filter(gruppe => kontrollfelder.get(gruppe).checked);

  function sammelaktionenAktualisieren() {
    const anzahl = ausgewaehlt().length;
    const alle = anzahl > 0 && anzahl === gruppen.length;
    auswahlButton.textContent = mehrereSeiten ? (alle ? "Seite abwählen" : "Seite auswählen")
      : (alle ? "Alle abwählen" : "Alle auswählen");
    verwerfenButton.disabled = anzahl === 0;
  }

  auswahlButton.onclick = () => {
    const markieren = ausgewaehlt().length !== gruppen.length;
    for (const feld of kontrollfelder.values()) feld.checked = markieren;
    sammelaktionenAktualisieren();
  };
  verwerfenButton.onclick = async () => {
    const auswahl = ausgewaehlt();
    const frage = auswahl.length === 1
      ? "Diesen ausgewählten Zeitkonflikt verwerfen?"
      : "Alle " + auswahl.length + " ausgewählten Zeitkonflikte verwerfen?";
    if (auswahl.length && await anwendungsDialogOeffnen("Zeitkonflikte verwerfen", {
      text: frage, typ: "hinweis", bestaetigen: "Verwerfen", gefahr: true
    })) archivEntscheiden("verwerfen", auswahl);
  };

  for (const gruppe of gruppen) {
    const [datum, fach, kategorie, modus, bereich] = gruppe.merkmale;
    const fachName = Eltern.daten?.faecher.find(eintrag => eintrag.id === fach)?.name || fach;
    const titel = [datumText(datum), fachName, kategorie, {tag:"Tagestraining",frei:"Freies Üben"}[modus],
      {training:"Training",menue:"Menü",pause:"Pause"}[bereich]].filter(Boolean).join(" · ");
    const karte = elementErstellen("section", "archiv-konfliktkarte");
    const ueberschrift = elementErstellen("h3", "", titel);
    const beschreibung = elementErstellen("p", "kleintext",
      "Erfasst: " + archivZeitText(gruppe.bisherMillis) +
      " · Ungeklärt: " + (gruppe.mehrdeutig ? "Mehrdeutig" :
        archivZeitText(gruppe.ungeklaertMillis)) +
      " · Buchungen: " + gruppe.anzahlBuchungen);
    const vorher = archivZeitTeile(gruppe.bisherMillis);
    const minuten = archivZeitEingabe("Minuten", vorher.minuten, 1440, gruppe.zuordnungMehrdeutig);
    const sekunden = archivZeitEingabe("Sekunden", vorher.sekunden, 59, gruppe.zuordnungMehrdeutig);
    const eingabefelder = elementErstellen("fieldset", "archiv-zielzeit");
    eingabefelder.append(elementErstellen("legend", "", "Korrigierte Gesamtzeit"),
      minuten.label, sekunden.label);
    const uebernehmen = elementErstellen("button", "button archiv-uebernehmen", "Zeit übernehmen");
    uebernehmen.type = "button";
    uebernehmen.disabled = gruppe.zuordnungMehrdeutig;
    uebernehmen.onclick = () => {
      minuten.eingabe.setCustomValidity("");
      sekunden.eingabe.setCustomValidity("");
      if (!minuten.eingabe.reportValidity() || !sekunden.eingabe.reportValidity()) return;
      const zielMillis = archivZielMillis(minuten.eingabe.value, sekunden.eingabe.value, gruppe.bisherMillis);
      if (zielMillis === null) {
        sekunden.eingabe.setCustomValidity("Bitte ganze Minuten und Sekunden bis insgesamt 24 Stunden eingeben.");
        sekunden.eingabe.reportValidity();
        return;
      }
      archivEntscheiden("uebernehmen", [gruppe], zielMillis);
    };
    const verwerfen = elementErstellen("button", "button sekundaer", "Verwerfen");
    verwerfen.type = "button";
    verwerfen.onclick = () => archivEntscheiden("verwerfen", [gruppe]);
    const aktionen = elementErstellen("div", "archiv-aktionen");
    aktionen.append(uebernehmen, verwerfen);
    const auswahl = document.createElement("input");
    auswahl.type = "checkbox";
    auswahl.setAttribute("aria-label", titel + " zum gesammelten Verwerfen auswählen");
    kontrollfelder.set(gruppe, auswahl);
    const auswahlText = elementErstellen("label", "archiv-sammelauswahl", " Auswählen");
    auswahlText.prepend(auswahl);
    auswahl.onchange = sammelaktionenAktualisieren;
    karte.append(ueberschrift, beschreibung);
    if (gruppe.gruende?.includes("NEGATIVE_KORREKTUR")) {
      karte.append(elementErstellen("p", "kleintext", "Die korrigierte Gesamtzeit liegt unter null."));
    }
    if (gruppe.zuordnungMehrdeutig) karte.append(elementErstellen("p", "kleintext", "Zeitgruppe nicht eindeutig."));
    karte.append(eingabefelder, aktionen, auswahlText);
    liste.append(karte);
  }
  sammelaktionenAktualisieren();
}

async function archivEntscheiden(aktion, gruppen, zielMillis) {
  if (archivAnfrageOffen || !gruppen.length) return;
  const auswahl = gruppen.map(({ key, stand }) => ({ key, stand }));
  const daten = { aktion, auswahl };
  if (aktion === "uebernehmen") daten.zielMillis = zielMillis;
  const signatur = JSON.stringify(daten);
  if (archivLetzteEntscheidung?.signatur !== signatur) {
    archivLetzteEntscheidung = { signatur, id: crypto.randomUUID() };
  }
  archivAnfrageOffen = true;
  $("archivKonfliktBereich").inert = true;
  try {
    await apiAnfrage("eltern_archiv", "POST", { ...daten, id: archivLetzteEntscheidung.id });
    archivLetzteEntscheidung = null;
    await dashboardLaden();
    await archivVerwaltungLaden(true, archivKonfliktSeite);
  } catch (fehler) {
    if (fehler.message.startsWith("DATENSTAND_VERAENDERT:")) {
      archivLetzteEntscheidung = null;
      await archivVerwaltungLaden(true, archivKonfliktSeite);
    }
    meldung("archivMeldung", fehler.message, "fehler");
  } finally {
    archivAnfrageOffen = false;
    $("archivKonfliktBereich").inert = false;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const details = $("datenverwaltungDetails");
  details.addEventListener("toggle", () => {
    if (!details.open) {
      archivAufklappenBearbeitet = false;
      archivLadeStand++;
      return;
    }
    if (archivAufklappenBearbeitet) return;
    archivAufklappenBearbeitet = true;
    archivVerwaltungLaden();
  });
  $("archivKonfliktButton").onclick = () => archivVerwaltungLaden(true);
  $("archivVorherigeSeite").onclick = () => archivVerwaltungLaden(true, archivKonfliktSeite - 1);
  $("archivNaechsteSeite").onclick = () => archivVerwaltungLaden(true, archivKonfliktSeite + 1);
  $("archivStartHinweis").onclick = async () => {
    await seiteAnzeigen("verwaltungsseite");
    if (Eltern.seite !== "verwaltungsseite") return;
    archivAufklappenBearbeitet = true;
    details.open = true;
    $("datenverwaltung").scrollIntoView({ block: "start" });
    await archivVerwaltungLaden(true);
  };
});

let sicherungAnfrageAktiv = false;
let sicherungAnzahl = 0;
let sicherungWiederherstellungId = null;
let sicherungResetOffen = false;
const sicherungVorgangstitel = {
  erstellen: ["Datensicherung erstellen", "Der aktuelle Datenstand wird geprüft und gesichert."],
  importieren: ["Sicherungskopie importieren", "Die ausgewählte Datei wird gelesen und geprüft."],
  wiederherstellen: ["Datensicherung wiederherstellen", "Eine Vorsicherung wird erstellt und der ausgewählte Datenstand übernommen."],
  fortsetzen: ["Wiederherstellung fortsetzen", "Der gespeicherte Wiederanlaufzustand wird geprüft."],
  abbrechen: ["Vorherigen Datenstand zurücksichern", "Die Vorsicherung wird geprüft und zurückgesichert."],
  reset: ["Lerndaten werden zurückgesetzt", "Der aktuelle Datenstand wird zuerst gesichert und geprüft."],
};
const sicherungOffenerVorgangKey = "lerntrainer.sicherung.vorgang." + elternUmgebung.mode;
let sicherungOffenerVorgang = null;
try {
  const gespeichert = JSON.parse(sessionStorage.getItem(sicherungOffenerVorgangKey));
  if (gespeichert && Object.hasOwn(sicherungVorgangstitel, gespeichert.aktion) &&
      /^\d{13}\.[a-f\d-]{36}$/i.test(gespeichert.id)) sicherungOffenerVorgang = gespeichert;
} catch { /* Bei gesperrtem Browserspeicher gilt der Schutz für das aktuelle Dokument. */ }

function sicherungOffenenVorgangSetzen(vorgang) {
  sicherungOffenerVorgang = vorgang;
  $("sicherungStatusPruefen").hidden = !vorgang;
  try {
    if (vorgang) sessionStorage.setItem(sicherungOffenerVorgangKey, JSON.stringify(vorgang));
    else sessionStorage.removeItem(sicherungOffenerVorgangKey);
  } catch { /* Die serverseitige Vorgangs-ID bleibt wirksam. */ }
}

async function anwendungsDialogOeffnen(titel, {
  text = "", typ = "", bestaetigen, beschreibung = false, details, gefahr = false
} = {}) {
  const dialog = $("sicherungDialog");
  if (dialog.open) return null;

  const eingabe = $("sicherungBeschreibung");
  const abbrechen = $("sicherungDialogAbbrechen");
  const ok = $("sicherungDialogBestaetigen");
  textSetzen("sicherungDialogTitel", titel);
  meldung("sicherungDialogText", text, typ);
  const inhalt = $("sicherungDialogDetails");
  inhalt.replaceChildren(...(details ? [details] : []));
  inhalt.hidden = !details;
  $("sicherungBeschreibungFeld").hidden = !beschreibung;
  eingabe.disabled = !beschreibung;
  eingabe.value = "";
  abbrechen.hidden = !bestaetigen;
  abbrechen.onclick = () => LerntrainerUI.dialogSchliessen(dialog, "abbrechen");
  ok.textContent = bestaetigen || "OK";
  ok.classList.toggle("primaer", !gefahr);
  ok.classList.toggle("gefahr", gefahr);
  const wahl = await LerntrainerUI.dialogEntscheidung(dialog, "abbrechen",
    beschreibung ? eingabe : bestaetigen ? abbrechen : ok);
  inhalt.replaceChildren();
  inhalt.hidden = true;
  if (wahl !== "bestaetigen") return null;
  return beschreibung ? eingabe.value : true;
}

function quarantaeneLesen(speicher = localStorage) {
  const umgebung = { prod: "PROD" }[elternUmgebung.mode];
  if (!umgebung) throw new Error("Unbekannte Umgebung.");
  const prefix = "lerntrainer.quarantaene.v1." + elternUmgebung.mode + ".";
  const eintraege = new Map();
  const anzahl = { antwort: 0, zeit: 0 };
  let unlesbar = 0;
  for (const key of Object.keys(speicher)) {
    if (!key.startsWith(prefix)) continue;
    const text = speicher.getItem(key);
    if (text === null) continue;
    try {
      const { umgebung: herkunft, art } = JSON.parse(text);
      if (herkunft !== umgebung || !["antwort", "zeit"].includes(art)) {
        unlesbar++;
        continue;
      }
      eintraege.set(key, text);
      anzahl[art]++;
    } catch {
      unlesbar++;
    }
  }
  return { eintraege, anzahl, unlesbar };
}

function quarantaeneWarnungAktualisieren() {
  const warnung = $("quarantaeneWarnung");
  const status = $("quarantaeneStatusAnzahl");
  const bearbeiten = $("quarantaeneBearbeiten");
  try {
    const { eintraege, unlesbar } = quarantaeneLesen();
    const anzahl = eintraege.size;
    const warntext = anzahl === 1 ? "1 zurückgewiesene Buchung" : anzahl + " zurückgewiesene Buchungen";
    textSetzen("quarantaeneWarntext", unlesbar
      ? (anzahl ? warntext + " · Quarantäne teilweise unlesbar" : "Quarantäne nicht lesbar")
      : warntext);
    warnung.hidden = anzahl === 0 && unlesbar === 0;
    status.textContent = unlesbar ? (anzahl ? "Mind. " + anzahl : "Nicht lesbar") : String(anzahl);
    status.classList.toggle("quarantaene-auffaellig", anzahl > 0 || unlesbar > 0);
    bearbeiten.hidden = anzahl === 0;
  } catch {
    textSetzen("quarantaeneWarntext", "Zurückgewiesene Buchungen konnten nicht geprüft werden");
    warnung.hidden = false;
    status.textContent = "Nicht lesbar";
    status.classList.add("quarantaene-auffaellig");
    bearbeiten.hidden = true;
  }
}

function quarantaeneVerwerfen(eintraege, speicher = localStorage) {
  let fehlgeschlagen = false;
  for (const [key, text] of eintraege) {
    try {
      if (speicher.getItem(key) === text) speicher.removeItem(key);
    } catch {
      fehlgeschlagen = true;
    }
  }
  const rest = quarantaeneLesen(speicher);
  if (fehlgeschlagen || [...eintraege].some(([key, text]) => rest.eintraege.get(key) === text)) {
    throw new Error("Nicht alle ausgewählten Buchungen konnten verworfen werden.");
  }
}

async function quarantaeneDialogOeffnen() {
  const schluessel = Eltern.schluessel;
  if (!schluessel || $("elternApp").hidden) return;
  try {
    const { eintraege, anzahl, unlesbar } = quarantaeneLesen();
    if (!eintraege.size) {
      if (unlesbar) throw new Error("Quarantäne unlesbar.");
      return;
    }
    const details = document.createDocumentFragment();
    const liste = elementErstellen("dl", "quarantaene-anzahl");
    for (const [art, name] of [["antwort", "Aufgabenbuchungen"], ["zeit", "Zeitbuchungen"]]) {
      const zeile = elementErstellen("div");
      zeile.append(elementErstellen("dt", "", name), elementErstellen("dd", "", String(anzahl[art])));
      liste.append(zeile);
    }
    details.append(liste,
      elementErstellen("p", "", "Diese Buchungen stammen aus einem veralteten Datenstand und müssen verworfen werden."));
    if (unlesbar) details.append(elementErstellen("p", "meldung fehler",
      "Weitere Einträge konnten nicht gelesen werden und bleiben gespeichert."));
    details.append(
      elementErstellen("p", "meldung erfolg",
        "Sobald alle zurückgewiesenen Buchungen verworfen sind, verschwindet die Warnmeldung. " +
        "Lade danach den Lerntrainer neu, damit er mit dem aktuellen Datenstand weiterarbeiten kann."));
    const bestaetigt = await anwendungsDialogOeffnen("Zurückgewiesene Buchungen", {
      text: "Aufgrund eines veralteten Datenstands konnten folgende Buchungen nicht übernommen werden:",
      details, bestaetigen: "Verwerfen", gefahr: true
    });
    if (bestaetigt && Eltern.schluessel === schluessel && !$("elternApp").hidden) {
      quarantaeneVerwerfen(eintraege);
    }
  } catch {
    quarantaeneWarnungAktualisieren();
    await anwendungsDialogOeffnen("Quarantäne konnte nicht bearbeitet werden", {
      text: "Die Buchungen konnten nicht vollständig gelesen oder verworfen werden. " +
        "Verbliebene Buchungen bleiben in diesem Browser gespeichert.",
      typ: "fehler"
    });
  } finally {
    quarantaeneWarnungAktualisieren();
  }
}

async function sicherungBestaetigen(aktion, titel, text, daten = {}) {
  if (await anwendungsDialogOeffnen(titel, { text, bestaetigen: titel, gefahr: aktion === "reset" })) {
    await sicherungAnfrage(aktion, { ...daten, bestaetigt: true });
  }
}

function sicherungsListeOeffnen(offen) {
  $("sicherungListe").hidden = !offen;
  const schalter = $("sicherungListeSchalter");
  schalter.setAttribute("aria-expanded", String(offen));
  schalter.textContent = "Datensicherungen " + (offen ? "ausblenden" : "einblenden") +
    " (" + sicherungAnzahl + ")";
}

function sicherungExportDateiname(datei, vorsicherung = false, elternZugang = "") {
  const teile = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
  }).formatToParts(new Date(datei.erstelltAm)).map(({ type, value }) => [type, value]));
  const umgebung = { PROD: "PROD" }[datei.umgebung];
  const art = vorsicherung ? "Vorsicherung" : datei.art === "automatisch" ? "Automatisch" : "Manuell";
  let beschreibung = String(datei.beschreibung || "");
  if (vorsicherung && beschreibung === "Vorsicherung vor Wiederherstellung") beschreibung = "";
  if (elternZugang) beschreibung = beschreibung.replaceAll(elternZugang, "");
  beschreibung = beschreibung.normalize("NFC").replace(/[^\p{L}\p{N}-]+/gu, "_")
    .replace(/^[_-]+|[_-]+$/g, "");
  beschreibung = Array.from(beschreibung).slice(0, 36).join("").replace(/[_-]+$/g, "");
  return ["Lerntrainer", `${teile.year}-${teile.month}-${teile.day}`,
    `${teile.hour}-${teile.minute}-${teile.second}`, umgebung, art,
    datei.integritaet?.status === "REPARATUR" && "Reparatursicherung",
    beschreibung, datei.id.replace(/-/g, "").slice(0, 12)].filter(Boolean).join("_") + ".json";
}

function sicherungExportieren(datei, vorsicherung) {
  const blob = new Blob([JSON.stringify(datei)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = sicherungExportDateiname(datei, vorsicherung, Eltern.schluessel);
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function sicherungExportBestaetigen(datei) {
  const bestaetigt = await anwendungsDialogOeffnen("Sicherungskopie exportieren", {
    text: "Die ausgewählte Datensicherung wird als Datei auf deinem Gerät gespeichert. " +
      "Die Datei enthält persönliche Lerndaten und ist nicht verschlüsselt.",
    bestaetigen: "Exportieren"
  });
  if (bestaetigt) {
    await sicherungAnfrage("export", { id: datei.id, bestaetigt: true }, false, datei.art === "vorsicherung");
  }
}

function sicherungSymbol(pfadDaten) {
  const svgNamensraum = "http://www.w3.org/2000/svg";
  const symbol = document.createElementNS(svgNamensraum, "svg");
  symbol.setAttribute("viewBox", "0 0 24 24");
  symbol.setAttribute("aria-hidden", "true");
  const pfad = document.createElementNS(svgNamensraum, "path");
  pfad.setAttribute("d", pfadDaten);
  symbol.append(pfad);
  return symbol;
}

function sicherungPapierkorb(datei, beschriftung) {
  const knop = elementErstellen("button", "icon-button sicherung-papierkorb");
  knop.type = "button";
  knop.title = "Sicherung löschen";
  knop.setAttribute("aria-label", "Sicherung löschen: " + beschriftung);
  knop.append(sicherungSymbol("M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 3v7m4-7v7"));
  knop.onclick = () => sicherungBestaetigen("loeschen", "Löschen",
    "Diese Sicherung wird dauerhaft gelöscht.", { id: datei.id });
  return knop;
}

function sicherungenAnzeigen(daten) {
  const zeit = new Intl.DateTimeFormat("de-DE", {
    dateStyle: "short", timeStyle: "short", timeZone: "Europe/Berlin"
  });
  const liste = $("sicherungListe");
  const vorherOffen = new Set([...liste.querySelectorAll("details[open]")].map(e => e.dataset.sicherung));
  liste.replaceChildren();
  sicherungAnzahl = daten.dateien.length;
  textSetzen("sicherungLetzterErfolg", daten.letzterErfolg
    ? zeit.format(new Date(daten.letzterErfolg)) : "Noch keine Sicherung");
  meldung("sicherungWarnung", daten.hinweis === "KONFLIKTE"
    ? "Automatische Sicherung wartet auf Konfliktbehebung."
    : daten.hinweis ? "Automatische Sicherung fehlgeschlagen. Der nächste Lauf versucht es erneut." : "",
  "hinweis");
  $("sicherungWiederanlauf").hidden = !daten.wiederherstellung;
  sicherungWiederherstellungId = daten.wiederherstellungId || null;
  sicherungResetOffen = daten.resetOffen === true;
  $("lerndatenReset").disabled = daten.wiederherstellung;
  $("sicherungErstellen").disabled = daten.wiederherstellung;
  $("sicherungImport").disabled = daten.wiederherstellung;
  textSetzen("sicherungFortsetzen", daten.resetOffen ? "Lerndaten-Reset fortsetzen" : "Wiederherstellung fortsetzen");
  textSetzen("sicherungAbbrechen", daten.resetOffen ? "Lerndaten-Reset abbrechen" : "Wiederherstellung abbrechen");
  if (daten.wiederherstellung) {
    meldung("sicherungMeldung", daten.resetOffen
      ? "Ein Lerndaten-Reset ist offen. Bitte fortsetzen oder abbrechen."
      : "Eine Wiederherstellung ist offen. Bitte fortsetzen oder abbrechen.", "hinweis");
  } else if (sicherungOffenerVorgang) {
    meldung("sicherungMeldung", "Der letzte Sicherungsvorgang ist noch ungeklärt. Bitte zuerst den Vorgangsstatus prüfen.", "hinweis");
  }
  for (const datei of daten.dateien) {
    const eintrag = elementErstellen("div", "sicherung-eintrag" + (datei.loeschbar ? " sicherung-loeschbar" : ""));
    const details = elementErstellen("details", "");
    details.dataset.sicherung = datei.id;
    details.open = vorherOffen.has(datei.id);
    const art = datei.importiert ? "Importiert" :
      ({ automatisch: "Automatisch", manuell: "Manuell", vorsicherung: "Vorsicherung" })[datei.art];
    const gesund = datei.integritaet.status === "OK";
    const zusammenfassung = [
      zeit.format(new Date(datei.erstelltAm)), art, datei.beschreibung,
      gesund ? "Integrität geprüft" : "Fehlerbehaftete Reparatursicherung"
    ].filter(Boolean).join(" · ");
    details.append(elementErstellen("summary", "", zusammenfassung));
    if (datei.importiert) details.append(elementErstellen("p", "kleintext", "Herkunft " + datei.umgebung));
    const aktionen = elementErstellen("div", "sicherung-eintrag-aktionen");
    function button(text, aktion) {
      const knop = elementErstellen("button", "button sekundaer", text);
      knop.type = "button";
      knop.onclick = aktion;
      aktionen.append(knop);
      return knop;
    }
    const wiederherstellen = button("Wiederherstellen", () => sicherungBestaetigen("wiederherstellen",
      "Wiederherstellen", "Die aktuellen Lerndaten werden durch diesen Sicherungsstand ersetzt. " +
      "Vorher wird eine Vorsicherung erstellt. Offene alte Buchungen lassen sich danach nicht erneut senden.",
      { id: datei.id }));
    wiederherstellen.disabled = !gesund || daten.wiederherstellung;
    const exportieren = button("", () => sicherungExportBestaetigen(datei));
    const downloadSymbol = sicherungSymbol("M12 4v12m-4-4 4 4 4-4M4 16v4h16v-4");
    downloadSymbol.setAttribute("class", "sicherung-transfer-symbol");
    exportieren.classList.add("sicherung-transfer");
    exportieren.append(elementErstellen("span", "", "Sicherungskopie exportieren"), downloadSymbol);
    details.append(aktionen);
    eintrag.append(details);
    if (datei.loeschbar) eintrag.append(sicherungPapierkorb(datei, zusammenfassung));
    liste.append(eintrag);
  }
  sicherungsListeOeffnen(!liste.hidden);
}

function sicherungStatusDialog(titel, text, typ = "", laeuft = false) {
  const dialog = $("sicherungDialog");
  const form = dialog.querySelector("form");
  const ok = $("sicherungDialogBestaetigen");
  const symbol = $("sicherungDialogStatus");
  textSetzen("sicherungDialogTitel", titel);
  meldung("sicherungDialogText", text, typ || (laeuft ? "laeuft" : ""));
  symbol.hidden = !laeuft && typ !== "erfolg";
  symbol.className = laeuft ? "ui-ladekreis" : typ;
  symbol.textContent = typ === "erfolg" ? "✓" : "";
  $("sicherungDialogOffenLassen").hidden = !laeuft;
  $("sicherungBeschreibungFeld").hidden = true;
  $("sicherungBeschreibung").disabled = true;
  $("sicherungDialogAbbrechen").hidden = true;
  $("sicherungDialogDetails").hidden = true;
  ok.textContent = "OK";
  ok.classList.remove("gefahr");
  ok.classList.add("primaer");
  form.hidden = laeuft;
  ok.disabled = laeuft;
  dialog.oncancel = form.onsubmit = laeuft ? event => event.preventDefault() : null;
  LerntrainerUI.dialogOeffnen(dialog);
  if (laeuft) return;
  ok.focus();
  return new Promise(resolve => dialog.addEventListener("close", () => {
    symbol.hidden = true;
    resolve();
  }, { once: true }));
}

async function sicherungVorgangPruefen(id, laeuft = false) {
  sicherungStatusDialog("Serverstatus wird überprüft",
    "Die Antwort ist ausgeblieben. Der tatsächliche Vorgangsstatus wird abgefragt.", "hinweis", true);
  const kurzePausen = [0, 2500, 5000, 10000, 20000];
  const ende = performance.now() + 7 * 60 * 1000;
  for (let versuch = 0; versuch < kurzePausen.length || laeuft; versuch++) {
    const pause = kurzePausen[versuch] ?? 15000;
    if (pause >= ende - performance.now()) break;
    if (pause) await new Promise(resolve => setTimeout(resolve, pause));
    const rest = Math.floor(ende - performance.now());
    if (rest <= 0) break;
    try {
      const { vorgang } = await apiAnfrage("eltern_sicherung_vorgang", "GET", { vorgangId: id }, Math.min(8000, rest));
      if (["ABGESCHLOSSEN", "FEHLER", "OFFEN"].includes(vorgang?.status)) return vorgang;
      if (vorgang?.status === "IN_BEARBEITUNG" && !laeuft) {
        laeuft = true;
        meldung("sicherungDialogText", "Der Server hat den Vorgang angenommen und ist beschäftigt. Der Abschluss wird weiter überprüft.", "hinweis");
      }
    } catch (fehler) {
      if (fehler.zugangVerweigert) break;
    }
  }
  return { status: "UNGEKLAERT" };
}

async function sicherungVorgangAusfuehren(aktion, daten, erneutPruefen = false) {
  if (sicherungAnfrageAktiv || $("sicherungDialog").open) return;
  if (sicherungOffenerVorgang && !erneutPruefen) {
    meldung("sicherungMeldung", "Bitte zuerst den offenen Vorgangsstatus prüfen.", "hinweis");
    return;
  }
  let offen = sicherungOffenerVorgang;
  if (erneutPruefen && !offen) return;
  if (!offen) offen = { id: Date.now() + "." + crypto.randomUUID(), aktion };
  const bereich = $("sicherungVerwaltung");
  sicherungAnfrageAktiv = true;
  bereich.inert = true;
  meldung("sicherungMeldung", "");
  const titelAktion = aktion === "fortsetzen" && sicherungResetOffen ? "reset" : aktion;
  sicherungStatusDialog(...sicherungVorgangstitel[titelAktion], "", true);
  let ergebnis;
  try {
    if (!erneutPruefen) {
      try {
        if (aktion === "importieren") daten = { datei: await sicherungsdateiLesen(daten.datei) };
      } catch (fehler) {
        ergebnis = { status: "FEHLER", meldung: fehler.message };
      }
      if (!ergebnis) {
        sicherungOffenenVorgangSetzen(offen);
        try {
          const antwort = await apiAnfrage("eltern_sicherung_" + aktion, "POST", {
            ...daten, vorgangId: offen.id,
            ...(["fortsetzen", "abbrechen"].includes(aktion) && { wiederherstellungId: sicherungWiederherstellungId })
          });
          ergebnis = antwort.vorgang;
        } catch (fehler) {
          if (aktion === "reset" && fehler.code === "ZEITKONFLIKTE_OFFEN") {
            ergebnis = { status: "FEHLER", code: fehler.code, meldung: fehler.message };
          } else if (fehler.code === "DATENSTAND_VERALTET" || fehler.code === "VORGANG_ABGEWIESEN" || fehler.zugangVerweigert) {
            ergebnis = { status: "FEHLER", meldung: fehler.code === "DATENSTAND_VERALTET"
              ? "Der Datenstand wurde geändert. Bitte die Elternzentrale neu öffnen." : fehler.message };
          }
        }
      }
    }
    if (!["ABGESCHLOSSEN", "FEHLER", "OFFEN"].includes(ergebnis?.status)) {
      ergebnis = await sicherungVorgangPruefen(offen.id, ergebnis?.status === "IN_BEARBEITUNG");
    }
    const abgelaufen = ergebnis.status === "UNGEKLAERT" &&
      Date.now() - Number(offen.id.split(".")[0]) > 30 * 60 * 1000;
    if (ergebnis.status !== "UNGEKLAERT" || abgelaufen) sicherungOffenenVorgangSetzen(null);
    if (ergebnis.status === "ABGESCHLOSSEN") {
      const reparatur = ergebnis.reparatur;
      const titel = ergebnis.rueckgesichert ? "Vorheriger Datenstand zurückgesichert"
        : ergebnis.reset ? "Lerndaten erfolgreich zurückgesetzt" : ergebnis.neuLaden
        ? "Wiederherstellung abgeschlossen" : aktion === "importieren"
          ? (ergebnis.bereitsImportiert ? "Sicherung bereits importiert" : "Sicherungskopie importiert")
          : (reparatur ? "Reparatursicherung gespeichert" : "Datensicherung erstellt");
      const text = reparatur ? (ergebnis.rueckgesichert
        ? "Die ursprünglichen Datenfehler bestehen weiterhin."
        : "Für eine reguläre Wiederherstellung ist diese Sicherung gesperrt.")
        : ergebnis.neuLaden ? "Nach OK wird die Elternzentrale neu geladen."
        : aktion === "importieren" ? "Die aktuellen Lerndaten sind unverändert." : "Der Vorgang ist abgeschlossen.";
      await sicherungStatusDialog(titel, text, reparatur ? "hinweis" : "erfolg");
      if (ergebnis.neuLaden) {
        if (typeof ElternHistorie !== "undefined") ElternHistorie.zuruecksetzen();
        window.location.reload();
      }
    } else if (ergebnis.status === "FEHLER") {
      const zeitkonflikte = aktion === "reset" && (ergebnis.code === "ZEITKONFLIKTE_OFFEN" || ergebnis.zeitkonflikte === true);
      const titel = zeitkonflikte ? "Zeitkonflikte blockieren den Lerndaten-Reset"
        : aktion === "reset" ? "Lerndaten-Reset fehlgeschlagen" : "Sicherungsvorgang fehlgeschlagen";
      const hinweis = ergebnis.meldung || (zeitkonflikte
        ? "Offene Zeitbuchungen blockieren den Reset. Bitte kläre sie unter „Konflikte bearbeiten“." : "");
      await sicherungStatusDialog(titel, hinweis, "fehler");
      if (zeitkonflikte) await archivVerwaltungLaden(true);
    } else if (ergebnis.status === "OFFEN") {
      await sicherungStatusDialog(ergebnis.reset ? "Lerndaten-Reset ist offen" : "Wiederherstellung ist offen",
        "In der Datenverwaltung kannst du den Vorgang fortsetzen oder den vorherigen Datenstand zurücksichern.", "hinweis");
    } else {
      const hinweis = abgelaufen ? "Prüfe die Sicherungsliste und den Datenstand, bevor du einen neuen Vorgang startest."
        : "Der Vorgang wurde nicht erneut gesendet. Prüfe den Vorgangsstatus später in der Datenverwaltung.";
      await sicherungStatusDialog("Vorgangsausgang ungeklärt", hinweis, "hinweis");
    }
    if (!ergebnis.neuLaden) {
      try { sicherungenAnzeigen(await apiAnfrage("eltern_sicherung", "GET", {}, 8000)); } catch {}
    }
  } finally {
    sicherungAnfrageAktiv = false;
    bereich.inert = false;
  }
}

async function sicherungAnfrage(aktion, daten = {}, leise = false, exportVorsicherung = false) {
  if (Object.hasOwn(sicherungVorgangstitel, aktion)) return sicherungVorgangAusfuehren(aktion, daten);
  if (sicherungAnfrageAktiv || $("sicherungDialog").open) return;
  const bereich = $("sicherungVerwaltung");
  sicherungAnfrageAktiv = true;
  bereich.inert = true;
  meldung("sicherungMeldung", "");
  try {
    const antwort = await apiAnfrage(aktion ? "eltern_sicherung_" + aktion : "eltern_sicherung",
      aktion ? "POST" : "GET", daten);
    if (antwort.datei) sicherungExportieren(antwort.datei, exportVorsicherung);
    if (antwort.dateien) sicherungenAnzeigen(antwort);
    if (aktion === "loeschen") {
      await anwendungsDialogOeffnen("Sicherung gelöscht");
    }
  } catch (fehler) {
    if (!leise) {
      await anwendungsDialogOeffnen("Sicherungsvorgang fehlgeschlagen",
        { text: fehler.message, typ: "fehler" });
    } else {
      meldung("sicherungMeldung", fehler.message, "fehler");
    }
  } finally {
    sicherungAnfrageAktiv = false;
    bereich.inert = false;
  }
}

async function sicherungsdateiLesen(datei) {
  try {
    return JSON.parse(await datei.text());
  } catch (fehler) {
    if (fehler instanceof SyntaxError) throw new Error("Die Datei enthält kein gültiges JSON.");
    throw fehler;
  }
}

async function sicherungDateiImportieren(datei) {
  if (await anwendungsDialogOeffnen("Sicherungskopie importieren", {
    text: datei.name, bestaetigen: "Importieren"
  })) {
    await sicherungAnfrage("importieren", { datei });
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const quarantaeneOeffnen = () => {
    quarantaeneWarnungAktualisieren();
    return quarantaeneDialogOeffnen();
  };
  $("quarantaeneWarnung").onclick = quarantaeneOeffnen;
  $("quarantaeneBearbeiten").onclick = quarantaeneOeffnen;
  const datenverwaltung = $("datenverwaltungDetails");
  datenverwaltung.addEventListener("toggle", () => {
    if (datenverwaltung.open) quarantaeneWarnungAktualisieren();
  });
  window.addEventListener("storage", event => {
    if (event.key === null || event.key.startsWith("lerntrainer.quarantaene.v1.")) {
      quarantaeneWarnungAktualisieren();
    }
  });
  window.addEventListener("pageshow", quarantaeneWarnungAktualisieren);
  window.addEventListener("focus", quarantaeneWarnungAktualisieren);
  window.addEventListener("lerntrainer-datenstand-veraltet", event =>
    meldung("appMeldung", event.detail, "fehler"));
  if (!window.LerntrainerServer?.api) return;
  $("sicherungNichtAktiv").hidden = true;
  $("sicherungVerwaltung").hidden = false;
  $("sicherungStatusPruefen").hidden = !sicherungOffenerVorgang;
  $("sicherungStatusPruefen").onclick = () => {
    if (sicherungOffenerVorgang) sicherungVorgangAusfuehren(sicherungOffenerVorgang.aktion, {}, true);
  };
  datenverwaltung.addEventListener("toggle", () => {
    if (datenverwaltung.open) sicherungAnfrage();
    else sicherungsListeOeffnen(false);
  });
  window.addEventListener("lerntrainer-sicherungsstatus", () => {
    if (datenverwaltung.open && Eltern.schluessel && Eltern.seite === "verwaltungsseite") {
      sicherungAnfrage(null, {}, true);
    }
  });
  $("sicherungListeSchalter").onclick = () => sicherungsListeOeffnen($("sicherungListe").hidden);
  $("sicherungErstellen").onclick = async () => {
    const beschreibung = await anwendungsDialogOeffnen("Datensicherung erstellen", {
      beschreibung: true, bestaetigen: "Erstellen"
    });
    if (beschreibung !== null) await sicherungAnfrage("erstellen", { beschreibung });
  };
  $("sicherungImport").onclick = () => $("sicherungDatei").click();
  $("sicherungDatei").onchange = async event => {
    const [datei] = event.target.files;
    event.target.value = "";
    if (datei) await sicherungDateiImportieren(datei);
  };
  $("sicherungFortsetzen").onclick = () => sicherungAnfrage("fortsetzen");
  $("sicherungAbbrechen").onclick = () => sicherungBestaetigen("abbrechen", $("sicherungAbbrechen").textContent,
    "Der Datenstand aus der Vorsicherung wird wiederhergestellt.");
  $("lerndatenReset").onclick = () => sicherungBestaetigen("reset", "Lerndaten zurücksetzen",
    "Alle bisherigen Lerndaten und der Goldbestand werden zurückgesetzt. Einstellungen bleiben erhalten. " +
    "Vor dem Zurücksetzen wird eine Sicherung erstellt. Beende vorher laufende Trainings und warte, bis offene Buchungen übertragen sind.");
});

function zeitdashboardAnzeigen() {

  const zeiten = Eltern.daten.zeiten;
  document.querySelector("#startseite .zeituebersicht").hidden = false;
  $("archivZeitHinweis").hidden = !zeiten.datenstatus?.moeglicherweiseUnvollstaendig;

  textSetzen(
    "overallTime",
    zeitText(zeiten.overall)
  );

  textSetzen(
    "aktiveLernzeit",
    zeitText(zeiten.lernzeit)
  );

  textSetzen(
    "menueZeit",
    zeitText(zeiten.menue)
  );

  textSetzen(
    "pausenZeit",
    zeitText(zeiten.pause)
  );

  const aktivAnteil = anteil(
    zahl(zeiten.lernzeit),
    zahl(zeiten.overall)
  );

  textSetzen(
    "aktivAnteil",
    prozentText(aktivAnteil)
  );

  balkenSetzen(
    "aktivBalken",
    aktivAnteil
  );

  if (Eltern.zeitraum === "gesamt") {

    textSetzen(
      "zeitraumAnzeige",
      "Gesamter Zeitraum"
    );

  } else if (zeiten.start === zeiten.ende) {

    textSetzen(
      "zeitraumAnzeige",
      datumText(zeiten.start)
    );

  } else {

    textSetzen(
      "zeitraumAnzeige",
      datumText(zeiten.start) +
      " – " +
      datumText(zeiten.ende)
    );

  }

  const container = $("fachZeitBalken");

  container.replaceChildren();

  const faecher = [
    ...(zeiten.faecher || [])
  ].sort(
    (a, b) => zahl(b.sekunden) -
              zahl(a.sekunden)
  );

  if (!faecher.length) {

    leertext(
      container,
      "Noch keine Schulfächer vorhanden."
    );

  }

  faecher.forEach(fach => {

    const p = anteil(
      zahl(fach.sekunden),
      zahl(zeiten.lernzeit)
    );

    statistikBalken(
      container,
      fach.name,
      zeitText(fach.sekunden),
      p,
      fach.farbe || "var(--blau)",
      prozentText(p) + " der aktiven Lernzeit"
    );

    elternTageszieleFachAnzeigen(

      container.lastElementChild,

      fach.id

    );

  });

}

/* =========================================================
   13 – SCHULFACHÜBERSICHT
   ========================================================= */

// ---------------------------------------------------------
// 13.1 – Fachkacheln
// ---------------------------------------------------------

function fachKachelnAnzeigen(
  container = $("fachKacheln"),
  eltern = Eltern,
  tageszieleAnzeigen = elternTageszieleFachAnzeigen,
  fachOeffnenFn = fachOeffnen,
  anzahlAnzeigen = textSetzen
) {

  container.replaceChildren();

  const faecher = eltern.daten.faecher;

  anzahlAnzeigen(
    "fachAnzahl",
    faecher.length +
      (faecher.length === 1
        ? " Schulfach"
        : " Schulfächer")
  );

  [...faecher].sort((a,b)=>fachVerwaltungRang(a.id)-fachVerwaltungRang(b.id)).forEach(fach => {

    const button = elementErstellen(
      "button",
      "fach-kachel"
    );

    button.type = "button";
    button.dataset.fach = fach.id;

    const bild = elementErstellen(fach.platzhalter ? "div" : "img", fach.platzhalter ? "fach-platzhalterbild" : "", fach.platzhalter ? fach.symbol : undefined);
    if (!fach.platzhalter) { bild.src = fach.bild; bild.alt = ""; }

    const zeit =
      eltern.daten.zeiten.faecher.find(
        f => f.id === fach.id
      );

    button.appendChild(bild);

    button.appendChild(
      elementErstellen(
        "h3",
        "",
        fach.name
      )
    );

    button.appendChild(
      elementErstellen(
        "div",
        "fach-zeit",
        zeitText(zeit?.sekunden || 0)
      )
    );

/* ---------------------------------------------------
       Tagesziele innerhalb der Schulfachkachel
       --------------------------------------------------- */

    const tagesziele = elementErstellen(
      "div",
      "fach-kachel-tagesziele"
    );

    if (fach.platzhalter) {
      const karte = elementErstellen("div", "tagesziele");
      for (const [titel, wert] of [["Tagesziel Aufgaben", "0 / 0"], ["Tagesziel Lernzeit", "0:00 / 0 Min."]]) {
        const eintrag = elementErstellen("div", "tagesziel-eintrag");
        const kopf = elementErstellen("div", "tagesziel-kopf");
        kopf.append(elementErstellen("span", "tagesziel-titel", titel), elementErstellen("strong", "tagesziel-wert", wert));
        eintrag.append(kopf, elementErstellen("div", "tagesziel-balken"), elementErstellen("div", "tagesziel-hinweis", "Noch nicht verfügbar"));
        karte.append(eintrag);
      }
      tagesziele.append(karte);
    } else {
      tageszieleAnzeigen(tagesziele, fach.id, eltern);
    }

    if (tagesziele.children.length > 0) {

      button.appendChild(tagesziele);

    }

/* ---------------------------------------------------
       Fachnavigation
       --------------------------------------------------- */

    button.appendChild(
      elementErstellen(
        "div",
        "fach-status",
        fach.platzhalter ? "In Arbeit" : "Statistik und Einstellungen"
      )
    );

    button.addEventListener(
      "click",
      () => fachOeffnenFn(fach.id)
    );

    container.appendChild(button);

  });

}

/* =====================================================
   13.1.1 – SCHULFACHKACHELN TESTEN
   VERSION 1.5.2

   Ausschliesslich isolierte Testcontainer.
   Keine Serveranfragen.
   Keine Aenderungen an produktiven Daten.
   ===================================================== */


// ---------------------------------------------------------
// 13.2 – Fachdetails
// ---------------------------------------------------------

function fachAnzeigen() {

  const fach = aktuellesFach();

  if (!fach) return;

  $("fachBild").src = fach.bild;

  textSetzen(
    "fachName",
    fach.name
  );

  const zeit =
    Eltern.daten.zeiten.faecher.find(
      f => f.id === fach.id
    ) || {};

  textSetzen(
    "fachLernzeit",
    zeitText(zeit.sekunden)
  );

  textSetzen(
    "fachZeitTag",
    zeitText(zeit.tagestraining)
  );

  textSetzen(
    "fachZeitFrei",
    zeitText(zeit.freiesUeben)
  );

  const container =
    $("kategorieZeitBalken");

  container.replaceChildren();

  const kategorien = [
    ...(zeit.kategorien || [])
  ].sort(
    (a, b) => zahl(b.sekunden) -
              zahl(a.sekunden)
  );

  kategorien.forEach(kategorie => {

    const p = anteil(
      zahl(kategorie.sekunden),
      zahl(zeit.sekunden)
    );

    statistikBalken(
      container,
      nameText(kategorie.name),
      zeitText(kategorie.sekunden),
      p,
      fach.farbe || "var(--blau)",
      prozentText(p) + " der Fachlernzeit"
    );

  });

  if (!kategorien.length) {

    leertext(
      container,
      "Noch keine Nutzungsdaten."
    );

  }

  // Fachbezogene Module.
  // Weitere Fächer können hier ergänzt werden.

  switch (fach.id) {

    case "mathematik":

      matheStatistikAnzeigen();

      schwaechenAnzeigen();

      if (!Eltern.geaendert) {

        einstellungenAnzeigen();

      }

      break;

    default:

      break;

  }

}

/* =========================================================
   14 – LEISTUNGSSTATISTIK
   ========================================================= */

// 14.1 – Einheitliche Zielfarben
function elternZielfarbeSetzen(balken, erreicht) {
  if (!balken) return;
  balken.classList.toggle("gruen", erreicht === true);
  balken.classList.toggle("gold", erreicht !== true);
}

// 14.2 – Leistungsstatistik und heutiger Fortschritt
function matheStatistikAnzeigen() {

  const statistik =
    Eltern.daten.mathematik || {};

  const stand = (Eltern.tagesdaten || Eltern.daten).stand;

  textSetzen(
    "aufgabenGesamt",
    zahlText(statistik.aufgaben)
  );

  textSetzen(
    "aufgabenGeloest",
    zahlText(statistik.geloest)
  );

  textSetzen(
    "ersterVersuch",
    zahlText(statistik.ersterVersuch)
  );

  textSetzen(
    "erfolgsquote",
    statistik.aufgaben > 0
      ? prozentText(statistik.erfolgsquote)
      : "–"
  );

  const container = $("erfolgsBalken");

  container.replaceChildren();

  const kategorien = [
    ...(statistik.rechenarten || [])
  ].sort(
    (a, b) => zahl(b.aufgaben) -
              zahl(a.aufgaben)
  );

  kategorien.forEach(kategorie => {

    const anzahl = zahl(kategorie.aufgaben);

    const p = anzahl > 0
      ? prozent(kategorie.erfolgsquote)
      : 0;

    const farbe = p >= 80
      ? "var(--gruen)"
      : p >= 50
        ? "var(--gold)"
        : "var(--rot)";

    statistikBalken(
      container,
      nameText(kategorie.rechenart),
      anzahl > 0 ? prozentText(p) : "–",
      p,
      farbe,
      anzahl > 0
        ? zahlText(anzahl) + " Aufgaben · " +
          zahlText(kategorie.ersterVersuch) +
          " im ersten Versuch richtig · " +
          zahl(kategorie.durchschnittlicheZeit)
            .toLocaleString("de-DE", {
              maximumFractionDigits: 1
            }) + " Sek. pro Aufgabe"
        : "Noch keine Aufgaben bearbeitet"
    );

  });

  if (!kategorien.length) {

    leertext(
      container,
      "Noch keine Lernergebnisse vorhanden."
    );

  }

  textSetzen(
    "tagesFortschritt",
    zahlText(stand.tagesfortschritt) +
    " / " +
    zahlText(stand.tagesziel)
  );

   balkenSetzen(
    "tagesFortschrittBalken",
    anteil(
      stand.tagesfortschritt,
      stand.tagesziel
    )
  );

  const tageszielErreicht = zahl(stand.tagesziel) > 0 &&
    zahl(stand.tagesfortschritt) >= zahl(stand.tagesziel);

  elternZielfarbeSetzen($("tagesFortschrittBalken"), tageszielErreicht);
  textSetzen("tagesFortschrittHinweis", tageszielErreicht
    ? "✓ Tagesziel erreicht" : "");
  const tagesHinweis = $("tagesFortschrittHinweis");
  if (tagesHinweis) tagesHinweis.hidden = !tageszielErreicht;

  // Gesamte heutige Lernzeit
  const lernzeit =
    (Eltern.tagesdaten || Eltern.daten).tagesziele?.faecher?.mathematik?.lernzeit;

  const lernzeitBereich =
    $("lernzeitFortschrittBereich");

  const lernzeitLeiste =
    $("lernzeitFortschrittLeiste");

  const lernzeitBalken =
    $("lernzeitFortschrittBalken");

  if (lernzeitBereich && lernzeitLeiste && lernzeitBalken) {

    lernzeitBereich.hidden = !lernzeit;

    if (lernzeit) {

      const zeitformat = sekunden => {

        const gesamt = Math.max(
          0,
          Math.floor(sekunden)
        );

        return Math.floor(gesamt / 60) +
          ":" +
          String(gesamt % 60).padStart(2, "0");

      };

      const aktiv = lernzeit.zielMinuten > 0;

      const erreicht =
        aktiv && lernzeit.erreicht === true;

      const fortschritt = aktiv
        ? prozent(lernzeit.fortschrittProzent)
        : 0;

      textSetzen(
        "lernzeitFortschritt",
        zeitformat(lernzeit.sekunden) +
        (aktiv
          ? " / " + lernzeit.zielMinuten + " Min."
          : " Min.")
      );

      lernzeitLeiste.hidden = !aktiv;

      balkenSetzen(
        "lernzeitFortschrittBalken",
        fortschritt
      );

      lernzeitLeiste.setAttribute(
        "aria-valuenow",
        String(Math.floor(fortschritt))
      );

      elternZielfarbeSetzen(lernzeitBalken, erreicht);

      textSetzen(
        "lernzeitFortschrittHinweis",
        !aktiv
          ? "Kein Lernzeitziel festgelegt"
          : erreicht
            ? "✓ Tagesziel erreicht"
            : "Noch " +
              zeitformat(
                Math.ceil(lernzeit.restSekunden)
              ) +
              " Min."
      );

    }

  }

  textSetzen(
    "uebungsFortschritt",
    zahlText(stand.uebungsfortschritt) +
    " / " +
    zahlText(stand.uebungsziel)
  );

  balkenSetzen(
    "uebungsFortschrittBalken",
    anteil(
      stand.uebungsfortschritt,
      stand.uebungsziel
    )
  );

  elternZielfarbeSetzen($("uebungsFortschrittBalken"),
    zahl(stand.uebungsziel) > 0 &&
    zahl(stand.uebungsfortschritt) >= zahl(stand.uebungsziel));

}

/* =========================================================
   15 – SCHWÄCHENANALYSE
   ========================================================= */

function schwierigkeitsFarbe(wert) {

  if (wert >= 70) return "var(--rot)";

  if (wert >= 40) return "var(--gold)";

  return "var(--blau)";

}

function schwaechenAnzeigen() {

  const daten =
    Eltern.daten.schwaechen || {};

  const kategorien =
    $("schwacheKategorien");

  const aufgaben =
    $("problemAufgaben");

  kategorien.replaceChildren();
  aufgaben.replaceChildren();

  const listeKategorien = [
    ...(daten.rechenarten || [])
  ].sort(
    (a, b) => b.schwierigkeit -
              a.schwierigkeit
  );

  const listeAufgaben = [
    ...(daten.aufgaben || [])
  ].sort(
    (a, b) => b.schwierigkeit -
              a.schwierigkeit
  );

  listeKategorien.forEach(eintrag => {

    const wert =
      prozent(eintrag.schwierigkeit);

    statistikBalken(
      kategorien,
      nameText(eintrag.rechenart),
      Math.round(wert) + " / 100",
      wert,
      schwierigkeitsFarbe(wert),
      "Aktueller Schwierigkeitswert",
      true
    );

  });

  listeAufgaben.forEach(eintrag => {

    const wert =
      prozent(eintrag.schwierigkeit);

    statistikBalken(
      aufgaben,
      eintrag.aufgabe,
      Math.round(wert) + " / 100",
      wert,
      schwierigkeitsFarbe(wert),
      nameText(eintrag.rechenart),
      true
    );

  });

  if (!listeKategorien.length) {

    leertext(
      kategorien,
      "Aktuell keine Schwächen erkannt."
    );

  }

  if (!listeAufgaben.length) {

    leertext(
      aufgaben,
      "Aktuell keine Problemaufgaben erkannt."
    );

  }

}

/* =========================================================
   16 – FACHBEZOGENE EINSTELLUNGEN
   ========================================================= */

function rechenartZahlenfeld(def, wert, regel, beiAenderung) {
  const zeile = elementErstellen("div", "rechenart-zahlenzeile");
  const label = elementErstellen("label", "einstellung-name", def.name);
  const input = document.createElement("input");
  input.id = "config_" + def.key;
  input.dataset.config = def.key;
  input.type = "number";
  input.inputMode = "numeric";
  input.min = regel[0];
  input.max = regel[1];
  input.step = 1;
  input.required = true;
  input.value = wert;
  label.htmlFor = input.id;
  const gruppe = elementErstellen("div", "rechenart-zahlen");
  const minus = elementErstellen("button", "button sekundaer", "−");
  const plus = elementErstellen("button", "button sekundaer", "+");
  let [min, max] = regel;

  const lesen = () => input.value === "" ? NaN : Number(input.value);
  for (const [button, richtung, text] of [[minus, -1, "verringern"], [plus, 1, "erhöhen"]]) {
    button.type = "button";
    button.setAttribute("aria-label", def.name + " " + text);
    button.addEventListener("click", () => {
      if (input.disabled || Eltern.beschaeftigt) return;
      const zahl = Number.isInteger(lesen()) ? lesen() : wert;
      input.value = Math.max(min, Math.min(max, zahl + richtung * def.schritt));
      beiAenderung();
    });
  }
  input.addEventListener("input", beiAenderung);
  gruppe.append(minus, input, plus);
  zeile.append(label, gruppe);

  return {
    zeile, lesen, regel,
    pruefen(untergrenze, obergrenze) {
      min = untergrenze;
      max = obergrenze;
      const zahl = lesen();
      const gueltig = Number.isInteger(zahl) && zahl >= min && zahl <= max;
      input.setAttribute("aria-invalid", String(!gueltig));
      minus.disabled = gueltig && zahl <= min;
      plus.disabled = gueltig && zahl >= max;
      return gueltig;
    }
  };
}

function rechenartSchalter(key, name, wert, beiAenderung) {
  const schalter = elementErstellen("label", "schalter");
  const input = document.createElement("input");
  input.id = "config_" + key;
  input.dataset.config = key;
  input.type = "checkbox";
  input.checked = wert === true;
  input.setAttribute("aria-label", name);
  input.addEventListener("input", beiAenderung);
  const regler = elementErstellen("span", "schalter-regler");
  regler.setAttribute("aria-hidden", "true");
  schalter.append(input, regler);
  return { schalter, input };
}

function rechenartFelderAnzeigen(art, config, regeln, inhalt, beiAenderung, zusammenfassung) {
  const felder = art.felder.map(def => {
    if (!Array.isArray(regeln[def.key])) return null;
    const feld = rechenartZahlenfeld(def, config[def.key], regeln[def.key], () => {
      zusammenfassungAktualisieren();
      beiAenderung();
    });
    inhalt.append(feld.zeile);
    return feld;
  });
  if (felder.some(feld => !feld)) {
    leertext(inhalt, "Weitere Einstellungen sind nach Aktualisierung des Backends verfügbar.");
  }
  function zusammenfassungAktualisieren() {
    const werte = felder.map(feld => feld?.lesen());
    const gueltig = felder.map((feld, index) => {
      if (!feld) return true;
      const [min, max] = feld.regel;
      const nachbar = werte[1 - index];
      const grenzenKoppeln = art.aufsteigend && Number.isInteger(nachbar) && nachbar >= min && nachbar <= max;
      return feld.pruefen(grenzenKoppeln && index === 1 ? nachbar : min,
        grenzenKoppeln && index === 0 ? nachbar : max);
    });
    if (gueltig.every(Boolean)) zusammenfassung?.(werte);
  }
  zusammenfassungAktualisieren();
  return zusammenfassungAktualisieren;
}

function rechenartAbschnitt(art, config, regeln, beiAenderung = einstellungenAenderungsstatusAktualisieren) {
  const gruppe = elementErstellen("div", "rechenart-gruppe");
  const details = elementErstellen("details", "eltern-klappbereich rechenart-details");
  const summary = document.createElement("summary");
  const titel = elementErstellen("span", "rechenart-titel");
  const name = elementErstellen("span", "einstellung-name", art.name);
  const anzeige = elementErstellen("span", "rechenart-werte");
  titel.append(name, anzeige);
  summary.append(titel);
  const inhalt = elementErstellen("div", "rechenart-felder");
  const { schalter } = rechenartSchalter(
    art.key, art.schalterText || art.name + " im Tagestraining", config[art.key], beiAenderung
  );
  schalter.className += " rechenart-schalter";

  const zusammenfassungAktualisieren = rechenartFelderAnzeigen(art, config, regeln, inhalt, beiAenderung,
    werte => { if (art.zusammenfassung) anzeige.textContent = art.zusammenfassung(werte); });
  // Als Geschwisterelement kann der Schalter das Aufklappen nicht auslösen.
  details.append(summary, inhalt);
  gruppe.append(details, schalter);
  return { gruppe, inhalt, anzeige, zusammenfassungAktualisieren };
}

function platzhalterPositionRegler(wert, beiAenderung) {
  const block = elementErstellen("div", "platzhalter-position");
  const label = elementErstellen("label", "einstellung-name", "Platzhalterposition");
  const input = document.createElement("input");
  input.id = "config_Platzhalter_Position";
  input.dataset.config = "Platzhalter_Position";
  input.type = "range";
  input.min = 0;
  input.max = 100;
  input.step = 5;
  input.value = wert;
  label.htmlFor = input.id;

  const beispiele = elementErstellen("div", "platzhalter-beispiele");
  const anzeigen = ["? + 15 = 40", "25 + ? = 40"].map(text => {
    const beispiel = elementErstellen("div");
    const anteil = elementErstellen("strong");
    beispiel.append(elementErstellen("span", "", text), anteil);
    beispiele.append(beispiel);
    return anteil;
  });

  function prozentAktualisieren() {
    const hinten = Number(input.value);
    anzeigen[0].textContent = 100 - hinten + " %";
    anzeigen[1].textContent = hinten + " %";
    input.setAttribute("aria-valuetext", (100 - hinten) + " Prozent vorne, " + hinten + " Prozent hinten");
  }
  input.addEventListener("input", () => {
    prozentAktualisieren();
    beiAenderung();
  });
  prozentAktualisieren();
  block.append(label, beispiele, input);
  return block;
}

function platzhalterEinstellungenAnzeigen(container, config, regeln) {
  const { gruppe, inhalt, anzeige } = rechenartAbschnitt({
    key: Platzhalter.typ, name: "Platzhalteraufgaben", felder: []
  }, config, regeln);
  const unterbereiche = elementErstellen("div", "platzhalter-unterbereiche");
  const zusammenfassungAktualisieren = () => {
    const aktiv = PLATZHALTER_EINSTELLUNGEN.filter(art => $("config_" + art.key)?.checked).length;
    anzeige.textContent = aktiv
      ? aktiv + " von " + PLATZHALTER_EINSTELLUNGEN.length + " Unterkategorien aktiv"
      : "Keine Unterkategorie aktiv";
  };
  const geaendert = () => {
    zusammenfassungAktualisieren();
    einstellungenAenderungsstatusAktualisieren();
  };
  inhalt.append(platzhalterPositionRegler(config.Platzhalter_Position, geaendert), unterbereiche);
  for (const art of PLATZHALTER_EINSTELLUNGEN) {
    const untergruppe = elementErstellen("section", "rechenart-gruppe platzhalter-untergruppe");
    const kopf = elementErstellen("div", "platzhalter-unterkopf");
    const titel = elementErstellen("h3", "einstellung-name", art.name);
    const { schalter } = rechenartSchalter(art.key, art.schalterText, config[art.key], geaendert);
    schalter.className += " rechenart-schalter";
    kopf.append(titel, schalter);
    const felder = elementErstellen("div", "rechenart-felder");
    rechenartFelderAnzeigen(art, config, regeln, felder, geaendert);
    untergruppe.append(kopf, felder);
    unterbereiche.append(untergruppe);
  }
  container.append(gruppe);
  zusammenfassungAktualisieren();
}

function rundenEinstellungenAnzeigen(container, config, regeln) {
  const werte = { ...config };
  const hinweis = elementErstellen("p", "kleintext",
    "Aktiviere eine Rundungsstelle, die in den Zahlenraum passt.");
  const abschnitt = rechenartAbschnitt({
    key: Runden.typ, name: "Runden", felder: [RUNDEN_ZAHLENRAUM],
    zusammenfassung([max]) {
      const passende = Runden.passendeStellen({ ...werte, Runden_Zahlenraum: max });
      hinweis.hidden = passende.length > 0;
      if (!Number.isInteger(max)) return "Zahlenraum nicht verfügbar";
      return "Bis " + max.toLocaleString("de-DE") + " · " +
        (passende.length ? passende.map(stelle => stelle.name).join(", ") : "Keine passende Rundungsstelle");
    }
  }, config, regeln);
  for (const { name } of Runden.stellen) {
    const key = Runden.schluessel(name);
    const text = "Auf " + name + " runden";
    const { schalter, input } = rechenartSchalter(key, text, werte[key], () => {
      werte[key] = input.checked;
      abschnitt.zusammenfassungAktualisieren();
      einstellungenAenderungsstatusAktualisieren();
    });
    const zeile = elementErstellen("div", "rechenart-zahlenzeile");
    const label = elementErstellen("label", "einstellung-name", text);
    label.htmlFor = input.id;
    const feld = elementErstellen("div", "rechenart-zahlen runden-stellenwahl");
    feld.append(schalter);
    zeile.append(label, feld);
    abschnitt.inhalt.append(zeile);
  }
  abschnitt.inhalt.append(hinweis);
  container.append(abschnitt.gruppe);
}

function rechenartenAnzeigen(config, regeln) {
  const container = $("einstellungenRechenarten");
  for (const art of RECHENARTEN_EINSTELLUNGEN) {
    container.append(rechenartAbschnitt(art, config, regeln).gruppe);
  }
  if (regeln[Platzhalter.typ]) platzhalterEinstellungenAnzeigen(container, config, regeln);
  if (regeln[Runden.typ]) rundenEinstellungenAnzeigen(container, config, regeln);
}

function goldEinstellungenAnzeigen(config, regeln) {
  const container = $("einstellungenGold");
  const felder = EINSTELLUNGEN.filter(def => def.gruppe === "Gold");
  for (const bereich of ["Tagestraining", "Freies Üben"]) {
    const abschnitt = elementErstellen("section", "gold-einstellungsbereich");
    abschnitt.append(elementErstellen("h3", "einstellung-name", bereich));
    for (const def of felder.filter(feld => (feld.goldBereich || "Tagestraining") === bereich)) {
      const regel = regeln[def.key];
      if (!Array.isArray(regel)) continue;
      const feld = rechenartZahlenfeld({ ...def, schritt: 1 }, config[def.key], regel, () => {
        feld.pruefen(...regel);
        einstellungenAenderungsstatusAktualisieren();
      });
      feld.pruefen(...regel);
      abschnitt.append(feld.zeile);
    }
    container.append(abschnitt);
  }
}

// ---------------------------------------------------------
// 16.1 – Einstellungen erzeugen
// ---------------------------------------------------------

function einstellungenAnzeigen() {

  if (!Eltern.daten) return;

  const config =
    Eltern.daten.einstellungen;

  const regeln =
    Eltern.daten.regeln;

  EINSTELLUNGSGRUPPEN.forEach(gruppe => {

    $("einstellungen" + gruppe)
      .replaceChildren();

  });

  EINSTELLUNGEN.forEach(def => {
    if (def.gruppe === "Rechenarten" || def.gruppe === "Gold" || (def.optional && !regeln[def.key])) return;

    const container = $(
      "einstellungen" + def.gruppe
    );

    const eintrag = elementErstellen(
      "div",
      "einstellung"
    );

    const id = "config_" + def.key;

    const label = elementErstellen(
      "label",
      "einstellung-name",
      def.name
    );

    label.htmlFor = id;

    const input =
      document.createElement("input");

    input.id = id;
    input.dataset.config = def.key;

    const regel = regeln[def.key];

    if (def.typ === "schalter") {

      const zeile = elementErstellen(
        "div",
        "schalter-zeile"
      );

      const schalter = elementErstellen(
        "label",
        "schalter"
      );

      input.type = "checkbox";

      input.checked =
        config[def.key] === true;

      schalter.appendChild(input);

      schalter.appendChild(
        elementErstellen(
          "span",
          "schalter-regler"
        )
      );

      zeile.appendChild(label);
      zeile.appendChild(schalter);

      eintrag.appendChild(zeile);

    } else {

      if (!Array.isArray(regel)) {

        leertext(
          container,
          def.name + " nicht verfügbar."
        );

        return;

      }

      const kopf = elementErstellen(
        "div",
        "einstellung-kopf"
      );

      kopf.appendChild(label);

      input.min = regel[0];
      input.max = regel[1];
      input.step = def.schritt || 1;
      input.required = true;

      input.type =
        def.typ === "regler"
          ? "range"
          : "number";

      input.value = config[def.key];

      if (def.typ === "regler") {

        const auswahlText = () => (100 - Number(input.value)) + " % aktivierte Rechenarten · " +
          input.value + " % alle Rechenarten";
        const einheit =
          def.einheit
            ? " " + def.einheit
            : "";

        const anzeige = elementErstellen(
          "span",
          def.auswahl ? "aufgabenauswahl-wert" : "einstellung-wert",
          def.auswahl ? auswahlText() : input.value + einheit
        );

        kopf.appendChild(anzeige);

        eintrag.appendChild(kopf);
        eintrag.appendChild(input);

        const grenzen = elementErstellen(
          "div",
          "einstellung-grenzen"
        );

        grenzen.appendChild(
          elementErstellen(
            "span",
            "",
            regel[0] + einheit
          )
        );

        grenzen.appendChild(
          elementErstellen(
            "span",
            "",
            regel[1] + einheit
          )
        );

        if (def.auswahl) input.setAttribute("aria-valuetext", auswahlText());
        else eintrag.appendChild(grenzen);

        input.addEventListener(
          "input",
          () => {

            anzeige.textContent = def.auswahl ? auswahlText() : input.value + einheit;
            if (def.auswahl) input.setAttribute("aria-valuetext", auswahlText());

          }
        );

      } else {

        input.inputMode = "numeric";

        kopf.appendChild(input);

        eintrag.appendChild(kopf);

      }

    }

    if (def.info) {

      eintrag.appendChild(
        elementErstellen(
          "p",
          "einstellung-beschreibung",
          def.info
        )
      );

    }

    input.addEventListener(
      "input",
      () => {

        einstellungenAenderungsstatusAktualisieren();

      }
    );

    container.appendChild(eintrag);

  });

  rechenartenAnzeigen(config, regeln);
  goldEinstellungenAnzeigen(config, regeln);
  elternLernzeitzielAnzeigen();

  gewichtungAktualisieren();

}

// ---------------------------------------------------------
// 16.2 – Gewichtung prüfen
// ---------------------------------------------------------

// Aktuelle Eingaben mit den zuletzt gespeicherten Werten vergleichen.
function einstellungenAenderungsstatusAktualisieren() {
  if (!Eltern.daten) return;
  const config = Eltern.daten.einstellungen;
  Eltern.geaendert = EINSTELLUNGEN.some(def => {
    const input = $("config_" + def.key);
    if (!input) return false;
    if (def.typ === "schalter") {
      return input.checked !== (config[def.key] === true);
    }
    return input.value === "" || !Number.isFinite(Number(input.value)) ||
      Number(input.value) !== Number(config[def.key]);
  }) || Boolean(elternLernzeitzielRegler?.geaendert());

  gewichtungAktualisieren();
  meldung("speicherMeldung", Eltern.geaendert
    ? "Nicht gespeicherte Änderungen" : "", Eltern.geaendert ? "hinweis" : "");
}

function gewichtungAktualisieren() {

  const summe = GEWICHTUNGSKEYS.reduce(

    (gesamt, key) =>
      gesamt + zahl(
        $("config_" + key)?.value
      ),

    0

  );

  const element = $("gewichtungSumme");

  if (element) {

    element.textContent = summe + " %";

    element.className =
      summe === 100
        ? "gewichtung-ok"
        : "gewichtung-fehler";

  }

  if ($("speichernButton")) {

    $("speichernButton").disabled =

      !Eltern.geaendert ||
      summe !== 100 ||

      Eltern.beschaeftigt ||

      !Eltern.daten;

  }

  $("verwerfenButton").disabled = !Eltern.geaendert || Eltern.beschaeftigt;
  return summe;

}

// ---------------------------------------------------------
// 16.3 – Einstellungen lesen und validieren
// ---------------------------------------------------------

function einstellungenLesen() {

  const daten = {};

  const regeln = Eltern.daten.regeln;

  EINSTELLUNGEN.forEach(def => {

    const input = $(
      "config_" + def.key
    );

    if (!input && def.optional && !regeln[def.key]) return;
    if (!input) {

      throw new Error(
        "Einstellung nicht verfügbar: " +
        def.name
      );

    }

    if (def.typ === "schalter") {

      daten[def.key] = input.checked;

    } else {

      const wert = Number(input.value);

      const regel = regeln[def.key];

      if (
        !Array.isArray(regel) ||
        input.value === "" ||
        !Number.isInteger(wert) ||
        wert < regel[0] ||
        wert > regel[1] ||
        (def.auswahl && wert % def.schritt !== 0)
      ) {

        throw new Error(
          "Ungültiger Wert: " + def.name
        );

      }

      daten[def.key] = wert;

    }

  });

  const aktiv = (daten.Aufgabenauswahl_Tag === 100 && daten.Aufgabenauswahl_Frei === 100) ||
    RECHENARTEN_EINSTELLUNGEN.some(art => daten[art.key] === true) ||
    Platzhalter.verfuegbar("tag", daten).length > 0 || Runden.verfuegbar("tag", daten);

  if (!aktiv) {
    if (daten[Runden.typ] === true) throw new Error("Für Runden ist keine passende Rundungsstelle aktiviert.");

    throw new Error(
      "Mindestens eine Rechenart muss aktiv bleiben, wenn ein Regler unter 100 % steht."
    );

  }

  if (
    daten.Einmaleins_Min >
    daten.Einmaleins_Max
  ) {

    throw new Error(
      "Das Einmaleins-Minimum darf nicht größer als das Maximum sein."
    );

  }

  if (daten.Platzhalter_Einmaleins_Min > daten.Platzhalter_Einmaleins_Max) {
    throw new Error("Bei Platzhalteraufgaben darf das Einmaleins-Minimum nicht größer als das Maximum sein.");
  }
  if (regeln.Platzhalter_Position && !Platzhalter.positionGueltig(daten.Platzhalter_Position)) {
    throw new Error("Platzhalterposition muss ein Vielfaches von 5 % sein.");
  }

  if (gewichtungAktualisieren() !== 100) {

    throw new Error(
      "Die Gewichtung muss insgesamt 100 % ergeben."
    );

  }

    return elternLernzeitzielLesen(daten);

}

// ---------------------------------------------------------
// 16.4 – Einstellungen speichern
// ---------------------------------------------------------

function speicherFortschrittSetzen(aktiv) {
  $("speichernAnzeige").classList.toggle("aktiv", aktiv);
  textSetzen("speichernStatusText", aktiv ? "Einstellungen werden gespeichert." : "");
}

async function einstellungenSpeichern() {

  if (Eltern.beschaeftigt) return;

  if (!Eltern.daten) return;

  let daten;

  try {

    daten = einstellungenLesen();

  } catch (fehler) {

    meldung(
      "speicherMeldung",
      fehler.message,
      "fehler"
    );

    return;

  }

  beschaeftigtSetzen(true);

  $("verwerfenButton").disabled = true;

  const inputs = [
    ...document.querySelectorAll(
      "[data-config]"
    )
  ];

  inputs.forEach(input => {

    input.disabled = true;

  });

  meldung("speicherMeldung", "");
  speicherFortschrittSetzen(true);

  let gespeichert = false;

  try {

    const antwort = await apiAnfrage(
      "eltern_einstellungen",
      "POST",
      daten
    ).finally(() => speicherFortschrittSetzen(false));

    gespeichert = true;

    Eltern.daten.einstellungen = {

      ...Eltern.daten.einstellungen,

      ...(antwort.einstellungen || daten)

    };

    Eltern.geaendert = false;

    await dashboardAbrufen();

    allesAnzeigen();

    meldung(
      "speicherMeldung",
      "Einstellungen erfolgreich gespeichert. Der bisherige Tagesfortschritt bleibt erhalten. Änderungen werden beim nächsten Laden der Trainingsdaten übernommen.",
      "erfolg"
    );

  } catch (fehler) {

    if (!zugangsfehlerBehandeln(fehler)) {

      meldung(
        "speicherMeldung",
        gespeichert
          ? "Einstellungen gespeichert, aber Aktualisierung fehlgeschlagen. Bitte Dashboard neu laden."
          : "Speicherung nicht bestätigt: " +
            fehler.message,
        gespeichert ? "hinweis" : "fehler"
      );

    }

  } finally {

    inputs.forEach(input => {

      input.disabled = false;

    });

    $("verwerfenButton").disabled = false;

    beschaeftigtSetzen(false);

  }

  return gespeichert;

}

/* =========================================================
   17 – ALLGEMEINE VERWALTUNG
   ========================================================= */

// ---------------------------------------------------------
// 17.1 – Verwaltungsinformationen
// ---------------------------------------------------------

function verwaltungAnzeigen() {

  if (!Eltern.daten) return;

  textSetzen(
    "goldBestand",
    zahlText(
      Eltern.daten.stand.goldGesamt
    ) + " Gold"
  );

  textSetzen(
    "backendVersion",
    Eltern.daten.version
  );

  textSetzen(
    "letzteAktualisierung",
    new Date().toLocaleString("de-DE")
  );

  verwaltungsreglerAktualisieren();

}

// ---------------------------------------------------------
// 17.2 – Gemeinsamer Verwaltungsregler
// ---------------------------------------------------------

function verwaltungsreglerErstellen(
  vorgaenger,
  def
) {

  const karte = elementErstellen(
    "article",
    "karte"
  );

  karte.appendChild(
    elementErstellen(
      "h2",
      "",
      def.titel
    )
  );

  const zeile = elementErstellen(
    "div",
    "einstellung-kopf"
  );

  const name = elementErstellen(
    "label",
    "einstellung-name",
    def.name
  );

  const id = "verwaltung_" + def.key;

  name.htmlFor = id;

  const anzeige = elementErstellen(
    "span",
    "einstellung-wert",
    "–"
  );

  zeile.appendChild(name);
  zeile.appendChild(anzeige);

  karte.appendChild(zeile);

  const regler = document.createElement(
    "input"
  );

  regler.type = "range";
  regler.id = id;

  regler.min = String(def.min);
  regler.max = String(def.max);
  regler.step = "1";

  regler.value = String(def.standard);

  regler.style.width = "100%";
  regler.disabled = true;

  karte.appendChild(regler);

  const grenzen = elementErstellen(
    "div",
    "einstellung-grenzen"
  );

  grenzen.appendChild(
    elementErstellen(
      "span",
      "",
      def.format(def.min)
    )
  );

  grenzen.appendChild(
    elementErstellen(
      "span",
      "",
      def.format(def.max)
    )
  );

  karte.appendChild(grenzen);

  const hinweis = elementErstellen(
    "p",
    "einstellung-beschreibung",
    ""
  );

  karte.appendChild(hinweis);

  if (def.empfehlung) {

    karte.appendChild(
      elementErstellen(
        "p",
        "einstellung-beschreibung",
        def.empfehlung
      )
    );

  }

  if (def.info) {

    karte.appendChild(
      elementErstellen(
        "p",
        "einstellung-beschreibung",
        def.info
      )
    );

  }

  const speichern = elementErstellen(
    "button",
    "",
    "Einstellung speichern"
  );

  speichern.type = "button";
  speichern.disabled = true;

  karte.appendChild(speichern);

  const statusmeldung = elementErstellen(
    "p",
    "meldung",
    ""
  );

  statusmeldung.hidden = true;

  statusmeldung.setAttribute(
    "aria-live",
    "polite"
  );

  karte.appendChild(statusmeldung);

  let gespeicherterWert = null;
  let speichert = false;

// -------------------------------------------------------
  // Lokale Statusmeldung
  // -------------------------------------------------------

  function statusMelden(text, typ = "") {

    statusmeldung.textContent = text;

    statusmeldung.className =
      "meldung" + (typ ? " " + typ : "");

    statusmeldung.hidden = !text;

  }

// -------------------------------------------------------
  // Wert validieren
  // -------------------------------------------------------

  function wertGueltig(wert) {

    return (

      Number.isInteger(wert) &&

      wert >= def.min &&

      wert <= def.max

    );

  }

// -------------------------------------------------------
  // Ungespeicherte Änderung erkennen
  // -------------------------------------------------------

  function geaendert() {

    return (

      gespeicherterWert !== null &&

      Number(regler.value) !==
        gespeicherterWert

    );

  }

// -------------------------------------------------------
  // Anzeige und Bedienbarkeit aktualisieren
  // -------------------------------------------------------

  function anzeigeAktualisieren() {

    const wert = Number(regler.value);

    const verfuegbar =

      gespeicherterWert !== null &&

      Boolean(Eltern.schluessel) &&

      Boolean(Eltern.daten);

    anzeige.textContent =

      verfuegbar

        ? def.format(wert)

        : "–";

    hinweis.textContent =

      verfuegbar

        ? def.beschreibung(wert)

        : "Diese Einstellung ist noch nicht verfügbar.";

    regler.disabled =

      !verfuegbar ||

      speichert ||

      Eltern.beschaeftigt;

    speichern.disabled =

      regler.disabled ||

      !wertGueltig(wert) ||

      !geaendert();

  }

// -------------------------------------------------------
  // Serverwert übernehmen
  // -------------------------------------------------------

  function aktualisieren(
    erzwingen = false
  ) {

    if (speichert) {

      anzeigeAktualisieren();

      return;

    }

    const wert =

      Eltern.daten?.einstellungen
        ?.[def.key];

    const regel =

      Eltern.daten?.regeln
        ?.[def.key];

    if (

      !Array.isArray(regel) ||

      regel[0] !== def.min ||

      regel[1] !== def.max ||

      !wertGueltig(wert)

    ) {

      gespeicherterWert = null;

      anzeigeAktualisieren();

      return;

    }

    if (

      erzwingen ||

      wert !== gespeicherterWert

    ) {

      gespeicherterWert = wert;

      regler.value = String(wert);

    }

    anzeigeAktualisieren();

  }

// -------------------------------------------------------
  // Nicht gespeicherte Änderungen verwerfen
  // -------------------------------------------------------

  function verwerfen() {

    if (speichert) return;

    statusMelden("");

    aktualisieren(true);

  }

// -------------------------------------------------------
  // Zustand bei Abmeldung zurücksetzen
  // -------------------------------------------------------

  function zuruecksetzen() {

    gespeicherterWert = null;

    regler.value =
      String(def.standard);

    statusMelden("");

    anzeigeAktualisieren();

  }

// -------------------------------------------------------
  // Regler bedienen
  // -------------------------------------------------------

  regler.addEventListener(
    "input",
    () => {

      statusMelden(

        geaendert()

          ? "Nicht gespeicherte Änderung"

          : "",

        "hinweis"

      );

      anzeigeAktualisieren();

    }
  );

// -------------------------------------------------------
  // Einzelne Einstellung speichern
  // -------------------------------------------------------

  async function speichernAusfuehren() {

      if (

        speichert ||

        Eltern.beschaeftigt ||

        !Eltern.schluessel ||

        !Eltern.daten ||

        !geaendert()

      ) return;

      const wert = Number(regler.value);

      if (!wertGueltig(wert)) return;

      speichert = true;

      beschaeftigtSetzen(true);

      anzeigeAktualisieren();

      statusMelden(
        "Einstellung wird gespeichert ...",
        "laeuft"
      );

      try {

        const antwort = await apiAnfrage(

          "eltern_einstellungen",

          "POST",

          {
            [def.key]: wert
          }

        );

        const bestaetigt =

          antwort.einstellungen
            ?.[def.key];

        if (bestaetigt !== wert) {

          throw new Error(

            "Der gespeicherte Wert konnte " +
            "nicht bestätigt werden."

          );

        }

        Eltern.daten.einstellungen = {

          ...Eltern.daten.einstellungen,

          ...antwort.einstellungen

        };

        gespeicherterWert = bestaetigt;

        regler.value = String(bestaetigt);

        statusMelden(

          def.erfolg(bestaetigt),

          "erfolg"

        );

      } catch (fehler) {

        if (!zugangsfehlerBehandeln(fehler)) {

          statusMelden(

            "Speicherung nicht bestätigt: " +
            fehler.message,

            "fehler"

          );

        }

      } finally {

        speichert = false;

        beschaeftigtSetzen(false);

        aktualisieren();

      }

  }
  speichern.addEventListener("click", speichernAusfuehren);

// -------------------------------------------------------
  // Karte einfügen und registrieren
  // -------------------------------------------------------

  vorgaenger.insertAdjacentElement(
    "afterend",
    karte
  );

  Eltern.verwaltungsregler.set(

    def.key,

    {

      aktualisieren,
      geaendert,
      speichern: speichernAusfuehren,
      verwerfen,
      zuruecksetzen

    }

  );

  aktualisieren();

  return karte;

}

// ---------------------------------------------------------
// 17.3 – Alle Verwaltungsregler aktualisieren
// ---------------------------------------------------------

function verwaltungsreglerAktualisieren() {

  Eltern.verwaltungsregler.forEach(

    regler => regler.aktualisieren()

  );

}

// ---------------------------------------------------------
// 17.4 – Änderungen verwerfen
// ---------------------------------------------------------

function verwaltungsreglerVerwerfen() {

  Eltern.verwaltungsregler.forEach(

    regler => regler.verwerfen()

  );

}

// ---------------------------------------------------------
// 17.5 – Verwaltungsregler zurücksetzen
// ---------------------------------------------------------

function verwaltungsreglerZuruecksetzen() {

  Eltern.verwaltungsregler.forEach(

    regler => regler.zuruecksetzen()

  );

}

/* =========================================================
   18 – ZEITERFASSUNGSEINSTELLUNGEN
   ========================================================= */

function inaktivitaetsreglerEinrichten(
  designKarte
) {

  return verwaltungsreglerErstellen(

    designKarte,

    {

      key: "Inaktivitaetsgrenze",

      titel: "Zeiterfassung",

      name: "Inaktivitätsgrenze",

      min: 1,

      max: 15,

      standard: 5,

      format: wert =>
        wert + " Min.",

      beschreibung: wert =>

        "Nach " + wert +

        (wert === 1
          ? " Minute"
          : " Minuten") +

        " ohne Interaktion wird " +

        "die Inaktivitätszeit rückwirkend " +

        "aus der Statistik entfernt. " +

        "Ein laufendes Training wird " +

        "automatisch pausiert.",

      erfolg: wert =>

        "Gespeichert: " + wert +

        (wert === 1
          ? " Minute."
          : " Minuten.") +

        " Gilt für alle Lerngeräte " +

        "nach Aktualisierung der Einstellungen."

    }

  );

}

/* =========================================================
   19 – SPEICHERUNG UND PERFORMANCE
   ========================================================= */

function performancereglerEinrichten(
  zeitKarte
) {

  return verwaltungsreglerErstellen(

    zeitKarte,

    {

      key: "Max_Offene_Antworten",

      titel: "Speicherung und Performance",

      name: "Maximal offene Antworten",

      min: 1,

      max: 10,

      standard: 5,

      format: wert =>
        String(wert),

      beschreibung: wert =>

        "Bis zu " + wert +

        (wert === 1
          ? " Antwort darf "
          : " Antworten dürfen ") +

        "gleichzeitig auf die " +

        "Serverbestätigung warten. " +

        "Sobald die Warteschlange voll ist, " +

        "wartet die App bei der nächsten " +

        "Antwort auf freien Speicherplatz.",

      empfehlung:

        "Empfohlene Einstellung: 5 Antworten.",

      info:

        "Ein höherer Wert ermöglicht längeres " +

        "Weiterrechnen bei langsamer Verbindung. " +

        "Beim abrupten Schließen der App können " +

        "noch ungespeicherte Antworten verloren gehen.",

      erfolg: wert =>

        "Gespeichert: " + wert +

        (wert === 1
          ? " offene Antwort."
          : " offene Antworten.") +

        " Gilt ab dem nächsten Training."

    }

  );

}

/* =========================================================
   20 – BROWSEREREIGNISSE
   ========================================================= */

function ereignisseEinrichten() {

  $("loginForm").addEventListener(
    "submit",
    event => {

      event.preventDefault();

      anmelden(
        $("elternSchluessel").value,
        $("zugangMerken").checked
      );

    }
  );

  $("zurueckButton").addEventListener(
    "click",
    () => {

      if (Eltern.beschaeftigt) return;

      seiteAnzeigen("startseite");

    }
  );

  $("verwaltungButton").addEventListener(
    "click",
    () => {

      if (Eltern.beschaeftigt) return;

      seiteAnzeigen("verwaltungsseite");

    }
  );

  $("aktualisierenButton").addEventListener(
    "click",
    async () => {

      if (Eltern.beschaeftigt) return;

      if (!(await aenderungenVerwerfen())) return;

      dashboardLaden(true);

    }
  );

  $("abmeldenButton").addEventListener(
    "click",
    () => {

      if (Eltern.beschaeftigt) return;

      abmelden();

    }
  );

  document.querySelectorAll(
    "[data-zeitraum]"
  ).forEach(button => {

    button.addEventListener(
      "click",
      () => zeitraumWaehlen(
        button.dataset.zeitraum
      )
    );

  });

  document.querySelectorAll(
    "[data-fachansicht]"
  ).forEach(button => {

    button.addEventListener(
      "click",
      () => {

        if (Eltern.beschaeftigt) return;

        fachansichtAnzeigen(
          button.dataset.fachansicht
        );

      }
    );

  });

  $("einstellungenForm").addEventListener(
    "submit",
    event => {

      event.preventDefault();

      einstellungenSpeichern();

    }
  );

  $("verwerfenButton").addEventListener(
    "click",
    async () => {

      if (Eltern.beschaeftigt) return;

      if (!(await anwendungsDialogOeffnen("Änderungen verwerfen", {
        text: "Nicht gespeicherte Änderungen verwerfen?", typ: "hinweis",
        bestaetigen: "Verwerfen", gefahr: true
      }))) return;
      aenderungenZuruecksetzen();

      einstellungenAnzeigen();

      meldung(
        "speicherMeldung",
        "Änderungen verworfen.",
        "hinweis"
      );

    }
  );

  window.addEventListener(
    "beforeunload",
    event => {

      if (

        aenderungenVorhanden() ||

        Eltern.beschaeftigt

      ) {

        event.preventDefault();

        event.returnValue = "";

      }

    }
  );

}

/* =========================================================
   21 – INITIALISIERUNG
   ========================================================= */

function elternAppStarten() {

  const designKarte =
    designEinrichten();

  const zeitKarte =
    inaktivitaetsreglerEinrichten(
      designKarte
    );

  performancereglerEinrichten(
    zeitKarte
  );

    elternHistorieInitialisieren();

  ereignisseEinrichten();

  elternDatumswechselEinrichten();

  console.log(

    "Elternzentrale " +

    ELTERN_VERSION +

    " gestartet."

  );

  const schluessel =
    speicherLesen(STORAGE.zugang);

  if (schluessel) {

    $("zugangMerken").checked = true;

    anmelden(
      schluessel,
      true
    );

  }

}

elternAppStarten();

/* =========================================================
   ENDE – ELTERNZENTRALE VERSION 1.5.1
   ========================================================= */

/* =========================================================
   22 – HISTORISCHE BACKEND-KOMMUNIKATION
   ========================================================= */

function elternDashboardDatenPruefen(daten) {

  if (
    !daten ||
    !ELTERN_SERVER_VERSIONEN.includes(
      daten.version
    )
  ) {

    throw new Error(
      "Das Eltern-Backend ist nicht kompatibel."
    );

  }

  if (
    !daten.zeiten ||
    !daten.stand ||
    !daten.einstellungen ||
    !daten.regeln ||
    !Array.isArray(daten.faecher)
  ) {

    throw new Error(
      "Unvollständige Serverdaten."
    );

  }

  return true;

}

async function elternDashboardDatenAbrufen(

  anfrage,

  zeitraum,

  datum,

  historie

) {

  if (
    !["heute", "tag", "woche", "monat",
      "jahr", "gesamt"].includes(zeitraum)
  ) {

    throw new Error(
      "Ungültiger Zeitraum."
    );

  }

/* -----------------------------------------------------
     22.1 – Historienmodul nicht verfügbar
     ----------------------------------------------------- */

  if (!historie) {

    const daten = await anfrage(
      "eltern_dashboard"
    );

    elternDashboardDatenPruefen(daten);

    return {

      daten,

      historisch: false

    };

  }

/* -----------------------------------------------------
     22.2 – Bezugsdatum prüfen
     ----------------------------------------------------- */

  const heute = historie.heute();

  if (
    !historie.datumGueltig(datum) ||
    datum > heute
  ) {

    throw new Error(
      "Ungültiges historisches Bezugsdatum."
    );

  }

/* -----------------------------------------------------
     22.3 – Historisches Backend anfragen
     ----------------------------------------------------- */

  let daten;

  try {

    daten = await anfrage(

      "eltern_historie",

      "GET",

      {datum}

    );

  } catch (fehler) {

/* ---------------------------------------------------
       22.4 – Kontrollierter Kompatibilitätsmodus
       --------------------------------------------------- */

    if (!fehler.zugangVerweigert) {

      throw fehler;

    }

    if (
      datum !== heute &&
      zeitraum !== "gesamt"
    ) {

      throw new Error(

        "Historische Daten konnten nicht geladen " +
        "werden. Bitte die Verbindung oder den " +
        "Eltern-Zugang prüfen."

      );

    }

    daten = await anfrage(
      "eltern_dashboard"
    );

    elternDashboardDatenPruefen(daten);

    return {

      daten,

      historisch: false

    };

  }

/* -----------------------------------------------------
     22.5 – Historische Antwort validieren
     ----------------------------------------------------- */

  elternDashboardDatenPruefen(daten);

  historie.pruefen(daten);

  const erwartet = zeitraum === "heute"

    ? "tag"

    : zeitraum;

  if (
    daten.kalender.zeitraum !== erwartet
  ) {

    throw new Error(
      "Der Server lieferte einen falschen Zeitraum."
    );

  }

  if (
    erwartet !== "gesamt" &&
    daten.kalender.bezugsdatum !== datum
  ) {

    throw new Error(
      "Der Server lieferte ein falsches Bezugsdatum."
    );

  }

  return {

    daten,

    historisch: true

  };

}

/* =========================================================
   23 – BACKEND-KOMPATIBILITÄTSTESTS

   Ausschließlich simulierte Serverantworten.
   Keine echten Serveranfragen.
   Keine Änderungen an Lerndaten.
   ========================================================= */


/* =====================================================
   24 – HISTORIENMODUL INTEGRATION
   ===================================================== */

function elternHistorieInitialisieren(

  historie = typeof ElternHistorie !== "undefined"
    ? ElternHistorie
    : null

) {

  if (

    !historie ||

    typeof historie.einrichten !== "function"

  ) {

    return false;

  }

  historie.einrichten();

  return true;

}

function elternHistorieAnzeigeAktualisieren(

  historie = typeof ElternHistorie !== "undefined"
    ? ElternHistorie
    : null,

  eltern = Eltern

) {

  if (

    !historie ||

    typeof historie.anzeigen !== "function" ||

    typeof historie.zuruecksetzen !== "function"

  ) {

    return false;

  }

  if (

    !eltern.schluessel ||

    !eltern.daten ||

    !eltern.daten.diagramm ||

    !eltern.daten.kalender

  ) {

    historie.zuruecksetzen();

    return false;

  }

  historie.anzeigen();

  return true;

}

/* =====================================================
   25 – HISTORIENINTEGRATION TESTEN
   ===================================================== */


/* =====================================================
   26 – TAGESZIELE IM ZEITDASHBOARD
   VERSION 1.5.2
   ===================================================== */

function elternTageszieleFachAnzeigen(

  container,

  fachId,

  eltern = Eltern,

  modul = typeof ElternTagesziele !== "undefined"
    ? ElternTagesziele
    : null

) {

  if (

    !container ||

    typeof fachId !== "string" ||

    !fachId ||

    !eltern ||

    !eltern.daten ||

    !modul ||

    typeof modul.anzeigen !== "function" ||

    typeof modul.heute !== "function"

  ) {

    return false;

  }

  try {

    modul.anzeigen(

      container,

      fachId,

      eltern.daten,

      eltern.zeitraum,

      modul.heute()

    );

    return true;

  } catch (fehler) {

    console.warn(

      "[Tagesziele] Anzeige fehlgeschlagen:",

      fehler.message

    );

    return false;

  }

}

/* =====================================================
   27 – TAGESZIEL-INTEGRATIONSTESTS
   ===================================================== */


/* =====================================================
   LERNZEITZIEL – INTEGRATION ELTERNZENTRALE
   VERSION 1.5.2
   ===================================================== */

/* -----------------------------------------------------
   01 – AKTUELLER REGLER
   ----------------------------------------------------- */

/* -----------------------------------------------------
   02 – ÄNDERUNG MELDEN
   ----------------------------------------------------- */

function elternLernzeitzielAenderung() {

  if (Eltern.beschaeftigt) return;

  einstellungenAenderungsstatusAktualisieren();

}

/* -----------------------------------------------------
   03 – KARTE UND REGLER ANZEIGEN
   ----------------------------------------------------- */

function elternLernzeitzielAnzeigen() {

  const karte = $("lernzeitzielKarte");

  const container = $("einstellungenLernzeit");

  elternLernzeitzielRegler = null;

  if (karte) {

    karte.hidden = true;

  }

  if (container) {

    container.replaceChildren();

  }

  if (

    !karte ||

    !container ||

    !Eltern.daten ||

    typeof ElternLernzeitziel !== "object"

  ) {

    return false;

  }

  const fach = Eltern.fach;

  const config = Eltern.daten.einstellungen;

  const regeln = Eltern.daten.regeln;

  elternLernzeitzielRegler =

    ElternLernzeitziel.anzeigen(

      karte,

      container,

      fach,

      config,

      regeln,

      elternLernzeitzielAenderung

    );

  elternLernzeitzielSperrungAktualisieren();

  return elternLernzeitzielRegler !== null;

}

/* -----------------------------------------------------
   04 – EINSTELLUNGSWERT ERGÄNZEN
   ----------------------------------------------------- */

function elternLernzeitzielDatenErgaenzen(

  daten,

  fach,

  config,

  regeln,

  regler,

  modul = ElternLernzeitziel

) {

  if (

    !daten ||

    typeof daten !== "object" ||

    Array.isArray(daten)

  ) {

    throw new Error(

      "Ungültige Einstellungsdaten."

    );

  }

  if (!modul.unterstuetzt(

    fach,

    config,

    regeln

  )) {

    if (regler?.geaendert()) {

      throw new Error(

        "Das Lernzeitziel wird vom Server " +

        "nicht mehr unterstützt. " +

        "Bitte Dashboard neu laden."

      );

    }

    return daten;

  }

  const key = modul.schluessel(fach);

  if (

    !regler ||

    regler.fach !== fach ||

    regler.key !== key ||

    typeof regler.wertLesen !== "function"

  ) {

    throw new Error(

      "Lernzeitziel nicht verfügbar. " +

      "Bitte Dashboard neu laden."

    );

  }

  const wert = regler.wertLesen();

  if (!modul.wertGueltig(wert)) {

    throw new Error(

      "Ungültiges Lernzeitziel."

    );

  }

  daten[key] = wert;

  return daten;

}

/* -----------------------------------------------------
   05 – PRODUKTIVE EINSTELLUNGEN ERGÄNZEN
   ----------------------------------------------------- */

function elternLernzeitzielLesen(daten) {

  if (

    !Eltern.daten ||

    typeof ElternLernzeitziel !== "object"

  ) {

    throw new Error(

      "Lernzeitziel-Modul oder " +

      "Serverdaten nicht verfügbar."

    );

  }

  return elternLernzeitzielDatenErgaenzen(

    daten,

    Eltern.fach,

    Eltern.daten.einstellungen,

    Eltern.daten.regeln,

    elternLernzeitzielRegler

  );

}

/* -----------------------------------------------------
   06 – SPERRUNG AKTUALISIEREN
   ----------------------------------------------------- */

function elternLernzeitzielSperrungAktualisieren() {

  if (!elternLernzeitzielRegler) {

    return;

  }

  elternLernzeitzielRegler.sperren(

    Eltern.beschaeftigt

  );

}

/* -----------------------------------------------------
   07 – REGLER ZURÜCKSETZEN
   ----------------------------------------------------- */

function elternLernzeitzielZuruecksetzen() {

  elternLernzeitzielRegler = null;

  const karte = $("lernzeitzielKarte");

  const container = $("einstellungenLernzeit");

  if (karte) {

    karte.hidden = true;

  }

  if (container) {

    container.replaceChildren();

  }

}

/* =====================================================
   AUTOMATISCHE INTEGRATIONSTESTS
   VERSION 1.5.2
   ===================================================== */


/* =====================================================
   ENDE – LERNZEITZIEL-INTEGRATION
   ===================================================== */

/* =====================================================
   LERNZEITZIEL – VERBINDUNGSTESTS
   VERSION 1.5.2
   ===================================================== */


/* =====================================================
   ENDE – LERNZEITZIEL-VERBINDUNGSTESTS
   ===================================================== */

/* =====================================================
   DATUMSWECHSEL – ELTERNZENTRALE
   VERSION 1.5.2
   ===================================================== */

/* -----------------------------------------------------
   01 – DATUMSWECHSEL PLANEN
   ----------------------------------------------------- */

function elternDatumswechselPlanen(
  bisher,
  heute,
  zeitraum,
  kalender = null
) {

  if (!bisher || !heute || bisher === heute) {

    return null;

  }

  // Bisheriges Backend ohne Historienfunktion.

  if (!kalender) {

    return {

      zeitraum,
      datum: heute,
      historisch: false,
      folgtHeute: true

    };

  }

  const typ = kalender.zeitraum === "heute"
    ? "tag"
    : kalender.zeitraum;

  const folgtHeute =

    typ === "gesamt" ||

    kalender.aktuellerZeitraum === true;

  return {

    zeitraum: typ,

    datum: folgtHeute
      ? heute
      : kalender.bezugsdatum,

    historisch: true,

    folgtHeute

  };

}

/* -----------------------------------------------------
   02 – DATUMSWECHSEL ÜBERWACHEN
   ----------------------------------------------------- */

function elternDatumswechselEinrichten() {

  // Der Timer wird nur einmal eingerichtet.

  if (
    elternDatumswechselEinrichten.aktiv
  ) {

    return false;

  }

  if (
    typeof ElternHistorie === "undefined"
  ) {

    return false;

  }

  elternDatumswechselEinrichten.aktiv = true;

  let letzterTag =
    ElternHistorie.heute();

  let naechsterVersuch = 0;

  let laeuft = false;

async function pruefen() {

    const heute =
      ElternHistorie.heute();

    // Ohne Anmeldung keine Serveranfragen.

    if (
      !Eltern.schluessel ||
      !Eltern.daten
    ) {

      letzterTag = heute;

      naechsterVersuch = 0;

      return;

    }

    // Laufende Vorgänge und Änderungen schützen.

    if (

      laeuft ||

      Eltern.beschaeftigt ||

      aenderungenVorhanden() ||

      document.hidden

    ) {

      return;

    }

    const bisher =

      Eltern.daten.kalender?.heute ||

      letzterTag;

    if (bisher === heute) {

      letzterTag = heute;

      naechsterVersuch = 0;

      return;

    }

    if (
      Date.now() < naechsterVersuch
    ) {

      return;

    }

    const plan = elternDatumswechselPlanen(

      bisher,

      heute,

      Eltern.zeitraum,

      Eltern.daten.kalender || null

    );

    if (!plan) return;

    laeuft = true;

    try {

      let ok;

      if (plan.historisch) {

        ok = await ElternHistorie.wechseln(

          plan.zeitraum,

          plan.datum

        );

      } else {

        ok = await dashboardLaden();

      }

      if (ok) {

        letzterTag = heute;

        naechsterVersuch = 0;

        console.log(

          "Elternzentrale: Datumswechsel " +

          bisher + " → " + heute

        );

      } else {

        naechsterVersuch =
          Date.now() + 30000;

      }

    } catch (fehler) {

      naechsterVersuch =
        Date.now() + 30000;

      console.warn(

        "Datumswechsel wird erneut versucht:",

        fehler.message

      );

    } finally {

      laeuft = false;

    }

  }

/* ---------------------------------------------------
     02.1 – Lokale Datumsprüfung
     --------------------------------------------------- */

  setInterval(

    pruefen,

    1000

  );

/* ---------------------------------------------------
     02.2 – Rückkehr aus dem Hintergrund
     --------------------------------------------------- */

  document.addEventListener(

    "visibilitychange",

    () => {

      if (!document.hidden) {

        pruefen();

      }

    }

  );

  window.addEventListener(

    "pageshow",

    pruefen

  );

  window.addEventListener(

    "focus",

    pruefen

  );

  return true;

}

/* =====================================================
   AUTOMATISCHE TESTS – DATUMSWECHSEL
   ===================================================== */


/* =====================================================
   ENDE – DATUMSWECHSEL ELTERNZENTRALE
   ===================================================== */

/* =====================================================
   28 – ZEITÜBERSICHT – KLAPPFUNKTIONSTESTS
   VERSION 1.5.2

   Ausschließlich isolierte HTML-Elemente.
   Keine Serveranfragen.
   Keine Änderungen an produktiven Daten.
   ===================================================== */


/* =====================================================
   ENDE – ZEITÜBERSICHT-KLAPPFUNKTIONSTESTS
   ===================================================== */

/* =========================================================
   29 – HEUTIGER FORTSCHRITT – LERNZEITTESTS
   VERSION 1.5.2
   ========================================================= */


/* =========================================================
   ENDE – HEUTIGER FORTSCHRITT – LERNZEITTESTS
   ========================================================= */

/* =========================================================
   30 – HEUTIGER FORTSCHRITT – FARBTESTS
   ========================================================= */

// Einklappbare Karten: vorhandene DOM-Knoten und Ereignisse bleiben erhalten.
function elternBereicheVorbereiten() {
  document.querySelectorAll('#fachseite article.karte, #verwaltungsseite article.karte').forEach(karte => {
    if (karte.dataset.klappbar || karte.dataset.immerSichtbar) return;
    const titel = Array.from(karte.children).find(e => e.tagName === 'H2');
    if (!titel) return;
    const details = document.createElement('details');
    details.className = 'eltern-klappbereich';
    const summary = document.createElement('summary');
    summary.append(titel);
    details.append(summary);
    const inhalt = document.createElement('div');
    inhalt.className = 'eltern-klappinhalt';
    while (karte.firstChild) inhalt.append(karte.firstChild);
    details.append(inhalt);
    karte.append(details);
    karte.dataset.klappbar = 'true';
  });
}
function elternBereicheSchliessen() {
  elternBereicheVorbereiten();
  document.querySelectorAll('.eltern-klappbereich, #zeituebersicht').forEach(e => e.open = false);
}
document.addEventListener('DOMContentLoaded', () => {
  elternBereicheVorbereiten();
  const verwaltung = document.getElementById('verwaltungEinstellungen');
  if (verwaltung) new MutationObserver(elternBereicheVorbereiten).observe(verwaltung, {childList:true});
});

// Fachkacheln verwenden ausschließlich den separat geladenen heutigen Stand.
const ELTERN_PLATZHALTER = [
  {id:"deutsch", name:"Deutsch", symbol:"📚", platzhalter:true},
  {id:"englisch", name:"Englisch", symbol:"🇬🇧", platzhalter:true},
  {id:"hsu", name:"HSU", symbol:"🌍", platzhalter:true}
];
function elternKachelZustand() {
  const daten = Eltern.tagesdaten || Eltern.daten;
  return {...Eltern, zeitraum:"heute", daten:{...daten, faecher:[...daten.faecher,
    ...ELTERN_PLATZHALTER.filter(f => !daten.faecher.some(v => v.id === f.id))]}};
}

let fachVerwaltungEntwurf=null, fachVerwaltungGespeichert=null;
const fachVerwaltungNamen={mathe:'Mathematik',deutsch:'Deutsch',englisch:'Englisch',hsu:'HSU'};
function fachVerwaltungRang(id){ const i=fachVerwaltungGespeichert?.findIndex(f=>f.id===(id==="mathematik"?"mathe":id))??-1; return i<0?999:i; }
function fachVerwaltungSignatur(liste){return JSON.stringify(liste?.map(f=>[f.id,!!f.sichtbar])??null);}
async function fachVerwaltungLaden(streng=false){
  const box=document.getElementById('fachVerwaltungListe');
  const status=document.getElementById('fachVerwaltungStatus');
  const btn=document.getElementById('fachVerwaltungSpeichern');
  try {
    const r=await apiAnfrage('fachverwaltung');
    if(!Array.isArray(r.faecher)) throw Error('Backend noch nicht aktualisiert.');
    const lokal=fachVerwaltungEntwurf!==null && fachVerwaltungSignatur(fachVerwaltungEntwurf)!==fachVerwaltungSignatur(fachVerwaltungGespeichert);
    fachVerwaltungGespeichert=r.faecher;
    if(lokal || box.querySelector('.fach-gezogen') || box.inert){
      status.textContent='Serverdaten abgeglichen. Lokaler Entwurf bleibt erhalten.';
    }else{
      fachVerwaltungEntwurf=r.faecher.map(f=>({...f}));
      fachVerwaltungZeichnen(); status.textContent='';
    }
  }catch(e){status.textContent=e.message; if(!fachVerwaltungEntwurf)btn.disabled=true; if(streng)throw e;}
}
function fachVerwaltungZeichnen(){
  const box=document.getElementById('fachVerwaltungListe'); box.replaceChildren();
  const speichern=document.getElementById('fachVerwaltungSpeichern');
  fachVerwaltungEntwurf.forEach(f=>{
    const row=document.createElement('div'); row.className='fachverwaltung-zeile';
    const griff=document.createElement('button'); griff.type='button'; griff.className='fach-griff'; griff.textContent='⠿';
    griff.setAttribute('aria-label',fachVerwaltungNamen[f.id]+' verschieben (Pfeiltasten oder ziehen)');
    const name=document.createElement('strong'); name.textContent=fachVerwaltungNamen[f.id];
    const sicht=document.createElement('button'); sicht.type='button'; sicht.className='fach-sichtbar';
    sicht.textContent=f.sichtbar?'Anzeigen':'Ausblenden'; sicht.setAttribute('aria-pressed',String(f.sichtbar));
    sicht.setAttribute('aria-label',fachVerwaltungNamen[f.id]+': '+(f.sichtbar?'sichtbar':'ausgeblendet'));
    sicht.disabled=f.sichtbar&&fachVerwaltungEntwurf.filter(x=>x.sichtbar).length===1;
    sicht.onclick=()=>{f.sichtbar=!f.sichtbar;fachVerwaltungZeichnen();};
    let pointer=null, original=null;
    griff.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0||pointer!==null)return;
      e.preventDefault(); pointer=e.pointerId; original=fachVerwaltungEntwurf.slice();
      griff.setPointerCapture(pointer); row.classList.add('fach-gezogen'); speichern.disabled=true;
    });
    griff.addEventListener('pointermove',e=>{
      if(e.pointerId!==pointer)return;
      const rows=Array.from(box.children); const from=rows.indexOf(row);
      let to=from;
      for(let i=0;i<rows.length;i++){
        if(i===from)continue;
        const r=rows[i].getBoundingClientRect(); const mid=r.top+r.height/2;
        if(i<from&&e.clientY<mid){to=i;break;}
        if(i>from&&e.clientY>mid)to=i;
      }
      if(to===from)return;
      fachVerwaltungEntwurf.splice(from,1); fachVerwaltungEntwurf.splice(to,0,f);
      // Keep the captured grip mounted: move siblings around the dragged row.
      if(to<from){for(let i=from-1;i>=to;i--)box.insertBefore(rows[i],row.nextSibling);}
      else {for(let i=from+1;i<=to;i++)box.insertBefore(rows[i],row);}
    });
    function ende(e,abbruch){
      if(e.pointerId!==pointer)return;
      const id=pointer; pointer=null;
      if(griff.hasPointerCapture(id))griff.releasePointerCapture(id);
      if(abbruch)fachVerwaltungEntwurf=original;
      fachVerwaltungZeichnen();
    }
    griff.addEventListener('pointerup',e=>ende(e,false));
    griff.addEventListener('pointercancel',e=>ende(e,true));
    griff.addEventListener('lostpointercapture',e=>ende(e,true));
    griff.addEventListener('keydown',e=>{
      if(!['ArrowUp','ArrowDown'].includes(e.key))return;
      e.preventDefault();const i=fachVerwaltungEntwurf.indexOf(f),j=i+(e.key==='ArrowUp'?-1:1);
      if(j<0||j>=fachVerwaltungEntwurf.length)return;
      fachVerwaltungEntwurf.splice(i,1);fachVerwaltungEntwurf.splice(j,0,f);fachVerwaltungZeichnen();box.children[j].firstElementChild.focus();
    });
    row.append(griff,name,sicht);box.append(row);
  });
  speichern.disabled=false;
}
document.addEventListener('DOMContentLoaded',()=>{
  const btn=document.getElementById('fachVerwaltungSpeichern'); btn.disabled=true;
  btn.onclick=async()=>{btn.disabled=true;const box=document.getElementById('fachVerwaltungListe');box.inert=true;const status=document.getElementById('fachVerwaltungStatus');try{const r=await apiAnfrage('fachverwaltung','POST',{faecher:fachVerwaltungEntwurf});fachVerwaltungGespeichert=r.faecher;fachVerwaltungEntwurf=r.faecher.map(f=>({...f}));fachVerwaltungZeichnen();fachKachelnAnzeigen($('fachKacheln'),elternKachelZustand());status.textContent='Gespeichert.';}catch(e){status.textContent=e.message;}finally{box.inert=false;btn.disabled=false;}};
});
