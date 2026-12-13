import {
  arStandardTestForening,
  AVVECKLADE_TESTFORENING_IDS,
  GRUNDMALL_FORENING_ID,
} from "@/lib/forening-konstanter";
import {
  cookieHamtaAktivForeningId,
  cookieHamtaSenastProfil,
  cookieSattAktivForeningId,
  cookieSattSenastProfil,
} from "@/lib/forening-lagring";
import { forberedNyForening } from "@/lib/kopiera-grundmall-data";
import {
  localStorageFelMeddelande,
  safeSetLocalStorage,
} from "@/lib/localStorage";
import {
  normaliseraBankIdSignaturer,
  type BankIdSignatur,
} from "@/lib/bankid-signering";
import {
  normaliseraStyrelseLedamoter,
  type StyrelseLedamot,
} from "@/lib/styrelse-ledamot";

export const FORENING_REGISTRY_KEY = "brf-forening-registry";
export const FORENING_AKTIV_ID_KEY = "brf-forening-aktiv-id";
export const FORENING_PROFIL_BASE_KEY = "brf-forening-profil";
export const FORENING_AKTIV_EVENT = "forening-aktiv-bytt";

/** Reserv om localStorage blockeras tillfälligt (t.ex. Safari). */
const SESSION_AKTIV_ID_KEY = "brf-forening-aktiv-id-session";

/** Sätts precis före sidbyte — läses av hamtaAktivForeningId på målsidan. */
export const PENDING_AKTIV_FORENING_KEY = "brf-pending-aktiv-forening-id";

/** Backup om registry inte hinner synkas vid sidbyte (Safari). */
export const SENAST_SKAPAD_PROFIL_KEY = "brf-senast-skapat-profil";

/** Välkomstbanner efter skapande — överlever URL-rensning. */
export const NYSS_SKAPAD_FLAG_KEY = "brf-nyss-skapad-forening-id";

export { GRUNDMALL_FORENING_ID } from "@/lib/forening-konstanter";

/** Befintlig demo — oförändrade localStorage-nycklar utan prefix. */
export const GRUNDMALL_NAMN = "Grundmall föreningar";

export type { StyrelseLedamot };

export type ForeningProfil = {
  id: string;
  namn: string;
  skapadTidpunkt: string;
  organisationsnummer: string;
  epost: string;
  /** Gatadress / första fastighetsadress (speglas från grunduppgifter). */
  postadress: string;
  postnummer: string;
  ort: string;
  /** Speglas till underhållsplan och lägenhetsregister. */
  antalLagenheter: string;
  antalVaningar: string;
  kontaktperson: string;
  /** Styrelsens medlemmar — BankID kopplas per person (demo tills riktig e-legitimation). */
  styrelseledamoter: StyrelseLedamot[];
  /** Styrelsen har börjat fylla grunduppgifter (underhållsplan eller här). */
  grundinfoPaborjad: boolean;
  /**
   * Styrelsen har godkänt ettårsavtalet — föreningen är kund.
   * Inloggning sker då via «Logga in till er BRF», inte testperiod.
   */
  avtalGodkant: boolean;
  /** ISO-tidpunkt när avtalet godkändes (tom sträng om ej kund). */
  avtalGodkantTidpunkt: string;
  /** BankID-signering av avtal. */
  avtalBankidTidpunkt: string;
  avtalBankidNamn: string;
  /** Två undertecknare med BankID + personnummer. */
  avtalBankidSignaturer: BankIdSignatur[];
  /** Fakturamottagare — enda uppgifter som fylls vid teckna avtal. */
  fakturaEpost: string;
  fakturaAdress: string;
  fakturaPostnummer: string;
  fakturaOrt: string;
  fakturaReferens: string;
  fakturaSkickadTidpunkt: string;
};

