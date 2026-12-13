import {
  arDriftState,
  tomDriftState,
  type DriftAvtal,
  type DriftState,
  type DriftUppdrag,
} from "@/components/rondering/drift-avtal-typer";
import {
  harTillrackligaBankIdSignaturer,
  laggTillBankIdSignatur,
  normaliseraBankIdSignaturer,
  sammanfattaBankIdSignaturer,
  utanPersonnummerNyckel,
  type BankIdSignatur,
} from "@/lib/bankid-signering";

export function normaliseraDriftState(value: unknown): DriftState {
  const tom = tomDriftState();
  if (!arDriftState(value)) return tom;
  return {
    version: 1,
    avtal: value.avtal.map(normaliseraDriftAvtal),
    offerter: value.offerter,
    uppdrag: value.uppdrag,
    kravBankIdStandard: {
      fastighetsskotare: value.kravBankIdStandard?.fastighetsskotare ?? true,
      stadning: value.kravBankIdStandard?.stadning ?? true,
    },
  };
}

export function hamtaAvtalViaToken(
  state: DriftState,
  token: string,
): DriftAvtal | null {
  return state.avtal.find((a) => a.token === token) ?? null;
}

export function hamtaUppdragViaToken(
  state: DriftState,
  token: string,
): DriftUppdrag | null {
  return state.uppdrag.find((u) => u.token === token) ?? null;
}

export function senasteGodkandaAvtal(
  state: DriftState,
  roll: DriftAvtal["roll"],
): DriftAvtal | null {
  const matchande = state.avtal
    .filter((a) => a.roll === roll && a.status === "godkant")
    .sort((a, b) => (b.godkantTidpunkt ?? "").localeCompare(a.godkantTidpunkt ?? ""));
  return matchande[0] ?? null;
}

function normaliseraDriftAvtal(avtal: DriftAvtal): DriftAvtal {
  return {
    ...avtal,
    foretagSignaturer: normaliseraBankIdSignaturer(avtal.foretagSignaturer),
    foreningSignaturer: normaliseraBankIdSignaturer(avtal.foreningSignaturer),
  };
}

export function signeraDriftAvtalIState(
  state: DriftState,
  token: string,
  signatur: BankIdSignatur,
): { ok: true; state: DriftState; avtal: DriftAvtal } | { ok: false; fel: string } {
  const avtal = hamtaAvtalViaToken(state, token);
  if (!avtal) return { ok: false, fel: "Avtalet hittades inte." };
  if (avtal.status === "godkant") {
    return { ok: true, state, avtal };
  }

  // Med verifierat BankID kan en och samma person inte företräda båda parter.
  const motpart =
    signatur.part === "foretag" ? avtal.foreningSignaturer : avtal.foretagSignaturer;
  if (
    signatur.verifierad &&
    motpart?.some((s) => s.personnummerNyckel === signatur.personnummerNyckel)
  ) {
    return { ok: false, fel: "Du har redan signerat för den andra parten." };
  }

  if (signatur.part === "foretag") {
    const tillagd = laggTillBankIdSignatur(
      normaliseraBankIdSignaturer(avtal.foretagSignaturer),
      { ...signatur, part: "foretag" },
    );
    if (!tillagd.ok) return { ok: false, fel: tillagd.fel };
    const foretagKlart = harTillrackligaBankIdSignaturer(tillagd.signaturer);
    const uppdaterat: DriftAvtal = {
      ...avtal,
      foretagSignaturer: tillagd.signaturer,
      status: foretagKlart ? "foretag_signerat" : "skickat",
      godkantNamn: sammanfattaBankIdSignaturer(tillagd.signaturer),
    };
    return {
      ok: true,
      avtal: uppdaterat,
      state: {
        ...state,
        avtal: state.avtal.map((a) => (a.id === avtal.id ? uppdaterat : a)),
      },
    };
  }

  if (signatur.part === "forening") {
    if (!harTillrackligaBankIdSignaturer(normaliseraBankIdSignaturer(avtal.foretagSignaturer))) {
      return {
        ok: false,
        fel: "Två personer i företaget måste signera med BankID innan föreningen kan signera.",
      };
    }
    const tillagd = laggTillBankIdSignatur(
      normaliseraBankIdSignaturer(avtal.foreningSignaturer),
      { ...signatur, part: "forening" },
    );
    if (!tillagd.ok) return { ok: false, fel: tillagd.fel };
    const klar = harTillrackligaBankIdSignaturer(tillagd.signaturer);
    const uppdaterat: DriftAvtal = {
      ...avtal,
      foreningSignaturer: tillagd.signaturer,
      status: klar ? "godkant" : "foretag_signerat",
      godkantNamn: klar
        ? `${sammanfattaBankIdSignaturer(normaliseraBankIdSignaturer(avtal.foretagSignaturer))} / ${sammanfattaBankIdSignaturer(tillagd.signaturer)}`
        : avtal.godkantNamn,
      godkantTidpunkt: klar ? signatur.tidpunkt : avtal.godkantTidpunkt,
    };
    return {
      ok: true,
      avtal: uppdaterat,
      state: {
        ...state,
        avtal: state.avtal.map((a) => (a.id === avtal.id ? uppdaterat : a)),
      },
    };
  }

  return { ok: false, fel: "Okänd undertecknande part." };
}

