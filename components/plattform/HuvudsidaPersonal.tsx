"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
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
          id="skapa-offert"
          className="scroll-mt-24 border-t border-border bg-[#f4f6f5]"
          aria-label="Skapa offert"
        >
          <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-xl">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                  Personal · Styrelse-Navet
                </p>
                <h2 className="mt-1 text-xl font-bold text-foreground">
                  Offert utan provperiod
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Skriv offerten här när någon mejlat. Översikten med antalet
                  föreningar ligger på plattformssidan.
                </p>
              </div>
              <Link
                href={PLATTFORM_START_PATH}
                className="inline-flex shrink-0 rounded-lg border border-border bg-white px-4 py-2.5 text-sm font-medium text-foreground hover:border-primary/40 hover:bg-[#eef6f0]"
              >
                Föreningar och översikt
              </Link>
            </div>
            <SkapaOffertTillKund />
          </div>
        </section>
      ) : null}
      <PersonalInloggningFot />
    </>
  );
}