/** Säkerställer nya fält för profiler sparade innan avtal/kund fanns. */
export function normaliseraForeningProfil(
  raw: Partial<ForeningProfil> & Pick<ForeningProfil, "id" | "namn">,
): ForeningProfil {
  return {
    id: raw.id,
    namn: typeof raw.namn === "string" ? raw.namn : "",
    skapadTidpunkt:
      typeof raw.skapadTidpunkt === "string" ? raw.skapadTidpunkt : "",
    organisationsnummer:
      typeof raw.organisationsnummer === "string"
        ? raw.organisationsnummer
        : "",
    epost: typeof raw.epost === "string" ? raw.epost : "",
    postadress: typeof raw.postadress === "string" ? raw.postadress : "",
    postnummer: typeof raw.postnummer === "string" ? raw.postnummer : "",
    ort: typeof raw.ort === "string" ? raw.ort : "",
    antalLagenheter:
      typeof raw.antalLagenheter === "string" ? raw.antalLagenheter : "",
    antalVaningar:
      typeof raw.antalVaningar === "string" ? raw.antalVaningar : "",
    kontaktperson:
      typeof raw.kontaktperson === "string" ? raw.kontaktperson : "",
    styrelseledamoter: normaliseraStyrelseLedamoter(raw.styrelseledamoter),
    grundinfoPaborjad: Boolean(raw.grundinfoPaborjad),
    avtalGodkant: Boolean(raw.avtalGodkant),
    avtalGodkantTidpunkt:
      typeof raw.avtalGodkantTidpunkt === "string"
        ? raw.avtalGodkantTidpunkt
        : "",
    avtalBankidTidpunkt:
      typeof raw.avtalBankidTidpunkt === "string"
        ? raw.avtalBankidTidpunkt
        : "",
    avtalBankidNamn:
      typeof raw.avtalBankidNamn === "string" ? raw.avtalBankidNamn : "",
    avtalBankidSignaturer: normaliseraBankIdSignaturer(raw.avtalBankidSignaturer),
    fakturaEpost: typeof raw.fakturaEpost === "string" ? raw.fakturaEpost : "",
    fakturaAdress:
      typeof raw.fakturaAdress === "string" ? raw.fakturaAdress : "",
    fakturaPostnummer:
      typeof raw.fakturaPostnummer === "string" ? raw.fakturaPostnummer : "",
    fakturaOrt: typeof raw.fakturaOrt === "string" ? raw.fakturaOrt : "",
    fakturaReferens:
      typeof raw.fakturaReferens === "string" ? raw.fakturaReferens : "",
    fakturaSkickadTidpunkt:
      typeof raw.fakturaSkickadTidpunkt === "string"
        ? raw.fakturaSkickadTidpunkt
        : "",
  };
}

type ForeningRegistry = {
  version: 1;
  poster: ForeningProfil[];
};

function profilStorageKey(foreningId: string): string {
  if (foreningId === GRUNDMALL_FORENING_ID) return FORENING_PROFIL_BASE_KEY;
  return `brf-f-${foreningId}--${FORENING_PROFIL_BASE_KEY}`;
}

function tomtRegistry(): ForeningRegistry {
  return { version: 1, poster: [] };
}

function normaliseraRegistry(raw: unknown): ForeningRegistry {
  if (!raw || typeof raw !== "object") return tomtRegistry();
  const o = raw as ForeningRegistry;
  if (!Array.isArray(o.poster)) return tomtRegistry();
  return {
    version: 1,
    poster: o.poster
      .filter(
        (p): p is ForeningProfil =>
          typeof p === "object" &&
          p != null &&
          typeof (p as ForeningProfil).id === "string" &&
          typeof (p as ForeningProfil).namn === "string",
      )
      .map((p) => normaliseraForeningProfil(p)),
  };
}

const PROFIL_NYCKEL_SUFFIX = `--${FORENING_PROFIL_BASE_KEY}`;

/** Jämför föreningsnamn utan skilj på versaler och extra mellanslag. */
export function normaliseraForeningsNamn(namn: string): string {
  return namn
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

export function finnForeningMedNamn(namn: string): ForeningProfil | null {
  const nyckel = normaliseraForeningsNamn(namn);
  if (!nyckel) return null;
  for (const post of lasForeningRegistryInternt().poster) {
    if (post.id === GRUNDMALL_FORENING_ID) continue;
    if (normaliseraForeningsNamn(post.namn) === nyckel) return post;
  }
  return null;
}

function profilFullhet(profil: ForeningProfil): number {
  let poang = profil.grundinfoPaborjad ? 20 : 0;
  if (profil.organisationsnummer.trim()) poang += 2;
  if (profil.epost.trim()) poang += 2;
  if (profil.postadress.trim()) poang += 1;
  if (profil.ort.trim()) poang += 1;
  if (profil.kontaktperson.trim()) poang += 1;
  return poang;
}

function valjBastaForening(
  poster: ForeningProfil[],
  aktivId?: string,
): ForeningProfil {
  const aktiv = aktivId ? poster.find((p) => p.id === aktivId) : undefined;
  if (aktiv) return aktiv;

  return poster.reduce((basta, kandidat) => {
    const skillnad = profilFullhet(kandidat) - profilFullhet(basta);
    if (skillnad !== 0) return skillnad > 0 ? kandidat : basta;
    return new Date(kandidat.skapadTidpunkt).getTime() <
      new Date(basta.skapadTidpunkt).getTime()
      ? kandidat
      : basta;
  });
}

function taBortForeningFranLagring(foreningId: string): void {
  if (typeof window === "undefined" || !foreningId) return;
  const prefix = `brf-f-${foreningId}--`;
  const nycklar: string[] = [];
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key?.startsWith(prefix)) nycklar.push(key);
  }
  for (const key of nycklar) {
    localStorage.removeItem(key);
  }
}

