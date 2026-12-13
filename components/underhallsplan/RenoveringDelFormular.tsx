"use client";

import { useMemo } from "react";
import type {
  KomponentDetaljData,
  UnderhallBesiktningStatus,
} from "@/components/underhallsplan/komponentregister";
import { TakAnbudFordelningPanel } from "@/components/underhallsplan/TakAnbudFordelningPanel";
import { foreslaTakFordelning } from "@/components/underhallsplan/tak-anbud-fordelning";
import {
  FONSTER_LAGE_INTERVALL_TIPS,
  hamtaUnderhallAtgardKatalog,
  hamtaUnderhallTillfallenPlanNyckel,
} from "@/components/underhallsplan/underhall-atgard-katalog";
import type { FonsterDorrPost } from "@/components/underhallsplan/fonster-dorrar";
import { fonsterViktadExponeringFaktor } from "@/components/underhallsplan/fonster-underhall";
import { arTakKomponent } from "@/components/underhallsplan/tak-enheter";
import { PlaneradeNastaArRedigering } from "@/components/underhallsplan/PlaneradeNastaArRedigering";
import type { PlaneradAtgardPreview } from "@/components/underhallsplan/renovering-planering";
import { BalkongRenoveringFalt } from "@/components/underhallsplan/BalkongRenoveringFalt";
import type { BalkongPost } from "@/components/underhallsplan/balkonger";
import type { RenoveringDelFormState } from "@/components/underhallsplan/renovering-del-form";
import type { PlanKostnaderNormaliserade } from "@/components/underhallsplan/plan-kostnader";
import {
  renoveringArbetsTyper,
  type KommandeAtgardOverride,
  type UtfördRenovering,
} from "@/components/underhallsplan/renoveringar";
import { RenoveringInkluderadeDelar } from "@/components/underhallsplan/RenoveringInkluderadeDelar";
import {
  filtreraPlaneradeForKommandeAtgard,
  visaInkluderadePanel,
} from "@/components/underhallsplan/renovering-inkludering";

type RenoveringDelFormularProps = {
  rubrik: string;
  komponentNamn: string;
  form: RenoveringDelFormState;
  onFormChange: (updater: (current: RenoveringDelFormState) => RenoveringDelFormState) => void;
  /** Visa klumpsumma-fält (stambyte). */
  visaStambyteKlumpsumma?: boolean;
  /** Visa balkongtyp och åtgärd (utförda arbeten under Balkonger). */
  visaBalkongFalt?: boolean;
  balkongRegisterPoster?: BalkongPost[];
  besiktningRadioName: string;
  planerade: PlaneradAtgardPreview[];
  nastaArInputs: Record<string, string>;
  onNastaArChange: (renoveringId: string, ar: string) => void;
  kommandeAtgardOverrides: Record<string, KommandeAtgardOverride>;
  onKommandeAtgardOverrideChange: (
    renoveringId: string,
    override: KommandeAtgardOverride,
  ) => void;
  underkomponentId?: string;
  inkluderadeUnderkomponenter: string[];
  onInkluderadeChange: (ids: string[]) => void;
  /** Utkast för filtrering av planerade rader (t.ex. endast takyta). */
  utkastRenovering?: UtfördRenovering | null;
  planKostnader?: PlanKostnaderNormaliserade;
  /** Takets uppgifter från steg 2 — för fördelning av anbud på hela taket. */
  takData?: KomponentDetaljData;
  /** Fönsterrader från steg 2 — läget styr föreslaget intervall. */
  fonsterPoster?: FonsterDorrPost[];
  redigerar: boolean;
  onSubmit: (event: React.FormEvent) => void;
  onAvbryt: () => void;
};

