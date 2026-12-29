/* ------------------------------------------------------------------
   Vérification des données d'une nouveauté.

   Utilisée à DEUX endroits, avec les mêmes règles (comme validationProjet.ts) :
   - dans le formulaire (navigateur) → messages affichés tout de suite ;
   - dans la Server Action (serveur) → sécurité : on ne fait jamais
     confiance aux données qui arrivent du navigateur.
   Ce fichier ne touche pas à la base : il peut donc aller dans le navigateur.
------------------------------------------------------------------ */
import type { PublicationStatut } from "@/types";

/** Données envoyées par le formulaire au serveur (l'image est envoyée à part, et l'ordre n'est jamais envoyé). */
export type DonneesNouveaute = {
  badge: string;
  titre: string;
  description: string;
  boutonTexte: string;
  lien: string;
  datePublication: string; // « AAAA-MM-JJ »
  statut: PublicationStatut;
};

// Limites de bon sens
export const BADGE_MAX = 40;
export const TITRE_MAX = 120;
export const DESCRIPTION_MAX = 300;
export const BOUTON_MAX = 40;
const LIEN_MAX = 500;

/** Vrai si la valeur est un texte non vide (les espaces seuls ne comptent pas). */
function estTexteRempli(valeur: unknown) {
  return typeof valeur === "string" && valeur.trim() !== "";
}

/**
 * Le lien deviendra un <a href="…"> sur le SITE PUBLIC : on n'accepte que
 * - une page du site : commence par « / » (ex. /devis, /#contact, /fiches-techniques/…pdf) ;
 * - ou une adresse https:// (ex. une fiche technique sur Cloudinary).
 * Refusés : « javascript:… » (faille XSS), « //autre-site » et « /\autre-site »
 * (les navigateurs lisent « \ » comme « / »), « http:// » (pas sécurisé).
 */
export function estLienSur(lien: string) {
  // Caractères invisibles (retours à la ligne, tabulations…) ou « \ » : refusés
  if (/[\u0000-\u001f\u007f\\]/.test(lien)) return false;

  // Page du site : « / » suivi d'autre chose qu'un 2e « / »
  if (lien.startsWith("/")) return !lien.startsWith("//");

  // Adresse https:// avec un vrai nom de site
  try {
    const adresse = new URL(lien);
    return adresse.protocol === "https:" && adresse.hostname !== "";
  } catch {
    return false; // pas une adresse valide
  }
}

/** Vrai si le texte est une VRAIE date au format AAAA-MM-JJ (« 2026-02-30 » est refusée). */
function estDateValide(texte: unknown) {
  if (typeof texte !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(texte)) return false;
  const date = new Date(texte); // « 2026-02-30 » → 2 mars : le texte ne correspond plus
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === texte;
}

/**
 * Vérifie les données d'une nouveauté.
 * - `avecDocument` : vrai si le bouton ouvre un document PDF joint (le texte du bouton est alors obligatoire).
 * Renvoie les erreurs par champ : { titre: "…", lien: "…" }.
 * Objet vide = tout est correct.
 */
export function verifierNouveaute(d: DonneesNouveaute, avecDocument = false): Record<string, string> {
  const erreurs: Record<string, string> = {};

  // Les données peuvent venir d'un appel direct au serveur : on vérifie aussi les types
  if (typeof d !== "object" || d === null) {
    return { general: "Données invalides." };
  }

  if (typeof d.badge !== "string") erreurs.badge = "Badge invalide.";
  else if (d.badge.trim().length > BADGE_MAX) erreurs.badge = `Le badge fait au plus ${BADGE_MAX} caractères.`;

  if (!estTexteRempli(d.titre)) erreurs.titre = "Le titre est obligatoire.";
  else if (d.titre.trim().length > TITRE_MAX) erreurs.titre = `Le titre fait au plus ${TITRE_MAX} caractères.`;

  if (typeof d.description !== "string") erreurs.description = "Description invalide.";
  else if (d.description.trim().length > DESCRIPTION_MAX) {
    erreurs.description = `La description fait au plus ${DESCRIPTION_MAX} caractères.`;
  }

  if (typeof d.boutonTexte !== "string") erreurs.boutonTexte = "Texte du bouton invalide.";
  else if (d.boutonTexte.trim().length > BOUTON_MAX) {
    erreurs.boutonTexte = `Le texte du bouton fait au plus ${BOUTON_MAX} caractères.`;
  } else if (avecDocument && !estTexteRempli(d.boutonTexte)) {
    // Sans texte, la carte n'a pas de bouton : le document joint ne servirait à rien
    erreurs.boutonTexte = "Indiquez le texte du bouton (ex. : Télécharger la fiche PDF).";
  }

  // Lien : obligatoire seulement si le bouton a un texte ; s'il est rempli, il doit être sûr
  if (typeof d.lien !== "string") {
    erreurs.lien = "Lien invalide.";
  } else {
    const lien = d.lien.trim();
    if (lien === "") {
      if (estTexteRempli(d.boutonTexte)) erreurs.lien = "Indiquez où mène le bouton.";
    } else if (lien.length > LIEN_MAX) {
      erreurs.lien = "Lien trop long.";
    } else if (!estLienSur(lien)) {
      erreurs.lien = "Lien non accepté : une page du site (ex. /devis) ou une adresse https://.";
    }
  }

  if (!estDateValide(d.datePublication)) erreurs.datePublication = "Indiquez une date valide.";

  if (d.statut !== "publie" && d.statut !== "brouillon") erreurs.statut = "Choisissez Brouillon ou Publié.";

  return erreurs;
}
