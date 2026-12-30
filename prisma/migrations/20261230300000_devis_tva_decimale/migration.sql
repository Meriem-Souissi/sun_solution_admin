-- Taux de TVA à 2 décimales (Paramètres et devis), et auteur du dernier enregistrement d'un devis.
-- Les taux existants (19) deviennent 19.00 : aucune donnée perdue. La nouvelle colonne est facultative.
-- AlterTable
ALTER TABLE "devis" ADD COLUMN     "enregistrePar" TEXT,
ALTER COLUMN "tauxTva" SET DATA TYPE DECIMAL(5,2);

-- AlterTable
ALTER TABLE "parametres" ALTER COLUMN "tauxTva" SET DATA TYPE DECIMAL(5,2);

