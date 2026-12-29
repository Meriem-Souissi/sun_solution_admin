"use server"; // toutes les fonctions de ce fichier s'exécutent SUR LE SERVEUR

/* ------------------------------------------------------------------
   Server Actions des messages de contact.

   Mêmes étapes que les autres fichiers de src/actions/ :
   1. vérifier que l'admin est connecté (adminDeLAction)
   2. revérifier les données reçues (elles viennent du navigateur)
   3. écrire dans la base
   4. revalidatePath() → Next réaffiche les pages avec les données à jour
   5. renvoyer { ok: true } ou { ok: false, erreur: "..." } au composant
------------------------------------------------------------------ */

import { revalidatePath } from "next/cache";
import type { ResultatAction } from "@/actions/equipements";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { adminDeLAction, SESSION_EXPIREE } from "@/lib/session";
import type { MessageStatut } from "@/types";

const MESSAGE_INTROUVABLE = "Ce message n'existe plus (il a peut-être été supprimé). Actualisez la page.";

// Les 4 statuts autorisés (même liste que l'enum MessageStatut du schéma)
const STATUTS: MessageStatut[] = ["non_lu", "lu", "traite", "archive"];

/**
 * Marquer un message comme « lu ». Appelée par la page du message, à son ouverture.
 *
 * Pourquoi une Server Action et pas directement dans la page ?
 * Une page ne doit JAMAIS modifier la base pendant son affichage (règle de Next) :
 * l'écriture passe par une requête POST, comme toutes les modifications.
 */
export async function marquerCommeLu(id: string): Promise<ResultatAction> {
  // 1. Seul l'admin connecté peut modifier
  if (!(await adminDeLAction())) return SESSION_EXPIREE;

  // 2. Vérifier les données reçues
  if (typeof id !== "string" || id === "") {
    return { ok: false, erreur: "Données invalides." };
  }

  // 3. Écrire dans la base.
  //    updateMany + condition « non_lu » : on ne touche QU'UN message encore non lu.
  //    Un message déjà lu, traité ou archivé garde son statut (rien ne « recule »),
  //    et un 2e appel ne change rien (count = 0).
  let modifies: number;
  try {
    const resultat = await prisma.message.updateMany({
      where: { id, statut: "non_lu" },
      data: { statut: "lu" },
    });
    modifies = resultat.count;
  } catch (erreur) {
    console.error("marquerCommeLu :", erreur);
    return { ok: false, erreur: "Mise à jour impossible. Réessayez dans un instant." };
  }

  // 4. Seulement si quelque chose a changé : la pastille du menu (dans le layout),
  //    la liste et le tableau de bord seront relus dans la base.
  if (modifies > 0) revalidatePath("/", "layout");

  // 5. Tout s'est bien passé
  return { ok: true };
}

/**
 * Changer le statut d'un message (boutons de la carte « Statut » de la page du message).
 * On envoie le statut VOULU (et pas « inverser ») : deux envois de suite donnent le même résultat.
 */
export async function changerStatutMessage(id: string, statut: MessageStatut): Promise<ResultatAction> {
  // 1. Seul l'admin connecté peut modifier
  if (!(await adminDeLAction())) return SESSION_EXPIREE;

  // 2. Vérifier les données reçues (le statut doit être un des 4 autorisés)
  if (typeof id !== "string" || id === "" || !STATUTS.includes(statut)) {
    return { ok: false, erreur: "Données invalides." };
  }

  // 3. Écrire dans la base
  try {
    await prisma.message.update({ where: { id }, data: { statut } });
  } catch (erreur) {
    // P2025 = aucune ligne trouvée (message supprimé entre-temps, par exemple dans un autre onglet)
    if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === "P2025") {
      return { ok: false, erreur: MESSAGE_INTROUVABLE };
    }
    console.error("changerStatutMessage :", erreur);
    return { ok: false, erreur: "Mise à jour impossible. Réessayez dans un instant." };
  }

  // 4. Pastille du menu (dans le layout), liste et tableau de bord relus dans la base
  revalidatePath("/", "layout");

  // 5. Tout s'est bien passé
  return { ok: true };
}

/**
 * Supprimer un message, définitivement.
 * Ses réponses sont supprimées avec lui par la base (onDelete: Cascade dans le schéma).
 */
export async function supprimerMessage(id: string): Promise<ResultatAction> {
  // 1. Seul l'admin connecté peut supprimer
  if (!(await adminDeLAction())) return SESSION_EXPIREE;

  // 2. Vérifier les données reçues
  if (typeof id !== "string" || id === "") {
    return { ok: false, erreur: "Données invalides." };
  }

  // 3. Supprimer dans la base
  try {
    await prisma.message.delete({ where: { id } });
  } catch (erreur) {
    // P2025 = déjà supprimé (par exemple dans un autre onglet)
    if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === "P2025") {
      return { ok: false, erreur: MESSAGE_INTROUVABLE };
    }
    console.error("supprimerMessage :", erreur);
    return { ok: false, erreur: "Suppression impossible. Réessayez dans un instant." };
  }

  // 4. Pastille du menu, liste et tableau de bord relus dans la base
  revalidatePath("/", "layout");

  // 5. Tout s'est bien passé
  return { ok: true };
}
