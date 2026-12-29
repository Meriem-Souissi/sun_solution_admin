"use server"; // toutes les fonctions de ce fichier s'exécutent SUR LE SERVEUR

/* ------------------------------------------------------------------
   Server Actions des nouveautés (carrousel « À la Une » du site).

   Mêmes étapes que src/actions/projets.ts :
   1. vérifier que l'admin est connecté (adminDeLAction)
   2. revérifier les données reçues (elles viennent du navigateur)
   3. écrire dans la base
   4. revalidatePath() → Next réaffiche les pages avec les données à jour
   5. renvoyer { ok: true } ou { ok: false, erreur: "..." } au composant

   Règle de l'ordre : les numéros restent toujours 1, 2, 3… sans trou ni doublon.
   Les 3 actions qui touchent à l'ordre (ajout, suppression, réordonnancement)
   prennent d'abord le même verrou : elles passent l'une APRÈS l'autre.
------------------------------------------------------------------ */

import { revalidatePath } from "next/cache";
import type { ResultatAction } from "@/actions/equipements";
import { Prisma } from "@/generated/prisma/client";
import { supprimerFichiersCloudinary } from "@/lib/cloudinary";
import type { FichierEnvoye } from "@/lib/envoiCloudinary";
import { prisma } from "@/lib/prisma";
import { adminDeLAction, SESSION_EXPIREE } from "@/lib/session";
import { type DonneesNouveaute, verifierNouveaute } from "@/lib/validationNouveaute";
import { verifierFichierEnvoye } from "@/lib/verificationCloudinary";
import type { PublicationStatut } from "@/types";

const MESSAGE_INTROUVABLE = "Cette nouveauté n'existe plus. Actualisez la page.";
const MESSAGE_ERREUR = "Enregistrement impossible. Réessayez dans un instant.";

// Numéro (choisi par nous) du verrou « ordre des nouveautés »
const VERROU_ORDRE = 7001;

/**
 * Verrou de transaction PostgreSQL : comme un ticket d'attente.
 * Si une autre transaction tient déjà ce verrou, celle-ci ATTEND qu'elle se termine,
 * puis lit la base à jour (sinon deux ajouts simultanés liraient « max = 6 » et prendraient tous les deux le n° 7).
 * Le verrou est libéré tout seul à la fin de la transaction.
 * Fonction interne (non exportée) : ce n'est donc pas une Server Action.
 */
