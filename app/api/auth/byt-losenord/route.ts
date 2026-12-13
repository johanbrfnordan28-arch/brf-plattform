import { NextResponse } from "next/server";
import { databasArKonfigurerad } from "@/lib/db";
import { bytLosenord } from "@/lib/auth/auth-tjanst";
import { fornyaSessionCookie, lasSession } from "@/lib/auth/session";
import { bokaForsok, FOR_MANGA, MINUT } from "@/lib/begransning-server";

export async function POST(req: Request) {
  if (!databasArKonfigurerad()) {
    return NextResponse.json(
      { fel: "Databasen är inte konfigurerad." },
      { status: 503 },
    );
  }

  const session = await lasSession();
  if (!session) {
    return NextResponse.json({ fel: "Du är inte inloggad." }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      nuvarande?: string;
      nytt?: string;
    };
    if (!body.nuvarande || !body.nytt) {
      return NextResponse.json(
        { fel: "Ange nuvarande och nytt lösenord." },
        { status: 400 },
      );
    }
    // En stulen session ska inte kunna gissa sig till lösenordet.
    const lamnaTillbaka = await bokaForsok([
      { nyckel: `byt-losenord:${session.kontoId}`, max: 5, fonsterMs: 15 * MINUT },
    ]);
    if (!lamnaTillbaka) {
      return NextResponse.json({ fel: FOR_MANGA }, { status: 429 });
    }
    const { sessionVersion } = await bytLosenord({
      kontoId: session.kontoId,
      nuvarande: body.nuvarande,
      nytt: body.nytt,
    });
    await lamnaTillbaka();
    await fornyaSessionCookie(session, sessionVersion);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      { fel: e instanceof Error ? e.message : "Kunde inte byta lösenord." },
      { status: 400 },
    );
  }
}