/** Tar bort all föreningspecifik data i localStorage (moduler, profil m.m.). */
export function rensaForeningLocalStorage(foreningId: string): void {
  taBortForeningFranLagring(foreningId);
}

/**
 * Tar bort en förening från registret och all lokal lagring.
 * Används bl.a. när avvecklade testföreningar rensas bort.
 */
export function taBortForeningFranRegistryOchLagring(foreningId: string): void {
  if (typeof window === "undefined" || !foreningId) return;
  if (foreningId === GRUNDMALL_FORENING_ID) return;

  const registry = lasForeningRegistryInternt();
  const innan = registry.poster.length;
  registry.poster = registry.poster.filter((p) => p.id !== foreningId);
  taBortForeningFranLagring(foreningId);

  if (registry.poster.length !== innan) {
    try {
      sparaRegistry(registry);
    } catch {
      /* ignore */
    }
  }

  if (lasAktivForeningId() === foreningId) {
    sattAktivForeningId(GRUNDMALL_FORENING_ID, { tyst: true });
  }
}

/**
 * Sparar borttagen förenings data i sessionStorage så den kan återställas via filuppladdning.
 */
function sparaNodfallskopiaForening(foreningId: string, anledning: string): void {
  if (typeof window === "undefined" || !foreningId) return;
  const prefix = `brf-f-${foreningId}--`;
  const keys: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (!key?.startsWith(prefix)) continue;
    const varde = localStorage.getItem(key);
    if (varde != null) keys[key] = varde;
  }
  if (Object.keys(keys).length === 0) return;

  let profil: ForeningProfil | null = null;
  try {
    const raw = localStorage.getItem(profilStorageKey(foreningId));
    if (raw) profil = JSON.parse(raw) as ForeningProfil;
  } catch {
    /* ignore */
  }

  try {
    const NODFALL_KEY = "brf-nodfallskopior";
    const raw = sessionStorage.getItem(NODFALL_KEY);
    const lista: Array<{
      anledning: string;
      foreningId: string;
      sparad: string;
      profil: ForeningProfil | null;
      keys: Record<string, string>;
    }> = raw ? JSON.parse(raw) : [];
    lista.unshift({
      anledning,
      foreningId,
      sparad: new Date().toISOString(),
      profil,
      keys,
    });
    sessionStorage.setItem(NODFALL_KEY, JSON.stringify(lista.slice(0, 10)));
  } catch {
    /* ignore */
  }
}

/**
 * Behåller en förening per namn — tar bort dubbletter från registret och lagring.
 */
export function rengoraDubblettForeningar(): boolean {
  if (typeof window === "undefined") return false;

  const registry = lasForeningRegistryInternt();
  const grupper = new Map<string, ForeningProfil[]>();
  const utanNamn: ForeningProfil[] = [];
  const standardTest: ForeningProfil[] = [];

  for (const post of registry.poster) {
    if (post.id === GRUNDMALL_FORENING_ID) continue;
    if (arStandardTestForening(post.id)) {
      standardTest.push(post);
      continue;
    }
    const nyckel = normaliseraForeningsNamn(post.namn);
    if (!nyckel) {
      utanNamn.push(post);
      continue;
    }
    const lista = grupper.get(nyckel) ?? [];
    lista.push(post);
    grupper.set(nyckel, lista);
  }

  const aktivId = hamtaAktivForeningId();
  const nyaPoster: ForeningProfil[] = [...standardTest, ...utanNamn];
  const borttagna: string[] = [];

  for (const poster of grupper.values()) {
    const basta = valjBastaForening(poster, aktivId);
    nyaPoster.push(basta);
    for (const post of poster) {
      if (post.id !== basta.id) borttagna.push(post.id);
    }
  }

  if (borttagna.length === 0) return false;

  const aktivNamn =
    borttagna.includes(aktivId)
      ? registry.poster.find((p) => p.id === aktivId)?.namn
      : null;

  registry.poster = nyaPoster;

  for (const id of borttagna) {
    sparaNodfallskopiaForening(id, "dubblettnamn");
    taBortForeningFranLagring(id);
  }

  try {
    sparaRegistry(registry);
  } catch {
    return false;
  }

  if (aktivNamn) {
    const kvar = nyaPoster.find(
      (p) =>
        normaliseraForeningsNamn(p.namn) === normaliseraForeningsNamn(aktivNamn),
    );
    if (kvar) {
      sattAktivForeningId(kvar.id, { tyst: true });
    }
  }

  window.dispatchEvent(new Event(FORENING_AKTIV_EVENT));
  return true;
}

