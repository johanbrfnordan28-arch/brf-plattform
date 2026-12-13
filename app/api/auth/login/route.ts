import { NextResponse } from "next/server";
import { databasArKonfigurerad } from "@/lib/db";
import { loggaInStyrelse } from "@/lib/auth/auth-tjanst";
import {
  bokaForsok,
  FOR_MANGA,
  inloggningsGranser,
} from "@/lib/begransning-server";
import { skrivSessionCookie } from "@/lib/auth/session";
import { hamtaRequestMeta } from "@/lib/auth/server-hjalp";

export async function POST(req: Request) {
  if (!databasArKonfigurerad()) {
    return NextResponse.json(
      { fel: "Databasen är inte konfigurerad." },
      { status: 503 },
    );
  }

  try {
    const body = (await req.json()) as {
      epost?: string;
      losenord?: string;
    };
    if (!body.epost?.trim() || !body.losenord) {
      return NextResponse.json(
        { fel: "Ange e-post och lösenord." },
        { status: 400 },
      );
    }

    const meta = hamtaRequestMeta(req);
    const lamnaTillbaka = await bokaForsok(
      await inloggningsGranser(body.epost, meta.ip),
    );
    if (!lamnaTillbaka) {
      return NextResponse.json({ fel: FOR_MANGA }, { status: 429 });
    }
    const resultat = await loggaInStyrelse({
      epost: body.epost,
      losenord: body.losenord,
      ...meta,
    });
    await lamnaTillbaka();
    const { lasOchRensaIduraPending } = await import(
      "@/lib/auth/idura-oauth-cookies"
    );
    const { kopplaPersonnummerTillKonto } = await import(
      "@/lib/auth/auth-tjanst"
    );
    const pending = await lasOchRensaIduraPending();
    if (pending?.personnummerNyckel) {
      try {
        await kopplaPersonnummerTillKonto({
          kontoId: resultat.session.kontoId,
          personnummerNyckel: pending.personnummerNyckel,
        });
      } catch (e) {
        return NextResponse.json(
          {
            fel:
              e instanceof Error
                ? e.message
                : "Kunde inte koppla BankID till kontot.",
          },
          { status: 409 },
        );
      }
    }
    await skrivSessionCookie(resultat.token);

    return NextResponse.json({
      ok: true,
      foreningId: resultat.foreningId,
      forening: resultat.forening,
      accessNyckel: resultat.accessNyckel,
      epost: body.epost.trim().toLowerCase(),
      typ: "STYRELSE",
    });
  } catch (e) {
    return NextResponse.json(
      { fel: e instanceof Error ? e.message : "Inloggning misslyckades." },
      { status: 401 },
    );
  }
}
