export const MAX_FORENING_FIL_BYTE = 200 * 1024 * 1024;

export const TILLATNA_FIL_TYPER = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/heic",
  "image/heif",
];

export function blobArKonfigurerad(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

/** Tar bort föreningens filer i molnet. Hoppar över om lagringen inte är kopplad. */
export async function raderaForeningFilerIMolnet(foreningId: string): Promise<void> {
  if (!blobArKonfigurerad()) return;
  const { del, list } = await import("@vercel/blob");
  const prefix = foreningFilPrefix(foreningId);
  let cursor: string | undefined;
  do {
    const sida = await list({ prefix, cursor, limit: 1000 });
    const sokvagar = sida.blobs.map((blob) => blob.pathname).filter(Boolean);
    if (sokvagar.length > 0) await del(sokvagar);
    if (!sida.hasMore || !sida.cursor) break;
    cursor = sida.cursor;
  } while (cursor);
}

/** Alla föreningens filer ligger under ett eget prefix; behörighet kontrolleras mot det. */
export function foreningFilPrefix(foreningId: string): string {
  return `foreningar/${foreningId}/`;
}

export function arGiltigFilSokvag(foreningId: string, pathname: string): boolean {
  const prefix = foreningFilPrefix(foreningId);
  // Tillåtlista: Blob bygger en URL av sökvägen, där t.ex. %2e%2e tolkas som ".." och byter förening.
  return (
    pathname.startsWith(prefix) &&
    /^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/.test(pathname.slice(prefix.length)) &&
    !pathname.includes("..")
  );
}