function lasForeningRegistryInternt(): ForeningRegistry {
  if (typeof window === "undefined") return tomtRegistry();
  try {
    const raw = localStorage.getItem(FORENING_REGISTRY_KEY);
    return raw ? normaliseraRegistry(JSON.parse(raw)) : tomtRegistry();
  } catch {
    return tomtRegistry();
  }
}

export function lasForeningRegistry(): ForeningRegistry {
  return lasForeningRegistryInternt();
}

/**
 * Hittar föreningar som finns som profilnycklar men saknas i registret
 * (t.ex. efter avbrutet skapande eller full localStorage).
 */
export function repareraForeningRegistry(): boolean {
  if (typeof window === "undefined") return false;
  const registry = lasForeningRegistryInternt();
  const ids = new Set(registry.poster.map((p) => p.id));
  let andrat = false;

  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (!key?.startsWith("brf-f-") || !key.endsWith(PROFIL_NYCKEL_SUFFIX)) continue;
    const id = key.slice("brf-f-".length, key.length - PROFIL_NYCKEL_SUFFIX.length);
    if (!id || id === GRUNDMALL_FORENING_ID || ids.has(id)) continue;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const profil = JSON.parse(raw) as ForeningProfil;
      if (typeof profil.namn !== "string" || !profil.namn.trim()) continue;
      registry.poster.push(normaliseraForeningProfil({ ...profil, id }));
      ids.add(id);
      andrat = true;
    } catch {
      /* hoppa över trasig post */
    }
  }

  if (andrat) {
    try {
      sparaRegistry(registry);
    } catch {
      return false;
    }
  }

  rensaAvveckladeTestForeningar();
  return andrat || rengoraDubblettForeningar();
}

/** Tar bort gamla fasta testföreningar (Brf Test 1–3, Nordan 28, Trazie) från register och lagring. */
function rensaAvveckladeTestForeningar(): void {
  if (typeof window === "undefined") return;
  for (const id of AVVECKLADE_TESTFORENING_IDS) {
    taBortForeningFranRegistryOchLagring(id);
  }
}

function sparaRegistry(registry: ForeningRegistry): void {
  if (typeof window === "undefined") {
    throw new Error(localStorageFelMeddelande("unavailable"));
  }
  const result = safeSetLocalStorage(
    FORENING_REGISTRY_KEY,
    JSON.stringify(registry),
  );
  if (!result.ok) {
    throw new Error(localStorageFelMeddelande(result.error));
  }
}

export function skapaForeningIdFranNamn(namn: string): string {
  const slug = namn
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  const bas = slug || "forening";
  const registry = lasForeningRegistry();
  let id = bas;
  let n = 2;
  while (registry.poster.some((p) => p.id === id)) {
    id = `${bas}-${n}`;
    n += 1;
  }
  return id;
}

function sparaAktivIdILagring(id: string): void {
  const result = safeSetLocalStorage(FORENING_AKTIV_ID_KEY, id);
  if (!result.ok) {
    try {
      localStorage.setItem(FORENING_AKTIV_ID_KEY, id);
    } catch {
      /* cookie/URL kan fortfarande rädda flödet */
    }
  }
  try {
    sessionStorage.setItem(SESSION_AKTIV_ID_KEY, id);
  } catch {
    /* ignore */
  }
  cookieSattAktivForeningId(id);
}

function hamtaForeningIdFranUrl(): string | null {
  if (typeof window === "undefined") return null;
  const id = new URLSearchParams(window.location.search).get("foreningId");
  if (!id || id === GRUNDMALL_FORENING_ID) return null;
  // En länk får bara välja en förening som redan finns här eller skapades i fliken.
  const kand = lasForeningRegistryInternt().poster.some((p) => p.id === id);
  return kand || arSkapadIDennaFlik(id) ? id : null;
}

/** URL-parametrar kan komma från vem som helst; sessionStorage skrivs bara av sajten. */
function arSkapadIDennaFlik(id: string): boolean {
  try {
    return (
      sessionStorage.getItem(NYSS_SKAPAD_FLAG_KEY) === id ||
      sessionStorage.getItem(PENDING_AKTIV_FORENING_KEY) === id
    );
  } catch {
    return false;
  }
}

function hamtaPendingForeningId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const id = sessionStorage.getItem(PENDING_AKTIV_FORENING_KEY);
    if (!id || id === GRUNDMALL_FORENING_ID) return null;
    return id;
  } catch {
    return null;
  }
}

