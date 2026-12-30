/* ------------------------------------------------------------------
   Vérification des 4 sections de la page Paramètres.

   Utilisée à DEUX endroits, avec les mêmes règles :
   - dans le formulaire (navigateur) → messages affichés tout de suite ;
   - dans les Server Actions (serveur) → sécurité : on ne fait jamais
     confiance aux données qui arrivent du navigateur.
   Ce fichier ne touche pas à la base : il peut donc aller dans le navigateur.
------------------------------------------------------------------ */
import { EMAIL_REGEX } from "@/lib/validation";
import { estTauxTvaValide } from "@/lib/validationDevis";
import type { Parametres } from "@/types";

// Téléphone tunisien : +216 suivi de 8 chiffres (les espaces sont acceptés : « +216 71 781 089 »)
const TELEPHONE_REGEX = /^\+216\d{8}$/;

// Lien Google Maps valide : https://www.google.com/maps/…, https://maps.app.goo.gl/…,
// https://goo.gl/maps/… ou https://maps.google.com/…
export const MAPS_REGEX = /^https:\/\/(www\.google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl\/maps)\//i;

// Limites de bon sens
const ADRESSE_MAX = 200;
const SLOGAN_MAX = 120;
const LIEN_MAX = 500;
const TEXTE_DEVIS_MAX = 500;
export const DESTINATAIRES_MAX = 10;

/** Vrai si la valeur est un texte non vide (les espaces seuls ne comptent pas). */
function estTexteRempli(valeur: unknown) {
  return typeof valeur === "string" && valeur.trim() !== "";
}

/** Vrai si la valeur est un nombre ENTIER entre min et max. */
function estEntierEntre(valeur: unknown, min: number, max: number) {
  return typeof valeur === "number" && Number.isInteger(valeur) && valeur >= min && valeur <= max;
}

/** Vrai si la valeur est un vrai booléen (true / false). */
function estBooleen(valeur: unknown) {
  return typeof valeur === "boolean";
}

/** Les données peuvent venir d'un appel direct au serveur : d'abord, est-ce bien un objet ? */
function estObjet(d: unknown) {
  return typeof d === "object" && d !== null;
}

/* ---------------- a) Coordonnées ---------------- */

export function verifierCoordonnees(d: Parametres["entreprise"]): Record<string, string> {
  if (!estObjet(d)) return { general: "Données invalides." };
  const erreurs: Record<string, string> = {};

  if (typeof d.email !== "string" || !EMAIL_REGEX.test(d.email.trim())) erreurs.email = "Adresse e-mail invalide.";

  if (!estTexteRempli(d.telephone)) erreurs.telephone = "Le téléphone est obligatoire.";
  // On retire les espaces avant de vérifier le format
  else if (!TELEPHONE_REGEX.test(d.telephone.replace(/\s/g, "")))
    erreurs.telephone = "Format attendu : +216 suivi de 8 chiffres (ex. +216 71 781 089).";

  if (!estTexteRempli(d.adresse)) erreurs.adresse = "L'adresse est obligatoire.";
  else if (d.adresse.trim().length > ADRESSE_MAX) erreurs.adresse = `L'adresse fait au plus ${ADRESSE_MAX} caractères.`;

  // Le lien est facultatif, mais s'il est rempli il doit être un vrai lien Google Maps
  if (typeof d.lienMaps !== "string") erreurs.lienMaps = "Lien invalide.";
  else if (d.lienMaps.trim() && (d.lienMaps.trim().length > LIEN_MAX || !MAPS_REGEX.test(d.lienMaps.trim())))
    erreurs.lienMaps = "Lien invalide : copiez le lien « Partager » de Google Maps (il commence par https://).";

  if (typeof d.slogan !== "string") erreurs.slogan = "Slogan invalide.";
  else if (d.slogan.trim().length > SLOGAN_MAX) erreurs.slogan = `Le slogan fait au plus ${SLOGAN_MAX} caractères.`;

  return erreurs;
}

/* ---------------- b) Chiffres de la page d'accueil ---------------- */

export function verifierChiffres(d: Parametres["chiffres"]): Record<string, string> {
  if (!estObjet(d)) return { general: "Données invalides." };
  const erreurs: Record<string, string> = {};

  if (!estBooleen(d.calculAuto)) erreurs.calculAuto = "Choix du calcul invalide.";
  if (!estEntierEntre(d.installations, 0, 100_000)) erreurs.installations = "Nombre entier entre 0 et 100 000.";

  // Puissance : ≥ 0, au plus 1 chiffre après la virgule (comme le champ du formulaire)
  const p = d.puissanceKwc;
  if (typeof p !== "number" || !Number.isFinite(p) || p < 0 || p > 10_000_000) {
    erreurs.puissanceKwc = "Puissance invalide (en kWc).";
  } else if (Math.round(p * 10) / 10 !== p) {
    erreurs.puissanceKwc = "Un seul chiffre après la virgule.";
  }

  if (!estEntierEntre(d.anneesExperience, 0, 100)) erreurs.anneesExperience = "Nombre entier entre 0 et 100.";
  if (!estEntierEntre(d.garantiePanneaux, 0, 50)) erreurs.garantiePanneaux = "Nombre entier entre 0 et 50.";
  if (!estEntierEntre(d.clientsSatisfaits, 0, 100)) erreurs.clientsSatisfaits = "Pourcentage entier entre 0 et 100.";

  return erreurs;
}

/* ---------------- c) Notifications ---------------- */

export function verifierNotifications(d: Parametres["notifications"]): Record<string, string> {
  if (!estObjet(d)) return { general: "Données invalides." };
  const erreurs: Record<string, string> = {};

  const liste = d.destinataires;
  if (!Array.isArray(liste) || liste.some((e) => typeof e !== "string" || !EMAIL_REGEX.test(e.trim()))) {
    erreurs.destinataires = "Une des adresses est invalide.";
  } else {
    // Sans tenir compte des majuscules ni des espaces : « A@x.tn » et « a@x.tn » sont la même adresse
    const uniques = new Set(liste.map((e) => e.trim().toLowerCase()));
    if (uniques.size === 0) erreurs.destinataires = "Ajoutez au moins une adresse destinataire.";
    else if (uniques.size > DESTINATAIRES_MAX) erreurs.destinataires = `${DESTINATAIRES_MAX} adresses au maximum.`;
  }

  if (!estBooleen(d.etudes) || !estBooleen(d.messages) || !estBooleen(d.devisPanier)) {
    erreurs.choix = "Choix des notifications invalide.";
  }

  return erreurs;
}

/* ---------------- d) Devis et stock ---------------- */

export function verifierDevisStock(d: Parametres["devis"]): Record<string, string> {
  if (!estObjet(d)) return { general: "Données invalides." };
  const erreurs: Record<string, string> = {};

  if (!estTauxTvaValide(d.tauxTva)) erreurs.tauxTva = "Entre 0 et 100 %, 2 décimales au plus.";
  if (!estEntierEntre(d.validiteJours, 1, 365)) erreurs.validiteJours = "Entre 1 et 365 jours.";
  if (!estEntierEntre(d.seuilAlerteStock, 0, 100_000)) erreurs.seuilAlerteStock = "Nombre entier, 0 ou plus.";

  if (typeof d.texteBasDePage !== "string") erreurs.texteBasDePage = "Texte invalide.";
  else if (d.texteBasDePage.trim().length > TEXTE_DEVIS_MAX) {
    erreurs.texteBasDePage = `Le texte fait au plus ${TEXTE_DEVIS_MAX} caractères.`;
  }

  return erreurs;
}
