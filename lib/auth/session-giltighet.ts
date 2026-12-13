/** Får en signerad session fortfarande användas, givet kontot just nu? */
export function arSessionGiltig(
  session: { typ: string; sessionVersion: number },
  konto: { aktiv: boolean; typ: string; sessionVersion: number } | null,
): boolean {
  if (!konto || !konto.aktiv) return false;
  if (konto.sessionVersion !== session.sessionVersion) return false;
  return session.typ !== "PLATTFORM" || konto.typ === "PLATTFORM";
}
