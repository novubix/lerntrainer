/* =========================================================
   LERNTRAINER – PROGRAMMSTEUERUNG
   VERSION 1.5.2

   INHALTSVERZEICHNIS

   01 – Konfiguration
   02 – Globale Variablen
   03 – Piratenränge
   04 – Allgemeine Hilfsfunktionen
   05 – Piratenprofil und Gold
   06 – Serverstand übernehmen
   07 – Mathematik-Menü
        07.0 – Erfolgsfarbe der Fortschrittsbalken
        07.1 – Trainingsdaten vorbereiten
        07.2 – Tagestraining
        07.3 – Freies Üben
        07.4 – Tagesmission in der Fächerübersicht
        07.4.1 – Anzeigedaten berechnen
        07.4.2 – Tagesmission darstellen
        07.4.3 – Tagesmission aktualisieren
   08 – Meldungen
   09 – Seitenverwaltung
   10 – Serverkommunikation
        10.1 – Gültigkeit der geladenen Daten prüfen
        10.2 – Tatsächliche Serveranfrage
        10.3 – Serveranfragen koordinieren
   11 – Anmeldung
        11.1 – Zeiterfassung starten
        11.2 – Zugang lokal speichern
        11.3 – Fächerübersicht anzeigen
   12 – Menüaktualisierung
   13 – Training starten
        13.1 – Serverdaten prüfen
        13.2 – Tagestraining prüfen
        13.3 – Trainingsseite öffnen
        13.4 – Trainingsmodul starten
   14 – Bestätigungsdialog
   15 – Sichtbarkeit und Hintergrund
   16 – Tageswechsel
        16.1 – Deutsches Datum ermitteln
        16.2 – Zustände der Tageswechselprüfung
        16.3 – Regelmäßige Prüfung im Menü
   17 – Physische Tastatur
   18 – Automatische Anmeldung
        18.1 – Zugangsschlüssel aus URL
        18.2 – Zugang aus lokalem Speicher
        18.3 – Zugang aus Cookie
        18.4 – Anmeldung ausführen
      19 – Programmstart
   20 – Automatische Serverkompatibilitätstests
        20.1 – Lerntrainer-Version
        20.2 – Unterstützte Serverversionen
        20.3 – Unbekannte Serverversionen
        20.4 – Ungültige Versionsangaben
        20.5 – Vollständigkeit der Serverantwort
        20.6 – Bestehende Serverkommunikation
        20.7 – Testergebnis
   21 – Automatische Tests der Tagesmissionsanzeige
        21.1 – Testvorbereitung
        21.2 – Berechnungstests
        21.3 – Darstellungstests
        21.4 – Testergebnis
   22 – INTEGRATIONSTESTS DER TAGESZIELANZEIGEN
        22.1 – Testumgebung
        22.2 – Unterschiedliche Fortschritte
        22.3 – Erreichtes Lernzeitziel
        22.4 – Erreichtes Aufgabenziel
        22.5 – Beide Tagesziele erreicht
        22.6 – Deaktiviertes Lernzeitziel
        22.7 – Unvollständige Lernzeitdaten
        22.8 – Wiederholte Aktualisierungen
        22.9 – Testergebnis
   23 – HTML-STRUKTURTESTS DER TAGESZIELANZEIGEN
        23.1 – Testumgebung
        23.2 – Gemeinsamer Tageszielcontainer
        23.3 – Eindeutige Datenattribute
        23.4 – Vollständigkeit der Anzeigeelemente
        23.5 – Fortschrittsbalken
        23.6 – Testergebnis
   24 – Tests der Fortschrittsfarben und Trainingsreihenfolge
        
      ========================================================= */

/* =========================================================
   01 – KONFIGURATION
   ========================================================= */

const LERNTRAINER_VERSION = "1.5.2";

const API = window.LerntrainerServer.api;
const zugangSpeichername = "mathetrainer_key";

const SERVER_VERSIONEN = [
  "1.4",
  "1.5",
  "1.5.1",
  "1.5.2"
];

// Gültigkeitsdauer der geladenen Einstellungen.
// 60.000 Millisekunden = 60 Sekunden.

const SERVER_CACHE_DAUER = 60000;

// Intervall zur Prüfung des Tageswechsels.

const TAGESWECHSEL_INTERVALL = 1000;

/* =========================================================
   02 – GLOBALE VARIABLEN
   ========================================================= */

// Einstellungen und Trainingsfortschritt

let einstellungen = {};
// Alte Warteschlangen bleiben an den Datenstand dieses Dokuments gebunden.
window.addEventListener("lerntrainer-datenstand-veraltet", event => meldung(event.detail));

let zugang = "";
let serverStand = null;
let goldGesamt = 0;

// Programmzustände

let vorherPausiert = false;
let dialogUnterbrochen = false;
let verbindet = false;
let trainingStartet = false;
let menuAktualisiert = false;

// Serverkommunikation

let letzteServerAktualisierung = 0;
let laufendeServerAnfrage = null;
let laufenderAnfrageKey = "";

let serverDatenGueltig = false;

/* =========================================================
   03 – PIRATENRÄNGE
   ========================================================= */

const PiratenRaenge = [

  {
    name: "Schiffsjunge",
    symbol: "🛶",
    gold: 0
  },

  {
    name: "Matrose",
    symbol: "⚓",
    gold: 1000
  },

  {
    name: "Schatzjäger",
    symbol: "🗺️",
    gold: 2500
  },

  {
    name: "Steuermann",
    symbol: "⛵",
    gold: 5000
  },

  {
    name: "Kapitän",
    symbol: "🏴‍☠️",
    gold: 10000
  },

  {
    name: "Piratenlegende",
    symbol: "⚔️",
    gold: 25000
  },

  {
    name: "Piratenkönig",
    symbol: "👑",
    gold: 50000
  }

];

/* =========================================================
   04 – ALLGEMEINE HILFSFUNKTIONEN
   ========================================================= */

function textSetzen(id, text) {

  const feld = document.getElementById(id);

  if (feld) {
    feld.textContent = text;
  }

}

function seiteSichtbar(id) {

  const seite = document.getElementById(id);

  return Boolean(seite && !seite.hidden);

}

