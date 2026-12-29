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
import type { FichierEnvoye } from "@/lib/envoiCloudinary";
import { prisma } from "@/lib/prisma";
import { type DonneesProjet, verifierProjet } from "@/lib/validationProjet";
import { verifierFichierEnvoye } from "@/lib/verificationCloudinary";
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

/**
 * Enregistre les modifications d'un projet existant (formulaire /projets/[id]).
 * - `photo` : nouvelle photo, déjà envoyée sur Cloudinary par le navigateur (absente = on garde l'ancienne).
 * - Échec → la nouvelle photo est supprimée de Cloudinary (elle ne sert à rien).
 * - Succès → l'ancienne photo est supprimée de Cloudinary (elle est remplacée).
 */
export async function modifierProjet(id: string, donnees: DonneesProjet, photo?: FichierEnvoye): Promise<ResultatAction> {
  // 1. TODO (connexion admin) : vérifier ici que l'admin est connecté

  // 2. Vérifier les données reçues (mêmes règles que le formulaire) et la photo
  const erreurs = verifierProjet(donnees);
  const erreurPhoto = verifierFichierEnvoye(photo, "projet");
  if (typeof id !== "string" || id === "" || Object.keys(erreurs).length > 0 || erreurPhoto) {
    // Une photo valide déjà envoyée ne servira pas : on la retire de Cloudinary
    if (!erreurPhoto) await supprimerFichiersCloudinary([photo?.publicId]);
    // On renvoie le premier message (le formulaire a déjà vérifié les mêmes règles)
    return { ok: false, erreur: erreurPhoto ?? Object.values(erreurs)[0] ?? "Données invalides." };
  }

  // 3. Écrire dans la base. Renvoie l'ancien identifiant de la photo, ou un message d'erreur.
  const resultat = await enregistrerProjet(id, donnees, photo);

  if ("erreur" in resultat) {
    await supprimerFichiersCloudinary([photo?.publicId]); // échec : la nouvelle photo ne sert à rien
    return { ok: false, erreur: resultat.erreur };
  }

  // 4. Succès : si la photo a été remplacée, l'ancienne est supprimée de Cloudinary
  //    (les projets de démo n'ont pas d'identifiant Cloudinary : rien à supprimer)
  if (photo) await supprimerFichiersCloudinary([resultat.anciennePhoto]);
  revalidatePath("/projets");

  // 5. Tout s'est bien passé
  return { ok: true };
}

/** Partie « base de données » de modifierProjet (fonction interne, non exportée). */
async function enregistrerProjet(
  id: string,
  donnees: DonneesProjet,
  photo?: FichierEnvoye,
): Promise<{ erreur: string } | { anciennePhoto: string | null }> {
  try {
    // a. La catégorie : le formulaire envoie son NOM, la base a besoin de son id
    const categorie = await prisma.categorieProjet.findUnique({ where: { nom: donnees.categorie }, select: { id: true } });
    if (!categorie) return { erreur: "Cette catégorie n'existe plus. Actualisez la page." };

    // b. L'ancienne photo (pour la supprimer de Cloudinary si elle est remplacée)
    const actuel = await prisma.projet.findUnique({ where: { id }, select: { imagePublicId: true } });
    if (!actuel) return { erreur: MESSAGE_INTROUVABLE };

    // c. Une seule écriture : pas besoin de transaction
    await prisma.projet.update({
      where: { id },
      data: {
        titre: donnees.titre.trim(),
        description: donnees.description.trim(),
        gouvernorat: donnees.gouvernorat,
        puissanceKwc: donnees.puissanceKwc,
        statut: donnees.statut,
        categorieId: categorie.id,
        // undefined = Prisma ne touche pas à la colonne (pas de nouvelle photo : on garde l'ancienne)
        image: photo?.url,
        imagePublicId: photo?.publicId,
      },
    });

    return { anciennePhoto: actuel.imagePublicId };
  } catch (erreur) {
    if (erreur instanceof Prisma.PrismaClientKnownRequestError) {
      // P2025 = projet supprimé entre la lecture et l'enregistrement
      if (erreur.code === "P2025") return { erreur: MESSAGE_INTROUVABLE };
      // P2003 = catégorie supprimée entre la lecture et l'enregistrement
      if (erreur.code === "P2003") return { erreur: "Cette catégorie n'existe plus. Actualisez la page." };
    }
    console.error("modifierProjet :", erreur);
    return { erreur: MESSAGE_ERREUR };
  }
}

/**
 * Ajoute un nouveau projet (formulaire /projets/nouveau).
 * - `photo` : OBLIGATOIRE, déjà envoyée sur Cloudinary par le navigateur.
 * - Pas d'id envoyé : Prisma en génère un automatiquement (cuid).
 * - Échec → la photo est supprimée de Cloudinary (elle ne sert à rien).
 */
export async function ajouterProjet(donnees: DonneesProjet, photo: FichierEnvoye): Promise<ResultatAction> {
  // 1. TODO (connexion admin) : vérifier ici que l'admin est connecté

  // 2. Vérifier les données reçues et la photo (obligatoire pour un nouveau projet)
  const erreurs = verifierProjet(donnees);
  const erreurPhoto = photo === undefined ? "Ajoutez une photo de la réalisation." : verifierFichierEnvoye(photo, "projet");
  if (Object.keys(erreurs).length > 0 || erreurPhoto) {
    // Une photo valide déjà envoyée ne servira pas : on la retire de Cloudinary
    if (!erreurPhoto) await supprimerFichiersCloudinary([photo.publicId]);
    return { ok: false, erreur: erreurPhoto ?? Object.values(erreurs)[0] ?? "Données invalides." };
  }

  // 3. Écrire dans la base
  const erreur = await creerProjet(donnees, photo);

  if (erreur) {
    await supprimerFichiersCloudinary([photo.publicId]); // échec : la photo ne sert à rien
    return { ok: false, erreur };
  }

  // 4. Le nouveau projet apparaîtra en haut de la liste (le plus récent en premier)
  revalidatePath("/projets");

  // 5. Tout s'est bien passé
  return { ok: true };
}

/** Partie « base de données » de ajouterProjet. Renvoie un message d'erreur, ou null si tout va bien. */
async function creerProjet(donnees: DonneesProjet, photo: FichierEnvoye): Promise<string | null> {
  try {
    // a. La catégorie : le formulaire envoie son NOM, la base a besoin de son id
    const categorie = await prisma.categorieProjet.findUnique({ where: { nom: donnees.categorie }, select: { id: true } });
    if (!categorie) return "Cette catégorie n'existe plus. Actualisez la page.";

    // b. Création. Pas d'id : @default(cuid()) en crée un. dateCreation = maintenant (@default(now())).
    await prisma.projet.create({
      data: {
        titre: donnees.titre.trim(),
        description: donnees.description.trim(),
        gouvernorat: donnees.gouvernorat,
        puissanceKwc: donnees.puissanceKwc,
        statut: donnees.statut,
        categorieId: categorie.id,
        image: photo.url,
        imagePublicId: photo.publicId,
      },
    });
    return null;
  } catch (erreur) {
    // P2003 = catégorie supprimée entre la lecture et la création
    if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === "P2003") {
      return "Cette catégorie n'existe plus. Actualisez la page.";
    }
    console.error("ajouterProjet :", erreur);
    return MESSAGE_ERREUR;
  }
}
