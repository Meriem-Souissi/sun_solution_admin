/* ------------------------------------------------------------------
   Règles du compte administrateur (nom, e-mail, mot de passe).

   Partagées par le formulaire « Mon compte » (navigateur), les Server Actions
   (serveur) et les scripts du terminal : une seule source de règles.
   ⚠️ Ce fichier ne doit PAS importer bcryptjs : il part aussi dans le navigateur
   (le hash et la comparaison sont dans motDePasse.ts, côté serveur).
------------------------------------------------------------------ */
import { EMAIL_REGEX } from "@/lib/validation";

export const NOM_MAX = 80;
export const MOT_DE_PASSE_MIN = 10;
const MOT_DE_PASSE_MAX = 64;
const EMAIL_MAX = 254; // longueur maximale d'une adresse e-mail

/** Vrai si l'e-mail a un format valide. */
export function estEmailValide(email: unknown): email is string {
  return typeof email === "string" && email.trim().length <= EMAIL_MAX && EMAIL_REGEX.test(email.trim());
}

/**
 * Vérifie un nouveau mot de passe. Renvoie un message d'erreur, ou null s'il est accepté.
 * bcrypt ne lit que les 72 premiers OCTETS : un caractère accentué en prend 2,
 * d'où la vérification de la taille en octets en plus du nombre de caractères.
 */
export function verifierNouveauMotDePasse(motDePasse: unknown): string | null {
  if (typeof motDePasse !== "string") return "Mot de passe invalide.";
  if (motDePasse.length < MOT_DE_PASSE_MIN) return `Au moins ${MOT_DE_PASSE_MIN} caractères.`;
  if (motDePasse.length > MOT_DE_PASSE_MAX || new TextEncoder().encode(motDePasse).length > 72) {
    return `Au plus ${MOT_DE_PASSE_MAX} caractères.`;
  }
  if (motDePasse.trim() !== motDePasse) return "Pas d'espace au début ni à la fin.";
  return null;
}

/* ---------------- Formulaires de « Mon compte » ---------------- */

export type DonneesProfil = { nom: string; email: string };
export type DonneesMotDePasse = { actuel: string; nouveau: string; confirmation: string };

/** Profil : erreurs par champ (objet vide = tout est bon). */
export function verifierProfil(d: DonneesProfil) {
  const erreurs: Partial<Record<keyof DonneesProfil, string>> = {};
  const nom = typeof d?.nom === "string" ? d.nom.trim() : "";
  if (nom === "") erreurs.nom = "Le nom est obligatoire.";
  else if (nom.length > NOM_MAX) erreurs.nom = `${NOM_MAX} caractères maximum.`;
  if (!estEmailValide(d?.email)) erreurs.email = "Adresse e-mail invalide.";
  return erreurs;
}

/** Changement de mot de passe : erreurs par champ (objet vide = tout est bon). */
export function verifierChangementMotDePasse(d: DonneesMotDePasse) {
  const erreurs: Partial<Record<keyof DonneesMotDePasse, string>> = {};
  if (typeof d?.actuel !== "string" || d.actuel === "") erreurs.actuel = "Saisissez votre mot de passe actuel.";

  const erreurNouveau = verifierNouveauMotDePasse(d?.nouveau);
  if (erreurNouveau) erreurs.nouveau = erreurNouveau;
  else if (d.nouveau === d.actuel) erreurs.nouveau = "Le nouveau mot de passe doit être différent de l'actuel.";

  if (d?.confirmation !== d?.nouveau) erreurs.confirmation = "Les deux mots de passe ne sont pas identiques.";
  return erreurs;
}
