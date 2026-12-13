import { lasSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { verifieraAccessNyckel } from "@/lib/forening-server";

export type StyrelseBehorighet = {
  ok: boolean;
  /** Visningsnamn för loggar och historik. */
  av: string;
  /** Tom när behörigheten kommer från åtkomstnyckel utan session. */
  epost: string;
  plattform: boolean;
};

/** Styrelsesession för föreningen, plattformspersonal eller föreningens åtkomstnyckel. */
export async function harStyrelseBehorighet(
  req: Request,
  foreningId: string,
): Promise<StyrelseBehorighet> {
  const session = await lasSession();
  if (session?.typ === "PLATTFORM") {
    return {
      ok: true,
      av: session.epost || "Plattform",
      epost: session.epost,
      plattform: true,
    };
  }
  if (session?.typ === "STYRELSE" && session.foreningId === foreningId) {
    return {
      ok: true,
      av: session.namn || session.epost,
      epost: session.epost,
      plattform: false,
    };
  }
  const access =
    req.headers.get("x-access-nyckel") ||
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (access) {
    const rad = await prisma.forening.findUnique({ where: { id: foreningId } });
    if (rad && verifieraAccessNyckel(access, rad.accessNyckelHash)) {
      return { ok: true, av: "Styrelse (access)", epost: "", plattform: false };
    }
  }
  return { ok: false, av: "", epost: "", plattform: false };
}

export const MEJL_KRAVER_INLOGGNING =
  "Logga in med e-post och lösenord för att skicka mejl.";

/**
 * Mejl från domänen kräver en inloggad person. Åtkomstnyckeln räcker inte:
 * den bevisar inte att någon äger en e-postadress.
 */
export async function farSkickaMejl(foreningId: string): Promise<boolean> {
  const session = await lasSession();
  if (!session) return false;
  if (session.typ === "PLATTFORM" || session.foreningId === foreningId) {
    return true;
  }
  const medlem = await prisma.foreningMedlem.findUnique({
    where: { foreningId_kontoId: { foreningId, kontoId: session.kontoId } },
  });
  return medlem !== null;
}

export const FRITEXT_KRAVER_AVTAL =
  "Egna utskick kräver att föreningen har signerat avtalet.";

/**
 * Egen text till valfri mottagare. Vem som helst kan skapa en provförening,
 * så här krävs även signerat avtal. Personalen är undantagen.
 */
export async function farSkickaFritext(foreningId: string): Promise<boolean> {
  if ((await lasSession())?.typ === "PLATTFORM") return true;
  const forening = await prisma.forening.findUnique({
    where: { id: foreningId },
    select: { avtalGodkant: true, borttagenTidpunkt: true },
  });
  return Boolean(forening?.avtalGodkant && !forening.borttagenTidpunkt);
}
