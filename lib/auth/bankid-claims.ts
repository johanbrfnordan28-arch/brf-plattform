/** Bara svenskt BankID duger. Okänd metod avvisas. */
export function arSvensktBankId(claims: Record<string, unknown>): boolean {
  return (
    claims.identityscheme === "sebankid" ||
    String(claims.authenticationtype ?? claims.acr ?? "").startsWith(
      "urn:grn:authn:se:bankid",
    )
  );
}

/** Vem som signerat, enligt Iduras verifierade ID-token. Aldrig något från anroparen. */
export function hamtaSigneringsIdentitet(
  claims: Record<string, unknown>,
): { personnummer: string; namn: string } | null {
  if (!arSvensktBankId(claims)) return null;
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const personnummer = text(claims.ssn);
  const namn =
    text(claims.name) ||
    [text(claims.given_name), text(claims.family_name)].filter(Boolean).join(" ");
  return personnummer && namn ? { personnummer, namn } : null;
}