/** Bakåtkompatibilitet — kräver två företagssignaturer via signeraDriftAvtalIState. */
export function godkannAvtalIState(
  state: DriftState,
  token: string,
  namn: string,
  tidpunkt = new Date().toISOString(),
): { ok: true; state: DriftState; avtal: DriftAvtal } | { ok: false; fel: string } {
  void namn;
  void tidpunkt;
  const avtal = hamtaAvtalViaToken(state, token);
  if (!avtal) return { ok: false, fel: "Avtalet hittades inte." };
  if (avtal.status === "godkant") return { ok: true, state, avtal };
  return {
    ok: false,
    fel: "Avtalet signeras med BankID av två personer i företaget (med personnummer) och därefter två i föreningen.",
  };
}

export function kvitteraUppdragIState(
  state: DriftState,
  token: string,
  opts: {
    namn: string;
    metod: "bankid" | "namn";
    genomfordaPunktIds: string[];
    tidpunkt?: string;
    personnummerMaskerat?: string;
    personalNamn?: string[];
    personalByte?: string;
    anvanderUnderentreprenor?: boolean;
    underentreprenorNamn?: string;
  },
): { ok: true; state: DriftState; uppdrag: DriftUppdrag } | { ok: false; fel: string } {
  const uppdrag = hamtaUppdragViaToken(state, token);
  if (!uppdrag) return { ok: false, fel: "Uppdraget hittades inte." };
  const avtal = state.avtal.find((a) => a.id === uppdrag.avtalId);
  if (!avtal) return { ok: false, fel: "Tillhörande avtal saknas." };
  if (avtal.status !== "godkant") {
    return { ok: false, fel: "Avtalet är inte godkänt ännu." };
  }
  if (avtal.kravBankIdKvittens && opts.metod !== "bankid") {
    return { ok: false, fel: "Föreningen kräver BankID för kvittens." };
  }
  if (opts.metod === "bankid" && !opts.personnummerMaskerat) {
    return {
      ok: false,
      fel: "BankID-kvittens kräver personnummer på den som kvitterar.",
    };
  }
  const personal = (opts.personalNamn ?? [])
    .map((namn) => namn.trim())
    .filter(Boolean);
  if (personal.length === 0) {
    return {
      ok: false,
      fel: "Ange namn på den personal som utför ronderingen eller städningen.",
    };
  }
  if (opts.anvanderUnderentreprenor && !opts.underentreprenorNamn?.trim()) {
    return {
      ok: false,
      fel: "Ange namn på underentreprenören.",
    };
  }
  const punktIds = avtal.schemaPunkter.map((p) => p.id);
  if (punktIds.length === 0) {
    return { ok: false, fel: "Avtalets schema saknar moment." };
  }
  const gjorda = new Set(opts.genomfordaPunktIds);
  if (!punktIds.every((id) => gjorda.has(id))) {
    return { ok: false, fel: "Bocka i alla moment i schemat innan du kvitterar." };
  }
  if (uppdrag.status === "utfort") {
    return { ok: true, state, uppdrag };
  }
  const uppdaterat: DriftUppdrag = {
    ...uppdrag,
    status: "utfort",
    genomfordaPunktIds: [...opts.genomfordaPunktIds],
    metod: opts.metod,
    signeradNamn: opts.namn.trim(),
    signeradTidpunkt: opts.tidpunkt ?? new Date().toISOString(),
    signeradPersonnummerMaskerat: opts.personnummerMaskerat,
    personalNamn: personal,
    personalByte: opts.personalByte?.trim() || undefined,
    anvanderUnderentreprenor: Boolean(opts.anvanderUnderentreprenor),
    underentreprenorNamn: opts.anvanderUnderentreprenor
      ? opts.underentreprenorNamn?.trim()
      : undefined,
  };
  return {
    ok: true,
    uppdrag: uppdaterat,
    state: {
      ...state,
      uppdrag: state.uppdrag.map((u) => (u.id === uppdrag.id ? uppdaterat : u)),
    },
  };
}

