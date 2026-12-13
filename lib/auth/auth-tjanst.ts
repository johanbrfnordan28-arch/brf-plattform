import { arGiltigtForeningId } from "@/lib/forening-konstanter";
import { prisma } from "@/lib/db";
import { arGiltigEpost, normaliseraEpost } from "@/lib/auth/epost";
import {
  behoverNyHash,
  genereraTillfalligtLosenord,
  hashLosenord,
  valideraLosenordStyrka,
  verifieraLosenord,
} from "@/lib/auth/losenord";
import {
  byggAterstallningsMejl,
  byggLosenordMejl,
  skickaMejl,
  skickaMejlDirekt,
  type MejlLeveransVia,
} from "@/lib/auth/mejl";
import {
  skapaSessionToken,
  skapaId,
  type SessionPayload,
} from "@/lib/auth/session";
import {
  hashToken,
  loggaInloggning,
  sakraPlattformAdminKonton,
  skapaAterstallningsToken,
} from "@/lib/auth/server-hjalp";
import {
  arPlattformAdminEpost,
  hamtaPlattformStartkod,
} from "@/lib/auth/projekt-admin";
import {
  MAX_STYRELSE_LEDAMOTER,
  arGiltigStyrelseRoll,
} from "@/lib/styrelse-ledamot";
import {
  avtalSignaturerTillJson,
  hashAccessNyckel,
  skapaAccessNyckel,
  normaliseraNamnNyckel,
  tillDto,
  type ForeningServerDto,
  kravAvtalsuppgifter,
} from "@/lib/forening-server";
import { markeraStyrelsemassaLeadSomSkapadeTest } from "@/lib/styrelsemassa-lead-server";
import { VILLKOR_VERSION } from "@/lib/juridik";
import {
  harTillrackligaBankIdSignaturer,
  laggTillBankIdSignatur,
  normaliseraBankIdSignaturer,
  sammanfattaBankIdSignaturer,
} from "@/lib/bankid-signering";
import { personnummerTillNyckel } from "@/lib/auth/personnummer-nyckel";
import {
  arGiltigtPersonnummer,
  maskeraPersonnummer,
} from "@/lib/personnummer-format";

export type SkapaForeningAuthInput = {
  foreningId: string;
  foreningsNamn: string;
  skapareNamn: string;
  skapareEpost: string;
  skapareRoll: string;
  villkorVersion: string;
  basUrl: string;
  /** Kontot i aktuell session — krävs för att återkoppla en befintlig förening. */
  inloggadKontoId?: string | null;
  organisationsnummer?: string;
  postadress?: string;
  postnummer?: string;
  ort?: string;
};

export type SkapaForeningAuthResultat = {
  forening: ForeningServerDto;
  accessNyckel: string;
  epost: string;
  /** Nytt konto: det tillfälliga lösenordet går bara via mejl. */
  nyttKonto: boolean;
  mejlVia: MejlLeveransVia;
  kontoId: string;
  /** Föreningen fanns redan på servern — hämtad till webbläsaren. */
  aterkopplad?: boolean;
};

/**
 * Hämtar en förening till webbläsaren igen (t.ex. efter rensad webbläsare).
 * Endast för den inloggade som redan är medlem. Ingen går med den här vägen:
 * föreningens e-postadress är inget bevis.
 */
async function aterkopplaBefintligForening(opts: {
  forening: { id: string };
  epost: string;
  skapareNamn: string;
  konto: { id: string; namn: string } | null;
  inloggadKontoId?: string | null;
}): Promise<SkapaForeningAuthResultat | null> {
  if (!opts.konto) return null;
  // Utan inloggning räcker inte e-postadressen: den kan vara känd för vem som helst.
  if (!opts.inloggadKontoId || opts.inloggadKontoId !== opts.konto.id) return null;

  const medlem = await prisma.foreningMedlem.findUnique({
    where: {
      foreningId_kontoId: {
        foreningId: opts.forening.id,
        kontoId: opts.konto.id,
      },
    },
  });
  if (!medlem) return null;

  const accessNyckel = skapaAccessNyckel();
  const uppdaterad = await prisma.$transaction(async (tx) => {
    const forening = await tx.forening.update({
      where: { id: opts.forening.id },
      data: { accessNyckelHash: hashAccessNyckel(accessNyckel) },
    });

    if (opts.skapareNamn && opts.skapareNamn !== opts.konto!.namn) {
      await tx.konto.update({
        where: { id: opts.konto!.id },
        data: { namn: opts.skapareNamn },
      });
    }

    return forening;
  });

  return {
    forening: tillDto(uppdaterad),
    accessNyckel,
    epost: opts.epost,
    nyttKonto: false,
    mejlVia: "ingen",
    kontoId: opts.konto.id,
    aterkopplad: true,
  };
}

