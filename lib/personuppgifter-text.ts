// Rena textfunktioner utan beroenden — testas av scripts/personuppgifter-kontroll.mjs.

/**
 * Brödtexten som sparas i mejlkopian. Med en mejltjänst maskas hemligheten;
 * utan tjänst är utkorgen enda sättet att få fram den, så då sparas den.
 */
export function brodtextForKopia(
  meddelande: { brodtext: string; hemlig?: string },
  harMejltjanst: boolean,
): string {
  const { brodtext, hemlig } = meddelande;
  return harMejltjanst && hemlig
    ? brodtext.replaceAll(hemlig, "[dold]")
    : brodtext;
}

/** Nämns adressen i texten? «anna@x.se» ska inte träffa «joanna@x.se». */
export function namnerEpost(text: string, epost: string): boolean {
  const sokt = epost.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(
    `(?<![a-z0-9._%+-])${sokt}(?!\\.?[a-z0-9-])`,
    "i",
  ).test(text);
}

/** Byter ut en persons namn, e-post och telefon i fritext. */
export function rensaFritext(
  text: string,
  uppgifter: string[],
  ersattning: string,
): string {
  return uppgifter
    .map((u) => u.trim())
    .filter((u) => u.length >= 3)
    .reduce((rest, u) => rest.replaceAll(u, ersattning), text);
}
