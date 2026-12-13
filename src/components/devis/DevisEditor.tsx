"use client";

import Image from "next/image";
import { useState } from "react";
import { createPortal } from "react-dom";
import Button, { IconButton } from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import NumberInput from "@/components/ui/NumberInput";
import { useToast } from "@/components/ui/Toast";
import { formatDate, formatPrice } from "@/lib/format";
import { stockPourDesignation } from "@/lib/stock";
import { produits } from "@/mocks/equipements";
import { MAINTENANT } from "@/mocks/maintenant";
import { parametres } from "@/mocks/parametres";
import type { LigneDevis } from "@/types";

/*
  Préparation d'un devis : lignes (désignation, quantité, prix unitaire HT),
  calcul automatique des totaux, puis aperçu imprimable.
  Réutilisé pour les études (étape 3) et les devis du panier (étape 5).
  Interface uniquement : « Enregistrer » ne fait qu'afficher une notification.
*/

type Client = {
  nom: string;
  adresse: string;
  telephone: string;
  email: string;
};

// Suggestions proposées dans le champ « Désignation »
// (produits + chacun de leurs modèles, pour pouvoir chiffrer un modèle précis)
const SUGGESTIONS = [
  ...produits.flatMap((p) => [p.nom, ...p.modeles.map((m) => m.nom).filter((nom) => nom !== p.nom)]),
  "Structure aluminium + câblage",
  "Installation et mise en service",
  "Démarches administratives STEG",
];

let compteur = 0; // pour donner un identifiant unique aux nouvelles lignes

