-- Documents des études : rubrique (champ du formulaire) et format du fichier privé
ALTER TABLE "documents_etudes" ADD COLUMN     "format" TEXT,
ADD COLUMN     "rubrique" TEXT;

-- Règles vérifiées par la base elle-même :
-- 1. seulement les 3 formats acceptés
ALTER TABLE "documents_etudes" ADD CONSTRAINT "documents_etudes_format_valide"
  CHECK ("format" IS NULL OR "format" IN ('pdf', 'jpg', 'png'));
-- 2. un vrai fichier a toujours un format, un document fictif (démo) n'en a pas
ALTER TABLE "documents_etudes" ADD CONSTRAINT "documents_etudes_format_si_fichier"
  CHECK (("fichier" IS NULL) = ("format" IS NULL));
