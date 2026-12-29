/* ------------------------------------------------------------------
   Vérification des données d'un projet.

   Utilisée à DEUX endroits, avec les mêmes règles (comme validationProduit.ts) :
   - dans le formulaire (navigateur) → messages affichés tout de suite ;
   - dans la Server Action (serveur) → sécurité : on ne fait jamais
     confiance aux données qui arrivent du navigateur.
   Ce fichier ne touche pas à la base : il peut donc aller dans le navigateur.
------------------------------------------------------------------ */
import { GOUVERNORATS } from "@/lib/gouvernorats";
import type { PublicationStatut } from "@/types";

/** Données envoyées par le formulaire au serveur (la photo est envoyée à part). */
export type DonneesProjet = {
  titre: string;
  categorie: string; // nom de la catégorie (ex. « Agriculture »)
  gouvernorat: string;
  puissanceKwc: number;
  description: string;
  statut: PublicationStatut;
};

// Limites de bon sens
export const TITRE_MAX = 120;
export const DESCRIPTION_MAX = 500;
const PUISSANCE_MAX = 1_000_000; // 1 000 MWc

/** Vrai si la valeur est un texte non vide (les espaces seuls ne comptent pas). */
function estTexteRempli(valeur: unknown) {
  return typeof valeur === "string" && valeur.trim() !== "";
}

/**
 * Vérifie les données d'un projet.
 * Renvoie les erreurs par champ : { titre: "…", gouvernorat: "…" }.
 * Objet vide = tout est correct.
 */
export function verifierProjet(d: DonneesProjet): Record<string, string> {
  const erreurs: Record<string, string> = {};

  // Les données peuvent venir d'un appel direct au serveur : on vérifie aussi les types
  if (typeof d !== "object" || d === null) {
    return { general: "Données invalides." };
  }

  if (!estTexteRempli(d.titre)) erreurs.titre = "Le titre est obligatoire.";
  else if (d.titre.trim().length > TITRE_MAX) erreurs.titre = `Le titre fait au plus ${TITRE_MAX} caractères.`;

  if (!estTexteRempli(d.categorie)) erreurs.categorie = "Choisissez une catégorie.";

  // Le gouvernorat doit faire partie de la liste fixe des 24 gouvernorats
  if (typeof d.gouvernorat !== "string" || !GOUVERNORATS.includes(d.gouvernorat)) {
    erreurs.gouvernorat = "Choisissez un gouvernorat.";
  }

  // Puissance : > 0, au plus 1 chiffre après la virgule (comme le champ du formulaire)
  const p = d.puissanceKwc;
  if (typeof p !== "number" || !Number.isFinite(p) || p <= 0) {
    erreurs.puissance = "Indiquez la puissance installée.";
  } else if (p > PUISSANCE_MAX) {
    erreurs.puissance = "Puissance trop grande : vérifiez la saisie (en kWc).";
  } else if (Math.round(p * 10) / 10 !== p) {
    erreurs.puissance = "Un seul chiffre après la virgule (ex. 2,2 kWc).";
  }

  // Description facultative
  if (typeof d.description !== "string") erreurs.description = "Description invalide.";
  else if (d.description.trim().length > DESCRIPTION_MAX) {
    erreurs.description = `La description fait au plus ${DESCRIPTION_MAX} caractères.`;
  }

  if (d.statut !== "publie" && d.statut !== "brouillon") erreurs.statut = "Choisissez Brouillon ou Publié.";

  return erreurs;
}
