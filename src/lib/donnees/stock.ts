/* ------------------------------------------------------------------
   Lecture de l'historique du stock dans la base (« Data Access Layer »).

   Mêmes règles que equipements.ts :
   - lecture seulement ;
   - même format que les mocks (type MouvementStock de src/types) ;
   - seulement les champs utiles.
------------------------------------------------------------------ */
import "server-only"; // ce fichier ne doit jamais partir dans le navigateur

import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import type { MouvementStock } from "@/types";

/** Tous les mouvements de stock, du plus récent au plus ancien. */
export async function listerMouvements(): Promise<MouvementStock[]> {
  // TODO (connexion admin) : vérifier ici que l'admin est connecté

  // Lire la base à CHAQUE visite, jamais pendant le build
  await connection();

  const lignes = await prisma.mouvementStock.findMany({
    // Le plus récent en premier. Même date (ex. 2 produits d'une même livraison) :
    // l'id départage, sinon PostgreSQL pourrait les renvoyer dans un ordre différent à chaque fois
    orderBy: [{ date: "desc" }, { id: "desc" }],
    select: {
      id: true,
      date: true,
      type: true,
      quantite: true,
      libelle: true,
      reference: true,
      motif: true,
      bonLivraison: true,
      produitId: true,
    },
  });

  // Conversion « format base » → « format interface »
  return lignes.map((ligne) => ({
    id: ligne.id,
    date: ligne.date.toISOString(), // Date → texte (« 2026-12-28T14:30:00.000Z »)
    produitId: ligne.produitId,
    modele: ligne.libelle, // nom du modèle (ou du produit) AU MOMENT du mouvement
    type: ligne.type,
    quantite: ligne.quantite,
    // La base renvoie null pour un champ vide, l'interface attend undefined
    reference: ligne.reference ?? undefined,
    motif: ligne.motif ?? undefined,
    bonLivraison: ligne.bonLivraison ?? undefined,
  }));
}
