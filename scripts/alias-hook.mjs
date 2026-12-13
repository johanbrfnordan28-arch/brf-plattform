// Låter node köra projektets .ts-filer: «@/x» → <rot>/x.ts
const rot = new URL("../", import.meta.url).href;
export async function resolve(spec, ctx, next) {
  if (spec === "next/headers") {
    return { url: "data:text/javascript,export const cookies=async()=>({get(){},set(){}})", shortCircuit: true };
  }
  if (spec.startsWith("@/")) return { url: `${rot}${spec.slice(2)}.ts`, shortCircuit: true };
  return next(spec, ctx);
}
