"use server"; // toutes les fonctions de ce fichier s'exécutent SUR LE SERVEUR

/* ------------------------------------------------------------------
   Server Actions du suivi des demandes d'étude (fiche d'une étude).

   Mêmes étapes que les autres fichiers de src/actions/ :
   1. vérifier que l'admin est connecté (adminDeLAction)
   2. revérifier les données reçues (elles viennent du navigateur)
   3. écrire dans la base (les dates sont celles du SERVEUR, pas de l'ordinateur de l'admin)
   4. revalidatePath() → Next réaffiche les pages avec les données à jour
   5. renvoyer { ok: true } ou { ok: false, erreur: "..." } au composant
------------------------------------------------------------------ */

import { revalidatePath } from "next/cache";
import type { ResultatAction } from "@/actions/equipements";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { adminDeLAction, SESSION_EXPIREE } from "@/lib/session";
import { type LigneDevisEnvoyee, verifierDevis } from "@/lib/validationDevis";
import { estStatutEtude, verifierDateVisite, verifierNote } from "@/lib/validationEtude";
import type { EtudeStatut } from "@/types";

const ETUDE_INTROUVABLE = "Cette demande n'existe plus (elle a peut-être été supprimée). Actualisez la page.";
const MODIFIEE_ENTRE_TEMPS =
  "Le statut de cette demande a été modifié entre-temps (par un autre admin ou dans un autre onglet). Actualisez la page.";
const DONNEES_INVALIDES = { ok: false, erreur: "Données invalides." } as const;

/** Vrai si l'erreur Prisma veut dire « la ligne n'existe pas / plus ». */
function estIntrouvable(erreur: unknown) {
  return (
    erreur instanceof Prisma.PrismaClientKnownRequestError &&
    (erreur.code === "P2025" || erreur.code === "P2003") // P2025 : ligne absente ; P2003 : étude liée absente
  );
}

/** Vrai si la valeur est un identifiant non vide. */
function estId(id: unknown): id is string {
  return typeof id === "string" && id !== "" && id.length <= 100;
}

/* ==================================================================
   Statut
   ================================================================== */

/**
 * Changer le statut et l'ajouter à l'historique (« par [nom de l'admin] »).
 * statutAffiche = le statut que l'admin voyait à l'écran : si la base en a un autre,
 * quelqu'un l'a changé entre-temps → refus (sinon on écraserait son changement sans le savoir).
 */
export async function changerStatutEtude(
  id: string,
  statutAffiche: EtudeStatut,
  nouveau: EtudeStatut,
): Promise<ResultatAction> {
  // 1. Seul l'admin connecté peut modifier
  const admin = await adminDeLAction();
  if (!admin) return SESSION_EXPIREE;

  // 2. Vérifier les données reçues
  if (!estId(id) || !estStatutEtude(statutAffiche) || !estStatutEtude(nouveau)) return DONNEES_INVALIDES;
  if (nouveau === statutAffiche) return { ok: true }; // rien à changer

  // 3. Transaction : nouveau statut + ligne d'historique, ou rien.
  //    updateMany avec la condition « statut: statutAffiche » : ne modifie RIEN si quelqu'un
  //    a changé le statut entre-temps (count = 0), même si deux clics arrivent à la même seconde.
  let modifiee: boolean;
  try {
    modifiee = await prisma.$transaction(async (tx) => {
      const maj = await tx.etude.updateMany({ where: { id, statut: statutAffiche }, data: { statut: nouveau } });
      if (maj.count === 0) return false;
      await tx.historiqueEtude.create({ data: { etudeId: id, statut: nouveau, auteur: admin.nom } });
      return true;
    });
  } catch (erreur) {
    console.error("changerStatutEtude :", erreur);
    return { ok: false, erreur: "Mise à jour impossible. Réessayez dans un instant." };
  }

  // Rien modifié : l'étude a été supprimée, ou son statut a changé entre-temps
  if (!modifiee) {
    const existe = (await prisma.etude.count({ where: { id } })) > 0;
    return { ok: false, erreur: existe ? MODIFIEE_ENTRE_TEMPS : ETUDE_INTROUVABLE };
  }

  // 4. Pastille « Études » du menu (dans le layout), liste, fiche et tableau de bord relus
  revalidatePath("/", "layout");
  return { ok: true };
}

/* ==================================================================
   Visite technique
   ================================================================== */

