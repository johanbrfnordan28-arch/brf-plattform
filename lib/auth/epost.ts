export function normaliseraEpost(epost: string): string {
  return epost.trim().toLowerCase();
}

/** Fritext till ämnesrad och hälsning: en rad, begränsad längd. */
export function enRad(text: unknown, max = 80): string {
  return typeof text === "string"
    ? text.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").trim().slice(0, max)
    : "";
}

/** En enda adress — inga listor eller visningsnamn. */
export function arGiltigEpost(epost: string): boolean {
  const e = normaliseraEpost(epost);
  // Enkel praktisk kontroll — räcker för formulärvalidering
  // Längden först: mönstret är kvadratiskt på lång indata.
  return e.length <= 254 && /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(e);
}