/** Ny åtkomstnyckel för webbläsare efter inloggning (samma mönster som återkoppling). */
export async function utfardaAccessNyckelForMedlem(
  foreningId: string,
  kontoId: string,
): Promise<string> {
  const medlem = await prisma.foreningMedlem.findUnique({
    where: {
      foreningId_kontoId: { foreningId, kontoId },
    },
  });
  if (!medlem) {
    throw new Error("Ingen åtkomst till föreningen.");
  }

  const accessNyckel = skapaAccessNyckel();
  await prisma.forening.update({
    where: { id: foreningId },
    data: { accessNyckelHash: hashAccessNyckel(accessNyckel) },
  });
  return accessNyckel;
}

/**
 * Gör kontots föreningars åtkomstnycklar ogiltiga. Övriga i styrelsen får en
 * ny nyckel vid nästa inloggning.
 */
async function sparraAccessNycklar(kontoId: string): Promise<void> {
  const medlemskap = await prisma.foreningMedlem.findMany({
    where: { kontoId },
    select: { foreningId: true },
  });
  for (const { foreningId } of medlemskap) {
    await prisma.forening.update({
      where: { id: foreningId },
      data: { accessNyckelHash: hashAccessNyckel(skapaAccessNyckel()) },
    });
  }
}

/** Föreningar kopplade till kontot — för inloggningssidan efter session. */
export async function hamtaMinaForeningar(
  kontoId: string,
): Promise<ForeningServerDto[]> {
  const medlemskap = await prisma.foreningMedlem.findMany({
    where: { kontoId },
    include: { forening: true },
    orderBy: { skapadTidpunkt: "desc" },
  });
  return medlemskap.map((m) => tillDto(m.forening));
}

