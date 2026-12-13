"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { LoggaUtKnapp } from "@/components/auth/LoggaUtKnapp";
import { ForeningSakerhetskopiaHeaderKnapp } from "@/components/forening/ForeningSakerhetskopiaHeaderKnapp";
import { useAktivForeningsNamn } from "@/components/forening/useAktivForeningsNamn";
import { arInloggadIMenyn } from "@/lib/forening-behorighet-klient";
import {
  arAktivKundForening,
  KUND_LOGIN_PATH,
  TECKNA_AVTAL_PATH,
  TEST_LOGIN_PATH,
} from "@/lib/forening-kund";
import { arEgenTestForening } from "@/lib/forening-inloggning";
import { dagarKvarAvProvoperiod } from "@/lib/forening-avtal";
import { FORENING_MODULER } from "@/lib/forening-moduler";
import {
  FORENING_AKTIV_EVENT,
  GRUNDMALL_NAMN,
  lasAktivForeningId,
  lasForeningProfil,
} from "@/lib/forening-registry";

const nav = [
  {
    href: "/forening#moduler",
    label: "Moduler",
    aktivPa: (p: string) => p === "/forening",
  },
  {
    href: "/forening/entreprenorer",
    label: "Entreprenörer",
    aktivPa: (p: string) => p.startsWith("/forening/entreprenorer"),
  },
  {
    href: "/forening/dokumentbank",
    label: "Dokumentbank",
    aktivPa: (p: string) => p.startsWith("/forening/dokumentbank"),
  },
  {
    href: "/forening/guider",
    label: "Guider",
    aktivPa: (p: string) => p.startsWith("/forening/guider"),
  },
  {
    href: "/forening/uppgifter",
    label: "Uppgifter",
    aktivPa: (p: string) => p.startsWith("/forening/uppgifter"),
  },
  {
    href: "/forening/konto",
    label: "Konto",
    aktivPa: (p: string) => p.startsWith("/forening/konto"),
  },
];

/** Modul som inte redan finns som egen menyknapp. */
function arbetsModul(pathname: string) {
  const traff = FORENING_MODULER.find((modul) => {
    const full = `/forening${modul.path}`;
    return pathname === full || pathname.startsWith(`${full}/`);
  });
  if (!traff || traff.visaPaHubb === false || traff.id === "guider") return null;
  return traff;
}

function testperiodEtikett(dagarKvar: number | null): string {
  if (dagarKvar == null) return "Testperiod";
  if (dagarKvar <= 0) return "0 dagar kvar";
  if (dagarKvar === 1) return "1 dag kvar";
  return `${dagarKvar} dagar kvar`;
}

export function ForeningHeader() {
  const pathname = usePathname();
  const foreningsNamn = useAktivForeningsNamn();
  const [arKund, setArKund] = useState(false);
  const [inloggad, setInloggad] = useState(false);
  const [visaTecknaAvtal, setVisaTecknaAvtal] = useState(false);
  const [dagarKvar, setDagarKvar] = useState<number | null>(null);
  const aktivModul = arbetsModul(pathname);
  const visatNamn = foreningsNamn.trim() || "Föreningsportal";
  const initial =
    visatNamn === GRUNDMALL_NAMN
      ? "G"
      : visatNamn.replace(/^brf\s+/i, "").charAt(0).toUpperCase() || "F";

  useEffect(() => {
    function ladda() {
      const id = lasAktivForeningId();
      const kund = arAktivKundForening();
      const profil = lasForeningProfil(id);
      setArKund(kund);
      void arInloggadIMenyn().then(setInloggad);
      setVisaTecknaAvtal(arEgenTestForening(id) && !kund);
      setDagarKvar(
        !kund && profil
          ? dagarKvarAvProvoperiod(profil.skapadTidpunkt)
          : null,
      );
    }
    ladda();
    window.addEventListener(FORENING_AKTIV_EVENT, ladda);
    return () => window.removeEventListener(FORENING_AKTIV_EVENT, ladda);
  }, []);

  return (
    <header className="z-50 sm:sticky sm:top-0 border-b border-border bg-surface">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <div className="flex items-center justify-between gap-4 py-3">
        <Link href="/forening" className="flex min-w-0 shrink-0 items-center gap-2">
          <span
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-sm font-bold text-white"
            aria-hidden
          >
            {initial}
          </span>
          <span className="max-w-[10rem] truncate text-lg font-semibold tracking-tight text-foreground sm:max-w-[16rem]">
            {visatNamn}
          </span>
        </Link>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          {visaTecknaAvtal && (
            <Link
              href={TECKNA_AVTAL_PATH}
              className="brf-knapp-gron px-3 py-2 text-sm"
            >
              Teckna avtal
            </Link>
          )}
          <span
            className={`inline-flex rounded-full border px-3 py-1 text-xs font-medium ${
              arKund
                ? "border-primary/30 bg-panel-stark text-primary-dark"
                : "border-amber-300 bg-amber-50 text-amber-950"
            }`}
          >
            {arKund ? "Kund" : testperiodEtikett(dagarKvar)}
          </span>
          {inloggad ? (
            <>
              <ForeningSakerhetskopiaHeaderKnapp />
              <LoggaUtKnapp />
            </>
          ) : (
            <Link
              href={arKund ? KUND_LOGIN_PATH : TEST_LOGIN_PATH}
              className="inline-flex h-9 items-center whitespace-nowrap rounded-lg border border-primary/45 bg-white px-3.5 text-sm font-semibold text-primary-dark hover:border-primary hover:bg-panel"
            >
              {arKund ? "Logga in" : "Pröva på förening"}
            </Link>
          )}
        </div>
      </div>
      </div>
      <nav
        className="mx-auto flex max-w-6xl flex-wrap gap-x-5 px-4 text-sm font-medium text-muted sm:px-6"
        aria-label="Föreningsmeny"
      >
        {nav.map((item) => {
          const aktiv = item.aktivPa(pathname);
          return (
            <span key={item.label} className="contents">
            <Link
              href={item.href}
              aria-current={aktiv ? "page" : undefined}
              className={`whitespace-nowrap border-b-2 py-2 transition-colors hover:text-primary-dark ${
                aktiv
                  ? "border-primary font-semibold text-primary-dark"
                  : "border-transparent"
              }`}
            >
              {item.label}
            </Link>
            {item.label === "Moduler" && aktivModul ? (
              <Link
                href={`/forening${aktivModul.path}`}
                aria-current="page"
                className="whitespace-nowrap border-b-2 border-primary py-2 font-semibold text-primary-dark"
              >
                {aktivModul.title}
              </Link>
            ) : null}
            </span>
          );
        })}
      </nav>
    </header>
  );
}
