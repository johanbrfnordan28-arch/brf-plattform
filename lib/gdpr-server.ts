import { normaliseraEpost } from "@/lib/auth/epost";
import { utanPersonnummerNyckel } from "@/lib/bankid-signering";
import { prisma } from "@/lib/db";
import { namnerEpost, rensaFritext } from "@/lib/personuppgifter-text";

const ANONYM_NAMN = "Uppgift raderad";

/** Allt servern har om en förening — hashar och hemliga nycklar utelämnas. */
export async function exporteraForening(foreningId: string) {
  const forening = await prisma.forening.findUnique({
    where: { id: foreningId },
    include: {
      medlemmar: { include: { konto: true } },
      felanmalan: { orderBy: { skapadTidpunkt: "asc" } },
      inloggningar: { orderBy: { tidpunkt: "asc" } },
      sakerhetskopior: { orderBy: { skapadTidpunkt: "asc" } },
    },
  });
  if (!forening) throw new Error("Föreningen finns inte.");

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { accessNyckelHash, medlemmar, ...uppgifter } = forening;
  const leads = await prisma.styrelsemassaLead.findMany({
    where: { foreningId },
  });

  return {
    format: "styrelse-navet-gdpr-export-forening",
    exporteradTidpunkt: new Date().toISOString(),
    forening: {
      ...uppgifter,
      styrelse: medlemmar.map((m) => ({
        roll: m.roll,
        epost: m.konto.epost,
        namn: m.konto.namn,
        bankidKopplat: Boolean(m.konto.personnummerNyckel),
        medlemSedan: m.skapadTidpunkt,
      })),
    },
    intresseanmalningar: leads,
  };
}

/** Mejlkopior till personen eller där adressen står i texten. */
async function mejlOmPerson(epost: string) {
  const innehaller = { contains: epost, mode: "insensitive" as const };
  const rader = await prisma.mejlOutbox.findMany({
    where: {
      OR: [{ till: innehaller }, { amne: innehaller }, { brodtext: innehaller }],
    },
  });
  return rader.filter((m) =>
    namnerEpost(`${m.till}\n${m.amne}\n${m.brodtext}`, epost),
  );
}

/**
 * Säkerhetskopior som kan innehålla adressen. De är föreningens ögonblicksbilder
 * och ändras inte här.
 */
function sakerhetskopiorMed(epost: string) {
  // shortcut: textsökning i alla kopior; indexera om det blir långsamt.
  return prisma.$queryRaw<
    { foreningsNamn: string; filnamn: string; skapadTidpunkt: Date }[]
  >`SELECT "foreningsNamn", "filnamn", "skapadTidpunkt" FROM "ForeningSakerhetskopia"
    WHERE position(${epost} in lower("payload"::text)) > 0`;
}

type KontoMedForeningar = {
  namn: string;
  personnummerNyckel: string | null;
  medlemskap: { foreningId: string }[];
} | null;

/** Föreningsuppgifter, signaturer och driftavtal där personen förekommer. */
async function foreningsuppgifterOmPerson(
  epost: string,
  konto: KontoMedForeningar,
) {
  const egna = new Set(konto?.medlemskap.map((m) => m.foreningId));
  const foreningar = await prisma.forening.findMany();
  const arPersonen = (s: { namn: string; personnummerNyckel: string }, id: string) =>
    Boolean(konto) &&
    (s.personnummerNyckel === konto?.personnummerNyckel ||
      (egna.has(id) && s.namn === konto?.namn));

  return foreningar.flatMap((f) => {
    const drift = (f.driftTjanst ?? {}) as Record<string, unknown>;
    const driftposter = ["avtal", "offerter", "uppdrag"]
      .flatMap((k) => (Array.isArray(drift[k]) ? (drift[k] as unknown[]) : []))
      .filter((p) => namnerEpost(JSON.stringify(p), epost))
      // Hela posten har andras uppgifter och signeringslänkens nyckel.
      .map((p) => {
        const post = p as Record<string, string | undefined>;
        return {
          skapadTidpunkt: post.skapadTidpunkt,
          roll: post.roll,
          ...(post.entreprenorEpost?.toLowerCase() === epost
            ? { namn: post.entreprenorNamn, epost: post.entreprenorEpost }
            : {}),
        };
      });
    const signaturer = utanPersonnummerNyckel(
      Array.isArray(f.avtalSignaturer)
        ? (f.avtalSignaturer as { namn: string; personnummerNyckel: string }[]).filter(
            (s) => arPersonen(s, f.id),
          )
        : [],
    ).map((s) => ({ namn: s.namn, tidpunkt: s.tidpunkt, part: s.part }));
    const arKontakt = f.epost.toLowerCase() === epost;
    const godkandeVillkor = f.villkorGodkantAvEpost.toLowerCase() === epost;
    if (!arKontakt && !godkandeVillkor && !signaturer.length && !driftposter.length) {
      return [];
    }
    return [
      {
        forening: f.namn,
        ...(arKontakt
          ? { kontaktEpost: f.epost, kontaktperson: f.kontaktperson }
          : {}),
        ...(godkandeVillkor
          ? { villkorGodkanda: f.villkorGodkantTidpunkt, version: f.villkorVersion }
          : {}),
        signaturer,
        driftposter,
      },
    ];
  });
}

