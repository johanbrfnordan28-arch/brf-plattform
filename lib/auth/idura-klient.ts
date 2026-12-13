"use client";

import { useEffect, useState } from "react";
import { avsiktTillParams, type SigneringsAvsikt } from "@/lib/bankid-avsikt";

/** null tills svaret kommit. false = demo, signaturer sparas bara i webbläsaren. */
export function useIduraAktiv(anvand = true): boolean | null {
  const [aktiv, setAktiv] = useState<boolean | null>(null);
  useEffect(() => {
    if (!anvand) return;
    void fetch("/api/auth/idura/start?status=1")
      .then(async (res) => (await res.json()) as { aktiv?: boolean })
      .then((data) => setAktiv(data.aktiv === true))
      .catch(() => setAktiv(false));
  }, [anvand]);
  return anvand ? aktiv : false;
}

/** Skickar webbläsaren till BankID och tillbaka till den här sidan. */
export function startaBankIdSignering(avsikt: SigneringsAvsikt): void {
  const retur = new URL(window.location.href);
  retur.searchParams.delete("bankid");
  retur.searchParams.delete("meddelande");
  const params = avsiktTillParams(avsikt);
  params.set("returnTo", `${retur.pathname}${retur.search}`);
  window.location.assign(`/api/auth/idura/start?${params.toString()}`);
}

export function lasBankIdSvar(): { ok: boolean; meddelande: string } | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const svar = params.get("bankid");
  if (svar !== "signerad" && svar !== "fel") return null;
  return {
    ok: svar === "signerad",
    // Fasta texter från servern; kapas så att en länk inte kan visa vad som helst.
    meddelande: (params.get("meddelande") ?? "").slice(0, 200),
  };
}
