/**
 * Hemlighet för session, BankID-cookies och lösenordskuvert.
 * AUTH_SECRET (eller NEXTAUTH_SECRET) krävs. Det inbyggda reservvärdet
 * får bara användas när NODE_ENV är development.
 */

const LOKALT_RESERV = "brf-dev-secret-byt-i-produktion";

function lasKonfigureradSecret(): string {
  return process.env.AUTH_SECRET?.trim() || process.env.NEXTAUTH_SECRET?.trim() || "";
}

/** HMAC-/krypteringsnyckel. Kastar utanför development om miljövariabeln saknas. */
export function lasAuthSecret(): string {
  const secret = lasKonfigureradSecret();
  if (secret) return secret;
  if (process.env.NODE_ENV !== "development") {
    throw new Error("AUTH_SECRET saknas. Sätt den i miljön innan sajten startar.");
  }
  return LOKALT_RESERV;
}
