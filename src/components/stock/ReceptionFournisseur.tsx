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
  « Valider » renvoie ces informations à la page Stock, qui les enregistre dans la base (Server Action).
  La fenêtre reste ouverte (bouton grisé) jusqu'à la réponse du serveur.
*/

// Ce que la fenêtre renvoie à la page Stock
export type Reception = {
  produitId: string;
  modeleId?: string; // identifiant du modèle dans la base (absent si le produit n'a pas de modèle)
  modele: string; // nom du modèle (ou du produit s'il n'a pas de modèle), pour le message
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
  onValider: (reception: Reception) => Promise<void>; // enregistre, puis ferme la fenêtre si tout va bien
}) {
  const [produitId, setProduitId] = useState("");
  const [modeleId, setModeleId] = useState(""); // "" = pas encore choisi
  const [quantite, setQuantite] = useState(0);
  const [fournisseur, setFournisseur] = useState("");
  const [bonLivraison, setBonLivraison] = useState("");
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [envoiEnCours, setEnvoiEnCours] = useState(false); // true pendant l'enregistrement

  const produit = produits.find((p) => p.id === produitId);
  const aDesModeles = !!produit && produit.modeles.length > 0;
  const modele = produit?.modeles.find((m) => m.id === modeleId);
  // Sans modèle, la ligne de stock porte le nom du produit
  const nomLigne = aDesModeles ? (modele?.nom ?? "") : (produit?.nom ?? "");
  // Stock actuel de la ligne choisie (pour afficher « 0 → 20 pièces »)
  const stockActuel = produit ? lignesStock(produit).find((l) => l.nom === nomLigne)?.stock : undefined;

  // Efface le message d'erreur d'un champ dès qu'on le corrige
  function effacerErreur(champ: string) {
    setErreurs({ ...erreurs, [champ]: "" });
  }

  // Changer de produit remet le modèle à zéro (les modèles ne sont plus les mêmes)
  function choisirProduit(id: string) {
    setProduitId(id);
    setModeleId("");
    effacerErreur("produit");
  }

  async function valider() {
    const nouvellesErreurs: Record<string, string> = {};
    if (!produit) nouvellesErreurs.produit = "Choisissez un produit.";
    if (aDesModeles && !modeleId) nouvellesErreurs.modele = "Choisissez le modèle reçu.";
    if (quantite <= 0) nouvellesErreurs.quantite = "Indiquez la quantité reçue.";
    setErreurs(nouvellesErreurs);
    if (Object.keys(nouvellesErreurs).length > 0) return;

    setEnvoiEnCours(true);
    await onValider({
      produitId,
      modeleId: aDesModeles ? modeleId : undefined,
      modele: nomLigne,
      quantite,
      fournisseur: fournisseur.trim(),
      bonLivraison: bonLivraison.trim(),
    });
    setEnvoiEnCours(false); // en cas d'erreur, la fenêtre reste ouverte : on réactive le bouton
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
          <Button variant="primary" icon="check" onClick={valider} disabled={envoiEnCours}>
            {envoiEnCours ? "Enregistrement…" : "Valider la réception"}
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
              value={modeleId}
              onChange={(e) => {
                setModeleId(e.target.value);
                effacerErreur("modele");
              }}
              placeholder="Choisir le modèle reçu"
              options={produit.modeles.map((m) => ({ value: m.id ?? m.nom, label: `${m.nom} — ${m.stock} en stock` }))}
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
