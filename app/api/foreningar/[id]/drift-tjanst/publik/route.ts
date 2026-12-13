import { NextResponse } from "next/server";
import { databasArKonfigurerad } from "@/lib/db";
import {
  lasDriftTjanstState,
  sparaDriftTjanstState,
} from "@/lib/drift-tjanst-server";
import {
  avtalForKlient,
  hamtaAvtalViaToken,
  hamtaUppdragViaToken,
  kvitteraUppdragIState,
} from "@/lib/drift-tjanst-logik";
import type { DriftAvtal } from "@/components/rondering/drift-avtal-typer";
export const dynamic = "force-dynamic";

/** Uppdragslänken går till utföraren, som inte ska kunna signera avtalet. */
function utanToken(avtal: DriftAvtal | null | undefined) {
  return avtal ? { ...avtalForKlient(avtal), token: "" } : null;
}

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
  const url = new URL(req.url);
  const token = url.searchParams.get("token")?.trim() ?? "";
  if (!token) {
    return NextResponse.json({ fel: "Token saknas." }, { status: 400 });
  }
  try {
    const state = await lasDriftTjanstState(id);
    if (!state) {
      return NextResponse.json({ fel: "Länken är ogiltig." }, { status: 404 });
    }
    const avtal = hamtaAvtalViaToken(state, token);
    if (avtal) {
      return NextResponse.json({ typ: "avtal", avtal: avtalForKlient(avtal) });
    }
    const uppdrag = hamtaUppdragViaToken(state, token);
    if (uppdrag) {
      const tillhor = state.avtal.find((a) => a.id === uppdrag.avtalId) ?? null;
      return NextResponse.json({
        typ: "uppdrag",
        uppdrag,
        avtal: utanToken(tillhor),
      });
    }
    return NextResponse.json({ fel: "Länken är ogiltig." }, { status: 404 });
  } catch (e) {
    return NextResponse.json(
      { fel: e instanceof Error ? e.message : "Kunde inte hämta." },
      { status: 400 },
    );
  }
}

export async function POST(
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
  try {
    const body = (await req.json()) as {
      token?: string;
      atgard?: string;
      namn?: string;
      metod?: "bankid" | "namn";
      genomfordaPunktIds?: string[];
      personalNamn?: string[];
      personalByte?: string;
      anvanderUnderentreprenor?: boolean;
      underentreprenorNamn?: string;
    };
    const token = body.token?.trim() ?? "";
    const atgard = body.atgard;
    const namn = body.namn?.trim() ?? "";
    if (!token) {
      return NextResponse.json({ fel: "Token saknas." }, { status: 400 });
    }
    if (!namn) {
      return NextResponse.json({ fel: "Ange namn för signering." }, { status: 400 });
    }
    const state = await lasDriftTjanstState(id);
    if (!state) {
      return NextResponse.json({ fel: "Föreningen hittades inte." }, { status: 404 });
    }

    if (atgard === "kvittera-uppdrag") {
      if (body.metod !== "namn") {
        return NextResponse.json(
          { fel: "BankID-kvittens signeras via BankID." },
          { status: 400 },
        );
      }
      const resultat = kvitteraUppdragIState(state, token, {
        namn,
        metod: "namn",
        genomfordaPunktIds: Array.isArray(body.genomfordaPunktIds)
          ? body.genomfordaPunktIds
          : [],
        personalNamn: Array.isArray(body.personalNamn) ? body.personalNamn : [],
        personalByte: body.personalByte,
        anvanderUnderentreprenor: Boolean(body.anvanderUnderentreprenor),
        underentreprenorNamn: body.underentreprenorNamn,
      });
      if (!resultat.ok) {
        return NextResponse.json({ fel: resultat.fel }, { status: 400 });
      }
      await sparaDriftTjanstState(id, resultat.state);
      const tillhor = resultat.state.avtal.find(
        (a) => a.id === resultat.uppdrag.avtalId,
      );
      return NextResponse.json({
        typ: "uppdrag",
        uppdrag: resultat.uppdrag,
        avtal: utanToken(tillhor),
      });
    }

    return NextResponse.json({ fel: "Okänd åtgärd." }, { status: 400 });
  } catch (e) {
    return NextResponse.json(
      { fel: e instanceof Error ? e.message : "Kunde inte spara." },
      { status: 400 },
    );
  }
}
