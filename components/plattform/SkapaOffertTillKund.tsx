"use client";

import { FormEvent, useState } from "react";
import { ABK_09_KORT, offertMejlMedAbk09 } from "@/lib/abk-09";
import {
  OFFERT_TJANSTER,
  mailtoOffertTillKund,
  skapaManuellOffert,
  uppdateraOffertForfragan,
  type OffertTjanst,
} from "@/components/offert/offert-forfragan-lager";
import { mejlaOffertTillTeam } from "@/lib/offert-mejl-klient";

/**
 * Personal skapar en offert till en kund som mejlat.
 * Mejlet gäller konsultuppdraget och tar inte med provperiod.
 */
export function SkapaOffertTillKund() {
  const [foreningsNamn, setForeningsNamn] = useState("");
  const [kontaktperson, setKontaktperson] = useState("");
  const [epost, setEpost] = useState("");
  const [telefon, setTelefon] = useState("");
  const [antalLagenheter, setAntalLagenheter] = useState("");
  const [ytaKvm, setYtaKvm] = useState("");
  const [tjanster, setTjanster] = useState<OffertTjanst[]>([]);
  const [omfattning, setOmfattning] = useState("");
  const [prisText, setPrisText] = useState("");
  const [giltigTill, setGiltigTill] = useState("");
  const [mailto, setMailto] = useState<string | null>(null);
  const [meddelande, setMeddelande] = useState<string | null>(null);
  const [fel, setFel] = useState<string | null>(null);

  function vaxlaTjanst(t: OffertTjanst) {
    setTjanster((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t],
    );
  }

  async function skicka(e: FormEvent) {
    e.preventDefault();
    setMailto(null);
    setMeddelande(null);
    setFel(null);
    if (!prisText.trim()) {
      setFel("Ange pris / upplägg.");
      return;
    }
    try {
      const rad = skapaManuellOffert({
        foreningsNamn,
        kontaktperson,
        epost,
        telefon,
        antalLagenheter,
        ytaKvm,
        tjanster,
        meddelande: omfattning,
      });
      const brodtext = offertMejlMedAbk09({
        mottagareNamn: rad.kontaktperson,
        forening: rad.foreningsNamn,
        tjanster: rad.tjanster.join(", "),
        prisText: prisText.trim(),
        giltigTill: giltigTill.trim() || undefined,
        antalLagenheter: rad.antalLagenheter,
        ytaKvm: rad.ytaKvm,
        omfattning: rad.meddelande,
      });
      const lank = mailtoOffertTillKund({ forfragan: rad, brodtext });
      const teamOk = await mejlaOffertTillTeam({
        forfragan: rad,
        prisText: prisText.trim(),
        brodtextTillKund: brodtext,
      });
      uppdateraOffertForfragan(rad.id, {
        status: "offert-skickad",
        senastOffertSkickad: new Date().toISOString(),
      });
      setMailto(lank);
      setMeddelande(
        teamOk
          ? "Offerten är förberedd utan provperiod. Öppna mejlet till kunden — teamet har fått en kopia."
          : "Offerten är förberedd utan provperiod. Öppna mejlet till kunden. Kopian till teamet kunde inte skickas just nu.",
      );
    } catch (error) {
      setFel(error instanceof Error ? error.message : "Kunde inte skapa offerten.");
    }
  }

  return (
    <form
      onSubmit={skicka}
      className="rounded-2xl border border-border bg-white p-5 shadow-sm"
    >
      <h2 className="text-lg font-semibold text-foreground">
        Skapa offert till kund
      </h2>
      <p className="mt-1 text-sm text-muted">
        För den som mejlat och vill ha pris, till exempel på underhållsplan.
        Offerten gäller konsultuppdraget och tar inte med gratis provperiod.{" "}
        {ABK_09_KORT}
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="font-medium">Föreningsnamn</span>
          <input
            required
            value={foreningsNamn}
            onChange={(e) => setForeningsNamn(e.target.value)}
            className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium">Kontaktperson</span>
          <input
            required
            value={kontaktperson}
            onChange={(e) => setKontaktperson(e.target.value)}
            className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium">Kundens e-post</span>
          <input
            required
            type="email"
            value={epost}
            onChange={(e) => setEpost(e.target.value)}
            className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium">Telefon (valfritt)</span>
          <input
            value={telefon}
            onChange={(e) => setTelefon(e.target.value)}
            className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium">
            Antal lägenheter{" "}
            <span className="font-normal text-muted">(valfritt)</span>
          </span>
          <input
            type="number"
            min={1}
            step={1}
            value={antalLagenheter}
            onChange={(e) => setAntalLagenheter(e.target.value)}
            className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium">
            Yta m² <span className="font-normal text-muted">(valfritt)</span>
          </span>
          <input
            type="number"
            min={0}
            step={1}
            value={ytaKvm}
            onChange={(e) => setYtaKvm(e.target.value)}
            className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2"
          />
        </label>
      </div>

      <fieldset className="mt-4">
        <legend className="text-sm font-medium">Tjänster</legend>
        <div className="mt-2 flex flex-col gap-2 sm:grid sm:grid-cols-2">
          {OFFERT_TJANSTER.map((t) => (
            <label key={t} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={tjanster.includes(t)}
                onChange={() => vaxlaTjanst(t)}
                className="rounded border-border"
              />
              {t}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="mt-4 block text-sm">
        <span className="font-medium">Pris / upplägg</span>
        <textarea
          required
          rows={3}
          value={prisText}
          onChange={(e) => setPrisText(e.target.value)}
          className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2"
          placeholder="t.ex. Fast pris 28 000 kr för underhållsplan utifrån ert underlag"
        />
      </label>

      <label className="mt-3 block text-sm">
        <span className="font-medium">
          Omfattning <span className="font-normal text-muted">(valfritt)</span>
        </span>
        <textarea
          rows={2}
          value={omfattning}
          onChange={(e) => setOmfattning(e.target.value)}
          className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2"
          placeholder="Det kunden beskrev i mejlet"
        />
      </label>

      <label className="mt-3 block text-sm">
        <span className="font-medium">
          Giltig till <span className="font-normal text-muted">(valfritt)</span>
        </span>
        <input
          type="date"
          value={giltigTill}
          onChange={(e) => setGiltigTill(e.target.value)}
          className="mt-1 w-full max-w-xs rounded-lg border border-border bg-white px-3 py-2"
        />
      </label>

      {fel ? (
        <p className="mt-3 text-sm text-red-700" role="alert">
          {fel}
        </p>
      ) : null}
      {meddelande ? (
        <p className="mt-3 text-sm text-primary-dark" role="status">
          {meddelande}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="submit"
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark"
        >
          Förbered offertmejl
        </button>
        {mailto ? (
          <a
            href={mailto}
            className="rounded-lg border border-primary bg-white px-4 py-2 text-sm font-medium text-primary-dark"
          >
            Öppna mejl till kund
          </a>
        ) : null}
      </div>
    </form>
  );
}
