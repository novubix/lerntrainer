/* =====================================================
   ELTERN – FACHBEZOGENES LERNZEITZIEL
   VERSION 1.5.2
   ===================================================== */

const ElternLernzeitziel = {

  version: "1.5.2",

  minimum: 0,

  maximum: 60,

  schnellwahl: [0, 10, 20, 30, 40, 50, 60],

/* ---------------------------------------------------
     01 – EINSTELLUNGSSCHLÜSSEL
     --------------------------------------------------- */

  schluessel(fach) {

    if (
      typeof fach !== "string" ||
      !/^[a-z][a-z0-9]*$/.test(fach)
    ) {

      throw new Error(
        "Ungültige Fach-ID."
      );

    }

    return "Lernzeitziel_" +

      fach.charAt(0).toUpperCase() +

      fach.slice(1);

  },

/* ---------------------------------------------------
     02 – WERTPRÜFUNG
     --------------------------------------------------- */

  wertGueltig(wert) {

    return (

      typeof wert === "number" &&

      Number.isInteger(wert) &&

      wert >= this.minimum &&

      wert <= this.maximum

    );

  },

/* ---------------------------------------------------
     03 – SERVERUNTERSTÜTZUNG
     --------------------------------------------------- */

  unterstuetzt(fach, config, regeln) {

    try {

      const key = this.schluessel(fach);

      const regel = regeln?.[key];

      return (

        Array.isArray(regel) &&

        regel.length === 2 &&

        regel[0] === this.minimum &&

        regel[1] === this.maximum &&

        this.wertGueltig(config?.[key])

      );

    } catch (fehler) {

      return false;

    }

  },

/* ---------------------------------------------------
     04 – WERT BEGRENZEN
     --------------------------------------------------- */

  begrenzen(wert) {

    if (

      typeof wert !== "number" ||

      !Number.isInteger(wert)

    ) {

      throw new Error(
        "Ungültiges Lernzeitziel."
      );

    }

    return Math.max(

      this.minimum,

      Math.min(this.maximum, wert)

    );

  },

/* ---------------------------------------------------
     05 – ANZEIGETEXT
     --------------------------------------------------- */

  wertText(wert) {

    if (!this.wertGueltig(wert)) {

      throw new Error(
        "Ungültiges Lernzeitziel."
      );

    }

    return wert + " Min.";

  },

beschreibung(wert) {

    if (!this.wertGueltig(wert)) {

      throw new Error(
        "Ungültiges Lernzeitziel."
      );

    }

    if (wert === 0) {

      return (

        "Kein tägliches Lernzeitziel festgelegt. " +

        "Die aktive Lernzeit wird weiterhin erfasst."

      );

    }

    return (

      "Täglich " + wert +

      " Minuten aktive Lernzeit. " +

      "Tagestraining und freies Üben " +

      "werden zusammengerechnet."

    );

  },

/* ---------------------------------------------------
     06 – HTML-ELEMENT ERSTELLEN
     --------------------------------------------------- */

  element(doc, typ, klasse, text) {

    const element = doc.createElement(typ);

    if (klasse) {

      element.className = klasse;

    }

    if (text !== undefined) {

      element.textContent = text;

    }

    return element;

  },

/* ---------------------------------------------------
     07 – REGLER ERSTELLEN
     --------------------------------------------------- */

  erstellen(

    container,

    fach,

    startwert,

    beiAenderung = () => {}

  ) {

    if (!container?.ownerDocument) {

      throw new Error(
        "Einstellungscontainer fehlt."
      );

    }

    if (!this.wertGueltig(startwert)) {

      throw new Error(
        "Ungültiger Startwert."
      );

    }

    if (typeof beiAenderung !== "function") {

      throw new Error(
        "Ungültige Änderungsfunktion."
      );

    }

    const modul = this;

    const doc = container.ownerDocument;

    const key = this.schluessel(fach);

    let wert = startwert;

    let gesperrt = false;

/* 07.1 – Grundstruktur */

    const wurzel = this.element(

      doc,

      "div",

      "lernzeitziel-einstellung"

    );

    wurzel.dataset.fach = fach;

/* 07.2 – Kopfzeile */

    const kopf = this.element(

      doc,

      "div",

      "lernzeitziel-kopf"

    );

    const label = this.element(

      doc,

      "label",

      "einstellung-name",

      "Aktive Lernzeit pro Tag"

    );

    const wertAnzeige = this.element(

      doc,

      "span",

      "lernzeitziel-wert"

    );

    kopf.append(label, wertAnzeige);

/* 07.3 – Reglerzeile */

    const reglerzeile = this.element(

      doc,

      "div",

      "lernzeitziel-reglerzeile"

    );

    const minus = this.element(

      doc,

      "button",

      "lernzeitziel-schritt",

      "−"

    );

    minus.type = "button";

    minus.setAttribute(

      "aria-label",

      "Eine Minute weniger"

    );

    const plus = this.element(

      doc,

      "button",

      "lernzeitziel-schritt",

      "+"

    );

    plus.type = "button";

    plus.setAttribute(

      "aria-label",

      "Eine Minute mehr"

    );

    const reglerbereich = this.element(

      doc,

      "div",

      "lernzeitziel-reglerbereich"

    );

    const regler = this.element(

      doc,

      "input",

      "lernzeitziel-regler"

    );

    regler.type = "range";

    regler.id = "config_" + key;

    regler.min = String(this.minimum);

    regler.max = String(this.maximum);

    regler.step = "1";

    regler.dataset.config = key;

    label.htmlFor = regler.id;

/* 07.4 – Reglergrenzen */

    const grenzen = this.element(

      doc,

      "div",

      "einstellung-grenzen"

    );

    grenzen.append(

      this.element(doc, "span", "", "0 Min."),

      this.element(doc, "span", "", "60 Min.")

    );

    reglerbereich.append(regler, grenzen);

    reglerzeile.append(

      minus,

      reglerbereich,

      plus

    );

/* 07.5 – Schnellwahl */

    const schnellwahl = this.element(

      doc,

      "div",

      "lernzeitziel-schnellwahl"

    );

    const schnellwahlButtons = new Map();

    for (const minuten of this.schnellwahl) {

      const button = this.element(

        doc,

        "button",

        "lernzeitziel-schnellwahl-button",

        String(minuten)

      );

      button.type = "button";

      button.dataset.minuten = String(minuten);

      button.setAttribute(

        "aria-label",

        minuten + " Minuten"

      );

      button.addEventListener("click", () => {

        setzen(minuten);

      });

      schnellwahlButtons.set(minuten, button);

      schnellwahl.appendChild(button);

    }

/* 07.6 – Beschreibung */

    const beschreibung = this.element(

      doc,

      "p",

      "lernzeitziel-beschreibung"

    );

    const hinweis = this.element(

      doc,

      "p",

      "lernzeitziel-hinweis",

      "Das Training kann auch nach Erreichen " +

      "des Lernzeitziels fortgesetzt werden."

    );

/* 07.7 – Anzeige aktualisieren */

    function aktualisieren() {

      regler.value = String(wert);

      regler.setAttribute(

        "aria-valuetext",

        modul.wertText(wert)

      );

      wertAnzeige.textContent =

        modul.wertText(wert);

      wertAnzeige.classList.toggle(

        "deaktiviert",

        wert === 0

      );

      beschreibung.textContent =

        modul.beschreibung(wert);

      regler.disabled = gesperrt;

      minus.disabled =

        gesperrt || wert <= modul.minimum;

      plus.disabled =

        gesperrt || wert >= modul.maximum;

      for (

        const [minuten, button]

        of schnellwahlButtons

      ) {

        const aktiv = minuten === wert;

        button.classList.toggle(

          "aktiv",

          aktiv

        );

        button.setAttribute(

          "aria-pressed",

          String(aktiv)

        );

        button.disabled = gesperrt;

      }

    }

/* 07.8 – Wert ändern */

    function setzen(neuerWert, melden = true) {

      if (gesperrt && melden) {

        return false;

      }

      neuerWert = modul.begrenzen(neuerWert);

      if (neuerWert === wert) {

        aktualisieren();

        return false;

      }

      wert = neuerWert;

      aktualisieren();

      if (melden) {

        beiAenderung(wert, key);

      }

      return true;

    }

/* 07.9 – Ereignisse */

    minus.addEventListener("click", () => {

      setzen(wert - 1);

    });

    plus.addEventListener("click", () => {

      setzen(wert + 1);

    });

    regler.addEventListener("input", () => {

      setzen(Number(regler.value));

    });

/* 07.10 – Zusammenbauen */

    wurzel.append(

      kopf,

      reglerzeile,

      schnellwahl,

      beschreibung,

      hinweis

    );

    container.replaceChildren(wurzel);

    aktualisieren();

/* 07.11 – Öffentliche Schnittstelle */

    return {

      fach,

      key,

      element: wurzel,

      wertLesen() {

        return wert;

      },

      wertSetzen(neuerWert, melden = true) {

        return setzen(neuerWert, melden);

      },

      sperren(status) {

        gesperrt = Boolean(status);

        aktualisieren();

      },

      gesperrtLesen() {

        return gesperrt;

      },

      geaendert() {

        return wert !== startwert;

      }

    };

  },

/* ---------------------------------------------------
     08 – KARTE ANZEIGEN
     --------------------------------------------------- */

  anzeigen(

    karte,

    container,

    fach,

    config,

    regeln,

    beiAenderung = () => {}

  ) {

    if (!karte || !container) {

      throw new Error(
        "Lernzeitziel-Karte fehlt."
      );

    }

    karte.hidden = true;

    container.replaceChildren();

    if (!this.unterstuetzt(

      fach,

      config,

      regeln

    )) {

      return null;

    }

    const key = this.schluessel(fach);

    const regler = this.erstellen(

      container,

      fach,

      config[key],

      beiAenderung

    );

    karte.hidden = false;

    return regler;

  }

};

/* =====================================================
   AUTOMATISCHE TESTS
   VERSION 1.5.2
   ===================================================== */


/* =====================================================
   ENDE – ELTERN LERNZEITZIEL
   ===================================================== */
