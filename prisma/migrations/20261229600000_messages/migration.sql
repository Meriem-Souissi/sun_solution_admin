-- Ajoute les messages du formulaire de contact et les réponses envoyées depuis l'admin.
-- Cette migration CRÉE seulement : les tables existantes ne sont pas touchées.
-- CreateEnum
CREATE TYPE "MessageStatut" AS ENUM ('non_lu', 'lu', 'traite', 'archive');

-- CreateTable
CREATE TABLE "messages" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "telephone" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "adresse" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "statut" "MessageStatut" NOT NULL DEFAULT 'non_lu',
    "ipEmpreinte" TEXT,
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reponses_messages" (
    "id" TEXT NOT NULL,
    "texte" TEXT NOT NULL,
    "auteur" TEXT NOT NULL,
    "dateEnvoi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "messageId" TEXT NOT NULL,

    CONSTRAINT "reponses_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "messages_statut_idx" ON "messages"("statut");

-- CreateIndex
CREATE INDEX "messages_dateCreation_idx" ON "messages"("dateCreation");

-- CreateIndex
CREATE INDEX "messages_ipEmpreinte_dateCreation_idx" ON "messages"("ipEmpreinte", "dateCreation");

-- CreateIndex
CREATE INDEX "reponses_messages_messageId_idx" ON "reponses_messages"("messageId");

-- AddForeignKey
ALTER TABLE "reponses_messages" ADD CONSTRAINT "reponses_messages_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

