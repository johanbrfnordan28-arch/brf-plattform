// Självkontroll av säkerhetsregler, utan databas: node scripts/sakerhetskontroll.mjs (Node 22.18+)
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { register } from "node:module";
import { hamtaPlattformStartkod } from "../lib/auth/projekt-admin.ts";
import { arSessionGiltig } from "../lib/auth/session-giltighet.ts";

// Ingen startkod i miljön (eller för kort) => inget reservvärde.
delete process.env.PLATTFORM_STARTKOD;
assert.equal(hamtaPlattformStartkod(), null);
process.env.PLATTFORM_STARTKOD = "kort";
assert.equal(hamtaPlattformStartkod(), null);
process.env.PLATTFORM_STARTKOD = "x".repeat(24);
assert.equal(hamtaPlattformStartkod(), "x".repeat(24));

// Session gäller bara för aktivt konto med samma version och rätt typ.
const session = { typ: "PLATTFORM", sessionVersion: 1 };
const konto = { aktiv: true, typ: "PLATTFORM", sessionVersion: 1 };
assert.equal(arSessionGiltig(session, konto), true);
assert.equal(arSessionGiltig(session, null), false);
assert.equal(arSessionGiltig(session, { ...konto, aktiv: false }), false);
assert.equal(arSessionGiltig(session, { ...konto, sessionVersion: 2 }), false);
assert.equal(arSessionGiltig(session, { ...konto, typ: "STYRELSE" }), false);
assert.equal(arSessionGiltig({ ...session, typ: "STYRELSE" }, konto), true);

// Inget API-svar får bära ett tillfälligt lösenord.
const routes = readdirSync("app/api/auth", { recursive: true }).filter((p) =>
  p.endsWith("route.ts"),
);
for (const fil of routes) {
  assert.doesNotMatch(
    readFileSync(`app/api/auth/${fil}`, "utf8"),
    /tillfalligtLosenord/,
    fil,
  );
}

// Spärren: sjätte försöket mot samma konto och adress nekas, lyckade räknas inte.
register("./alias-hook.mjs", import.meta.url);
process.env.DATABASE_URL = "";
const { bokaForsok, inloggningsGranser } = await import("../lib/begransning-server.ts");
const granser = await inloggningsGranser("a@b.test", "192.0.2.1");
for (let i = 0; i < 20; i++) await (await bokaForsok(granser))();
for (let i = 0; i < 5; i++) assert.ok(await bokaForsok(granser));
assert.equal(await bokaForsok(granser), null);

// Nya lösenord hashas med argon2id, äldre scrypt-hashar fungerar tills de byts ut.
const { hashLosenord, verifieraLosenord, behoverNyHash } = await import("../lib/auth/losenord.ts");
const nyHash = hashLosenord("ratt-losenord");
assert.match(nyHash, /^\$argon2id\$/);
assert.equal(verifieraLosenord("ratt-losenord", nyHash), true);
assert.equal(verifieraLosenord("fel-losenord", nyHash), false);
assert.equal(behoverNyHash(nyHash), false);
const { scryptSync } = await import("node:crypto");
const scryptNyckel = scryptSync("ratt-losenord", "salt", 64, { N: 16384, r: 8, p: 1 });
const gammal = ["scrypt", "salt", scryptNyckel.toString("hex")].join("$");
assert.equal(verifieraLosenord("ratt-losenord", gammal), true);
assert.equal(verifieraLosenord("fel-losenord", gammal), false);
assert.equal(behoverNyHash(gammal), true);

// Förenings-id får inte kunna peka om en URL.
const { arGiltigtForeningId } = await import("../lib/forening-konstanter.ts");
assert.equal(arGiltigtForeningId("brf-solen-2"), true);
for (const id of ["x/../brf-solen", "brf-solen#", "brf-solen?x", "..", "", "a".repeat(65)]) {
  assert.equal(arGiltigtForeningId(id), false, id);
}

// En länk kan inte bryta sig ur inline-skriptet.
const inline = await import("../lib/forening-aktivera-inline.ts");
const skript = inline.genereraForeningBootstrapInlineScript("x", "</script><script>alert(1)//");
assert.doesNotMatch(skript, /<\/script/i);
new Function(skript);
new Function(inline.genereraForeningAktiveraInlineScript());

// Signaturidentitet kommer bara från ett svenskt BankID-token.
const { hamtaSigneringsIdentitet } = await import("../lib/auth/bankid-claims.ts");
const claims = { identityscheme: "sebankid", ssn: "199001011234", name: "Test Person" };
assert.deepEqual(hamtaSigneringsIdentitet(claims), { personnummer: "199001011234", namn: "Test Person" });
assert.equal(hamtaSigneringsIdentitet({ ...claims, identityscheme: "dkmitid" }), null);
assert.equal(hamtaSigneringsIdentitet({ ...claims, ssn: undefined, sub: "199001011234" }), null);

