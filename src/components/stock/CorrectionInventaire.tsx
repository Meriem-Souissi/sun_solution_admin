"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import Icon from "@/components/ui/Icon";
import Modal from "@/components/ui/Modal";
import NumberInput from "@/components/ui/NumberInput";
import { cn } from "@/lib/cn";
import { lignesStock } from "@/lib/stock";
import type { Produit } from "@/types";

/*
  Fenêtre « Correction d'inventaire » de la page Stock.
  On choisit d'AJOUTER ou de RETIRER des pièces, puis la quantité et le motif.
  « Valider » renvoie la correction à la page Stock, qui l'enregistre dans la base (Server Action).
  La fenêtre reste ouverte (bouton grisé) jusqu'à la réponse du serveur.
*/

type Sens = "ajouter" | "retirer";

// Motifs proposés selon le sens (le motif est obligatoire pour garder une trace claire)
const MOTIFS: Record<Sens, string[]> = {
  ajouter: ["Pièces retrouvées", "Erreur de saisie", "Inventaire (écart constaté)", "Autre"],
  retirer: ["Pièce endommagée", "Perte ou vol", "Erreur de saisie", "Inventaire (écart constaté)", "Autre"],
};

// Ce que la fenêtre renvoie à la page Stock
export type Correction = {
  produitId: string;
  modeleId?: string; // identifiant du modèle dans la base (absent si le produit n'a pas de modèle)
  modele: string; // nom du modèle (ou du produit s'il n'a pas de modèle), pour le message
  ecart: number; // pièces ajoutées (+2) ou retirées (−2) ; le serveur calcule le nouveau stock
  motif: string; // motif choisi + précision éventuelle
};

