"use client";

import { useEffect, useState } from "react";
import { useLivePreview } from "@payloadcms/live-preview-react";

import { zuGruppe } from "../../../scripts/abbildung.mjs";
import type { Korporalschaft } from "@/lib/data/korporalschaften";

import { KorpsAnsicht } from "./korps-ansicht";

/**
 * Live-Vorschau einer Gruppenseite. Siehe termin-vorschau.tsx - dieselbe
 * Mechanik, dieselben Gründe.
 */

const CMS_OEFFENTLICH =
  process.env.NEXT_PUBLIC_CMS_URL ?? "https://cms.magnaris.de";

const bildAusCms = async (bild: unknown): Promise<string | undefined> => {
  const b = bild as { url?: string } | null | undefined;
  if (!b || typeof b !== "object" || !b.url) return undefined;
  return b.url.startsWith("http") ? b.url : `${CMS_OEFFENTLICH}${b.url}`;
};

export function KorpsVorschau({
  initial,
  initialRoh,
  prev,
  next,
}: {
  initial: Korporalschaft;
  initialRoh: Record<string, unknown>;
  prev: Korporalschaft;
  next: Korporalschaft;
}) {
  const { data } = useLivePreview<Record<string, unknown>>({
    initialData: initialRoh,
    serverURL: CMS_OEFFENTLICH,
    depth: 2,
  });

  const [korps, setKorps] = useState<Korporalschaft>(initial);

  useEffect(() => {
    let aktiv = true;

    void (async () => {
      const neu = (await zuGruppe(data, bildAusCms)) as Korporalschaft;
      if (!aktiv) return;

      setKorps((vorher) => ({
        ...neu,
        /**
         * Im Formularstand stehen Bilder teils nur als Kennung. Solange daraus
         * keine Adresse wird, bleibt das bisherige Bild stehen - sonst
         * verschwänden Galerie und Titelbild, sobald jemand einen Text
         * antippt.
         */
        gallery: neu.gallery.length > 0 ? neu.gallery : vorher.gallery,
        training: {
          ...neu.training,
          bild: neu.training.bild ?? vorher.training.bild,
        },
        video: neu.video
          ? { ...neu.video, vorschau: neu.video.vorschau ?? vorher.video?.vorschau }
          : vorher.video,
      }));
    })();

    return () => {
      aktiv = false;
    };
  }, [data]);

  return <KorpsAnsicht korps={korps} prev={prev} next={next} />;
}
