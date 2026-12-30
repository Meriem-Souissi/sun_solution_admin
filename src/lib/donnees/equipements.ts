/* ------------------------------------------------------------------
   Lecture des équipements dans la base (« Data Access Layer »).

   Règles de ce fichier :
   - il ne fait QUE lire (les écritures seront dans des Server Actions) ;
   - il renvoie les données au format du type Produit de src/types,
     celui qu'attendent les composants d'affichage ;
   - il ne sélectionne que les champs utiles à l'admin.
------------------------------------------------------------------ */
import "server-only"; // ce fichier ne doit jamais partir dans le navigateur

import { connection } from "next/server";
import { cache } from "react";
import type { Prisma } from "@/generated/prisma/client";
import type { LienSuggere } from "@/lib/liensSite";
import { prisma } from "@/lib/prisma";
import { verifierSession } from "@/lib/session";
import { alertesStock } from "@/lib/stock";
import type { Produit, ProduitDevis } from "@/types";

/**
 * Lit les produits qui correspondent au filtre, avec leurs modèles,
 * puis les convertit au format utilisé par l'interface.
 * Fonction interne : les pages utilisent listerProduits() et trouverProduit().
 */
async function lireProduits(filtre: Prisma.ProduitWhereInput): Promise<Produit[]> {
  // Seul l'admin connecté lit ces données (sinon → /connexion)
  await verifierSession();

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
  await verifierSession(); // seul l'admin connecté lit ces données (sinon → /connexion)
  await connection(); // lecture à chaque visite (voir lireProduits)
  return prisma.produit.count();
}

/**
 * Nombre d'alertes de stock (pastille « Stock » du menu) : modèles en rupture ou au seuil.
 * Lecture LÉGÈRE (stock et seuil seulement) car le menu est affiché sur chaque page.
 * Tous les produits, même masqués : le stock est physique, comme sur la page Stock.
 * cache() : un seul comptage par visite.
 */
export const compterAlertesStock = cache(async () => {
  await verifierSession();
  await connection();
  const produits = await prisma.produit.findMany({
    select: { id: true, nom: true, stock: true, seuilAlerte: true, modeles: { select: { nom: true, stock: true } } },
  });
  return alertesStock(produits).length;
});

/**
 * Produits pour l'éditeur de devis : seulement le nom, les modèles et le stock
 * (suggestions du champ « Désignation » et remarques « En stock / Rupture »).
 * Tous les produits, même masqués sur le site : un produit retiré du site peut encore être vendu.
 */
export async function listerProduitsPourDevis(): Promise<ProduitDevis[]> {
  await verifierSession(); // seul l'admin connecté lit ces données (sinon → /connexion)
  await connection(); // lecture à chaque visite : le stock doit être celui du moment
  const lignes = await prisma.produit.findMany({
    orderBy: { ordre: "asc" },
    select: {
      id: true,
      nom: true,
      stock: true,
      seuilAlerte: true,
      unite: { select: { nom: true } },
      modeles: { orderBy: { ordre: "asc" }, select: { id: true, nom: true, puissance: true, stock: true } },
    },
  });
  return lignes.map((p) => ({
    id: p.id,
    nom: p.nom,
    stock: p.stock,
    seuilAlerte: p.seuilAlerte,
    unitePuissance: p.unite.nom,
    modeles: p.modeles,
  }));
}

/* ---------------- Listes du formulaire et des filtres ---------------- */
// Chaque fonction renvoie un simple tableau de noms :
// ["Jonsol", "Huawei", ...]

export async function listerCategories() {
  await verifierSession(); // seul l'admin connecté lit ces données (sinon → /connexion)
  await connection(); // lecture à chaque visite (voir lireProduits)
  const lignes = await prisma.categorie.findMany({ orderBy: { nom: "asc" }, select: { nom: true } });
  return lignes.map((ligne) => ligne.nom);
}

export async function listerMarques() {
  await verifierSession(); // seul l'admin connecté lit ces données (sinon → /connexion)
  await connection(); // lecture à chaque visite (voir lireProduits)
  const lignes = await prisma.marque.findMany({ orderBy: { nom: "asc" }, select: { nom: true } });
  return lignes.map((ligne) => ligne.nom);
}

export async function listerUnites() {
  await verifierSession(); // seul l'admin connecté lit ces données (sinon → /connexion)
  await connection(); // lecture à chaque visite (voir lireProduits)
  const lignes = await prisma.unite.findMany({ orderBy: { nom: "asc" }, select: { nom: true } });
  return lignes.map((ligne) => ligne.nom);
}

/**
 * Fiches techniques des produits (suggestions du champ « Lien » des nouveautés).
 * Seulement les produits qui ont une fiche, dans l'ordre de la page Équipements.
 */
export async function listerFichesTechniques(): Promise<LienSuggere[]> {
  await verifierSession(); // seul l'admin connecté lit ces données (sinon → /connexion)
  await connection(); // lecture à chaque visite (voir lireProduits)
  const lignes = await prisma.produit.findMany({
    where: { ficheTechnique: { not: null } },
    orderBy: { ordre: "asc" },
    select: { nom: true, ficheTechnique: true },
  });

  // Deux produits peuvent partager la même fiche : on garde chaque adresse une seule fois
  const dejaVues = new Set<string>();
  const fiches: LienSuggere[] = [];
  for (const ligne of lignes) {
    if (!ligne.ficheTechnique || dejaVues.has(ligne.ficheTechnique)) continue;
    dejaVues.add(ligne.ficheTechnique);
    fiches.push({ valeur: ligne.ficheTechnique, label: `Fiche technique — ${ligne.nom}` });
  }
  return fiches;
}
