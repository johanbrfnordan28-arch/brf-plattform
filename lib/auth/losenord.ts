import { hashSync, verifySync } from "@node-rs/argon2";
import { randomBytes, scryptSync, timingSafeEqual } from "crypto";

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEYLEN = 64;

/** Genererar ett tillfälligt lösenord som skickas vid skapande / återställning. */
export function genereraTillfalligtLosenord(langd = 12): string {
  const alfabet =
    "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = randomBytes(langd);
  let ut = "";
  for (let i = 0; i < langd; i += 1) {
    ut += alfabet[bytes[i]! % alfabet.length];
  }
  return ut;
}

/** argon2id (bibliotekets standard: 19 MiB, 2 varv). */
export function hashLosenord(losenord: string): string {
  return hashSync(losenord);
}

/** Äldre scrypt-hashar byts ut vid nästa lyckade inloggning. */
export function behoverNyHash(lagratHash: string): boolean {
  return !lagratHash.startsWith("$argon2id$");
}

// Synkron med flit: en Promise i «if (!verifieraLosenord(…))» skulle släppa in alla.
export function verifieraLosenord(
  losenord: string,
  lagratHash: string,
): boolean {
  if (!behoverNyHash(lagratHash)) {
    try {
      return verifySync(lagratHash, losenord);
    } catch {
      return false;
    }
  }
  const delar = lagratHash.split("$");
  if (delar.length !== 3 || delar[0] !== "scrypt") return false;
  const salt = delar[1]!;
  const forvantad = Buffer.from(delar[2]!, "hex");
  const kandidat = scryptSync(losenord, salt, KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
  if (kandidat.length !== forvantad.length) return false;
  return timingSafeEqual(kandidat, forvantad);
}

export function valideraLosenordStyrka(losenord: string): string | null {
  if (losenord.length < 8) {
    return "Lösenordet måste vara minst 8 tecken.";
  }
  if (losenord.length > 128) {
    return "Lösenordet är för långt.";
  }
  return null;
}
