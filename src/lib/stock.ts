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

/** Ce qu'il faut savoir d'un produit pour son stock (un Produit complet convient aussi). */
export type ProduitStock = Pick<Produit, "id" | "nom" | "stock" | "seuilAlerte"> & {
  modeles: { nom: string; stock: number }[];
};

/** Les « lignes de stock » d'un produit : un par modèle, ou le produit lui-même s'il n'a pas de modèle. */
export function lignesStock(produit: Pick<ProduitStock, "nom" | "stock" | "modeles">): { nom: string; stock: number }[] {
  if (produit.modeles.length === 0) return [{ nom: produit.nom, stock: produit.stock }];
  return produit.modeles.map((m) => ({ nom: m.nom, stock: m.stock }));
}

/** Une alerte : un modèle (ou un produit sans modèle) en rupture ou au seuil d'alerte. */
export type AlerteStock = { produitId: string; nom: string; stock: number; seuil: number; etat: EtatStock };

/**
 * Toutes les alertes de stock, les ruptures (0) en premier.
 * Règle UNIQUE du tableau de bord et de la pastille « Stock » du menu
 * (la page Stock compte avec les mêmes fonctions lignesStock et etatStock).
 */
export function alertesStock(produits: ProduitStock[]): AlerteStock[] {
  return produits
    .flatMap((p) =>
      lignesStock(p).map((l) => ({
        produitId: p.id,
        nom: l.nom,
        stock: l.stock,
        seuil: p.seuilAlerte,
        etat: etatStock(l.stock, p.seuilAlerte),
      })),
    )
    .filter((a) => a.etat !== "ok")
    .sort((a, b) => a.stock - b.stock);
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

/* ------------------------------------------------------------------
   Livraison d'une commande panier : lignes du devis → sorties de stock.
   La MÊME fonction sert à la fenêtre (affichage) et au serveur (enregistrement) :
   les deux appliquent donc exactement la même règle.
------------------------------------------------------------------ */

/** N° du bon de livraison : 50 caractères au plus. */
export const BON_LIVRAISON_MAX = 50;

/** Ce qu'il faut savoir du catalogue pour une livraison (ProduitDevis convient). */
type ProduitLivraison = {
  id: string;
  nom: string;
  stock: number; // stock du produit (utilisé seulement s'il n'a pas de modèle)
  modeles: { id: string; nom: string; stock: number }[];
};

/** Une sortie de stock : un modèle (ou un produit sans modèle) et la quantité TOTALE à sortir. */
export type SortieLivraison = {
  produitId: string;
  modeleId: string | null; // null : produit sans modèle
  libelle: string; // nom du catalogue (modèle ou produit)
  quantite: number;
  stock: number; // stock actuel (avant la livraison)
};

export type PreparationLivraison = {
  sorties: SortieLivraison[];
  aPreciser: { designation: string; raison: string }[]; // lignes qui bloquent la livraison
  horsCatalogue: string[]; // prestations (installation, transport…) : pas de sortie de stock
};

/**
 * Prépare la livraison à partir des lignes du devis.
 * Pour chaque ligne, on cherche son nom exact (sans tenir compte des majuscules) :
 * - un seul modèle, ou un seul produit sans modèle → sortie de stock ;
 * - plusieurs articles du même nom (dans des produits différents) → à préciser ;
 * - seulement le nom d'un produit qui a des modèles → à préciser (quel modèle ?) ;
 * - rien → hors catalogue (prestation).
 * Le même article sur plusieurs lignes : les quantités sont additionnées (une seule sortie).
 */
export function preparerLivraison(
  produits: ProduitLivraison[],
  lignes: { designation: string; quantite: number }[],
): PreparationLivraison {
  const sorties: SortieLivraison[] = [];
  const aPreciser: PreparationLivraison["aPreciser"] = [];
  const horsCatalogue: string[] = [];

  for (const ligne of lignes) {
    const nom = ligne.designation.trim().toLowerCase();

    // Tous les articles du stock qui portent ce nom
    const trouves: Omit<SortieLivraison, "quantite">[] = [];
    let produitAvecModeles = false;
    for (const p of produits) {
      for (const m of p.modeles) {
        if (m.nom.toLowerCase() === nom) trouves.push({ produitId: p.id, modeleId: m.id, libelle: m.nom, stock: m.stock });
      }
      if (p.nom.toLowerCase() === nom) {
        if (p.modeles.length === 0) trouves.push({ produitId: p.id, modeleId: null, libelle: p.nom, stock: p.stock });
        else produitAvecModeles = true;
      }
    }

    if (trouves.length > 1) {
      aPreciser.push({ designation: ligne.designation, raison: "ce nom existe dans plusieurs produits du catalogue" });
    } else if (trouves.length === 1) {
      const article = trouves[0];
      // Même article déjà vu sur une autre ligne : on additionne
      const deja = sorties.find((s) => s.produitId === article.produitId && s.modeleId === article.modeleId);
      if (deja) deja.quantite += ligne.quantite;
      else sorties.push({ ...article, quantite: ligne.quantite });
    } else if (produitAvecModeles) {
      aPreciser.push({ designation: ligne.designation, raison: "ce produit a plusieurs modèles : lequel livrer ?" });
    } else {
      horsCatalogue.push(ligne.designation);
    }
  }

  return { sorties, aPreciser, horsCatalogue };
}
