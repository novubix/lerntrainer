/* Datenstandkennung und Quarantäne für PROD. */
(() => {
  const konfig = window.LerntrainerServer;
  if (!konfig?.api || konfig.mode !== "prod") return;
  const api = new URL(konfig.api, location.href);
  const fetchVorher = window.fetch.bind(window);
  const beaconVorher = navigator.sendBeacon?.bind(navigator);
  let datenstand = null;
  let datenstandErfasst = false;
  let veraltetGemeldet = false;

  const istApi = url => url.origin === api.origin && url.pathname === api.pathname;
  function antwortPruefen(antwort, methode) {
    // Ein Dokument behält den ersten autorisierten Datenstand. Auch nach einem
    // späteren GET erhalten bereits gepufferte Buchungen keine neue Kennung.
    if (!datenstandErfasst && methode === "GET" && antwort.status === "OK" &&
        !["BELEGT", "IN_BEARBEITUNG"].includes(antwort.vorgang?.status)) {
      datenstandErfasst = true;
      if (typeof antwort.datenstand === "string" && antwort.datenstand) {
        datenstand = antwort.datenstand;
      }
    }
    if ((antwort.code === "DATENSTAND_VERALTET" || antwort.meldung?.startsWith("DATENSTAND_VERALTET:")) &&
        !veraltetGemeldet) {
      veraltetGemeldet = true;
      window.dispatchEvent(new CustomEvent("lerntrainer-datenstand-veraltet", {
        detail: antwort.meldung
      }));
    }
  }

  // Auch eine leere Kennung aus der Übergangsphase bleibt am Auftrag gebunden.
  window.lerntrainerBuchungsstand = () => datenstand || "";

  // Nur fachliche Felder übernehmen. Weder Anfrageparameter noch Zugangsdaten speichern.
  const felder = {
    antwort: ["trainingsId", "aufgabenId", "trainingstag", "datum", "modus", "fach", "rechenart",
      "aufgabe", "soll", "sollRest", "antwort", "rest", "versuch", "zeit"],
    zeit: ["datum", "sitzungsId", "intervallId", "zeitblockId", "fach", "kategorie",
      "modus", "bereich", "sekunden", "status", "revision"]
  };
  const umgebung = "PROD";
  const gesperrt = new Set();
  const speicherorte = new WeakMap();
  window.lerntrainerQuarantaene = (art, paket, antwort) => {
    const stand = paket[0]?.datenstand;
    if (antwort?.code === "DATENSTAND_VERALTET" || antwort?.meldung?.startsWith("DATENSTAND_VERALTET:")) {
      gesperrt.add(stand);
    }
    if (!paket.length || !gesperrt.has(stand)) return false;
    try {
      for (const e of paket) {
        const quelle = art === "antwort" ? e.daten : e;
        const daten = {};
        for (const name of felder[art]) {
          const wert = quelle[name];
          if (wert !== undefined && wert !== null && typeof wert === "object") throw new Error();
          daten[name] = wert;
        }
        if (!speicherorte.has(e)) {
          const name = "lerntrainer.quarantaene.v1." + konfig.mode + "." + crypto.randomUUID();
          const id = art === "antwort" ? e.id : e.zeitblockId;
          const text = JSON.stringify({ umgebung, art, erfasstAm: new Date().toISOString(),
            id, datenstand: e.datenstand ?? null, daten });
          speicherorte.set(e, { name, text });
        }
        const { name, text } = speicherorte.get(e);
        localStorage.setItem(name, text);
        if (localStorage.getItem(name) !== text) throw new Error();
      }
    } catch {
      const detail = "Lokale Sicherung abgewiesener Buchungen fehlgeschlagen. Seite geöffnet lassen und Speicherplatz prüfen.";
      window.dispatchEvent(new CustomEvent("lerntrainer-datenstand-veraltet", { detail }));
      throw new Error(detail);
    }
    window.dispatchEvent(new CustomEvent("lerntrainer-datenstand-veraltet", {
      detail: "Datenstand veraltet. Buchungen wurden zur Klärung lokal gesichert. Bitte Seite neu laden."
    }));
    return true;
  };

  if (beaconVorher) {
    // Der vorhandene keepalive-Fallback kann einen Datenstand mitsenden.
    navigator.sendBeacon = (ziel, daten) =>
      istApi(new URL(ziel, location.href)) ? false : beaconVorher(ziel, daten);
  }

  window.fetch = async (input, optionen) => {
    const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url, location.href);
    if (!istApi(url)) return fetchVorher(input, optionen);
    const methode = (optionen?.method || input?.method || "GET").toUpperCase();
    if (methode !== "GET" && methode !== "POST") throw new Error("Unzulässige Serveranfrage.");
    let antwort;
    if (methode === "POST" && datenstand) {
      const body = optionen?.body ?? (input instanceof Request ? await input.clone().text() : "");
      const parameter = new URLSearchParams(body);
      if (!parameter.has("datenstand")) parameter.set("datenstand", datenstand);
      antwort = await fetchVorher(input, { ...optionen, body: parameter });
    } else {
      antwort = await fetchVorher(input, optionen);
    }
    if (antwort.ok) {
      try { antwortPruefen(await antwort.clone().json(), methode); } catch { /* Die App prüft die Antwort. */ }
    }
    return antwort;
  };
})();