function imMenue() {

  return (
    seiteSichtbar("faecherseite") ||
    seiteSichtbar("startseite")
  );

}

function prozentBerechnen(wert, maximum) {

  if (maximum <= 0) return 0;

  return Math.min(
    100,
    Math.max(0, wert / maximum * 100)
  );

}

/* =========================================================
   05 – PIRATENPROFIL UND GOLD
   ========================================================= */

function piratenProfilAktualisieren() {

  let rangIndex = 0;

  PiratenRaenge.forEach((rang, index) => {

    if (goldGesamt >= rang.gold) {
      rangIndex = index;
    }

  });

  const rang = PiratenRaenge[rangIndex];

  const naechster =
    PiratenRaenge[rangIndex + 1];

  const goldText =
    goldGesamt.toLocaleString("de-DE");

// Goldbestand anzeigen

  textSetzen("goldStand", goldText);

  textSetzen("matheGoldStand", goldText);

// Aktuellen Rang anzeigen

  textSetzen(
    "rangSymbol",
    rang.symbol
  );

  textSetzen(
    "piratenRang",
    "Rang " + (rangIndex + 1) +
    " – " + rang.name
  );

// Fortschritt zum nächsten Rang

  if (naechster) {

    const fortschritt =
      goldGesamt - rang.gold;

    const benoetigt =
      naechster.gold - rang.gold;

    const prozent =
      prozentBerechnen(
        fortschritt,
        benoetigt
      );

    document.getElementById("rangBalken")
      .style.width = prozent + "%";

    textSetzen(
      "naechsterRang",
      "Nächster Rang: " + naechster.name
    );

    textSetzen(
      "rangFortschritt",
      goldText + " / " +
      naechster.gold.toLocaleString("de-DE")
    );

  } else {

    document.getElementById("rangBalken")
      .style.width = "100%";

    textSetzen(
      "naechsterRang",
      "Höchster Rang erreicht!"
    );

    textSetzen(
      "rangFortschritt",
      "100 %"
    );

  }

}

/* =========================================================
   06 – SERVERSTAND ÜBERNEHMEN
   ========================================================= */

// Wird auch von training.js aufgerufen,
// sobald eine Antwort gespeichert wurde.

function serverStandAktualisieren(stand) {

  if (!stand) return;

  serverStand = stand;

  goldGesamt =
    Number(stand.goldGesamt) || 0;

  piratenProfilAktualisieren();

  matheMenuAktualisieren();

}

/* =========================================================
   07 – MATHEMATIK-MENÜ
   ========================================================= */

// 07.0 – Erfolgsfarbe der Fortschrittsbalken
function missionsBalkenErfolgSetzen(balken, erreicht) {
  balken.classList.toggle("erreicht", erreicht === true);
}

function matheMenuAktualisieren() {

  if (!serverStand) return;

// -------------------------------------------------------
  // 07.1 – Trainingsdaten vorbereiten
  // -------------------------------------------------------

  const ziel = Math.max(
    1,
    Number(serverStand.tagesziel) || 30
  );

  const fortschritt =
    Number(serverStand.tagesfortschritt) || 0;

  const abgeschlossen =
    serverStand.tageszielAbgeschlossen === true;

  const uebungsziel = Math.max(
    1,
    Number(serverStand.uebungsziel) || 25
  );

  const uebungsfortschritt =
    Number(serverStand.uebungsfortschritt) || 0;

  const bonus =
    Number(serverStand.uebungsbonus) || 0;

  const neuerTag =
    serverStand.datum !== deutscherTrainingstag();

  const tagesSperre =
    Training.tagestrainingGesperrt();

// -------------------------------------------------------
  // 07.2 – Tagestraining
  // -------------------------------------------------------

  textSetzen(
    "menuTagesZahl",
    fortschritt + " / " + ziel
  );

  document.getElementById("menuTagesBalken")
    .style.width =
      prozentBerechnen(
        fortschritt,
        ziel
      ) + "%";

  missionsBalkenErfolgSetzen(
    document.getElementById("menuTagesBalken"),
    abgeschlossen && !neuerTag
  );

  const tagesTaste =
    document.getElementById("tagesTaste");

  const uebungsTaste =
    document.getElementById("uebungsTaste");

// Tagestraining während der letzten Minute
  // sowie bei einem noch nicht geladenen
  // neuen Trainingstag sperren.

  tagesTaste.disabled =

    trainingStartet ||

    tagesSperre ||

    neuerTag ||

    abgeschlossen;

  uebungsTaste.disabled =
    trainingStartet;

  tagesTaste.classList.toggle(

    "erledigt",

    abgeschlossen &&
    !neuerTag &&
    !tagesSperre

  );

// Startsperre von 23:59 bis 00:00 Uhr

  if (tagesSperre) {

    textSetzen(
      "tagesTasteText",
      "🔒 Tagestraining beendet"
    );

    textSetzen(
      "zieltext",
      "Ab 00:00 Uhr verfügbar"
    );

    textSetzen(
      "menuTagesHinweis",
      "Dein neuer Trainingstag beginnt um Mitternacht."
    );

    textSetzen(
      "tagesBelohnung",
      "Eine neue Mission wartet auf dich!"
    );

    textSetzen(
      "fachStatus",
      "Neue Tagesmission ab 00:00 Uhr"
    );

// Neuer Trainingstag wird geladen

  } else if (neuerTag) {

    textSetzen(
      "menuTagesZahl",
      "– / " + ziel
    );

    document.getElementById("menuTagesBalken")
      .style.width = "0%";

    textSetzen(
      "tagesTasteText",
      "⏳ Tagestraining wird geladen"
    );

    textSetzen(
      "zieltext",
      "Neue Tagesmission"
    );

    textSetzen(
      "menuTagesHinweis",
      "Ein neues Abenteuer wartet!"
    );

    textSetzen(
      "tagesBelohnung",
      "Deine Mission wird aktualisiert."
    );

    textSetzen(
      "fachStatus",
      "Eine neue Tagesmission wartet!"
    );

// Tagesziel bereits erreicht

  } else if (abgeschlossen) {

    textSetzen(
      "tagesTasteText",
      "✓ Tagestraining geschafft!"
    );

    textSetzen(
      "zieltext",
      fortschritt + " von " +
      ziel + " Aufgaben gelöst"
    );

    textSetzen(
      "menuTagesHinweis",
      "Deine heutige Mission ist erfüllt!"
    );

    textSetzen(
      "tagesBelohnung",
      "Morgen wartet eine neue Mission!"
    );

    textSetzen(
      "fachStatus",
      "Tagesmission geschafft! ✓"
    );

// Normales Tagestraining

  } else {

    textSetzen(
      "tagesTasteText",

      fortschritt > 0
        ? "▶ Training fortsetzen"
        : "🎯 Tagestraining"
    );

    textSetzen(
      "zieltext",
      ziel + " Aufgaben"
    );

    textSetzen(
      "menuTagesHinweis",
      "Noch " +
      Math.max(0, ziel - fortschritt) +
      " Aufgaben bis zum Tagesziel"
    );

    const tagesbonus =
      einstellungen.Gold_Tagesziel === undefined

        ? 50

        : Math.max(
            0,
            Number(
              einstellungen.Gold_Tagesziel
            ) || 0
          );

    textSetzen(
      "tagesBelohnung",
      "+" + tagesbonus +
      " Gold für das Tagesziel"
    );

    textSetzen(
      "fachStatus",
      "Tagesmission: " +
      fortschritt + " / " + ziel
    );

  }

// -------------------------------------------------------
  // 07.3 – Freies Üben
  // -------------------------------------------------------

  textSetzen(
    "menuUebungsZahl",
    uebungsfortschritt + " / " +
    uebungsziel
  );

  document.getElementById("menuUebungsBalken")
    .style.width =
      prozentBerechnen(
        uebungsfortschritt,
        uebungsziel
      ) + "%";

  textSetzen(
    "menuUebungsHinweis",
    "Noch " +
    Math.max(
      0,
      uebungsziel - uebungsfortschritt
    ) +
    " Aufgaben für " +
    bonus + " Gold!"
  );

    textSetzen(
    "uebungsBelohnung",
    uebungsziel +
    " Aufgaben = " +
    bonus + " Gold"
  );

// Tagesmission in der Fächerübersicht
  // mit dem aktuellen Serverstand aktualisieren.

  fachTagesmissionAktualisieren(
    serverStand,
    neuerTag,
    tagesSperre
  );

}

