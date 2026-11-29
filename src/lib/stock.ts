import type { Produit, Tone } from "@/types";

/*
  Règles de stock (interne à l'admin, jamais affiché sur le site public).
  - Le stock est compté par modèle ; un produit sans modèle a un stock unique.
  - « Stock faible » quand la quantité est inférieure ou égale au seuil d'alerte.
  - Le seuil par défaut des nouveaux produits se règle dans Paramètres.
*/

export type EtatStock = "ok" | "faible" | "rupture";

export const ETAT_STOCK: Record<EtatStock, { label: string; tone: Tone }> = {
  ok: { label: "En stock", tone: "success" },
  faible: { label: "Stock faible", tone: "gold" },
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

/** État le plus grave parmi les modèles (une rupture l'emporte sur un stock faible). */
export function etatProduit(produit: Produit): EtatStock {
  const etats = lignesStock(produit).map((l) => etatStock(l.stock, produit.seuilAlerte));
  if (etats.includes("rupture")) return "rupture";
  if (etats.includes("faible")) return "faible";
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
