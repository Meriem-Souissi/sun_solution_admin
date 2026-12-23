"use client";

import Link from "next/link";
import { useState } from "react";
import Button from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import Icon from "@/components/ui/Icon";
import Modal from "@/components/ui/Modal";
import { cn } from "@/lib/cn";
import { infoStockDesignation } from "@/lib/stock";
import { MAINTENANT } from "@/mocks/maintenant";
import type { DevisPanier, MouvementStock, Produit } from "@/types";

/*
  Fenêtre affichée avant de marquer une commande comme « Livrée ».
  - Pour chaque produit du panier : quantité livrée et stock avant → après.
  - Si un modèle n'a pas assez de pièces, on ne peut pas confirmer (le stock ne peut pas devenir négatif).
  - Le n° du bon de livraison remis au client est obligatoire.
  - « Confirmer » renvoie les sorties de stock (un mouvement par modèle) et le bon de livraison à la page du devis.
*/

export default function LivraisonStock({
  demande,
  produits,
  onClose,
  onConfirmer,
}: {
  demande: DevisPanier;
  produits: Produit[];
  onClose: () => void;
  onConfirmer: (sorties: MouvementStock[], bonLivraison: string) => void;
}) {
  const [bonLivraison, setBonLivraison] = useState("");
  const [erreurBon, setErreurBon] = useState("");

  // Une ligne par produit du panier, avec son stock actuel (null si le produit n'est pas dans le catalogue)
  const lignes = demande.lignes.map((l) => {
    const info = infoStockDesignation(produits, l.produit);
    const stock = info?.type === "stock" ? info.stock : null;
    // Nom d'un produit qui a plusieurs modèles : on ne sait pas lequel sortir du stock
    const modeleAPreciser = info?.type === "choisir";
    // Produit du catalogue qui contient ce modèle (pour le lien vers sa fiche dans le mouvement)
    const produit = produits.find((p) => p.nom === l.produit || p.modeles.some((m) => m.nom === l.produit));
    return {
      modele: l.produit,
      quantite: l.quantite,
      stock,
      produitId: produit?.id ?? "",
      insuffisant: stock !== null && l.quantite > stock,
      modeleAPreciser,
    };
  });

  // Livraison bloquée : stock insuffisant, ou modèle à préciser
  const stockInsuffisant = lignes.some((l) => l.insuffisant);
  const modeleManquant = lignes.some((l) => l.modeleAPreciser);
  const bloque = stockInsuffisant || modeleManquant;

  function confirmer() {
    // Chaque livraison doit avoir son bon de livraison
    const bon = bonLivraison.trim();
    if (!bon) {
      setErreurBon("Saisissez le n° du bon de livraison.");
      return;
    }

    // Un mouvement « sortie » (quantité négative) par modèle connu du stock
    const sorties: MouvementStock[] = lignes
      .filter((l) => l.stock !== null)
      .map((l, i) => ({
        id: `sortie-${Date.now()}-${i}`,
        date: MAINTENANT.toISOString(), // date « du jour » de la démo (29/11), comme les autres données
        produitId: l.produitId,
        modele: l.modele,
        type: "sortie",
        quantite: -l.quantite,
        reference: demande.reference,
        motif: demande.nom,
        bonLivraison: bon,
      }));
    onConfirmer(sorties, bon);
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Marquer la commande comme livrée ?"
      description="Les produits livrés sortent du stock."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" icon="check" onClick={confirmer} disabled={bloque}>
            Confirmer la livraison
          </Button>
        </>
      }
    >
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-(--line) text-left text-xs uppercase tracking-wide text-(--slate)">
            <th className="py-2 pr-2 font-semibold">Modèle</th>
            <th className="px-2 py-2 text-right font-semibold">Qté</th>
            <th className="py-2 pl-2 text-right font-semibold">Stock</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((l) => (
            <tr
              key={l.modele}
              className={cn(
                "border-b border-(--line)",
                l.insuffisant && "bg-(--danger-bg)",
                l.modeleAPreciser && "bg-(--warning-bg)",
              )}
            >
              <td className="py-2.5 pr-2">
                <p className="font-medium text-(--ink)">{l.modele}</p>
                {l.insuffisant && (
                  <p className="text-xs font-semibold text-(--terracotta)">
                    Stock insuffisant : il manque {l.quantite - (l.stock ?? 0)} pièce{l.quantite - (l.stock ?? 0) > 1 ? "s" : ""}
                  </p>
                )}
              </td>
              <td className="px-2 py-2.5 text-right">{l.quantite}</td>
              <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                {l.modeleAPreciser ? (
                  <span className="text-xs font-semibold text-(--gold-deep)">Modèle à préciser</span>
                ) : l.stock === null ? (
                  <span className="text-xs text-(--slate)">hors catalogue</span>
                ) : (
                  // Stock avant → après la livraison (en rouge s'il deviendrait négatif)
                  <span className={cn(l.insuffisant ? "font-semibold text-(--terracotta)" : "text-(--ink)")}>
                    {l.stock} → <strong>{String(l.stock - l.quantite).replace("-", "−")}</strong>
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* N° du bon de livraison remis au client (obligatoire) */}
      {!bloque && (
        <Field
          label="N° du bon de livraison"
          htmlFor="bon-livraison"
          required
          error={erreurBon}
          hint="Le numéro inscrit sur le bon remis au client. Il apparaîtra dans l'historique du stock."
          className="mt-4"
        >
          <Input
            id="bon-livraison"
            value={bonLivraison}
            onChange={(e) => {
              setBonLivraison(e.target.value);
              setErreurBon("");
            }}
            invalid={!!erreurBon}
            placeholder="Ex. : BL-2026-0005"
          />
        </Field>
      )}

      {/* Modèle à préciser : on explique quoi faire */}
      {modeleManquant && (
        <div className="mt-4 flex gap-2 rounded-xl bg-(--warning-bg) p-3 text-sm text-(--gold-deep)">
          <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
          <p>
            Livraison impossible : un produit du panier n&apos;a pas de modèle précis (puissance), on ne sait donc
            pas quelles pièces sortir du stock. Vérifiez le modèle exact avec le client.
          </p>
        </div>
      )}

      {/* Stock insuffisant : on explique quoi faire */}
      {stockInsuffisant && (
        <div className="mt-4 flex gap-2 rounded-xl bg-(--danger-bg) p-3 text-sm text-(--terracotta)">
          <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
          <p>
            Livraison impossible : le stock ne peut pas devenir négatif. Enregistrez d&apos;abord une réception
            fournisseur dans la{" "}
            <Link href="/stock" className="font-semibold underline">
              page Stock
            </Link>
            .
          </p>
        </div>
      )}
    </Modal>
  );
}
