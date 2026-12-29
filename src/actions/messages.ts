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
import { envoyerEmail } from "@/lib/email";
import { formatDateTime } from "@/lib/format";
import { PARAMETRES_DEFAUT } from "@/lib/parametresDefaut";
import { prisma } from "@/lib/prisma";
import { adminDeLAction, SESSION_EXPIREE } from "@/lib/session";
import type { MessageStatut } from "@/types";

const MESSAGE_INTROUVABLE = "Ce message n'existe plus (il a peut-être été supprimé). Actualisez la page.";

// Les 4 statuts autorisés (même liste que l'enum MessageStatut du schéma)
const STATUTS: MessageStatut[] = ["non_lu", "lu", "traite", "archive"];

// Réponse envoyée par e-mail depuis l'admin
const REPONSE_MAX = 5_000; // caractères
const DELAI_DOUBLON_MS = 2 * 60 * 1000; // même texte au même message dans les 2 minutes = doublon
const SUJET_REPONSE = "Réponse à votre message — Sun Solution";

// Messages dont une réponse est EN COURS d'envoi (l'envoi prend 1 à 3 secondes).
// Empêche deux envois en même temps pour le même message (deux onglets, double clic).
// Vaut pour un serveur Next unique, ce qui est le cas sur le VPS.
const envoisEnCours = new Set<string>();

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

/**
 * Répondre à un message par e-mail (bouton « Envoyer depuis l'admin »).
 *
 * Ordre important : on envoie D'ABORD l'e-mail, et on enregistre la réponse
 * SEULEMENT s'il est parti. L'historique ne montre donc que des réponses réellement envoyées.
 */
export async function repondreAuMessage(id: string, texte: string): Promise<ResultatAction> {
  // 1. Seul l'admin connecté peut répondre (son nom sera l'auteur de la réponse)
  const admin = await adminDeLAction();
  if (!admin) return SESSION_EXPIREE;

  // 2. Vérifier les données reçues
  if (typeof id !== "string" || id === "" || typeof texte !== "string") {
    return { ok: false, erreur: "Données invalides." };
  }
  const reponse = texte.trim();
  if (reponse === "") {
    return { ok: false, erreur: "Écrivez une réponse avant d'envoyer." };
  }
  if (reponse.length > REPONSE_MAX) {
    return { ok: false, erreur: `La réponse est trop longue (${REPONSE_MAX} caractères maximum).` };
  }

  // 3. Un seul envoi à la fois pour ce message
  if (envoisEnCours.has(id)) {
    return { ok: false, erreur: "Une réponse à ce message est déjà en cours d'envoi." };
  }
  envoisEnCours.add(id);

  try {
    // 4. Lire le message, l'e-mail de l'entreprise (adresse de réponse) et un éventuel doublon
    let message;
    let emailEntreprise;
    try {
      const [ligneMessage, parametres, doublon] = await Promise.all([
        prisma.message.findUnique({
          where: { id },
          select: { nom: true, email: true, message: true, dateCreation: true },
        }),
        prisma.parametres.findUnique({ where: { id: "principal" }, select: { email: true } }),
        // Même texte, même message, il y a moins de 2 minutes : déjà envoyé
        prisma.reponseMessage.findFirst({
          where: { messageId: id, texte: reponse, dateEnvoi: { gte: new Date(Date.now() - DELAI_DOUBLON_MS) } },
          select: { id: true },
        }),
      ]);
      if (!ligneMessage) return { ok: false, erreur: MESSAGE_INTROUVABLE };
      if (doublon) return { ok: false, erreur: "Cette réponse vient déjà d'être envoyée à ce client." };
      message = ligneMessage;
      emailEntreprise = parametres?.email ?? PARAMETRES_DEFAUT.email;
    } catch (erreur) {
      console.error("repondreAuMessage (lecture) :", erreur);
      return { ok: false, erreur: "Envoi impossible. Réessayez dans un instant." };
    }

    // 5. Envoyer l'e-mail : la réponse, puis le rappel du message du client
    //    (chaque ligne précédée de « > », la façon habituelle de citer dans un e-mail)
    const citation = message.message
      .split("\n")
      .map((ligne) => `> ${ligne}`)
      .join("\n");
    const envoi = await envoyerEmail({
      a: message.email,
      sujet: SUJET_REPONSE,
      texte: `${reponse}\n\n──────────\nVotre message du ${formatDateTime(message.dateCreation.toISOString())} :\n${citation}`,
      repondreA: emailEntreprise, // si le client clique « Répondre » : la boîte de l'entreprise
    });
    if (!envoi.ok) return envoi; // rien n'est enregistré : l'admin garde son texte et peut réessayer

    // 6. L'e-mail est parti : historique + statut « Traité », ensemble (transaction)
    try {
      await prisma.$transaction([
        prisma.reponseMessage.create({ data: { messageId: id, texte: reponse, auteur: admin.nom } }),
        prisma.message.update({ where: { id }, data: { statut: "traite" } }),
      ]);
    } catch (erreur) {
      // Très rare (base injoignable, message supprimé pendant l'envoi…)
      console.error("repondreAuMessage (historique) :", erreur);
      return {
        ok: false,
        erreur: "L'e-mail est bien parti, mais il n'a pas pu être ajouté à l'historique. Ne le renvoyez pas.",
      };
    }
  } finally {
    envoisEnCours.delete(id); // toujours libérer, même en cas d'erreur
  }

  // 7. Historique, pastille du menu, liste et tableau de bord relus dans la base
  revalidatePath("/", "layout");

  // 8. Tout s'est bien passé
  return { ok: true };
}