export async function skapaForeningMedKonto(
  input: SkapaForeningAuthInput,
): Promise<SkapaForeningAuthResultat> {
  const namn = input.foreningsNamn.trim();
  if (!namn) throw new Error("Ange ett namn på föreningen.");
  if (!arGiltigtForeningId(input.foreningId)) {
    throw new Error("Ogiltigt förenings-id.");
  }

  const epost = normaliseraEpost(input.skapareEpost);
  if (!arGiltigEpost(epost)) {
    throw new Error("Ange en giltig e-postadress.");
  }

  const skapareNamn = input.skapareNamn.trim();
  if (!skapareNamn) throw new Error("Ange ditt namn.");

  const roll = input.skapareRoll.trim() || "Ordförande";
  if (!arGiltigStyrelseRoll(roll)) {
    throw new Error("Välj en giltig styrelseroll.");
  }

  if (input.villkorVersion !== VILLKOR_VERSION) {
    throw new Error(
      "Godkänn villkoren och personuppgiftsbiträdesavtalet för att skapa föreningen. Ladda om sidan om du redan kryssat i rutan.",
    );
  }

  const namnNyckel = normaliseraNamnNyckel(namn);
  const befintlig = await prisma.forening.findUnique({ where: { namnNyckel } });

  const befintligtKonto = await prisma.konto.findUnique({
    where: { epostNyckel: epost },
  });

  if (befintlig) {
    const aterkopplad = await aterkopplaBefintligForening({
      forening: befintlig,
      epost,
      skapareNamn,
      konto: befintligtKonto,
      inloggadKontoId: input.inloggadKontoId,
    });
    if (aterkopplad) {
      await markeraStyrelsemassaLeadSomSkapadeTest({
        epost,
        foreningId: aterkopplad.forening.id,
      }).catch(() => {});
      return aterkopplad;
    }
    throw new Error(
      `Föreningen «${befintlig.namn}» finns redan. Är du med i styrelsen? Logga in med e-post och lösenord eller BankID för att öppna den — annars välj ett annat namn.`,
    );
  }

  // Annars kan vem som helst koppla en annans konto till sin egen förening.
  if (befintligtKonto && befintligtKonto.id !== input.inloggadKontoId) {
    throw new Error(
      "Det finns redan ett konto med den e-postadressen. Logga in först och skapa sedan föreningen.",
    );
  }

  const accessNyckel = skapaAccessNyckel();
  const medlemId = skapaId("medlem");

  const nyttKonto = !befintligtKonto;
  const tillfalligtLosenord = nyttKonto
    ? genereraTillfalligtLosenord(12)
    : "";

  const rad = await prisma.$transaction(async (tx) => {
    let konto = befintligtKonto;
    if (!konto) {
      konto = await tx.konto.create({
        data: {
          id: skapaId("konto"),
          epost,
          epostNyckel: epost,
          namn: skapareNamn,
          losnordHash: hashLosenord(tillfalligtLosenord),
          typ: "STYRELSE",
          aktiv: true,
        },
      });
    } else if (skapareNamn && skapareNamn !== konto.namn) {
      konto = await tx.konto.update({
        where: { id: konto.id },
        data: { namn: skapareNamn },
      });
    }

    const forening = await tx.forening.create({
      data: {
        id: input.foreningId,
        namn,
        namnNyckel,
        epost,
        kontaktperson: skapareNamn,
        organisationsnummer: input.organisationsnummer?.trim() ?? "",
        postadress: input.postadress?.trim() ?? "",
        postnummer: input.postnummer?.trim() ?? "",
        ort: input.ort?.trim() ?? "",
        grundinfoPaborjad: Boolean(
          input.postadress?.trim() || input.organisationsnummer?.trim(),
        ),
        accessNyckelHash: hashAccessNyckel(accessNyckel),
        villkorVersion: VILLKOR_VERSION,
        villkorGodkantTidpunkt: new Date(),
        villkorGodkantAvEpost: epost,
      },
    });

    const antal = await tx.foreningMedlem.count({
      where: { foreningId: forening.id },
    });
    if (antal >= MAX_STYRELSE_LEDAMOTER) {
      throw new Error(
        `Styrelsen får ha högst ${MAX_STYRELSE_LEDAMOTER} personer.`,
      );
    }

    const redanMedlem = await tx.foreningMedlem.findUnique({
      where: {
        foreningId_kontoId: {
          foreningId: forening.id,
          kontoId: konto.id,
        },
      },
    });
    if (!redanMedlem) {
      await tx.foreningMedlem.create({
        data: {
          id: medlemId,
          foreningId: forening.id,
          kontoId: konto.id,
          roll,
        },
      });
    }

    return { forening, konto };
  });

  const loginUrl = `${input.basUrl.replace(/\/$/, "")}/styrelse-login`;
  const arPlattformKonto = befintligtKonto?.typ === "PLATTFORM";
  const mejl = await skickaMejl(
    nyttKonto
      ? byggLosenordMejl({
          foreningsNamn: namn,
          mottagarNamn: skapareNamn,
          epost,
          losenord: tillfalligtLosenord,
          loginUrl,
        })
      : {
          till: epost,
          amne: `Ny förening «${namn}» — Styrelse-Navet`,
          brodtext: [
            `Hej ${skapareNamn},`,
            "",
            arPlattformKonto
              ? `Föreningen «${namn}» är kopplad till ditt befintliga konto (samma e-post som plattformsadmin).`
              : `Föreningen «${namn}» är kopplad till ditt befintliga konto.`,
            `Logga in med samma e-post och lösenord: ${loginUrl}`,
            "",
            "Styrelse-Navet",
          ].join("\n"),
        },
  ).catch((error) => {
    console.error("[auth] Mejl vid skapa förening misslyckades:", error);
    return { via: "ingen" as const, id: "" };
  });

  await markeraStyrelsemassaLeadSomSkapadeTest({
    epost,
    foreningId: rad.forening.id,
  }).catch(() => {
    /* valfri uppföljning — ska inte stoppa skapande */
  });

  return {
    forening: tillDto(rad.forening),
    // Ett nytt konto är obevisat tills någon loggat in med det mejlade lösenordet.
    accessNyckel: nyttKonto ? "" : accessNyckel,
    epost,
    nyttKonto,
    mejlVia: mejl.via,
    kontoId: rad.konto.id,
  };
}

