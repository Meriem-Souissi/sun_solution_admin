-- Partie 8 : demandes de devis envoyées depuis le panier du site (demandes, lignes du panier, historique).
-- La table « devis » devient partagée : un devis appartient à une étude OU à une demande panier.
-- Seulement des ajouts ; « etudeId » devient facultatif (les 10 devis existants gardent leur étude).

-- CreateEnum
CREATE TYPE "DevisPanierStatut" AS ENUM ('nouvelle', 'devis_envoye', 'confirmee', 'livree', 'annulee');

-- AlterTable
ALTER TABLE "devis" ADD COLUMN     "demandePanierId" TEXT,
ALTER COLUMN "etudeId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "demandes_panier" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "telephone" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "adresse" TEXT NOT NULL,
    "message" TEXT,
    "statut" "DevisPanierStatut" NOT NULL DEFAULT 'nouvelle',
    "bonLivraison" TEXT,
    "ipEmpreinte" TEXT,
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "demandes_panier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lignes_panier" (
    "id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "produit" TEXT NOT NULL,
    "quantite" INTEGER NOT NULL,
    "demandeId" TEXT NOT NULL,

    CONSTRAINT "lignes_panier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "historique_panier" (
    "id" TEXT NOT NULL,
    "statut" "DevisPanierStatut" NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "auteur" TEXT,
    "demandeId" TEXT NOT NULL,

    CONSTRAINT "historique_panier_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "demandes_panier_reference_key" ON "demandes_panier"("reference");

-- CreateIndex
CREATE INDEX "demandes_panier_statut_idx" ON "demandes_panier"("statut");

-- CreateIndex
CREATE INDEX "demandes_panier_dateCreation_idx" ON "demandes_panier"("dateCreation");

-- CreateIndex
CREATE INDEX "demandes_panier_ipEmpreinte_dateCreation_idx" ON "demandes_panier"("ipEmpreinte", "dateCreation");

-- CreateIndex
CREATE INDEX "lignes_panier_demandeId_idx" ON "lignes_panier"("demandeId");

-- CreateIndex
CREATE INDEX "historique_panier_demandeId_idx" ON "historique_panier"("demandeId");

-- CreateIndex
CREATE UNIQUE INDEX "devis_demandePanierId_key" ON "devis"("demandePanierId");

-- AddForeignKey
ALTER TABLE "devis" ADD CONSTRAINT "devis_demandePanierId_fkey" FOREIGN KEY ("demandePanierId") REFERENCES "demandes_panier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lignes_panier" ADD CONSTRAINT "lignes_panier_demandeId_fkey" FOREIGN KEY ("demandeId") REFERENCES "demandes_panier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historique_panier" ADD CONSTRAINT "historique_panier_demandeId_fkey" FOREIGN KEY ("demandeId") REFERENCES "demandes_panier"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Ajouté à la main (Prisma ne sait pas écrire cette règle dans le schéma) :
-- un devis est relié à EXACTEMENT une chose : une étude, ou une demande panier.
-- num_nonnulls(a, b) = nombre de valeurs remplies parmi a et b.
ALTER TABLE "devis" ADD CONSTRAINT "devis_une_seule_demande" CHECK (num_nonnulls("etudeId", "demandePanierId") = 1);
