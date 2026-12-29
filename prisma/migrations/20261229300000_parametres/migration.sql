-- Ajoute la table des paramètres (une seule ligne, id « principal »).
-- Cette migration CRÉE seulement : les tables existantes ne sont pas touchées.

-- CreateTable
CREATE TABLE "parametres" (
    "id" TEXT NOT NULL DEFAULT 'principal',
    "email" TEXT NOT NULL,
    "telephone" TEXT NOT NULL,
    "adresse" TEXT NOT NULL,
    "lienMaps" TEXT NOT NULL,
    "slogan" TEXT NOT NULL,
    "calculAuto" BOOLEAN NOT NULL DEFAULT true,
    "installations" INTEGER NOT NULL,
    "puissanceKwc" DOUBLE PRECISION NOT NULL,
    "anneesExperience" INTEGER NOT NULL,
    "garantiePanneaux" INTEGER NOT NULL,
    "clientsSatisfaits" INTEGER NOT NULL,
    "destinataires" TEXT[],
    "notifEtudes" BOOLEAN NOT NULL,
    "notifMessages" BOOLEAN NOT NULL,
    "notifDevisPanier" BOOLEAN NOT NULL,
    "tauxTva" INTEGER NOT NULL,
    "validiteJours" INTEGER NOT NULL,
    "texteBasDePage" TEXT NOT NULL,
    "seuilAlerteStock" INTEGER NOT NULL,
    "dateModification" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "parametres_pkey" PRIMARY KEY ("id")
);

