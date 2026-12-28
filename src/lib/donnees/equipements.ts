/* ------------------------------------------------------------------
   Lecture des équipements dans la base (« Data Access Layer »).

   Règles de ce fichier :
   - il ne fait QUE lire (les écritures seront dans des Server Actions) ;
   - il renvoie les données au MÊME format que les mocks (type Produit
     de src/types), pour que les composants d'affichage ne changent pas ;
   - il ne sélectionne que les champs utiles à l'admin.
------------------------------------------------------------------ */
import "server-only"; // ce fichier ne doit jamais partir dans le navigateur

import { connection } from "next/server";
import { cache } from "react";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { Produit } from "@/types";

/**
 * Lit les produits qui correspondent au filtre, avec leurs modèles,
 * puis les convertit au format utilisé par l'interface.
 * Fonction interne : les pages utilisent listerProduits() et trouverProduit().
 */
async function lireProduits(filtre: Prisma.ProduitWhereInput): Promise<Produit[]> {
  // TODO (connexion admin) : vérifier ici que l'admin est connecté

  // Lire la base à CHAQUE visite, jamais pendant le build (sinon les données seraient figées)
  await connection();

  const lignes = await prisma.produit.findMany({
    where: filtre,
    orderBy: { ordre: "asc" }, // même ordre que sur la page /equipements du site
    select: {
      id: true,
      nom: true,
      description: true,
      caracteristiques: true,
      image: true,
      ficheTechnique: true,
      badge: true,
      calculateur: true,
      stock: true,
      seuilAlerte: true,
      visibilite: true,
      ordre: true,
      // Pour les listes, on ne prend que le nom (pas l'id)
      categorie: { select: { nom: true } },
      marque: { select: { nom: true } },
      unite: { select: { nom: true } },
      modeles: {
        orderBy: { ordre: "asc" },
        select: { id: true, nom: true, puissance: true, stock: true }, // id : pour savoir QUEL modèle modifier
      },
    },
  });

  // Conversion « format base » → « format interface »
  return lignes.map((ligne) => ({
    id: ligne.id,
    nom: ligne.nom,
    description: ligne.description,
    caracteristiques: ligne.caracteristiques,
    image: ligne.image,
    // La base renvoie null pour un champ vide, l'interface attend undefined
    ficheTechnique: ligne.ficheTechnique ?? undefined,
    badge: ligne.badge ?? undefined,
    calculateur: ligne.calculateur ?? undefined,
    // { nom: "Jonsol" } → "Jonsol"
    categorie: ligne.categorie.nom,
    marque: ligne.marque.nom,
    unitePuissance: ligne.unite.nom,
    modeles: ligne.modeles,
    stock: ligne.stock,
    seuilAlerte: ligne.seuilAlerte,
    visibilite: ligne.visibilite,
    ordre: ligne.ordre,
  }));
}

/** Tous les produits, du premier au dernier (champ « ordre »). */
export async function listerProduits() {
  return lireProduits({});
}

/**
 * Un seul produit, ou null s'il n'existe pas (→ page 404).
 * cache() : la page le demande 2 fois (titre de l'onglet + contenu),
 * mais la base n'est interrogée qu'une seule fois pendant cette visite.
 */
export const trouverProduit = cache(async (id: string) => {
  const resultat = await lireProduits({ id });
  return resultat[0] ?? null;
});

/** Nombre de produits (le nouveau produit sera placé après le dernier). */
export async function compterProduits() {
  await connection(); // lecture à chaque visite (voir lireProduits)
  return prisma.produit.count();
}

/* ---------------- Listes du formulaire et des filtres ---------------- */
// Chaque fonction renvoie un simple tableau de noms, comme les mocks :
// ["Jonsol", "Huawei", ...]

export async function listerCategories() {
  await connection(); // lecture à chaque visite (voir lireProduits)
  const lignes = await prisma.categorie.findMany({ orderBy: { nom: "asc" }, select: { nom: true } });
  return lignes.map((ligne) => ligne.nom);
}

export async function listerMarques() {
  await connection(); // lecture à chaque visite (voir lireProduits)
  const lignes = await prisma.marque.findMany({ orderBy: { nom: "asc" }, select: { nom: true } });
  return lignes.map((ligne) => ligne.nom);
}

export async function listerUnites() {
  await connection(); // lecture à chaque visite (voir lireProduits)
  const lignes = await prisma.unite.findMany({ orderBy: { nom: "asc" }, select: { nom: true } });
  return lignes.map((ligne) => ligne.nom);
}