function tillampaAktivForeningIdOmSkiljer(id: string): void {
  const nu =
    localStorage.getItem(FORENING_AKTIV_ID_KEY) ||
    sessionStorage.getItem(SESSION_AKTIV_ID_KEY);
  if (nu !== id) sparaAktivIdILagring(id);
}

/** Läser aktiv id utan att skriva till lagring (säker i React getSnapshot). */
export function lasAktivForeningId(): string {
  if (typeof window === "undefined") return GRUNDMALL_FORENING_ID;
  const pending = hamtaPendingForeningId();
  if (pending) return pending;
  return (
    localStorage.getItem(FORENING_AKTIV_ID_KEY) ||
    sessionStorage.getItem(SESSION_AKTIV_ID_KEY) ||
    cookieHamtaAktivForeningId() ||
    GRUNDMALL_FORENING_ID
  );
}

export function hamtaAktivForeningId(): string {
  if (typeof window === "undefined") return GRUNDMALL_FORENING_ID;

  const franUrl = hamtaForeningIdFranUrl();
  if (franUrl) {
    tillampaAktivForeningIdOmSkiljer(franUrl);
    return franUrl;
  }

  const pending = hamtaPendingForeningId();
  if (pending) {
    tillampaAktivForeningIdOmSkiljer(pending);
    try {
      sessionStorage.removeItem(PENDING_AKTIV_FORENING_KEY);
    } catch {
      /* ignore */
    }
    return pending;
  }

  return lasAktivForeningId();
}

export function markeraNyssSkapadForening(id: string): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(NYSS_SKAPAD_FLAG_KEY, id);
  } catch {
    /* ignore */
  }
}

export function arNyssSkapadForening(foreningId?: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    const id = sessionStorage.getItem(NYSS_SKAPAD_FLAG_KEY);
    if (!id) return false;
    return foreningId ? id === foreningId : id === lasAktivForeningId();
  } catch {
    return false;
  }
}

export function rensaNyssSkapadMarkering(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(NYSS_SKAPAD_FLAG_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Enda stället som bootstrapar förening vid sidladdning (utom inline-skript).
 * Anropas från ForeningAktivator.
 */
export function aktiveraForeningVidSidladdning(): ForeningProfil | null {
  if (typeof window === "undefined") return null;

  repareraForeningRegistry();
  synkaAktivForeningFranUrl();
  const aktivId = lasAktivForeningId();
  const profil =
    aterstallForeningFranSenastSkapad() ??
    bootstrapForeningFranUrl() ??
    (aktivId !== GRUNDMALL_FORENING_ID
      ? aterstallForeningFranSenastSkapad(aktivId)
      : null);

  const params = new URLSearchParams(window.location.search);
  const id = profil?.id ?? hamtaAktivForeningId();

  if (
    params.get("ny") === "1" &&
    id &&
    id !== GRUNDMALL_FORENING_ID &&
    arSkapadIDennaFlik(id)
  ) {
    markeraNyssSkapadForening(id);
    kopieraGrundmallOmNyForening(id);
  }

  return profil;
}

function tomProfil(id: string, namn: string): ForeningProfil {
  return normaliseraForeningProfil({
    id,
    namn,
    skapadTidpunkt: new Date().toISOString(),
    organisationsnummer: "",
    epost: "",
    postadress: "",
    ort: "",
    kontaktperson: "",
    grundinfoPaborjad: false,
    avtalGodkant: false,
    avtalGodkantTidpunkt: "",
  });
}

/**
 * Skapar/aktiverar förening från URL (foreningId + namn) — fungerar även när
 * localStorage inte hann spara mellan sidor (Safari).
 */
export function bootstrapForeningFranUrl(): ForeningProfil | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const id = params.get("foreningId");
  const namn = params.get("namn");
  if (!id || id === GRUNDMALL_FORENING_ID || !namn?.trim()) return null;
  if (!arSkapadIDennaFlik(id)) return null;

  repareraForeningRegistry();
  const trimmatNamn = namn.trim();
  const medSammaNamn = finnForeningMedNamn(trimmatNamn);
  if (medSammaNamn) {
    sattAktivForeningId(medSammaNamn.id, { tyst: true });
    return medSammaNamn;
  }

  const befintlig = lasForeningProfil(id);
  if (
    befintlig &&
    befintlig.id !== GRUNDMALL_FORENING_ID &&
    normaliseraForeningsNamn(befintlig.namn) ===
      normaliseraForeningsNamn(trimmatNamn)
  ) {
    tillampaAktivForeningIdOmSkiljer(id);
    return befintlig;
  }

  const profil =
    befintlig && befintlig.id !== GRUNDMALL_FORENING_ID
      ? { ...befintlig, namn: trimmatNamn }
      : tomProfil(id, trimmatNamn);

  try {
    sparaForeningProfil(profil, { tyst: true });
    sattAktivForeningId(id, { tyst: true });
  } catch {
    tillampaAktivForeningIdOmSkiljer(id);
    cookieSattAktivForeningId(id);
    sparaSenastSkapadProfil(profil);
  }
  return profil;
}

/** Vid omladdning efter skapande — URL-param har företräde (Safari). */
export function synkaAktivForeningFranUrl(): string | null {
  const id = hamtaForeningIdFranUrl();
  if (!id) return null;
  tillampaAktivForeningIdOmSkiljer(id);
  return id;
}

export function markeraPendingAktivForening(id: string): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(PENDING_AKTIV_FORENING_KEY, id);
  } catch {
    /* ignore */
  }
  tillampaAktivForeningIdOmSkiljer(id);
}

