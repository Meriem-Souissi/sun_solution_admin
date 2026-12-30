"use server"; // toutes les fonctions de ce fichier s'exécutent SUR LE SERVEUR

/* ------------------------------------------------------------------
   Server Actions de la page Stock (réception fournisseur, correction d'inventaire).

   Mêmes étapes que src/actions/equipements.ts :
   1. vérifier que l'admin est connecté (adminDeLAction)
   2. revérifier les données reçues
   3. écrire dans la base (stock + mouvement, dans une transaction)
   4. revalidatePath()
   5. renvoyer le résultat au composant

   Règle : chaque changement de stock laisse un mouvement dans l'historique.
------------------------------------------------------------------ */

import { revalidatePath } from "next/cache";
import { SELECTION_MOUVEMENT, versMouvement } from "@/lib/donnees/stock";
import { prisma } from "@/lib/prisma";
import { adminDeLAction, SESSION_EXPIREE } from "@/lib/session";
import type { MouvementStock } from "@/types";

/** Réponse d'une action du stock : le mouvement créé (pour l'afficher tout de suite), ou une erreur. */
export type ResultatMouvement = { ok: true; mouvement: MouvementStock } | { ok: false; erreur: string };

/** Ce que la fenêtre « Réception fournisseur » envoie. */
export type DonneesReception = {
  produitId: string;
  modeleId?: string; // absent si le produit n'a pas de modèle
  quantite: number;
  fournisseur: string; // facultatif (texte vide accepté)
  bonLivraison: string; // facultatif (texte vide accepté)
};

// Limites de bon sens (évitent une faute de frappe énorme ou un texte sans fin)
const QUANTITE_MAX = 100_000;
const TEXTE_MAX = 100;

/** Vrai si la valeur est un texte d'au plus TEXTE_MAX caractères (vide accepté). */
function estTexteCourt(valeur: unknown) {
  return typeof valeur === "string" && valeur.trim().length <= TEXTE_MAX;
}

/** Réception fournisseur : ajoute des pièces au stock et crée le mouvement « reception ». */
export async function enregistrerReception(donnees: DonneesReception): Promise<ResultatMouvement> {
  // 1. Seul l'admin connecté peut modifier (sinon : message d'erreur, le formulaire garde la saisie)
  if (!(await adminDeLAction())) return SESSION_EXPIREE;

  // 2. Vérifier les données reçues
  if (
    typeof donnees !== "object" ||
    donnees === null ||
    typeof donnees.produitId !== "string" ||
    donnees.produitId === "" ||
    (donnees.modeleId !== undefined && typeof donnees.modeleId !== "string")
  ) {
    return { ok: false, erreur: "Données invalides." };
  }
  if (!Number.isInteger(donnees.quantite) || donnees.quantite < 1 || donnees.quantite > QUANTITE_MAX) {
    return { ok: false, erreur: `La quantité reçue doit être un nombre entier entre 1 et ${QUANTITE_MAX}.` };
  }
  if (!estTexteCourt(donnees.fournisseur) || !estTexteCourt(donnees.bonLivraison)) {
    return { ok: false, erreur: `Le fournisseur et le n° de bon de livraison font au plus ${TEXTE_MAX} caractères.` };
  }

  try {
    // 3. Transaction : le stock ET le mouvement, ou rien.
    //    Renvoie un message d'erreur (texte) ou le mouvement créé.
    const resultat = await prisma.$transaction(async (tx) => {
      // a. Le produit et ses modèles
      const produit = await tx.produit.findUnique({
        where: { id: donnees.produitId },
        select: { id: true, nom: true, modeles: { select: { id: true, nom: true } } },
      });
      if (!produit) return "Ce produit n'existe plus. Actualisez la page.";

      // b. Le modèle : obligatoire si le produit en a, interdit sinon, et il doit être à CE produit
      const aDesModeles = produit.modeles.length > 0;
      const modele = produit.modeles.find((m) => m.id === donnees.modeleId);
      if (aDesModeles && !donnees.modeleId) return "Choisissez le modèle reçu.";
      if (aDesModeles && !modele) return "Ce modèle ne correspond pas à ce produit. Actualisez la page.";
      if (!aDesModeles && donnees.modeleId) return "Ce produit n'a pas de modèle. Actualisez la page.";

      // c. Ajout au stock. « increment » : c'est PostgreSQL qui fait l'addition,
      //    donc deux réceptions au même moment ne s'écrasent pas.
      if (modele) {
        await tx.modele.update({ where: { id: modele.id }, data: { stock: { increment: donnees.quantite } } });
      } else {
        await tx.produit.update({ where: { id: produit.id }, data: { stock: { increment: donnees.quantite } } });
      }

      // d. Le mouvement dans l'historique (date = maintenant, par défaut dans le schéma)
      return tx.mouvementStock.create({
        data: {
          type: "reception",
          quantite: donnees.quantite,
          libelle: modele ? modele.nom : produit.nom, // nom AU MOMENT de la réception
          reference: donnees.bonLivraison.trim() || null, // texte vide → null
          motif: donnees.fournisseur.trim() || null,
          produitId: produit.id,
          modeleId: modele ? modele.id : null,
        },
        select: SELECTION_MOUVEMENT,
      });
    });

    if (typeof resultat === "string") {
      return { ok: false, erreur: resultat };
    }

    // 4. Toutes les pages qui montrent le stock seront relues dans la base
    // (tableau de bord et pastille « Stock » du menu compris) : « layout » = toutes les pages de l'admin
    revalidatePath("/", "layout");

    // 5. On renvoie le mouvement créé (au format de l'interface)
    return { ok: true, mouvement: versMouvement(resultat) };
  } catch (erreur) {
    console.error("enregistrerReception :", erreur);
    return { ok: false, erreur: "Enregistrement impossible. Réessayez dans un instant." };
  }
}

