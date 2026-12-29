/* Gemeinsame Einstellungen und mathematische Prüfung für Browser und Apps Script. */
const Platzhalter = (() => {
  const typ = "Platzhalteraufgaben";
  const kategorien = [
    { art: "Addition", felder: [["Zahlenraum_Addition", 2, 10000, 100]] },
    { art: "Subtraktion", felder: [["Zahlenraum_Subtraktion", 1, 10000, 100]] },
    { art: "Multiplikation", felder: [["Einmaleins_Min", 1, 100, 1], ["Einmaleins_Max", 1, 100, 10]] },
    { art: "Division", felder: [["Division_Max", 3, 10000, 100], ["Divisor_Max", 2, 100, 10], ["Quotient_Max", 1, 5000, 10]] },
    { art: "Division_mit_Rest", felder: [["Division_Rest_Max", 3, 10000, 100, "Division_Max"],
      ["Divisor_Rest_Max", 2, 100, 10, "Divisor_Max"], ["Quotient_Rest_Max", 1, 5000, 10]] }
  ];
  const schluessel = name => "Platzhalter_" + name;
  const zeitkategorien = new Set(kategorien.map(({ art }) => schluessel(art)));
  const zeitgruppe = name => zeitkategorien.has(name) ? typ : name;
  const hat = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

  function regeln() {
    const ergebnis = { [typ]: { regel: "boolean", standard: false }, Platzhalter_Position: { regel: [0, 100], standard: 50 } };
    for (const { art, felder } of kategorien) {
      ergebnis[schluessel(art)] = { regel: "boolean", standard: true };
      for (const [key, min, max, standard, alt] of felder) {
        ergebnis[schluessel(key)] = { regel: [min, max], quelle: key, standard, alt };
      }
    }
    return ergebnis;
  }

  function ergaenzen(einstellungen) {
    const config = { ...einstellungen };
    for (const [key, { quelle, standard, alt }] of Object.entries(regeln())) {
      if (!hat(config, key)) {
        config[key] = (quelle ? config[quelle] : undefined) ?? (alt ? config[alt] : undefined) ?? standard;
      }
    }
    return config;
  }

  function zahlenraum(art, config) {
    const kategorie = kategorien.find(k => k.art === art);
    if (!kategorie || config[schluessel(art)] !== true) return null;
    const werte = {};
    for (const [key, min, max] of kategorie.felder) {
      const zahl = config[schluessel(key)];
      if (!Number.isInteger(zahl) || zahl < min || zahl > max) return null;
      werte[key] = zahl;
    }
    if (art === "Multiplikation" && werte.Einmaleins_Min > werte.Einmaleins_Max) return null;
    return werte;
  }

  function verfuegbar(modus, config) {
    // Ein Server ohne das neue Einstellungsfeld unterstützt den Aufgabentyp noch nicht.
    if (!hat(config, typ) || (modus === "tag" && config[typ] !== true)) return [];
    const werte = ergaenzen(config);
    if (!positionGueltig(werte.Platzhalter_Position)) return [];
    return kategorien.map(({ art }) => art).filter(art => zahlenraum(art, werte));
  }

  function positionGueltig(wert) {
    return Number.isInteger(wert) && wert >= 0 && wert <= 100 && wert % 5 === 0;
  }

  function text(a, b, zeichen, ergebnis, rest = 0) {
    return a + " " + zeichen + " " + b + " = " + ergebnis + (rest ? " Rest " + rest : "");
  }

  function pruefen(aufgabe) {
    const m = /^(\d{1,5}|\?) ([+−×:]) (\d{1,5}|\?) = (\d{1,5})(?: Rest (\d{1,5}))?$/.exec(aufgabe);
    if (!m || (m[1] === "?") === (m[3] === "?")) return null;
    const [, links, zeichen, rechts, ergebnisText, restText] = m;
    const position = links === "?" ? 0 : 1;
    const bekannteZahl = Number(position === 0 ? rechts : links);
    const ergebnis = Number(ergebnisText);
    const rest = restText === undefined ? 0 : Number(restText);
    const restDivision = restText !== undefined;
    if (bekannteZahl < 1 || (restDivision && (zeichen !== ":" || rest < 1))) return null;

    let art, loesung;
    switch (zeichen) {
      case "+":
        art = "Addition";
        loesung = ergebnis - bekannteZahl;
        break;
      case "−":
        art = "Subtraktion";
        loesung = position === 0 ? ergebnis + bekannteZahl : bekannteZahl - ergebnis;
        break;
      case "×":
        art = "Multiplikation";
        loesung = ergebnis / bekannteZahl;
        break;
      case ":":
        if (ergebnis < 1) return null;
        art = restDivision ? "Division_mit_Rest" : "Division";
        loesung = position === 0 ? bekannteZahl * ergebnis + rest : (bekannteZahl - rest) / ergebnis;
        break;
    }
    if (!Number.isSafeInteger(loesung) || loesung < 1 || loesung > 10000 || bekannteZahl > 10000) return null;
    const a = position === 0 ? loesung : bekannteZahl;
    const b = position === 1 ? loesung : bekannteZahl;
    if (zeichen === "×" && (a > 100 || b > 100)) return null;
    if (zeichen === ":" && (b < 2 || b > 100 || ergebnis > 5000 || rest >= b)) return null;
    // Einheitliche Darstellung verhindert mehrere Schlüssel für dieselbe Aufgabe.
    if (aufgabe !== text(links === "?" ? "?" : a, rechts === "?" ? "?" : b, zeichen, ergebnis, rest)) return null;
    return { art, a, b, zeichen, position, loesung, vollstaendig: text(a, b, zeichen, ergebnis, rest) };
  }

  return { typ, kategorien, schluessel, zeitgruppe, regeln, ergaenzen, zahlenraum, verfuegbar, positionGueltig, text, pruefen };
})();
