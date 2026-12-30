-- Ajoute les demandes d'étude (historique, notes, documents), leurs devis et les compteurs de références.
-- Cette migration CRÉE seulement : les tables existantes ne sont pas touchées.
-- CreateEnum
CREATE TYPE "EtudeStatut" AS ENUM ('nouveau', 'contacte', 'visite_planifiee', 'etude_envoyee', 'demarches', 'installation', 'mise_en_service', 'gagne', 'perdu');

-- CreateEnum
CREATE TYPE "TypeClient" AS ENUM ('physique', 'morale');

-- CreateEnum
CREATE TYPE "TypeProjet" AS ENUM ('autorisation', 'autoproduction', 'pompage');

-- CreateTable
CREATE TABLE "etudes" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "telephone" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "adresse" TEXT NOT NULL,
    "typeClient" "TypeClient" NOT NULL,
    "matricule" TEXT,
    "typeProjet" "TypeProjet" NOT NULL,
    "etape2" JSONB NOT NULL,
    "etape3" JSONB NOT NULL,
    "statut" "EtudeStatut" NOT NULL DEFAULT 'nouveau',
    "visiteTechnique" TIMESTAMP(3),
    "ipEmpreinte" TEXT,
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "etudes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "historique_etudes" (
    "id" TEXT NOT NULL,
    "statut" "EtudeStatut" NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "auteur" TEXT,
    "etudeId" TEXT NOT NULL,

    CONSTRAINT "historique_etudes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notes_etudes" (
    "id" TEXT NOT NULL,
    "texte" TEXT NOT NULL,
    "auteur" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "etudeId" TEXT NOT NULL,

    CONSTRAINT "notes_etudes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documents_etudes" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "fichier" TEXT,
    "etudeId" TEXT NOT NULL,

    CONSTRAINT "documents_etudes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "devis" (
    "id" TEXT NOT NULL,
    "tauxTva" INTEGER NOT NULL,
    "dateModification" TIMESTAMP(3) NOT NULL,
    "etudeId" TEXT NOT NULL,

    CONSTRAINT "devis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lignes_devis" (
    "id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "designation" TEXT NOT NULL,
    "quantite" INTEGER NOT NULL,
    "prixUnitaire" DECIMAL(12,3) NOT NULL,
    "devisId" TEXT NOT NULL,

    CONSTRAINT "lignes_devis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compteurs_references" (
    "nom" TEXT NOT NULL,
    "valeur" INTEGER NOT NULL,

    CONSTRAINT "compteurs_references_pkey" PRIMARY KEY ("nom")
);

-- CreateIndex
CREATE UNIQUE INDEX "etudes_reference_key" ON "etudes"("reference");

-- CreateIndex
CREATE INDEX "etudes_statut_idx" ON "etudes"("statut");

-- CreateIndex
CREATE INDEX "etudes_dateCreation_idx" ON "etudes"("dateCreation");

-- CreateIndex
CREATE INDEX "etudes_ipEmpreinte_dateCreation_idx" ON "etudes"("ipEmpreinte", "dateCreation");

-- CreateIndex
CREATE INDEX "historique_etudes_etudeId_idx" ON "historique_etudes"("etudeId");

-- CreateIndex
CREATE INDEX "notes_etudes_etudeId_idx" ON "notes_etudes"("etudeId");

-- CreateIndex
CREATE INDEX "documents_etudes_etudeId_idx" ON "documents_etudes"("etudeId");

-- CreateIndex
CREATE UNIQUE INDEX "devis_etudeId_key" ON "devis"("etudeId");

-- CreateIndex
CREATE INDEX "lignes_devis_devisId_idx" ON "lignes_devis"("devisId");

-- AddForeignKey
ALTER TABLE "historique_etudes" ADD CONSTRAINT "historique_etudes_etudeId_fkey" FOREIGN KEY ("etudeId") REFERENCES "etudes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notes_etudes" ADD CONSTRAINT "notes_etudes_etudeId_fkey" FOREIGN KEY ("etudeId") REFERENCES "etudes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents_etudes" ADD CONSTRAINT "documents_etudes_etudeId_fkey" FOREIGN KEY ("etudeId") REFERENCES "etudes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "devis" ADD CONSTRAINT "devis_etudeId_fkey" FOREIGN KEY ("etudeId") REFERENCES "etudes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lignes_devis" ADD CONSTRAINT "lignes_devis_devisId_fkey" FOREIGN KEY ("devisId") REFERENCES "devis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

