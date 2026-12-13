import { NextResponse } from "next/server";
import { databasArKonfigurerad } from "@/lib/db";
import { arGiltigEpost, enRad } from "@/lib/auth/epost";
import { hamtaRequestMeta } from "@/lib/auth/server-hjalp";
import { FOR_MANGA, inomGranser, TIMME } from "@/lib/begransning-server";
import { skickaStyrelsemassaLank } from "@/lib/styrelsemassa-lead-server";
import { byggStyrelsemassaLankMejl } from "@/lib/styrelsemassa-mejl";
import { skickaMejlDirekt } from "@/lib/auth/mejl";
import {
  hamtaInbjudanTexter,
  hamtaInbjudanTexterStandard,
} from "@/lib/inbjudan-texter";

/** Registrerar intresse och mejlar länk till prova-gratis. */
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      foreningsNamn?: string;
      epost?: string;
      kontaktperson?: string;
      telefon?: string;
    };

    // Länken byggs bara från serverns konfiguration, aldrig från request-headers.
    const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "");
    if (!appUrl) {
      return NextResponse.json(
        { fel: "Utskick är inte konfigurerat. Kontakta support." },
        { status: 500 },
      );
    }
    const input = {
      foreningsNamn: enRad(body.foreningsNamn),
      epost: body.epost?.trim() ?? "",
      kontaktperson: enRad(body.kontaktperson),
      telefon: enRad(body.telefon, 40),
      basUrl: appUrl,
    };

    if (!input.foreningsNamn || !input.epost) {
      return NextResponse.json(
        { fel: "Fyll i föreningens namn och e-post." },
        { status: 400 },
      );
    }

    if (!arGiltigEpost(input.epost)) {
      return NextResponse.json(
        { fel: "Ange en giltig e-postadress." },
        { status: 400 },
      );
    }
    if (
      !(await inomGranser([
        {
          nyckel: `lank-ip:${hamtaRequestMeta(req).ip}`,
          max: 20,
          fonsterMs: TIMME,
        },
        { nyckel: `lank-till:${input.epost}`, max: 3, fonsterMs: 24 * TIMME },
      ]))
    ) {
      return NextResponse.json({ fel: FOR_MANGA }, { status: 429 });
    }

    if (!databasArKonfigurerad()) {
      let texter;
      try {
        texter = await hamtaInbjudanTexter();
      } catch {
        texter = hamtaInbjudanTexterStandard();
      }
      const mejl = byggStyrelsemassaLankMejl({
        till: input.epost,
        foreningsNamn: input.foreningsNamn,
        kontaktperson: input.kontaktperson,
        basUrl: input.basUrl,
        texter,
      });
      const skickat = await skickaMejlDirekt(mejl);
      return NextResponse.json({
        ok: true,
        demoLage: true,
        mejlVia: skickat.via,
        meddelande:
          skickat.via === "resend" || skickat.via === "smtp"
            ? "Tack! Vi har mejlat en länk till er."
            : "Länken är registrerad (demoläge — sätt RESEND_API_KEY eller SMTP_* för mejl).",
      });
    }

    // Leaden returneras inte: den innehåller personaluppgifter.
    await skickaStyrelsemassaLank(input);
    return NextResponse.json({
      ok: true,
      meddelande: "Tack! Vi har mejlat en länk till er.",
    });
  } catch (error) {
    return NextResponse.json(
      {
        fel:
          error instanceof Error
            ? error.message
            : "Kunde inte skicka länken.",
      },
      { status: 400 },
    );
  }
}
