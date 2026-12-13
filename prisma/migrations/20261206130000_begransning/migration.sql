CREATE TABLE "Begransning" (
    "id" TEXT NOT NULL,
    "nyckel" TEXT NOT NULL,
    "tidpunkt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Begransning_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Begransning_nyckel_tidpunkt_idx" ON "Begransning"("nyckel", "tidpunkt");
CREATE INDEX "Begransning_tidpunkt_idx" ON "Begransning"("tidpunkt");
