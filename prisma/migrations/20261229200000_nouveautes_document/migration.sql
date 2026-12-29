-- Nouveautés : le bouton peut ouvrir un document PDF envoyé sur Cloudinary.
-- Ajoute seulement une colonne FACULTATIVE (vide pour les nouveautés existantes) : aucune donnée perdue.

-- AlterTable
ALTER TABLE "nouveautes" ADD COLUMN     "documentPublicId" TEXT;

