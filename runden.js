/* Gemeinsame Rundungsregeln für Browser und Apps Script. */
const Runden = (() => {
  const typ = "Runden";
  const maxZahl = 999999;
  const maxAntwort = 1000000;
  const stellen = [
    { name: "Zehner", faktor: 10, ziffer: "Einerziffer", standard: true },
    { name: "Hunderter", faktor: 100, ziffer: "Zehnerziffer", standard: true },
    { name: "Tausender", faktor: 1000, ziffer: "Hunderterziffer", standard: false },
    { name: "Zehntausender", faktor: 10000, ziffer: "Tausenderziffer", standard: false },
    { name: "Hunderttausender", faktor: 100000, ziffer: "Zehntausenderziffer", standard: false }
  ];
  const schluessel = name => "Runden_" + name;
  const zeitKategorien = new Set(stellen.map(stelle => schluessel(stelle.name)));
  const zeitgruppe = name => zeitKategorien.has(name) ? typ : name;

  function regeln() {
    return {
      [typ]: { regel: "boolean", standard: false },
      Runden_Zahlenraum: { regel: [10, maxZahl], standard: 1000, text: "Größte Ausgangszahl beim Runden" },
      ...Object.fromEntries(stellen.map(stelle => [
        schluessel(stelle.name), { regel: "boolean", standard: stelle.standard }
      ]))
    };
  }

  function passendeStellen(config) {
    const max = config.Runden_Zahlenraum;
    if (!Number.isInteger(max) || max < 10 || max > maxZahl) return [];
    return stellen.filter(stelle => stelle.faktor <= max && config[schluessel(stelle.name)] === true);
  }

  function verfuegbar(modus, config) {
    return Object.prototype.hasOwnProperty.call(config, typ) &&
      (modus !== "tag" || config[typ] === true) && passendeStellen(config).length > 0;
  }

  function pruefen(aufgabe) {
    if (typeof aufgabe !== "string") return null;
    const teile = /^([1-9]\d{0,5}) auf ([A-Za-z]+)$/.exec(aufgabe);
    if (!teile || teile[0] !== aufgabe) return null;
    const zahl = Number(teile[1]);
    const stelle = stellen.find(eintrag => eintrag.name === teile[2]);
    if (!stelle || zahl > maxZahl) return null;
    const rest = zahl % stelle.faktor;
    const ziffer = Math.floor(rest / (stelle.faktor / 10));
    const ergebnis = zahl - rest + (ziffer >= 5 ? stelle.faktor : 0);
    return { zahl, stelle, ziffer, ergebnis };
  }

  return { typ, stellen, schluessel, zeitgruppe, regeln, passendeStellen, verfuegbar, pruefen, maxAntwort };
})();
