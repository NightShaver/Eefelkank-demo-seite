/**
 * Inhalte direkt aus dem CMS, für die Vorschau.
 *
 * Der öffentliche Auftritt liest seine Inhalte aus den Dateien unter
 * generated/ - er ist ein statischer Export und soll auch dann stehen, wenn
 * das CMS aus ist. Für die Vorschau taugt das nicht: dort soll der Redakteur
 * sehen, was er gerade schreibt, also der unveröffentlichte Stand.
 *
 * Deshalb dieser zweite Weg. Er wird ausschließlich benutzt, wenn VORSCHAU=1
 * gesetzt ist, und dann auch nur auf dem Server - der Schlüssel erreicht den
 * Browser nie. Die Umrechnung der Daten ist dieselbe wie beim Bauen, sie steht
 * in scripts/abbildung.mjs. Zwei Übersetzungen nebeneinander würden früher
 * oder später auseinanderlaufen, und die Vorschau zeigte dann etwas anderes
 * als die gebaute Seite.
 */
import { zuGruppe, zuStartseite, zuTermin } from "../../../scripts/abbildung.mjs";

import type { Korporalschaft } from "./korporalschaften";
import type { ClubEvent } from "./events";

/** Im Docker-Netz, ohne Umweg über das Internet. */
const CMS = process.env.CMS_URL_INTERN ?? "http://payload:3000";

/** Für Bildadressen, die der Browser auflösen muss. */
const CMS_OEFFENTLICH = process.env.NEXT_PUBLIC_CMS_URL ?? "https://cms.magnaris.de";

const KUNDE = process.env.CMS_KUNDE ?? "eefelkank";

/** Der Vorschau-Schlüssel sieht zusätzlich Entwürfe. */
const SCHLUESSEL = process.env.CMS_VORSCHAU_KEY ?? "";

/** Schaltet den ganzen Weg frei. Ohne diese Variable bleibt der Auftritt statisch. */
export const vorschauAktiv = process.env.VORSCHAU === "1";

/**
 * Bilder werden hier nicht heruntergeladen, sondern direkt vom CMS geladen.
 *
 * Beim Bauen ist das umgekehrt - dort landen sie als Datei im Projekt, weil
 * der fertige Auftritt ohne CMS auskommen muss. Für die Vorschau wäre das nur
 * Wartezeit: sie läuft neben dem Formular und lebt vom schnellen Nachziehen.
 */
const bildAusCms = async (bild: unknown): Promise<string | undefined> => {
  const b = bild as { url?: string } | null | undefined;
  if (!b?.url) return undefined;
  return b.url.startsWith("http") ? b.url : `${CMS_OEFFENTLICH}${b.url}`;
};

const holen = async (sammlung: string, zusatz = ""): Promise<Record<string, unknown>[]> => {
  const adresse =
    `${CMS}/api/${sammlung}?limit=100&depth=2&draft=true` +
    `&where[tenant.slug][equals]=${KUNDE}${zusatz}`;

  const antwort = await fetch(adresse, {
    headers: SCHLUESSEL
      ? { Authorization: `maschinenzugaenge API-Key ${SCHLUESSEL}` }
      : {},
    // Entwürfe ändern sich beim Tippen - zwischenspeichern wäre hier falsch.
    cache: "no-store",
  });

  if (!antwort.ok) {
    throw new Error(`CMS antwortete mit ${antwort.status} auf ${sammlung}`);
  }

  const daten = (await antwort.json()) as { docs?: Record<string, unknown>[] };
  return daten.docs ?? [];
};

/**
 * Unübersetzte Datensätze, wie das CMS sie liefert.
 *
 * Die Live-Vorschau braucht sie: das CMS schickt seine Nachrichten in genau
 * dieser Form, und die Vorschau muss auf demselben Stand aufsetzen, sonst
 * springt die Seite beim ersten Tastendruck.
 */
export const rohAusCms = async (
  sammlung: string,
  zusatz = "",
): Promise<Record<string, unknown>[]> => holen(sammlung, zusatz);

export const gruppenAusCms = async (): Promise<Korporalschaft[]> => {
  const roh = await holen("korporalschaften", "&sort=id");
  return Promise.all(roh.map((g) => zuGruppe(g, bildAusCms))) as Promise<Korporalschaft[]>;
};

export const termineAusCms = async (): Promise<ClubEvent[]> => {
  const roh = await holen("veranstaltungen", "&sort=date");
  return Promise.all(roh.map((t) => zuTermin(t, bildAusCms))) as Promise<ClubEvent[]>;
};

export const startseiteAusCms = async () => {
  const roh = await holen("startseite");
  return roh[0] ? zuStartseite(roh[0], bildAusCms) : null;
};

/**
 * Formulare aus dem CMS.
 *
 * Anders als Gruppen und Termine werden sie nicht uebersetzt: der Aufbau, den
 * der Baukasten liefert, ist genau der, den die Ausgabe braucht. Eine
 * Zwischenschicht waere hier nur eine weitere Stelle, die auseinanderlaufen
 * kann, sobald im CMS ein Feldtyp dazukommt.
 *
 * Gibt null zurueck, wenn das CMS nicht antwortet - dann bleibt es bei den
 * eingecheckten Formularen, statt dass die Seite mit einem Fehler abbricht.
 */
export const holeFormulare = async () => {
  try {
    return (await holen("forms", "&sort=slug")) as unknown as {
      fields: unknown[];
      id: number | string;
      slug: string;
      title: string;
    }[];
  } catch {
    return null;
  }
};
