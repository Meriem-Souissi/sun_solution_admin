"use server"; // toutes les fonctions de ce fichier s'exécutent SUR LE SERVEUR

/* ------------------------------------------------------------------
   Server Actions des projets (écritures dans la base).

   Mêmes étapes que src/actions/equipements.ts :
   1. (plus tard) vérifier que l'admin est connecté
   2. revérifier les données reçues (elles viennent du navigateur)
   3. écrire dans la base
   4. revalidatePath() → Next réaffiche les pages avec les données à jour
   5. renvoyer { ok: true } ou { ok: false, erreur: "..." } au composant
------------------------------------------------------------------ */

import { revalidatePath } from "next/cache";
import type { ResultatAction } from "@/actions/equipements";
import { Prisma } from "@/generated/prisma/client";
import { supprimerFichiersCloudinary } from "@/lib/cloudinary";
import { prisma } from "@/lib/prisma";
import type { PublicationStatut } from "@/types";

const MESSAGE_INTROUVABLE = "Ce projet n'existe plus. Actualisez la page.";
const MESSAGE_ERREUR = "Enregistrement impossible. Réessayez dans un instant.";

/**
 * Publier un projet, ou le repasser en brouillon.
 * On envoie le statut VOULU (et pas « inverse ») : deux envois de suite donnent le même résultat.
 */
export async function changerStatut(id: string, statut: PublicationStatut): Promise<ResultatAction> {
  // 1. TODO (connexion admin) : vérifier ici que l'admin est connecté

  // 2. Vérifier les données reçues
  if (typeof id !== "string" || id === "" || (statut !== "publie" && statut !== "brouillon")) {
    return { ok: false, erreur: "Données invalides." };
  }

  // 3. Écrire dans la base
  try {
    await prisma.projet.update({ where: { id }, data: { statut } });
  } catch (erreur) {
    // P2025 = aucune ligne trouvée (projet supprimé entre-temps)
    if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === "P2025") {
      return { ok: false, erreur: MESSAGE_INTROUVABLE };
    }
    console.error("changerStatut :", erreur);
    return { ok: false, erreur: MESSAGE_ERREUR };
  }

  // 4. Les pages Projets seront relues dans la base
  revalidatePath("/projets");

  // 5. Tout s'est bien passé
  return { ok: true };
}

/**
 * Supprimer un projet, puis son image sur Cloudinary.
 * Pas de refus possible (contrairement aux produits) : un projet n'a aucune donnée liée.
 */
export async function supprimerProjet(id: string): Promise<ResultatAction> {
  // 1. TODO (connexion admin) : vérifier ici que l'admin est connecté

  // 2. Vérifier les données reçues
  if (typeof id !== "string" || id === "") {
    return { ok: false, erreur: "Données invalides." };
  }

  let imagePublicId: string | null = null;

  try {
    // 3a. On lit l'identifiant Cloudinary de l'image AVANT de supprimer le projet
    const projet = await prisma.projet.findUnique({ where: { id }, select: { imagePublicId: true } });
    if (!projet) {
      return { ok: false, erreur: MESSAGE_INTROUVABLE };
    }
    imagePublicId = projet.imagePublicId;

    // 3b. Suppression dans la base
    await prisma.projet.delete({ where: { id } });
  } catch (erreur) {
    // P2025 = déjà supprimé (par exemple dans un autre onglet)
    if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === "P2025") {
      return { ok: false, erreur: MESSAGE_INTROUVABLE };
    }
    console.error("supprimerProjet :", erreur);
    return { ok: false, erreur: "Suppression impossible. Réessayez dans un instant." };
  }

  // 3c. SEULEMENT APRÈS la suppression réussie : l'image sur Cloudinary.
  //     (Les projets de démo n'ont pas d'imagePublicId : rien à supprimer.)
  await supprimerFichiersCloudinary([imagePublicId]);

  // 4. Les pages Projets seront relues dans la base
  revalidatePath("/projets");

  // 5. Tout s'est bien passé
  return { ok: true };
}