/* =========================================================
   07.4 – TAGESMISSION IN DER FÄCHERÜBERSICHT
   Version 1.5.2
   ========================================================= */

/* ---------------------------------------------------------
   07.4.1 – Anzeigedaten berechnen
   --------------------------------------------------------- */

function fachTagesmissionDaten(
  stand,
  neuerTag = false,
  tagesSperre = false
) {

  // Ohne gültige Serverdaten darf kein
  // Tagesfortschritt angezeigt werden.

  if (!stand) {

    return {

      sichtbar: false,
      wert: "–",
      prozent: 0,
      erreicht: false,
      hinweis: "Tagesmission wird geladen …"

    };

  }

// Tagesziel und Fortschritt überprüfen.

  const ziel =
    Number(stand.tagesziel);

  const fortschritt =
    Number(stand.tagesfortschritt);

if (

    !Number.isSafeInteger(ziel) ||

    ziel < 1 ||

    !Number.isSafeInteger(fortschritt) ||

    fortschritt < 0 ||

    stand.tagesfortschritt === null ||

    stand.tagesfortschritt === ""

  ) {

    return {

      sichtbar: false,
      wert: "–",
      prozent: 0,
      erreicht: false,
      hinweis: "Tagesmission wird geladen …"

    };

  }

// Nach Mitternacht keine Fortschritte
  // des vorherigen Trainingstags anzeigen.

  if (neuerTag) {

    return {

      sichtbar: true,
      wert: "– / " + ziel,
      prozent: 0,
      erreicht: false,
      hinweis: "Neue Tagesmission wird geladen …"

    };

  }

// Fortschritt auf maximal 100 Prozent
  // begrenzen.
  //
  // Der tatsächliche Aufgabenstand bleibt
  // erhalten, auch wenn das Tagesziel
  // nachträglich reduziert wurde.

  const prozent = Math.max(

    0,

    Math.min(
      100,
      fortschritt / ziel * 100
    )

  );

const erreicht =

    stand.tageszielAbgeschlossen === true;

const rest = Math.max(

    0,

    ziel - fortschritt

  );

let hinweis;

  if (erreicht) {

    hinweis = "✓ Tagesziel erreicht";

  } else if (tagesSperre) {

    hinweis = "Neue Tagesmission ab 00:00 Uhr";

  } else if (rest === 1) {

    hinweis = "Noch 1 Aufgabe";

  } else {

    hinweis = "Noch " + rest + " Aufgaben";

  }

return {

    sichtbar: true,

    wert:
      fortschritt + " / " + ziel,

    prozent: prozent,

    erreicht: erreicht,

    hinweis: hinweis

  };

}

/* ---------------------------------------------------------
   07.4.2 – Tagesmission darstellen
   --------------------------------------------------------- */

function fachTagesmissionDarstellen(

  daten,

  dokument = document

) {

  const basis =
    "fachTagesmissionMathematik";

const container =
    dokument.getElementById(basis);

  const wert =
    dokument.getElementById(basis + "Wert");

  const balken =
    dokument.getElementById(basis + "Balken");

  const fuellung =
    dokument.getElementById(basis + "Fuellung");

  const hinweis =
    dokument.getElementById(basis + "Hinweis");

// Bei fehlenden HTML-Elementen darf
  // die übrige App nicht beeinträchtigt werden.

  if (

    !container ||

    !wert ||

    !balken ||

    !fuellung ||

    !hinweis ||

    !daten

  ) {

    return false;

  }

// Zahlenwert und Zielstatus.

  wert.textContent =
    daten.wert;

  hinweis.textContent =
    daten.hinweis;

// Fortschrittsbalken.

  fuellung.style.width =
    daten.prozent + "%";

  balken.setAttribute(

    "aria-valuenow",

    String(daten.prozent)

  );

// Grünes Design bei erreichtem Ziel.

  container.classList.toggle(

    "erreicht",

    daten.erreicht === true

  );

// Anzeige erst nach vollständiger
  // Aktualisierung sichtbar machen.

  balken.hidden =
    !daten.sichtbar;

  container.hidden =
    !daten.sichtbar;

return true;

}

