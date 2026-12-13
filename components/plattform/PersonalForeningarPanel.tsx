"use client";

import { useCallback, useEffect, useState } from "react";
import {
  PlattformForeningarOversikt,
  type PlattformForeningRad,
} from "@/components/plattform/PlattformForeningarOversikt";

/**
 * Föreningslistan för inloggad personal på förstasidan.
 * Hämtar aktiva och borttagna föreningar från databasen.
 */
export function PersonalForeningarPanel() {
  const [foreningar, setForeningar] = useState<PlattformForeningRad[]>([]);
  const [borttagna, setBorttagna] = useState<PlattformForeningRad[]>([]);
  const [laddar, setLaddar] = useState(true);
  const [fel, setFel] = useState<string | null>(null);
  const [demoLage, setDemoLage] = useState(false);

  const ladda = useCallback(async () => {
    setLaddar(true);
    setFel(null);
    try {
      const res = await fetch("/api/plattform/foreningar", { cache: "no-store" });
      const data = (await res.json()) as {
        foreningar?: PlattformForeningRad[];
        borttagna?: PlattformForeningRad[];
        demoLage?: boolean;
        fel?: string;
      };
      if (!res.ok) {
        throw new Error(data.fel || "Kunde inte hämta föreningar från databasen.");
      }
      setForeningar(data.foreningar || []);
      setBorttagna(data.borttagna || []);
      setDemoLage(data.demoLage === true);
    } catch (e) {
      setFel(e instanceof Error ? e.message : "Kunde inte hämta föreningar.");
    } finally {
      setLaddar(false);
    }
  }, []);

  useEffect(() => {
    void ladda();
  }, [ladda]);

  return (
    <div className="space-y-3">
      {demoLage ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          Databasen är inte kopplad i den här miljön, så listan är tom och inget
          kan raderas härifrån.
        </p>
      ) : null}
      {fel ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900">
          {fel}
        </p>
      ) : null}
      <PlattformForeningarOversikt
        foreningar={foreningar}
        borttagna={borttagna}
        laddar={laddar}
        onReload={ladda}
      />
    </div>
  );
}
