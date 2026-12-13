// Självtest: en förening får aldrig nå en annans filer. Kör: node scripts/filsokvag-kontroll.mjs
import assert from "node:assert/strict";
import { arGiltigFilSokvag } from "../lib/forening-filer-server.ts";

assert.ok(arGiltigFilSokvag("A", "foreningar/A/juridik/fil-abc-123/dom-Xy9z.pdf"));
for (const fel of ["%2e%2e/B/x.pdf", "%2E./B/x.pdf", "../B/x.pdf", "..\\B\\x.pdf", "a//b", "a?b", "a#b", ""]) {
  assert.ok(!arGiltigFilSokvag("A", `foreningar/A/${fel}`), fel);
}
assert.ok(!arGiltigFilSokvag("A", "foreningar/B/x.pdf"));
console.log("OK  filsokvag-kontroll");
