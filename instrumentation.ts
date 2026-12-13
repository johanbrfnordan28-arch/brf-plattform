import { lasAuthSecret } from "@/lib/auth/auth-secret";

/** Körs när servern startar: utan AUTH_SECRET ska appen inte komma igång. */
export function register() {
  // Bygget signerar inget och ska gå utan hemligheten.
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  try {
    lasAuthSecret();
  } catch (e) {
    // Ett kastat fel räcker inte: Next stannar kvar och svarar 500.
    console.error(e);
    process.exit(1);
  }
}
