-- CreateEnum
CREATE TYPE "Visibilite" AS ENUM ('en_ligne', 'masque');

-- CreateEnum
CREATE TYPE "Calculateur" AS ENUM ('panneau', 'onduleur', 'batterie', 'variateur');

-- CreateEnum
CREATE TYPE "TypeMouvement" AS ENUM ('reception', 'sortie', 'correction');

-- CreateTable
CREATE TABLE "categories" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marques" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,

    CONSTRAINT "marques_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unites" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,

    CONSTRAINT "unites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "produits" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "caracteristiques" TEXT[],
    "image" TEXT NOT NULL,
    "imagePublicId" TEXT,
    "ficheTechnique" TEXT,
    "ficheTechniquePublicId" TEXT,
    "badge" TEXT,
    "calculateur" "Calculateur",
    "stock" INTEGER NOT NULL DEFAULT 0,
    "seuilAlerte" INTEGER NOT NULL DEFAULT 10,
    "visibilite" "Visibilite" NOT NULL DEFAULT 'en_ligne',
    "ordre" INTEGER NOT NULL,
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateModification" TIMESTAMP(3) NOT NULL,
    "categorieId" TEXT NOT NULL,
    "marqueId" TEXT NOT NULL,
    "uniteId" TEXT NOT NULL,

    CONSTRAINT "produits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "modeles" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "puissance" DOUBLE PRECISION NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "produitId" TEXT NOT NULL,

    CONSTRAINT "modeles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mouvements_stock" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "type" "TypeMouvement" NOT NULL,
    "quantite" INTEGER NOT NULL,
    "libelle" TEXT NOT NULL,
    "reference" TEXT,
    "motif" TEXT,
    "bonLivraison" TEXT,
    "produitId" TEXT NOT NULL,
    "modeleId" TEXT,

    CONSTRAINT "mouvements_stock_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "categories_nom_key" ON "categories"("nom");

-- CreateIndex
CREATE UNIQUE INDEX "marques_nom_key" ON "marques"("nom");

-- CreateIndex
CREATE UNIQUE INDEX "unites_nom_key" ON "unites"("nom");

-- CreateIndex
CREATE INDEX "produits_categorieId_idx" ON "produits"("categorieId");

-- CreateIndex
CREATE INDEX "produits_marqueId_idx" ON "produits"("marqueId");

-- CreateIndex
CREATE INDEX "produits_uniteId_idx" ON "produits"("uniteId");

-- CreateIndex
CREATE INDEX "modeles_produitId_idx" ON "modeles"("produitId");

-- CreateIndex
CREATE UNIQUE INDEX "modeles_produitId_nom_key" ON "modeles"("produitId", "nom");

-- CreateIndex
CREATE INDEX "mouvements_stock_produitId_idx" ON "mouvements_stock"("produitId");

-- CreateIndex
CREATE INDEX "mouvements_stock_modeleId_idx" ON "mouvements_stock"("modeleId");

-- CreateIndex
CREATE INDEX "mouvements_stock_date_idx" ON "mouvements_stock"("date");

-- AddForeignKey
ALTER TABLE "produits" ADD CONSTRAINT "produits_categorieId_fkey" FOREIGN KEY ("categorieId") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "produits" ADD CONSTRAINT "produits_marqueId_fkey" FOREIGN KEY ("marqueId") REFERENCES "marques"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "produits" ADD CONSTRAINT "produits_uniteId_fkey" FOREIGN KEY ("uniteId") REFERENCES "unites"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "modeles" ADD CONSTRAINT "modeles_produitId_fkey" FOREIGN KEY ("produitId") REFERENCES "produits"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mouvements_stock" ADD CONSTRAINT "mouvements_stock_produitId_fkey" FOREIGN KEY ("produitId") REFERENCES "produits"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mouvements_stock" ADD CONSTRAINT "mouvements_stock_modeleId_fkey" FOREIGN KEY ("modeleId") REFERENCES "modeles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
