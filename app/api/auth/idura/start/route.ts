import { NextResponse } from "next/server";
import { valideraReturnTo } from "@/lib/auth/retur-adress";
import { kontrolleraSignering } from "@/lib/auth/bankid-signering-server";
import { avsiktFranParams } from "@/lib/bankid-avsikt";
import { databasArKonfigurerad } from "@/lib/db";
import {
  hamtaIduraRedirectUri,
  iduraArKonfigurerad,
} from "@/lib/auth/idura-konfig";
import { byggIduraAuthorizeUrl } from "@/lib/auth/idura-oidc";
import {
  skapaIduraNonce,
  skapaIduraState,
  sparaIduraOAuthCookies,
  valideraLoginSida,
} from "@/lib/auth/idura-oauth-cookies";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const aktiv =
    iduraArKonfigurerad() &&
    databasArKonfigurerad() &&
    (process.env.PERSONNUMMER_HEMLIGHET?.trim().length ?? 0) >= 32;
  if (url.searchParams.get("status") === "1") {
    return NextResponse.json({ aktiv });
  }
  if (!iduraArKonfigurerad()) {
    return NextResponse.json(
      { fel: "BankID (Idura) är inte konfigurerat på servern." },
      { status: 503 },
    );
  }

  const returnTo = valideraReturnTo(url.searchParams.get("returnTo"));
  const loginSida = valideraLoginSida(url.searchParams.get("loginSida"));
  const state = skapaIduraState();
  const nonce = skapaIduraNonce();

  const avsikt = avsiktFranParams(url.searchParams);
  let loginHint: string | undefined;
  let signeringsText: string | undefined;
  if (url.searchParams.has("signera")) {
    try {
      if (!avsikt || !aktiv) throw new Error("Signeringen kan inte startas.");
      signeringsText = await kontrolleraSignering(avsikt);
      loginHint = `action:sign message:${Buffer.from(signeringsText, "utf8").toString("base64")}`;
    } catch (e) {
      const mal = new URL(returnTo, url.origin);
      mal.searchParams.set("bankid", "fel");
      mal.searchParams.set(
        "meddelande",
        e instanceof Error ? e.message : "Signeringen kan inte startas.",
      );
      return NextResponse.redirect(mal);
    }
  }

  await sparaIduraOAuthCookies({
    state,
    nonce,
    returnTo,
    loginSida,
    avsikt: avsikt ?? undefined,
    signeringsText,
  });

  const redirectUri = hamtaIduraRedirectUri(req);
  const authorizeUrl = await byggIduraAuthorizeUrl({
    state,
    nonce,
    redirectUri,
    loginHint,
  });

  return NextResponse.redirect(authorizeUrl);
}