export function sattAktivForeningId(id: string, val?: { tyst?: boolean }): void {
  if (typeof window === "undefined") {
    throw new Error(localStorageFelMeddelande("unavailable"));
  }
  sparaAktivIdILagring(id);
  const profil = lasForeningProfil(id);
  if (profil) {
    cookieSattSenastProfil(JSON.stringify(profil));
  }
  if (!val?.tyst) {
    window.dispatchEvent(new Event(FORENING_AKTIV_EVENT));
  }
}

/** Efter skapande — kontrollera att föreningen finns i registret. */
export function bekraftaAttForeningArSparad(foreningId: string): boolean {
  if (typeof window === "undefined") return false;
  return lasForeningRegistry().poster.some((p) => p.id === foreningId);
}

export function sparaSenastSkapadProfil(profil: ForeningProfil): void {
  if (typeof window === "undefined") return;
  const json = JSON.stringify(profil);
  try {
    sessionStorage.setItem(SENAST_SKAPAD_PROFIL_KEY, json);
  } catch {
    /* ignore */
  }
  cookieSattSenastProfil(json);
}

/** Återställ profil från session/cookie om registry saknar post eller namn. */
export function aterstallForeningFranSenastSkapad(
  foreningId?: string,
): ForeningProfil | null {
  if (typeof window === "undefined") return null;
  const id =
    foreningId ??
    hamtaForeningIdFranUrl() ??
    hamtaPendingForeningId() ??
    hamtaSparatEgetAktivId() ??
    undefined;
  if (!id || id === GRUNDMALL_FORENING_ID) return null;

  const reserv = lasSenastSkapadProfilForId(id);
  const befintlig = lasForeningProfilUtanReserv(id);
  if (
    befintlig &&
    befintlig.id !== GRUNDMALL_FORENING_ID &&
    befintlig.namn.trim()
  ) {
    return befintlig;
  }

  const profil =
    reserv && reserv.id === id
      ? reserv.namn.trim()
        ? { ...(befintlig ?? reserv), ...reserv, namn: reserv.namn.trim() }
        : befintlig
      : befintlig;
  if (!profil || profil.id === GRUNDMALL_FORENING_ID) {
    return bootstrapForeningFranUrl();
  }
  if (!profil.namn.trim()) {
    const urlNamn = hamtaForeningsNamnFranUrl();
    const ifyllt = urlNamn || namnFranForeningId(id);
    if (ifyllt) profil.namn = ifyllt;
  }

  try {
    sparaForeningProfil(profil, { tyst: true });
    sattAktivForeningId(id, { tyst: true });
  } catch {
    tillampaAktivForeningIdOmSkiljer(id);
    cookieSattAktivForeningId(id);
    cookieSattSenastProfil(JSON.stringify(profil));
  }
  return profil;
}

export function webblasarenKanSparaIData(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const test = "__brf-lagring-test__";
    localStorage.setItem(test, "1");
    localStorage.removeItem(test);
    return true;
  } catch {
    return false;
  }
}

function grundmallProfil(): ForeningProfil {
  return normaliseraForeningProfil({
    id: GRUNDMALL_FORENING_ID,
    namn: GRUNDMALL_NAMN,
    skapadTidpunkt: "",
    organisationsnummer: "",
    epost: "",
    postadress: "",
    ort: "",
    kontaktperson: "",
    grundinfoPaborjad: true,
    avtalGodkant: false,
    avtalGodkantTidpunkt: "",
  });
}

function hamtaSparatEgetAktivId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const id =
      localStorage.getItem(FORENING_AKTIV_ID_KEY) ||
      sessionStorage.getItem(SESSION_AKTIV_ID_KEY) ||
      cookieHamtaAktivForeningId();
    if (!id || id === GRUNDMALL_FORENING_ID) return null;
    return id;
  } catch {
    const id = cookieHamtaAktivForeningId();
    return id && id !== GRUNDMALL_FORENING_ID ? id : null;
  }
}

