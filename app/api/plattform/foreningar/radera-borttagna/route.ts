import { NextResponse } from "next/server";
import { databasArKonfigurerad } from "@/lib/db";
import { lasSession } from "@/lib/auth/session";
import { raderaAllaBorttagnaForeningar } from "@/lib/forening-borttag-server";

/** Tar bort alla föreningar under Borttagna permanent ur databasen. */
export async function POST() {
  const session = await lasSession();
  if (!session || session.typ !== "PLATTFORM") {
    return NextResponse.json({ fel: "Endast plattformsadmin." }, { status: 403 });
  }
  if (!databasArKonfigurerad()) {
    return NextResponse.json(
      { fel: "Databasen är inte konfigurerad." },
      { status: 503 },
    );
  }

  try {
    const raderade = await raderaAllaBorttagnaForeningar();
    return NextResponse.json({ ok: true, antal: raderade.length });
  } catch (e) {
    return NextResponse.json(
      {
        fel:
          e instanceof Error
            ? e.message
            : "Kunde inte radera de borttagna föreningarna.",
      },
      { status: 400 },
    );
  }
}
