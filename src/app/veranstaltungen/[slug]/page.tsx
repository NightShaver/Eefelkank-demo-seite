import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { events, getEvent, ladeEvent, ladeEventRoh, ladeEvents } from "@/lib/data/events";
import { TerminAnsicht } from "@/components/site/termin-ansicht";
import { TerminVorschau } from "@/components/site/termin-vorschau";
import { formatDate } from "@/lib/utils";

type Params = { slug: string };

export function generateStaticParams(): Params[] {
  return events.map((e) => ({ slug: e.id }));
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
  const event = await ladeEvent(slug);
  if (!event) return { title: "Nicht gefunden" };

  /**
   * Was im CMS unter "SEO" steht, hat Vorrang. Ist dort nichts eingetragen -
   * der Normalfall - bleibt es bei Titel und Beschreibung des Termins.
   */
  const titel = event.meta?.titel ?? event.title;
  const beschreibung = event.meta?.beschreibung ?? event.description;
  const bild = event.meta?.bild ?? event.image;

  return {
    title: titel,
    description: beschreibung,
    openGraph: {
      title: event.meta?.titel ?? `${event.title} · ${formatDate(event.date)}`,
      description: beschreibung,
      images: [bild],
    },
  };
}

export default async function VeranstaltungPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;

  // Im Vorschaubetrieb kommen die Termine aus dem CMS und enthalten Entwürfe.
  const alle = await ladeEvents();
  const event = await ladeEvent(slug);
  if (!event) notFound();

  const weitere = alle.filter((e) => e.id !== event.id).slice(0, 3);

  /**
   * Zwei Wege durch dieselbe Darstellung:
   *
   * Öffentlich rendert der Server einmal und liefert fertiges HTML - kein
   * zusätzliches JavaScript für Besucher.
   *
   * In der Vorschau übernimmt eine Hülle im Browser, die auf die Nachrichten
   * des CMS hört und bei jeder Eingabe neu zeichnet. Der Datensatz geht dabei
   * zusätzlich unübersetzt mit, weil das CMS seine Nachrichten in genau dieser
   * Form schickt.
   */
  if (process.env.VORSCHAU === "1") {
    const roh = await ladeEventRoh(slug);
    if (roh) {
      return <TerminVorschau initial={event} initialRoh={roh} weitere={weitere} />;
    }
  }

  return <TerminAnsicht event={event} weitere={weitere} />;
}
