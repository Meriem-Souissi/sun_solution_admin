"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import Badge, { HighlightBadge } from "@/components/ui/Badge";
import Button, { IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import EmptyState from "@/components/ui/EmptyState";
import { SearchInput, Select, Switch } from "@/components/ui/Field";
import Icon from "@/components/ui/Icon";
import { ConfirmDialog } from "@/components/ui/Modal";
import PageHeader from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { correspond } from "@/lib/recherche";
import { ETAT_STOCK, etatProduit, stockTotal, type EtatStock } from "@/lib/stock";
import { CATEGORIES, MARQUES } from "@/mocks/equipements";
import type { Produit } from "@/types";

/*
  Catalogue des équipements (page /equipements du site).
  - Interrupteur « En ligne » : affiche ou masque le produit sur le site.
  - Suppression avec confirmation.
  Changements simulés : perdus au rechargement (pas de base de données).
*/

export default function EquipementsList({ produitsInitiaux }: { produitsInitiaux: Produit[] }) {
  const toast = useToast();
  const [produits, setProduits] = useState(produitsInitiaux);
  const [aSupprimer, setASupprimer] = useState<Produit | null>(null);

  // Filtres ("" = pas de filtre)
  const [recherche, setRecherche] = useState("");
  const [categorie, setCategorie] = useState("");
  const [marque, setMarque] = useState("");
  const [visibilite, setVisibilite] = useState("");
  const [filtreStock, setFiltreStock] = useState(""); // "ok", "faible" ou "rupture"

  /* ---------- Filtrage ---------- */
  const resultats = produits
    .filter((p) => {
      // Recherche : nom du produit, catégorie, marque (sans tenir compte des accents)
      if (!correspond([p.nom, p.categorie, p.marque], recherche)) return false;
      if (categorie && p.categorie !== categorie) return false;
      if (marque && p.marque !== marque) return false;
      if (visibilite && p.visibilite !== visibilite) return false;
      if (filtreStock && etatProduit(p) !== filtreStock) return false;
      return true;
    })
    .sort((a, b) => a.ordre - b.ordre); // même ordre que sur le site

  const nbEnLigne = produits.filter((p) => p.visibilite === "en_ligne").length;

  /* ---------- Actions ---------- */

  // Interrupteur : en ligne ↔ masqué
  function basculerVisibilite(produit: Produit, enLigne: boolean) {
    setProduits(produits.map((p) => (p.id === produit.id ? { ...p, visibilite: enLigne ? "en_ligne" : "masque" } : p)));
    toast(enLigne ? `« ${produit.nom} » est visible sur le site` : `« ${produit.nom} » est masqué sur le site`);
  }

  function supprimer(produit: Produit) {
    setProduits(produits.filter((p) => p.id !== produit.id));
    toast(`« ${produit.nom} » supprimé`);
  }

  /* ---------- Colonnes du tableau ---------- */
  const colonnes: Column<Produit>[] = [
    {
      key: "ordre",
      header: "N°",
      className: "w-px whitespace-nowrap",
      sortValue: (p) => p.ordre,
      render: (p) => <span className="text-xs font-semibold text-(--slate)">{p.ordre}</span>,
    },
    {
      key: "produit",
      header: "Produit",
      className: "min-w-64",
      sortValue: (p) => p.nom,
      render: (p) => (
        <Link href={`/equipements/${p.id}`} className="group flex items-center gap-3">
          <Image
            src={p.image}
            alt=""
            width={48}
            height={48}
            className="h-12 w-12 shrink-0 rounded-lg border border-(--line) object-cover"
          />
          <div className="min-w-0">
            <p className="font-semibold group-hover:text-(--forest)">{p.nom}</p>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-(--slate)">
              {p.marque}
              {/* « Top Vente » en dégradé orange (comme sur le site), les autres badges plus discrets */}
              {p.badge &&
                (p.badge.toLowerCase() === "top vente" ? (
                  <HighlightBadge>{p.badge}</HighlightBadge>
                ) : (
                  <Badge tone="forest">{p.badge}</Badge>
                ))}
            </div>
          </div>
        </Link>
      ),
    },
    {
      key: "categorie",
      header: "Catégorie",
      className: "whitespace-nowrap",
      hideOnMobile: true,
      sortValue: (p) => p.categorie,
      render: (p) => p.categorie,
    },
    {
      // Pastille = état le plus grave parmi les modèles (une rupture l'emporte)
      key: "stock",
      header: "Stock",
      className: "w-px whitespace-nowrap",
      sortValue: (p) => stockTotal(p),
      render: (p) => {
        const etat = ETAT_STOCK[etatProduit(p)];
        return (
          <div className="space-y-1">
            <Badge tone={etat.tone} dot>
              {etat.label}
            </Badge>
            <p className="text-xs text-(--slate)">
              {stockTotal(p)} pièces
              {p.modeles.length > 0 && ` · ${p.modeles.length} modèle${p.modeles.length > 1 ? "s" : ""}`}
            </p>
          </div>
        );
      },
    },
    {
      key: "visibilite",
      header: "En ligne",
      className: "w-px whitespace-nowrap",
      sortValue: (p) => p.visibilite,
      render: (p) => (
        <Switch checked={p.visibilite === "en_ligne"} onChange={(enLigne) => basculerVisibilite(p, enLigne)} />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      className: "w-px whitespace-nowrap",
      render: (p) => (
        <div className="flex justify-end gap-1.5">
          <Link
            href={`/equipements/${p.id}`}
            aria-label={`Modifier ${p.nom}`}
            title="Modifier"
            className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-full border border-(--line) bg-white text-(--forest) transition-colors hover:border-(--forest) hover:bg-(--forest) hover:text-(--cream)"
          >
            {/* Même apparence qu'un IconButton, mais c'est un lien */}
            <Icon name="edit" size={16} />
          </Link>
          <IconButton icon="trash" label={`Supprimer ${p.nom}`} danger onClick={() => setASupprimer(p)} />
        </div>
      ),
    },
  ];

  const filtresActifs = recherche || categorie || marque || visibilite || filtreStock;

  return (
    <>
      <PageHeader
        eyebrow="Contenu du site"
        title="Équipements"
        description={`Produits affichés sur la page « Équipements » du site — ${nbEnLigne} en ligne sur ${produits.length}.`}
        breadcrumb={[{ label: "Accueil", href: "/" }, { label: "Équipements" }]}
        actions={
          <>
            <Button href="/equipements/categories" variant="secondary" icon="layers">
              Catégories, marques & unités
            </Button>
            <Button href="/equipements/nouveau" variant="sun" icon="plus">
              Ajouter un produit
            </Button>
          </>
        }
      />

      <Card className="overflow-hidden">
        {/* ----- Filtres ----- */}
        <div className="grid gap-3 border-b border-(--line) p-4 md:grid-cols-2 xl:grid-cols-5">
          <SearchInput
            className="md:col-span-2 xl:col-span-5" // recherche sur toute la largeur
            placeholder="Nom du produit, catégorie, marque…"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
          />
          <Select
            aria-label="Catégorie"
            value={categorie}
            onChange={(e) => setCategorie(e.target.value)}
            placeholder="Toutes les catégories"
            options={CATEGORIES.map((c) => ({ value: c, label: c }))}
          />
          <Select
            aria-label="Marque"
            value={marque}
            onChange={(e) => setMarque(e.target.value)}
            placeholder="Toutes les marques"
            options={MARQUES.map((m) => ({ value: m, label: m }))}
          />
          <Select
            aria-label="Visibilité"
            value={visibilite}
            onChange={(e) => setVisibilite(e.target.value)}
            placeholder="En ligne et masqués"
            options={[
              { value: "en_ligne", label: "En ligne" },
              { value: "masque", label: "Masqués" },
            ]}
          />
          <Select
            aria-label="État du stock"
            value={filtreStock}
            onChange={(e) => setFiltreStock(e.target.value)}
            placeholder="Tous les stocks"
            options={(Object.keys(ETAT_STOCK) as EtatStock[]).map((e) => ({ value: e, label: ETAT_STOCK[e].label }))}
          />
        </div>

        <DataTable
          columns={colonnes}
          rows={resultats}
          rowKey={(p) => p.id}
          empty={
            <EmptyState
              icon="panel"
              title="Aucun produit trouvé"
              description={filtresActifs ? "Essayez une autre recherche ou d'autres filtres." : "Le catalogue est vide."}
              action={
                <Button href="/equipements/nouveau" variant="sun" icon="plus">
                  Ajouter un produit
                </Button>
              }
            />
          }
        />
      </Card>

      <ConfirmDialog
        open={aSupprimer !== null}
        onClose={() => setASupprimer(null)}
        onConfirm={() => aSupprimer && supprimer(aSupprimer)}
        title="Supprimer ce produit ?"
        message={`« ${aSupprimer?.nom ?? ""} » sera retiré du catalogue et de la page Équipements du site.`}
        confirmLabel="Supprimer"
        danger
      />
    </>
  );
}
