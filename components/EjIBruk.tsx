/** Märker det som ser färdigt ut men inte fungerar på riktigt. Sök på «EjIBruk» när något byggs klart. */
export function EjIBruk({ children, className = "" }: { children: string; className?: string }) {
  return (
    <p className={`my-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-left text-xs text-amber-950 ${className}`.trim()}>
      <strong>[Ej i bruk]</strong> {children}
    </p>
  );
}
