"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PersonalForeningarPanel } from "@/components/plattform/PersonalForeningarPanel";
import { PersonalInloggningFot } from "@/components/plattform/PersonalInloggningFot";
import { SkapaOffertTillKund } from "@/components/plattform/SkapaOffertTillKund";
import { PLATTFORM_START_PATH } from "@/lib/auth/projekt-admin";

/**
 * Offertverktyget syns för inloggad personal.
 * Personalinloggningen ligger alltid längst ner på huvudsidan.
 */
export function HuvudsidaPersonal() {
  const [personal, setPersonal] = useState(false);

  useEffect(() => {
    let aktiv = true;
    void fetch("/api/auth/session", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: { inloggad?: boolean; typ?: string }) => {
        if (!aktiv) return;
        setPersonal(data.inloggad === true && data.typ === "PLATTFORM");
      })
      .catch(() => {
        if (aktiv) setPersonal(false);
      });
    return () => {
      aktiv = false;
    };
  }, []);

  return (
    <>
      {personal ? (
        <section
          id="personal-foreningar"
          className="scroll-mt-24 border-t border-border bg-background"
          aria-label="Föreningar i databasen"
        >
          <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-xl">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                  Personal · Styrelse-Navet
                </p>
                <h2 className="mt-1 text-xl font-semibold text-foreground">
                  Föreningar i databasen
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Radera en förening manuellt här. Permanent radering tar bort
                  föreningen och alla uppgifter ur databasen. Det går inte att
                  återställa.
                </p>
              </div>
              <Link
                href={PLATTFORM_START_PATH}
                className="inline-flex shrink-0 rounded-lg border border-border bg-white px-4 py-2.5 text-sm font-medium text-foreground hover:border-primary/40 hover:bg-panel"
              >
                Övrig personalöversikt
              </Link>
            </div>
            <PersonalForeningarPanel />
            <div id="skapa-offert" className="scroll-mt-24 space-y-3">
              <div className="max-w-xl">
                <h3 className="text-lg font-bold text-foreground">
                  Offert utan provperiod
                </h3>
                <p className="mt-1 text-sm text-muted">
                  Skriv offerten här när någon mejlat.
                </p>
              </div>
              <SkapaOffertTillKund />
            </div>
          </div>
        </section>
      ) : null}
      <PersonalInloggningFot />
    </>
  );
}
