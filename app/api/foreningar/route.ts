import { hamtaRequestMeta } from "@/lib/auth/server-hjalp";
import { lasSession } from "@/lib/auth/session";
import { FOR_MANGA, inomGranser, TIMME } from "@/lib/begransning-server";
import { NextResponse } from "next/server";
import {
  skapaForeningPaServer,
  type ForeningUpsertInput,
} from "@/lib/forening-server";

export const runtime = "nodejs";

/** Speglar en förening från webbläsaren. Nya styrelser går via /api/auth/skapa-forening. */
export async function POST(request: Request) {
  if (!(await lasSession())) {
    return NextResponse.json({ fel: "Logga in först." }, { status: 401 });
  }
  const { ip } = hamtaRequestMeta(request);
  if (
    !(await inomGranser([
      { nyckel: `skapa:server:${ip}`, max: 20, fonsterMs: TIMME },
    ]))
  ) {
    return NextResponse.json({ fel: FOR_MANGA }, { status: 429 });
  }

  try {
    const body = (await request.json()) as ForeningUpsertInput;
    if (!body?.id || !body?.namn) {
      return NextResponse.json(
        { fel: "id och namn krävs." },
        { status: 400 },
      );
    }
    const { dto, accessNyckel } = await skapaForeningPaServer(body);
    return NextResponse.json({ forening: dto, accessNyckel }, { status: 201 });
  } catch (e) {
    const meddelande = e instanceof Error ? e.message : "Kunde inte skapa.";
    const status = meddelande.includes("finns redan")
      ? 409
      : meddelande.startsWith("Ogiltigt")
        ? 400
        : 500;
    return NextResponse.json({ fel: meddelande }, { status });
  }
}