// Styrelsens PUT kan varken skapa, ändra eller radera signaturer.
const { slaIhopDriftState } = await import("../lib/drift-tjanst-logik.ts");
const sig = { namn: "A", personnummerMaskerat: "x", personnummerNyckel: "k", tidpunkt: "t", part: "foretag", verifierad: true };
const signerat = { id: "a1", token: "t1", status: "foretag_signerat", foretagSignaturer: [sig, sig], foreningSignaturer: [] };
const forfalskat = { id: "a2", token: "t2", status: "godkant", foretagSignaturer: [sig], foreningSignaturer: [sig] };
const tomtLage = { version: 1, avtal: [], uppdrag: [], offerter: [] };
const ihop = slaIhopDriftState(
  { ...tomtLage, avtal: [signerat] },
  { ...tomtLage, avtal: [forfalskat], uppdrag: [{ id: "u1", status: "utfort", metod: "bankid" }] },
);
assert.equal(ihop.avtal.find((a) => a.id === "a2").status, "skickat");
assert.equal(ihop.avtal.find((a) => a.id === "a2").foreningSignaturer.length, 0);
assert.deepEqual(ihop.avtal.find((a) => a.id === "a1"), signerat);
assert.equal(ihop.uppdrag[0].status, "vantar");

// Personnummernyckeln kräver serverhemlighet och går inte att få ut.
const { personnummerTillNyckel } = await import("../lib/auth/personnummer-nyckel.ts");
delete process.env.PERSONNUMMER_HEMLIGHET;
assert.throws(() => personnummerTillNyckel("19900101-1234"), /PERSONNUMMER_HEMLIGHET/);
process.env.PERSONNUMMER_HEMLIGHET = "a".repeat(32);
const nyckelA = personnummerTillNyckel("19900101-1234");
assert.equal(personnummerTillNyckel("199001011234"), nyckelA);
assert.equal(personnummerTillNyckel("900101-1234"), null);
process.env.PERSONNUMMER_HEMLIGHET = "b".repeat(32);
assert.notEqual(personnummerTillNyckel("199001011234"), nyckelA);
const { utanPersonnummerNyckel } = await import("../lib/bankid-signering.ts");
assert.equal(utanPersonnummerNyckel([sig])[0].personnummerNyckel, "x");

// BankID leder bara tillbaka till den egna sajten.
const { valideraReturnTo } = await import("../lib/auth/retur-adress.ts");
assert.equal(valideraReturnTo("/forening/avtal?a=1"), "/forening/avtal?a=1");
for (const p of ["//annan.se", "/\\annan.se", "/\t/annan.se", "/.//annan.se", "https://annan.se"]) {
  assert.equal(valideraReturnTo(p), "/auth/idura/klar", JSON.stringify(p));
}

// Migreringens mönster träffar både jsonb och JSON inuti en säkerhetskopias strängar.
const sql = readFileSync("prisma/migrations/20261210110000_rensa_personnummerhashar/migration.sql", "utf8");
const monster = new RegExp(sql.match(/'(personnummerNyckel\(.+?)', /)[1], "g");
const hash = "a".repeat(64);
for (const text of [
  `{"personnummerNyckel": "${hash}"}`,
  JSON.stringify({ k: JSON.stringify({ personnummerNyckel: hash }) }),
]) {
  assert.ok(!text.replace(monster, "personnummerNyckel$1").includes(hash), text);
}

// Utan AUTH_SECRET får bara development använda reservvärdet.
delete process.env.AUTH_SECRET;
delete process.env.NEXTAUTH_SECRET;
const { lasAuthSecret } = await import("../lib/auth/auth-secret.ts");
for (const lage of [undefined, "production", "test"]) {
  if (lage) process.env.NODE_ENV = lage;
  else delete process.env.NODE_ENV;
  assert.throws(lasAuthSecret, /AUTH_SECRET/, String(lage));
}
process.env.NODE_ENV = "development";
assert.ok(lasAuthSecret());

// Lång indata ska nekas utan att reguljära uttrycket körs på den.
const { arGiltigEpost } = await import("../lib/auth/epost.ts");
assert.equal(arGiltigEpost("anna@x.se"), true);
const start = Date.now();
assert.equal(arGiltigEpost(`a@${".".repeat(200_000)},`), false);
assert.ok(Date.now() - start < 1000);

console.log("OK");
