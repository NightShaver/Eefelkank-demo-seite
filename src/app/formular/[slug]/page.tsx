import type { Metadata } from "next";

import { notFound } from "next/navigation";

import { FormularAnsicht } from "@/components/site/formular";
import { PageHeader } from "@/components/site/page-header";
import { ladeFormular, ladeFormulare } from "@/lib/data/formulare";

/**
 * Eine Seite je Formular, unter /formular/<kürzel>/.
 *
 * Bewusst eigene Adressen statt eines festen Kontaktformulars: welche
 * Formulare es gibt, entscheidet der Verein im CMS - heute eine
 * Kartenbestellung, im Sommer eine Anmeldung fürs Sommerfest. Eine feste
 * Seite dafür müssten jedes Mal wir bauen.
 */

type Params = { slug: string };

/**
 * Nur die Formulare, die es wirklich gibt - und keine anderen.
 *
 * dynamicParams = false ist hier kein Detail: ohne die Zeile versucht Next,
 * eine unbekannte Adresse zur Laufzeit zu erzeugen, stoesst dabei auf den
 * Abruf beim CMS und bricht mit einem Serverfehler ab, statt schlicht "nicht
 * gefunden" zu sagen. Mit ihr ist jede Adresse ausserhalb dieser Liste eine
 * saubere 404.
 */
export const dynamicParams = false;

/**
 * Platzhalter, wenn es (noch) kein Formular gibt.
 *
 * Der statische Export verlangt zu jeder dynamischen Route mindestens eine
 * erzeugte Seite - kommt eine leere Liste zurueck, bricht der Bau ab:
 * "returned an empty array from generateStaticParams()". Das passiert genau
 * dann, wenn ein Kunde noch kein Formular gebaut hat, also im Normalfall.
 *
 * Die Platzhalterseite rendert schlicht "nicht gefunden" - dieselbe Antwort,
 * die auch jede andere unbekannte Adresse bekommt.
 */
const PLATZHALTER = "kein-formular";

export async function generateStaticParams(): Promise<Params[]> {
  const alle = await ladeFormulare();
  if (alle.length === 0) return [{ slug: PLATZHALTER }];
  return alle.map((eintrag) => ({ slug: eintrag.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const formular = await ladeFormular(slug);

  if (!formular) return { title: "Nicht gefunden" };

  return {
    description: `${formular.title} der KG Eefelkank Eschweiler-Hastenrath.`,
    title: formular.title,
    /**
     * Formulare gehören nicht in die Suchmaschine. Sie sind für den gedacht,
     * der den Link bekommt - nicht für jemanden, der zufällig eine
     * Kartenbestellung von vorletzter Session findet.
     */
    robots: { follow: true, index: false },
  };
}

export default async function FormularSeite({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const formular = await ladeFormular(slug);

  if (!formular) notFound();

  return (
    <>
      <PageHeader
        eyebrow="Formular"
        lead="Ausfüllen, abschicken, fertig. Wir melden uns."
        titel={formular.title}
        ton="pflaume"
      />

      <section className="bg-creme pb-20 pt-12 sm:pb-24">
        <div className="mx-auto max-w-2xl px-4 sm:px-6">
          <FormularAnsicht formular={formular} />
        </div>
      </section>
    </>
  );
}