/* ---------------------------------------------------------
   07.4.3 – Tagesmission aktualisieren
   --------------------------------------------------------- */

function fachTagesmissionAktualisieren(

  stand,

  neuerTag = false,

  tagesSperre = false

) {

  const daten =
    fachTagesmissionDaten(

      stand,

      neuerTag,

      tagesSperre

    );

return fachTagesmissionDarstellen(
    daten
  );

}

/* =========================================================
   08 – MELDUNGEN
   ========================================================= */

/* =========================================================
   08 – MELDUNGEN
   ========================================================= */

function meldung(text, farbe) {

  const feld =
    document.getElementById("meldung");

  feld.textContent = text;

  feld.style.color =
    farbe || "#203050";

  feld.hidden = !text;

}

/* =========================================================
   09 – SEITENVERWALTUNG
   ========================================================= */

function seiteAnzeigen(name) {

  const seiten = [

    "anmeldung",
    "faecherseite",
    "fach-deutsch",
    "fach-englisch",
    "fach-hsu",
    "startseite",
    "trainingsseite",
    "pausenseite",
    "abschlussseite"

  ];

  seiten.forEach(id => {

    document.getElementById(id).hidden =
      id !== name;

  });

  LerntrainerUI.dialogSchliessen(document.getElementById("beendenDialog"));

// Zeiterfassung aktualisieren

  if (Zeitmessung.aktiv) {

    if (name === "faecherseite" || name.startsWith("fach-")) {

      Zeitmessung.menue();

    } else if (
      name === "startseite" ||
      name === "abschlussseite"
    ) {

      Zeitmessung.menue("mathematik");

    } else if (name === "anmeldung") {

      Zeitmessung.unterbrechen();

    }

  }

  window.scrollTo(0, 0);

}

function anmeldungAnzeigen() {

  seiteAnzeigen("anmeldung");

}

function zurFaecherseite() {

  meldung("");

  piratenProfilAktualisieren();

  matheMenuAktualisieren();

  seiteAnzeigen("faecherseite");

  // Aktualisierung erfolgt im Hintergrund,
  // sofern die Daten nicht mehr aktuell sind.

  menuStandLaden();

}

function fachOeffnen(fach) {

  if (fach === "mathe") {

    zurStartseite();

  } else if (["deutsch", "englisch", "hsu"].includes(fach)) {
    seiteAnzeigen("fach-" + fach);
  }

}

function zurStartseite() {

  meldung("");

  matheMenuAktualisieren();

  seiteAnzeigen("startseite");

  menuStandLaden();

}

/* =========================================================
   10 – SERVERKOMMUNIKATION
   ========================================================= */

// ---------------------------------------------------------
// 10.1 – Gültigkeit der geladenen Daten prüfen
// ---------------------------------------------------------

function serverDatenAktuell() {

  if (
    !serverDatenGueltig ||
    !serverStand ||
    !letzteServerAktualisierung
  ) {

    return false;

  }

  if (
    serverStand.datum !==
    deutscherTrainingstag()
  ) {

    return false;

  }

  const alter =
    Date.now() - letzteServerAktualisierung;

  return (
    alter >= 0 &&
    alter < SERVER_CACHE_DAUER
  );

}

// ---------------------------------------------------------
// 10.2 – Tatsächliche Serveranfrage
// ---------------------------------------------------------

async function serverAnfrageAusfuehren(key) {

  const startzeit = performance.now();

  console.log(
    "[Server] Daten werden geladen."
  );

  const antwort = await fetch(

    API +
    "?schluessel=" +
    encodeURIComponent(key) +
    "&zeit=" +
    Date.now(),

    {
      cache: "no-store"
    }

  );

  if (!antwort.ok) {

    throw new Error(
      "Server nicht erreichbar."
    );

  }

  const daten = await antwort.json();

  if (daten.status === "VERWEIGERT") {

    throw new Error(
      "Zugangsschlüssel ungültig."
    );

  }

  if (daten.status !== "OK") {

    throw new Error(
      daten.meldung ||
      "Serverfehler."
    );

  }

  if (
    !SERVER_VERSIONEN.includes(daten.version) ||
    !daten.stand ||
    !daten.stand.datum
  ) {

    throw new Error(
      "Die Serverversion ist nicht kompatibel."
    );

  }

fachListeAnwenden(daten.fachverwaltung);

  // Einstellungen übernehmen

  einstellungen =
    daten.einstellungen || {};

  if (Zeitmessung.aktiv) {

    Zeitmessung.inaktivitaetsgrenzeSetzen(

      einstellungen.Inaktivitaetsgrenze ?? 5

    );

  }

// Zeitpunkt der vollständigen
  // Serveraktualisierung speichern.

  letzteServerAktualisierung = Date.now();

  serverDatenGueltig = true;

  lernzeitServerdatenUebernehmen(daten);

  serverStandAktualisieren(daten.stand);

  console.log(

    "[Server] Aktualisierung abgeschlossen: " +

    Math.round(
      performance.now() - startzeit
    ) +

    " ms"

  );

  return daten;

}

// ---------------------------------------------------------
// 10.3 – Serveranfragen koordinieren
// ---------------------------------------------------------

