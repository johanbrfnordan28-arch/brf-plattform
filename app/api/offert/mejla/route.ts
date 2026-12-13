import { NextResponse } from "next/server";
import {
  hamtaOffertKontaktperson,
} from "@/lib/kontakt-epost";
import {
  byggOffertForfraganMejl,
  byggOffertSkickadMejl,
} from "@/lib/offert-mejl";
import { skickaOffertMejlTillTeam } from "@/lib/offert-mejl-server";
import { arGiltigEpost, enRad } from "@/lib/auth/epost";
import { hamtaRequestMeta } from "@/lib/auth/server-hjalp";
import { lasSession } from "@/lib/auth/session";
import { FOR_MANGA, inomGranser, TIMME } from "@/lib/begransning-server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      typ?: "forfragan" | "offert";
      foreningsNamn?: string;
      kontaktperson?: string;
      epost?: string;
      telefon?: string;
      antalLagenheter?: string;
      ytaKvm?: string;
      tjanster?: string[];
      meddelande?: string;
      oonskadKontaktId?: string;
      kundEpost?: string;
      prisText?: string;
      brodtextTillKund?: string;
    };

    const typ = body.typ === "offert" ? "offert" : "forfragan";

    // «offert» skickas av personal; «forfragan» är det publika formuläret.
    if (typ === "offert") {
      if ((await lasSession())?.typ !== "PLATTFORM") {
        return NextResponse.json({ fel: "Endast personal." }, { status: 403 });
      }
    } else if (
      !(await inomGranser([
        {
          nyckel: `offert-ip:${hamtaRequestMeta(request).ip}`,
          max: 5,
          fonsterMs: TIMME,
        },
      ]))
    ) {
      return NextResponse.json({ fel: FOR_MANGA }, { status: 429 });
    }

    if (typ === "forfragan") {
      const foreningsNamn = enRad(body.foreningsNamn, 120);
      const kontaktperson = enRad(body.kontaktperson);
      const epost = body.epost?.trim() ?? "";
      const tjanster = Array.isArray(body.tjanster) ? body.tjanster : [];
      const oonskadKontaktId = body.oonskadKontaktId?.trim() ?? "";
      const valdKontakt = hamtaOffertKontaktperson(oonskadKontaktId);

      const antalLagenheter = body.antalLagenheter?.trim() ?? "";
      const antalNum = Number.parseInt(antalLagenheter, 10);

      if (
        !foreningsNamn ||
        !kontaktperson ||
        !epost ||
        !tjanster.length ||
        !antalLagenheter ||
        !Number.isFinite(antalNum) ||
        antalNum < 1
      ) {
        return NextResponse.json(
          { fel: "Ofullständig offertförfrågan." },
          { status: 400 },
        );
      }

      if (
        !arGiltigEpost(epost) ||
        (body.meddelande?.length ?? 0) > 5000 ||
        (body.telefon?.length ?? 0) > 40 ||
        (body.antalLagenheter?.length ?? 0) > 20 ||
        tjanster.join("").length > 1000
      ) {
        return NextResponse.json(
          { fel: "Kontrollera e-postadressen och korta ner långa fält." },
          { status: 400 },
        );
      }

      if (!valdKontakt) {
        return NextResponse.json(
          { fel: "Välj vem ni vill kontakta." },
          { status: 400 },
        );
      }

      const mejl = byggOffertForfraganMejl({
        foreningsNamn,
        kontaktperson,
        epost,
        telefon: body.telefon?.trim() ?? "",
        antalLagenheter,
        ytaKvm: body.ytaKvm?.trim() ?? "",
        tjanster,
        meddelande: body.meddelande?.trim() ?? "",
        oonskadKontakt: `${valdKontakt.namn} (${valdKontakt.epost})`,
      });

      const resultat = await skickaOffertMejlTillTeam(
        { ...mejl, replyTo: epost },
        valdKontakt.epost,
      );

      if (resultat.levererade === 0 && resultat.via !== "outbox") {
        return NextResponse.json(
          {
            ok: false,
            fel:
              resultat.varning ||
              "Mejlet kunde inte skickas just nu. Mejla oss direkt på offert@styrelse-navet.se.",
            ...resultat,
          },
          { status: 503 },
        );
      }

      return NextResponse.json({
        ok: true,
        ...resultat,
        sparadIOutbox: resultat.levererade === 0 && resultat.via === "outbox",
      });
    }

    const foreningsNamn = body.foreningsNamn?.trim() ?? "";
    const kontaktperson = body.kontaktperson?.trim() ?? "";
    const kundEpost = body.kundEpost?.trim() ?? "";
    const prisText = body.prisText?.trim() ?? "";
    const brodtextTillKund = body.brodtextTillKund?.trim() ?? "";
    const tjanster = Array.isArray(body.tjanster)
      ? body.tjanster.join(", ")
      : "";

    if (!foreningsNamn || !kundEpost || !prisText || !brodtextTillKund) {
      return NextResponse.json(
        { fel: "Ofullständig offert." },
        { status: 400 },
      );
    }

    if (!arGiltigEpost(kundEpost)) {
      return NextResponse.json(
        { fel: "Ange kundens e-postadress." },
        { status: 400 },
      );
    }

    const mejl = byggOffertSkickadMejl({
      foreningsNamn,
      kontaktperson,
      kundEpost,
      tjanster,
      prisText,
      brodtextTillKund,
    });

    const resultat = await skickaOffertMejlTillTeam(
      { ...mejl, replyTo: kundEpost },
    );

    if (resultat.levererade === 0 && resultat.via !== "outbox") {
      return NextResponse.json(
        {
          ok: false,
          fel: resultat.varning || "Mejlet kunde inte skickas till teamet.",
          ...resultat,
        },
        { status: 503 },
      );
    }

    return NextResponse.json({
      ok: true,
      ...resultat,
      sparadIOutbox: resultat.levererade === 0 && resultat.via === "outbox",
    });
  } catch (error) {
    console.error("[offert/mejla]", error);
    return NextResponse.json({ fel: "Kunde inte skicka mejl." }, { status: 500 });
  }
}
