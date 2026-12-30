import type { Produit, ProduitDevis, Tone } from "@/types";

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

/** Ce qu'on sait du stock pour une ligne de devis (voir infoStockDesignation). */
export type InfoStockDesignation =
  | { type: "stock"; stock: number; seuil: number } // un modèle précis, ou un produit sans modèle
  | { type: "choisir"; modeles: string[] }; // un produit qui a des modèles : il faut en choisir un

/**
 * Stock pour une désignation de devis.
 * - nom d'un modèle (ou d'un produit sans modèle) → son stock et le seuil d'alerte du produit ;
 * - nom d'un produit qui a des modèles → la liste des modèles à choisir (son stock total ne veut rien dire) ;
 * - autre texte (ex. « Installation ») → null.
 */
export function infoStockDesignation(produits: ProduitDevis[], designation: string): InfoStockDesignation | null {
  const nom = designation.trim().toLowerCase();
  if (!nom) return null;

  for (const produit of produits) {
    // 1. Nom exact d'un modèle → stock de ce modèle
    const modele = produit.modeles.find((m) => m.nom.toLowerCase() === nom);
    if (modele) return { type: "stock", stock: modele.stock, seuil: produit.seuilAlerte };

    // 2. Nom du produit
    if (produit.nom.toLowerCase() === nom) {
      if (produit.modeles.length === 0) return { type: "stock", stock: produit.stock, seuil: produit.seuilAlerte };
      // Produit avec modèles : on liste les puissances (ex. « 2 kW, 3 kW, 4 kW »)
      return { type: "choisir", modeles: produit.modeles.map((m) => `${m.puissance} ${produit.unitePuissance}`) };
    }
  }
  return null;
}