function hamtaForeningsNamnFranUrl(): string {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get("namn")?.trim() || "";
}

/** «brf-fastigheten» → «Brf Fastigheten» när sparat namn saknas. */
export function namnFranForeningId(id: string): string {
  if (!id || id === GRUNDMALL_FORENING_ID) return "";
  const delar = id.split("-").filter(Boolean);
  if (delar.length === 0) return "";
  return delar
    .map((del) => del.charAt(0).toUpperCase() + del.slice(1))
    .join(" ");
}

function lasSenastSkapadProfilForId(id: string): ForeningProfil | null {
  if (typeof window === "undefined" || !id || id === GRUNDMALL_FORENING_ID) {
    return null;
  }
  try {
    const raw =
      sessionStorage.getItem(SENAST_SKAPAD_PROFIL_KEY) ||
      cookieHamtaSenastProfil();
    if (!raw) return null;
    const profil = normaliseraForeningProfil(JSON.parse(raw) as ForeningProfil);
    return profil.id === id ? profil : null;
  } catch {
    return null;
  }
}

function fyllTomtForeningsNamn(profil: ForeningProfil): ForeningProfil {
  if (profil.namn.trim()) return profil;
  const franReg = lasForeningRegistryInternt().poster.find(
    (p) => p.id === profil.id,
  )?.namn?.trim();
  if (franReg) return { ...profil, namn: franReg };
  const franReserv = lasSenastSkapadProfilForId(profil.id)?.namn?.trim();
  if (franReserv) return { ...profil, namn: franReserv };
  const franUrl = hamtaForeningsNamnFranUrl();
  if (franUrl) return { ...profil, namn: franUrl };
  const franId = namnFranForeningId(profil.id);
  if (franId) return { ...profil, namn: franId };
  return profil;
}

function lasForeningProfilUtanReserv(foreningId: string): ForeningProfil | null {
  if (foreningId === GRUNDMALL_FORENING_ID) return grundmallProfil();
  const key = profilStorageKey(foreningId);
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      return normaliseraForeningProfil(JSON.parse(raw) as ForeningProfil);
    }
    const post = lasForeningRegistryInternt().poster.find(
      (p) => p.id === foreningId,
    );
    return post ? normaliseraForeningProfil(post) : null;
  } catch {
    return null;
  }
}

export function lasForeningProfil(foreningId?: string): ForeningProfil | null {
  const id = foreningId ?? hamtaAktivForeningId();
  if (id === GRUNDMALL_FORENING_ID) return grundmallProfil();

  const franLagring = lasForeningProfilUtanReserv(id);
  const profil = franLagring ?? lasSenastSkapadProfilForId(id);
  if (!profil) return null;
  return fyllTomtForeningsNamn(profil);
}

export function sparaForeningProfil(
  profil: ForeningProfil,
  val?: { tyst?: boolean; synkaServer?: boolean },
): void {
  const normaliserad = normaliseraForeningProfil(profil);
  const registry = lasForeningRegistry();
  const idx = registry.poster.findIndex((p) => p.id === normaliserad.id);
  if (idx >= 0) registry.poster[idx] = normaliserad;
  else registry.poster.push(normaliserad);
  sparaRegistry(registry);

  const key = profilStorageKey(normaliserad.id);
  const result = safeSetLocalStorage(key, JSON.stringify(normaliserad));
  if (!result.ok) {
    throw new Error(localStorageFelMeddelande(result.error));
  }
  if (!val?.tyst) {
    window.dispatchEvent(new Event(FORENING_AKTIV_EVENT));
  }

  const skaSynka =
    val?.synkaServer !== false &&
    normaliserad.id !== GRUNDMALL_FORENING_ID &&
    !arStandardTestForening(normaliserad.id);
  if (skaSynka) {
    void import("@/lib/forening-server-sync")
      .then(({ synkaForeningTillServer }) =>
        synkaForeningTillServer(normaliserad),
      )
      .catch(() => {});
  }
}

/** Etikett när ingen förening är vald — aldrig tom pill i headern. */
export const INGEN_AKTIV_FORENING_ETIKETT = "Ingen förening vald";

export function hamtaAktivForeningsNamn(): string {
  const urlNamn = hamtaForeningsNamnFranUrl();
  if (urlNamn) return urlNamn;

  const id = lasAktivForeningId();
  const profil = lasForeningProfil(id);
  const profilNamn = profil?.namn?.trim();
  if (profilNamn) return profilNamn;

  if (id && id !== GRUNDMALL_FORENING_ID) {
    const franId = namnFranForeningId(id);
    if (franId) return franId;
  }

  return GRUNDMALL_NAMN;
}

