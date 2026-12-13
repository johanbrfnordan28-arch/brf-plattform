/**
 * Klient: skapa förening lokalt + konto/lösenord på servern.
 * Om databasen saknas på servern skapas föreningen ändå lokalt.
 */

import {
  finnForeningMedNamn,
  skapaForeningIdFranNamn,
  skapaNyForening,
  type ForeningProfil,
} from "@/lib/forening-registry";
import { sparaServerAccessNyckel } from "@/lib/forening-server-sync";
import {
  skapaTomStyrelseLedamot,
  type StyrelseRoll,
} from "@/lib/styrelse-ledamot";
import {
  genereraLokalLosenord,
  hamtaLokalKonto,
  sparaLokalKonto,
} from "@/lib/auth/lokal-konto";
import { sparaLokalSession } from "@/lib/auth/lokal-session";
import { markeraStyrelsemassaLeadLokalSomSkapadeTest } from "@/lib/styrelsemassa-lager";
import {
  appliceraForeningStartData,
  type ForeningStartGrund,
} from "@/lib/forening-start-data";

async function etableraKontoEfterSkapa(opts: {
  epost: string;
  losenord: string;
  foreningId: string;
  namn: string;
  roll: string;
}): Promise<void> {
  const epost = opts.epost.trim().toLowerCase();
  sparaLokalSession({
    epost,
    foreningId: opts.foreningId,
    namn: opts.namn,
    inloggadTidpunkt: new Date().toISOString(),
  });
  // Lösenord sparas bara i demoläge; med databas finns kontot på servern.
  if (opts.losenord) {
    sparaLokalKonto({
      epost,
      losenord: opts.losenord,
      foreningId: opts.foreningId,
      namn: opts.namn,
      roll: opts.roll,
    });
  }
}

export type SkapaForeningMedKontoResultat = {
  profil: ForeningProfil;
  /** Endast demoläge: lösenordet skapat i webbläsaren. Annars tomt. */
  tillfalligtLosenord: string;
  /** Nytt serverkonto — lösenordet har gått via mejl. */
  losenordViaMejl: boolean;
  mejlVia: "resend" | "smtp" | "outbox" | "lokal";
  meddelande: string;
  epost: string;
};

function forstaAdress(grund: ForeningStartGrund): string {
  return grund.adresser.map((a) => a.trim()).find(Boolean) ?? "";
}

function skapaLokalProfil(opts: {
  namn: string;
  foreningId: string;
  skapareNamn: string;
  skapareEpost: string;
  skapareRoll: string;
  startGrund: ForeningStartGrund;
}): ForeningProfil {
  const ledamot = skapaTomStyrelseLedamot({
    namn: opts.skapareNamn,
    roll: opts.skapareRoll,
    epost: opts.skapareEpost,
  });
  const profil = skapaNyForening(opts.namn, {
    id: opts.foreningId,
    synkaServer: false,
    epost: opts.skapareEpost,
    kontaktperson: opts.skapareNamn,
    styrelseledamoter: [ledamot],
    organisationsnummer: opts.startGrund.organisationsnummer,
    postadress: forstaAdress(opts.startGrund),
    postnummer: opts.startGrund.postnummer,
    ort: opts.startGrund.ort,
    antalLagenheter: opts.startGrund.antalLagenheter,
    antalVaningar: opts.startGrund.antalVaningar,
    grundinfoPaborjad: true,
  });
  return appliceraForeningStartData(profil, opts.startGrund);
}

function hamtaEllerSkapaLokalProfil(opts: {
  namn: string;
  foreningId: string;
  skapareNamn: string;
  skapareEpost: string;
  skapareRoll: string;
  startGrund: ForeningStartGrund;
}): ForeningProfil {
  const befintlig = finnForeningMedNamn(opts.namn);
  if (befintlig) {
    return appliceraForeningStartData(befintlig, opts.startGrund, {
      baraOmTom: true,
    });
  }
  return skapaLokalProfil(opts);
}

