import { after, NextResponse } from "next/server";
import { databasArKonfigurerad } from "@/lib/db";
import { begärAterstallning } from "@/lib/auth/auth-tjanst";
import { hamtaRequestMeta } from "@/lib/auth/server-hjalp";
import { bokaForsok, FOR_MANGA, TIMME } from "@/lib/begransning-server";

/** Mejlar en engångslänk. Svaret är detsamma oavsett om kontot finns. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { epost?: string } | null;
  const epost = body?.epost?.trim();
  if (!epost) {
    return NextResponse.json({ fel: "Ange e-post." }, { status: 400 });
  }
  if (!databasArKonfigurerad()) {
    return NextResponse.json(
      { fel: "Databasen är inte konfigurerad." },
      { status: 503 },
    );
  }
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!appUrl) {
    console.error("[auth] NEXT_PUBLIC_APP_URL saknas — kan inte skapa länk.");
    return NextResponse.json(
      { fel: "Återställning är inte konfigurerad. Kontakta support." },
      { status: 500 },
    );
  }

  const { ip } = hamtaRequestMeta(req);
  if (!(await bokaForsok([{ nyckel: `glomt-ip:${ip}`, max: 10, fonsterMs: TIMME }]))) {
    return NextResponse.json({ fel: FOR_MANGA }, { status: 429 });
  }

  // Efter svaret, så att svarstiden inte avslöjar om kontot finns.
  after(() =>
    begärAterstallning({ epost, appUrl }).catch((e) => {
      console.error("[auth] Återställning misslyckades:", e);
    }),
  );

  return NextResponse.json({
    ok: true,
    meddelande:
      "Om kontot finns skickas en återställningslänk till e-postadressen. Den gäller i 30 minuter.",
  });
}
