import type { Produit, Tone } from "@/types";

/*
  Règles de stock (interne à l'admin, jamais affiché sur le site public).
  - Le stock est compté par modèle ; un produit sans modèle a un stock unique.
  - « Stock faible » quand la quantité est inférieure ou égale au seuil d'alerte.
  - Le seuil par défaut des nouveaux produits se règle dans Paramètres.
*/

// « partielle » = certains modèles à 0, les autres disponibles (seulement pour un produit entier)
export type EtatStock = "ok" | "faible" | "partielle" | "rupture";

export const ETAT_STOCK: Record<EtatStock, { label: string; tone: Tone }> = {
  ok: { label: "En stock", tone: "success" },
  faible: { label: "Stock faible", tone: "gold" },
  partielle: { label: "Rupture partielle", tone: "danger" }, // rouge : même un seul modèle manquant est une rupture
  rupture: { label: "Rupture", tone: "danger" },
};

/** État d'une quantité par rapport au seuil d'alerte. */
export function etatStock(quantite: number, seuil: number): EtatStock {
  if (quantite <= 0) return "rupture";
  if (quantite <= seuil) return "faible";
  return "ok";
}

/** Les « lignes de stock » d'un produit : un par modèle, ou le produit lui-même s'il n'a pas de modèle. */
export function lignesStock(produit: Produit): { nom: string; stock: number }[] {
  if (produit.modeles.length === 0) return [{ nom: produit.nom, stock: produit.stock }];
  return produit.modeles.map((m) => ({ nom: m.nom, stock: m.stock }));
}

/** Stock total d'un produit (somme de ses modèles). */
export function stockTotal(produit: Produit) {
  return lignesStock(produit).reduce((somme, l) => somme + l.stock, 0);
}

/** Nombre de modèles (ou du produit sans modèle) à 0 pièce. */
export function nbEnRupture(produit: Produit) {
  return lignesStock(produit).filter((l) => l.stock <= 0).length;
}

/** Nombre de modèles en stock faible (au moins 1 pièce, mais pas plus que le seuil d'alerte). */
export function nbStockFaible(produit: Produit) {
  return lignesStock(produit).filter((l) => etatStock(l.stock, produit.seuilAlerte) === "faible").length;
}

/**
 * État d'un produit entier :
 * - « rupture » si TOUT est à 0 ;
 * - « partielle » si certains modèles sont à 0 et d'autres disponibles ;
 * - sinon « faible » si un modèle est sous le seuil, ou « ok ».
 */
export function etatProduit(produit: Produit): EtatStock {
  const lignes = lignesStock(produit);
  const enRupture = nbEnRupture(produit);
  if (enRupture === lignes.length) return "rupture";
  if (enRupture > 0) return "partielle";
  if (lignes.some((l) => etatStock(l.stock, produit.seuilAlerte) === "faible")) return "faible";
  return "ok";
}

/**
 * Stock disponible pour une désignation de devis (nom d'un modèle ou d'un produit).
 * Renvoie null si la désignation ne correspond à aucun produit (ex. « Installation »).
 */
export function stockPourDesignation(produits: Produit[], designation: string): number | null {
  const nom = designation.trim().toLowerCase();
  if (!nom) return null;

  for (const produit of produits) {
    // 1. Nom exact d'un modèle → stock de ce modèle
    const modele = produit.modeles.find((m) => m.nom.toLowerCase() === nom);
    if (modele) return modele.stock;
    // 2. Nom du produit → stock total du produit
    if (produit.nom.toLowerCase() === nom) return stockTotal(produit);
  }
  return null;
}
