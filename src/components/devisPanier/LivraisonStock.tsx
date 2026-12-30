"use client";

import Link from "next/link";
import { useState } from "react";
import { livrerCommande } from "@/actions/devisPanier";
import type { ResultatAction } from "@/actions/equipements";
import Button from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import Icon from "@/components/ui/Icon";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { BON_LIVRAISON_MAX, preparerLivraison } from "@/lib/stock";
import type { DevisPanierDetail, ProduitDevis } from "@/types";

/*
  Fenêtre affichée avant de marquer une commande comme « Livrée ».
  - Ce qui sort du stock : les lignes du DEVIS confirmé (ce que le client a accepté),
    avec la même règle que le serveur (preparerLivraison, src/lib/stock.ts).
  - Pour chaque article : quantité livrée et stock avant → après.
  - Livraison bloquée si un modèle est à préciser ou si le stock est insuffisant.
  - Le n° du bon de livraison est obligatoire.
  - « Confirmer » appelle le serveur (livrerCommande), qui revérifie tout et enregistre tout ou rien.
*/

export default function LivraisonStock({
  demande,
  produits,
  onClose,
}: {
  demande: DevisPanierDetail;
  produits: ProduitDevis[]; // catalogue avec le stock lu dans la base
  onClose: () => void;
}) {
  const toast = useToast();
  const [bonLivraison, setBonLivraison] = useState("");
  const [erreurBon, setErreurBon] = useState("");
  const [enCours, setEnCours] = useState(false); // envoi en cours : boutons grisés

  // Lignes du devis → sorties de stock, lignes à préciser, prestations hors catalogue
  const { sorties, aPreciser, horsCatalogue } = preparerLivraison(produits, demande.devis);

  // Livraison bloquée : modèle à préciser, stock insuffisant, ou rien à sortir du stock
  const stockInsuffisant = sorties.some((s) => s.quantite > s.stock);
  const bloque = aPreciser.length > 0 || stockInsuffisant || sorties.length === 0;

  async function confirmer() {
    // Chaque livraison doit avoir son bon de livraison (même règle que le serveur)
    const bon = bonLivraison.trim();
    if (!bon) {
      setErreurBon("Saisissez le n° du bon de livraison.");
      return;
    }
    if (bon.length > BON_LIVRAISON_MAX) {
      setErreurBon(`${BON_LIVRAISON_MAX} caractères au maximum.`);
      return;
    }
    const version = demande.devisEnregistre?.dateModification;
    if (!version) return; // impossible pour une commande confirmée (le devis est obligatoire)

    setEnCours(true);
    let resultat: ResultatAction;
    try {
      // On envoie la version du devis VUE : le serveur refuse si le devis a changé entre-temps
      resultat = await livrerCommande(demande.id, version, bon);
    } catch {
      resultat = { ok: false, erreur: "Le serveur ne répond pas. Vérifiez votre connexion." };
    }
    setEnCours(false);

    // Échec : la fenêtre reste ouverte, avec le bon saisi (rien n'a été retiré du stock)
    if (!resultat.ok) {
      toast(resultat.erreur, "error");
      return;
    }
    const n = sorties.length;
    toast(`Commande livrée : ${n} sortie${n > 1 ? "s" : ""} de stock enregistrée${n > 1 ? "s" : ""}`);
    onClose(); // la fiche est relue par le serveur : statut « Livrée » et carte « Livraison »
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Marquer la commande comme livrée ?"
      description="Les produits du devis confirmé sortent du stock. Cette opération est définitive."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={enCours}>
            Annuler
          </Button>
          <Button variant="primary" icon="check" onClick={confirmer} disabled={bloque || enCours}>
            {enCours ? "Enregistrement…" : "Confirmer la livraison"}
          </Button>
        </>
      }
    >
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-(--line) text-left text-xs uppercase tracking-wide text-(--slate)">
            <th className="py-2 pr-2 font-semibold">Article</th>
            <th className="px-2 py-2 text-right font-semibold">Qté</th>
            <th className="py-2 pl-2 text-right font-semibold">Stock</th>
          </tr>
        </thead>
        <tbody>
          {/* Articles qui sortent du stock (quantités additionnées si l'article est sur plusieurs lignes) */}
          {sorties.map((s) => {
            const insuffisant = s.quantite > s.stock;
            return (
              <tr key={s.modeleId ?? s.produitId} className={cn("border-b border-(--line)", insuffisant && "bg-(--danger-bg)")}>
                <td className="py-2.5 pr-2">
                  <p className="font-medium text-(--ink)">{s.libelle}</p>
                  {insuffisant && (
                    <p className="text-xs font-semibold text-(--terracotta)">
                      Stock insuffisant : il manque {s.quantite - s.stock} pièce{s.quantite - s.stock > 1 ? "s" : ""}
                    </p>
                  )}
                </td>
                <td className="px-2 py-2.5 text-right">{s.quantite}</td>
                <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                  {/* Stock avant → après la livraison (en rouge s'il deviendrait négatif) */}
                  <span className={cn(insuffisant ? "font-semibold text-(--terracotta)" : "text-(--ink)")}>
                    {s.stock} → <strong>{String(s.stock - s.quantite).replace("-", "−")}</strong>
                  </span>
                </td>
              </tr>
            );
          })}

          {/* Lignes qui bloquent : on ne sait pas quel article sortir */}
          {aPreciser.map((l) => (
            <tr key={`preciser-${l.designation}`} className="border-b border-(--line) bg-(--warning-bg)">
              <td className="py-2.5 pr-2">
                <p className="font-medium text-(--ink)">{l.designation}</p>
                <p className="text-xs text-(--gold-deep)">{l.raison}</p>
              </td>
              <td />
              <td className="py-2.5 pl-2 text-right text-xs font-semibold whitespace-nowrap text-(--gold-deep)">
                Modèle à préciser
              </td>
            </tr>
          ))}

          {/* Prestations (installation, transport…) : rien ne sort du stock */}
          {horsCatalogue.map((designation) => (
            <tr key={`hors-${designation}`} className="border-b border-(--line)">
              <td className="py-2.5 pr-2 text-(--slate)">{designation}</td>
              <td />
              <td className="py-2.5 pl-2 text-right text-xs whitespace-nowrap text-(--slate)">hors catalogue</td>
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
            maxLength={BON_LIVRAISON_MAX}
            placeholder="Ex. : BL-2026-0005"
          />
        </Field>
      )}

      {/* Modèle à préciser : on explique quoi faire */}
      {aPreciser.length > 0 && (
        <div className="mt-4 flex gap-2 rounded-xl bg-(--warning-bg) p-3 text-sm text-(--gold-deep)">
          <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
          <p>
            Livraison impossible : on ne sait pas quelles pièces sortir du stock. Revenez à l&apos;étape « Devis
            envoyé », écrivez le nom exact du modèle dans le devis, enregistrez-le, puis confirmez à nouveau la
            commande.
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

      {/* Aucun article du catalogue dans le devis */}
      {sorties.length === 0 && aPreciser.length === 0 && (
        <div className="mt-4 flex gap-2 rounded-xl bg-(--warning-bg) p-3 text-sm text-(--gold-deep)">
          <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
          <p>Aucune ligne du devis ne correspond à un produit du catalogue : rien ne sortirait du stock.</p>
        </div>
      )}
    </Modal>
  );
}