export async function loggaInStyrelse(opts: {
  epost: string;
  losenord: string;
  ip?: string;
  userAgent?: string;
}): Promise<{
  session: SessionPayload;
  token: string;
  foreningId: string;
  forening: ForeningServerDto;
  accessNyckel: string;
}> {
  const epost = normaliseraEpost(opts.epost);
  const konto = await prisma.konto.findUnique({ where: { epostNyckel: epost } });

  if (!konto || !konto.aktiv) {
    await loggaInloggning({
      epost,
      typ: "STYRELSE",
      lyckad: false,
      ip: opts.ip,
      userAgent: opts.userAgent,
    });
    throw new Error("Fel e-post eller lösenord.");
  }

  // Plattformsadmin kan även ha styrelsemedlemskap — tillåt inloggning till förening.
  if (konto.typ !== "STYRELSE" && konto.typ !== "PLATTFORM") {
    await loggaInloggning({
      epost,
      typ: "STYRELSE",
      lyckad: false,
      ip: opts.ip,
      userAgent: opts.userAgent,
    });
    throw new Error("Fel e-post eller lösenord.");
  }

  if (!verifieraLosenord(opts.losenord, konto.losnordHash)) {
    await loggaInloggning({
      kontoId: konto.id,
      epost,
      typ: "STYRELSE",
      lyckad: false,
      ip: opts.ip,
      userAgent: opts.userAgent,
    });
    throw new Error("Fel e-post eller lösenord.");
  }

  const medlemskap = await prisma.foreningMedlem.findMany({
    where: { kontoId: konto.id },
    orderBy: { skapadTidpunkt: "desc" },
  });
  if (medlemskap.length === 0) {
    throw new Error("Kontot saknar koppling till en förening.");
  }

  const foreningId = medlemskap[0]!.foreningId;
  const foreningRad = await prisma.forening.findUnique({
    where: { id: foreningId },
  });
  if (!foreningRad) {
    throw new Error("Föreningen hittades inte.");
  }
  if (foreningRad.borttagenTidpunkt) {
    throw new Error(
      "Föreningen är borttagen och kan inte logga in. Kontakta plattformsadmin om detta är fel.",
    );
  }

  const accessNyckel = await utfardaAccessNyckelForMedlem(
    foreningId,
    konto.id,
  );

  await prisma.konto.update({
    where: { id: konto.id },
    data: {
      senasteInloggning: new Date(),
      ...(behoverNyHash(konto.losnordHash)
        ? { losnordHash: hashLosenord(opts.losenord) }
        : {}),
    },
  });
  await loggaInloggning({
    kontoId: konto.id,
    epost,
    typ: "STYRELSE",
    foreningId,
    lyckad: true,
    ip: opts.ip,
    userAgent: opts.userAgent,
  });

  const session: Omit<SessionPayload, "exp"> = {
    kontoId: konto.id,
    epost: konto.epost,
    namn: konto.namn,
    typ: "STYRELSE",
    foreningId,
    sessionVersion: konto.sessionVersion,
  };
  const token = skapaSessionToken(session);
  return {
    session: { ...session, exp: 0 },
    token,
    foreningId,
    forening: tillDto(foreningRad),
    accessNyckel,
  };
}

/** Inloggning efter verifierad Idura/BankID (personnummer redan hashat). */
export async function loggaInStyrelseMedPersonnummerNyckel(opts: {
  personnummerNyckel: string;
  ip?: string;
  userAgent?: string;
}): Promise<{
  token: string;
  foreningId: string;
  forening: ForeningServerDto;
  accessNyckel: string;
  epost: string;
}> {
  const konto = await prisma.konto.findFirst({
    where: {
      personnummerNyckel: opts.personnummerNyckel,
      aktiv: true,
    },
  });
  if (!konto) {
    throw new Error("BANKID_KOPPLA");
  }
  if (konto.typ !== "STYRELSE" && konto.typ !== "PLATTFORM") {
    throw new Error("Kontot kan inte logga in som styrelse.");
  }

  const epost = konto.epost;
  const medlemskap = await prisma.foreningMedlem.findMany({
    where: { kontoId: konto.id },
    orderBy: { skapadTidpunkt: "desc" },
  });
  if (medlemskap.length === 0) {
    throw new Error("Kontot saknar koppling till en förening.");
  }

  const foreningId = medlemskap[0]!.foreningId;
  const foreningRad = await prisma.forening.findUnique({
    where: { id: foreningId },
  });
  if (!foreningRad) {
    throw new Error("Föreningen hittades inte.");
  }
  if (foreningRad.borttagenTidpunkt) {
    throw new Error(
      "Föreningen är borttagen och kan inte logga in. Kontakta plattformsadmin om detta är fel.",
    );
  }

  const accessNyckel = await utfardaAccessNyckelForMedlem(
    foreningId,
    konto.id,
  );

  await prisma.konto.update({
    where: { id: konto.id },
    data: { senasteInloggning: new Date() },
  });
  await loggaInloggning({
    kontoId: konto.id,
    epost,
    typ: "STYRELSE",
    foreningId,
    lyckad: true,
    ip: opts.ip,
    userAgent: opts.userAgent,
  });

  const session: Omit<SessionPayload, "exp"> = {
    kontoId: konto.id,
    epost: konto.epost,
    namn: konto.namn,
    typ: "STYRELSE",
    foreningId,
    sessionVersion: konto.sessionVersion,
  };
  const token = skapaSessionToken(session);
  return {
    token,
    foreningId,
    forening: tillDto(foreningRad),
    accessNyckel,
    epost,
  };
}

