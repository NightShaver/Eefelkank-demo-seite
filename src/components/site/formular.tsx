"use client";

import { useRef, useState } from "react";

import { alsAbsaetze, type Formular, type FormularFeld } from "@/lib/data/formulare";

/**
 * Ein im CMS gebautes Formular, ausgefüllt und abgeschickt.
 *
 * Abgeschickt wird direkt aus dem Browser ans CMS, nicht über diese Seite.
 * Das ist der einzige Weg, der auch im fertigen Auftritt funktioniert: der
 * liegt als statischer Export auf GitHub Pages, dort läuft kein Server, der
 * etwas entgegennehmen könnte.
 *
 * Damit der Browser das darf, muss die Adresse dieser Seite im CMS unter
 * "cors" stehen - siehe payload.config.ts. Fehlt sie, blockt der Browser die
 * Anfrage wortlos, und der Besucher sieht nur, dass nichts passiert.
 */

const CMS = process.env.NEXT_PUBLIC_CMS_URL ?? "https://cms.magnaris.de";

type Zustand = "bereit" | "fehler" | "fertig" | "sendet";

const feldRahmen =
  "w-full rounded-lg border border-tinte/15 bg-creme px-4 py-3 text-tinte outline-none transition focus:border-rot focus:ring-2 focus:ring-rot/20";

export function FormularAnsicht({ formular }: { formular: Formular }) {
  const [zustand, setZustand] = useState<Zustand>("bereit");
  const [meldung, setMeldung] = useState("");
  const geoeffnet = useRef(Date.now());

  const bestaetigung = alsAbsaetze(formular.confirmationMessage);

  const absenden = async (ereignis: React.FormEvent<HTMLFormElement>) => {
    ereignis.preventDefault();
    if (zustand === "sendet") return;

    const daten = new FormData(ereignis.currentTarget);

    /**
     * Zwei stille Sperren gegen automatisch ausgefüllte Formulare.
     *
     * Das versteckte Feld sieht kein Mensch, aber jedes Skript, das ein
     * Formular blind ausfüllt. Und wer in unter drei Sekunden fertig ist, hat
     * nicht gelesen, was er absendet. Beide Fälle werden freundlich behandelt:
     * es passiert scheinbar dasselbe wie sonst, nur kommt nichts an.
     */
    const koeder = String(daten.get("website") ?? "");
    const zuSchnell = Date.now() - geoeffnet.current < 3000;
    if (koeder || zuSchnell) {
      setZustand("fertig");
      return;
    }

    const antworten = formular.fields
      .filter((feld) => feld.blockType !== "message" && feld.name)
      .map((feld) => ({
        field: feld.name,
        value:
          feld.blockType === "checkbox"
            ? daten.get(feld.name) === "on"
            : String(daten.get(feld.name) ?? ""),
      }));

    setZustand("sendet");
    setMeldung("");

    try {
      const antwort = await fetch(`${CMS}/api/form-submissions`, {
        body: JSON.stringify({ form: formular.id, submissionData: antworten }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      if (!antwort.ok) {
        const inhalt = (await antwort.json().catch(() => null)) as
          | { errors?: { message?: string }[] }
          | null;
        setMeldung(
          inhalt?.errors?.[0]?.message ??
            "Das hat gerade nicht geklappt. Bitte später noch einmal versuchen.",
        );
        setZustand("fehler");
        return;
      }

      if (formular.confirmationType === "redirect" && formular.redirect?.url) {
        window.location.href = formular.redirect.url;
        return;
      }

      setZustand("fertig");
    } catch {
      setMeldung(
        "Keine Verbindung. Bitte die Internetverbindung prüfen und es noch einmal versuchen.",
      );
      setZustand("fehler");
    }
  };

  if (zustand === "fertig") {
    return (
      <div className="rounded-2xl border border-tinte/10 bg-creme p-8 text-tinte">
        <p className="font-display text-2xl font-bold">Danke, angekommen.</p>
        {bestaetigung.length > 0 ? (
          bestaetigung.map((absatz, nummer) => (
            <p className="mt-3 text-tinte-2" key={nummer}>
              {absatz}
            </p>
          ))
        ) : (
          <p className="mt-3 text-tinte-2">Wir melden uns, sobald wir es gelesen haben.</p>
        )}
      </div>
    );
  }

  return (
    <form className="space-y-6" noValidate={false} onSubmit={absenden}>
      {formular.fields.map((feld, nummer) => (
        <Feld feld={feld} key={`${feld.name}-${nummer}`} />
      ))}

      {/* Der Köder. Für Menschen unsichtbar, für Skripte verlockend. */}
      <div aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input autoComplete="off" name="website" tabIndex={-1} type="text" />
        </label>
      </div>

      {zustand === "fehler" ? (
        <p className="rounded-lg bg-rot/10 px-4 py-3 text-rot" role="alert">
          {meldung}
        </p>
      ) : null}

      <button
        className="rounded-full bg-rot px-8 py-3 font-semibold text-creme transition hover:bg-pflaume disabled:opacity-60"
        disabled={zustand === "sendet"}
        type="submit"
      >
        {zustand === "sendet" ? "Wird gesendet …" : (formular.submitButtonLabel ?? "Absenden")}
      </button>
    </form>
  );
}

function Feld({ feld }: { feld: FormularFeld }) {
  const breite = feld.width && feld.width < 100 ? { width: `${feld.width}%` } : undefined;

  if (feld.blockType === "message") {
    return (
      <div className="text-tinte-2" style={breite}>
        {alsAbsaetze(feld.message).map((absatz, nummer) => (
          <p className="mt-2 first:mt-0" key={nummer}>
            {absatz}
          </p>
        ))}
      </div>
    );
  }

  if (feld.blockType === "checkbox") {
    return (
      <label className="flex items-start gap-3 text-tinte" style={breite}>
        <input
          className="mt-1 h-5 w-5 rounded border-tinte/30 accent-rot"
          defaultChecked={Boolean(feld.defaultValue)}
          name={feld.name}
          required={feld.required}
          type="checkbox"
        />
        <span>
          {feld.label ?? feld.name}
          {feld.required ? <span className="text-rot"> *</span> : null}
        </span>
      </label>
    );
  }

  return (
    <div style={breite}>
      <label className="block font-semibold text-tinte" htmlFor={feld.name}>
        {feld.label ?? feld.name}
        {feld.required ? <span className="text-rot"> *</span> : null}
      </label>

      <div className="mt-2">
        {feld.blockType === "textarea" ? (
          <textarea
            className={feldRahmen}
            defaultValue={String(feld.defaultValue ?? "")}
            id={feld.name}
            name={feld.name}
            placeholder={feld.placeholder}
            required={feld.required}
            rows={6}
          />
        ) : feld.blockType === "select" ? (
          <select
            className={feldRahmen}
            defaultValue={String(feld.defaultValue ?? "")}
            id={feld.name}
            name={feld.name}
            required={feld.required}
          >
            <option value="">Bitte auswählen</option>
            {(feld.options ?? []).map((eintrag) => (
              <option key={eintrag.value} value={eintrag.value}>
                {eintrag.label}
              </option>
            ))}
          </select>
        ) : (
          <input
            className={feldRahmen}
            defaultValue={String(feld.defaultValue ?? "")}
            id={feld.name}
            name={feld.name}
            placeholder={feld.placeholder}
            required={feld.required}
            type={
              feld.blockType === "email" ? "email" : feld.blockType === "number" ? "number" : "text"
            }
          />
        )}
      </div>
    </div>
  );
}