/** Tar bort demosignaturer från ett oavslutat avtal innan en riktig läggs till. */
export function baraVerifieradeSignaturer(state: DriftState): DriftState {
  return {
    ...state,
    avtal: state.avtal.map((a) => {
      if (a.status === "godkant") return a;
      const foretag = (a.foretagSignaturer ?? []).filter((s) => s.verifierad);
      return {
        ...a,
        status: harTillrackligaBankIdSignaturer(foretag) ? "foretag_signerat" : "skickat",
        foretagSignaturer: foretag,
        foreningSignaturer: (a.foreningSignaturer ?? []).filter((s) => s.verifierad),
      };
    }),
  };
}

/**
 * Styrelsens webbläsare skickar hela läget. Signaturer, status och kvittenser
 * tas ändå alltid från serverns eget läge, och signerade avtal ändras inte.
 */
export function slaIhopDriftState(
  server: DriftState | null,
  klient: DriftState,
): DriftState {
  const serverAvtal = server?.avtal ?? [];
  const serverUppdrag = server?.uppdrag ?? [];
  const arPaborjat = (a: DriftAvtal) =>
    a.status !== "skickat" ||
    Boolean(a.foretagSignaturer?.length || a.foreningSignaturer?.length);

  const avtal = klient.avtal.map((k): DriftAvtal => {
    const s = serverAvtal.find((a) => a.id === k.id);
    if (s && arPaborjat(s)) return s;
    return {
      ...k,
      token: s?.token ?? k.token,
      status: "skickat",
      godkantNamn: undefined,
      godkantTidpunkt: undefined,
      foretagSignaturer: [],
      foreningSignaturer: [],
    };
  });
  // Kvittenser görs bara via uppdragslänken, aldrig via styrelsens PUT.
  const uppdrag = klient.uppdrag.map((k): DriftUppdrag => {
    const s = serverUppdrag.find((u) => u.id === k.id);
    if (s?.status === "utfort") return s;
    return {
      ...k,
      token: s?.token ?? k.token,
      status: "vantar",
      metod: undefined,
      genomfordaPunktIds: undefined,
      signeradNamn: undefined,
      signeradTidpunkt: undefined,
      signeradPersonnummerMaskerat: undefined,
    };
  });

  // En webbläsare med gammal kopia får inte radera det som redan är signerat.
  const saknadeAvtal = serverAvtal.filter(
    (s) => arPaborjat(s) && !avtal.some((a) => a.id === s.id),
  );
  const saknadeUppdrag = serverUppdrag.filter(
    (s) => s.status === "utfort" && !uppdrag.some((u) => u.id === s.id),
  );
  return {
    ...klient,
    avtal: [...avtal, ...saknadeAvtal],
    uppdrag: [...uppdrag, ...saknadeUppdrag],
  };
}

/** Avtalet som det får skickas till en webbläsare. */
export function avtalForKlient(avtal: DriftAvtal): DriftAvtal {
  return {
    ...avtal,
    foretagSignaturer: utanPersonnummerNyckel(avtal.foretagSignaturer),
    foreningSignaturer: utanPersonnummerNyckel(avtal.foreningSignaturer),
  };
}