/** Inloggning för personal efter verifierad Idura/BankID. */
export async function loggaInPlattformMedPersonnummerNyckel(opts: {
  personnummerNyckel: string;
  ip?: string;
  userAgent?: string;
}): Promise<{ token: string }> {
  const konto = await prisma.konto.findFirst({
    where: {
      personnummerNyckel: opts.personnummerNyckel,
      aktiv: true,
    },
  });
  if (!konto) throw new Error("BANKID_KOPPLA");
  if (konto.typ !== "PLATTFORM") {
    throw new Error(
      "Detta BankID är kopplat till en förening, inte till personal.",
    );
  }

  await prisma.konto.update({
    where: { id: konto.id },
    data: { senasteInloggning: new Date() },
  });
  await loggaInloggning({
    kontoId: konto.id,
    epost: konto.epost,
    typ: "PLATTFORM",
    lyckad: true,
    ip: opts.ip,
    userAgent: opts.userAgent,
  });

  const session: Omit<SessionPayload, "exp"> = {
    kontoId: konto.id,
    epost: konto.epost,
    namn: konto.namn,
    typ: "PLATTFORM",
    foreningId: null,
    sessionVersion: konto.sessionVersion,
  };
  return { token: skapaSessionToken(session) };
}

/** Kopplar BankID till konto efter lyckad e-postinloggning (engångs pending-cookie). */
export async function kopplaPersonnummerTillKonto(opts: {
  kontoId: string;
  personnummerNyckel: string;
}): Promise<void> {
  const befintlig = await prisma.konto.findFirst({
    where: {
      personnummerNyckel: opts.personnummerNyckel,
      NOT: { id: opts.kontoId },
    },
  });
  if (befintlig) {
    throw new Error(
      "Detta BankID är redan kopplat till ett annat konto.",
    );
  }
  await prisma.konto.update({
    where: { id: opts.kontoId },
    data: { personnummerNyckel: opts.personnummerNyckel },
  });
}