/** Ce que la fenêtre « Correction d'inventaire » envoie. */
export type DonneesCorrection = {
  produitId: string;
  modeleId?: string; // absent si le produit n'a pas de modèle
  ecart: number; // pièces ajoutées (+2) ou retirées (−2) : JAMAIS le nouveau stock (voir plus bas)
  motif: string; // obligatoire (ex. « Pièce endommagée : carton abîmé »)
};

const MOTIF_MAX = 200;

/**
 * Correction d'inventaire : ajoute ou retire des pièces et crée le mouvement « correction ».
 * On reçoit l'ÉCART et pas le nouveau stock : si une réception a eu lieu entre-temps
 * (autre onglet, autre admin), remplacer le stock par un chiffre calculé à l'écran l'effacerait.
 */
export async function enregistrerCorrection(donnees: DonneesCorrection): Promise<ResultatMouvement> {
  // 1. Seul l'admin connecté peut modifier (sinon : message d'erreur, le formulaire garde la saisie)
  if (!(await adminDeLAction())) return SESSION_EXPIREE;

  // 2. Vérifier les données reçues
  if (
    typeof donnees !== "object" ||
    donnees === null ||
    typeof donnees.produitId !== "string" ||
    donnees.produitId === "" ||
    (donnees.modeleId !== undefined && typeof donnees.modeleId !== "string")
  ) {
    return { ok: false, erreur: "Données invalides." };
  }
  if (!Number.isInteger(donnees.ecart) || donnees.ecart === 0 || Math.abs(donnees.ecart) > QUANTITE_MAX) {
    return { ok: false, erreur: `Le nombre de pièces doit être un nombre entier entre 1 et ${QUANTITE_MAX}.` };
  }
  if (typeof donnees.motif !== "string" || donnees.motif.trim() === "") {
    return { ok: false, erreur: "Choisissez un motif." };
  }
  if (donnees.motif.trim().length > MOTIF_MAX) {
    return { ok: false, erreur: `Le motif et sa précision font au plus ${MOTIF_MAX} caractères.` };
  }

  try {
    // 3. Transaction : le stock ET le mouvement, ou rien
    const resultat = await prisma.$transaction(async (tx) => {
      // a. Le produit et ses modèles (même contrôle que pour la réception)
      const produit = await tx.produit.findUnique({
        where: { id: donnees.produitId },
        select: { id: true, nom: true, stock: true, modeles: { select: { id: true, nom: true, stock: true } } },
      });
      if (!produit) return "Ce produit n'existe plus. Actualisez la page.";

      const aDesModeles = produit.modeles.length > 0;
      const modele = produit.modeles.find((m) => m.id === donnees.modeleId);
      if (aDesModeles && !donnees.modeleId) return "Choisissez le modèle à corriger.";
      if (aDesModeles && !modele) return "Ce modèle ne correspond pas à ce produit. Actualisez la page.";
      if (!aDesModeles && donnees.modeleId) return "Ce produit n'a pas de modèle. Actualisez la page.";

      // b. Modification du stock AVEC UNE CONDITION : « seulement s'il reste assez de pièces ».
      //    Pour retirer 2 pièces, il faut stock >= 2 ; pour en ajouter, stock >= 0 (toujours vrai).
      //    La vérification et la modification se font en UNE opération dans PostgreSQL :
      //    le stock ne peut donc jamais devenir négatif, même avec deux corrections au même moment.
      const minimumNecessaire = donnees.ecart < 0 ? -donnees.ecart : 0;
      const modification = { stock: { increment: donnees.ecart } }; // increment de −2 = retirer 2

      const { count } = modele
        ? await tx.modele.updateMany({ where: { id: modele.id, stock: { gte: minimumNecessaire } }, data: modification })
        : await tx.produit.updateMany({ where: { id: produit.id, stock: { gte: minimumNecessaire } }, data: modification });

      // count = nombre de lignes modifiées. 0 = la condition n'était pas remplie (pas assez de pièces)
      if (count === 0) {
        const stockActuel = modele ? modele.stock : produit.stock;
        return stockActuel === 0
          ? "Impossible : il n'y a aucune pièce en stock."
          : `Impossible : il n'y a que ${stockActuel} pièce${stockActuel > 1 ? "s" : ""} en stock.`;
      }

      // c. Le mouvement dans l'historique
      return tx.mouvementStock.create({
        data: {
          type: "correction",
          quantite: donnees.ecart, // +2 ou −2
          libelle: modele ? modele.nom : produit.nom,
          motif: donnees.motif.trim(),
          produitId: produit.id,
          modeleId: modele ? modele.id : null,
        },
        select: SELECTION_MOUVEMENT,
      });
    });

    if (typeof resultat === "string") {
      return { ok: false, erreur: resultat };
    }

    // 4. Toutes les pages qui montrent le stock seront relues dans la base
    // (tableau de bord et pastille « Stock » du menu compris) : « layout » = toutes les pages de l'admin
    revalidatePath("/", "layout");

    // 5. On renvoie le mouvement créé
    return { ok: true, mouvement: versMouvement(resultat) };
  } catch (erreur) {
    console.error("enregistrerCorrection :", erreur);
    return { ok: false, erreur: "Enregistrement impossible. Réessayez dans un instant." };
  }
}
