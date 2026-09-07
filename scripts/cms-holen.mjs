/**
 * Holt die Inhalte aus dem CMS und legt sie als Dateien im Projekt ab.
 *
 * Läuft vor jedem Bau. Danach ist die Seite vollständig eigenständig: alle
 * Texte liegen als JSON unter src/lib/data/generated, alle Bilder als Datei
 * unter public/bilder/cms. Der fertige Auftritt braucht das CMS nicht mehr -
 * er lädt kein Bild und keinen Text von dort nach.
 *
 * Das ist Absicht. Der Auftritt liegt als statischer Export auf GitHub Pages
 * und soll auch dann stehen, wenn der CMS-Server aus ist.
 *
 * Aufruf:
 *   npm run cms:holen
 *
 * Ohne CMS_API_KEY bricht das Skript nicht ab, sondern lässt die vorhandenen
 * Dateien stehen. So lässt sich das Projekt auch ohne Zugangsdaten bauen,
 * etwa für einen schnellen Test am Layout.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { zuGruppe, zuStartseite, zuTermin } from "./abbildung.mjs";

const wurzel = join(dirname(fileURLToPath(import.meta.url)), "..");

/** .env.local einlesen, ohne eine zusätzliche Abhängigkeit dafür zu brauchen. */
function umgebungLaden() {
  const datei = join(wurzel, ".env.local");
  if (!existsSync(datei)) return;
  for (const zeile of readFileSync(datei, "utf8").split("\n")) {
    const treffer = zeile.match(/^([A-Z_]+)=(.*)$/);
    if (treffer && !process.env[treffer[1]]) process.env[treffer[1]] = treffer[2].trim();
  }
}

umgebungLaden();

const CMS = process.env.CMS_URL ?? "https://cms.magnaris.de";
const KUNDE = process.env.CMS_KUNDE ?? "eefelkank";
const SCHLUESSEL = process.env.CMS_API_KEY;

const ZIEL_DATEN = join(wurzel, "src", "lib", "data", "generated");
const ZIEL_BILDER = join(wurzel, "public", "bilder", "cms");

if (!SCHLUESSEL) {
  console.log("CMS_API_KEY fehlt - vorhandene Inhalte bleiben unverändert.");
  process.exit(0);
}

mkdirSync(ZIEL_DATEN, { recursive: true });
mkdirSync(ZIEL_BILDER, { recursive: true });

/**
 * Eine Sammlung vollstaendig abrufen.
 *
 * Blaettert durch alle Seiten. Eine feste Obergrenze waere gefaehrlich: haette
 * der Verein mehr Eintraege als die Grenze, fehlten die restlichen
 * stillschweigend - ohne Fehlermeldung, und niemand bemerkte es bis zum Blick
 * auf die fertige Seite.
 */
async function holen(sammlung, zusatz = "") {
  const proSeite = 100;
  const alle = [];
  let seite = 1;

  for (;;) {
    const adresse =
      `${CMS}/api/${sammlung}?limit=${proSeite}&page=${seite}&depth=2` +
      `&where[tenant.slug][equals]=${KUNDE}${zusatz}`;

    const antwort = await fetch(adresse, {
      headers: { Authorization: `maschinenzugaenge API-Key ${SCHLUESSEL}` },
    });

    if (!antwort.ok) {
      throw new Error(`CMS antwortete mit ${antwort.status} auf ${sammlung}`);
    }

    const daten = await antwort.json();
    alle.push(...(daten.docs ?? []));

    if (!daten.hasNextPage) return alle;
    seite += 1;

    // Reissleine gegen eine endlose Schleife, falls die Blaetter-Information
    // einmal falsch zurueckkommt.
    if (seite > 100) {
      throw new Error(`Zu viele Seiten bei ${sammlung} - Abruf abgebrochen`);
    }
  }
}

/**
 * Lädt ein Bild herunter und gibt den Pfad zurück, unter dem es auf der
 * fertigen Seite liegt. Bereits vorhandene Dateien werden übersprungen.
 */
const heruntergeladen = new Map();

