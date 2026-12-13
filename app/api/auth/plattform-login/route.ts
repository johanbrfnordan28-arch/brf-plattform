import { NextResponse } from "next/server";
import { databasArKonfigurerad } from "@/lib/db";
import { loggaInPlattform } from "@/lib/auth/auth-tjanst";
import {
  bokaForsok,
  FOR_MANGA,
  inloggningsGranser,
} from "@/lib/begransning-server";
import { skrivSessionCookie } from "@/lib/auth/session";
import { hamtaRequestMeta } from "@/lib/auth/server-hjalp";
import {
  skapaPlattformDemoSession,
  verifieraPlattformDemoInloggning,
} from "@/lib/auth/plattform-demo-login";

export async function POST(req: Request) {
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

    // Demoläge / mässa — när Vercel saknar DATABASE_URL.
    if (!databasArKonfigurerad()) {
      const demo = verifieraPlattformDemoInloggning(body.epost, body.losenord);
      if (!demo) {
        return NextResponse.json(
          { fel: "Fel e-post eller kod." },
          { status: 401 },
        );
      }
      await lamnaTillbaka();
      const { token } = skapaPlattformDemoSession(demo);
      await skrivSessionCookie(token);
      return NextResponse.json({
        ok: true,
        typ: "PLATTFORM",
        epost: demo.epost,
        demoLage: true,
      });
    }

    const resultat = await loggaInPlattform({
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
      typ: "PLATTFORM",
      epost: body.epost.trim().toLowerCase(),
    });
  } catch (e) {
    return NextResponse.json(
      { fel: e instanceof Error ? e.message : "Inloggning misslyckades." },
      { status: 401 },
    );
  }
}