export function arGrundmallForening(id?: string): boolean {
  return (id ?? hamtaAktivForeningId()) === GRUNDMALL_FORENING_ID;
}

export function skapaNyForening(
  namn: string,
  val?: {
    id?: string;
    synkaServer?: boolean;
    epost?: string;
    kontaktperson?: string;
    styrelseledamoter?: StyrelseLedamot[];
    organisationsnummer?: string;
    postadress?: string;
    postnummer?: string;
    ort?: string;
    antalLagenheter?: string;
    antalVaningar?: string;
    grundinfoPaborjad?: boolean;
  },
): ForeningProfil {
  const trimmat = namn.trim();
  if (!trimmat) {
    throw new Error("Ange ett namn på föreningen.");
  }

  repareraForeningRegistry();

  const befintlig = finnForeningMedNamn(trimmat);
  if (befintlig) {
    throw new Error(
      `Föreningen «${befintlig.namn}» finns redan.`,
    );
  }

  if (!webblasarenKanSparaIData()) {
    throw new Error(localStorageFelMeddelande("unavailable"));
  }

  const id = val?.id?.trim() || skapaForeningIdFranNamn(trimmat);
  if (lasForeningRegistry().poster.some((p) => p.id === id)) {
    throw new Error("Förenings-id finns redan. Försök med ett annat namn.");
  }

  let profil = tomProfil(id, trimmat);
  if (
    val?.epost ||
    val?.kontaktperson ||
    val?.styrelseledamoter ||
    val?.organisationsnummer ||
    val?.postadress ||
    val?.postnummer ||
    val?.ort ||
    val?.antalLagenheter ||
    val?.antalVaningar ||
    val?.grundinfoPaborjad
  ) {
    profil = normaliseraForeningProfil({
      ...profil,
      epost: val.epost ?? profil.epost,
      kontaktperson: val.kontaktperson ?? profil.kontaktperson,
      styrelseledamoter: val.styrelseledamoter ?? profil.styrelseledamoter,
      organisationsnummer: val.organisationsnummer ?? profil.organisationsnummer,
      postadress: val.postadress ?? profil.postadress,
      postnummer: val.postnummer ?? profil.postnummer,
      ort: val.ort ?? profil.ort,
      antalLagenheter: val.antalLagenheter ?? profil.antalLagenheter,
      antalVaningar: val.antalVaningar ?? profil.antalVaningar,
      grundinfoPaborjad: Boolean(val.grundinfoPaborjad),
    });
  }

  sparaSenastSkapadProfil(profil);
  markeraPendingAktivForening(id);
  markeraNyssSkapadForening(id);

  sparaForeningProfil(profil, { tyst: true, synkaServer: false });
  sattAktivForeningId(id, { tyst: true });
  window.dispatchEvent(new Event(FORENING_AKTIV_EVENT));

  if (!bekraftaAttForeningArSparad(id)) {
    repareraForeningRegistry();
    if (!bekraftaAttForeningArSparad(id)) {
      throw new Error(
        "Föreningen kunde inte sparas i webbläsaren. Rensa gammal webbplatsdata (Safari/Edge: Inställningar → Integritet) och försök igen.",
      );
    }
  }

  if (val?.synkaServer !== false) {
    void import("@/lib/forening-server-sync")
      .then(({ synkaForeningTillServer }) => synkaForeningTillServer(profil))
      .catch(() => {});
  }

  return profil;
}

/** Körs på föreningssidan efter skapande — minimal start, fyll i vartefter. */
export function kopieraGrundmallOmNyForening(foreningId: string): void {
  if (typeof window === "undefined") return;
  if (!foreningId || foreningId === GRUNDMALL_FORENING_ID) return;
  try {
    forberedNyForening(foreningId);
  } catch {
    /* ignore */
  }
}

export function listaForeningar(): ForeningProfil[] {
  return lasForeningRegistry().poster;
}

/** Grundmall + alla skapade föreningar (för migrering och växlare). */
export function listaAllaForeningIds(): string[] {
  return [
    GRUNDMALL_FORENING_ID,
    ...lasForeningRegistry().poster.map((p) => p.id),
  ];
}

export function listaAllaForeningerForVaxlare(): ForeningProfil[] {
  repareraForeningRegistry();
  rengoraDubblettForeningar();
  const grundmall = lasForeningProfil(GRUNDMALL_FORENING_ID);
  return grundmall ? [grundmall, ...listaForeningar()] : listaForeningar();
}
