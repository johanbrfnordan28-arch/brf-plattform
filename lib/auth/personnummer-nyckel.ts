import { createHmac } from "crypto";
import { normaliseraPersonnummerSiffror } from "@/lib/personnummer-format";

export { normaliseraPersonnummerSiffror } from "@/lib/personnummer-format";

/**
 * HMAC med en serverhemlighet: utan den går nyckeln inte att räkna baklänges
 * från de få möjliga personnumren. Byts hemligheten måste BankID kopplas om.
 * Bara 12 siffror (så ger BankID det), annars får samma person två nycklar.
 */
export function personnummerTillNyckel(raw: string): string | null {
  const digits = normaliseraPersonnummerSiffror(raw);
  if (digits?.length !== 12) return null;
  const hemlighet = process.env.PERSONNUMMER_HEMLIGHET?.trim() ?? "";
  if (hemlighet.length < 32) {
    throw new Error("PERSONNUMMER_HEMLIGHET saknas eller är kortare än 32 tecken.");
  }
  return createHmac("sha256", hemlighet).update(digits).digest("hex");
}

/** Hämtar personnummer från Idura/Criipto JWT-claims. */
export function hamtaPersonnummerFranClaims(
  claims: Record<string, unknown>,
): string | null {
  const kandidater = [
    claims.ssn,
    claims.socialno,
    claims.personalnumber,
    claims["https://docs.idura.app/claims/ssn"],
  ];
  for (const v of kandidater) {
    if (typeof v === "string" && v.trim()) {
      const nyckel = personnummerTillNyckel(v);
      if (nyckel) return nyckel;
    }
  }
  return null;
}

export function hamtaVisningsNamnFranClaims(
  claims: Record<string, unknown>,
): string {
  if (typeof claims.name === "string" && claims.name.trim()) {
    return claims.name.trim();
  }
  const given =
    typeof claims.given_name === "string" ? claims.given_name.trim() : "";
  const family =
    typeof claims.family_name === "string" ? claims.family_name.trim() : "";
  return [given, family].filter(Boolean).join(" ").trim();
}
