-- Tar bort de återskapbara (krypterade) kopiorna av lösenorden. Går inte att ångra.
ALTER TABLE "Konto" DROP COLUMN "losenordKuvert";
