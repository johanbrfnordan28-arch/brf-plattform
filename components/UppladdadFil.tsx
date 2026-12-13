"use client";

import { useEffect, useState } from "react";
import {
  deladFilPlats,
  hamtaForeningFilUrlFranPlats,
  laddaUppDeladFil,
  oppnaFilIFlik,
  taBortForeningFilFranPlats,
  type DeladFil,
} from "@/lib/forening-fil-lagring";
import { foreningStorageKey } from "@/lib/foreningStorage";
import { safeSetLocalStorage } from "@/lib/localStorage";

export type { DeladFil };

/** Sparar filens innehåll. Visar felet och ger null om det inte gick, så att inget namn sparas utan fil. */
export async function sparaUppladdadFil(modul: string, fil: File): Promise<DeladFil | null> {
  const res = await laddaUppDeladFil({ modul, fil });
  if (res.ok) return res.fil;
  window.alert(res.fel);
  return null;
}

export function taBortUppladdadFil(...dokument: ({ fil?: DeladFil } | null | undefined)[]): void {
  for (const d of dokument) {
    if (d?.fil) taBortForeningFilFranPlats(deladFilPlats(d.fil));
  }
}

export function OppnaFilKnapp({ fil }: { fil?: DeladFil }) {
  // Äldre rader har bara ett filnamn.
  if (!fil) return <span className="text-xs text-muted">Filen är inte sparad</span>;
  return (
    <button
      type="button"
      onClick={async () => {
        const ok = await oppnaFilIFlik(() => hamtaForeningFilUrlFranPlats(deladFilPlats(fil)));
        if (!ok) window.alert("Filen kunde inte öppnas. Den kan vara sparad i en annan webbläsare.");
      }}
      className="rounded-lg border border-primary px-3 py-1 text-xs font-medium text-primary-dark hover:bg-panel-stark"
    >
      Öppna
    </button>
  );
}

/** Dokumentlistor per mapp, sparade per förening. Skriver bara när användaren ändrar något. */
export function useSparadeDokument<T extends { id: string; fil?: DeladFil }>(basNyckel: string) {
  const [dokument, setDokument] = useState<Record<string, T[]>>({});

  useEffect(() => {
    setDokument(las<T>(basNyckel));
  }, [basNyckel]);

  function andra(mapp: string, fn: (lista: T[]) => T[]) {
    const alla = las<T>(basNyckel);
    alla[mapp] = fn(alla[mapp] ?? []);
    safeSetLocalStorage(foreningStorageKey(basNyckel), JSON.stringify(alla));
    setDokument(alla);
  }

  return {
    dokument,
    laggTill: (mapp: string, dok: T) => andra(mapp, (l) => [...l, dok]),
    taBort: (mapp: string, id: string) => {
      taBortUppladdadFil(dokument[mapp]?.find((d) => d.id === id));
      andra(mapp, (l) => l.filter((d) => d.id !== id));
    },
  };
}

function las<T>(basNyckel: string): Record<string, T[]> {
  try {
    return JSON.parse(localStorage.getItem(foreningStorageKey(basNyckel)) ?? "{}");
  } catch {
    return {};
  }
}
