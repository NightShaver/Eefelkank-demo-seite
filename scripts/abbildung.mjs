/**
 * Abbildung der CMS-Datensätze auf die Form, mit der der Auftritt arbeitet.
 *
 * Diese Datei ist die einzige Stelle, an der diese Übersetzung steht, und sie
 * wird von zwei Seiten benutzt:
 *
 *   scripts/cms-holen.mjs   vor dem statischen Bau, mit heruntergeladenen Bildern
 *   src/lib/data/vorschau-quelle.ts   in der Vorschau, mit Bildern direkt aus dem CMS
 *
 * Der Unterschied steckt allein im Umgang mit Bildern, deshalb kommt die
 * Auflösung als Funktion herein. Alles andere ist für beide Wege gleich - und
 * muss es auch sein: sähe die Vorschau anders aus als das gebaute Ergebnis,
 * wäre sie wertlos.
 *
 * @typedef {(bild: unknown) => Promise<string | undefined>} BildAufloesung
 */

/**
 * Suchmaschinen-Angaben eines Eintrags.
 *
 * Die Felder kommen aus dem SEO-Modul im CMS und sind alle freiwillig. Leere
 * Felder fallen weg, damit die Seite auf ihre eigenen Vorgaben zurückfallen
 * kann - ein leerer Meta-Titel wäre schlechter als gar keiner.
 *
 * @param {Record<string, any>} eintrag
 * @param {BildAufloesung} bild
 */
async function zuMeta(eintrag, bild) {
  const meta = eintrag?.meta;
  if (!meta) return undefined;

  const titel = typeof meta.title === "string" ? meta.title.trim() : "";
  const beschreibung = typeof meta.description === "string" ? meta.description.trim() : "";
  const bildAdresse = await bild(meta.image);

  if (!titel && !beschreibung && !bildAdresse) return undefined;

  return {
    ...(titel ? { titel } : {}),
    ...(beschreibung ? { beschreibung } : {}),
    ...(bildAdresse ? { bild: bildAdresse } : {}),
  };
}

/**
 * Eine Gruppenseite.
 *
 * @param {Record<string, any>} g Datensatz aus der Sammlung "korporalschaften"
 * @param {BildAufloesung} bild
 */
export async function zuGruppe(g, bild) {
  const galerie = [];
  for (const [i, eintrag] of (g.gallery ?? []).entries()) {
    const src = await bild(eintrag.bild);
    if (src) {
      galerie.push({
        id: `${g.slug}-${i + 1}`,
        caption: eintrag.caption,
        span: eintrag.span,
        src,
      });
    }
  }

  const video = g.video?.youtube
    ? {
        youtube: g.video.youtube,
        titel: g.video.titel ?? "",
        vorschau: await bild(g.video.vorschau),
      }
    : undefined;

  return {
    slug: g.slug,
    number: g.number ?? undefined,
    name: g.name,
    shortName: g.shortName,
    kind: g.kind,
    founded: g.founded ?? 0,
    members: g.members ?? 0,
    motto: g.motto ?? "",
    farbe: g.farbe ?? "#d5122a",
    farbeText: g.farbeText ?? "#fbf5ea",
    lead: g.lead ?? "",
    story: (g.story ?? []).map((s) => s.text),
    facts: (g.facts ?? []).map((f) => ({ label: f.label, value: f.value })),
    people: (g.people ?? []).map((p) => ({ name: p.name, role: p.role })),
    training: {
      day: g.training?.day ?? "",
      time: g.training?.time ?? "",
      place: g.training?.place ?? "",
      note: g.training?.note ?? undefined,
      bild: await bild(g.training?.bild),
    },
    // Das CMS liefert einen vollen Zeitstempel, die Seite erwartet JJJJ-MM-TT.
    agenda: (g.agenda ?? []).map((a) => ({
      title: a.title,
      date: String(a.date ?? "").slice(0, 10),
      time: a.time,
      place: a.place,
      kind: a.kind,
    })),
    gallery: galerie,
    video,
    verified: true,
    meta: await zuMeta(g, bild),
  };
}

/**
 * Ein Termin des Sessionsprogramms.
 *
 * @param {Record<string, any>} t Datensatz aus der Sammlung "veranstaltungen"
 * @param {BildAufloesung} bild
 */
export async function zuTermin(t, bild) {
  return {
    id: t.slug,
    title: t.title,
    date: t.date,
    time: t.time,
    venue: t.venue,
    category: t.category,
    description: t.description,
    image: (await bild(t.image)) ?? "",
    soldOut: t.soldOut || undefined,
    highlight: t.highlight || undefined,
    hinweise: (t.hinweise ?? []).map((h) => h.text),
    meta: await zuMeta(t, bild),
  };
}

/**
 * Archivbilder und Vorstand der Startseite.
 *
 * @param {Record<string, any>} startseite Datensatz aus der Sammlung "startseite"
 * @param {BildAufloesung} bild
 */
export async function zuStartseite(startseite, bild) {
  const archivbilder = [];
  for (const b of startseite.archivbilder ?? []) {
    const src = await bild(b.bild);
    if (src) {
      archivbilder.push({
        src,
        alt: b.bild?.alt ?? b.spruch,
        spruch: b.spruch,
        quelle: b.quelle,
      });
    }
  }

  const vorstand = [];
  for (const p of startseite.vorstand ?? []) {
    vorstand.push({
      name: p.name,
      role: p.role,
      // Initialen ergeben sich aus dem Namen, damit sie nie zum Namen
      // widersprüchlich werden.
      initialen: p.name
        .split(/\s+/)
        .filter(Boolean)
        .map((teil) => teil[0]?.toUpperCase() ?? "")
        .join("")
        .slice(0, 2),
      foto: await bild(p.foto),
    });
  }

  return { archivbilder, vorstand };
}