async function serverDatenLaden(
  key,
  erzwingen = false
) {

  if (!key) {

    throw new Error(
      "Kein Zugangsschlüssel vorhanden."
    );

  }

// Bereits laufende Anfrage mit demselben
  // Zugangsschlüssel gemeinsam verwenden.

  if (laufendeServerAnfrage) {

    if (laufenderAnfrageKey === key) {

      console.log(
        "[Server] Laufende Anfrage wird verwendet."
      );

      return laufendeServerAnfrage;

    }

    throw new Error(
      "Eine andere Anmeldung wird verarbeitet."
    );

  }

// Aktuelle Daten aus dem Arbeitsspeicher
  // verwenden, sofern kein neuer Abruf
  // ausdrücklich erforderlich ist.

  if (
    !erzwingen &&
    key === zugang &&
    serverDatenAktuell()
  ) {

    console.log(
      "[Server] Aktuelle Daten aus Arbeitsspeicher."
    );

    return {

      status: "OK",

      einstellungen: einstellungen,

      stand: serverStand

    };

  }

// Neue Anfrage starten

  laufenderAnfrageKey = key;

  laufendeServerAnfrage =
    serverAnfrageAusfuehren(key);

  try {

    return await laufendeServerAnfrage;

  } catch (fehler) {

    serverDatenGueltig = false;

    throw fehler;

  } finally {

    laufendeServerAnfrage = null;

    laufenderAnfrageKey = "";

  }

}

/* =========================================================
   11 – ANMELDUNG
   ========================================================= */

async function verbinden(gespeichert) {

  if (verbindet) return;

  const key = gespeichert ||

    document.getElementById("schluessel")
      .value.trim();

  if (!key) {

    anmeldungAnzeigen();

    meldung(
      "Bitte Zugangsschlüssel eingeben."
    );

    return;

  }

  verbindet = true;

  meldung(
    "Verbindung wird geprüft..."
  );

  try {

    // Bei einer Anmeldung immer den
    // tatsächlichen Server kontaktieren.

    await serverDatenLaden(key, true);

    zugang = key;

// -----------------------------------------------------
    // 11.1 – Zeiterfassung starten
    // -----------------------------------------------------

    Zeitmessung.starten(

      API,

      zugang,

      {

        inaktivitaetsgrenze:
          einstellungen.Inaktivitaetsgrenze ?? 5,

        beiInaktivitaet: () => {

          Training.inaktivitaetPause();

        }

      }

    );

// -----------------------------------------------------
    // 11.2 – Zugang lokal speichern
    // -----------------------------------------------------

    try {

      localStorage.setItem(
        zugangSpeichername,
        key
      );

    } catch (e) {

      // Kinderbrowser kann lokalen
      // Speicher blockieren.

    }

    try {

      document.cookie =

        (zugangSpeichername + "=") +
        encodeURIComponent(key) +
        "; max-age=31536000; path=/;" +
        " SameSite=Strict; Secure";

    } catch (e) {

      // Cookies können ebenfalls
      // blockiert sein.

    }

// -----------------------------------------------------
    // 11.3 – Fächerübersicht anzeigen
    // -----------------------------------------------------

    document.getElementById("schluessel")
      .value = "";

    meldung("");

    piratenProfilAktualisieren();

    matheMenuAktualisieren();

    seiteAnzeigen("faecherseite");

  } catch (fehler) {

    serverDatenGueltig = false;

    anmeldungAnzeigen();

    meldung(

      fehler.message ||
      "Verbindungsfehler. Bitte erneut versuchen.",

      "red"

    );

  } finally {

    verbindet = false;

  }

}

/* =========================================================
   12 – MENÜAKTUALISIERUNG
   ========================================================= */

async function menuStandLaden(
  erzwingen = false
) {

  if (
    !zugang ||
    Training.aktiv ||
    trainingStartet ||
    menuAktualisiert ||
    verbindet ||
    document.hidden
  ) {

    return;

  }

// Keine neue Serveranfrage notwendig,
  // solange die vorhandenen Daten aktuell sind.

  if (
    !erzwingen &&
    serverDatenAktuell()
  ) {

    matheMenuAktualisieren();

    return;

  }

// Hintergrundaktualisierung starten.
  // Die Modus-Schaltflächen bleiben bedienbar.

  menuAktualisiert = true;

  matheMenuAktualisieren();

  try {

    await serverDatenLaden(
      zugang,
      erzwingen
    );

    if (
      imMenue() &&
      !trainingStartet
    ) {

      meldung("");

    }

  } catch (fehler) {

    console.warn(

      "[Server] Menüaktualisierung fehlgeschlagen:",

      fehler.message

    );

    if (
      imMenue() &&
      !trainingStartet
    ) {

      meldung(

        "Fortschritt konnte nicht aktualisiert werden. " +
        "Beim Trainingsstart wird es erneut versucht.",

        "red"

      );

    }

  } finally {

    menuAktualisiert = false;

    matheMenuAktualisieren();

  }

}

/* =========================================================
   13 – TRAINING STARTEN
   ========================================================= */

async function training(modus) {

  if (
    !zugang ||
    Training.aktiv ||
    trainingStartet ||
    document.hidden
  ) {

    return;

  }

  if (
    modus !== "tag" &&
    modus !== "frei"
  ) {

    return;

  }

// Tagestraining bereits vor einer
  // möglichen Serveranfrage prüfen.

  if (

    modus === "tag" &&

    Training.tagestrainingGesperrt()

  ) {

    matheMenuAktualisieren();

    meldung(
      "Dein neuer Trainingstag beginnt um 00:00 Uhr."
    );

    return;

  }

  trainingStartet = true;

  matheMenuAktualisieren();

  const startzeit = performance.now();

  try {

// -----------------------------------------------------
    // 13.1 – Serverdaten prüfen
    // -----------------------------------------------------

    // Beim Trainingsstart gelten die zuletzt gespeicherten Grenzen und Regler.
    meldung("Deine Mission wird vorbereitet...");
    await serverDatenLaden(zugang, true);

// Bei einem Tageswechsel während
    // der Serveranfrage erneut laden.

    if (
      !serverStand ||
      serverStand.datum !==
      deutscherTrainingstag()
    ) {

      await serverDatenLaden(
        zugang,
        true
      );

    }

    if (
      !serverStand ||
      serverStand.datum !==
      deutscherTrainingstag()
    ) {

      throw new Error(
        "Der aktuelle Trainingstag konnte " +
        "nicht geladen werden."
      );

    }

// Kein Trainingsstart im Hintergrund.

    if (document.hidden) {

      return;

    }

// -----------------------------------------------------
    // 13.2 – Tagestraining prüfen
    // -----------------------------------------------------

    if (modus === "tag") {

// Startsperre nach der Serverabfrage
      // erneut prüfen.

      if (Training.tagestrainingGesperrt()) {

        meldung(
          "Dein neuer Trainingstag " +
          "beginnt um 00:00 Uhr."
        );

        return;

      }

      if (
        serverStand.tageszielAbgeschlossen
      ) {

        meldung(
          "Dein Tagestraining ist bereits geschafft!"
        );

        return;

      }

    }

    Mathe.aktiveRechenarten(modus, einstellungen);

// -----------------------------------------------------
    // 13.3 – Trainingsseite öffnen
    // -----------------------------------------------------

    meldung("");

    textSetzen(

      "trainingTitel",

      modus === "frei"

        ? "Freies Üben"

        : "Tagestraining"

    );

    seiteAnzeigen("trainingsseite");

// -----------------------------------------------------
    // 13.4 – Trainingsmodul starten
    // -----------------------------------------------------

    Training.starten(

      modus,

      einstellungen,

      serverStand

    );

    console.log(

      "[Training] Startdauer: " +

      Math.round(
        performance.now() - startzeit
      ) +

      " ms"

    );

  } catch (fehler) {

    Training.aktiv = false;

    Training.beendenTimer();

    seiteAnzeigen("startseite");

    meldung(

      fehler.message ||
      "Training konnte nicht gestartet werden.",

      "red"

    );

  } finally {

    trainingStartet = false;

    matheMenuAktualisieren();

  }

}

