/* ------------------------------------------------------------------
   Lecture des nouveautés dans la base (« Data Access Layer »).

   Mêmes règles que projets.ts :
   - lecture seulement (les écritures seront dans des Server Actions) ;
   - format des types de src/types (type Nouveaute de src/types) ;
   - seulement les champs utiles à l'admin.
------------------------------------------------------------------ */
import "server-only"; // ce fichier ne doit jamais partir dans le navigateur

import { connection } from "next/server";
import { cache } from "react";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { verifierSession } from "@/lib/session";
import type { Nouveaute } from "@/types";

/**
 * Lit les nouveautés qui correspondent au filtre et les convertit au format de l'interface.
 * Fonction interne : les pages utilisent listerNouveautes() et trouverNouveaute().
 */
async function lireNouveautes(filtre: Prisma.NouveauteWhereInput): Promise<Nouveaute[]> {
  // Seul l'admin connecté lit ces données (sinon → /connexion)
  await verifierSession();

  // Lire la base à CHAQUE visite, jamais pendant le build
  await connection();

  const lignes = await prisma.nouveaute.findMany({
    where: filtre,
    // Ordre du carrousel. « ordre » n'est pas @unique : l'id départage (ordre toujours identique)
    orderBy: [{ ordre: "asc" }, { id: "asc" }],
    select: {
      id: true,
      badge: true,
      titre: true,
      description: true,
      image: true,
      boutonTexte: true,
      lien: true,
      documentPublicId: true, // seulement pour savoir si le lien est un document joint
      datePublication: true,
      statut: true,
      ordre: true,
    },
  });

  // Conversion « format base » → « format interface »
  return lignes.map(({ documentPublicId, ...ligne }) => ({
    ...ligne,
    // Colonne DATE → objet Date à minuit UTC → on garde « AAAA-MM-JJ » (format du champ date)
    datePublication: ligne.datePublication.toISOString().slice(0, 10),
    // L'identifiant Cloudinary reste sur le serveur : l'interface a seulement besoin de savoir « oui / non »
    documentJoint: documentPublicId !== null,
  }));
}

/** Toutes les nouveautés, dans l'ordre du carrousel. */
export async function listerNouveautes() {
  return lireNouveautes({});
}

/**
 * Une seule nouveauté, ou null si elle n'existe pas (→ page 404).
 * cache() : la page la demande 2 fois (titre de l'onglet + contenu),
 * mais la base n'est interrogée qu'une seule fois pendant cette visite.
 */
export const trouverNouveaute = cache(async (id: string) => {
  const resultat = await lireNouveautes({ id });
  return resultat[0] ?? null;
});

/** Badges déjà utilisés (suggestions du formulaire), sans doublon, de A à Z. */
export async function listerBadgesNouveautes() {
  await verifierSession(); // seul l'admin connecté lit ces données (sinon → /connexion)
  await connection(); // lecture à chaque visite (voir lireNouveautes)
  const lignes = await prisma.nouveaute.findMany({
    where: { badge: { not: "" } }, // un badge vide n'est pas une suggestion
    distinct: ["badge"], // chaque badge une seule fois (comme new Set(...))
    orderBy: { badge: "asc" },
    select: { badge: true },
  });
  return lignes.map((ligne) => ligne.badge);
}
