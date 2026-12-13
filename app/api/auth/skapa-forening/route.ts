import { enRad } from "@/lib/auth/epost";
import { hamtaRequestMeta } from "@/lib/auth/server-hjalp";
import { FOR_MANGA, inomGranser, TIMME } from "@/lib/begransning-server";
import { NextResponse } from "next/server";
import { databasArKonfigurerad } from "@/lib/db";
import { skapaForeningMedKonto } from "@/lib/auth/auth-tjanst";
import { lasSession } from "@/lib/auth/session";
import { mejlSkickades } from "@/lib/auth/mejl-konfiguration";

function basUrlFranRequest(req: Request): string {
  const env = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (env) return env.replace(/\/$/, "");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") || "http";
  if (host) return `${proto}://${host}`;
  return "http://127.0.0.1:3010";
}

/** Skapa förening + styrelsekonto; tillfälligt lösenord går endast via mejl. */
export async function POST(req: Request) {
  if (!databasArKonfigurerad()) {
    return NextResponse.json(
      {
        fel:
          "Databasen är inte konfigurerad. Sätt DATABASE_URL (lokalt SQLite eller Postgres på Vercel).",
      },
      { status: 503 },
    );
  }

  const { ip } = hamtaRequestMeta(req);
  if (
    !(await inomGranser([
      { nyckel: `skapa:konto:${ip}`, max: 10, fonsterMs: TIMME },
    ]))
  ) {
    return NextResponse.json({ fel: FOR_MANGA }, { status: 429 });
  }

  try {
    const body = (await req.json()) as {
      foreningId?: string;
      foreningsNamn?: string;
      skapareNamn?: string;
      skapareEpost?: string;
      skapareRoll?: string;
      villkorVersion?: string;
      organisationsnummer?: string;
      postadress?: string;
      postnummer?: string;
      ort?: string;
    };

    if (
      !body.foreningId?.trim() ||
      !body.foreningsNamn?.trim() ||
      !body.skapareNamn?.trim() ||
      !body.skapareEpost?.trim()
    ) {
      return NextResponse.json(
        { fel: "Fyll i föreningsnamn, ditt namn och e-post." },
        { status: 400 },
      );
    }

    // Mejlet går till en adress som ingen har bevisat att de äger.
    const epost = body.skapareEpost.trim();
    if (
      !(await inomGranser([
        { nyckel: `skapa-till:${epost}`, max: 3, fonsterMs: 24 * TIMME },
      ]))
    ) {
      return NextResponse.json({ fel: FOR_MANGA }, { status: 429 });
    }

    const session = await lasSession();
    const resultat = await skapaForeningMedKonto({
      foreningId: body.foreningId.trim(),
      foreningsNamn: enRad(body.foreningsNamn, 120),
      skapareNamn: enRad(body.skapareNamn),
      skapareEpost: epost,
      skapareRoll: body.skapareRoll?.trim() || "Ordförande",
      villkorVersion: body.villkorVersion?.trim() ?? "",
      basUrl: basUrlFranRequest(req),
      inloggadKontoId: session?.kontoId ?? null,
      organisationsnummer: body.organisationsnummer?.trim() ?? "",
      postadress: body.postadress?.trim() ?? "",
      postnummer: body.postnummer?.trim() ?? "",
      ort: body.ort?.trim() ?? "",
    });

    return NextResponse.json({
      forening: resultat.forening,
      accessNyckel: resultat.accessNyckel,
      epost: resultat.epost,
      nyttKonto: resultat.nyttKonto,
      mejlVia: resultat.mejlVia,
      aterkopplad: resultat.aterkopplad === true,
      meddelande: resultat.aterkopplad
        ? `Föreningen «${resultat.forening.namn}» fanns redan — den är nu hämtad till den här webbläsaren. Logga in via testperiod med samma e-post.`
        : !resultat.nyttKonto
          ? "Föreningen är kopplad till ditt befintliga konto — logga in med samma e-post och lösenord."
          : mejlSkickades(resultat.mejlVia)
            ? "Lösenordet har skickats till din e-post."
            : "Lösenordet kunde inte mejlas just nu. Använd «Glömt lösenord» senare eller kontakta support.",
    });
  } catch (e) {
    return NextResponse.json(
      { fel: e instanceof Error ? e.message : "Kunde inte skapa föreningen." },
      { status: 400 },
    );
  }
}
