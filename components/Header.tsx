"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { LoggaUtKnapp } from "@/components/auth/LoggaUtKnapp";
import { ForeningSakerhetskopiaHeaderKnapp } from "@/components/forening/ForeningSakerhetskopiaHeaderKnapp";
import { HeaderMobilMeny } from "@/components/HeaderMobilMeny";
import { arInloggadIMenyn } from "@/lib/forening-behorighet-klient";
import { FORENING_AKTIV_EVENT } from "@/lib/forening-registry";
import { PROVA_GRATIS_PATH } from "@/lib/skapa-testforening-lank";
import { MEDLEM_FELANMALAN_PATH } from "@/lib/forening-medlem";
import { antalEgnaTestForeningar } from "@/lib/forening-inloggning";
import { KUND_LOGIN_PATH, TEST_LOGIN_PATH } from "@/lib/forening-kund";
import { PLATTFORM_START_PATH } from "@/lib/auth/projekt-admin";

const nav = [
  { href: "#moduler", label: "Moduler" },
  { href: "/upphandling", label: "Upphandlingar" },
  { href: "#intro-film", label: "Film & pris" },
  { href: MEDLEM_FELANMALAN_PATH, label: "Medlem" },
];

const knappBas =
  "h-9 items-center whitespace-nowrap rounded-lg px-3.5 text-sm font-semibold";

const loggaInKlass = `${knappBas} inline-flex border border-primary/45 bg-white text-primary-dark hover:border-primary hover:bg-[#eef6f0]`;
const skapaKlass = `${knappBas} inline-flex bg-primary text-white hover:bg-primary-dark`;

export function Header() {
  const [inloggad, setInloggad] = useState<boolean | null>(null);
  const [harSkapadTest, setHarSkapadTest] = useState<boolean | null>(null);
  const [personal, setPersonal] = useState(false);

  const ladda = useCallback(() => {
    setHarSkapadTest(antalEgnaTestForeningar() > 0);
    void arInloggadIMenyn().then(setInloggad);
    void fetch("/api/auth/session", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: { inloggad?: boolean; typ?: string }) => {
        setPersonal(data.inloggad === true && data.typ === "PLATTFORM");
      })
      .catch(() => setPersonal(false));
  }, []);

  useEffect(() => {
    ladda();
    window.addEventListener(FORENING_AKTIV_EVENT, ladda);
    return () => window.removeEventListener(FORENING_AKTIV_EVENT, ladda);
  }, [ladda]);

  const mobilLankar =
    inloggad === true
      ? [
          ...nav,
          ...(personal
            ? [
                { href: "/#skapa-offert", label: "Offert" },
                { href: PLATTFORM_START_PATH, label: "Plattform" },
              ]
            : []),
        ]
      : [
          ...nav,
          ...(harSkapadTest === false
            ? [{ href: PROVA_GRATIS_PATH, label: "Skapa förening" }]
            : []),
          { href: TEST_LOGIN_PATH, label: "Pröva på förening" },
          { href: KUND_LOGIN_PATH, label: "Logga in" },
        ];

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-5 px-4 py-3.5 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 whitespace-nowrap">
          <span
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-sm font-bold text-white"
            style={{ backgroundColor: "var(--primary)" }}
            aria-hidden
          >
            B
          </span>
          <span className="text-lg font-semibold tracking-tight text-foreground">
            Styrelse-Navet
          </span>
        </Link>
        <nav className="hidden items-center gap-6 text-sm font-medium text-muted lg:flex">
          {nav.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="whitespace-nowrap transition-colors hover:text-primary-dark"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href={MEDLEM_FELANMALAN_PATH}
            className={`${knappBas} hidden border border-border bg-white text-foreground hover:border-primary/50 sm:inline-flex`}
          >
            Felanmälan
          </Link>
          {inloggad === true ? (
            <>
              {personal ? (
                <>
                  <Link
                    href="/#skapa-offert"
                    className="hidden text-sm font-medium text-muted hover:text-primary-dark lg:inline"
                  >
                    Offert
                  </Link>
                  <Link
                    href={PLATTFORM_START_PATH}
                    className={`${loggaInKlass} hidden sm:inline-flex`}
                  >
                    Plattform
                  </Link>
                </>
              ) : null}
              <ForeningSakerhetskopiaHeaderKnapp />
              <LoggaUtKnapp />
            </>
          ) : inloggad === false ? (
            <>
              {harSkapadTest === false && (
                <Link
                  href={PROVA_GRATIS_PATH}
                  className={`${skapaKlass} hidden sm:inline-flex`}
                >
                  Skapa förening
                </Link>
              )}
              <Link
                href={TEST_LOGIN_PATH}
                className={
                  harSkapadTest
                    ? skapaKlass
                    : `${loggaInKlass} hidden sm:inline-flex`
                }
              >
                Pröva på förening
              </Link>
              <Link href={KUND_LOGIN_PATH} className={loggaInKlass}>
                Logga in
              </Link>
            </>
          ) : (
            <span className={`${knappBas} inline-flex w-[5.5rem]`} aria-hidden />
          )}
          <HeaderMobilMeny lankar={mobilLankar} />
        </div>
      </div>
    </header>
  );
}