export function RenoveringDelFormular({
  rubrik,
  komponentNamn,
  form,
  onFormChange,
  visaStambyteKlumpsumma = false,
  visaBalkongFalt = false,
  balkongRegisterPoster,
  besiktningRadioName,
  planerade,
  nastaArInputs,
  onNastaArChange,
  kommandeAtgardOverrides,
  onKommandeAtgardOverrideChange,
  underkomponentId,
  inkluderadeUnderkomponenter,
  onInkluderadeChange,
  utkastRenovering,
  planKostnader,
  takData,
  fonsterPoster,
  redigerar,
  onSubmit,
  onAvbryt,
}: RenoveringDelFormularProps) {
  const helaTaket = arTakKomponent(komponentNamn) && !underkomponentId;
  const visaTakKlumpsumma =
    arTakKomponent(komponentNamn) && !visaStambyteKlumpsumma;
  const underhallPlanNyckel =
    hamtaUnderhallTillfallenPlanNyckel(
      komponentNamn,
      underkomponentId || (arTakKomponent(komponentNamn) ? "takyta" : ""),
    ) ?? "typ-ovrigt";
  const underhallKatalog = hamtaUnderhallAtgardKatalog(underhallPlanNyckel);
  const arFonster = underhallPlanNyckel === "fonster";
  const lageFaktor =
    arFonster && fonsterPoster?.length
      ? fonsterViktadExponeringFaktor(fonsterPoster)
      : 1;
  const lageText =
    lageFaktor < 0.95
      ? "hårt utsatt läge"
      : lageFaktor > 1.05
        ? "skyddat läge"
        : "";
  const visaInkluderade = visaInkluderadePanel(komponentNamn);
  const planeradeKommande = useMemo(() => {
    if (!utkastRenovering) return planerade;
    return filtreraPlaneradeForKommandeAtgard(utkastRenovering, planerade);
  }, [utkastRenovering, planerade]);

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-3 border-t border-dashed border-border pt-3"
    >
      <p className="text-xs font-medium text-primary-dark">{rubrik}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="text-xs font-medium text-muted">År</span>
          <input
            type="number"
            required
            value={form.ar}
            onChange={(e) => onFormChange((c) => ({ ...c, ar: e.target.value }))}
            className="mt-1 w-full rounded-lg border border-border px-2.5 py-1.5 text-sm"
          />
        </label>
        <label className="block text-sm">
          <span className="text-xs font-medium text-muted">Kostnad (kr)</span>
          <input
            value={form.kostnadKr}
            onChange={(e) =>
              onFormChange((c) => ({ ...c, kostnadKr: e.target.value }))
            }
            className="mt-1 w-full rounded-lg border border-border px-2.5 py-1.5 text-sm"
          />
        </label>
        <label className="block text-sm sm:col-span-2">
          <span className="text-xs font-medium text-muted">Rubrik</span>
          <input
            required
            value={form.titel}
            onChange={(e) => onFormChange((c) => ({ ...c, titel: e.target.value }))}
            placeholder="t.ex. Hissmodernisering"
            className="mt-1 w-full rounded-lg border border-border px-2.5 py-1.5 text-sm"
          />
        </label>
        <label className="block text-sm sm:col-span-2">
          <span className="text-xs font-medium text-muted">Omfattning</span>
          <textarea
            value={form.omfattning}
            onChange={(e) =>
              onFormChange((c) => ({ ...c, omfattning: e.target.value }))
            }
            rows={2}
            className="mt-1 w-full rounded-lg border border-border px-2.5 py-1.5 text-sm"
          />
        </label>
        <label className="block text-sm">
          <span className="text-xs font-medium text-muted">Avdrag engång (%)</span>
          <input
            type="number"
            min={0}
            max={100}
            value={form.avdragProcent}
            onChange={(e) =>
              onFormChange((c) => ({ ...c, avdragProcent: e.target.value }))
            }
            className="mt-1 w-full rounded-lg border border-border px-2.5 py-1.5 text-sm"
          />
        </label>
        <label className="block text-sm">
          <span className="text-xs font-medium text-muted">Anledning avdrag</span>
          <input
            value={form.avdragAnledning}
            onChange={(e) =>
              onFormChange((c) => ({ ...c, avdragAnledning: e.target.value }))
            }
            className="mt-1 w-full rounded-lg border border-border px-2.5 py-1.5 text-sm"
          />
        </label>
        <label className="block text-sm">
          <span className="text-xs font-medium text-muted">Garanti (år)</span>
          <input
            type="number"
            min={0}
            max={30}
            value={form.garantiAr}
            onChange={(e) =>
              onFormChange((c) => ({ ...c, garantiAr: e.target.value }))
            }
            className="mt-1 w-full rounded-lg border border-border px-2.5 py-1.5 text-sm"
          />
        </label>
        <label className="block text-sm">
          <span className="text-xs font-medium text-muted">Ansvar (år)</span>
          <input
            type="number"
            min={0}
            max={50}
            value={form.ansvarAr}
            onChange={(e) =>
              onFormChange((c) => ({ ...c, ansvarAr: e.target.value }))
            }
            className="mt-1 w-full rounded-lg border border-border px-2.5 py-1.5 text-sm"
          />
        </label>
      </div>
      <fieldset className="rounded-lg border border-border bg-white p-3 text-sm">
        <legend className="px-1 text-xs font-medium text-muted">Typ av arbete</legend>
        <div className="flex flex-wrap gap-2">
          {renoveringArbetsTyper.map((typ) => (
            <label
              key={typ.id}
              className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs ${
                form.arbetsTyp === typ.id
                  ? "border-primary bg-panel-stark font-medium text-primary-dark"
                  : "border-border"
              }`}
            >
              <input
                type="radio"
                name={`${besiktningRadioName}-arbetstyp`}
                checked={form.arbetsTyp === typ.id}
                onChange={() => onFormChange((c) => ({ ...c, arbetsTyp: typ.id }))}
                className="sr-only"
              />
              {typ.etikett}
            </label>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">
          {renoveringArbetsTyper.find((t) => t.id === form.arbetsTyp)?.beskrivning}
        </p>
        {form.arbetsTyp === "underhall" && (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="text-xs font-medium text-muted">Underhållsåtgärd</span>
              <select
                value={form.underhallAtgardId}
                onChange={(e) => {
                  const atgard = underhallKatalog.find((a) => a.id === e.target.value);
                  onFormChange((c) => ({
                    ...c,
                    underhallAtgardId: e.target.value,
                    titel: c.titel.trim() || atgard?.etikett || "",
                    underhallIntervallAr: atgard?.standardIntervallAr
                      ? String(
                          Math.max(
                            1,
                            Math.round(atgard.standardIntervallAr * lageFaktor),
                          ),
                        )
                      : c.underhallIntervallAr,
                  }));
                }}
                className="mt-1 w-full rounded-lg border border-border bg-white px-2.5 py-1.5 text-sm"
              >
                <option value="">Välj åtgärd</option>
                {underhallKatalog.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.etikett}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-xs font-medium text-muted">
                Upprepas vart (år)
              </span>
              <input
                type="number"
                min={1}
                max={60}
                value={form.underhallIntervallAr}
                onChange={(e) =>
                  onFormChange((c) => ({
                    ...c,
                    underhallIntervallAr: e.target.value,
                  }))
                }
                className="mt-1 w-full rounded-lg border border-border px-2.5 py-1.5 text-sm"
              />
              {arFonster && (
                <span className="mt-1 block text-[11px] text-muted">
                  {lageText
                    ? `Anpassat efter fönstrens läge i steg 2 (${lageText}).`
                    : FONSTER_LAGE_INTERVALL_TIPS}
                </span>
              )}
            </label>
            {form.underhallAtgardId === "fonster-malning" && (
              <p className="rounded-md bg-background px-2.5 py-1.5 text-xs text-muted sm:col-span-2">
                Efter 2–3 målningsomgångar rekommenderas normalt en renovering.
                Ange målarens rekommendation nedan så planeras rätt åtgärd nästa
                gång.
              </p>
            )}
            <label className="block text-sm sm:col-span-2">
              <span className="text-xs font-medium text-muted">
                Rekommenderad nästa åtgärd (valfritt)
              </span>
              <select
                value={form.rekommenderadNastaAtgardId}
                onChange={(e) =>
                  onFormChange((c) => ({
                    ...c,
                    rekommenderadNastaAtgardId: e.target.value,
                  }))
                }
                className="mt-1 w-full rounded-lg border border-border bg-white px-2.5 py-1.5 text-sm"
              >
                <option value="">Samma åtgärd igen</option>
                {underhallKatalog
                  .filter((a) => a.id !== form.underhallAtgardId)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.etikett}
                    </option>
                  ))}
              </select>
              <span className="mt-1 block text-[11px] text-muted">
                T.ex. målaren bedömer att nästa omgång bör vara en renovering —
                nästa planerade tillfälle blir då en renovering med dess intervall
                och kostnadsnivå.
              </span>
            </label>
          </div>
        )}
        {arFonster && form.arbetsTyp !== "utbyte" && form.arbetsTyp !== "nyinstallation" && (
          <label className="mt-3 flex cursor-pointer items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.inklTatningslister}
              onChange={(e) =>
                onFormChange((c) => ({ ...c, inklTatningslister: e.target.checked }))
              }
              className="mt-0.5 h-4 w-4 rounded border-border text-primary"
            />
            <span>
              <span className="font-medium">Inklusive byte av tätningslister</span>
              <span className="block text-xs text-muted">
                T.ex. renovering eller målning där nya tätningslister sattes i samma
                omgång.
              </span>
            </span>
          </label>
        )}
      </fieldset>

      <fieldset className="text-sm">
        <legend className="text-xs font-medium text-muted">Besiktning efter åtgärd</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {(
            [
              { id: "ja", etikett: "Ja" },
              { id: "nej", etikett: "Nej" },
              { id: "syn-styrelse", etikett: "Syn av styrelse" },
            ] as const
          ).map((alt) => (
            <label
              key={alt.id}
              className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs ${
                form.underhallBesiktning === alt.id
                  ? "border-primary bg-panel-stark font-medium text-primary-dark"
                  : "border-border"
              }`}
            >
              <input
                type="radio"
                name={besiktningRadioName}
                checked={form.underhallBesiktning === alt.id}
                onChange={() =>
                  onFormChange((c) => ({
                    ...c,
                    underhallBesiktning: alt.id as UnderhallBesiktningStatus,
                  }))
                }
                className="sr-only"
              />
              {alt.etikett}
            </label>
          ))}
        </div>
      </fieldset>

      {visaBalkongFalt && (
        <BalkongRenoveringFalt
          balkongTyp={form.balkongTyp}
          balkongAtgard={form.balkongAtgard}
          balkongRadId={form.balkongRadId}
          registerPoster={balkongRegisterPoster}
          onChange={(patch) =>
            onFormChange((c) => ({ ...c, ...patch }))
          }
        />
      )}

      {visaTakKlumpsumma && helaTaket && (
        <div className="rounded-lg border border-amber-200/80 bg-amber-50/50 p-3">
          <label className="flex cursor-pointer items-start gap-2">
            <input
              type="checkbox"
              checked={form.klumpsumma}
              onChange={(e) => {
                const på = e.target.checked;
                onFormChange((c) => ({
                  ...c,
                  klumpsumma: på,
                  takFordelning:
                    på && c.takFordelning.length === 0 && takData
                      ? foreslaTakFordelning(takData)
                      : c.takFordelning,
                }));
              }}
              className="mt-0.5 h-4 w-4 rounded border-border text-primary"
            />
            <span className="text-sm text-foreground">
              <span className="font-medium">
                Anbud för hela taket — fördela på delarna
              </span>
              <span className="mt-0.5 block text-xs text-muted">
                Kostnaden delas på takpartier och komponenter så att varje del
                får sin egen kostnad och sitt eget nästa år i planen.
              </span>
            </span>
          </label>
          {form.klumpsumma && (
            <TakAnbudFordelningPanel
              takData={takData}
              rader={form.takFordelning}
              kostnadKr={form.kostnadKr}
              onChange={(takFordelning) =>
                onFormChange((c) => ({ ...c, takFordelning }))
              }
            />
          )}
        </div>
      )}

      {visaTakKlumpsumma && !helaTaket && (
        <div className="rounded-lg border border-amber-200/80 bg-amber-50/50 p-3">
          <label className="flex cursor-pointer items-start gap-2">
            <input
              type="checkbox"
              checked={form.klumpsumma}
              onChange={(e) =>
                onFormChange((c) => ({
                  ...c,
                  klumpsumma: e.target.checked,
                }))
              }
              className="mt-0.5 h-4 w-4 rounded border-border text-primary"
            />
            <span className="text-sm text-foreground">
              <span className="font-medium">Klumpsumma (samlad faktura)</span>
              <span className="mt-0.5 block text-xs text-muted">
                T.ex. takomläggning, plåt och skorstenar på en faktura — kostnaden
                planeras på takytor; kryssa in övriga delar nedan.
              </span>
            </span>
          </label>
        </div>
      )}

      {visaInkluderade && !(helaTaket && form.klumpsumma) && (
        <RenoveringInkluderadeDelar
          komponent={komponentNamn}
          underkomponentId={underkomponentId}
          valda={inkluderadeUnderkomponenter}
          onChange={onInkluderadeChange}
        />
      )}

      {visaStambyteKlumpsumma && (
        <div className="rounded-lg border border-amber-200/80 bg-amber-50/50 p-3">
          <label className="flex cursor-pointer items-start gap-2">
            <input
              type="checkbox"
              checked={form.klumpsumma}
              onChange={(e) =>
                onFormChange((c) => ({
                  ...c,
                  klumpsumma: e.target.checked,
                }))
              }
              className="mt-0.5 h-4 w-4 rounded border-border text-primary"
            />
            <span className="text-sm text-foreground">
              <span className="font-medium">Klumpsumma (stambyte)</span>
              <span className="mt-0.5 block text-xs text-muted">
                Ange hur många badrum, kök och WC den redovisade kostnaden avser.
              </span>
            </span>
          </label>
          {form.klumpsumma && (
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <label className="block text-sm">
                <span className="text-xs font-medium text-muted">Badrum</span>
                <input
                  type="number"
                  min={0}
                  required
                  value={form.klumpsummaAntalBadrum}
                  onChange={(e) =>
                    onFormChange((c) => ({
                      ...c,
                      klumpsummaAntalBadrum: e.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-border px-2.5 py-1.5 text-sm"
                />
              </label>
              <label className="block text-sm">
                <span className="text-xs font-medium text-muted">Kök</span>
                <input
                  type="number"
                  min={0}
                  required
                  value={form.klumpsummaAntalKok}
                  onChange={(e) =>
                    onFormChange((c) => ({
                      ...c,
                      klumpsummaAntalKok: e.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-border px-2.5 py-1.5 text-sm"
                />
              </label>
              <label className="block text-sm">
                <span className="text-xs font-medium text-muted">WC</span>
                <input
                  type="number"
                  min={0}
                  required
                  value={form.klumpsummaAntalWc}
                  onChange={(e) =>
                    onFormChange((c) => ({
                      ...c,
                      klumpsummaAntalWc: e.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-border px-2.5 py-1.5 text-sm"
                />
              </label>
            </div>
          )}
        </div>
      )}

      {planeradeKommande.length > 0 && (
        <PlaneradeNastaArRedigering
          planerade={planeradeKommande}
          arInputs={nastaArInputs}
          overrides={kommandeAtgardOverrides}
          underkomponentId={underkomponentId}
          onArChange={onNastaArChange}
          onOverrideChange={onKommandeAtgardOverrideChange}
          planKostnader={planKostnader}
        />
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-primary-dark"
        >
          {redigerar ? "Spara ändringar" : "Spara renovering"}
        </button>
        <button
          type="button"
          onClick={onAvbryt}
          className="rounded-lg border border-border px-3 py-1.5 text-xs text-muted"
        >
          Avbryt
        </button>
      </div>
    </form>
  );
}
