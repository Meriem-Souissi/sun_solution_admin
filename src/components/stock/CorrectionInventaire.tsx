"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import Modal from "@/components/ui/Modal";
import NumberInput from "@/components/ui/NumberInput";
import { cn } from "@/lib/cn";
import { lignesStock } from "@/lib/stock";
import type { Produit } from "@/types";

/*
  Fenêtre « Correction d'inventaire » de la page Stock.
  On saisit le stock RÉELLEMENT compté au dépôt : l'écart avec le stock actuel est calculé automatiquement.
  « Valider » renvoie la correction à la page Stock, qui remplace le stock et ajoute le mouvement.
*/

// Motifs proposés (le motif est obligatoire pour garder une trace claire)
const MOTIFS = ["Inventaire (écart constaté)", "Pièce endommagée", "Perte ou vol", "Erreur de saisie", "Autre"];

// Ce que la fenêtre renvoie à la page Stock
export type Correction = {
  produitId: string;
  modele: string; // nom du modèle (ou du produit s'il n'a pas de modèle)
  nouveauStock: number; // stock compté
  ecart: number; // nouveauStock − stock actuel (ex. −2 ou +2)
  motif: string; // motif choisi + précision éventuelle
};

export default function CorrectionInventaire({
  produits,
  onClose,
  onValider,
}: {
  produits: Produit[];
  onClose: () => void;
  onValider: (correction: Correction) => void;
}) {
  const [produitId, setProduitId] = useState("");
  const [modele, setModele] = useState("");
  // null = pas encore saisi (0 est un vrai stock compté possible)
  const [stockCompte, setStockCompte] = useState<number | null>(null);
  const [motif, setMotif] = useState("");
  const [precision, setPrecision] = useState("");
  const [erreurs, setErreurs] = useState<Record<string, string>>({});

  const produit = produits.find((p) => p.id === produitId);
  const aDesModeles = !!produit && produit.modeles.length > 0;
  // Sans modèle, la ligne de stock porte le nom du produit
  const nomLigne = aDesModeles ? modele : (produit?.nom ?? "");
  const stockActuel = produit ? lignesStock(produit).find((l) => l.nom === nomLigne)?.stock : undefined;

  // Écart entre le stock compté et le stock actuel (null tant qu'on ne peut pas le calculer)
  const ecart = stockActuel !== undefined && stockCompte !== null ? stockCompte - stockActuel : null;

  // Efface le message d'erreur d'un champ dès qu'on le corrige
  function effacerErreur(champ: string) {
    setErreurs({ ...erreurs, [champ]: "" });
  }

  // Changer de produit remet le modèle à zéro
  function choisirProduit(id: string) {
    setProduitId(id);
    setModele("");
    effacerErreur("produit");
  }

  function valider() {
    const nouvellesErreurs: Record<string, string> = {};
    if (!produit) nouvellesErreurs.produit = "Choisissez un produit.";
    if (aDesModeles && !modele) nouvellesErreurs.modele = "Choisissez le modèle compté.";
    if (stockCompte === null) nouvellesErreurs.stock = "Indiquez le stock compté.";
    else if (ecart === 0) nouvellesErreurs.stock = "Aucun écart : rien à corriger.";
    if (!motif) nouvellesErreurs.motif = "Choisissez un motif.";
    setErreurs(nouvellesErreurs);
    if (Object.keys(nouvellesErreurs).length > 0 || stockCompte === null || ecart === null) return;

    onValider({
      produitId,
      modele: nomLigne,
      nouveauStock: stockCompte,
      ecart,
      // Ex. : « Pièce endommagée : carton abîmé à la livraison »
      motif: precision.trim() ? `${motif} : ${precision.trim()}` : motif,
    });
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Correction d'inventaire"
      description="Saisissez le stock réellement compté au dépôt : l'écart est calculé automatiquement."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" icon="check" onClick={valider}>
            Valider la correction
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Produit" htmlFor="correction-produit" required error={erreurs.produit}>
          <Select
            id="correction-produit"
            value={produitId}
            onChange={(e) => choisirProduit(e.target.value)}
            placeholder="Choisir un produit"
            options={produits.map((p) => ({ value: p.id, label: p.nom }))}
          />
        </Field>

        {/* Liste des modèles : seulement si le produit en a */}
        {aDesModeles && (
          <Field label="Modèle" htmlFor="correction-modele" required error={erreurs.modele}>
            <Select
              id="correction-modele"
              value={modele}
              onChange={(e) => {
                setModele(e.target.value);
                effacerErreur("modele");
              }}
              placeholder="Choisir le modèle compté"
              options={produit.modeles.map((m) => ({ value: m.nom, label: `${m.nom} — ${m.stock} en stock` }))}
            />
          </Field>
        )}

        <Field label="Stock compté (pièces)" htmlFor="correction-stock" required error={erreurs.stock}>
          <NumberInput
            id="correction-stock"
            value={stockCompte ?? 0}
            onChange={(n) => {
              setStockCompte(n);
              effacerErreur("stock");
            }}
            className="input-class"
          />
        </Field>

        {/* Écart : rouge s'il manque des pièces, vert s'il y en a en plus */}
        {ecart !== null && stockActuel !== undefined && !erreurs.stock && (
          <p className="-mt-2 text-xs text-(--slate)">
            Stock : {stockActuel} → {stockCompte} pièce{(stockCompte ?? 0) > 1 ? "s" : ""}{" "}
            {ecart === 0 ? (
              <span className="font-semibold">(aucun écart)</span>
            ) : (
              <span className={cn("font-bold", ecart > 0 ? "text-(--success)" : "text-(--terracotta)")}>
                ({ecart > 0 ? `+${ecart}` : `−${Math.abs(ecart)}`})
              </span>
            )}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Motif" htmlFor="correction-motif" required error={erreurs.motif}>
            <Select
              id="correction-motif"
              value={motif}
              onChange={(e) => {
                setMotif(e.target.value);
                effacerErreur("motif");
              }}
              placeholder="Choisir un motif"
              options={MOTIFS.map((m) => ({ value: m, label: m }))}
            />
          </Field>
          <Field label="Précision" htmlFor="correction-precision">
            <Input
              id="correction-precision"
              value={precision}
              onChange={(e) => setPrecision(e.target.value)}
              placeholder="Ex. : carton abîmé"
            />
          </Field>
        </div>
      </div>
    </Modal>
  );
}