export async function skapaForeningMedKontoKlient(opts: {
  foreningsNamn: string;
  skapareNamn: string;
  skapareEpost: string;
  skapareRoll: StyrelseRoll | string;
  villkorVersion: string;
  startGrund: ForeningStartGrund;
}): Promise<SkapaForeningMedKontoResultat> {
  const namn = opts.foreningsNamn.trim();
  const skapareNamn = opts.skapareNamn.trim();
  const skapareEpost = opts.skapareEpost.trim();
  const skapareRoll = opts.skapareRoll;
  const foreningId = skapaForeningIdFranNamn(namn);

  let res: Response | null = null;
  let data: {
    fel?: string;
    accessNyckel?: string;
    nyttKonto?: boolean;
    mejlVia?: "resend" | "outbox";
    meddelande?: string;
    epost?: string;
    aterkopplad?: boolean;
    forening?: { id: string; namn: string };
  } = {};

  try {
    res = await fetch("/api/auth/skapa-forening", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        foreningId,
        foreningsNamn: namn,
        skapareNamn,
        skapareEpost,
        skapareRoll,
        villkorVersion: opts.villkorVersion,
        organisationsnummer: opts.startGrund.organisationsnummer,
        postadress: forstaAdress(opts.startGrund),
        postnummer: opts.startGrund.postnummer,
        ort: opts.startGrund.ort,
      }),
    });
    data = (await res.json()) as typeof data;
  } catch {
    res = null;
  }

  const databasSaknas =
    !res ||
    res.status === 503 ||
    (typeof data.fel === "string" &&
      /databas/i.test(data.fel));

  if (databasSaknas) {
    const tillfalligtLosenord = genereraLokalLosenord(12);
    const profil = skapaLokalProfil({
      namn,
      foreningId,
      skapareNamn,
      skapareEpost,
      skapareRoll,
      startGrund: opts.startGrund,
    });
    markeraStyrelsemassaLeadLokalSomSkapadeTest({
      epost: skapareEpost,
      foreningId: profil.id,
    });

    const mejlVia: SkapaForeningMedKontoResultat["mejlVia"] = "lokal";
    const meddelande =
      "Föreningen sparades i den här webbläsaren. Spara lösenordet nedan — det behövs för inloggning.";

    const slutligtLosenord =
      hamtaLokalKonto(skapareEpost, profil.id)?.losenord ?? tillfalligtLosenord;

    await etableraKontoEfterSkapa({
      epost: skapareEpost,
      losenord: slutligtLosenord,
      foreningId: profil.id,
      namn: skapareNamn,
      roll: String(skapareRoll),
    });

    return {
      profil,
      tillfalligtLosenord: slutligtLosenord,
      losenordViaMejl: false,
      mejlVia,
      meddelande,
      epost: skapareEpost.toLowerCase(),
    };
  }

  if (!res?.ok) {
    throw new Error(data.fel || "Kunde inte skapa föreningen på servern.");
  }

  const serverForeningId = data.forening?.id || foreningId;
  const profil = hamtaEllerSkapaLokalProfil({
    namn,
    foreningId: serverForeningId,
    skapareNamn,
    skapareEpost,
    skapareRoll,
    startGrund: opts.startGrund,
  });

  if (data.accessNyckel) {
    sparaServerAccessNyckel(profil.id, data.accessNyckel);
  }

  const klientMeddelande =
    data.meddelande ||
    (data.aterkopplad
      ? `Föreningen «${namn}» är hämtad till den här webbläsaren.`
      : "");

  await etableraKontoEfterSkapa({
    epost: skapareEpost,
    losenord: "",
    foreningId: profil.id,
    namn: skapareNamn,
    roll: String(skapareRoll),
  });

  markeraStyrelsemassaLeadLokalSomSkapadeTest({
    epost: skapareEpost,
    foreningId: profil.id,
  });

  return {
    profil,
    tillfalligtLosenord: "",
    losenordViaMejl: data.nyttKonto === true,
    mejlVia: data.mejlVia || "outbox",
    meddelande: klientMeddelande,
    epost: data.epost || skapareEpost.toLowerCase(),
  };
}
