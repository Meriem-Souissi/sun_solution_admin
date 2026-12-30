/* ------------------------------------------------------------------
   Règles d'un devis (lignes et taux de TVA).

   Partagées par l'éditeur de devis (navigateur, pour un message immédiat),
   par les Server Actions (serveur, la vérification qui compte)
   et par la page Paramètres (taux de TVA par défaut).
------------------------------------------------------------------ */

export const LIGNES_MAX = 100;
export const DESIGNATION_MAX = 200; // caractères
export const QUANTITE_MAX = 100_000;
export const PRIX_MAX = 9_999_999.999; // DT, par pièce

/** Ligne de devis telle qu'elle est envoyée au serveur (sans identifiant). */
export type LigneDevisEnvoyee = { designation: string; quantite: number; prixUnitaire: number };

/** Vrai si le nombre a au plus `decimales` chiffres après la virgule (ex. 19,5 → 1 décimale). */
function aAuPlusDecimales(n: number, decimales: number) {
  const facteur = 10 ** decimales;
  // Petite tolérance : en JavaScript, 13.45 * 100 donne 1344.9999999999998
  return Math.abs(n * facteur - Math.round(n * facteur)) < 1e-6;
}

/** Taux de TVA valide : nombre de 0 à 100 %, 2 décimales au plus (19, 13,5…). */
export function estTauxTvaValide(taux: unknown): taux is number {
  return typeof taux === "number" && Number.isFinite(taux) && taux >= 0 && taux <= 100 && aAuPlusDecimales(taux, 2);
}

/**
 * Vérifie un devis complet. Renvoie le premier problème trouvé (phrase à afficher),
 * ou "" si le devis peut être enregistré.
 */
export function verifierDevis(lignes: unknown, tauxTva: unknown): string {
  if (!Array.isArray(lignes)) return "Données invalides.";
  if (lignes.length === 0) return "Ajoutez au moins une ligne au devis.";
  if (lignes.length > LIGNES_MAX) return `Un devis a au plus ${LIGNES_MAX} lignes.`;

  for (const l of lignes) {
    // Forme de la ligne (elle vient du navigateur : on ne lui fait pas confiance)
    if (typeof l !== "object" || l === null) return "Données invalides.";
    const { designation, quantite, prixUnitaire } = l as Record<string, unknown>;
    if (typeof designation !== "string" || typeof quantite !== "number" || typeof prixUnitaire !== "number") {
      return "Données invalides.";
    }

    const nom = designation.trim();
    if (!nom) return "Chaque ligne doit avoir une désignation.";
    if (nom.length > DESIGNATION_MAX) return `La désignation « ${nom.slice(0, 30)}… » est trop longue (${DESIGNATION_MAX} caractères maximum).`;
    if (!Number.isInteger(quantite) || quantite < 1) return `La quantité de « ${nom} » doit être un nombre entier supérieur à 0.`;
    if (quantite > QUANTITE_MAX) return `La quantité de « ${nom} » est trop grande (${QUANTITE_MAX.toLocaleString("fr-FR")} au maximum).`;
    if (!Number.isFinite(prixUnitaire) || prixUnitaire <= 0) return `Indiquez le prix unitaire de « ${nom} ».`;
    if (prixUnitaire > PRIX_MAX) return `Le prix unitaire de « ${nom} » est trop grand.`;
    if (!aAuPlusDecimales(prixUnitaire, 3)) return `Le prix de « ${nom} » a plus de 3 décimales (millimes).`;
  }

  if (!estTauxTvaValide(tauxTva)) return "Le taux de TVA doit être compris entre 0 et 100 %, avec 2 décimales au plus.";
  return "";
}
