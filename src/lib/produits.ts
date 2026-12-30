/* ------------------------------------------------------------------
   Constantes des produits (équipements), partagées par le formulaire
   et par la vérification du serveur. Ce ne sont pas des données : elles ne sont pas dans la base.
------------------------------------------------------------------ */
import type { Calculateur } from "@/types";

/** Suggestions du champ « Badge » du formulaire produit (le champ reste libre). */
export const BADGES_SUGGERES = [
  "Top Vente",
  "Résidentiel & Tertiaire",
  "Gestion d'Énergie",
  "Communication",
  "Stockage Énergétique",
];

/**
 * Les calculateurs du site et leur nom affiché.
 * ⚠️ Mêmes valeurs que l'enum Calculateur de prisma/schema.prisma
 *    (chaque valeur = page du site /calculateurs/<valeur>).
 */
export const CALCULATEUR_LABELS: Record<Calculateur, string> = {
  module: "Calculateur de modules",
  onduleur: "Calculateur d'onduleur",
  batterie: "Calculateur de batterie",
  variateur: "Calculateur de variateur",
};

/** Liste des valeurs autorisées : ["module", "onduleur", "batterie", "variateur"]. */
export const CALCULATEURS = Object.keys(CALCULATEUR_LABELS) as Calculateur[];
