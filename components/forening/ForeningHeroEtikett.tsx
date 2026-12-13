"use client";

import { useEffect, useState } from "react";
import { arInloggadIMenyn } from "@/lib/forening-behorighet-klient";
import { FORENING_AKTIV_EVENT } from "@/lib/forening-registry";

/** Etikett ovanför hubb-rubriken — föreningsnamnet står i H1. */
export function ForeningHeroEtikett() {
  const [inloggad, setInloggad] = useState(false);

  useEffect(() => {
    function uppdatera() {
      void arInloggadIMenyn().then(setInloggad);
    }
    uppdatera();
    window.addEventListener(FORENING_AKTIV_EVENT, uppdatera);
    return () => window.removeEventListener(FORENING_AKTIV_EVENT, uppdatera);
  }, []);

  return (
    <p className="text-sm text-muted">
      {inloggad
        ? "Inloggad · er föreningssida"
        : "Er föreningssida · inte inloggad än"}
    </p>
  );
}
