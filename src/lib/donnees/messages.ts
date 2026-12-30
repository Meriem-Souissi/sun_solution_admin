/* ------------------------------------------------------------------
   Lecture des messages de contact dans la base (« Data Access Layer »).

   Mêmes règles que projets.ts :
   - lecture seulement (les écritures sont dans src/actions/messages.ts) ;
   - format des types de src/types (types Message et MessageResume de src/types) ;
   - seulement les champs utiles à l'admin (l'empreinte IP reste sur le serveur).
------------------------------------------------------------------ */
import "server-only"; // ce fichier ne doit jamais partir dans le navigateur

import { connection } from "next/server";
import { cache } from "react";
import type { Prisma } from "@/generated/prisma/client";
import { DELAI_REPONSE_HEURES } from "@/lib/delai";
import { prisma } from "@/lib/prisma";
import { verifierSession } from "@/lib/session";
import type { Message, MessageResume } from "@/types";

// Champs lus pour chaque message (ipEmpreinte n'en fait pas partie)
const CHAMPS_MESSAGE = {
  id: true,
  nom: true,
  telephone: true,
  email: true,
  adresse: true,
  message: true,
  statut: true,
  dateCreation: true,
} satisfies Prisma.MessageSelect;

// Ordre d'affichage : le plus récent en premier (l'id départage deux dates égales)
const PLUS_RECENT_EN_PREMIER: Prisma.MessageOrderByWithRelationInput[] = [
  { dateCreation: "desc" },
  { id: "asc" },
];

// Une ligne lue avec CHAMPS_MESSAGE (type calculé par Prisma)
type LigneMessage = Prisma.MessageGetPayload<{ select: typeof CHAMPS_MESSAGE }>;

/** Conversion « format base » → « format interface » (la date devient un texte ISO). */
function versResume(ligne: LigneMessage): MessageResume {
  return { ...ligne, dateCreation: ligne.dateCreation.toISOString() };
}

/** Tous les messages, du plus récent au plus ancien (page Messages). */
export async function listerMessages(): Promise<MessageResume[]> {
  // Seul l'admin connecté lit ces données (sinon → /connexion)
  await verifierSession();

  // Lire la base à CHAQUE visite, jamais pendant le build
  await connection();

  const lignes = await prisma.message.findMany({
    orderBy: PLUS_RECENT_EN_PREMIER,
    select: CHAMPS_MESSAGE,
  });
  return lignes.map(versResume);
}

/**
 * Un seul message avec ses réponses, ou null s'il n'existe pas (→ page 404).
 * cache() : la page le demande 2 fois (titre de l'onglet + contenu),
 * mais la base n'est interrogée qu'une seule fois pendant cette visite.
 */
export const trouverMessage = cache(async (id: string): Promise<Message | null> => {
  await verifierSession(); // seul l'admin connecté lit ces données (sinon → /connexion)
  await connection(); // lecture à chaque visite

  const ligne = await prisma.message.findUnique({
    where: { id },
    select: {
      ...CHAMPS_MESSAGE,
      // Les réponses, de la plus ancienne à la plus récente (ordre de la conversation)
      reponses: {
        orderBy: [{ dateEnvoi: "asc" }, { id: "asc" }],
        select: { id: true, texte: true, auteur: true, dateEnvoi: true },
      },
    },
  });
  if (!ligne) return null;

  const { reponses, ...message } = ligne;
  return {
    ...versResume(message),
    reponses: reponses.map((r) => ({
      id: r.id,
      texte: r.texte,
      auteur: r.auteur,
      date: r.dateEnvoi.toISOString(),
    })),
  };
});

/**
 * Nombre de messages non lus (pastille « Messages » du menu).
 * cache() : un seul comptage par visite, même si plusieurs composants le demandent.
 */
export const compterMessagesNonLus = cache(async () => {
  await verifierSession(); // seul l'admin connecté lit ces données (sinon → /connexion)
  await connection(); // lecture à chaque visite
  return prisma.message.count({ where: { statut: "non_lu" } });
});

/**
 * Ce que le tableau de bord affiche sur les messages :
 * - le nombre de non lus, et parmi eux ceux qui attendent depuis plus de 48 h ;
 * - les 5 derniers messages reçus.
 * La base fait les calculs : on ne lit pas tous les messages pour en afficher 5.
 */
export async function lireResumeMessages() {
  await verifierSession(); // seul l'admin connecté lit ces données (sinon → /connexion)
  await connection(); // lecture à chaque visite

  // Reçu AVANT cette date = délai de réponse dépassé (même règle que delaiReponse())
  const limiteRetard = new Date(Date.now() - DELAI_REPONSE_HEURES * 60 * 60 * 1000);

  // Les 3 lectures sont indépendantes : on les lance en même temps
  const [nonLus, nonLusEnRetard, derniers] = await Promise.all([
    compterMessagesNonLus(), // même comptage que la pastille du menu
    prisma.message.count({ where: { statut: "non_lu", dateCreation: { lte: limiteRetard } } }),
    prisma.message.findMany({ orderBy: PLUS_RECENT_EN_PREMIER, take: 5, select: CHAMPS_MESSAGE }),
  ]);

  return { nonLus, nonLusEnRetard, derniers: derniers.map(versResume) };
}
