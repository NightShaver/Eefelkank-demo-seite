import roh from "./generated/formulare.json";

import { holeFormulare, vorschauAktiv } from "./vorschau-quelle";

/**
 * Formulare, die der Kunde sich im CMS selbst zusammengeklickt hat.
 *
 * Bis hierher lagen sie dort und waren nirgends zu sehen - der Baukasten war
 * eingebaut, die Ausgabe fehlte. Jedes Formular bekommt jetzt eine eigene
 * Adresse (/formular/<kürzel>/), die der Kunde im CMS selbst festlegt und
 * anschließend verlinken, drucken oder in eine Mail schreiben kann.
 *
 * Wie überall auf dieser Seite gilt: gebaut wird aus den eingecheckten Daten,
 * in der Vorschau kommt der Entwurf frisch aus dem CMS.
 */

export type FormularFeld = {
  blockType: string;
  defaultValue?: boolean | number | string;
  label?: string;
  name: string;
  options?: { label: string; value: string }[];
  /** Nur bei blockType "message": Freitext zwischen den Feldern. */
  message?: unknown;
  placeholder?: string;
  required?: boolean;
  /** Breite in Prozent, wie im CMS eingestellt. */
  width?: number;
};

export type Formular = {
  confirmationMessage?: unknown;
  confirmationType?: "message" | "redirect";
  fields: FormularFeld[];
  id: number | string;
  redirect?: { url?: string };
  slug: string;
  submitButtonLabel?: string;
  title: string;
};

export const formulare = roh as unknown as Formular[];

/**
 * Lexical-Inhalte zu einfachen Absätzen machen.
 *
 * Die Bestätigungstexte und Zwischentexte kommen als verschachtelter
 * Editor-Baum. Für die paar Sätze, um die es geht, ist ein vollständiger
 * Renderer übertrieben - gebraucht werden Absätze, und die holt diese
 * Funktion heraus, egal wie tief sie liegen.
 */
export const alsAbsaetze = (inhalt: unknown): string[] => {
  const absaetze: string[] = [];

  const durchgehen = (knoten: unknown, sammeln: string[]) => {
    if (!knoten || typeof knoten !== "object") return;
    const k = knoten as { children?: unknown[]; text?: string; type?: string };

    if (k.type === "paragraph" || k.type === "heading") {
      const teile: string[] = [];
      for (const kind of k.children ?? []) durchgehen(kind, teile);
      const zeile = teile.join("").trim();
      if (zeile) absaetze.push(zeile);
      return;
    }

    if (typeof k.text === "string") {
      sammeln.push(k.text);
      return;
    }

    for (const kind of k.children ?? []) durchgehen(kind, sammeln);
  };

  const wurzel = (inhalt as { root?: unknown } | null | undefined)?.root ?? inhalt;
  durchgehen(wurzel, []);
  return absaetze;
};

export const ladeFormulare = async (): Promise<Formular[]> => {
  if (!vorschauAktiv) return formulare;
  const ausCms = await holeFormulare();
  // Das CMS liefert die Felder als offene Struktur - der Baukasten kennt mehr
  // Feldarten, als hier gebraucht werden. Geprueft wird beim Ausgeben, nicht
  // hier: unbekannte Feldarten werden schlicht nicht dargestellt.
  return (ausCms as unknown as Formular[] | null) ?? formulare;
};

export const ladeFormular = async (slug: string): Promise<Formular | undefined> => {
  const alle = await ladeFormulare();
  return alle.find((eintrag) => eintrag.slug === slug);
};
