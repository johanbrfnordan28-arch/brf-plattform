import { NextResponse } from "next/server";
import { arGiltigEpost } from "@/lib/auth/epost";
import { skickaMejl } from "@/lib/auth/mejl";
import { hamtaRequestMeta } from "@/lib/auth/server-hjalp";
import {
  FOR_MANGA,
  inomGranser,
  TIMME,
} from "@/lib/begransning-server";
import { databasArKonfigurerad, prisma } from "@/lib/db";
import {
  arGiltigOrsak,
  arGiltigPrioritet,
} from "@/lib/felanmalan/felanmalan-typer";
import {
  listaFelanmalan,
  skapaFelanmalan,
} from "@/lib/felanmalan/felanmalan-server";
import { byggFelanmalanMejl } from "@/lib/felanmalan/felanmalan-mejl";
import { harStyrelseBehorighet } from "@/lib/auth/styrelse-behorighet";

export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  if (!databasArKonfigurerad()) {
    return NextResponse.json(
      { fel: "Databasen är inte konfigurerad." },
      { status: 503 },
    );
  }
  const { id } = await ctx.params;
  if (!(await harStyrelseBehorighet(req, id)).ok) {
    return NextResponse.json({ fel: "Saknar behörighet." }, { status: 403 });
  }
  const arenden = await listaFelanmalan(id);
  return NextResponse.json({ arenden });
}

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  if (!databasArKonfigurerad()) {
    return NextResponse.json(
      {
        fel: "Felanmälan sparas när databasen är konfigurerad. Kontakta styrelsen direkt.",
      },
      { status: 503 },
    );
  }

  const { id } = await ctx.params;
  try {
    const body = (await req.json()) as {
      rubrik?: string;
      beskrivning?: string;
      medlemNamn?: string;
      medlemEpost?: string;
      medlemTelefon?: string;
      lagenhetsnummer?: string;
      prioritet?: string;
      orsak?: string;
      debiteringKan?: boolean;
      debiteringAnteckning?: string;
      nyckelPlats?: string;
      boendeEjHemma?: boolean;
    };

    if (!body.rubrik?.trim() || !body.beskrivning?.trim()) {
      return NextResponse.json(
        { fel: "Ange rubrik och beskrivning av felet." },
        { status: 400 },
      );
    }
    if (!body.medlemNamn?.trim() || !body.medlemEpost?.trim()) {
      return NextResponse.json(
        { fel: "Ange namn och e-post så vi kan återkoppla." },
        { status: 400 },
      );
    }

    const langder: [string | undefined, number][] = [
      [body.rubrik, 150],
      [body.beskrivning, 5000],
      [body.medlemNamn, 100],
      [body.medlemTelefon, 40],
      [body.lagenhetsnummer, 40],
      [body.debiteringAnteckning, 1000],
      [body.nyckelPlats, 500],
    ];
    if (
      langder.some(([v, max]) => (v?.length ?? 0) > max) ||
      !arGiltigEpost(body.medlemEpost)
    ) {
      return NextResponse.json(
        { fel: "Kontrollera e-postadressen och korta ner långa fält." },
        { status: 400 },
      );
    }
    const { ip } = hamtaRequestMeta(req);
    if (
      !(await inomGranser([
        { nyckel: `felanmalan-ip:${ip}`, max: 10, fonsterMs: TIMME },
        { nyckel: `felanmalan:${id}`, max: 30, fonsterMs: TIMME },
      ]))
    ) {
      return NextResponse.json({ fel: FOR_MANGA }, { status: 429 });
    }

    const prioritet =
      body.prioritet && arGiltigPrioritet(body.prioritet)
        ? body.prioritet
        : "normal";
    const orsak =
      body.orsak && arGiltigOrsak(body.orsak) ? body.orsak : "ovrigt";

    const arende = await skapaFelanmalan({
      foreningId: id,
      rubrik: body.rubrik,
      beskrivning: body.beskrivning,
      medlemNamn: body.medlemNamn,
      medlemEpost: body.medlemEpost,
      medlemTelefon: body.medlemTelefon,
      lagenhetsnummer: body.lagenhetsnummer,
      prioritet,
      orsak,
      debiteringKan: body.debiteringKan,
      debiteringAnteckning: body.debiteringAnteckning,
      nyckelPlats: body.nyckelPlats,
      boendeEjHemma: body.boendeEjHemma,
    });

    const forening = await prisma.forening.findUnique({ where: { id } });
    const mottagare =
      forening?.epost?.trim() ||
      process.env.FELANMALAN_FALLBACK_EPOST?.trim() ||
      "";
    // Eget tak, så att andra utskick inte kan tysta felanmälningarna. Reservadressen
    // delas av många föreningar och undantas. Ärendet sparas även om mejlet stoppas.
    const inomTaket =
      !forening?.epost?.trim() ||
      (await inomGranser([
        { nyckel: `felanmalan-till:${mottagare}`, max: 50, fonsterMs: 24 * TIMME },
      ]));
    // arGiltigEpost: en adresslista skulle gå förbi taket.
    if (arGiltigEpost(mottagare) && inomTaket) {
      const bas =
        process.env.NEXT_PUBLIC_APP_URL?.trim()?.replace(/\/$/, "") ??
        new URL(req.url).origin;
      const mejl = byggFelanmalanMejl({
        foreningsNamn: forening?.namn ?? "Föreningen",
        arende,
        styrelsePanelUrl: `${bas}/forening/felanmalan`,
      });
      await skickaMejl({
        till: mottagare,
        amne: mejl.amne,
        brodtext: mejl.brodtext,
        replyTo: arende.medlemEpost,
      });
    }

    return NextResponse.json({ ok: true, arende });
  } catch (e) {
    return NextResponse.json(
      { fel: e instanceof Error ? e.message : "Kunde inte skapa ärendet." },
      { status: 400 },
    );
  }
}
