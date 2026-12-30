-- Étape S1a : mode de réception d'une demande panier (livraison ou retrait en atelier).
-- Les demandes déjà enregistrées ont toutes une adresse : elles deviennent « livraison » (valeur par défaut).

-- CreateEnum
CREATE TYPE "Reception" AS ENUM ('livraison', 'retrait');

-- AlterTable
ALTER TABLE "demandes_panier" ADD COLUMN     "reception" "Reception" NOT NULL DEFAULT 'livraison',
ALTER COLUMN "adresse" DROP NOT NULL;

-- Règle de cohérence (filet de sécurité, ajouté à la main : Prisma ne sait pas écrire les CHECK) :
--   livraison → une adresse non vide est obligatoire ;
--   retrait   → aucune adresse (null).
ALTER TABLE "demandes_panier" ADD CONSTRAINT "demandes_panier_adresse_selon_reception" CHECK (
  ("reception" = 'livraison' AND "adresse" IS NOT NULL AND btrim("adresse") <> '')
  OR ("reception" = 'retrait' AND "adresse" IS NULL)
);
