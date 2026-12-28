"use server"; // toutes les fonctions de ce fichier s'exécutent SUR LE SERVEUR

/* ------------------------------------------------------------------
   Server Actions des équipements (écritures dans la base).

   Chaque action suit toujours les mêmes étapes :
   1. (plus tard) vérifier que l'admin est connecté
   2. revérifier les données reçues (elles viennent du navigateur)
   3. écrire dans la base
   4. revalidatePath() → Next réaffiche les pages avec les données à jour
   5. renvoyer { ok: true } ou { ok: false, erreur: "..." } au composant

   ⚠️ Une Server Action peut être appelée par une requête POST directe,
   pas seulement par nos boutons : les vérifications 1 et 2 sont obligatoires.
------------------------------------------------------------------ */

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

/** Réponse renvoyée par chaque action au composant qui l'appelle. */
export type ResultatAction = { ok: true } | { ok: false; erreur: string };

/** Interrupteur « En ligne » : affiche (true) ou masque (false) un produit sur le site. */
export async function changerVisibilite(id: string, enLigne: boolean): Promise<ResultatAction> {
  // 1. TODO (connexion admin) : vérifier ici que l'admin est connecté

  // 2. Vérifier les données reçues
  if (typeof id !== "string" || id === "" || typeof enLigne !== "boolean") {
    return { ok: false, erreur: "Données invalides." };
  }

  // 3. Écrire dans la base
  try {
    await prisma.produit.update({
      where: { id },
      data: { visibilite: enLigne ? "en_ligne" : "masque" },
    });
  } catch (erreur) {
    // P2025 = aucune ligne trouvée (produit supprimé entre-temps)
    if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === "P2025") {
      return { ok: false, erreur: "Ce produit n'existe plus. Actualisez la page." };
    }
    // Autre problème (base arrêtée…) : détail dans le terminal, message simple pour l'admin
    console.error("changerVisibilite :", erreur);
    return { ok: false, erreur: "Enregistrement impossible. Réessayez dans un instant." };
  }

  // 4. Les pages Équipements seront relues dans la base à la prochaine visite
  revalidatePath("/equipements");

  // 5. Tout s'est bien passé
  return { ok: true };
}

/**
 * Supprime un produit (et ses modèles, automatiquement : onDelete Cascade).
 * Refusé si le produit a un historique de stock : on ne perd jamais l'historique.
 */
export async function supprimerProduit(id: string): Promise<ResultatAction> {
  // 1. TODO (connexion admin) : vérifier ici que l'admin est connecté

  // 2. Vérifier les données reçues
  if (typeof id !== "string" || id === "") {
    return { ok: false, erreur: "Données invalides." };
  }

  try {
    // 3a. Le produit a-t-il des mouvements de stock (réceptions, sorties, corrections) ?
    const nbMouvements = await prisma.mouvementStock.count({ where: { produitId: id } });
    if (nbMouvements > 0) {
      return {
        ok: false,
        erreur: "Ce produit a un historique de stock : il ne peut pas être supprimé. Masquez-le plutôt.",
      };
    }

    // 3b. Pas d'historique : suppression (les modèles partent avec lui)
    await prisma.produit.delete({ where: { id } });
  } catch (erreur) {
    if (erreur instanceof Prisma.PrismaClientKnownRequestError) {
      // P2025 = produit introuvable (déjà supprimé)
      if (erreur.code === "P2025") {
        return { ok: false, erreur: "Ce produit n'existe plus. Actualisez la page." };
      }
      // P2003 = bloqué par un lien (un mouvement ajouté entre le comptage et la suppression)
      if (erreur.code === "P2003") {
        return {
          ok: false,
          erreur: "Ce produit a un historique de stock : il ne peut pas être supprimé. Masquez-le plutôt.",
        };
      }
    }
    console.error("supprimerProduit :", erreur);
    return { ok: false, erreur: "Suppression impossible. Réessayez dans un instant." };
  }

  // 4. Les pages Équipements seront relues dans la base
  revalidatePath("/equipements");

  // 5. Tout s'est bien passé
  return { ok: true };
}
