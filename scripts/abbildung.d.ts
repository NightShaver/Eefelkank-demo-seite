/**
 * Typen für scripts/abbildung.mjs.
 *
 * Die Abbildung selbst ist bewusst reines JavaScript: sie läuft im Bau-Skript,
 * das ohne TypeScript-Übersetzung direkt mit node startet. Damit sie im
 * Auftritt trotzdem typsicher benutzbar ist, stehen die Signaturen hier.
 */

export type BildAufloesung = (bild: unknown) => Promise<string | undefined>

export function zuGruppe(
  gruppe: Record<string, unknown>,
  bild: BildAufloesung,
): Promise<Record<string, unknown>>

export function zuTermin(
  termin: Record<string, unknown>,
  bild: BildAufloesung,
): Promise<Record<string, unknown>>

export function zuStartseite(
  startseite: Record<string, unknown>,
  bild: BildAufloesung,
): Promise<{
  archivbilder: { src: string; alt: string; spruch: string; quelle: string }[]
  vorstand: { name: string; role: string; initialen: string; foto?: string }[]
}>
