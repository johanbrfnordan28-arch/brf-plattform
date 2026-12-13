const FALLBACK = "/auth/idura/klar";
const BAS = "https://intern.invalid";

/** Bara sökvägar på den egna sajten; tolkas på samma sätt som vid omdirigeringen. */
export function valideraReturnTo(returnTo: string | null | undefined): string {
  const path = returnTo?.trim();
  if (!path?.startsWith("/")) return FALLBACK;
  try {
    const url = new URL(path, BAS);
    // «/.//annan.se» ger sökvägen «//annan.se», som vore en annan sajt.
    if (url.origin !== BAS || url.pathname.startsWith("//")) return FALLBACK;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return FALLBACK;
  }
}
