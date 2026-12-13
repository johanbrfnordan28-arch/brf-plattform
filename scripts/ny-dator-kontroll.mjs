// Självtest: när får autosynken hämta serverns kopia utan att fråga? Kör: node scripts/ny-dator-kontroll.mjs
import assert from "node:assert/strict";
import { harBaraInloggningsdata } from "../lib/forening-innehall-hash.ts";

const k = (namn) => [`brf-f-x--${namn}`, "1"];
const inloggning = Object.fromEntries([k("brf-forening-profil"), k("brf-server-access"), k("brf-server-synkad")]);
const bas = { foreningId: "x", keys: inloggning, profil: { antalLagenheter: "", styrelseledamoter: [] } };

assert.ok(harBaraInloggningsdata(bas));
assert.ok(!harBaraInloggningsdata({ ...bas, keys: { ...inloggning, ...Object.fromEntries([k("brf-arshjul-handelser")]) } }));
assert.ok(!harBaraInloggningsdata({ ...bas, profil: { antalLagenheter: "24" } }));
assert.ok(!harBaraInloggningsdata({ ...bas, profil: { styrelseledamoter: [{ namn: "Test" }] } }));
console.log("OK  ny-dator-kontroll");
