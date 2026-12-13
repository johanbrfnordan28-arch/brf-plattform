import type { Forening } from "@prisma/client";
import { prisma } from "@/lib/db";
import { normaliseraEpost } from "@/lib/auth/epost";
import { raderaForeningFilerIMolnet } from "@/lib/forening-filer-server";
import { tillDto, type ForeningServerDto } from "@/lib/forening-server";

export const GALLRING_AV_EPOST = "automatisk-gallring";

export type ForeningBorttagDto = ForeningServerDto & {
  borttagenTidpunkt: string | null;
  borttagenAvEpost: string;
};

function tillBorttagDto(rad: Forening): ForeningBorttagDto {
  return {
    ...tillDto(rad),
    borttagenTidpunkt: rad.borttagenTidpunkt?.toISOString() ?? null,
    borttagenAvEpost: rad.borttagenAvEpost,
  };
}

export async function flyttaForeningTillBorttagna(opts: {
  foreningId: string;
  avEpost: string;
}): Promise<ForeningBorttagDto> {
  const rad = await prisma.forening.findUnique({
    where: { id: opts.foreningId },
  });
  if (!rad) throw new Error("Föreningen hittades inte.");
  if (rad.borttagenTidpunkt) {
    throw new Error("Föreningen är redan borttagen.");
  }

  const uppdaterad = await prisma.forening.update({
    where: { id: opts.foreningId },
    data: {
      borttagenTidpunkt: new Date(),
      borttagenAvEpost: normaliseraEpost(opts.avEpost),
    },
  });

  return tillBorttagDto(uppdaterad);
}

export async function aterstallBorttagenForening(
  foreningId: string,
): Promise<ForeningBorttagDto> {
  const rad = await prisma.forening.findUnique({ where: { id: foreningId } });
  if (!rad) throw new Error("Föreningen hittades inte.");
  if (!rad.borttagenTidpunkt) {
    throw new Error("Föreningen är inte borttagen.");
  }

  const uppdaterad = await prisma.forening.update({
    where: { id: foreningId },
    data: {
      borttagenTidpunkt: null,
      borttagenAvEpost: "",
      ...(rad.borttagenAvEpost === GALLRING_AV_EPOST
        ? { gallringUndantag: true }
        : {}),
    },
  });

  return tillBorttagDto(uppdaterad);
}

async function medTidsgrans(arbete: Promise<void>, ms: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      arbete,
      new Promise<void>((_, reject) => {
        timer = setTimeout(() => reject(new Error("tidsgrans")), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Tar bort föreningen och alla uppgifter som hör till den ur databasen.
 * Gäller både aktiva och redan borttagna föreningar. Kan inte ångras.
 * Databasen rensas först. Filer i molnet får inte hindra det.
 */
export async function raderaForeningPermanent(foreningId: string): Promise<void> {
  const rad = await prisma.forening.findUnique({ where: { id: foreningId } });
  if (!rad) return;

  try {
    await prisma.styrelsemassaLead.updateMany({
      where: { foreningId },
      data: { foreningId: null },
    });
  } catch {
    // Saknad koppling får inte hindra att föreningen raderas.
  }

  await raderaForeningMedKonton(foreningId);

  try {
    await medTidsgrans(raderaForeningFilerIMolnet(foreningId), 4000);
  } catch {
    // Filerna i molnet får inte hindra att databasen redan är rensad.
  }
}

/** Tar bort alla föreningar som ligger under Borttagna. */
export async function raderaAllaBorttagnaForeningar(): Promise<string[]> {
  const rader = await prisma.forening.findMany({
    where: { borttagenTidpunkt: { not: null } },
    select: { id: true },
  });
  const raderade: string[] = [];
  for (const rad of rader) {
    await raderaForeningPermanent(rad.id);
    raderade.push(rad.id);
  }
  return raderade;
}

/** Raderar föreningen och styrelsekonton som inte längre har någon förening. */
export async function raderaForeningMedKonton(foreningId: string): Promise<void> {
  const medlemmar = await prisma.foreningMedlem.findMany({
    where: { foreningId },
    select: { kontoId: true },
  });

  await prisma.foreningMedlem.deleteMany({ where: { foreningId } });
  await prisma.inloggningsHistorik.deleteMany({ where: { foreningId } });
  await prisma.forening.delete({ where: { id: foreningId } });
  await raderaForeningFilerIMolnet(foreningId).catch((e) => console.error("Filstädning misslyckades", foreningId, e));

  for (const m of medlemmar) {
    const kvar = await prisma.foreningMedlem.count({
      where: { kontoId: m.kontoId },
    });
    if (kvar === 0) {
      await prisma.losnordAterstallning.deleteMany({
        where: { kontoId: m.kontoId },
      });
      await prisma.inloggningsHistorik.deleteMany({
        where: { kontoId: m.kontoId },
      });
      const konto = await prisma.konto.findUnique({
        where: { id: m.kontoId },
      });
      if (konto?.typ === "STYRELSE") {
        await prisma.konto.delete({ where: { id: m.kontoId } });
      }
    }
  }
}

export function arForeningBorttagen(rad: {
  borttagenTidpunkt: Date | null;
}): boolean {
  return rad.borttagenTidpunkt != null;
}

export function kastaOmForeningBorttagen(rad: {
  borttagenTidpunkt: Date | null;
  namn?: string;
}): void {
  if (arForeningBorttagen(rad)) {
    const namn = rad.namn?.trim();
    throw new Error(
      namn
        ? `Föreningen «${namn}» är borttagen och kan inte användas. Kontakta plattformsadmin om detta är fel.`
        : "Föreningen är borttagen och kan inte användas.",
    );
  }
}