async function bildHolen(bild) {
  if (!bild || typeof bild !== "object" || !bild.url) return undefined;
  if (heruntergeladen.has(bild.url)) return heruntergeladen.get(bild.url);

  const dateiname = String(bild.filename ?? bild.url.split("/").pop()).replace(/[^\w.-]/g, "_");
  const ziel = join(ZIEL_BILDER, dateiname);
  const webpfad = `/bilder/cms/${dateiname}`;

  if (!existsSync(ziel)) {
    const adresse = bild.url.startsWith("http") ? bild.url : `${CMS}${bild.url}`;
    const antwort = await fetch(adresse, {
      headers: { Authorization: `maschinenzugaenge API-Key ${SCHLUESSEL}` },
    });
    if (!antwort.ok) {
      throw new Error(`Bild ${dateiname} kam mit ${antwort.status} zurück`);
    }
    writeFileSync(ziel, Buffer.from(await antwort.arrayBuffer()));
  }

  heruntergeladen.set(bild.url, webpfad);
  return webpfad;
}

/**
 * Gesammelte Ergebnisse. Auf die Platte kommen sie erst, wenn alles geladen
 * ist.
 *
 * Der Grund: bricht der Abruf mittendrin ab, laege sonst ein halb ersetzter
 * Stand im Projekt - neue Gruppen, alte Termine. Lieber gar nichts anfassen
 * und mit dem eingecheckten Stand bauen.
 */
const auszuschreiben = new Map();

function schreiben(name, inhalt) {
  auszuschreiben.set(name, inhalt);
}

function allesSchreiben() {
  for (const [name, inhalt] of auszuschreiben) {
    const inhaltAlsText = JSON.stringify(inhalt, null, 2) + "\n";
    writeFileSync(join(ZIEL_DATEN, `${name}.json`), inhaltAlsText, "utf8");
  }
}

try {
  await alleInhalteHolen();
} catch (fehler) {
  console.log(
    `CMS nicht erreichbar (${fehler.message}). ` +
      "Der Auftritt wird mit den eingecheckten Inhalten gebaut.",
  );
  process.exit(0);
}

allesSchreiben();

async function alleInhalteHolen() {
  // -------------------------------------------------------------------------
  // Gruppenseiten
  // -------------------------------------------------------------------------
  const gruppenRoh = await holen("korporalschaften", "&sort=id");
  const gruppen = [];
  for (const g of gruppenRoh) {
    gruppen.push(await zuGruppe(g, bildHolen));
  }
  schreiben("korporalschaften", gruppen);

  // -------------------------------------------------------------------------
  // Sessionsprogramm
  // -------------------------------------------------------------------------
  const termineRoh = await holen("veranstaltungen", "&sort=date");
  const termine = [];
  for (const t of termineRoh) {
    termine.push(await zuTermin(t, bildHolen));
  }
  schreiben("events", termine);

  // -------------------------------------------------------------------------
  // Startseite: Archivbilder und Vorstand
  // -------------------------------------------------------------------------
  const startseiten = await holen("startseite");
  const startseite = startseiten[0];
  if (startseite) {
    schreiben("startseite", await zuStartseite(startseite, bildHolen));
  }

  // -------------------------------------------------------------------------
  // Formulare
  //
  // Ohne Bilder und ohne Uebersetzung: was der Baukasten liefert, wird
  // unveraendert abgelegt. Die Ausgabe auf der Seite arbeitet direkt damit.
  // -------------------------------------------------------------------------
  const formulare = await holen("forms", "&sort=slug");
  schreiben(
    "formulare",
    formulare.map((f) => ({
      confirmationMessage: f.confirmationMessage,
      confirmationType: f.confirmationType,
      fields: f.fields ?? [],
      id: f.id,
      redirect: f.redirect,
      slug: f.slug,
      submitButtonLabel: f.submitButtonLabel,
      title: f.title,
    })),
  );

  console.log(
    `CMS eingelesen: ${gruppen.length} Gruppen, ${termine.length} Termine, ` +
      `${formulare.length} Formulare, ${heruntergeladen.size} Bilder.`,
  );
}