/* =========================================================
   14 – BESTÄTIGUNGSDIALOG
   ========================================================= */

function trainingBeenden() {

  if (!Training.aktiv) return;

  vorherPausiert = Training.pausiert;

  dialogUnterbrochen = false;

  if (!Training.pausiert) {

    Training.pauseAktivieren();

  }

  const dialog = document.getElementById("beendenDialog");
  dialog.oncancel = event => {
    event.preventDefault();
    beendenAbbrechen();
  };
  LerntrainerUI.dialogOeffnen(dialog);

}

function beendenAbbrechen() {

  LerntrainerUI.dialogSchliessen(document.getElementById("beendenDialog"));

  if (
    !vorherPausiert &&
    !dialogUnterbrochen
  ) {

    Training.pauseBeenden();

  }

}

function beendenBestaetigen() {

  LerntrainerUI.dialogSchliessen(document.getElementById("beendenDialog"));

  Training.beenden();

}

/* =========================================================
   15 – SICHTBARKEIT UND HINTERGRUND
   ========================================================= */

document.addEventListener(

  "visibilitychange",

  () => {

    if (document.hidden) {

      if (
        document.getElementById("beendenDialog").open
      ) {

        dialogUnterbrochen = true;

      }

      return;

    }

// Nach Rückkehr zur App aktuelle
    // Einstellungen im Hintergrund abrufen.

    if (
      !Training.aktiv &&
      zugang &&
      imMenue()
    ) {

      matheMenuAktualisieren();

      menuStandLaden(true);

    }

  }

);

// Nach Wiederherstellung der Internetverbindung
// vorhandene Menüdaten aktualisieren.

window.addEventListener(

  "online",

  () => {

    if (
      zugang &&
      !Training.aktiv &&
      imMenue()
    ) {

      menuStandLaden(true);

    }

  }

);

/* =========================================================
   16 – TAGESWECHSEL
   ========================================================= */

// ---------------------------------------------------------
// 16.1 – Deutsches Datum ermitteln
// ---------------------------------------------------------

function deutscherTrainingstag() {

  return Training.berlinZeitLesen().datum;

}

// ---------------------------------------------------------
// 16.2 – Zustände der Tageswechselprüfung
// ---------------------------------------------------------

let letzterMenueZeitstatus = "";

let letzterAutomatischerAbruf = 0;

const AUTOMATISCHER_ABRUF_ABSTAND = 30000;

// ---------------------------------------------------------
// 16.3 – Regelmäßige Prüfung im Menü
// ---------------------------------------------------------

setInterval(

  () => {

    if (

      document.hidden ||

      !zugang ||

      !serverStand ||

      Training.aktiv ||

      !imMenue()

    ) {

      return;

    }

    try {

      const datum =
        deutscherTrainingstag();

      const tagesSperre =
        Training.tagestrainingGesperrt();

      const neuerTag =
        datum !== serverStand.datum;

// Menü nur bei einer Änderung
      // des Zeitstatus aktualisieren.

      const zeitstatus =

        datum + "|" +

        tagesSperre + "|" +

        neuerTag;

      const statusGeaendert =

        zeitstatus !==
        letzterMenueZeitstatus;

      if (statusGeaendert) {

        letzterMenueZeitstatus =
          zeitstatus;

        matheMenuAktualisieren();

      }

// Laufende Anfragen nicht stören.

      if (

        trainingStartet ||

        menuAktualisiert ||

        verbindet ||

        laufendeServerAnfrage

      ) {

        return;

      }

// Bei einem neuen Trainingstag
      // vorhandene Serverdaten invalidieren.

      if (neuerTag) {

        serverDatenGueltig = false;

      }

// Keine Serveranfrage erforderlich,
      // solange die Daten aktuell sind.

      if (serverDatenAktuell()) {

        return;

      }

// Fehlgeschlagene automatische
      // Anfragen nicht jede Sekunde wiederholen.

      const jetzt = Date.now();

      if (

        !(neuerTag && statusGeaendert) &&

        jetzt - letzterAutomatischerAbruf <
          AUTOMATISCHER_ABRUF_ABSTAND

      ) {

        return;

      }

      letzterAutomatischerAbruf = jetzt;

      menuStandLaden(neuerTag);

    } catch (fehler) {

      console.warn(

        "[Server] Automatische Prüfung fehlgeschlagen:",

        fehler.message

      );

    }

  },

  TAGESWECHSEL_INTERVALL

);

/* =========================================================
   17 – PHYSISCHE TASTATUR
   ========================================================= */

