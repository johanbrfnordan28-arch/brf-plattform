/** SHA-256 av föreningens nycklar i fast ordning — samma värde i webbläsare och server. */
export async function beraknaInnehallHash(
  keys: Record<string, string>,
): Promise<string> {
  const ordnad = Object.keys(keys)
    .sort()
    .map((k) => [k, keys[k]]);
  const data = new TextEncoder().encode(JSON.stringify(ordnad));
  const digest = await globalThis.crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Det inloggningen själv skriver till webbläsaren. */
const INLOGGNINGSNYCKLAR = ["brf-forening-profil", "brf-server-access", "brf-server-synkad"];

/**
 * Sant när webbläsaren saknar egna uppgifter, t.ex. en ny dator direkt efter
 * inloggning. Då kan serverns kopia hämtas utan att fråga.
 */
export function harBaraInloggningsdata(backup: {
  foreningId: string;
  keys: Record<string, string>;
  profil: {
    antalLagenheter?: string;
    antalVaningar?: string;
    fakturaEpost?: string;
    fakturaAdress?: string;
    fakturaPostnummer?: string;
    fakturaOrt?: string;
    fakturaReferens?: string;
    styrelseledamoter?: { namn: string }[];
  } | null;
}): boolean {
  const prefix = `brf-f-${backup.foreningId}--`;
  const p = backup.profil;
  return (
    Object.keys(backup.keys).every((k) =>
      INLOGGNINGSNYCKLAR.includes(k.slice(prefix.length)),
    ) &&
    // Profilfält som servern inte har: ifyllda betyder att det finns något att förlora.
    ![
      p?.antalLagenheter,
      p?.antalVaningar,
      p?.fakturaEpost,
      p?.fakturaAdress,
      p?.fakturaPostnummer,
      p?.fakturaOrt,
      p?.fakturaReferens,
      ...(p?.styrelseledamoter ?? []).map((l) => l.namn),
    ].some((v) => v?.trim())
  );
}
