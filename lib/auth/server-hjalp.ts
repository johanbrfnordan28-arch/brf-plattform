import { createHash, randomBytes } from "crypto";
import { prisma } from "@/lib/db";
import { skapaId } from "@/lib/auth/session";
import { hashLosenord } from "@/lib/auth/losenord";
import { normaliseraEpost } from "@/lib/auth/epost";
import {
  hamtaPlattformStartkod,
  listaPlattformAdminEposter,
} from "@/lib/auth/projekt-admin";

let seedPromise: Promise<void> | null = null;

/**
 * Säkerställer att plattformsadmin-konton finns.
 * Befintliga styrelsekonton på allowlist uppgraderas till PLATTFORM (behåller lösenord).
 * Nya konton får startkoden som första lösenord. Befintliga lösenord och
 * status (aktiv) skrivs aldrig över.
 */
export async function sakraPlattformAdminKonton(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      const startkod = hamtaPlattformStartkod();
      if (!startkod) return;
      for (const epost of listaPlattformAdminEposter()) {
        const epostNyckel = normaliseraEpost(epost);
        const finns = await prisma.konto.findUnique({
          where: { epostNyckel },
        });

        if (finns) {
          if (finns.typ !== "PLATTFORM") {
            await prisma.konto.update({
              where: { id: finns.id },
              data: {
                typ: "PLATTFORM",
                namn: finns.namn?.trim() || "Plattformsadmin",
              },
            });
          }
          continue;
        }

        await prisma.konto.create({
          data: {
            id: skapaId("konto"),
            epost: epostNyckel,
            epostNyckel,
            namn: "Plattformsadmin",
            losnordHash: hashLosenord(startkod),
            typ: "PLATTFORM",
            aktiv: true,
          },
        });
      }
    })().catch((e) => {
      seedPromise = null;
      throw e;
    });
  }
  await seedPromise;
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function skapaAterstallningsToken(): string {
  return randomBytes(32).toString("base64url");
}

export async function loggaInloggning(opts: {
  kontoId?: string | null;
  epost: string;
  typ: "STYRELSE" | "PLATTFORM";
  foreningId?: string | null;
  lyckad: boolean;
  ip?: string;
  userAgent?: string;
}): Promise<void> {
  await prisma.inloggningsHistorik.create({
    data: {
      id: skapaId("log"),
      kontoId: opts.kontoId || null,
      epost: normaliseraEpost(opts.epost),
      typ: opts.typ,
      foreningId: opts.foreningId || null,
      lyckad: opts.lyckad,
      ip: opts.ip?.slice(0, 120) || "",
      userAgent: opts.userAgent?.slice(0, 300) || "",
    },
  });
}

export function hamtaRequestMeta(req: Request): {
  ip: string;
  userAgent: string;
} {
  // Sista värdet läggs till av närmaste proxy; de före kan klienten hitta på.
  // shortcut: utan proxy framför går rubriken att förfalska. Byt till
  // socketens adress om sajten körs så.
  const forwarded = req.headers.get("x-forwarded-for");
  const ip =
    forwarded?.split(",").at(-1)?.trim() ||
    req.headers.get("x-real-ip") ||
    "";
  return {
    ip,
    userAgent: req.headers.get("user-agent") || "",
  };
}
