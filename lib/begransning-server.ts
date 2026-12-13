/**
 * Spärr mot för många försök i ett glidande tidsfönster. Räknas i databasen,
 * eftersom varje serverinstans på Vercel har eget minne.
 */
import { createHash } from "crypto";
import { databasArKonfigurerad, prisma } from "@/lib/db";
import { skapaId } from "@/lib/auth/session";

export type Grans = { nyckel: string; max: number; fonsterMs: number };

export const MINUT = 60 * 1000;
export const TIMME = 60 * MINUT;
export const FOR_MANGA = "För många försök. Vänta en stund och försök igen.";

// shortcut: utan databas (demoläge) räknas bara per serverinstans.
const iMinnet = new Map<string, number[]>();

function hashNyckel(nyckel: string): string {
  return createHash("sha256").update(nyckel.toLowerCase()).digest("hex");
}

/**
 * Bokar ett försök mot alla gränser. null = spärrad. Annars en funktion som
 * lämnar tillbaka försöket (t.ex. efter lyckad inloggning).
 * Raden skrivs före räkningen, så parallella anrop inte kan smita förbi.
 */
export async function bokaForsok(
  granser: Grans[],
): Promise<(() => Promise<void>) | null> {
  const bokade: (() => Promise<unknown>)[] = [];
  const lamnaTillbaka = async () => {
    await Promise.all(bokade.map((ta) => ta()));
  };

  for (const g of granser) {
    const nyckel = hashNyckel(g.nyckel);
    const sedan = Date.now() - g.fonsterMs;
    let antal: number;
    if (databasArKonfigurerad()) {
      const id = skapaId("sparr");
      await prisma.begransning.create({ data: { id, nyckel } });
      bokade.push(() => prisma.begransning.deleteMany({ where: { id } }));
      antal = await prisma.begransning.count({
        where: { nyckel, tidpunkt: { gt: new Date(sedan) } },
      });
    } else {
      const nu = Date.now();
      const lista = (iMinnet.get(nyckel) ?? []).filter((t) => t > sedan);
      lista.push(nu);
      iMinnet.set(nyckel, lista);
      bokade.push(async () => {
        const i = lista.indexOf(nu);
        if (i >= 0) lista.splice(i, 1);
      });
      antal = lista.length;
    }
    if (antal > g.max) {
      await lamnaTillbaka();
      return null;
    }
  }
  return lamnaTillbaka;
}

/** Har kontot loggat in från adressen de senaste 30 dagarna? */
async function arKandAdress(epost: string, ip: string): Promise<boolean> {
  if (!ip || !databasArKonfigurerad()) return false;
  const rad = await prisma.inloggningsHistorik.findFirst({
    where: {
      epost,
      ip: ip.slice(0, 120),
      lyckad: true,
      tidpunkt: { gt: new Date(Date.now() - 30 * 24 * TIMME) },
    },
    select: { id: true },
  });
  return rad !== null;
}

/**
 * Gränser för inloggning: per konto+adress, per adress och (högre) per konto.
 * Kontogränsen gäller inte en känd adress, så att en utomstående inte kan
 * låsa ute ägaren genom att gissa fel från andra håll.
 */
export async function inloggningsGranser(
  epost: string,
  ip: string,
): Promise<Grans[]> {
  const e = epost.trim().toLowerCase();
  const granser: Grans[] = [
    { nyckel: `login:${e}:${ip}`, max: 5, fonsterMs: 15 * MINUT },
    { nyckel: `login-ip:${ip}`, max: 30, fonsterMs: 15 * MINUT },
  ];
  if (!(await arKandAdress(e, ip))) {
    granser.push({ nyckel: `login-konto:${e}`, max: 30, fonsterMs: TIMME });
  }
  return granser;
}

/** Tak per mottagare, gemensamt för utskick med fri text. */
export function mejlTillGrans(till: string): Grans {
  return { nyckel: `mejl-till:${till.trim()}`, max: 20, fonsterMs: 24 * TIMME };
}

/** För anrop utan «lämna tillbaka»: true om anropet ryms inom alla gränser. */
export async function inomGranser(granser: Grans[]): Promise<boolean> {
  return (await bokaForsok(granser)) !== null;
}

export async function rensaGamlaForsok(): Promise<void> {
  await prisma.begransning.deleteMany({
    where: { tidpunkt: { lt: new Date(Date.now() - 24 * TIMME) } },
  });
}
