/**
 * Sessionskalender.
 *
 * Die Termine kommen aus dem CMS, siehe scripts/cms-holen.mjs. Diese Datei
 * beschreibt nur noch ihre Form und stellt die Helfer bereit.
 */

import daten from "./generated/events.json";


export type EventCategory =
  | "Sitzung"
  | "Familie"
  | "Umzug"
  | "Versammlung"
  | "Brauchtum";

/**
 * Angaben für Suchmaschinen und geteilte Links, gepflegt im CMS unter "SEO".
 * Alles freiwillig - ohne Eintrag nimmt die Seite ihre eigenen Werte.
 */
export type MetaAngaben = {
  titel?: string;
  beschreibung?: string;
  bild?: string;
};

export type ClubEvent = {
  id: string;
  title: string;
  /** ISO-Datum inkl. Uhrzeit, Zeitzone Europe/Berlin */
  date: string;
  /** Anzeige-Uhrzeit, weil im Karneval "19:11 Uhr" Teil der Marke ist */
  time: string;
  venue: string;
  category: EventCategory;
  description: string;
  /** Bild aus dem Vereinsarchiv, /public/bilder */
  image: string;
  soldOut?: boolean;
  highlight?: boolean;
  /** Kasten "Gut zu wissen" auf der Detailseite. Leer = kein Kasten. */
  hinweise?: string[];
  /** Siehe MetaAngaben. */
  meta?: MetaAngaben;
};

export const events = daten as ClubEvent[];

export const eventCategories = [
  "Alle",
  "Sitzung",
  "Familie",
  "Brauchtum",
] as const;

/** Naechster Termin ab `now`, faellt auf den ersten Termin zurueck. */
export function nextEvent(now: Date = new Date()): ClubEvent {
  return (
    events.find((e) => new Date(e.date).getTime() > now.getTime()) ?? events[0]
  );
}

/** Einzelnen Termin über seine Kennung holen. */
export function getEvent(id: string) {
  return events.find((e) => e.id === id);
}

/**
 * Dieselben Termine, im Vorschaubetrieb aus dem CMS. Siehe die Erläuterung in
 * korporalschaften.ts - ohne VORSCHAU=1 ändert sich nichts.
 */
export async function ladeEvents(): Promise<ClubEvent[]> {
  if (process.env.VORSCHAU !== "1") return events;
  const { termineAusCms } = await import("./vorschau-quelle");
  return termineAusCms();
}

/** Unübersetzter Datensatz für die Live-Vorschau, sonst null. */
export async function ladeEventRoh(id: string): Promise<Record<string, unknown> | null> {
  if (process.env.VORSCHAU !== "1") return null;
  const { rohAusCms } = await import("./vorschau-quelle");
  const alle = await rohAusCms("veranstaltungen", "&sort=date");
  return alle.find((d) => d.slug === id) ?? null;
}

export async function ladeEvent(id: string): Promise<ClubEvent | undefined> {
  if (process.env.VORSCHAU !== "1") return getEvent(id);
  const alle = await ladeEvents();
  return alle.find((e) => e.id === id);
}
