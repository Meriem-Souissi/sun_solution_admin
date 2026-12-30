/* ------------------------------------------------------------------
   Vérification des données d'un produit.

   Utilisée à DEUX endroits, avec les mêmes règles :
   - dans le formulaire (navigateur) → messages affichés tout de suite ;
   - dans la Server Action (serveur) → sécurité : on ne fait jamais
     confiance aux données qui arrivent du navigateur.
   Ce fichier ne touche pas à la base : il peut donc aller dans le navigateur.
------------------------------------------------------------------ */
import type { Calculateur, VisibiliteStatut } from "@/types";
import { CALCULATEURS } from "@/lib/produits";

/** Données envoyées par le formulaire au serveur (pas de stock : il ne se modifie que par la page Stock). */
export type DonneesProduit = {
  nom: string;
  categorie: string; // nom de la catégorie (ex. « Modules solaires »)
  marque: string;
  unitePuissance: string;
  description: string;
  caracteristiques: string[];
  badge?: string;
  calculateur?: Calculateur;
  seuilAlerte: number;
  visibilite: VisibiliteStatut;
  ordre: number;
  // id présent = modèle déjà enregistré ; id absent = nouveau modèle
  modeles: { id?: string; nom: string; puissance: number }[];
};

// Valeurs autorisées (les mêmes que dans prisma/schema.prisma).
// CALCULATEURS vient de lib/produits.ts : la même liste que le formulaire.
const VISIBILITES: VisibiliteStatut[] = ["en_ligne", "masque"];

/** Vrai si la valeur est un texte non vide (les espaces seuls ne comptent pas). */
function estTexteRempli(valeur: unknown) {
  return typeof valeur === "string" && valeur.trim() !== "";
}

/** Vrai si la valeur est un nombre entier supérieur ou égal au minimum. */
function estEntier(valeur: unknown, minimum: number) {
  return typeof valeur === "number" && Number.isInteger(valeur) && valeur >= minimum;
}

/**
 * Vérifie les données d'un produit.
 * Renvoie les erreurs par champ : { nom: "Le nom du produit est obligatoire." }
 * Objet vide = tout est correct.
 */
export function verifierProduit(donnees: DonneesProduit): Record<string, string> {
  const erreurs: Record<string, string> = {};

  // Champs obligatoires
  if (!estTexteRempli(donnees.nom)) erreurs.nom = "Le nom du produit est obligatoire.";
  if (!estTexteRempli(donnees.categorie)) erreurs.categorie = "Choisissez une catégorie.";
  if (!estTexteRempli(donnees.marque)) erreurs.marque = "Choisissez une marque.";
  if (!estTexteRempli(donnees.unitePuissance)) erreurs.unitePuissance = "Choisissez une unité de puissance.";

  // Textes facultatifs : doivent quand même être du texte
  if (typeof donnees.description !== "string") erreurs.description = "Description invalide.";
  if (donnees.badge !== undefined && typeof donnees.badge !== "string") erreurs.badge = "Badge invalide.";
  if (!Array.isArray(donnees.caracteristiques) || !donnees.caracteristiques.every((c) => typeof c === "string")) {
    erreurs.caracteristiques = "Caractéristiques invalides.";
  }

  // Listes de choix fixes
  if (donnees.calculateur !== undefined && !CALCULATEURS.includes(donnees.calculateur)) {
    erreurs.calculateur = "Calculateur inconnu.";
  }
  if (!VISIBILITES.includes(donnees.visibilite)) erreurs.visibilite = "Visibilité invalide.";

  // Nombres
  if (!estEntier(donnees.seuilAlerte, 0)) erreurs.seuilAlerte = "Le seuil d'alerte doit être un nombre entier (0 ou plus).";
  if (!estEntier(donnees.ordre, 1)) erreurs.ordre = "L'ordre d'affichage doit être un nombre entier (1 ou plus).";

  // Modèles : nom rempli, puissance > 0, pas de doublon
  if (!Array.isArray(donnees.modeles)) {
    erreurs.modeles = "Modèles invalides.";
  } else {
    const nomsVus: string[] = [];
    for (const m of donnees.modeles) {
      // Chaque modèle doit être un objet, avec un id texte s'il en a un
      if (typeof m !== "object" || m === null || (m.id !== undefined && typeof m.id !== "string")) {
        erreurs.modeles = "Modèles invalides.";
        break;
      }
      if (!estTexteRempli(m.nom)) {
        erreurs.modeles = "Chaque modèle doit avoir un nom.";
        break;
      }
      const nom = m.nom.trim().toLowerCase();
      if (typeof m.puissance !== "number" || !(m.puissance > 0)) {
        erreurs.modeles = `Indiquez la puissance du modèle « ${m.nom.trim()} ».`;
        break;
      }
      if (nomsVus.includes(nom)) {
        erreurs.modeles = `Le modèle « ${m.nom.trim()} » est en double.`;
        break;
      }
      nomsVus.push(nom);
    }
  }

  return erreurs;
}
