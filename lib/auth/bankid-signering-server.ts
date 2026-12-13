import { createHash } from "node:crypto";
import type { SigneringsAvsikt } from "@/lib/bankid-avsikt";
import { signeraAvtalMedBankId } from "@/lib/auth/auth-tjanst";
import { personnummerTillNyckel } from "@/lib/auth/personnummer-nyckel";
import { lasSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { kravAvtalsuppgifter } from "@/lib/forening-server";
import {
  lasDriftTjanstState,
  sparaDriftTjanstState,
} from "@/lib/drift-tjanst-server";
import {
  baraVerifieradeSignaturer,
  hamtaAvtalViaToken,
  hamtaUppdragViaToken,
  kvitteraUppdragIState,
  signeraDriftAvtalIState,
} from "@/lib/drift-tjanst-logik";
import {
  arGiltigtPersonnummer,
  maskeraPersonnummer,
} from "@/lib/personnummer-format";

/** Visas i BankID-appen och jämförs efteråt, så att ändrat innehåll stoppas. */
function kontrollsumma(innehall: unknown[]): string {
  return createHash("sha256")
    .update(JSON.stringify(innehall))
    .digest("hex")
    .slice(0, 16);
}

/**
 * Kontrollerar att avsikten får signeras av den som anropar och ger texten som
 * visas i BankID-appen. Körs både före och efter BankID.
 */
export async function kontrolleraSignering(
  avsikt: SigneringsAvsikt,
): Promise<string> {
  const forening = await prisma.forening.findUnique({
    where: { id: avsikt.foreningId },
  });
  if (!forening || forening.borttagenTidpunkt) {
    throw new Error("Föreningen hittades inte.");
  }

  const forForeningen =
    avsikt.typ === "kund-avtal" ||
    (avsikt.typ === "drift-avtal" && avsikt.part === "forening");
  if (forForeningen) {
    const session = await lasSession();
    if (session?.typ !== "STYRELSE" || session.foreningId !== avsikt.foreningId) {
      throw new Error("Logga in som styrelse för föreningen innan ni signerar.");
    }
  }
  if (avsikt.typ === "kund-avtal") {
    kravAvtalsuppgifter(forening);
    const summa = kontrollsumma([
      forening.namn,
      forening.organisationsnummer,
      forening.epost,
      forening.kontaktperson,
      forening.postadress,
      forening.postnummer,
      forening.ort,
    ]);
    return `Jag signerar årsavtalet för ${forening.namn} med Styrelse-Navet. Kontrollsumma ${summa}.`;
  }

  const state = await lasDriftTjanstState(avsikt.foreningId);
  if (!state) throw new Error("Länken är ogiltig.");

  if (avsikt.typ === "kvittens") {
    const uppdrag = hamtaUppdragViaToken(state, avsikt.token);
    if (!uppdrag) throw new Error("Länken är ogiltig.");
    const summa = kontrollsumma([
      uppdrag.id,
      uppdrag.utforandedatum,
      uppdrag.anteckning,
      state.avtal.find((a) => a.id === uppdrag.avtalId)?.schemaPunkter,
      avsikt.punkter,
      avsikt.personalNamn,
      avsikt.personalByte,
      avsikt.underentreprenorNamn,
    ]);
    return `Jag kvitterar uppdraget ${uppdrag.utforandedatum} åt ${forening.namn}. Kontrollsumma ${summa}.`;
  }

  const avtal = hamtaAvtalViaToken(state, avsikt.token);
  if (!avtal) throw new Error("Länken är ogiltig.");
  const summa = kontrollsumma([
    avtal.id,
    avtal.roll,
    avtal.schemaPunkter,
    avtal.offertMeddelande,
    avtal.entreprenorNamn,
    avtal.entreprenorEpost,
    avtal.kravBankIdKvittens,
  ]);
  return `Jag signerar avtalet mellan ${forening.namn} och ${avtal.entreprenorNamn}. Kontrollsumma ${summa}.`;
}

/** Sparar en signatur. Identiteten måste komma från Iduras verifierade token. */
export async function sparaVerifieradSignering(
  avsikt: SigneringsAvsikt,
  identitet: { personnummer: string; namn: string },
  visadText: string | undefined,
): Promise<void> {
  const text = await kontrolleraSignering(avsikt);
  if (text !== visadText) {
    throw new Error(
      "Innehållet ändrades under signeringen. Ladda om sidan och signera igen.",
    );
  }
  const { personnummer, namn } = identitet;
  if (!arGiltigtPersonnummer(personnummer)) {
    throw new Error("BankID gav inget giltigt personnummer.");
  }

  if (avsikt.typ === "kund-avtal") {
    await signeraAvtalMedBankId({
      foreningId: avsikt.foreningId,
      signerNamn: namn,
      personnummer,
      innehall: text,
    });
    return;
  }

  const state = await lasDriftTjanstState(avsikt.foreningId);
  if (!state) throw new Error("Länken är ogiltig.");
  const resultat =
    avsikt.typ === "kvittens"
      ? kvitteraUppdragIState(state, avsikt.token, {
          namn,
          metod: "bankid",
          genomfordaPunktIds: avsikt.punkter,
          personnummerMaskerat: maskeraPersonnummer(personnummer),
          personalNamn: avsikt.personalNamn,
          personalByte: avsikt.personalByte,
          anvanderUnderentreprenor: avsikt.anvanderUnderentreprenor,
          underentreprenorNamn: avsikt.underentreprenorNamn,
        })
      : signeraDriftAvtalIState(baraVerifieradeSignaturer(state), avsikt.token, {
          namn,
          personnummerMaskerat: maskeraPersonnummer(personnummer),
          personnummerNyckel: personnummerTillNyckel(personnummer)!,
          tidpunkt: new Date().toISOString(),
          part: avsikt.part,
          verifierad: true,
        });
  if (!resultat.ok) throw new Error(resultat.fel);
  await sparaDriftTjanstState(avsikt.foreningId, resultat.state);
}