export default function CorrectionInventaire({
  produits,
  onClose,
  onValider,
}: {
  produits: Produit[];
  onClose: () => void;
  onValider: (correction: Correction) => Promise<void>; // enregistre, puis ferme la fenêtre si tout va bien
}) {
  const [produitId, setProduitId] = useState("");
  const [modeleId, setModeleId] = useState(""); // "" = pas encore choisi
  const [sens, setSens] = useState<Sens | null>(null); // null = pas encore choisi
  const [quantite, setQuantite] = useState(0);
  const [motif, setMotif] = useState("");
  const [precision, setPrecision] = useState("");
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [envoiEnCours, setEnvoiEnCours] = useState(false); // true pendant l'enregistrement

  const produit = produits.find((p) => p.id === produitId);
  const aDesModeles = !!produit && produit.modeles.length > 0;
  const modele = produit?.modeles.find((m) => m.id === modeleId);
  // Sans modèle, la ligne de stock porte le nom du produit
  const nomLigne = aDesModeles ? (modele?.nom ?? "") : (produit?.nom ?? "");
  const stockActuel = produit ? lignesStock(produit).find((l) => l.nom === nomLigne)?.stock : undefined;

  // Écart signé : +quantité pour ajouter, −quantité pour retirer
  const ecart = sens === "retirer" ? -quantite : quantite;

  // On retire plus de pièces qu'il n'y en a : le stock deviendrait négatif
  const tropRetire = sens === "retirer" && stockActuel !== undefined && quantite > stockActuel;
  const messageTropRetire =
    stockActuel === 0
      ? "Impossible : il n'y a aucune pièce en stock."
      : `Impossible : il n'y a que ${stockActuel} pièce${(stockActuel ?? 0) > 1 ? "s" : ""} en stock.`;

  // Efface le message d'erreur d'un champ dès qu'on le corrige
  function effacerErreur(champ: string) {
    setErreurs({ ...erreurs, [champ]: "" });
  }

  // Changer de produit remet le modèle à zéro
  function choisirProduit(id: string) {
    setProduitId(id);
    setModeleId("");
    effacerErreur("produit");
  }

  // Changer de sens : on garde le motif seulement s'il existe aussi dans la nouvelle liste
  function choisirSens(nouveau: Sens) {
    setSens(nouveau);
    if (!MOTIFS[nouveau].includes(motif)) setMotif("");
    setErreurs({ ...erreurs, sens: "", quantite: "" });
  }

  async function valider() {
    const nouvellesErreurs: Record<string, string> = {};
    if (!produit) nouvellesErreurs.produit = "Choisissez un produit.";
    if (aDesModeles && !modeleId) nouvellesErreurs.modele = "Choisissez le modèle à corriger.";
    if (!sens) nouvellesErreurs.sens = "Choisissez Ajouter ou Retirer.";
    if (quantite <= 0) nouvellesErreurs.quantite = "Indiquez le nombre de pièces.";
    // Le stock ne peut pas devenir négatif
    else if (tropRetire) nouvellesErreurs.quantite = messageTropRetire;
    if (!motif) nouvellesErreurs.motif = "Choisissez un motif.";
    setErreurs(nouvellesErreurs);
    if (Object.keys(nouvellesErreurs).length > 0 || stockActuel === undefined) return;

    setEnvoiEnCours(true);
    await onValider({
      produitId,
      modeleId: aDesModeles ? modeleId : undefined,
      modele: nomLigne,
      ecart,
      // Ex. : « Pièce endommagée : carton abîmé »
      motif: precision.trim() ? `${motif} : ${precision.trim()}` : motif,
    });
    setEnvoiEnCours(false); // en cas d'erreur, la fenêtre reste ouverte : on réactive le bouton
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Correction d'inventaire"
      description="Ajoutez ou retirez des pièces quand le stock réel ne correspond pas à l'admin."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" icon="check" onClick={valider} disabled={envoiEnCours}>
            {envoiEnCours ? "Enregistrement…" : "Valider la correction"}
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
              value={modeleId}
              onChange={(e) => {
                setModeleId(e.target.value);
                effacerErreur("modele");
              }}
              placeholder="Choisir le modèle"
              options={produit.modeles.map((m) => ({ value: m.id ?? m.nom, label: `${m.nom} — ${m.stock} en stock` }))}
            />
          </Field>
        )}

        {/* ----- Ajouter ou retirer : deux gros boutons ----- */}
        <Field label="Type de correction" required error={erreurs.sens}>
          <div className="grid grid-cols-2 gap-3">
            <BoutonSens actif={sens === "ajouter"} couleur="vert" icone="plus" onClick={() => choisirSens("ajouter")}>
              Ajouter des pièces
            </BoutonSens>
            <BoutonSens actif={sens === "retirer"} couleur="rouge" icone="minus" onClick={() => choisirSens("retirer")}>
              Retirer des pièces
            </BoutonSens>
          </div>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          {/* Le message « trop retiré » s'affiche dès la saisie, sans attendre Valider */}
          <Field
            label="Quantité (pièces)"
            htmlFor="correction-quantite"
            required
            error={tropRetire ? messageTropRetire : erreurs.quantite}
          >
            <NumberInput
              id="correction-quantite"
              value={quantite}
              onChange={(n) => {
                setQuantite(n);
                effacerErreur("quantite");
              }}
              className="input-class"
            />
          </Field>
          {/* Le motif n'apparaît qu'après le choix Ajouter / Retirer (la liste dépend du sens) */}
          <Field label="Motif" htmlFor="correction-motif" required error={erreurs.motif}>
            <Select
              id="correction-motif"
              value={motif}
              onChange={(e) => {
                setMotif(e.target.value);
                effacerErreur("motif");
              }}
              disabled={!sens}
              placeholder={sens ? "Choisir un motif" : "Choisissez d'abord Ajouter ou Retirer"}
              options={(sens ? MOTIFS[sens] : []).map((m) => ({ value: m, label: m }))}
            />
          </Field>
        </div>

        {/* Aperçu : stock avant → après (rouge si on retire, vert si on ajoute) */}
        {/* Pas d'aperçu si le stock deviendrait négatif (le message rouge s'affiche à la place) */}
        {sens && quantite > 0 && stockActuel !== undefined && !tropRetire && !erreurs.quantite && (
          <p className="-mt-2 text-xs text-(--slate)">
            Stock : {stockActuel} → {stockActuel + ecart} pièce{stockActuel + ecart > 1 ? "s" : ""}{" "}
            <span className={cn("font-bold", ecart > 0 ? "text-(--success)" : "text-(--terracotta)")}>
              ({ecart > 0 ? `+${ecart}` : `−${Math.abs(ecart)}`})
            </span>
          </p>
        )}

        <Field label="Précision" htmlFor="correction-precision">
          <Input
            id="correction-precision"
            value={precision}
            onChange={(e) => setPrecision(e.target.value)}
            placeholder="Ex. : 2 modules retrouvés au fond du dépôt"
          />
        </Field>
      </div>
    </Modal>
  );
}

/* Bouton « Ajouter » ou « Retirer » : coloré quand il est choisi */
function BoutonSens({
  actif,
  couleur,
  icone,
  onClick,
  children,
}: {
  actif: boolean;
  couleur: "vert" | "rouge";
  icone: "plus" | "minus";
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={actif}
      className={cn(
        "flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold transition-colors",
        !actif && "border-(--line) text-(--slate) hover:bg-(--sage)",
        actif && couleur === "vert" && "border-(--success) bg-(--success)/10 text-(--success)",
        actif && couleur === "rouge" && "border-(--terracotta) bg-(--terracotta)/10 text-(--terracotta)",
      )}
    >
      <Icon name={icone} size={16} />
      {children}
    </button>
  );
}
