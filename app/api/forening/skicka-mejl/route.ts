import { NextResponse } from "next/server";
import { databasArKonfigurerad } from "@/lib/db";
import { arGiltigEpost, enRad } from "@/lib/auth/epost";
import { skickaMejl } from "@/lib/auth/mejl";
import { hamtaRequestMeta } from "@/lib/auth/server-hjalp";
import {
  farSkickaFritext,
  farSkickaMejl,
  FRITEXT_KRAVER_AVTAL,
  MEJL_KRAVER_INLOGGNING,
} from "@/lib/auth/styrelse-behorighet";
import {
  FOR_MANGA,
  inomGranser,
  mejlTillGrans,
  TIMME,
} from "@/lib/begransning-server";

/** Styrelsens utskick till en mottagare. Kräver inloggning och signerat avtal. */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      foreningId?: string;
      till?: string;
      amne?: string;
      brodtext?: string;
    };

    if (!databasArKonfigurerad()) {
      return NextResponse.json({
        ok: true,
        via: "demo",
        meddelande: "Databas saknas — mejlet loggas lokalt i klienten.",
      });
    }

    const foreningId =
      typeof body.foreningId === "string" ? body.foreningId.trim() : "";
    if (!foreningId || !(await farSkickaMejl(foreningId))) {
      return NextResponse.json({ fel: MEJL_KRAVER_INLOGGNING }, { status: 403 });
    }

    if (!(await farSkickaFritext(foreningId))) {
      return NextResponse.json({ fel: FRITEXT_KRAVER_AVTAL }, { status: 403 });
    }

    const till = typeof body.till === "string" ? body.till.trim() : "";
    const amne = enRad(body.amne, 200);
    const brodtext =
      typeof body.brodtext === "string" ? body.brodtext.trim() : "";
    if (!arGiltigEpost(till) || !amne || !brodtext || brodtext.length > 20_000) {
      return NextResponse.json(
        { fel: "Ange en mottagare, ämne och text." },
        { status: 400 },
      );
    }

    // Gränserna per ip och mottagare håller även med många föreningar.
    const { ip } = hamtaRequestMeta(request);
    if (
      !(await inomGranser([
        { nyckel: `mejl-forening:${foreningId}`, max: 30, fonsterMs: TIMME },
        { nyckel: `mejl-ip:${ip}`, max: 30, fonsterMs: TIMME },
        mejlTillGrans(till),
      ]))
    ) {
      return NextResponse.json({ fel: FOR_MANGA }, { status: 429 });
    }

    const resultat = await skickaMejl({ till, amne, brodtext });
    return NextResponse.json({ ok: true, via: resultat.via, id: resultat.id });
  } catch (error) {
    console.error("[skicka-mejl]", error);
    return NextResponse.json(
      { fel: "Kunde inte skicka mejl." },
      { status: 500 },
    );
  }
}