/** Enregistrer (ou remplacer) la date de la visite technique. */
export async function planifierVisite(id: string, dateIso: string): Promise<ResultatAction> {
  if (!(await adminDeLAction())) return SESSION_EXPIREE;

  if (!estId(id)) return DONNEES_INVALIDES;
  const erreurDate = verifierDateVisite(dateIso);
  if (erreurDate) return { ok: false, erreur: erreurDate };

  return modifierVisite(id, new Date(dateIso));
}

/** Retirer la visite technique (visite annulée). */
export async function retirerVisite(id: string): Promise<ResultatAction> {
  if (!(await adminDeLAction())) return SESSION_EXPIREE;
  if (!estId(id)) return DONNEES_INVALIDES;
  return modifierVisite(id, null);
}

/** Partie commune : écrire la date (ou null) et réafficher la fiche. */
async function modifierVisite(id: string, date: Date | null): Promise<ResultatAction> {
  try {
    await prisma.etude.update({ where: { id }, data: { visiteTechnique: date } });
  } catch (erreur) {
    if (estIntrouvable(erreur)) return { ok: false, erreur: ETUDE_INTROUVABLE };
    console.error("visite technique :", erreur);
    return { ok: false, erreur: "Enregistrement impossible. Réessayez dans un instant." };
  }
  revalidatePath(`/etudes/${id}`); // seule la fiche affiche la visite
  return { ok: true };
}

/* ==================================================================
   Notes internes
   ================================================================== */

/** Ajouter une note (auteur = l'admin connecté). */
export async function ajouterNote(id: string, texte: string): Promise<ResultatAction> {
  const admin = await adminDeLAction();
  if (!admin) return SESSION_EXPIREE;

  if (!estId(id)) return DONNEES_INVALIDES;
  const erreurNote = verifierNote(texte);
  if (erreurNote) return { ok: false, erreur: erreurNote };

  try {
    await prisma.noteEtude.create({
      data: { etudeId: id, texte: texte.trim(), auteur: admin.nom, auteurId: admin.id },
    });
  } catch (erreur) {
    if (estIntrouvable(erreur)) return { ok: false, erreur: ETUDE_INTROUVABLE };
    console.error("ajouterNote :", erreur);
    return { ok: false, erreur: "Enregistrement impossible. Réessayez dans un instant." };
  }

  revalidatePath(`/etudes/${id}`);
  return { ok: true };
}

/** Supprimer une note : seulement une note écrite par l'admin connecté. */
export async function supprimerNote(noteId: string): Promise<ResultatAction> {
  const admin = await adminDeLAction();
  if (!admin) return SESSION_EXPIREE;
  if (!estId(noteId)) return DONNEES_INVALIDES;

  try {
    const note = await prisma.noteEtude.findUnique({ where: { id: noteId }, select: { etudeId: true, auteurId: true } });
    if (!note) return { ok: false, erreur: "Cette note n'existe plus. Actualisez la page." };
    if (note.auteurId !== admin.id) return { ok: false, erreur: "Vous ne pouvez supprimer que vos propres notes." };

    // deleteMany avec l'auteur dans la condition : même vérification, faite par la base au moment de supprimer
    await prisma.noteEtude.deleteMany({ where: { id: noteId, auteurId: admin.id } });
    revalidatePath(`/etudes/${note.etudeId}`);
  } catch (erreur) {
    console.error("supprimerNote :", erreur);
    return { ok: false, erreur: "Suppression impossible. Réessayez dans un instant." };
  }
  return { ok: true };
}

/* ==================================================================
   Devis de l'étude
   ================================================================== */

const DEVIS_MODIFIE_ENTRE_TEMPS =
  "Ce devis a été enregistré entre-temps (par un autre admin ou dans un autre onglet). Actualisez la page pour voir sa dernière version.";

/**
 * Enregistrer le devis d'une étude : son taux de TVA et TOUTES ses lignes, dans l'ordre affiché.
 *
 * versionVue = date du dernier enregistrement que l'admin voyait à l'écran (null = devis jamais enregistré).
 * Si le devis a été enregistré entre-temps, on refuse : sinon on écraserait ce travail sans le savoir.
 */
