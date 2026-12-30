
/* =========================================================
   LERNTRAINER – HISTORISCHE ELTERNÜBERSICHT
   VERSION 1.5.2

   INHALTSVERZEICHNIS

   01 – Programmzustand
   02 – Kalenderfunktionen
   03 – Datenvalidierung
   04 – Diagrammwerte
   05 – Navigation
   06 – Oberflächenelemente
   07 – Diagrammdarstellung
   08 – Aktualisierung
   09 – Automatische Tests
   10 – Kalender- und Filterregression
   ========================================================= */

"use strict";

const ElternHistorie = {

  version: "1.5.2",

  datum: null,

  filter: "lernzeit",

  auswahl: null,

  daten: null,

  container: null,

  elemente: {},

  filterNamen: {
    overall: "Gesamt",
    lernzeit: "Lernen",
    menue: "Menü",
    pause: "Pause"
  },

/* =====================================================
     02 – KALENDERFUNKTIONEN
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

    return wert("year") + "-" +
      wert("month") + "-" +
      wert("day");

  },

  datumGueltig(datum) {

    if (
      typeof datum !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(datum)
    ) return false;

    const d = new Date(datum + "T12:00:00Z");

    return Number.isFinite(d.getTime()) &&
      d.toISOString().slice(0, 10) === datum;

  },

  datumObjekt(datum) {

    if (!this.datumGueltig(datum)) {

      throw new Error("Ungültiges Datum.");

    }

    return new Date(datum + "T12:00:00Z");

  },

  datumISO(datum) {

    return datum.toISOString().slice(0, 10);

  },

  tageVerschieben(datum, anzahl) {

    const d = this.datumObjekt(datum);

    d.setUTCDate(d.getUTCDate() + anzahl);

    return this.datumISO(d);

  },

  zeitraumVerschieben(kalender, richtung) {

    if (![1, -1].includes(richtung)) {

      throw new Error("Ungültige Richtung.");

    }

    if (kalender.zeitraum === "gesamt") {

      return kalender.heute;

    }

    let ergebnis;

    if (richtung < 0) {

      ergebnis = this.tageVerschieben(
        kalender.kalenderStart,
        -1
      );

    } else {

      ergebnis = this.tageVerschieben(
        kalender.kalenderEnde,
        1
      );

    }

    return ergebnis > kalender.heute
      ? kalender.heute
      : ergebnis;

  },

  zeitraumText(kalender) {

    switch (kalender.zeitraum) {

      case "tag":

        return datumText(kalender.start);

      case "woche":

        return datumText(kalender.kalenderStart) +
          " – " +
          datumText(kalender.kalenderEnde);

      case "monat":

        return new Intl.DateTimeFormat(
          "de-DE",
          {
            month: "long",
            year: "numeric",
            timeZone: "UTC"
          }
        ).format(
          this.datumObjekt(kalender.start)
        );

      case "jahr":

        return kalender.start.slice(0, 4);

      case "gesamt":

        return "Gesamter Zeitraum";

      default:

        throw new Error("Unbekannter Zeitraum.");

    }

  },

/* =====================================================
     03 – DATENVALIDIERUNG
     ===================================================== */

  kalenderStimmenUeberein(kalender, diagrammKalender) {

    if (
      !kalender ||
      !diagrammKalender ||
      typeof kalender !== "object" ||
      typeof diagrammKalender !== "object" ||
      Array.isArray(kalender) ||
      Array.isArray(diagrammKalender)
    ) {

      return false;

    }

    const felder = [

      "zeitraum",
      "heute",
      "bezugsdatum",
      "start",
      "ende",
      "kalenderStart",
      "kalenderEnde",
      "aktuellerZeitraum",
      "enthaeltZukunft"

    ];

    if (
      typeof kalender.aktuellerZeitraum !== "boolean" ||
      typeof kalender.enthaeltZukunft !== "boolean"
    ) {

      return false;

    }

    return felder.every(

      feld =>
        Object.prototype.hasOwnProperty.call(
          kalender, feld
        ) &&
        Object.prototype.hasOwnProperty.call(
          diagrammKalender, feld
        ) &&
        kalender[feld] === diagrammKalender[feld]

    );

  },

pruefen(daten) {

    if (
      !daten ||
      daten.version !== "1.5.2" ||
      !daten.kalender ||
      !daten.diagramm ||
      !daten.diagramm.summen ||
      !Array.isArray(daten.diagramm.balken) ||
      !daten.zeiten
    ) {

      throw new Error(
        "Historische Serverdaten unvollständig."
      );

    }

    const k = daten.kalender;

    if (
      !["tag", "woche", "monat", "jahr", "gesamt"]
        .includes(k.zeitraum) ||
      !this.datumGueltig(k.heute) ||
      !this.datumGueltig(k.bezugsdatum) ||
      !this.datumGueltig(k.start) ||
      !this.datumGueltig(k.ende) ||
      !this.datumGueltig(k.kalenderStart) ||
      !this.datumGueltig(k.kalenderEnde) ||
      k.bezugsdatum > k.heute ||
      k.ende > k.heute ||
      k.start > k.ende ||
      !this.kalenderStimmenUeberein(
        k,
        daten.diagramm.zeitraum
      )
    ) {

      throw new Error(
        "Historischer Kalender ungültig."
      );

    }

    const balken = daten.diagramm.balken;

    const ids = new Set();

    const felder = Object.keys(this.filterNamen);

    const anzahl = {

      tag: 3,

      woche: 7,

      monat:
        Number(k.kalenderEnde.slice(8, 10)),

      jahr: 12

    };

    if (
      balken.length === 0 ||
      (
        k.zeitraum !== "gesamt" &&
        balken.length !== anzahl[k.zeitraum]
      )
    ) {

      throw new Error(
        "Ungültige Diagrammlänge."
      );

    }

    for (const b of balken) {

      if (
        typeof b.id !== "string" ||
        ids.has(b.id) ||
        typeof b.label !== "string" ||
        !this.datumGueltig(b.start) ||
        !this.datumGueltig(b.ende) ||
        b.start > b.ende ||
        typeof b.zukunft !== "boolean"
      ) {

        throw new Error(
          "Ungültiger Diagrammbalken."
        );

      }

      ids.add(b.id);

      for (const feld of felder) {

        if (
          typeof b[feld] !== "number" ||
          !Number.isFinite(b[feld]) ||
          b[feld] < 0 ||
          (b.zukunft && b[feld] !== 0)
        ) {

          throw new Error(
            "Ungültiger Diagrammwert."
          );

        }

      }

    }

    for (const feld of felder) {

      const summe = balken.reduce(
        (s, b) =>
          s + Math.round(b[feld] * 1000),
        0
      );

      const diagrammwert =
        daten.diagramm.summen[feld];

      const zeitwert =
        daten.zeiten[feld];

      if (
        !Number.isFinite(diagrammwert) ||
        !Number.isFinite(zeitwert) ||
        summe !== Math.round(diagrammwert * 1000) ||
        summe !== Math.round(zeitwert * 1000)
      ) {

        throw new Error(
          "Diagramm und Zeitstatistik stimmen nicht überein."
        );

      }

    }

    return true;

  },

/* =====================================================
     04 – DIAGRAMMWERTE
     ===================================================== */

  balkenWert(balken) {

    return balken.zukunft
      ? 0
      : balken[this.filter];

  },

  maximum(balken) {

    return Math.max(
      1,
      ...balken.map(b => this.balkenWert(b))
    );

  },

  balkenHoehe(balken, maximum) {

    return this.balkenWert(balken) /
      maximum * 100;

  },

  detailZeitraum(zeitraum) {

    return {

      gesamt: "jahr",
      jahr: "monat",
      monat: "tag",
      woche: "tag"

    }[zeitraum] || null;

  },

  detailDatum(balken, heute) {

    return balken.start > heute
      ? heute
      : balken.start;

  },

  standardAuswahl(balken, bezugsdatum) {

    return balken.find(
      b =>
        !b.zukunft &&
        b.start <= bezugsdatum &&
        b.ende >= bezugsdatum
    )?.id ||

      balken.find(b => !b.zukunft)?.id ||

      null;

  },

/* =====================================================
     05 – NAVIGATION
     ===================================================== */

  async wechseln(zeitraum, datum) {

    if (
      Eltern.beschaeftigt ||
      !Eltern.schluessel
    ) return false;

    if (!this.datumGueltig(datum)) {

      return false;

    }

    if (datum > this.heute()) {

      return false;

    }

    if (!(await aenderungenVerwerfen())) {

      return false;

    }

    const vorher = {

      zeitraum: Eltern.zeitraum,
      datum: this.datum,
      auswahl: this.auswahl

    };

    Eltern.zeitraum = zeitraum === "tag"
      ? "heute"
      : zeitraum;

    this.datum = datum;

    this.auswahl = null;

    const ok = await dashboardLaden();

    if (!ok) {

      if (Eltern.schluessel) {

        Eltern.zeitraum = vorher.zeitraum;

        this.datum = vorher.datum;

        this.auswahl = vorher.auswahl;

        zeitraumButtonsAktualisieren();

        this.anzeigen();

      }

    }

    return ok;

  },

  verschieben(richtung) {

    if (!this.daten) return;

    const k = this.daten.kalender;

    if (
      k.zeitraum === "gesamt" ||
      (richtung > 0 && k.aktuellerZeitraum)
    ) return;

    return this.wechseln(
      k.zeitraum,
      this.zeitraumVerschieben(k, richtung)
    );

  },

  detailOeffnen() {

    if (!this.daten) return;

    const k = this.daten.kalender;

    const zeitraum =
      this.detailZeitraum(k.zeitraum);

    const balken =
      this.daten.diagramm.balken.find(
        b => b.id === this.auswahl
      );

    if (
      !zeitraum ||
      !balken ||
      balken.zukunft
    ) return;

    return this.wechseln(
      zeitraum,
      this.detailDatum(balken, k.heute)
    );

  },

/* =====================================================
     06 – OBERFLÄCHENELEMENTE
     ===================================================== */

  einrichten() {

    if (this.container) return;

    const e = this.elemente;

    const container = elementErstellen(
      "div",
      "historie"
    );

    container.hidden = true;

    this.container = container;

    function button(text, aktion) {

      const b = elementErstellen(
        "button",
        "",
        text
      );

      b.type = "button";

      b.addEventListener("click", aktion);

      return b;

    }

    const navigation = elementErstellen(
      "div",
      "historie-navigation"
    );

    e.zurueck = button(
      "‹",
      () => this.verschieben(-1)
    );

    e.zurueck.setAttribute(
      "aria-label",
      "Vorheriger Zeitraum"
    );

    e.weiter = button(
      "›",
      () => this.verschieben(1)
    );

    e.weiter.setAttribute(
      "aria-label",
      "Nächster Zeitraum"
    );

    e.datum = elementErstellen(
      "div",
      "historie-datum"
    );

    navigation.append(
      e.zurueck,
      e.datum,
      e.weiter
    );

    container.appendChild(navigation);

    e.filter = elementErstellen(
      "div",
      "historie-filter"
    );

    for (const [key, name] of
      Object.entries(this.filterNamen)) {

      const b = button(name, () => {

        this.filter = key;

        this.anzeigen();

      });

      b.dataset.historieFilter = key;

      e.filter.appendChild(b);

    }

    container.appendChild(e.filter);

    e.summenText = elementErstellen(
      "div",
      "historie-summe"
    );

    container.appendChild(e.summenText);

    e.archivHinweis = elementErstellen("p", "archiv-statistikwarnung");
    const warndreieck = elementErstellen("span", "archiv-warndreieck", "\u26A0\uFE0E");
    warndreieck.setAttribute("aria-hidden", "true");
    e.archivHinweis.append(warndreieck, elementErstellen(
      "span", "", "Die Zeitstatistik für diesen Zeitraum kann unvollständig sein."
    ));
    e.archivHinweis.setAttribute("role", "status");
    e.archivHinweis.hidden = true;
    container.appendChild(e.archivHinweis);

    const diagramm = elementErstellen(
      "div",
      "historie-diagramm"
    );

    e.tooltip = elementErstellen(
      "div",
      "historie-tooltip"
    );

    e.tooltip.setAttribute(
      "aria-live",
      "polite"
    );

    const scroll = elementErstellen(
      "div",
      "historie-scroll"
    );

    e.plot = elementErstellen(
      "div",
      "historie-plot"
    );

    scroll.appendChild(e.plot);

    diagramm.append(
      e.tooltip,
      scroll
    );

    container.appendChild(diagramm);

    const aktionen = elementErstellen(
      "div",
      "historie-aktionen"
    );

    e.heute = button(
      "Heute",
      () => this.wechseln(
        "tag",
        this.heute()
      )
    );

    e.datumswahl = document.createElement(
      "input"
    );

    e.datumswahl.type = "date";

    e.datumswahl.setAttribute(
      "aria-label",
      "Datum auswählen"
    );

    e.datumswahl.addEventListener(
      "change",
      async () => {

        const datum = e.datumswahl.value;

        if (datum) {

          await this.wechseln(
            "tag",
            datum
          );

        }

        this.anzeigen();

      }
    );

    e.detail = button(
      "Detailansicht ›",
      () => this.detailOeffnen()
    );

    aktionen.append(
      e.heute,
      e.datumswahl,
      e.detail
    );

    container.appendChild(aktionen);

    document.querySelector("#zeituebersicht .zeituebersicht-details")
      .insertAdjacentElement(
        "afterbegin",
        container
      );

  },

/* =====================================================
     07 – DIAGRAMMDARSTELLUNG
     ===================================================== */

  diagrammAnzeigen() {

    const e = this.elemente;

    const k = this.daten.kalender;

    if (e.archivHinweis) {
      e.archivHinweis.hidden = !this.daten.diagramm.datenstatus?.moeglicherweiseUnvollstaendig;
    }

    const balken =
      this.daten.diagramm.balken;

    const max = this.maximum(balken);

    e.plot.replaceChildren();

    e.plot.style.minWidth =
      k.zeitraum === "gesamt"
        ? Math.max(0, balken.length * 45) + "px"
        : "0";

    balken.forEach((b, index) => {

      const aktiv = b.id === this.auswahl;

      const button = elementErstellen(
        "button",
        "historie-saeule" +
          (aktiv ? " aktiv" : "")
      );

      button.type = "button";

      button.disabled = b.zukunft;

      button.setAttribute(
        "aria-pressed",
        String(aktiv)
      );

      button.setAttribute(
        "aria-label",
        b.label + ": " +
          (
            b.zukunft
              ? "Zukünftig"
              : zeitText(this.balkenWert(b))
          )
      );

      const feld = elementErstellen(
        "div",
        "historie-saeulenfeld"
      );

      const wert = elementErstellen(
        "div",
        "historie-saeulenwert"
      );

      wert.style.height =
        this.balkenHoehe(b, max) + "%";

      feld.appendChild(wert);

      let label = b.label;

      if (
        k.zeitraum === "monat" &&
        index !== 0 &&
        (index + 1) % 5 !== 0 &&
        index !== balken.length - 1
      ) {

        label = "";

      }

      button.append(

        feld,

        elementErstellen(
          "span",
          "historie-saeulenlabel",
          label
        )

      );

      button.addEventListener(
        "click",
        () => {

          this.auswahl = b.id;

          this.anzeigen();

        }
      );

      e.plot.appendChild(button);

    });

    const gewaehlt = balken.find(
      b => b.id === this.auswahl
    );

    e.tooltip.replaceChildren();

    if (gewaehlt) {

      const titel = k.zeitraum === "tag"

        ? gewaehlt.label

        : gewaehlt.start === gewaehlt.ende

          ? datumText(gewaehlt.start)

          : datumText(gewaehlt.start) +
            " – " +
            datumText(
              gewaehlt.ende > k.heute
                ? k.heute
                : gewaehlt.ende
            );

      e.tooltip.append(

        elementErstellen(
          "span",
          "",
          titel
        ),

        elementErstellen(
          "strong",
          "",
          zeitText(
            this.balkenWert(gewaehlt)
          )
        )

      );

    }

    e.detail.disabled =

      !this.detailZeitraum(k.zeitraum) ||

      !gewaehlt ||

      gewaehlt.zukunft ||

      Eltern.beschaeftigt;

  },

/* =====================================================
     08 – AKTUALISIERUNG
     ===================================================== */

  uebernehmen(daten) {

    this.pruefen(daten);

    this.daten = daten;

    this.datum = daten.kalender.bezugsdatum;

    if (
      !daten.diagramm.balken.some(
        b =>
          b.id === this.auswahl &&
          !b.zukunft
      )
    ) {

      this.auswahl = this.standardAuswahl(
        daten.diagramm.balken,
        this.datum
      );

    }

  },

  anzeigen() {

    if (!this.container) {

      this.einrichten();

    }

    this.container.hidden =
      !this.daten || !Eltern.schluessel;

    if (this.container.hidden) return;

    const e = this.elemente;

    const k = this.daten.kalender;

    e.datum.textContent =
      this.zeitraumText(k);

    e.datumswahl.max = k.heute;

    e.datumswahl.value = k.bezugsdatum;

    e.zurueck.disabled =

      k.zeitraum === "gesamt" ||

      Eltern.beschaeftigt;

    e.weiter.disabled =

      k.zeitraum === "gesamt" ||

      k.aktuellerZeitraum ||

      Eltern.beschaeftigt;

    e.heute.disabled =
      Eltern.beschaeftigt;

    e.datumswahl.disabled =
      Eltern.beschaeftigt;

    e.summenText.textContent = zeitText(

      this.daten.diagramm.summen[this.filter]

    );

    e.filter.querySelectorAll("button")
      .forEach(b => {

        const aktiv =
          b.dataset.historieFilter ===
          this.filter;

        b.classList.toggle(
          "aktiv",
          aktiv
        );

        b.setAttribute(
          "aria-pressed",
          String(aktiv)
        );

      });

    this.diagrammAnzeigen();

  },

  zuruecksetzen() {

    this.datum = null;

    this.daten = null;

    this.auswahl = null;

    this.filter = "lernzeit";

    if (this.container) {

      this.container.hidden = true;

    }

  }

};

/* =========================================================
   09 – AUTOMATISCHE TESTS

   Keine Serveranfragen.
   Keine Änderungen an echten Lerndaten.
   ========================================================= */


/* =========================================================
   10 – KALENDER- UND FILTERREGRESSION

   Keine Serveranfragen.
   Keine Änderungen an echten Lerndaten.
   ========================================================= */
