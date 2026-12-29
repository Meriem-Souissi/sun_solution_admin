-- Ajoute les nouveautés (carrousel « À la Une » de la page d'accueil du site).
-- Cette migration CRÉE seulement : les tables existantes ne sont pas touchées.
-- (L'enum "PublicationStatut" existe déjà : il a été créé avec les projets.)

-- CreateTable
CREATE TABLE "nouveautes" (
    "id" TEXT NOT NULL,
    "badge" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "image" TEXT NOT NULL,
    "imagePublicId" TEXT,
    "boutonTexte" TEXT NOT NULL,
    "lien" TEXT NOT NULL,
    "datePublication" DATE NOT NULL,
    "statut" "PublicationStatut" NOT NULL DEFAULT 'brouillon',
    "ordre" INTEGER NOT NULL,
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateModification" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "nouveautes_pkey" PRIMARY KEY ("id")
);

