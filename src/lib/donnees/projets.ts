/* ------------------------------------------------------------------
   Lecture des projets dans la base (« Data Access Layer »).

   Mêmes règles que equipements.ts :
   - lecture seulement (les écritures seront dans des Server Actions) ;
   - format des types de src/types (type Projet de src/types) ;
   - seulement les champs utiles à l'admin.
------------------------------------------------------------------ */
import "server-only"; // ce fichier ne doit jamais partir dans le navigateur

import { connection } from "next/server";
import { cache } from "react";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { verifierSession } from "@/lib/session";
import type { Projet } from "@/types";

/**
 * Lit les projets qui correspondent au filtre et les convertit au format de l'interface.
 * Fonction interne : les pages utilisent listerProjets() et trouverProjet().
 */
async function lireProjets(filtre: Prisma.ProjetWhereInput): Promise<Projet[]> {
  // Seul l'admin connecté lit ces données (sinon → /connexion)
  await verifierSession();

  // Lire la base à CHAQUE visite, jamais pendant le build
  await connection();

  const lignes = await prisma.projet.findMany({
    where: filtre,
    // Le plus récent en premier. Même date : l'id départage (ordre toujours identique)
    orderBy: [{ dateCreation: "desc" }, { id: "desc" }],
    select: {
      id: true,
      titre: true,
      description: true,
      gouvernorat: true,
      puissanceKwc: true,
      image: true,
      statut: true,
      categorie: { select: { nom: true } }, // seulement le nom de la catégorie
    },
  });

  // Conversion « format base » → « format interface »
  return lignes.map((ligne) => ({
    id: ligne.id,
    titre: ligne.titre,
    categorie: ligne.categorie.nom, // { nom: "Centrale" } → "Centrale"
    gouvernorat: ligne.gouvernorat,
    puissanceKwc: ligne.puissanceKwc,
    description: ligne.description,
    image: ligne.image,
    statut: ligne.statut,
  }));
}

/** Tous les projets, du plus récent au plus ancien. */
export async function listerProjets() {
  return lireProjets({});
}

/**
 * Un seul projet, ou null s'il n'existe pas (→ page 404).
 * cache() : la page le demande 2 fois (titre de l'onglet + contenu),
 * mais la base n'est interrogée qu'une seule fois pendant cette visite.
 */
export const trouverProjet = cache(async (id: string) => {
  const resultat = await lireProjets({ id });
  return resultat[0] ?? null;
});

/** Les noms des catégories de projets, de A à Z : ["Agriculture", "Centrale", ...] */
export async function listerCategoriesProjet() {
  await verifierSession(); // seul l'admin connecté lit ces données (sinon → /connexion)
  await connection(); // lecture à chaque visite (voir lireProjets)
  const lignes = await prisma.categorieProjet.findMany({ orderBy: { nom: "asc" }, select: { nom: true } });
  return lignes.map((ligne) => ligne.nom);
}
