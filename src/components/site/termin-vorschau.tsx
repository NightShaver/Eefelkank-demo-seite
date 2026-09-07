"use client";

import { useEffect, useState } from "react";
import { useLivePreview } from "@payloadcms/live-preview-react";

import { zuTermin } from "../../../scripts/abbildung.mjs";
import type { ClubEvent } from "@/lib/data/events";

import { TerminAnsicht } from "./termin-ansicht";

/**
 * Live-Vorschau eines Termins.
 *
 * Das CMS schickt bei jeder Eingabe den aktuellen Stand des Formulars an diese
 * Seite - nicht den gespeicherten, sondern den getippten. Deshalb steht hier
 * sofort, was im Formular steht, ohne Speichern und ohne Umweg über den
 * Server.
 *
 * Der Weg davor holte den gespeicherten Entwurf vom Server und hinkte deshalb
 * immer genau eine Änderung hinterher: automatisch gespeichert wird erst
 * anderthalb Sekunden nach der letzten Eingabe. Für eine Vorschau, nach der
 * jemand entscheidet, ob er veröffentlicht, ist das der falsche Kompromiss.
 *
 * Umgerechnet wird mit derselben Funktion wie beim Bauen der Seite
 * (scripts/abbildung.mjs), damit Vorschau und fertiger Auftritt nicht
 * auseinanderlaufen können.
 */

const CMS_OEFFENTLICH =
  process.env.NEXT_PUBLIC_CMS_URL ?? "https://cms.magnaris.de";

/**
 * Bilder im Formularstand sind teils nur Kennungen, ohne Adresse - das
 * Formular kennt die Datei, nicht ihren Pfad. Daraus lässt sich kein Bild
 * anzeigen, also fällt die Umrechnung hier auf "nichts" zurück und die
 * aufrufende Stelle behält das bisherige Bild.
 */
const bildAusCms = async (bild: unknown): Promise<string | undefined> => {
  const b = bild as { url?: string } | null | undefined;
  if (!b || typeof b !== "object" || !b.url) return undefined;
  return b.url.startsWith("http") ? b.url : `${CMS_OEFFENTLICH}${b.url}`;
};

export function TerminVorschau({
  initial,
  initialRoh,
  weitere,
}: {
  initial: ClubEvent;
  initialRoh: Record<string, unknown>;
  weitere: ClubEvent[];
}) {
  const { data } = useLivePreview<Record<string, unknown>>({
    initialData: initialRoh,
    serverURL: CMS_OEFFENTLICH,
    depth: 2,
  });

  const [termin, setTermin] = useState<ClubEvent>(initial);

  useEffect(() => {
    let aktiv = true;

    void (async () => {
      const neu = (await zuTermin(data, bildAusCms)) as ClubEvent;
      if (!aktiv) return;

      setTermin((vorher) => ({
        ...neu,
        // Bild nur ersetzen, wenn im neuen Stand wirklich eines steckt.
        image: neu.image || vorher.image,
      }));
    })();

    return () => {
      aktiv = false;
    };
  }, [data]);

  return <TerminAnsicht event={termin} weitere={weitere} />;
}