/** Allt servern har om en person, sökt på e-postadress. */
export async function exporteraPerson(epostRaw: string) {
  const epost = normaliseraEpost(epostRaw);
  if (!epost) throw new Error("Ange en e-postadress.");

  const konto = await prisma.konto.findUnique({
    where: { epostNyckel: epost },
    include: { medlemskap: { include: { forening: true } } },
  });
  const [inloggningar, leads, felanmalan, mejl, foreningar, kopior, mallar, inbjudna] = await Promise.all([
    prisma.inloggningsHistorik.findMany({
      where: { OR: [{ epost: { equals: epost, mode: "insensitive" } }, ...(konto ? [{ kontoId: konto.id }] : [])] },
      orderBy: { tidpunkt: "asc" },
    }),
    prisma.styrelsemassaLead.findMany({ where: { epostNyckel: epost } }),
    prisma.felanmalanArende.findMany({
      where: { medlemEpost: epost },
      include: { forening: { select: { namn: true } } },
    }),
    mejlOmPerson(epost),
    foreningsuppgifterOmPerson(epost, konto),
    sakerhetskopiorMed(epost),
    prisma.personligInbjudanMall.findMany({
      where: { agareEpost: { equals: epost, mode: "insensitive" } },
    }),
    prisma.styrelsemassaLead.findMany({
      where: { inbjudenAvEpost: { equals: epost, mode: "insensitive" } },
      select: { foreningsNamn: true, skapadTidpunkt: true },
    }),
  ]);

  return {
    format: "styrelse-navet-gdpr-export-person",
    exporteradTidpunkt: new Date().toISOString(),
    epost,
    konto: konto
      ? {
          epost: konto.epost,
          namn: konto.namn,
          typ: konto.typ,
          aktiv: konto.aktiv,
          bankidKopplat: Boolean(konto.personnummerNyckel),
          senasteInloggning: konto.senasteInloggning,
          skapadTidpunkt: konto.skapadTidpunkt,
          styrelseuppdrag: konto.medlemskap.map((m) => ({
            forening: m.forening.namn,
            roll: m.roll,
            sedan: m.skapadTidpunkt,
          })),
        }
      : null,
    inloggningshistorik: inloggningar,
    intresseanmalningar: leads,
    felanmalningar: felanmalan.map(({ forening, ...arende }) => ({
      forening: forening.namn,
      ...arende,
    })),
    // Utdraget lämnas ut till personen: brevtext bara för mejl till dem själva.
    skickadeMejl: mejl.map((m) =>
      m.till.toLowerCase() === epost
        ? m
        : { amne: m.amne, skapadTidpunkt: m.skapadTidpunkt },
    ),
    foreningsuppgifter: foreningar,
    sakerhetskopiorSomKanInnehallaAdressen: kopior,
    inbjudningsmallar: mallar,
    skickadeInbjudningar: inbjudna,
  };
}