export default function DevisEditor({
  lignesInitiales,
  client,
  numero,
}: {
  lignesInitiales: LigneDevis[];
  client: Client;
  numero: string; // numéro affiché sur le devis
}) {
  const toast = useToast();
  const [lignes, setLignes] = useState(lignesInitiales);
  const [tauxTva, setTauxTva] = useState(parametres.devis.tauxTva); // TVA par défaut (Paramètres)
  const [apercuOuvert, setApercuOuvert] = useState(false);

  /* ---------- Calcul des totaux ---------- */
  const totalHT = lignes.reduce(
    (somme, l) => somme + l.quantite * l.prixUnitaire,
    0,
  );
  const montantTva = (totalHT * tauxTva) / 100;
  const totalTTC = totalHT + montantTva;

  /* ---------- Modification des lignes ---------- */
  function ajouterLigne() {
    compteur++;
    setLignes([
      ...lignes,
      {
        id: `nouvelle-${compteur}`,
        designation: "",
        quantite: 1,
        prixUnitaire: 0,
      },
    ]);
  }

  function supprimerLigne(id: string) {
    setLignes(lignes.filter((l) => l.id !== id));
  }

  // Met à jour un seul champ d'une ligne (ex. : la quantité)
  function modifierLigne(
    id: string,
    champ: keyof LigneDevis,
    valeur: string | number,
  ) {
    setLignes(lignes.map((l) => (l.id === id ? { ...l, [champ]: valeur } : l)));
  }

  return (
    <div>
      {/* Suggestions pour le champ « Désignation » */}
      <datalist id="suggestions-devis">
        {SUGGESTIONS.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>

      {lignes.length === 0 ? (
        <p className="rounded-xl border border-dashed border-(--line) bg-(--cream) px-4 py-6 text-center text-sm text-(--slate)">
          Aucune ligne pour le moment. Ajoutez les produits et prestations à
          chiffrer.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-(--line) text-left text-xs uppercase tracking-wide text-(--slate)">
                <th className="py-2 pr-2 font-semibold">Désignation</th>
                <th className="w-20 px-2 py-2 font-semibold">Qté</th>
                <th className="w-32 px-2 py-2 font-semibold">Prix unit. HT</th>
                <th className="w-32 px-2 py-2 text-right font-semibold">
                  Total HT
                </th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {lignes.map((l) => (
                <tr key={l.id} className="border-b border-(--line)">
                  <td className="py-2 pr-2">
                    <input
                      list="suggestions-devis"
                      value={l.designation}
                      onChange={(e) =>
                        modifierLigne(l.id, "designation", e.target.value)
                      }
                      placeholder="Produit ou prestation"
                      className="input-class py-2"
                    />
                    <InfoStock designation={l.designation} quantite={l.quantite} />
                  </td>
                  <td className="px-2 py-2">
                    {/* Quantité : nombre entier uniquement */}
                    <NumberInput
                      aria-label="Quantité"
                      value={l.quantite}
                      onChange={(n) => modifierLigne(l.id, "quantite", n)}
                      className="input-class py-2"
                    />
                  </td>
                  <td className="px-2 py-2">
                    {/* Prix : jusqu'à 3 décimales (millimes) */}
                    <NumberInput
                      aria-label="Prix unitaire HT"
                      value={l.prixUnitaire}
                      onChange={(n) => modifierLigne(l.id, "prixUnitaire", n)}
                      decimales={3}
                      placeholder="0,000"
                      className="input-class py-2"
                    />
                  </td>
                  <td className="px-2 py-2 text-right font-semibold whitespace-nowrap text-(--ink)">
                    {formatPrice(l.quantite * l.prixUnitaire)}
                  </td>
                  <td className="py-2 pl-1">
                    <IconButton
                      icon="trash"
                      label="Supprimer la ligne"
                      danger
                      onClick={() => supprimerLigne(l.id)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
        <Button
          variant="secondary"
          size="sm"
          icon="plus"
          onClick={ajouterLigne}
        >
          Ajouter une ligne
        </Button>

        {/* Totaux */}
        <div className="w-full space-y-1.5 text-sm md:w-72">
          <p className="flex justify-between text-(--slate)">
            <span>Total HT</span>
            <span className="font-semibold text-(--ink)">
              {formatPrice(totalHT)}
            </span>
          </p>
          <p className="flex items-center justify-between text-(--slate)">
            <span className="flex items-center gap-2">
              TVA
              {/* Taux de TVA : jusqu'à 2 décimales (ex. 7 ou 19) */}
              <NumberInput
                aria-label="Taux de TVA en %"
                value={tauxTva}
                onChange={setTauxTva}
                decimales={2}
                className="w-14 rounded-md border border-(--line) bg-(--cream) px-2 py-0.5 text-center text-(--ink) outline-none focus:border-(--forest)"
              />
              %
            </span>
            <span className="font-semibold text-(--ink)">
              {formatPrice(montantTva)}
            </span>
          </p>
          <p className="flex justify-between border-t border-(--line) pt-2 text-base font-bold text-(--forest)">
            <span>Total TTC</span>
            <span>{formatPrice(totalTTC)}</span>
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-(--line) pt-4">
        <Button
          variant="secondary"
          icon="eye"
          onClick={() => setApercuOuvert(true)}
          disabled={lignes.length === 0}
        >
          Aperçu du devis
        </Button>
        <Button
          variant="sun"
          icon="check"
          onClick={() => toast("Devis enregistré (démo)")}
        >
          Enregistrer le devis
        </Button>
      </div>

      {/* ----- Aperçu à l'écran ----- */}
      <Modal
        open={apercuOuvert}
        onClose={() => setApercuOuvert(false)}
        title="Aperçu du devis"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setApercuOuvert(false)}>
              Fermer
            </Button>
            <Button
              variant="primary"
              icon="download"
              onClick={() => window.print()}
            >
              Imprimer / PDF
            </Button>
          </>
        }
      >
        <DocumentDevis
          numero={numero}
          client={client}
          lignes={lignes}
          tauxTva={tauxTva}
        />
      </Modal>

      {/* ----- Copie pour l'impression -----
          Placée directement dans <body> (createPortal) : à l'impression,
          seule cette zone est imprimée (voir « Impression » dans globals.css). */}
      {apercuOuvert &&
        createPortal(
          <div className="zone-impression hidden p-8 print:block">
            <DocumentDevis
              numero={numero}
              client={client}
              lignes={lignes}
              tauxTva={tauxTva}
            />
          </div>,
          document.body,
        )}
    </div>
  );
}

/* Mise en page du devis (utilisée à l'écran et à l'impression). */
function DocumentDevis({
  numero,
  client,
  lignes,
  tauxTva,
}: {
  numero: string;
  client: Client;
  lignes: LigneDevis[];
  tauxTva: number;
}) {
  const totalHT = lignes.reduce(
    (somme, l) => somme + l.quantite * l.prixUnitaire,
    0,
  );
  const montantTva = (totalHT * tauxTva) / 100;

  return (
    <div className="text-sm text-(--ink)">
      {/* En-tête : société + numéro */}
      <div className="flex items-start justify-between gap-4 border-b-2 border-(--forest) pb-4">
        <div className="flex items-center gap-3">
          <Image
            src="/images/logo.png"
            alt="Sun Solution"
            width={56}
            height={56}
          />
          <div className="text-xs leading-relaxed text-(--slate)">
            <p className="text-sm font-bold text-(--forest)">SUN SOLUTION</p>
            <p>{parametres.entreprise.adresse}</p>
            <p>
              {parametres.entreprise.telephone} · {parametres.entreprise.email}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-lg font-bold text-(--forest)">DEVIS</p>
          <p className="text-xs text-(--slate)">N° {numero}</p>
          <p className="text-xs text-(--slate)">
            Date : {formatDate(MAINTENANT.toISOString())}
          </p>
        </div>
      </div>

      {/* Client */}
      <div className="my-5 rounded-xl bg-(--cream) p-4">
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-(--slate)">
          Client
        </p>
        <p className="font-semibold">{client.nom}</p>
        <p className="text-xs text-(--slate)">{client.adresse}</p>
        <p className="text-xs text-(--slate)">
          {client.telephone} · {client.email}
        </p>
      </div>

      {/* Lignes : sur petit écran, le tableau défile horizontalement dans l'aperçu */}
      <div className="overflow-x-auto print:overflow-visible">
        <table className="w-full min-w-[480px] text-xs print:min-w-0">
          <thead>
            <tr className="bg-(--forest) text-left text-(--cream)">
              <th className="px-3 py-2 font-semibold">Désignation</th>
              <th className="px-3 py-2 text-right font-semibold">Qté</th>
              <th className="px-3 py-2 text-right font-semibold">P.U. HT</th>
              <th className="px-3 py-2 text-right font-semibold">Total HT</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((l) => (
              <tr key={l.id} className="border-b border-(--line)">
                <td className="px-3 py-2">{l.designation || "—"}</td>
                <td className="px-3 py-2 text-right">{l.quantite}</td>
                <td className="px-3 py-2 text-right whitespace-nowrap">
                  {formatPrice(l.prixUnitaire)}
                </td>
                <td className="px-3 py-2 text-right whitespace-nowrap">
                  {formatPrice(l.quantite * l.prixUnitaire)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Totaux */}
      <div className="mt-4 ml-auto w-full max-w-64 space-y-1 text-xs">
        <p className="flex justify-between">
          <span>Total HT</span>
          <span>{formatPrice(totalHT)}</span>
        </p>
        <p className="flex justify-between">
          <span>TVA ({tauxTva} %)</span>
          <span>{formatPrice(montantTva)}</span>
        </p>
        <p className="flex justify-between border-t border-(--ink) pt-1 text-sm font-bold text-(--forest)">
          <span>Total TTC</span>
          <span>{formatPrice(totalHT + montantTva)}</span>
        </p>
      </div>

      <p className="mt-8 text-[11px] text-(--slate)">
        {/* Validité et texte réglés dans Paramètres > Devis */}
        Devis valable {parametres.devis.validiteJours} jours. {parametres.devis.texteBasDePage}
      </p>
    </div>
  );
}

/*
  Petite ligne sous la désignation : stock disponible pour ce produit/modèle.
  Rien n'est affiché pour une prestation (ex. « Installation »).
*/
function InfoStock({ designation, quantite }: { designation: string; quantite: number }) {
  const stock = stockPourDesignation(produits, designation);
  if (stock === null) return null;

  if (quantite > stock) {
    return (
      <p className="mt-1 text-xs font-semibold text-(--terracotta)">
        Stock insuffisant : {stock} disponible{stock > 1 ? "s" : ""}
      </p>
    );
  }
  return <p className="mt-1 text-xs text-(--slate)">Stock : {stock} disponible{stock > 1 ? "s" : ""}</p>;
}