async function verrouillerOrdre(tx: Prisma.TransactionClient) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${VERROU_ORDRE})`;
}

/**
 * Publier une nouveauté, ou la repasser en brouillon.
 * On envoie le statut VOULU (et pas « inverse ») : deux envois de suite donnent le même résultat.
 */
export async function changerStatutNouveaute(id: string, statut: PublicationStatut): Promise<ResultatAction> {
  // 1. Seul l'admin connecté peut modifier (sinon : message d'erreur, le formulaire garde la saisie)
  if (!(await adminDeLAction())) return SESSION_EXPIREE;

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
 * Supprimer une nouveauté, renuméroter l'ordre des suivantes, puis supprimer son image (et son document) sur Cloudinary.
 * Exemple : on supprime la n° 3 sur 6 → les n° 4, 5, 6 deviennent 3, 4, 5 (pas de trou).
 */
export async function supprimerNouveaute(id: string): Promise<ResultatAction> {
  // 1. Seul l'admin connecté peut modifier (sinon : message d'erreur, le formulaire garde la saisie)
  if (!(await adminDeLAction())) return SESSION_EXPIREE;

  // 2. Vérifier les données reçues
  if (typeof id !== "string" || id === "") {
    return { ok: false, erreur: "Données invalides." };
  }

  // 3. Transaction : la suppression ET la renumérotation, ou rien.
  //    Renvoie un message d'erreur (texte), ou les identifiants Cloudinary de l'image et du document (peuvent être null).
  let resultat: string | { imagePublicId: string | null; documentPublicId: string | null };
  try {
    resultat = await prisma.$transaction(async (tx) => {
      await verrouillerOrdre(tx); // une seule action sur l'ordre à la fois

      // a. La nouveauté existe-t-elle ? On garde sa place, son image et son document
      const nouveaute = await tx.nouveaute.findUnique({
        where: { id },
        select: { ordre: true, imagePublicId: true, documentPublicId: true },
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

      return { imagePublicId: nouveaute.imagePublicId, documentPublicId: nouveaute.documentPublicId };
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

  // SEULEMENT APRÈS la suppression réussie : l'image et le document sur Cloudinary.
  // (Les nouveautés de démo n'ont pas d'identifiant Cloudinary : rien à supprimer.)
  await supprimerFichiersCloudinary([resultat.imagePublicId, resultat.documentPublicId]);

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
  // 1. Seul l'admin connecté peut modifier (sinon : message d'erreur, le formulaire garde la saisie)
  if (!(await adminDeLAction())) return SESSION_EXPIREE;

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
      await verrouillerOrdre(tx); // une seule action sur l'ordre à la fois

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

/** Les champs texte, nettoyés (espaces au début et à la fin retirés), prêts pour la base. */
function versColonnes(donnees: DonneesNouveaute) {
  return {
    badge: donnees.badge.trim(),
    titre: donnees.titre.trim(),
    description: donnees.description.trim(),
    boutonTexte: donnees.boutonTexte.trim(),
    lien: donnees.lien.trim(),
    datePublication: new Date(donnees.datePublication), // « 2026-12-29 » → colonne DATE
    statut: donnees.statut,
  };
}

/**
 * Les fichiers envoyés qui viennent bien de NOS dossiers Cloudinary (à supprimer si l'enregistrement est refusé).
 * Un fichier étranger (autre dossier, autre compte) n'est jamais supprimé : il ne nous appartient pas.
 */
function fichiersANous(image: FichierEnvoye | undefined, document: FichierEnvoye | undefined) {
  return [
    verifierFichierEnvoye(image, "nouveaute") ? null : image?.publicId,
    verifierFichierEnvoye(document, "documentNouveaute") ? null : document?.publicId,
  ];
}

/**
 * Vérifie tout ce qui arrive du navigateur : les données, l'image et le document.
 * Si un document PDF est joint, c'est SON adresse qui devient le lien du bouton
 * (le lien envoyé par le navigateur est alors ignoré).
 * Renvoie les données prêtes à enregistrer, ou un message d'erreur.
 */
function verifierEnvoi(
  donnees: DonneesNouveaute,
  image: FichierEnvoye | undefined,
  document: FichierEnvoye | undefined,
): { erreur: string } | { donnees: DonneesNouveaute } {
  const erreurFichier = verifierFichierEnvoye(image, "nouveaute") ?? verifierFichierEnvoye(document, "documentNouveaute");
  if (erreurFichier) return { erreur: erreurFichier };

  const donneesFinales = document ? { ...donnees, lien: document.url } : donnees;
  const erreurs = verifierNouveaute(donneesFinales, document !== undefined);
  if (Object.keys(erreurs).length > 0) return { erreur: Object.values(erreurs)[0] };

  return { donnees: donneesFinales };
}

/**
 * Enregistre les modifications d'une nouveauté existante (formulaire /nouveautes/[id]).
 * - `image` : nouvelle image, déjà envoyée sur Cloudinary par le navigateur (absente = on garde l'ancienne).
 * - `document` : nouveau document PDF pour le bouton (absent = on garde le lien ou le document actuel).
 * - L'ordre n'est PAS modifié ici (seulement par le glisser-déposer, les flèches et la suppression).
 * - Échec → les nouveaux fichiers sont supprimés de Cloudinary ; succès → les fichiers remplacés sont supprimés.
 */
export async function modifierNouveaute(
  id: string,
  donnees: DonneesNouveaute,
  image?: FichierEnvoye,
  document?: FichierEnvoye,
): Promise<ResultatAction> {
  // 1. Seul l'admin connecté peut modifier (sinon : message d'erreur, le formulaire garde la saisie)
  if (!(await adminDeLAction())) return SESSION_EXPIREE;

  // Les fichiers envoyés pour cet enregistrement (à supprimer de Cloudinary en cas d'échec)
  const nouveauxFichiers = fichiersANous(image, document);

  // 2. Vérifier les données reçues (mêmes règles que le formulaire), l'image et le document
  const verification = verifierEnvoi(donnees, image, document);
  if (typeof id !== "string" || id === "" || "erreur" in verification) {
    await supprimerFichiersCloudinary(nouveauxFichiers); // seulement nos fichiers : ils ne serviront pas
    return { ok: false, erreur: "erreur" in verification ? verification.erreur : "Données invalides." };
  }
  const colonnes = versColonnes(verification.donnees);

  // 3. Écrire dans la base
  let fichiersRemplaces: (string | null)[] = []; // anciens fichiers à supprimer APRÈS la réussite
  try {
    // a. L'état actuel : image, document et lien (pour savoir ce qui est remplacé)
    const actuelle = await prisma.nouveaute.findUnique({
      where: { id },
      select: { imagePublicId: true, documentPublicId: true, lien: true },
    });
    if (!actuelle) {
      await supprimerFichiersCloudinary(nouveauxFichiers);
      return { ok: false, erreur: MESSAGE_INTROUVABLE };
    }

    // b. Le document du bouton :
    //    - nouveau document          → on enregistre son identifiant ;
    //    - lien inchangé             → undefined : on garde la colonne telle quelle (document conservé) ;
    //    - lien changé (saisi à la main) → null : il n'y a plus de document joint.
    let documentPublicId: string | null | undefined;
    if (document) documentPublicId = document.publicId;
    else if (colonnes.lien === actuelle.lien) documentPublicId = undefined;
    else documentPublicId = null;

    // c. Une seule écriture : pas besoin de transaction
    await prisma.nouveaute.update({
      where: { id },
      data: {
        ...colonnes,
        // undefined = Prisma ne touche pas à la colonne (pas de nouvelle image : on garde l'ancienne)
        image: image?.url,
        imagePublicId: image?.publicId,
        documentPublicId,
      },
    });

    // d. Ce qui a été remplacé (supprimé de Cloudinary seulement après la réussite)
    if (image) fichiersRemplaces.push(actuelle.imagePublicId);
    if (documentPublicId !== undefined) fichiersRemplaces.push(actuelle.documentPublicId);
  } catch (erreur) {
    fichiersRemplaces = [];
    await supprimerFichiersCloudinary(nouveauxFichiers); // échec : les nouveaux fichiers ne servent à rien
    // P2025 = nouveauté supprimée entre la lecture et l'enregistrement
    if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === "P2025") {
      return { ok: false, erreur: MESSAGE_INTROUVABLE };
    }
    console.error("modifierNouveaute :", erreur);
    return { ok: false, erreur: MESSAGE_ERREUR };
  }

  // 4. Succès : les fichiers remplacés sont supprimés de Cloudinary
  //    (les nouveautés de démo n'ont pas d'identifiant Cloudinary : rien à supprimer)
  await supprimerFichiersCloudinary(fichiersRemplaces);
  revalidatePath("/nouveautes");

  // 5. Tout s'est bien passé
  return { ok: true };
}

/**
 * Ajoute une nouveauté (formulaire /nouveautes/nouveau), en FIN de carrousel.
 * - `image` : OBLIGATOIRE, déjà envoyée sur Cloudinary par le navigateur.
 * - `document` : facultatif, document PDF ouvert par le bouton (à la place d'un lien saisi).
 * - Pas d'id envoyé : Prisma en génère un automatiquement (cuid).
 * - Ordre = le plus grand ordre + 1 (et pas « nombre + 1 », qui donnerait un doublon après un trou).
 */
export async function ajouterNouveaute(
  donnees: DonneesNouveaute,
  image: FichierEnvoye,
  document?: FichierEnvoye,
): Promise<ResultatAction> {
  // 1. Seul l'admin connecté peut modifier (sinon : message d'erreur, le formulaire garde la saisie)
  if (!(await adminDeLAction())) return SESSION_EXPIREE;

  // Les fichiers envoyés pour cet enregistrement (à supprimer de Cloudinary en cas d'échec)
  const nouveauxFichiers = fichiersANous(image, document);

  // 2. Vérifier les données reçues, l'image (obligatoire) et le document
  if (image === undefined) {
    await supprimerFichiersCloudinary(nouveauxFichiers);
    return { ok: false, erreur: "Ajoutez une image : c'est l'élément principal de la carte." };
  }
  const verification = verifierEnvoi(donnees, image, document);
  if ("erreur" in verification) {
    await supprimerFichiersCloudinary(nouveauxFichiers); // seulement nos fichiers : ils ne serviront pas
    return { ok: false, erreur: verification.erreur };
  }

  // 3. Transaction : lire le plus grand ordre ET créer, sans qu'une autre action passe entre les deux
  try {
    await prisma.$transaction(async (tx) => {
      await verrouillerOrdre(tx); // une seule action sur l'ordre à la fois

      const { _max } = await tx.nouveaute.aggregate({ _max: { ordre: true } });
      const ordre = (_max.ordre ?? 0) + 1; // ?? 0 : table vide → la 1re prend le n° 1

      await tx.nouveaute.create({
        data: {
          ...versColonnes(verification.donnees),
          image: image.url,
          imagePublicId: image.publicId,
          documentPublicId: document?.publicId ?? null, // null = lien saisi à la main
          ordre,
        },
      });
    });
  } catch (erreur) {
    await supprimerFichiersCloudinary(nouveauxFichiers); // échec : les fichiers ne servent à rien
    console.error("ajouterNouveaute :", erreur);
    return { ok: false, erreur: MESSAGE_ERREUR };
  }

  // 4. Les pages Nouveautés seront relues dans la base
  revalidatePath("/nouveautes");

  // 5. Tout s'est bien passé
  return { ok: true };
}
