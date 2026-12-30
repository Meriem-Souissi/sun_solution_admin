-- Notes des études : ajoute le compte de l'auteur (seul lui peut supprimer sa note).
-- Ajoute seulement une colonne facultative : les données existantes ne sont pas modifiées.
-- AlterTable
ALTER TABLE "notes_etudes" ADD COLUMN     "auteurId" TEXT;

-- AddForeignKey
ALTER TABLE "notes_etudes" ADD CONSTRAINT "notes_etudes_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;