document.addEventListener(

  "keydown",

  event => {

    if (
      !Training.aktiv ||
      Training.pausiert
    ) {

      return;

    }

// Zahlen eingeben

    if (/^[0-9]$/.test(event.key)) {

      event.preventDefault();

      Training.ziffer(event.key);

// Letzte Ziffer löschen

    } else if (
      event.key === "Backspace"
    ) {

      event.preventDefault();

      Training.loeschen();

// Eingabefeld leeren

    } else if (
      event.key === "Delete"
    ) {

      event.preventDefault();

      Training.feldLeeren();

// Antwort überprüfen

    } else if (
      event.key === "Enter"
    ) {

      event.preventDefault();

      if (!event.repeat) {

        Training.hauptTaste();

      }

// Training pausieren

    } else if (
      event.key === "Escape"
    ) {

      event.preventDefault();

      Training.pauseAktivieren();

    }

  }

);

/* =========================================================
   18 – AUTOMATISCHE ANMELDUNG
   ========================================================= */

function starten() {

  piratenProfilAktualisieren();

// -------------------------------------------------------
  // 18.1 – Zugangsschlüssel aus URL
  // -------------------------------------------------------

  // Wichtig für den Amazon-Kinderbrowser.

  const urlKey = new URLSearchParams(

    window.location.hash.substring(1)

  ).get("key");

  if (urlKey) {

    verbinden(urlKey);

    return;

  }

// -------------------------------------------------------
  // 18.2 – Zugang aus lokalem Speicher
  // -------------------------------------------------------

  let key = "";

  try {

    key = localStorage.getItem(
      zugangSpeichername
    );

  } catch (e) {}

// -------------------------------------------------------
  // 18.3 – Zugang aus Cookie
  // -------------------------------------------------------

  if (!key) {

    try {

      const cookie = document.cookie

        .split("; ")

        .find(row =>

          row.startsWith(
            (zugangSpeichername + "=")
          )

        );

      if (cookie) {

        key = decodeURIComponent(

          cookie.substring(

            (zugangSpeichername + "=").length

          )

        );

      }

    } catch (e) {}

  }

// -------------------------------------------------------
  // 18.4 – Anmeldung ausführen
  // -------------------------------------------------------

  if (key) {

    verbinden(key);

  } else {

    anmeldungAnzeigen();

    meldung("");

  }

}

/* =========================================================
   19 – PROGRAMMSTART
   ========================================================= */

console.log(

  "Lerntrainer – Version " +

  LERNTRAINER_VERSION +

  " geladen."

);

starten();

/* =========================================================
   VERSION 1.5.2
   LERNZEIT – ANBINDUNG DER SPEICHERQUITTIERUNGEN

   Inhaltsverzeichnis
   01 – Speicherquittierungen verbinden
   02 – Automatische Funktionstests
   ========================================================= */

/* =========================================================
   01 – SPEICHERQUITTIERUNGEN VERBINDEN
   ========================================================= */

function lernzeitQuittierungVerbinden(
  zeitmessung = Zeitmessung,
  lernzeit = Lernzeit
) {

  if (
    !zeitmessung ||
    !lernzeit ||
    typeof lernzeit.speicherungBestaetigen !== "function"
  ) {
    return false;
  }

  zeitmessung.beiSpeicherquittierung = function(bloecke) {

    lernzeit.speicherungBestaetigen(bloecke);

  };

  return true;

}

if (lernzeitQuittierungVerbinden()) {

  console.log(
    "Lernzeit – Speicherquittierungen verbunden."
  );

}

/* =========================================================
   02 – AUTOMATISCHE FUNKTIONSTESTS
   ========================================================= */


/* =========================================================
   ENDE – LERNZEITANBINDUNG
   ========================================================= */

/* =========================================================
   ENDE – LERNTRAINER VERSION 1.5.1
   ========================================================= */

/* =========================================================
   VERSION 1.5.2
   LERNZEIT – SERVERDATENANBINDUNG

   Inhaltsverzeichnis
   01 – Serverdaten übernehmen
   02 – Automatische Funktionstests
   ========================================================= */

/* =========================================================
   01 – SERVERDATEN ÜBERNEHMEN
   ========================================================= */

function lernzeitServerdatenUebernehmen(
  daten,
  lernzeit = Lernzeit
) {

  // Kompatibilität mit bisherigen Serverversionen.

  if (!daten || !daten.tagesziele) {

    return false;

  }

  const tagesziele = daten.tagesziele;
  const zeitabgleich = tagesziele.zeitabgleich;

  if (!zeitabgleich) {

    return false;

  }

  try {

    const uebernommen = lernzeit.serverUebernehmen(
      tagesziele,
      zeitabgleich
    );

    return uebernommen === true;

  } catch (fehler) {

    console.warn(
      "[Lernzeit] Serverdaten nicht übernommen:",
      fehler.message
    );

    return false;

  }

}

/* =========================================================
   02 – AUTOMATISCHE FUNKTIONSTESTS
   ========================================================= */


/* =========================================================
   ENDE – LERNZEIT-SERVERDATENANBINDUNG
   ========================================================= */

/* =========================================================
   VERSION 1.5.2
   PRODUKTIVE LERNZEITANZEIGE

   Inhaltsverzeichnis
   01 – Zeitformatierung
   02 – Anzeigedaten berechnen
   03 – Anzeige aktualisieren
   04 – Automatische Aktualisierung
   05 – Automatische Funktionstests
   ========================================================= */

/* =========================================================
   01 – ZEITFORMATIERUNG
   ========================================================= */

function lernzeitAnzeigeZeittext(sekunden) {

  const zeit = Math.max(
    0,
    Math.floor(sekunden)
  );

  const minuten = Math.floor(zeit / 60);

  const rest = zeit % 60;

  return minuten + ":" +
    String(rest).padStart(2, "0");

}

/* =========================================================
   02 – ANZEIGEDATEN BERECHNEN
   ========================================================= */

