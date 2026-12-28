-- Ajoute les projets (page /projets du site) et leurs catégories.
-- Cette migration CRÉE seulement : les tables existantes (produits, stock…) ne sont pas touchées.

-- CreateEnum
CREATE TYPE "PublicationStatut" AS ENUM ('brouillon', 'publie');

-- CreateTable
CREATE TABLE "categories_projet" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,

    CONSTRAINT "categories_projet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projets" (
    "id" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "gouvernorat" TEXT NOT NULL,
    "puissanceKwc" DOUBLE PRECISION NOT NULL,
    "image" TEXT NOT NULL,
    "imagePublicId" TEXT,
    "statut" "PublicationStatut" NOT NULL DEFAULT 'brouillon',
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateModification" TIMESTAMP(3) NOT NULL,
    "categorieId" TEXT NOT NULL,

    CONSTRAINT "projets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "categories_projet_nom_key" ON "categories_projet"("nom");

-- CreateIndex
CREATE INDEX "projets_categorieId_idx" ON "projets"("categorieId");

-- AddForeignKey
ALTER TABLE "projets" ADD CONSTRAINT "projets_categorieId_fkey" FOREIGN KEY ("categorieId") REFERENCES "categories_projet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