export async function enregistrerDevisEtude(
  id: string,
  versionVue: string | null,
  lignes: LigneDevisEnvoyee[],
  tauxTva: number,
): Promise<ResultatAction> {
  // 1. Seul l'admin connecté peut modifier
  const admin = await adminDeLAction();
  if (!admin) return SESSION_EXPIREE;

  // 2. Vérifier les données reçues (mêmes règles que l'éditeur de devis)
  if (!estId(id)) return DONNEES_INVALIDES;
  const dateVue = versionVue === null ? null : new Date(versionVue);
  if (dateVue !== null && (typeof versionVue !== "string" || Number.isNaN(dateVue.getTime()))) return DONNEES_INVALIDES;
  const probleme = verifierDevis(lignes, tauxTva);
  if (probleme) return { ok: false, erreur: probleme };

  // Valeurs exactes pour les colonnes décimales : texte « 420.125 » (prix) et « 19.00 » (TVA).
  // La position garde l'ordre des lignes tel qu'il est affiché.
  const nouvellesLignes = lignes.map((l, position) => ({
    position,
    designation: l.designation.trim(),
    quantite: l.quantite,
    prixUnitaire: l.prixUnitaire.toFixed(3),
  }));
  const taux = tauxTva.toFixed(2);

  // 3. Transaction : le devis et toutes ses lignes, ou rien
  let resultat: "ok" | "modifie" | "introuvable";
  try {
    resultat = await prisma.$transaction(async (tx) => {
      let devisId: string;

      if (dateVue === null) {
        // Premier enregistrement. Si un devis existe déjà (créé entre-temps),
        // la règle « un seul devis par étude » (@unique) fait échouer create → P2002.
        const devis = await tx.devis.create({
          data: { etudeId: id, tauxTva: taux, enregistrePar: admin.nom },
          select: { id: true },
        });
        devisId = devis.id;
      } else {
        // Mise à jour SEULEMENT si le devis est toujours dans la version vue à l'écran.
        // updateMany + condition sur la date : 0 ligne modifiée si quelqu'un a enregistré entre-temps.
        const maj = await tx.devis.updateMany({
          where: { etudeId: id, dateModification: dateVue },
          data: { tauxTva: taux, enregistrePar: admin.nom, dateModification: new Date() },
        });
        if (maj.count === 0) {
          const existe = (await tx.etude.count({ where: { id } })) > 0;
          return existe ? "modifie" : "introuvable";
        }
        const devis = await tx.devis.findUniqueOrThrow({ where: { etudeId: id }, select: { id: true } });
        devisId = devis.id;

        // On remplace toutes les anciennes lignes (plus simple et plus sûr que de comparer ligne par ligne)
        await tx.ligneDevis.deleteMany({ where: { devisId } });
      }

      await tx.ligneDevis.createMany({ data: nouvellesLignes.map((l) => ({ ...l, devisId })) });
      return "ok";
    });
  } catch (erreur) {
    // P2002 : un devis a été créé entre-temps pour cette étude ; P2003 : l'étude n'existe plus
    if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === "P2002") {
      return { ok: false, erreur: DEVIS_MODIFIE_ENTRE_TEMPS };
    }
    if (estIntrouvable(erreur)) return { ok: false, erreur: ETUDE_INTROUVABLE };
    console.error("enregistrerDevisEtude :", erreur);
    return { ok: false, erreur: "Enregistrement impossible. Réessayez dans un instant." };
  }

  if (resultat === "modifie") return { ok: false, erreur: DEVIS_MODIFIE_ENTRE_TEMPS };
  if (resultat === "introuvable") return { ok: false, erreur: ETUDE_INTROUVABLE };

  // 4. La fiche relit le devis (nouvelle date d'enregistrement, auteur)
  revalidatePath(`/etudes/${id}`);
  return { ok: true };
}

/* ==================================================================
   Suppression de la demande
   ================================================================== */

/**
 * Supprimer une demande d'étude, définitivement (doublon, spam…).
 * Son historique, ses notes, ses documents et son devis sont supprimés avec elle (onDelete: Cascade).
 */
export async function supprimerEtude(id: string): Promise<ResultatAction> {
  if (!(await adminDeLAction())) return SESSION_EXPIREE;
  if (!estId(id)) return DONNEES_INVALIDES;

  try {
    await prisma.etude.delete({ where: { id } });
  } catch (erreur) {
    if (estIntrouvable(erreur)) return { ok: false, erreur: ETUDE_INTROUVABLE };
    console.error("supprimerEtude :", erreur);
    return { ok: false, erreur: "Suppression impossible. Réessayez dans un instant." };
  }

  // Pastille du menu, liste et tableau de bord relus dans la base
  revalidatePath("/", "layout");
  return { ok: true };
}
