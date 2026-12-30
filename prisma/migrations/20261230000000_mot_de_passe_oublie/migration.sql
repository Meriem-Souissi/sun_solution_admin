-- « Mot de passe oublié » : une ligne par lien envoyé par e-mail (empreinte du jeton, expiration).
-- Cette migration CRÉE seulement : les tables existantes ne sont pas touchées.
-- CreateTable
CREATE TABLE "reinitialisations_mot_de_passe" (
    "id" TEXT NOT NULL,
    "jetonHash" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "expireLe" TIMESTAMP(3) NOT NULL,
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reinitialisations_mot_de_passe_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "reinitialisations_mot_de_passe_jetonHash_key" ON "reinitialisations_mot_de_passe"("jetonHash");

-- CreateIndex
CREATE INDEX "reinitialisations_mot_de_passe_adminId_dateCreation_idx" ON "reinitialisations_mot_de_passe"("adminId", "dateCreation");

-- AddForeignKey
ALTER TABLE "reinitialisations_mot_de_passe" ADD CONSTRAINT "reinitialisations_mot_de_passe_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "admins"("id") ON DELETE CASCADE ON UPDATE CASCADE;

