
/* =========================================================
   LERNTRAINER – MATHEMATIKMODUL
   VERSION 1.5.1

   INHALTSVERZEICHNIS

   01 – Konfiguration und Standardwerte
   02 – Allgemeine Hilfsfunktionen
   03 – Zahlenräume und Rechenarten
   04 – Aufgabenschlüssel
   05 – Gewichtete Zufallsauswahl
   06 – Aufgabenobjekt erstellen
   07 – Bekannte Aufgabe wiederherstellen
   08 – Normale Zufallsaufgabe
   09 – Intelligentes Schwächentraining
   10 – Zentrale Aufgabenauswahl
   11 – Lokale Antwortprüfung
   12 – Moduldiagnose

   ========================================================= */

"use strict";

const Mathe = {

  /* =======================================================
     01 – KONFIGURATION UND STANDARDWERTE
     ======================================================= */

  version: "1.5.1",

  rechenarten: [

    "Addition",
    "Subtraktion",
    "Multiplikation",
    "Division",
    "Division_mit_Rest"

  ],

  standard: {

    Zahlenraum_Addition: 100,
    Zahlenraum_Subtraktion: 100,
    Einmaleins_Min: 1,
    Einmaleins_Max: 10,
    Division_Max: 100,
    Divisor_Max: 10,
    Quotient_Max: 10

  },

/* =======================================================
     02 – ALLGEMEINE HILFSFUNKTIONEN
     ======================================================= */

  // -------------------------------------------------------
  // 02.1 – Ganzzahlige Zufallszahl
  // -------------------------------------------------------

  zufall(min, max) {

    return Math.floor(

      Math.random() * (max - min + 1)

    ) + min;

  },

// -------------------------------------------------------
  // 02.2 – Zahlenwert überprüfen
  // -------------------------------------------------------

  zahl(wert, standard, min, max) {

    const n = Number(wert);

    if (
      !Number.isInteger(n) ||
      n < min ||
      n > max
    ) {

      return standard;

    }

    return n;

  },

/* =======================================================
     03 – ZAHLENRÄUME UND RECHENARTEN
     ======================================================= */

  // -------------------------------------------------------
  // 03.1 – Zahlenräume aus Einstellungen übernehmen
  // -------------------------------------------------------

  grenzen(einstellungen = {}) {

    const config = {

      ...this.standard,

      ...einstellungen

    };

    const faktorMax = this.zahl(

      config.Einmaleins_Max,
      10,
      1,
      100

    );

    const dividend = this.zahl(config.Division_Max, 100, 3, 10000);
    const divisor = this.zahl(config.Divisor_Max, 10, 2, 100);
    const division = (maxDividend, maxDivisor, maxQuotient, mitRest) => ({
      dividend: maxDividend,
      divisor: Math.min(maxDivisor, maxDividend - Number(mitRest)),
      quotient: this.zahl(maxQuotient, 10, 1, 5000)
    });

    return {

      addMax: this.zahl(

        config.Zahlenraum_Addition,
        100,
        2,
        10000

      ),

      subMax: this.zahl(

        config.Zahlenraum_Subtraktion,
        100,
        1,
        10000

      ),

      faktorMin: this.zahl(

        config.Einmaleins_Min,
        1,
        1,
        faktorMax

      ),

      faktorMax: faktorMax,

      division: division(dividend, divisor, config.Quotient_Max, false),
      divisionMitRest: division(
        this.zahl(config.Division_Rest_Max ?? dividend, dividend, 3, 10000),
        this.zahl(config.Divisor_Rest_Max ?? divisor, divisor, 2, 100),
        config.Quotient_Rest_Max,
        true
      )

    };

  },

  // 03.2 – Aufgabenpool für den Trainingsmodus bestimmen.
  auswahlAnteil(modus, config) {
    return config[modus === "tag" ? "Aufgabenauswahl_Tag" : "Aufgabenauswahl_Frei"] ?? 0;
  },

  rechenartenPool(config, alle) {
    const arten = this.rechenarten.filter(art => alle || config[art] === true);
    const pruefmodus = alle ? "frei" : "tag";
    if (Platzhalter.verfuegbar(pruefmodus, config).length) arten.push(Platzhalter.typ);
    if (Runden.verfuegbar(pruefmodus, config)) arten.push(Runden.typ);
    return arten;
  },

  // Vor Trainingsbeginn auch den aktiven Pool prüfen, falls er gezogen werden kann.
  aktiveRechenarten(modus, config = {}, alle = this.auswahlAnteil(modus, config) === 100) {
    const arten = this.rechenartenPool(config, alle);
    if (!arten.length) {
      throw new Error(
        config[Runden.typ] === true
          ? "Für Runden ist keine passende Rundungsstelle aktiviert."
          : config[Platzhalter.typ] === true
            ? "Für Platzhalteraufgaben ist keine gültige Unterkategorie aktiviert."
            : "Keine Rechenart aktiviert. Bitte prüfe die Rechenarten und die Aufgabenauswahl."
      );
    }
    return arten;
  },

  aufgabenPool(modus, config) {
    const anteil = this.auswahlAnteil(modus, config);
    const alle = anteil === 100 || (anteil > 0 && Math.random() * 100 < anteil);
    return this.aktiveRechenarten(modus, config, alle);
  },

/* =======================================================
     04 – AUFGABENSCHLÜSSEL
     ======================================================= */

  // Eindeutige Kombination aus Rechenart und Aufgabe.
  //
  // Wird von training.js verwendet, um Wiederholungen
  // innerhalb der letzten drei Aufgaben zu vermeiden.

  aufgabenSchluessel(aufgabe) {

    return aufgabe.rechenart +

      "|" +

      aufgabe.aufgabe;

  },

/* =======================================================
     05 – GEWICHTETE ZUFALLSAUSWAHL
     ======================================================= */

  // Elemente mit höherem Gewicht besitzen eine
  // entsprechend höhere Auswahlwahrscheinlichkeit.

  gewichtetWaehlen(liste, gewicht) {

    if (!liste.length) return null;

    const gewichte = liste.map(element => {

      const n = Number(gewicht(element));

      return Number.isFinite(n)

        ? Math.max(0, n)

        : 0;

    });

    const gesamt = gewichte.reduce(

      (summe, n) => summe + n,

      0

    );

    if (gesamt <= 0) return null;

    let los = Math.random() * gesamt;

    for (let i = 0; i < liste.length; i++) {

      los -= gewichte[i];

      if (los < 0) {

        return liste[i];

      }

    }

    return liste[liste.length - 1];

  },

/* =======================================================
     06 – AUFGABENOBJEKT ERSTELLEN
     ======================================================= */

  // -------------------------------------------------------
  // 06.1 – Ergebnis und Rechenzeichen bestimmen
  // -------------------------------------------------------

  aufgabeAusZahlen(art, a, b) {

    let ergebnis;
    let rest = 0;
    let zeichen;

    switch (art) {

      case "Addition":

        ergebnis = a + b;
        zeichen = "+";

        break;

case "Subtraktion":

        ergebnis = a - b;
        zeichen = "−";

        break;

case "Multiplikation":

        ergebnis = a * b;
        zeichen = "×";

        break;

case "Division":
      case "Division_mit_Rest":

        if (b === 0) return null;

        ergebnis = Math.floor(a / b);
        rest = a % b;
        zeichen = ":";

        break;

default:

        return null;

    }

// -----------------------------------------------------
    // 06.2 – Einheitliches Aufgabenobjekt zurückgeben
    //
    // Schnittstelle zu training.js:
    //
    // fach
    // rechenart
    // aufgabe
    // ergebnis
    // rest
    // restEingabe
    // -----------------------------------------------------

    return {

      fach: "Mathematik",

      rechenart: art,

      aufgabe: a + " " + zeichen + " " + b,

      ergebnis: ergebnis,

      rest: rest,

      restEingabe: art === "Division_mit_Rest"

    };

  },

/* =======================================================
     07 – BEKANNTE AUFGABE WIEDERHERSTELLEN
     ======================================================= */

  bekannteAufgabe(eintrag, modus, config = {}, platzhalterPosition,
    arten = this.rechenartenPool(config, this.auswahlAnteil(modus, config) === 100)) {

    if (!eintrag) return null;

// -----------------------------------------------------
    // 07.1 – Rechenart überprüfen
    // -----------------------------------------------------

    const art = eintrag.rechenart;
    if (!arten.includes(art)) return null;
    if (art === Runden.typ) {
      const aufgabe = Runden.pruefen(eintrag.aufgabe);
      if (!aufgabe || !Runden.verfuegbar("frei", config) || aufgabe.zahl > config.Runden_Zahlenraum ||
          !Runden.passendeStellen(config).includes(aufgabe.stelle)) return null;
      return this.rundungsAufgabe(eintrag.aufgabe, aufgabe);
    }
    if (art === Platzhalter.typ) {
      const aufgabe = Platzhalter.pruefen(eintrag.aufgabe);
      if (!aufgabe || !Platzhalter.verfuegbar("frei", config).includes(aufgabe.art)) return null;
      const werte = Platzhalter.ergaenzen(config);
      const anteil = werte.Platzhalter_Position;
      if ((anteil === 0 && aufgabe.position !== 0) || (anteil === 100 && aufgabe.position !== 1) ||
          (platzhalterPosition !== undefined && aufgabe.position !== platzhalterPosition)) return null;
      const normal = this.bekannteAufgabe({
        rechenart: aufgabe.art, aufgabe: aufgabe.a + " " + aufgabe.zeichen + " " + aufgabe.b
      }, "frei", Platzhalter.zahlenraum(aufgabe.art, werte), undefined, [aufgabe.art]);
      return normal ? this.platzhalterAufgabe(aufgabe.art, aufgabe.a, aufgabe.b, aufgabe.position) : null;
    }


// -----------------------------------------------------
    // 07.2 – Gespeicherte Aufgabe zerlegen
    // -----------------------------------------------------

    const text = String(

      eintrag.aufgabe || ""

    );

    const teile = text.match(

      /^\s*(\d+)\s*([+\-−×x*÷:/·])\s*(\d+)\s*$/

    );

    if (!teile) return null;

    const a = Number(teile[1]);
    const b = Number(teile[3]);
    const zeichen = teile[2];

    if (

      !Number.isSafeInteger(a) ||

      !Number.isSafeInteger(b) ||

      a < 1 ||

      b < 1

    ) return null;

    const g = this.grenzen(config);

// -----------------------------------------------------
    // 07.3 – Aktuelle Zahlenräume überprüfen
    // -----------------------------------------------------

    switch (art) {

      case "Addition":

        if (

          zeichen !== "+" ||

          a + b > g.addMax

        ) return null;

        break;

case "Subtraktion":

        if (

          !["-", "−"].includes(zeichen) ||

          a > g.subMax ||

          b > a

        ) return null;

        break;

case "Multiplikation":

        if (

          !["×", "x", "*", "·"].includes(zeichen) ||

          a < g.faktorMin ||

          b < g.faktorMin ||

          a > g.faktorMax ||

          b > g.faktorMax

        ) return null;

        break;

      case "Division":
      case "Division_mit_Rest": {
        const mitRest = art === "Division_mit_Rest";
        const grenzen = mitRest ? g.divisionMitRest : g.division;
        if (![":", "÷", "/"].includes(zeichen) || a > grenzen.dividend ||
            b < 2 || b > grenzen.divisor || a < b ||
            Math.floor(a / b) > grenzen.quotient || (a % b !== 0) !== mitRest) return null;
        break;
      }

    }

// -----------------------------------------------------
    // 07.4 – Gültige Aufgabe wiederherstellen
    // -----------------------------------------------------

    return this.aufgabeAusZahlen(

      art,

      a,

      b

    );

  },

/* =======================================================
     08 – NORMALE ZUFALLSAUFGABE
     ======================================================= */

  zufallsAufgabe(
    modus,
    config = {},
    wunschArt = null,
    platzhalterPosition,
    arten = this.aufgabenPool(modus, config)
  ) {

    // -----------------------------------------------------
    // 08.1 – Rechenart auswählen
    // -----------------------------------------------------

    const art = arten.includes(wunschArt)

      ? wunschArt

      : arten[this.zufall(0, arten.length - 1)];

    if (art === Runden.typ) {
      const stellen = Runden.passendeStellen(config);
      const stelle = stellen[this.zufall(0, stellen.length - 1)];
      const text = this.zufall(1, config.Runden_Zahlenraum) + " auf " + stelle.name;
      return this.rundungsAufgabe(text, Runden.pruefen(text));
    }
    if (art === Platzhalter.typ) {
      const kategorien = Platzhalter.verfuegbar("frei", config);
      const unterart = kategorien[this.zufall(0, kategorien.length - 1)];
      const werte = Platzhalter.ergaenzen(config);
      const [a, b] = this.zufallsOperanden(unterart, this.grenzen(Platzhalter.zahlenraum(unterart, werte)));
      return this.platzhalterAufgabe(unterart, a, b, platzhalterPosition ?? this.platzhalterPosition(werte));
    }
    const [a, b] = this.zufallsOperanden(art, this.grenzen(config));
    return this.aufgabeAusZahlen(art, a, b);
  },

  platzhalterPosition(config) {
    return Math.random() * 100 < Platzhalter.ergaenzen(config).Platzhalter_Position ? 1 : 0;
  },

  rundungsAufgabe(aufgabe, { zahl, stelle, ziffer, ergebnis }) {
    const formatiert = zahl.toLocaleString("de-DE");
    const anweisung = "Runde auf " + stelle.name;
    const regel = ziffer < 5 ? "Bei 0 bis 4 wird abgerundet." : "Bei 5 bis 9 wird aufgerundet.";
    return {
      fach: "Mathematik",
      rechenart: Runden.typ,
      zeitKategorie: Runden.schluessel(stelle.name),
      aufgabe,
      anweisung,
      anzeige: formatiert,
      ergebnis,
      rest: 0,
      restEingabe: false,
      hilfetext: "Runde " + formatiert + " auf " + stelle.name + ". Die " + stelle.ziffer +
        " ist " + ziffer + ". " + regel + " Das Ergebnis ist " + ergebnis.toLocaleString("de-DE") + "."
    };
  },

  platzhalterAufgabe(art, a, b, position) {
    const normal = this.aufgabeAusZahlen(art, a, b);
    const zeichen = normal.aufgabe.split(" ")[1];
    return {
      fach: normal.fach,
      rechenart: Platzhalter.typ,
      zeitKategorie: Platzhalter.schluessel(art),
      aufgabe: Platzhalter.text(position === 0 ? "?" : a, position === 1 ? "?" : b,
        zeichen, normal.ergebnis, normal.rest),
      ergebnis: position === 0 ? a : b,
      rest: 0,
      restEingabe: false,
      loesung: Platzhalter.text(a, b, zeichen, normal.ergebnis, normal.rest)
    };
  },

  zufallsOperanden(art, g) {
    let a, b;

// -----------------------------------------------------
    // 08.2 – Zufallszahlen erzeugen
    // -----------------------------------------------------

    switch (art) {

// Addition

      case "Addition":

        a = this.zufall(

          1,

          g.addMax - 1

        );

        b = this.zufall(

          1,

          g.addMax - a

        );

        break;

// Subtraktion ohne negatives Ergebnis

      case "Subtraktion":

        a = this.zufall(

          1,

          g.subMax

        );

        b = this.zufall(

          1,

          a

        );

        break;

// Multiplikation

      case "Multiplikation":

        a = this.zufall(

          g.faktorMin,

          g.faktorMax

        );

        b = this.zufall(

          g.faktorMin,

          g.faktorMax

        );

        break;

      case "Division":
      case "Division_mit_Rest": {
        const mitRest = art === "Division_mit_Rest";
        const grenzen = mitRest ? g.divisionMitRest : g.division;
        b = this.zufall(2, grenzen.divisor);
        const quotient = this.zufall(1, Math.min(grenzen.quotient,
          Math.floor((grenzen.dividend - Number(mitRest)) / b)));
        a = quotient * b;
        if (mitRest) a += this.zufall(1, Math.min(b - 1, grenzen.dividend - a));
        break;
      }

    }

    return [a, b];

  },

/* =======================================================
     09 – INTELLIGENTES SCHWÄCHENTRAINING
     ======================================================= */

  schwaechenAufgabe(
    modus,
    config,
    statistik,
    letzteAufgaben,
    platzhalterPosition,
    arten = this.aufgabenPool(modus, config)
  ) {

    // -----------------------------------------------------
    // 09.1 – Verfügbare Schwächendaten übernehmen
    // -----------------------------------------------------

    const bekannte = Array.isArray(

      statistik.aufgaben

    ) ? statistik.aufgaben : [];

    const rechenarten = Array.isArray(

      statistik.rechenarten

    ) ? statistik.rechenarten : [];

    const kandidaten = [];

// -----------------------------------------------------
    // 09.2 – Geeignete Problemaufgaben sammeln
    // -----------------------------------------------------

    bekannte.forEach(eintrag => {

      const schwierigkeit =

        Number(eintrag.schwierigkeit) || 0;

      if (schwierigkeit <= 0) return;

      const aufgabe = this.bekannteAufgabe(

        eintrag,

        modus,

        config, platzhalterPosition, arten

      );

      if (!aufgabe) return;

      if (letzteAufgaben.includes(

        this.aufgabenSchluessel(aufgabe)

      )) return;

      kandidaten.push({

        aufgabe: aufgabe,

        schwierigkeit: schwierigkeit

      });

    });

// -----------------------------------------------------
    // 09.3 – Schwache Rechenarten ermitteln
    // -----------------------------------------------------

    const schwacheArten = rechenarten.filter(

      eintrag =>

        arten.includes(eintrag.rechenart) &&

        Number(eintrag.schwierigkeit) > 0

    );

// -----------------------------------------------------
    // 09.4 – Auswahlstrategie
    //
    // Wenn beide Möglichkeiten vorhanden sind:
    //
    // 70 % konkrete Schwächenaufgaben
    // 30 % Aufgaben einer schwachen Rechenart
    // -----------------------------------------------------

    const konkreteAufgabe =

      kandidaten.length > 0 &&

      (

        schwacheArten.length === 0 ||

        Math.random() < 0.7

      );

    if (konkreteAufgabe) {

      const auswahl = this.gewichtetWaehlen(

        kandidaten,

        eintrag => eintrag.schwierigkeit

      );

      if (auswahl) return auswahl.aufgabe;

    }

// -----------------------------------------------------
    // 09.5 – Aufgabe einer schwachen Rechenart
    // -----------------------------------------------------

    const schwacheArt = this.gewichtetWaehlen(

      schwacheArten,

      eintrag => eintrag.schwierigkeit

    );

    if (schwacheArt) {

      for (let i = 0; i < 30; i++) {

        const aufgabe = this.zufallsAufgabe(

          modus,

          config,

          schwacheArt.rechenart, platzhalterPosition, arten

        );

        if (!letzteAufgaben.includes(

          this.aufgabenSchluessel(aufgabe)

        )) {

          return aufgabe;

        }

      }

    }

// -----------------------------------------------------
    // 09.6 – Alternative Schwächenaufgabe
    // -----------------------------------------------------

    const auswahl = this.gewichtetWaehlen(

      kandidaten,

      eintrag => eintrag.schwierigkeit

    );

    return auswahl

      ? auswahl.aufgabe

      : null;

  },

/* =======================================================
     10 – ZENTRALE AUFGABENAUSWAHL
     ======================================================= */

  // Schnittstelle zu training.js:
  //
  // Mathe.aufgabeErstellen(
  //   modus,
  //   einstellungen,
  //   {
  //     schwaeche,
  //     statistik,
  //     letzteAufgaben
  //   }
  // );
  //
  // Rückgabe:
  // Vollständiges Aufgabenobjekt mit zusätzlicher
  // Kennzeichnung der Auswahlart.

  aufgabeErstellen(
    modus,
    einstellungen = {},
    optionen = {}
  ) {

    // -----------------------------------------------------
    // 10.1 – Auswahlparameter vorbereiten
    // -----------------------------------------------------

    const letzteAufgaben = Array.isArray(

      optionen.letzteAufgaben

    ) ? optionen.letzteAufgaben.slice(-3) : [];

    const statistik =

      optionen.statistik || {};

    // Eine Position pro Auswahl ziehen, auch wenn Wiederholungen verworfen werden.
    const arten = this.aufgabenPool(modus, einstellungen);
    const position = arten.includes(Platzhalter.typ)
      ? this.platzhalterPosition(einstellungen) : undefined;

// -----------------------------------------------------
    // 10.2 – Gezielte Schwächenaufgabe
    // -----------------------------------------------------

    if (optionen.schwaeche === true) {

      const aufgabe = this.schwaechenAufgabe(

        modus,

        einstellungen,

        statistik,

        letzteAufgaben, position, arten

      );

      if (aufgabe) {

        return {

          ...aufgabe,

          auswahl: "schwaeche"

        };

      }

    }

// -----------------------------------------------------
    // 10.3 – Zufallsaufgabe ohne Wiederholung
    // -----------------------------------------------------

    let aufgabe;

    for (let i = 0; i < 60; i++) {

      aufgabe = this.zufallsAufgabe(

        modus,

        einstellungen, null, position, arten

      );

      if (!letzteAufgaben.includes(

        this.aufgabenSchluessel(aufgabe)

      )) {

        return {

          ...aufgabe,

          auswahl: "zufall"

        };

      }

    }

// -----------------------------------------------------
    // 10.4 – Rückfalllösung bei kleinen Zahlenräumen
    //
    // Wenn keine alternative Aufgabe gefunden wird,
    // darf eine Wiederholung stattfinden.
    // -----------------------------------------------------

    return {

      ...aufgabe,

      auswahl: "zufall"

    };

  },

/* =======================================================
     11 – LOKALE ANTWORTPRÜFUNG
     ======================================================= */

  // Prüft eine Antwort ohne Serververbindung.
  //
  // Die verbindliche Prüfung für Speicherung und
  // Goldvergabe erfolgt weiterhin im Backend.

  antwortPruefen(aufgabe, antwort, rest = 0) {

    if (String(antwort).trim() === "") {

      return false;

    }

    if (

      aufgabe.restEingabe &&

      String(rest).trim() === ""

    ) {

      return false;

    }

    const ergebnisRichtig =

      Number(antwort) === aufgabe.ergebnis;

    const restRichtig =

      !aufgabe.restEingabe ||

      Number(rest) === aufgabe.rest;

    return ergebnisRichtig && restRichtig;

  }

};

/* =========================================================
   12 – MODULDIAGNOSE
   ========================================================= */

console.log(

  "Mathematikmodul – Version " +

  Mathe.version +

  " geladen."

);

/* =========================================================
   ENDE – MATHEMATIKMODUL VERSION 1.5.1
   ========================================================= */
