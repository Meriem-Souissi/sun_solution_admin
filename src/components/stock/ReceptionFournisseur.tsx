"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import Modal from "@/components/ui/Modal";
import NumberInput from "@/components/ui/NumberInput";
import { lignesStock } from "@/lib/stock";
import type { Produit } from "@/types";

/*
  Fenêtre « Réception fournisseur » de la page Stock.
  On choisit le produit, le modèle et la quantité reçue (+ fournisseur et bon de livraison facultatifs).
  « Valider » renvoie ces informations à la page Stock, qui met à jour le stock et l'historique.
*/

// Ce que la fenêtre renvoie à la page Stock
export type Reception = {
  produitId: string;
  modele: string; // nom du modèle (ou du produit s'il n'a pas de modèle)
  quantite: number;
  fournisseur: string;
  bonLivraison: string;
};

export default function ReceptionFournisseur({
  produits,
  onClose,
  onValider,
}: {
  produits: Produit[];
  onClose: () => void;
  onValider: (reception: Reception) => void;
}) {
  const [produitId, setProduitId] = useState("");
  const [modele, setModele] = useState("");
  const [quantite, setQuantite] = useState(0);
  const [fournisseur, setFournisseur] = useState("");
  const [bonLivraison, setBonLivraison] = useState("");
  const [erreurs, setErreurs] = useState<Record<string, string>>({});

  const produit = produits.find((p) => p.id === produitId);
  const aDesModeles = !!produit && produit.modeles.length > 0;
  // Sans modèle, la ligne de stock porte le nom du produit
  const nomLigne = aDesModeles ? modele : (produit?.nom ?? "");
  // Stock actuel de la ligne choisie (pour afficher « 0 → 20 pièces »)
  const stockActuel = produit ? lignesStock(produit).find((l) => l.nom === nomLigne)?.stock : undefined;

  // Efface le message d'erreur d'un champ dès qu'on le corrige
  function effacerErreur(champ: string) {
    setErreurs({ ...erreurs, [champ]: "" });
  }

  // Changer de produit remet le modèle à zéro (les modèles ne sont plus les mêmes)
  function choisirProduit(id: string) {
    setProduitId(id);
    setModele("");
    effacerErreur("produit");
  }

  function valider() {
    const nouvellesErreurs: Record<string, string> = {};
    if (!produit) nouvellesErreurs.produit = "Choisissez un produit.";
    if (aDesModeles && !modele) nouvellesErreurs.modele = "Choisissez le modèle reçu.";
    if (quantite <= 0) nouvellesErreurs.quantite = "Indiquez la quantité reçue.";
    setErreurs(nouvellesErreurs);
    if (Object.keys(nouvellesErreurs).length > 0) return;

    onValider({
      produitId,
      modele: nomLigne,
      quantite,
      fournisseur: fournisseur.trim(),
      bonLivraison: bonLivraison.trim(),
    });
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Réception fournisseur"
      description="Ajoute des pièces au stock et enregistre le mouvement dans l'historique."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" icon="check" onClick={valider}>
            Valider la réception
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Produit" htmlFor="reception-produit" required error={erreurs.produit}>
          <Select
            id="reception-produit"
            value={produitId}
            onChange={(e) => choisirProduit(e.target.value)}
            placeholder="Choisir un produit"
            options={produits.map((p) => ({ value: p.id, label: p.nom }))}
          />
        </Field>

        {/* Liste des modèles : seulement si le produit en a */}
        {aDesModeles && (
          <Field label="Modèle" htmlFor="reception-modele" required error={erreurs.modele}>
            <Select
              id="reception-modele"
              value={modele}
              onChange={(e) => {
                setModele(e.target.value);
                effacerErreur("modele");
              }}
              placeholder="Choisir le modèle reçu"
              options={produit.modeles.map((m) => ({ value: m.nom, label: `${m.nom} — ${m.stock} en stock` }))}
            />
          </Field>
        )}

        <Field
          label="Quantité reçue (pièces)"
          htmlFor="reception-quantite"
          required
          error={erreurs.quantite}
          // Aperçu du nouveau stock dès que la ligne est choisie
          hint={
            stockActuel !== undefined
              ? `Stock : ${stockActuel} → ${stockActuel + quantite} pièce${stockActuel + quantite > 1 ? "s" : ""}`
              : undefined
          }
        >
          <NumberInput
            id="reception-quantite"
            value={quantite}
            onChange={(n) => {
              setQuantite(n);
              effacerErreur("quantite");
            }}
            className="input-class"
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Fournisseur" htmlFor="reception-fournisseur">
            <Input
              id="reception-fournisseur"
              value={fournisseur}
              onChange={(e) => setFournisseur(e.target.value)}
              placeholder="Ex. : Huawei Tunisie"
            />
          </Field>
          <Field label="N° du bon de livraison" htmlFor="reception-bl">
            <Input
              id="reception-bl"
              value={bonLivraison}
              onChange={(e) => setBonLivraison(e.target.value)}
              placeholder="Ex. : BL-2026-125"
            />
          </Field>
        </div>
      </div>
    </Modal>
  );
}
