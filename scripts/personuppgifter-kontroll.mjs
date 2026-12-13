// Självtest: maskning av mejlkopior och sökning vid radering. Kör: node scripts/personuppgifter-kontroll.mjs
import assert from "node:assert/strict";
import { brodtextForKopia, namnerEpost, rensaFritext } from "../lib/personuppgifter-text.ts";

const mejl = { brodtext: "Lösenord: Abc$&123\nHej", hemlig: "Abc$&123" };
assert.equal(brodtextForKopia(mejl, true), "Lösenord: [dold]\nHej");
assert.equal(brodtextForKopia(mejl, false), mejl.brodtext);
assert.equal(brodtextForKopia({ brodtext: "x" }, true), "x");

for (const ja of ["anna@x.se", "E-post: Anna@X.se.", "<anna@x.se>, hej"]) {
  assert.ok(namnerEpost(ja, "anna@x.se"), ja);
}
for (const nej of ["joanna@x.se", "anna@x.sen", "anna@x.se.nu", "anna@xxse", ""]) {
  assert.ok(!namnerEpost(nej, "anna@x.se"), nej);
}

assert.equal(rensaFritext("Anna Ek ringde, 0701", ["Anna Ek", "0701", ""], "-"), "- ringde, -");
console.log("OK  personuppgifter-kontroll");