export async function loggaInPlattform(opts: {
  epost: string;
  losenord: string;
  ip?: string;
  userAgent?: string;
}): Promise<{ session: SessionPayload; token: string }> {
  if (!hamtaPlattformStartkod()) {
    throw new Error(
      "Personalinloggningen är avstängd: PLATTFORM_STARTKOD saknas på servern.",
    );
  }
  await sakraPlattformAdminKonton();

  const epost = normaliseraEpost(opts.epost);
  const konto = await prisma.konto.findUnique({ where: { epostNyckel: epost } });
  const arAllowlist = arPlattformAdminEpost(epost);

  if (!konto || !konto.aktiv) {
    await loggaInloggning({
      epost,
      typ: "PLATTFORM",
      lyckad: false,
      ip: opts.ip,
      userAgent: opts.userAgent,
    });
    throw new Error("Fel e-post eller kod.");
  }

  // Allowlist eller redan plattformskonto (skapade av personal).
  if (konto.typ !== "PLATTFORM" && !arAllowlist) {
    await loggaInloggning({
      epost,
      typ: "PLATTFORM",
      lyckad: false,
      ip: opts.ip,
      userAgent: opts.userAgent,
    });
    throw new Error("Fel e-post eller kod.");
  }

  if (!verifieraLosenord(opts.losenord, konto.losnordHash)) {
    await loggaInloggning({
      kontoId: konto.id,
      epost,
      typ: "PLATTFORM",
      lyckad: false,
      ip: opts.ip,
      userAgent: opts.userAgent,
    });
    throw new Error("Fel e-post eller kod.");
  }

  const uppdatering = {
    senasteInloggning: new Date(),
    typ: "PLATTFORM",
    namn: konto.namn?.trim() || "Plattformsadmin",
    ...(behoverNyHash(konto.losnordHash)
      ? { losnordHash: hashLosenord(opts.losenord) }
      : {}),
  };

  await prisma.konto.update({
    where: { id: konto.id },
    data: uppdatering,
  });
  await loggaInloggning({
    kontoId: konto.id,
    epost,
    typ: "PLATTFORM",
    lyckad: true,
    ip: opts.ip,
    userAgent: opts.userAgent,
  });

  const session: Omit<SessionPayload, "exp"> = {
    kontoId: konto.id,
    epost: konto.epost,
    namn: uppdatering.namn,
    typ: "PLATTFORM",
    foreningId: null,
    sessionVersion: konto.sessionVersion,
  };
  const token = skapaSessionToken(session);
  return { session: { ...session, exp: 0 }, token };
}

export type PlattformAnvandareRad = {
  id: string;
  epost: string;
  namn: string;
  aktiv: boolean;
  senasteInloggning: string | null;
  skapadTidpunkt: string;
  arAllowlist: boolean;
  /** Sant när personnumret från BankID är knutet till kontot. Själva nyckeln lämnas inte ut. */
  bankidKopplad: boolean;
};

export async function listaPlattformAnvandare(): Promise<PlattformAnvandareRad[]> {
  const rader = await prisma.konto.findMany({
    where: { typ: "PLATTFORM" },
    orderBy: { skapadTidpunkt: "asc" },
  });
  return rader.map((k) => ({
    id: k.id,
    epost: k.epost,
    namn: k.namn,
    aktiv: k.aktiv,
    senasteInloggning: k.senasteInloggning?.toISOString() ?? null,
    skapadTidpunkt: k.skapadTidpunkt.toISOString(),
    arAllowlist: arPlattformAdminEpost(k.epost),
    bankidKopplad: Boolean(k.personnummerNyckel),
  }));
}

export async function skapaPlattformAnvandare(opts: {
  epost: string;
  namn?: string;
  losenord: string;
}): Promise<PlattformAnvandareRad> {
  const epost = normaliseraEpost(opts.epost);
  if (!arGiltigEpost(epost)) {
    throw new Error("Ogiltig e-postadress.");
  }
  const fel = valideraLosenordStyrka(opts.losenord);
  if (fel) throw new Error(fel);

  const finns = await prisma.konto.findUnique({ where: { epostNyckel: epost } });
  if (finns) {
    if (finns.typ === "PLATTFORM") {
      throw new Error("Det finns redan en personalanvändare med den e-posten.");
    }
    // Uppgradera styrelsekonto till personal (behåll medlemskap).
    const uppdaterad = await prisma.konto.update({
      where: { id: finns.id },
      data: {
        typ: "PLATTFORM",
        namn: opts.namn?.trim() || finns.namn || "Plattformsadmin",
        losnordHash: hashLosenord(opts.losenord),
        aktiv: true,
        sessionVersion: { increment: 1 },
      },
    });
    return {
      id: uppdaterad.id,
      epost: uppdaterad.epost,
      namn: uppdaterad.namn,
      aktiv: uppdaterad.aktiv,
      senasteInloggning: uppdaterad.senasteInloggning?.toISOString() ?? null,
      skapadTidpunkt: uppdaterad.skapadTidpunkt.toISOString(),
      arAllowlist: arPlattformAdminEpost(uppdaterad.epost),
      bankidKopplad: Boolean(uppdaterad.personnummerNyckel),
    };
  }

  const skapad = await prisma.konto.create({
    data: {
      id: skapaId("konto"),
      epost,
      epostNyckel: epost,
      namn: opts.namn?.trim() || "Plattformsadmin",
      losnordHash: hashLosenord(opts.losenord),
      typ: "PLATTFORM",
      aktiv: true,
    },
  });

  return {
    id: skapad.id,
    epost: skapad.epost,
    namn: skapad.namn,
    aktiv: skapad.aktiv,
    senasteInloggning: null,
    skapadTidpunkt: skapad.skapadTidpunkt.toISOString(),
    arAllowlist: arPlattformAdminEpost(skapad.epost),
    bankidKopplad: false,
  };
}

