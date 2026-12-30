
/* =========================================================
   LERNTRAINER – TÄGLICHE LERNZEIT
   VERSION 1.5.2

   INHALTSVERZEICHNIS

   01 – Variablen und Programmzustände
   02 – Datum und Zeitblockvalidierung
   03 – Zeitblöcke zusammenführen
   04 – Serverdaten übernehmen
   05 – Speicherbestätigungen übernehmen
   06 – Lokale Zeitblöcke erfassen
   07 – Tageslernzeit berechnen
   08 – Lernzeitziel und Fortschritt
   09 – Zeitformatierung
   10 – Diagnose
   11 – Automatische Client-Tests
   12 – Automatische API-Tests
   13 – Automatische Normalisierungstests
   14 – Automatische Serverübernahme-Tests
   15 – Automatische Revisionskonflikt-Tests

   ========================================================= */

"use strict";

const Lernzeit = {

  /* =======================================================
     01 – VARIABLEN UND PROGRAMMZUSTÄNDE
     ======================================================= */

  version: "1.5.2",

  datum: null,

  tagesziele: null,

  serverBloecke: new Map(),

  zeitkorrekturen: null,

  quittierteBloecke: new Map(),

  bereit: false,

  /* =======================================================
     02 – DATUM UND ZEITBLOCKVALIDIERUNG
     ======================================================= */

  datumGueltig(datum) {

    if (
      typeof datum !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(datum)
    ) return false;

    const d = new Date(
      datum + "T12:00:00Z"
    );

    return Number.isFinite(d.getTime()) &&
      d.toISOString().slice(0, 10) === datum;

  },

  heute() {

    return Zeitmessung.datumText(
      Date.now()
    );

  },

  blockNormalisieren(block) {

    if (!block || typeof block !== "object") {

      throw new Error(
        "Ungültiger Lernzeitblock."
      );

    }

    if (
      !this.datumGueltig(block.datum) ||

      typeof block.zeitblockId !== "string" ||
      !block.zeitblockId ||

      typeof block.sitzungsId !== "string" ||
      !block.sitzungsId ||

      typeof block.fach !== "string" ||
      !block.fach ||

      !["tag", "frei"].includes(block.modus) ||

      ![
        "vorlaeufig",
        "bestaetigt",
        "verworfen"
      ].includes(block.status) ||

      !Number.isInteger(block.revision) ||
      block.revision < 0

    ) {

      throw new Error(
        "Ungültige Lernzeitblockdaten."
      );

    }

    const millisekunden =

      block.millisekunden !== undefined

        ? block.millisekunden

        : Math.round(
            block.sekunden * 1000
          );

    if (
      !Number.isSafeInteger(millisekunden) ||
      millisekunden < 0
    ) {

      throw new Error(
        "Ungültige Lernzeitdauer."
      );

    }

    return {

      datum: block.datum,

      zeitblockId: block.zeitblockId,

      sitzungsId: block.sitzungsId,

      fach: block.fach,

      kategorie: typeof block.kategorie === "string" ? block.kategorie : "",

      modus: block.modus,

      bereich: "training",

      status: block.status,

      revision: block.revision,

      millisekunden:

        block.status === "verworfen"

          ? 0

          : millisekunden

    };

  },

  /* =======================================================
     03 – ZEITBLÖCKE ZUSAMMENFÜHREN
     ======================================================= */

  blockEinfuegen(ziel, block, vomServer = false) {

    const neu =
      this.blockNormalisieren(block);

    const alt =
      ziel.get(neu.zeitblockId);

    if (alt) {

      if (
        alt.datum !== neu.datum ||
        alt.sitzungsId !== neu.sitzungsId ||
        alt.fach !== neu.fach ||
        alt.kategorie && neu.kategorie && alt.kategorie !== neu.kategorie ||
        alt.modus !== neu.modus
      ) {

        throw new Error(
          "Widersprüchliche Zeitblock-ID."
        );

      }

      if (neu.revision < alt.revision) {

        return;

      }

      if (neu.revision === alt.revision) {

        if (
          neu.millisekunden !==
            alt.millisekunden ||

          neu.status !== alt.status
        ) {

          throw new Error(
            "Widersprüchliche Zeitblockrevision."
          );

        }

        if (vomServer && neu.kategorie) ziel.set(neu.zeitblockId, neu);
        return;

      }

      // Lokale Blöcke ersetzen keine endgültige Buchung.
      // Der Server darf eine gültige höhere Revision bestätigen.

      if (
        !vomServer && (alt.status === "verworfen" || alt.status === "bestaetigt")
      ) {

        return;

      }

    }

    ziel.set(
      neu.zeitblockId,
      neu
    );

  },

  /* -------------------------------------------------------
     03.1 – Endgültige Serverbuchung prüfen
     ------------------------------------------------------- */

  serverbuchungHatVorrang(block) {

    const neu = this.blockNormalisieren(block);

    const server = this.serverBloecke.get(
      neu.zeitblockId
    );

    if (!server) return false;

    if (
      server.datum !== neu.datum ||
      server.sitzungsId !== neu.sitzungsId ||
      server.fach !== neu.fach ||
      server.modus !== neu.modus
    ) {
      throw new Error(
        "Widersprüchliche Zeitblock-ID."
      );
    }

    return (
      server.status === "bestaetigt" ||
      server.status === "verworfen"
    );

  },

  /* =======================================================
     04 – SERVERDATEN ÜBERNEHMEN
     ======================================================= */

  zeitkorrekturenLesen(korrekturen, datum) {
    if (korrekturen === undefined) return null;
    if (!Array.isArray(korrekturen?.gruppen) || !Array.isArray(korrekturen.gepruefteBloecke)) {
      throw new Error("Ungültige Lernzeitkorrekturen.");
    }
    const gruppen = new Map();
    for (const { fach, kategorie, modus, delta } of korrekturen.gruppen) {
      const key = JSON.stringify([fach, kategorie, modus]);
      if (typeof fach !== "string" || !fach || typeof kategorie !== "string" ||
          !["tag", "frei"].includes(modus) || !Number.isSafeInteger(delta) || gruppen.has(key)) {
        throw new Error("Ungültige Lernzeitkorrektur einer Gruppe.");
      }
      gruppen.set(key, delta);
    }
    const geprueft = new Map();
    for (const { zeitblockId, revision, millisekunden, aktion } of korrekturen.gepruefteBloecke) {
      if (typeof zeitblockId !== "string" || !zeitblockId ||
          !Number.isSafeInteger(revision) || revision < 1 ||
          !Number.isSafeInteger(millisekunden) || millisekunden < 0 ||
          !["uebernehmen", "verwerfen"].includes(aktion) || geprueft.has(zeitblockId)) {
        throw new Error("Ungültige Entscheidung einer vorläufigen Lernzeitbuchung.");
      }
      geprueft.set(zeitblockId, { revision, millisekunden, aktion });
    }
    return { datum, gruppen, geprueft };
  },

  serverUebernehmen(
    tagesziele,
    zeitabgleich
  ) {

    if (
      !tagesziele ||
      !zeitabgleich ||

      tagesziele.version !== this.version ||
      zeitabgleich.version !== this.version ||

      !this.datumGueltig(
        tagesziele.datum
      ) ||

      tagesziele.datum !==
        zeitabgleich.datum ||

      !tagesziele.faecher ||

      !Array.isArray(
        zeitabgleich.bloecke
      )
    ) {

      return false;

    }

    /* =====================================
       04.1 – VERALTETEN TAG ABLEHNEN
       ===================================== */

    if (
      this.datum &&
      tagesziele.datum < this.datum
    ) {

      return false;

    }

    /* =====================================
       04.2 – SERVERANTWORT VALIDIEREN
       ===================================== */

    const korrekturen = this.zeitkorrekturenLesen(zeitabgleich.korrekturen, zeitabgleich.datum);
    const empfangen = new Map();

    for (
      const block
      of zeitabgleich.bloecke
    ) {

      if (
        block.datum !== undefined &&
        block.datum !== zeitabgleich.datum
      ) {

        throw new Error(
          "Zeitblock gehört zu anderem Tag."
        );

      }

      this.blockEinfuegen(

        empfangen,

        {

          ...block,

          datum: zeitabgleich.datum

        }

      );

    }

    /* =====================================
       04.3 – BISHERIGEN SERVERSTAND ERHALTEN
       ===================================== */

    const gleicherTag =

      this.datum === tagesziele.datum;

    const neu = gleicherTag

      ? new Map(this.serverBloecke)

      : new Map();

    for (const block of empfangen.values()) {

      this.blockEinfuegen(neu, block, korrekturen !== null);

    }

    /* =====================================
       04.4 – QUITTIERTE BUCHUNGEN ABGLEICHEN
       ===================================== */

    const quittiert =

      new Map(this.quittierteBloecke);

    for (
      const [id, block]
      of quittiert
    ) {

      if (block.datum < tagesziele.datum) {

        quittiert.delete(id);

        continue;

      }

      const server = neu.get(id);

      if (!server) continue;

      // Endgültige Serverbuchungen sind
      // unabhängig von der Revision verbindlich.

      if (
        server.status === "bestaetigt" ||
        server.status === "verworfen"
      ) {

        quittiert.delete(id);

        continue;

      }

      // Vorläufige Buchungen erst entfernen,
      // wenn der Server mindestens dieselbe
      // Revision erreicht hat.

      if (
        server.revision >= block.revision
      ) {

        quittiert.delete(id);

      }

    }

    /* =====================================
       04.5 – VALIDIERTE DATEN ÜBERNEHMEN
       ===================================== */

    this.datum = tagesziele.datum;

    this.tagesziele = tagesziele;

    this.serverBloecke = neu;

    this.zeitkorrekturen = korrekturen;

    this.quittierteBloecke = quittiert;

    this.bereit = true;

    return true;

  },

  /* =======================================================
     05 – SPEICHERBESTÄTIGUNGEN ÜBERNEHMEN
     ======================================================= */

  speicherungBestaetigen(
    bloecke,
    datum = this.heute()
  ) {

    for (const block of bloecke) {

      if (
        block.bereich !== "training" ||
        block.datum !== datum
      ) continue;

      // Endgültige Serverbuchungen bleiben verbindlich.

      if (this.serverbuchungHatVorrang(block)) {

        this.quittierteBloecke.delete(
          block.zeitblockId
        );

        continue;

      }

      this.blockEinfuegen(

        this.quittierteBloecke,

        block

      );

    }

    // Alte Tage aus dem Zwischenspeicher
    // entfernen.

    for (
      const [id, block]
      of this.quittierteBloecke
    ) {

      if (block.datum < datum) {

        this.quittierteBloecke.delete(id);

      }

    }

  },

  /* =======================================================
     06 – LOKALE ZEITBLÖCKE ERFASSEN
     ======================================================= */

  lokaleBloecke(
    zeitmessung,
    datum
  ) {

    const ergebnis = new Map();

    if (!zeitmessung) {

      return ergebnis;

    }

    const quellen = [

      zeitmessung.zeitbloecke,

      zeitmessung.bestaetigteZeitbloecke,

      zeitmessung.warteschlange

    ];

    for (const quelle of quellen) {

      if (!(quelle instanceof Map)) {

        continue;

      }

      for (const block of quelle.values()) {

        if (
          block.datum !== datum ||
          block.bereich !== "training"
        ) continue;

        if (
          this.serverbuchungHatVorrang(block)
        ) continue;

        this.blockEinfuegen(
          ergebnis,
          block
        );

      }

    }

    return ergebnis;

  },

  /* =======================================================
     07 – TAGESLERNZEIT BERECHNEN
     ======================================================= */

  berechnen(
    fach,
    datum = this.heute(),
    zeitmessung = Zeitmessung
  ) {

    const bloecke = new Map();

    const quellen = [

      this.serverBloecke,

      this.quittierteBloecke,

      this.lokaleBloecke(
        zeitmessung,
        datum
      )

    ];

    for (const quelle of quellen) {

      for (const block of quelle.values()) {

        if (
          block.datum !== datum ||
          block.fach !== fach
        ) continue;

        if (
          quelle !== this.serverBloecke &&
          this.serverbuchungHatVorrang(block)
        ) continue;

        this.blockEinfuegen(
          bloecke,
          block
        );

      }

    }

    const korrekturen = this.zeitkorrekturen?.datum === datum ? this.zeitkorrekturen : null;
    const summen = new Map();
    for (const block of bloecke.values()) {
      if (block.status === "verworfen") continue;
      const entscheidung = korrekturen?.geprueft.get(block.zeitblockId);
      const geprueft = block.status === "vorlaeufig" &&
        entscheidung?.revision === block.revision &&
        entscheidung.millisekunden === block.millisekunden;
      if (geprueft && entscheidung.aktion === "verwerfen") continue;

      const key = JSON.stringify([fach, block.kategorie, block.modus]);
      if (!summen.has(key)) summen.set(key, { bestaetigt: 0, vorlaeufig: 0, modus: block.modus });
      const summe = summen.get(key);
      if (geprueft || block.status === "bestaetigt") summe.bestaetigt += block.millisekunden;
      else summe.vorlaeufig += block.millisekunden;
    }

    for (const [key, delta] of korrekturen?.gruppen || []) {
      const [korrekturfach, , modus] = JSON.parse(key);
      if (korrekturfach !== fach) continue;
      const summe = summen.get(key) || { bestaetigt: 0, vorlaeufig: 0, modus };
      const korrigiert = summe.bestaetigt + summe.vorlaeufig + delta;
      // Bei einem negativen Saldo gilt bis zur Klärung die reguläre Zeit.
      if (korrigiert < 0) continue;
      const vorlaeufig = Math.min(summe.vorlaeufig, korrigiert);
      summen.set(key, { bestaetigt: korrigiert - vorlaeufig, vorlaeufig, modus });
    }

    let bestaetigt = 0;
    let vorlaeufig = 0;
    let tagestraining = 0;
    let freiesUeben = 0;
    for (const summe of summen.values()) {
      bestaetigt += summe.bestaetigt;
      vorlaeufig += summe.vorlaeufig;
      if (summe.modus === "tag") tagestraining += summe.bestaetigt + summe.vorlaeufig;
      else freiesUeben += summe.bestaetigt + summe.vorlaeufig;
    }

    return {

      datum,

      fach,

      sekunden:
        (bestaetigt + vorlaeufig) / 1000,

      bestaetigteSekunden:
        bestaetigt / 1000,

      vorlaeufigeSekunden:
        vorlaeufig / 1000,

      tagestraining:
        tagestraining / 1000,

      freiesUeben:
        freiesUeben / 1000,

      vollstaendig:

        this.bereit &&
        this.datum === datum

    };

  },

  /* =======================================================
     08 – LERNZEITZIEL UND FORTSCHRITT
     ======================================================= */

  zielLesen(fach) {

    const wert =

      this.tagesziele
        ?.faecher
        ?.[fach]
        ?.lernzeit
        ?.zielMinuten;

    return (

      Number.isInteger(wert) &&
      wert >= 0 &&
      wert <= 60

    ) ? wert : 0;

  },

  fortschrittBerechnen(
    sekunden,
    zielMinuten
  ) {

    if (
      !Number.isFinite(sekunden) ||
      sekunden < 0 ||

      !Number.isInteger(zielMinuten) ||
      zielMinuten < 0 ||
      zielMinuten > 60
    ) {

      throw new Error(
        "Ungültiger Lernzeitfortschritt."
      );

    }

    const zielSekunden =
      zielMinuten * 60;

    const aktiv =
      zielMinuten > 0;

    return {

      zielMinuten,

      zielSekunden,

      aktiv,

      erreicht:

        aktiv &&
        sekunden >= zielSekunden,

      restSekunden:

        aktiv

          ? Math.max(
              0,
              zielSekunden - sekunden
            )

          : 0,

      fortschrittProzent:

        aktiv

          ? Math.min(
              100,
              sekunden / zielSekunden * 100
            )

          : 0

    };

  },

  fachFortschritt(
    fach,
    datum = this.heute(),
    zeitmessung = Zeitmessung
  ) {

    const zeit = this.berechnen(

      fach,

      datum,

      zeitmessung

    );

    const ziel =
      this.zielLesen(fach);

    return {

      ...zeit,

      ...this.fortschrittBerechnen(

        zeit.sekunden,

        ziel

      )

    };

  },

  /* =======================================================
     09 – ZEITFORMATIERUNG
     ======================================================= */

  zeitText(sekunden) {

    const gesamt = Math.max(

      0,

      Math.floor(
        Number(sekunden) || 0
      )

    );

    const stunden =
      Math.floor(gesamt / 3600);

    const minuten =
      Math.floor(gesamt / 60) % 60;

    const rest =
      gesamt % 60;

    if (stunden > 0) {

      return stunden + " h " +
        minuten + " min";

    }

    return minuten + ":" +
      String(rest).padStart(2, "0");

  },

  /* =======================================================
     10 – DIAGNOSE
     ======================================================= */




  status() {

    return {

      version: this.version,

      bereit: this.bereit,

      datum: this.datum,

      serverBloecke:
        this.serverBloecke.size,

      quittierteBloecke:
        this.quittierteBloecke.size,

      mathematik:

        this.fachFortschritt(
          "mathematik"
        )

    };

  }

};

/* =========================================================
   11 – AUTOMATISCHE TESTS
   ========================================================= */


/* =========================================================
   12 – AUTOMATISCHE TESTS – API-KOMPATIBILITÄT
   VERSION 1.5.2
   ========================================================= */


/* =========================================================
   13 – AUTOMATISCHE NORMALISIERUNGSTESTS
   ========================================================= */


/* =========================================================
   14 – AUTOMATISCHE SERVERÜBERNAHME-TESTS
   ========================================================= */


/* =========================================================
   15 – AUTOMATISCHE REVISIONSKONFLIKT-TESTS
   VERSION 1.5.2
   ========================================================= */


/* =========================================================
   ENDE – LERNZEIT VERSION 1.5.2
   ========================================================= */
