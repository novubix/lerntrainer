
/* =====================================================
   ELTERNZENTRALE – TAGESZIELE
   Version 1.5.2
   =====================================================

   INHALTSVERZEICHNIS

   01 – Modul und Datum
   02 – Sichtbarkeit der Tagesziele
   03 – Zeitformatierung
   04 – Aufgabenfortschritt
   05 – Lernzeitfortschritt
   06 – Tagesziele je Schulfach
   07 – Fortschrittsanzeige erstellen
   08 – Tagesziele darstellen
   09 – Automatische Tests

   ===================================================== */

const ElternTagesziele = {

  version: "1.5.2",

/* =====================================================
     01 – DATUM
     ===================================================== */

  heute() {

    const teile = new Intl.DateTimeFormat(
      "de-DE",
      {
        timeZone: "Europe/Berlin",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }
    ).formatToParts(new Date());

    const wert = typ =>
      teile.find(t => t.type === typ).value;

    return (

      wert("year") + "-" +
      wert("month") + "-" +
      wert("day")

    );

  },

/* =====================================================
     02 – SICHTBARKEIT DER TAGESZIELE
     ===================================================== */

  sichtbar(
    daten,
    zeitraum,
    heute = this.heute()
  ) {

    if (!daten || !daten.tagesziele) {

      return false;

    }

    if (
      zeitraum !== "heute" &&
      zeitraum !== "tag"
    ) {

      return false;

    }

    const ziele = daten.tagesziele;

    if (

      ziele.version !== this.version ||

      ziele.datum !== heute ||

      !ziele.faecher ||

      typeof ziele.faecher !== "object" ||

      Array.isArray(ziele.faecher)

    ) {

      return false;

    }

    if (daten.kalender) {

      return (

        daten.kalender.zeitraum === "tag" &&

        daten.kalender.bezugsdatum === heute &&

        daten.kalender.start === heute &&

        daten.kalender.ende === heute

      );

    }

    return (

      daten.zeiten?.start === heute &&

      daten.zeiten?.ende === heute

    );

  },

/* =====================================================
     03 – ZEITFORMATIERUNG
     ===================================================== */

  zeitText(sekunden, aufrunden = false) {

    if (

      typeof sekunden !== "number" ||

      !Number.isFinite(sekunden) ||

      sekunden < 0

    ) {

      throw new Error(
        "Ungültige Lernzeit."
      );

    }

    const s = aufrunden
      ? Math.ceil(sekunden)
      : Math.floor(sekunden);

    const minuten = Math.floor(s / 60);

    const rest = String(s % 60)
      .padStart(2, "0");

    return minuten + ":" + rest;

  },

/* =====================================================
     04 – AUFGABENFORTSCHRITT
     ===================================================== */

  aufgabenBerechnen(aufgaben) {

    if (

      !aufgaben ||

      !Number.isSafeInteger(aufgaben.ziel) ||

      aufgaben.ziel < 1 ||

      !Number.isSafeInteger(aufgaben.erledigt) ||

      aufgaben.erledigt < 0

    ) {

      return null;

    }

    const ziel = aufgaben.ziel;

    const erledigt = aufgaben.erledigt;

    const rest = Math.max(
      0,
      ziel - erledigt
    );

    const erreicht = erledigt >= ziel;

    return {

      typ: "aufgaben",

      titel: "Tagesziel Aufgaben",

      wert: erledigt + " / " + ziel,

      aktiv: true,

      erreicht,

      prozent: Math.min(
        100,
        erledigt / ziel * 100
      ),

      hinweis: erreicht

        ? "Tagesziel erreicht"

        : rest === 1

          ? "Noch 1 Aufgabe"

          : "Noch " + rest + " Aufgaben"

    };

  },

/* =====================================================
     05 – LERNZEITFORTSCHRITT
     ===================================================== */

  lernzeitBerechnen(lernzeit) {

    if (!lernzeit) return null;

    const sekunden = lernzeit.sekunden;

    const ziel = lernzeit.zielMinuten;

    if (

      typeof sekunden !== "number" ||

      !Number.isFinite(sekunden) ||

      sekunden < 0 ||

      !Number.isInteger(ziel) ||

      ziel < 0 ||

      ziel > 60

    ) {

      return null;

    }

    const zielSekunden = ziel * 60;

    const aktiv = ziel > 0;

    const erreicht =

      aktiv && sekunden >= zielSekunden;

    const rest = Math.max(

      0,

      zielSekunden - sekunden

    );

    return {

      typ: "lernzeit",

      titel: "Tagesziel Lernzeit",

      wert: aktiv

        ? this.zeitText(sekunden) +
          " / " + ziel + " Min."

        : this.zeitText(sekunden) +
          " Min.",

      aktiv,

      erreicht,

      prozent: aktiv

        ? Math.min(
            100,
            sekunden / zielSekunden * 100
          )

        : 0,

      hinweis: !aktiv

        ? "Kein Lernzeitziel festgelegt"

        : erreicht

          ? "Lernzeitziel erreicht"

          : "Noch " +
            this.zeitText(rest, true) +
            " Min."

    };

  },

/* =====================================================
     06 – TAGESZIELE JE SCHULFACH
     ===================================================== */

  fachBerechnen(
    daten,
    fachId,
    zeitraum,
    heute = this.heute()
  ) {

    if (

      !this.sichtbar(
        daten,
        zeitraum,
        heute
      )

    ) {

      return [];

    }

    if (

      typeof fachId !== "string" ||

      !Object.prototype.hasOwnProperty.call(
        daten.tagesziele.faecher,
        fachId
      )

    ) {

      return [];

    }

    const fach =
      daten.tagesziele.faecher[fachId];

    if (!fach || fach.id !== fachId) {

      return [];

    }

    const ergebnis = [];

    const aufgaben =
      this.aufgabenBerechnen(fach.aufgaben);

    const lernzeit =
      this.lernzeitBerechnen(fach.lernzeit);

    if (aufgaben) {

      ergebnis.push(aufgaben);

    }

    if (lernzeit) {

      ergebnis.push(lernzeit);

    }

    return ergebnis;

  },

/* =====================================================
     07 – FORTSCHRITTSANZEIGE ERSTELLEN
     ===================================================== */

  zielErstellen(ziel) {

    const eintrag = elementErstellen(

      "div",

      "tagesziel-eintrag" +

      (ziel.erreicht ? " erreicht" : "") +

      (!ziel.aktiv ? " ohne-ziel" : "")

    );

    eintrag.dataset.zieltyp = ziel.typ;

    const kopf = elementErstellen(
      "div",
      "tagesziel-kopf"
    );

    const titel = elementErstellen(
      "span",
      "tagesziel-titel",
      ziel.titel
    );

    const wert = elementErstellen(
      "strong",
      "tagesziel-wert",
      ziel.wert
    );

    kopf.append(titel, wert);

    eintrag.appendChild(kopf);

    if (ziel.aktiv) {

      const balken = elementErstellen(
        "div",
        "tagesziel-balken"
      );

      balken.setAttribute(
        "role",
        "progressbar"
      );

      balken.setAttribute(
        "aria-label",
        ziel.titel
      );

      balken.setAttribute(
        "aria-valuemin",
        "0"
      );

      balken.setAttribute(
        "aria-valuemax",
        "100"
      );

      balken.setAttribute(
        "aria-valuenow",
        String(ziel.prozent)
      );

      balken.setAttribute(
        "aria-valuetext",
        ziel.wert
      );

      const fuellung = elementErstellen(
        "div",
        "tagesziel-fuellung"
      );

      fuellung.style.width =
        ziel.prozent + "%";

      balken.appendChild(fuellung);

      eintrag.appendChild(balken);

    }

    const hinweis = elementErstellen(

      "div",

      "tagesziel-hinweis",

      (ziel.erreicht ? "✓ " : "") +
      ziel.hinweis

    );

    eintrag.appendChild(hinweis);

    return eintrag;

  },

/* =====================================================
     08 – TAGESZIELE DARSTELLEN
     ===================================================== */

  anzeigen(
    container,
    fachId,
    daten,
    zeitraum,
    heute = this.heute()
  ) {

    if (!container) return false;

    // Vorhandene Anzeige entfernen.
    // Verhindert doppelte Tageszielkarten.

    for (const element of
      [...container.children]) {

      if (
        element.classList.contains(
          "tagesziele"
        )
      ) {

        element.remove();

      }

    }

    const ziele = this.fachBerechnen(

      daten,

      fachId,

      zeitraum,

      heute

    );

    if (!ziele.length) return false;

    const karte = elementErstellen(
      "div",
      "tagesziele"
    );

    karte.dataset.fach = fachId;

    for (const ziel of ziele) {

      karte.appendChild(
        this.zielErstellen(ziel)
      );

    }

    container.appendChild(karte);

    return true;

  }

};

/* =====================================================
   09 – AUTOMATISCHE TESTS
   ===================================================== */
