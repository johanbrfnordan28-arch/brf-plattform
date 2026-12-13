-- Osaltade hashar av personnummer går att räkna baklänges. De tas bort.
-- BankID kopplas om vid nästa inloggning med e-post och lösenord.
UPDATE "Konto" SET "personnummerNyckel" = NULL WHERE "personnummerNyckel" IS NOT NULL;

UPDATE "Forening"
SET "avtalSignaturer" = regexp_replace("avtalSignaturer"::text, 'personnummerNyckel(\\?": ?\\?")[0-9a-f]{64}', 'personnummerNyckel\1', 'g')::jsonb
WHERE "avtalSignaturer" IS NOT NULL;

UPDATE "Forening"
SET "driftTjanst" = regexp_replace("driftTjanst"::text, 'personnummerNyckel(\\?": ?\\?")[0-9a-f]{64}', 'personnummerNyckel\1', 'g')::jsonb
WHERE "driftTjanst" IS NOT NULL;

UPDATE "ForeningSakerhetskopia"
SET "payload" = regexp_replace("payload"::text, 'personnummerNyckel(\\?": ?\\?")[0-9a-f]{64}', 'personnummerNyckel\1', 'g')::jsonb
WHERE "payload" IS NOT NULL;
