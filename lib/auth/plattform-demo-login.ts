/**
 * Personalinloggning när DATABASE_URL saknas (t.ex. demosida på mässan).
 * Tillåter allowlist + PLATTFORM_STARTKOD utan Prisma.
 */

import {
  arPlattformAdminEpost,
  hamtaPlattformStartkod,
} from "@/lib/auth/projekt-admin";
import {
  skapaId,
  skapaSessionToken,
  type SessionPayload,
} from "@/lib/auth/session";
import { normaliseraEpost } from "@/lib/auth/epost";

export type PlattformDemoKonto = {
  epost: string;
  namn: string;
  kontoId: string;
};

/** Verifierar personalinloggning utan databas: allowlist-epost och startkod. */
export function verifieraPlattformDemoInloggning(
  epostRaa: string,
  losenord: string,
): PlattformDemoKonto | null {
  const epost = normaliseraEpost(epostRaa);
  const startkod = hamtaPlattformStartkod();
  if (!startkod || losenord !== startkod) return null;
  if (!arPlattformAdminEpost(epost)) return null;

  return {
    epost,
    namn: "Plattformsadmin",
    kontoId: `demo-plattform-${epost.replace(/[^a-z0-9]/gi, "-")}`,
  };
}

export function skapaPlattformDemoSession(konto: PlattformDemoKonto): {
  session: Omit<SessionPayload, "exp">;
  token: string;
} {
  const session: Omit<SessionPayload, "exp"> = {
    kontoId: konto.kontoId || skapaId("demo"),
    epost: konto.epost,
    namn: konto.namn,
    typ: "PLATTFORM",
    foreningId: null,
    sessionVersion: 0,
  };
  return { session, token: skapaSessionToken(session) };
}
