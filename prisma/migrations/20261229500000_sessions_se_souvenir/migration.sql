-- Sessions : mémorise la case « Se souvenir de moi » (7 jours prolongés, sinon 12 h).
-- Ajoute seulement une colonne (valeur par défaut false) : aucune donnée perdue.

-- AlterTable
ALTER TABLE "sessions" ADD COLUMN     "seSouvenir" BOOLEAN NOT NULL DEFAULT false;