export async function uppdateraPlattformAnvandare(opts: {
  kontoId: string;
  namn?: string;
  losenord?: string;
  aktiv?: boolean;
}): Promise<PlattformAnvandareRad & { sessionVersion: number }> {
  const konto = await prisma.konto.findUnique({ where: { id: opts.kontoId } });
  if (!konto || konto.typ !== "PLATTFORM") {
    throw new Error("Personalanvändaren hittades inte.");
  }

  const data: {
    namn?: string;
    aktiv?: boolean;
    losnordHash?: string;
    sessionVersion?: { increment: number };
  } = {};

  if (opts.namn !== undefined) {
    data.namn = opts.namn.trim();
  }
  if (opts.aktiv !== undefined) {
    data.aktiv = opts.aktiv;
  }
  if (opts.losenord !== undefined && opts.losenord.length > 0) {
    const fel = valideraLosenordStyrka(opts.losenord);
    if (fel) throw new Error(fel);
    data.losnordHash = hashLosenord(opts.losenord);
  }

  const inaktiveras = opts.aktiv === false;
  if (inaktiveras || data.losnordHash) {
    data.sessionVersion = { increment: 1 };
  }

  const uppdaterad = await prisma.konto.update({
    where: { id: konto.id },
    data,
  });
  // Åtkomstnycklar i webbläsaren gäller utan session — byt dem också.
  if (inaktiveras) await sparraAccessNycklar(konto.id);

  return {
    sessionVersion: uppdaterad.sessionVersion,
    id: uppdaterad.id,
    epost: uppdaterad.epost,
    namn: uppdaterad.namn,
    aktiv: uppdaterad.aktiv,
    senasteInloggning: uppdaterad.senasteInloggning?.toISOString() ?? null,
    skapadTidpunkt: uppdaterad.skapadTidpunkt.toISOString(),
    arAllowlist: arPlattformAdminEpost(uppdaterad.epost),
    bankidKopplad: Boolean(uppdaterad.personnummerNyckel),
  };
}

export async function bytLosenord(opts: {
  kontoId: string;
  nuvarande: string;
  nytt: string;
}): Promise<{ sessionVersion: number }> {
  const fel = valideraLosenordStyrka(opts.nytt);
  if (fel) throw new Error(fel);

  const konto = await prisma.konto.findUnique({ where: { id: opts.kontoId } });
  if (!konto) throw new Error("Kontot hittades inte.");
  if (!verifieraLosenord(opts.nuvarande, konto.losnordHash)) {
    throw new Error("Nuvarande lösenord stämmer inte.");
  }

  return prisma.konto.update({
    where: { id: konto.id },
    data: {
      losnordHash: hashLosenord(opts.nytt),
      sessionVersion: { increment: 1 },
    },
    select: { sessionVersion: true },
  });
}

const ATERSTALLNING_GILTIG_MS = 30 * 60 * 1000;
const ATERSTALLNING_PAUS_MS = 2 * 60 * 1000;

/**
 * Mejlar en engångslänk till kontots adress. Lösenordet ändras först när länken
 * används. Endast tokenens hash sparas och inget hemligt returneras.
 */
export async function begärAterstallning(opts: {
  epost: string;
  /** Måste komma från serverns konfiguration, aldrig från request-headers. */
  appUrl: string;
}): Promise<void> {
  const epost = normaliseraEpost(opts.epost);
  const konto = await prisma.konto.findUnique({ where: { epostNyckel: epost } });
  if (!konto || !konto.aktiv || konto.typ !== "STYRELSE") return;

  const nyligen = await prisma.losnordAterstallning.findFirst({
    where: {
      kontoId: konto.id,
      anvand: false,
      skapadTidpunkt: { gt: new Date(Date.now() - ATERSTALLNING_PAUS_MS) },
    },
  });
  if (nyligen) return;

  const token = skapaAterstallningsToken();
  await prisma.losnordAterstallning.create({
    data: {
      id: skapaId("reset"),
      kontoId: konto.id,
      tokenHash: hashToken(token),
      utgar: new Date(Date.now() + ATERSTALLNING_GILTIG_MS),
    },
  });

  // skickaMejlDirekt: länken ska inte sparas i databasens mejlutkorg.
  const mejl = await skickaMejlDirekt(
    byggAterstallningsMejl({
      epost: konto.epost,
      namn: konto.namn,
      länk: `${opts.appUrl.replace(/\/$/, "")}/konto/aterstall?token=${token}`,
      giltighet: "30 minuter",
    }),
  );
  if (mejl.via !== "resend" && mejl.via !== "smtp") {
    console.error("[auth] Återställningsmejlet levererades inte:", mejl.fel);
  }
}

