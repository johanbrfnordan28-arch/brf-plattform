"use client";

import { useState } from "react";
import Link from "next/link";
import { BytLosenordForm } from "@/components/auth/BytLosenordForm";
import { hamtaKontoKontext } from "@/lib/auth/konto-kontext";

/**
 * Styrelsens kontosida — byt eller återställ lösenord.
 */
export function ForeningKontoPanel() {
  const [skickar, setSkickar] = useState(false);
  const [skickatMeddelande, setSkickatMeddelande] = useState<string | null>(
    null,
  );
  const [skickatFel, setSkickatFel] = useState<string | null>(null);

  async function skickaLosenordMejl() {
    setSkickatFel(null);
    setSkickatMeddelande(null);
    setSkickar(true);
    try {
      const kontext = await hamtaKontoKontext();
      const res = await fetch("/api/auth/glomt-losenord", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ epost: kontext?.epost }),
      });
      const data = (await res.json()) as { fel?: string; meddelande?: string };
      if (!res.ok) {
        setSkickatFel(data.fel || "Kunde inte skicka återställningslänken.");
        return;
      }
      setSkickatMeddelande(data.meddelande || "Kontrollera din e-post.");
    } catch {
      setSkickatFel("Kunde inte nå servern.");
    } finally {
      setSkickar(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="rounded-xl border border-border bg-surface p-5 sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">
          Konto
        </p>
        <h2 className="mt-1 text-xl font-semibold text-foreground">
          Ditt inloggningskonto
        </h2>
        <p className="mt-2 text-sm text-muted">
          Här hanterar du ditt eget lösenord. Andra i styrelsen ser aldrig ditt
          lösenord — och du ser aldrig deras.
        </p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
          <li>
            <strong className="font-medium text-foreground">Byt lösenord</strong>{" "}
            — ange det nuvarande och välj ett nytt
          </li>
          <li>
            <strong className="font-medium text-foreground">
              Skicka återställningslänk
            </strong>{" "}
            — få en engångslänk till din mejl och välj ett nytt lösenord
          </li>
        </ul>
      </div>

      <div className="rounded-2xl border border-border bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">
          Skicka återställningslänk
        </h2>
        <p className="mt-2 text-sm text-muted">
          Mejlar en engångslänk som gäller i 30 minuter. Ditt nuvarande
          lösenord gäller tills du valt ett nytt via länken.
        </p>
        <button
          type="button"
          disabled={skickar}
          onClick={() => void skickaLosenordMejl()}
          className="brf-knapp-gron mt-4 px-5 py-2.5 text-sm shadow-sm disabled:opacity-50"
        >
          {skickar ? "Skickar …" : "Skicka länk till min e-post"}
        </button>
        {skickatMeddelande ? (
          <p className="mt-3 text-sm text-primary-dark" role="status">
            {skickatMeddelande}
          </p>
        ) : null}
        {skickatFel ? (
          <p className="mt-3 text-sm text-red-800" role="alert">
            {skickatFel}
          </p>
        ) : null}
      </div>

      <BytLosenordForm inbaddad />

      <p className="text-sm text-muted">
        Glömt lösenordet?{" "}
        <Link
          href="/konto/glomt-losenord"
          className="font-medium text-primary-dark underline"
        >
          Återställ via e-post
        </Link>
        . Översikt över vilka som har inloggning finns under{" "}
        <Link
          href="/forening/uppgifter#inloggning"
          className="font-medium text-primary-dark underline"
        >
          Uppgifter → Inloggning
        </Link>
        .
      </p>
    </div>
  );
}
