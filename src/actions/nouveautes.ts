"use server"; // toutes les fonctions de ce fichier s'exécutent SUR LE SERVEUR

/* ------------------------------------------------------------------
   Server Actions des nouveautés (carrousel « À la Une » du site).

   Mêmes étapes que src/actions/projets.ts :
   1. (plus tard) vérifier que l'admin est connecté
   2. revérifier les données reçues (elles viennent du navigateur)
   3. écrire dans la base
   4. revalidatePath() → Next réaffiche les pages avec les données à jour
   5. renvoyer { ok: true } ou { ok: false, erreur: "..." } au composant

   Règle de l'ordre : les numéros restent toujours 1, 2, 3… sans trou ni doublon.
------------------------------------------------------------------ */

import { revalidatePath } from "next/cache";
import type { ResultatAction } from "@/actions/equipements";
import { Prisma } from "@/generated/prisma/client";
import { supprimerFichiersCloudinary } from "@/lib/cloudinary";
import { prisma } from "@/lib/prisma";
import type { PublicationStatut } from "@/types";

const MESSAGE_INTROUVABLE = "Cette nouveauté n'existe plus. Actualisez la page.";
const MESSAGE_ERREUR = "Enregistrement impossible. Réessayez dans un instant.";

/**
 * Publier une nouveauté, ou la repasser en brouillon.
 * On envoie le statut VOULU (et pas « inverse ») : deux envois de suite donnent le même résultat.
 */
export async function changerStatutNouveaute(id: string, statut: PublicationStatut): Promise<ResultatAction> {
  // 1. TODO (connexion admin) : vérifier ici que l'admin est connecté

  // 2. Vérifier les données reçues
  if (typeof id !== "string" || id === "" || (statut !== "publie" && statut !== "brouillon")) {
    return { ok: false, erreur: "Données invalides." };
  }

  // 3. Écrire dans la base
  try {
    await prisma.nouveaute.update({ where: { id }, data: { statut } });
  } catch (erreur) {
    // P2025 = aucune ligne trouvée (nouveauté supprimée entre-temps)
    if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === "P2025") {
      return { ok: false, erreur: MESSAGE_INTROUVABLE };
    }
    console.error("changerStatutNouveaute :", erreur);
    return { ok: false, erreur: MESSAGE_ERREUR };
  }

  // 4. Les pages Nouveautés seront relues dans la base
  revalidatePath("/nouveautes");

  // 5. Tout s'est bien passé
  return { ok: true };
}

/**
 * Supprimer une nouveauté, renuméroter l'ordre des suivantes, puis supprimer son image sur Cloudinary.
 * Exemple : on supprime la n° 3 sur 6 → les n° 4, 5, 6 deviennent 3, 4, 5 (pas de trou).
 */
export async function supprimerNouveaute(id: string): Promise<ResultatAction> {
  // 1. TODO (connexion admin) : vérifier ici que l'admin est connecté

  // 2. Vérifier les données reçues
  if (typeof id !== "string" || id === "") {
    return { ok: false, erreur: "Données invalides." };
  }

  // 3. Transaction : la suppression ET la renumérotation, ou rien.
  //    Renvoie un message d'erreur (texte), ou l'identifiant Cloudinary de l'image (peut être null).
  let resultat: string | { imagePublicId: string | null };
  try {
    resultat = await prisma.$transaction(async (tx) => {
      // a. La nouveauté existe-t-elle ? On garde sa place et son image
      const nouveaute = await tx.nouveaute.findUnique({
        where: { id },
        select: { ordre: true, imagePublicId: true },
      });
      if (!nouveaute) return MESSAGE_INTROUVABLE;

      // b. Suppression
      await tx.nouveaute.delete({ where: { id } });

      // c. Toutes celles qui étaient APRÈS remontent d'une place (4→3, 5→4…).
      //    « decrement » : c'est PostgreSQL qui fait la soustraction, en une seule requête.
      await tx.nouveaute.updateMany({
        where: { ordre: { gt: nouveaute.ordre } }, // gt = « plus grand que »
        data: { ordre: { decrement: 1 } },
      });

      return { imagePublicId: nouveaute.imagePublicId };
    });
  } catch (erreur) {
    // P2025 = déjà supprimée (par exemple dans un autre onglet, au même moment)
    if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === "P2025") {
      return { ok: false, erreur: MESSAGE_INTROUVABLE };
    }
    console.error("supprimerNouveaute :", erreur);
    return { ok: false, erreur: "Suppression impossible. Réessayez dans un instant." };
  }

  if (typeof resultat === "string") {
    return { ok: false, erreur: resultat };
  }

  // SEULEMENT APRÈS la suppression réussie : l'image sur Cloudinary.
  // (Les nouveautés de démo n'ont pas d'imagePublicId : rien à supprimer.)
  await supprimerFichiersCloudinary([resultat.imagePublicId]);

  // 4. Les pages Nouveautés seront relues dans la base
  revalidatePath("/nouveautes");

  // 5. Tout s'est bien passé
  return { ok: true };
}

const NOMBRE_MAX = 200; // limite de bon sens (le carrousel en compte quelques-unes)
const MESSAGE_LISTE_CHANGEE = "La liste a changé (ajout ou suppression entre-temps). Actualisez la page.";

/**
 * Enregistrer le nouvel ordre du carrousel.
 * On reçoit la liste COMPLÈTE des id, dans le nouvel ordre : ["simulateur", "jonsol-550", …].
 * Le serveur vérifie qu'il s'agit exactement des nouveautés de la base, puis renumérote 1, 2, 3…
 */
export async function reordonnerNouveautes(ids: string[]): Promise<ResultatAction> {
  // 1. TODO (connexion admin) : vérifier ici que l'admin est connecté

  // 2. Vérifier les données reçues : un tableau de textes non vides, sans doublon
  if (
    !Array.isArray(ids) ||
    ids.length > NOMBRE_MAX ||
    ids.some((id) => typeof id !== "string" || id === "") ||
    new Set(ids).size !== ids.length // un doublon → le Set est plus petit que le tableau
  ) {
    return { ok: false, erreur: "Données invalides." };
  }

  // 3. Transaction : la vérification ET la renumérotation, ou rien
  try {
    const erreur = await prisma.$transaction(async (tx) => {
      // a. Les id de TOUTES les nouveautés de la base
      const lignes = await tx.nouveaute.findMany({ select: { id: true } });

      // b. Exactement les mêmes id : même nombre, et chaque id reçu existe dans la base
      //    (sans doublon côté reçu, « même nombre + tous présents » = mêmes listes)
      const idsBase = new Set(lignes.map((ligne) => ligne.id));
      if (ids.length !== idsBase.size || ids.some((id) => !idsBase.has(id))) {
        return MESSAGE_LISTE_CHANGEE;
      }

      // c. Chaque nouveauté prend sa nouvelle place : 1, 2, 3…
      for (const [index, id] of ids.entries()) {
        await tx.nouveaute.update({ where: { id }, data: { ordre: index + 1 } });
      }
      return null; // pas d'erreur
    });

    if (erreur) return { ok: false, erreur };
  } catch (erreur) {
    // P2025 = une nouveauté a été supprimée pendant l'enregistrement → tout est annulé
    if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === "P2025") {
      return { ok: false, erreur: MESSAGE_LISTE_CHANGEE };
    }
    console.error("reordonnerNouveautes :", erreur);
    return { ok: false, erreur: MESSAGE_ERREUR };
  }

  // 4. Les pages Nouveautés seront relues dans la base
  revalidatePath("/nouveautes");

  // 5. Tout s'est bien passé
  return { ok: true };
}