export async function aterstallLosenordMedToken(opts: {
  token: string;
  nytt: string;
}): Promise<{ epost: string }> {
  const fel = valideraLosenordStyrka(opts.nytt);
  if (fel) throw new Error(fel);

  const ogiltig = "Länken är ogiltig eller har gått ut.";
  const rad = await prisma.losnordAterstallning.findUnique({
    where: { tokenHash: hashToken(opts.token) },
    include: { konto: true },
  });
  if (!rad || !rad.konto.aktiv) throw new Error(ogiltig);

  await prisma.$transaction(async (tx) => {
    // Villkorad uppdatering: två samtidiga anrop kan inte lösa in samma länk.
    const inlost = await tx.losnordAterstallning.updateMany({
      where: { id: rad.id, anvand: false, utgar: { gt: new Date() } },
      data: { anvand: true },
    });
    if (inlost.count !== 1) throw new Error(ogiltig);
    await tx.losnordAterstallning.updateMany({
      where: { kontoId: rad.kontoId, anvand: false },
      data: { anvand: true },
    });
    await tx.konto.update({
      where: { id: rad.kontoId },
      data: {
        losnordHash: hashLosenord(opts.nytt),
        sessionVersion: { increment: 1 },
      },
    });
  });

  return { epost: rad.konto.epost };
}

export async function signeraAvtalMedBankId(opts: {
  foreningId: string;
  signerNamn: string;
  personnummer: string;
  innehall: string;
}): Promise<ForeningServerDto> {
  const namn = opts.signerNamn.trim();
  if (!namn) throw new Error("Ange namn för BankID-signering.");
  if (!arGiltigtPersonnummer(opts.personnummer)) {
    throw new Error("Ange ett giltigt personnummer för den som ska signera.");
  }
  const personnummerNyckel = personnummerTillNyckel(opts.personnummer);
  if (!personnummerNyckel) {
    throw new Error("Kunde inte läsa personnummer från BankID.");
  }

  const rad = await prisma.forening.findUnique({
    where: { id: opts.foreningId },
  });
  if (!rad) throw new Error("Föreningen hittades inte.");
  kravAvtalsuppgifter(rad);

  // Demosignaturer räknas inte tillsammans med verifierade.
  const verifierade = normaliseraBankIdSignaturer(rad.avtalSignaturer).filter(
    (s) => s.verifierad,
  );
  // Två undertecknare måste ha sett samma uppgifter. Ett redan fullt avtal rörs inte.
  const tillagd = laggTillBankIdSignatur(
    harTillrackligaBankIdSignaturer(verifierade)
      ? verifierade
      : verifierade.filter((s) => s.innehall === opts.innehall),
    {
      namn,
      personnummerMaskerat: maskeraPersonnummer(opts.personnummer),
      personnummerNyckel,
      tidpunkt: new Date().toISOString(),
      part: "kund",
      verifierad: true,
      innehall: opts.innehall,
    },
  );
  if (!tillagd.ok) throw new Error(tillagd.fel);

  const klar = harTillrackligaBankIdSignaturer(tillagd.signaturer);
  const nu = new Date();
  const uppdaterad = await prisma.forening.update({
    where: { id: opts.foreningId },
    data: {
      avtalGodkant: klar ? true : rad.avtalGodkant,
      avtalGodkantTidpunkt: klar ? nu : rad.avtalGodkantTidpunkt,
      avtalBankidTidpunkt: nu,
      avtalBankidNamn: sammanfattaBankIdSignaturer(tillagd.signaturer),
      avtalSignaturer: avtalSignaturerTillJson(tillagd.signaturer),
    },
  });

  return tillDto(uppdaterad);
}
