import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getKorporalschaft,
  korporalschaften,
  ladeKorporalschaft,
  ladeKorporalschaftRoh,
  ladeKorporalschaften,
} from "@/lib/data/korporalschaften";
import { KorpsAnsicht } from "@/components/site/korps-ansicht";
import { KorpsVorschau } from "@/components/site/korps-vorschau";

type Params = { slug: string };

export function generateStaticParams(): Params[] {
  return korporalschaften.map((k) => ({ slug: k.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  /**
   * Dieselbe Quelle wie der Seiteninhalt: im gebauten Auftritt die
   * eingecheckten Daten, in der Vorschau der Entwurf aus dem CMS. Vorher stand
   * hier der statische Zugriff - dadurch zeigte die Vorschau zwar den neuen
   * Text, im Seitenkopf aber noch den alten Titel.
   */
  const korps = await ladeKorporalschaft(slug);
  if (!korps) return { title: "Nicht gefunden" };

  // Siehe veranstaltungen/[slug]/page.tsx: CMS-Angaben haben Vorrang.
  const titel = korps.meta?.titel ?? korps.name;
  const beschreibung = korps.meta?.beschreibung ?? korps.lead;
  const bild = korps.meta?.bild ?? korps.gallery[0]?.src;

  return {
    title: titel,
    description: beschreibung,
    openGraph: {
      title: titel,
      description: beschreibung,
      images: bild ? [bild] : undefined,
    },
  };
}

export default async function KorpsDetailPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;

  // Im Vorschaubetrieb kommen die Inhalte aus dem CMS und enthalten Entwürfe.
  const alle = await ladeKorporalschaften();
  const korps = await ladeKorporalschaft(slug);
  if (!korps) notFound();

  const index = alle.findIndex((k) => k.slug === slug);
  const prev = alle[(index - 1 + alle.length) % alle.length];
  const next = alle[(index + 1) % alle.length];

  // Siehe veranstaltungen/[slug]/page.tsx - dieselbe Aufteilung, dieselben Gründe.
  if (process.env.VORSCHAU === "1") {
    const roh = await ladeKorporalschaftRoh(slug);
    if (roh) {
      return <KorpsVorschau initial={korps} initialRoh={roh} prev={prev} next={next} />;
    }
  }

  return <KorpsAnsicht korps={korps} prev={prev} next={next} />;
}