export type RaderaPersonResultat = {
  kontoRaderat: boolean;
  inloggningar: number;
  intresseanmalningar: number;
  felanmalningarAnonymiserade: number;
  mejl: number;
  foreningskontakter: number;
  /** Raderas inte — personalen får hantera dem. */
  sakerhetskopiorKvar: number;
};

/**
 * Raderar personens konto och uppgifter. Felanmälningar anonymiseras i stället
 * för att raderas — ärendet tillhör föreningen. Avtalssignaturer och godkända
 * villkor behålls som bevis på avtalet.
 */
export async function raderaPerson(
  epostRaw: string,
): Promise<RaderaPersonResultat> {
  const epost = normaliseraEpost(epostRaw);
  if (!epost) throw new Error("Ange en e-postadress.");

  const konto = await prisma.konto.findUnique({
    where: { epostNyckel: epost },
    include: { medlemskap: { include: { forening: true } } },
  });
  if (konto?.typ === "PLATTFORM") {
    throw new Error("Personalkonton raderas inte härifrån.");
  }
  if (konto) {
    const ensamI: string[] = [];
    for (const m of konto.medlemskap) {
      if (m.forening.borttagenTidpunkt) continue;
      const antal = await prisma.foreningMedlem.count({
        where: { foreningId: m.foreningId },
      });
      if (antal <= 1) ensamI.push(m.forening.namn);
    }
    if (ensamI.length > 0) {
      throw new Error(
        `Personen är ensam i styrelsen för ${ensamI.join(", ")}. Lägg till någon annan i styrelsen eller ta bort föreningen först, annars kan ingen logga in där.`,
      );
    }
  }

  const [mejlRader, kopior] = await Promise.all([
    mejlOmPerson(epost),
    sakerhetskopiorMed(epost),
  ]);

  return prisma.$transaction(async (tx) => {
    const inloggningar = await tx.inloggningsHistorik.deleteMany({
      where: { OR: [{ epost: { equals: epost, mode: "insensitive" } }, ...(konto ? [{ kontoId: konto.id }] : [])] },
    });
    if (konto) await tx.konto.delete({ where: { id: konto.id } });
    const leads = await tx.styrelsemassaLead.deleteMany({
      where: { epostNyckel: epost },
    });
    const arenden = await tx.felanmalanArende.findMany({
      where: { medlemEpost: epost },
    });
    for (const a of arenden) {
      const rensa = (text: string) =>
        rensaFritext(text, [a.medlemNamn, epost, a.medlemTelefon], ANONYM_NAMN);
      const historik = Array.isArray(a.historik)
        ? (a.historik as { tidpunkt: string; av: string; text: string }[])
        : [];
      await tx.felanmalanArende.update({
        where: { id: a.id },
        data: {
          medlemNamn: ANONYM_NAMN,
          medlemEpost: "",
          medlemTelefon: "",
          lagenhetsnummer: "",
          nyckelPlats: "",
          beskrivning: ANONYM_NAMN,
          debiteringAnteckning: rensa(a.debiteringAnteckning),
          historik: historik.map((h) => ({
            ...h,
            av: rensa(h.av),
            text: rensa(h.text),
          })),
        },
      });
    }
    await tx.felanmalanArende.updateMany({
      where: { vidareEpost: { equals: epost, mode: "insensitive" } },
      data: { vidareEpost: "" },
    });
    const kontakter = await tx.forening.updateMany({
      where: { epost: { equals: epost, mode: "insensitive" } },
      data: { epost: "", kontaktperson: "" },
    });
    if (konto?.namn) {
      await tx.forening.updateMany({
        where: {
          id: { in: konto.medlemskap.map((m) => m.foreningId) },
          kontaktperson: konto.namn,
        },
        data: { kontaktperson: "" },
      });
    }
    const mejl = await tx.mejlOutbox.deleteMany({
      where: { id: { in: mejlRader.map((m) => m.id) } },
    });
    return {
      kontoRaderat: Boolean(konto),
      inloggningar: inloggningar.count,
      intresseanmalningar: leads.count,
      felanmalningarAnonymiserade: arenden.length,
      foreningskontakter: kontakter.count,
      sakerhetskopiorKvar: kopior.length,
      mejl: mejl.count,
    };
  });
}