function lernzeitAnzeigeDaten(
  sekunden,
  zielMinuten,
  vollstaendig = true
) {

  if (

    !Number.isFinite(sekunden) ||
    sekunden < 0 ||
    !Number.isInteger(zielMinuten) ||
    zielMinuten < 0 ||
    zielMinuten > 60

  ) {

    throw new Error(
      "Ungültige Lernzeitanzeigedaten."
    );

  }

  const zeittext =
    lernzeitAnzeigeZeittext(sekunden);

  const zielSekunden = zielMinuten * 60;

  const aktiv = zielMinuten > 0;

  const erreicht =

    vollstaendig &&
    aktiv &&
    sekunden >= zielSekunden;

  const prozent = aktiv

    ? Math.min(
        100,
        sekunden / zielSekunden * 100
      )

    : 0;

  let wert;
  let hinweis;

  if (!vollstaendig) {

    wert = zeittext + " Min.";

    hinweis =
      "Tagesdaten noch nicht vollständig geladen";

  } else if (!aktiv) {

    wert = zeittext + " Min.";

    hinweis =
      "Kein Lernzeitziel festgelegt";

  } else {

    wert = zeittext +
      " / " + zielMinuten + " Min.";

        if (erreicht) {

      hinweis = "✓ Tagesziel erreicht";

    } else {

      const rest = Math.ceil(
        zielSekunden - sekunden
      );

      hinweis =

        "Noch " +
        lernzeitAnzeigeZeittext(rest) +
        " Min.";

    }

  }

  return {

    wert,
    hinweis,
    prozent,
    erreicht,

    balkenSichtbar:
      vollstaendig && aktiv

  };

}

/* =========================================================
   03 – ANZEIGE AKTUALISIEREN
   ========================================================= */

function lernzeitAnzeigeDarstellen(
  container,
  daten,
  dokument = document
) {

  if (!container) return false;

  const id = container.id;

  const wert = dokument.getElementById(
    id + "Wert"
  );

  const balken = dokument.getElementById(
    id + "Balken"
  );

  const fuellung = dokument.getElementById(
    id + "Fuellung"
  );

  const hinweis = dokument.getElementById(
    id + "Hinweis"
  );

  if (

    !wert ||
    !balken ||
    !fuellung ||
    !hinweis

  ) {

    return false;

  }

  wert.textContent = daten.wert;

  hinweis.textContent = daten.hinweis;

  balken.hidden = !daten.balkenSichtbar;

  fuellung.style.width =
    daten.prozent + "%";

  balken.setAttribute(

    "aria-valuenow",

    String(
      Math.floor(daten.prozent)
    )

  );

  container.classList.toggle(
    "erreicht",
    daten.erreicht
  );

  container.hidden = false;

  return true;

}

function lernzeitAnzeigenAktualisieren() {

  // Ohne gültige Anwendungsdaten oder
  // im Hintergrund keine Anzeige aktualisieren.

  if (

    typeof Lernzeit === "undefined" ||
    document.hidden ||
    !zugang ||
    !serverDatenGueltig

  ) {

    return;

  }

// Lernzeitanzeige in der Fächerübersicht,
  // im Mathematik-Menü und während eines
  // laufenden Trainings aktualisieren.

  const trainingSichtbar =

    Training.aktiv &&

    seiteSichtbar("trainingsseite");

if (

    !imMenue() &&

    !trainingSichtbar

  ) {

    return;

  }

// Alle Lernzeitanzeigen verwenden
  // dieselbe bestehende Lernzeitberechnung.

  lernzeitContainerAktualisieren(

    document,

    Lernzeit

  );

}

function lernzeitContainerAktualisieren(
  dokument,
  lernzeit
) {

  const datum = lernzeit.heute();

  const containerListe =
    dokument.querySelectorAll(
      '.fachLernzeit[data-fach][data-anzeige="lernzeit"]'
    );

  for (const container of containerListe) {

    try {

      const fach = container.dataset.fach;

      const zeit = lernzeit.berechnen(
        fach,
        datum
      );

      const ziel = lernzeit.zielLesen(
        fach
      );

      const daten = lernzeitAnzeigeDaten(

        zeit.sekunden,
        ziel,
        zeit.vollstaendig

      );

      lernzeitAnzeigeDarstellen(
        container,
        daten,
        dokument
      );

    } catch (fehler) {

      container.hidden = true;

      console.warn(

        "[Lernzeit] Anzeige fehlgeschlagen:",

        fehler.message

      );

    }

  }

}

/* =========================================================
   04 – AUTOMATISCHE AKTUALISIERUNG
   ========================================================= */

setInterval(

  lernzeitAnzeigenAktualisieren,

  1000

);

document.addEventListener(

  "visibilitychange",

  () => {

    if (!document.hidden) {

      lernzeitAnzeigenAktualisieren();

    }

  }

);

console.log(
  "Lernzeit – Live-Anzeige verbunden."
);

/* =========================================================
   05 – AUTOMATISCHE FUNKTIONSTESTS
   ========================================================= */


/* =========================================================
   ENDE – PRODUKTIVE LERNZEITANZEIGE
   ========================================================= */

/* =========================================================
   20 – AUTOMATISCHE SERVERKOMPATIBILITÄTSTESTS
   ========================================================= */


/* =========================================================
   ENDE – SERVERKOMPATIBILITÄTSTESTS
   ========================================================= */

/* =========================================================
   21 – AUTOMATISCHE TESTS DER TAGESMISSIONSANZEIGE
   Version 1.5.2
   ========================================================= */


/* =========================================================
   ENDE – AUTOMATISCHE TESTS DER TAGESMISSIONSANZEIGE
   ========================================================= */

/* =========================================================
   22 – INTEGRATIONSTESTS DER TAGESZIELANZEIGEN
   Version 1.5.2
   ========================================================= */


/* =========================================================
   23 – HTML-STRUKTURTESTS DER TAGESZIELANZEIGEN
   Version 1.5.2
   ========================================================= */


/* =========================================================
   24 – TESTS DER FORTSCHRITTSFARBEN UND TRAININGSREIHENFOLGE
   ========================================================= */

function fachListeAnwenden(liste) {
  if (!Array.isArray(liste)) return;
  const raster=document.querySelector('.faecherRaster');
  if (!raster) return;
  const kacheln=Array.from(raster.querySelectorAll('[data-fach-id]'));
  for(const fach of liste) {
    const k=kacheln.find(e=>e.dataset.fachId===fach.id);
    if(k){ k.hidden=!fach.sichtbar; raster.append(k); }
  }
}
