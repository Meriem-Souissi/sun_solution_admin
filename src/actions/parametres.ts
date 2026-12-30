"use server"; // toutes les fonctions de ce fichier s'exécutent SUR LE SERVEUR

/* ------------------------------------------------------------------
   Server Actions de la page Paramètres : une action PAR SECTION.

   Chaque action n'écrit QUE les colonnes de sa section : si un autre onglet
   enregistre une autre section, il ne peut pas effacer ce qu'on vient d'enregistrer.

   Mêmes étapes que les autres actions :
   1. vérifier que l'admin est connecté (adminDeLAction)
   2. revérifier les données reçues (elles viennent du navigateur)
   3. écrire dans la base
   4. revalidatePath() → Next réaffiche les pages avec les données à jour
   5. renvoyer { ok: true } ou { ok: false, erreur: "..." } au composant
------------------------------------------------------------------ */

import { revalidatePath } from "next/cache";
import type { ResultatAction } from "@/actions/equipements";
import type { Prisma } from "@/generated/prisma/client";
import { PARAMETRES_DEFAUT } from "@/lib/parametresDefaut";
import { prisma } from "@/lib/prisma";
import { adminDeLAction, SESSION_EXPIREE } from "@/lib/session";
import {
  verifierChiffres,
  verifierCoordonnees,
  verifierDevisStock,
  verifierNotifications,
} from "@/lib/validationParametres";
import type { Parametres } from "@/types";

/**
 * Écrit les colonnes d'UNE section dans la ligne « principal », puis met les pages à jour.
 * Fonction interne (non exportée) : ce n'est donc pas une Server Action.
 * - la ligne existe      → seulement ces colonnes sont modifiées ;
 * - la ligne n'existe pas → elle est créée : valeurs par défaut, puis celles de la section par-dessus.
 */
async function enregistrerSection(
  colonnes: Partial<Omit<Prisma.ParametresCreateInput, "id" | "dateModification">>, // des valeurs simples (pas d'opérations)
  nomFonction: string,
): Promise<ResultatAction> {
  try {
    await prisma.parametres.upsert({
      where: { id: "principal" },
      update: colonnes,
      create: { ...PARAMETRES_DEFAUT, ...colonnes, id: "principal" },
    });
  } catch (erreur) {
    console.error(`${nomFonction} :`, erreur);
    return { ok: false, erreur: "Enregistrement impossible. Réessayez dans un instant." };
  }

  // Les paramètres sont lus PARTOUT (devis, produits, messages, connexion…) :
  // on relit tout ce qui se trouve sous le layout racine
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Renvoie le premier message d'erreur, ou null si tout est correct. */
function premiereErreur(erreurs: Record<string, string>) {
  return Object.values(erreurs)[0] ?? null;
}

/** a) Coordonnées de l'entreprise. */
export async function enregistrerCoordonnees(d: Parametres["entreprise"]): Promise<ResultatAction> {
  // 1. Seul l'admin connecté peut modifier (sinon : message d'erreur, le formulaire garde la saisie)
  if (!(await adminDeLAction())) return SESSION_EXPIREE;

  // 2. Vérifier les données reçues (mêmes règles que le formulaire)
  const erreur = premiereErreur(verifierCoordonnees(d));
  if (erreur) return { ok: false, erreur };

  // 3 à 5. Écrire SEULEMENT ces colonnes (textes nettoyés)
  return enregistrerSection(
    {
      email: d.email.trim().toLowerCase(),
      // Espaces multiples réduits à un seul : « +216  71 781 089 » → « +216 71 781 089 »
      telephone: d.telephone.trim().replace(/\s+/g, " "),
      adresse: d.adresse.trim(),
      lienMaps: d.lienMaps.trim(),
      slogan: d.slogan.trim(),
    },
    "enregistrerCoordonnees",
  );
}

/** b) Chiffres de la page d'accueil. */
export async function enregistrerChiffres(d: Parametres["chiffres"]): Promise<ResultatAction> {
  // 1. Seul l'admin connecté peut modifier (sinon : message d'erreur, le formulaire garde la saisie)
  if (!(await adminDeLAction())) return SESSION_EXPIREE;

  // 2. Vérifier les données reçues
  const erreur = premiereErreur(verifierChiffres(d));
  if (erreur) return { ok: false, erreur };

  // 3 à 5. En mode automatique, les valeurs manuelles sont gardées aussi
  //        (si on repasse en manuel plus tard, on repart d'une valeur connue)
  return enregistrerSection(
    {
      calculAuto: d.calculAuto,
      installations: d.installations,
      puissanceKwc: d.puissanceKwc,
      anneesExperience: d.anneesExperience,
      garantiePanneaux: d.garantiePanneaux,
      clientsSatisfaits: d.clientsSatisfaits,
    },
    "enregistrerChiffres",
  );
}

/** c) Notifications par e-mail (l'envoi des e-mails viendra avec la partie Messages). */
export async function enregistrerNotifications(d: Parametres["notifications"]): Promise<ResultatAction> {
  // 1. Seul l'admin connecté peut modifier (sinon : message d'erreur, le formulaire garde la saisie)
  if (!(await adminDeLAction())) return SESSION_EXPIREE;

  // 2. Vérifier les données reçues
  const erreur = premiereErreur(verifierNotifications(d));
  if (erreur) return { ok: false, erreur };

  // 3 à 5. Adresses en minuscules, sans doublon (new Set garde l'ordre de la liste)
  const destinataires = [...new Set(d.destinataires.map((e) => e.trim().toLowerCase()))];
  return enregistrerSection(
    {
      destinataires,
      notifEtudes: d.etudes,
      notifMessages: d.messages,
      notifDevisPanier: d.devisPanier,
    },
    "enregistrerNotifications",
  );
}

/** d) Devis et stock (valeurs proposées par défaut). */
export async function enregistrerDevisStock(d: Parametres["devis"]): Promise<ResultatAction> {
  // 1. Seul l'admin connecté peut modifier (sinon : message d'erreur, le formulaire garde la saisie)
  if (!(await adminDeLAction())) return SESSION_EXPIREE;

  // 2. Vérifier les données reçues
  const erreur = premiereErreur(verifierDevisStock(d));
  if (erreur) return { ok: false, erreur };

  // 3 à 5. Écrire SEULEMENT ces colonnes
  return enregistrerSection(
    {
      tauxTva: d.tauxTva.toFixed(2), // texte « 13.50 » : valeur exacte pour la colonne décimale
      validiteJours: d.validiteJours,
      texteBasDePage: d.texteBasDePage.trim(),
      seuilAlerteStock: d.seuilAlerteStock,
    },
    "enregistrerDevisStock",
  );
}
