/** Delad konstant — undvik cirkulära importer mellan registry och kopiera-grundmall. */
export const GRUNDMALL_FORENING_ID = "grundmall";

/** Id:n hamnar i URL:er och lagringsnycklar: bara det skapaForeningIdFranNamn ger. */
export function arGiltigtForeningId(id: unknown): id is string {
  return typeof id === "string" && /^[a-z0-9-]{1,64}$/.test(id);
}

/** Fasta demoföreningar vid inloggning — tomt: användare skapar egna via Prova gratis. */
export const STANDARD_TESTFORENING_IDS = [] as const;

/** Tidigare fasta testföreningar som tas bort vid uppstart. */
export const AVVECKLADE_TESTFORENING_IDS = [
  "test-forening-1",
  "test-forening-2",
  "test-forening-3",
  "test-forening-4", // Brf Nordan 28
  "test-forening-5", // Brf Trazie
] as const;

export function arStandardTestForening(foreningId: string): boolean {
  return (STANDARD_TESTFORENING_IDS as readonly string[]).includes(foreningId);
}

/** Publik landningssida (/). */
export const BRF_NAVET_NAMN = "Styrelse-Navet";

/** Inloggad styrelses förstasida (/forening). */
export const STYRELSEFLOW_NAMN = "Styrelseflow";
