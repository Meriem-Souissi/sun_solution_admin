"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { StatusBadge } from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import EmptyState from "@/components/ui/EmptyState";
import { SearchInput } from "@/components/ui/Field";
import PageHeader from "@/components/ui/PageHeader";
import { cn } from "@/lib/cn";
import { telechargerCSV } from "@/lib/csv";
import { formatDate } from "@/lib/format";
import { DEVIS_PANIER_STATUTS } from "@/lib/statuts";
import type { DevisPanier, DevisPanierStatut } from "@/types";

/* Liste des demandes de devis envoyées depuis le panier du site. */

// Onglets : "toutes" + un onglet par statut
const ONGLETS: { id: "toutes" | DevisPanierStatut; label: string }[] = [
  { id: "toutes", label: "Toutes" },
  { id: "nouvelle", label: "Nouvelles" },
  { id: "devis_envoye", label: "Devis envoyés" },
  { id: "confirmee", label: "Confirmées" },
  { id: "livree", label: "Livrées" },
  { id: "annulee", label: "Annulées" },
];

// Nombre total d'articles d'une demande (somme des quantités)
function nombreArticles(d: DevisPanier) {
  return d.lignes.reduce((somme, l) => somme + l.quantite, 0);
}

// Résumé des produits : « 8 × JONSOL 550 Wc, 1 × Huawei SUN2000 »
function resumeProduits(d: DevisPanier) {
  return d.lignes.map((l) => `${l.quantite} × ${l.produit}`).join(", ");
}

export default function DevisPanierList({
  demandes,
}: {
  demandes: DevisPanier[];
}) {
  const router = useRouter();
  const [onglet, setOnglet] = useState<"toutes" | DevisPanierStatut>("toutes");
  const [recherche, setRecherche] = useState("");

  /* ---------- Filtrage : onglet + recherche ---------- */
  const texte = recherche.trim().toLowerCase();

  const resultats = demandes.filter((d) => {
    if (onglet !== "toutes" && d.statut !== onglet) return false;
    if (texte) {
      // Recherche dans le client, la référence et les noms de produits
      const contenu = [
        d.reference,
        d.nom,
        d.email,
        d.telephone,
        d.adresse,
        resumeProduits(d),
      ]
        .join(" ")
        .toLowerCase();
      if (!contenu.includes(texte)) return false;
    }
    return true;
  });

  function exporter() {
    telechargerCSV(
      "devis-panier.csv",
      [
        "Référence",
        "Date",
        "Nom",
        "Téléphone",
        "E-mail",
        "Adresse",
        "Produits",
        "Statut",
      ],
      resultats.map((d) => [
        d.reference,
        formatDate(d.dateCreation),
        d.nom,
        d.telephone,
        d.email,
        d.adresse,
        resumeProduits(d),
        DEVIS_PANIER_STATUTS[d.statut].label,
      ]),
    );
  }

  /* ---------- Colonnes du tableau ---------- */
  const colonnes: Column<DevisPanier>[] = [
    {
      key: "reference",
      header: "Référence",
      className: "w-px whitespace-nowrap",
      sortValue: (d) => d.reference,
      render: (d) => (
        <div>
          <p className="font-mono text-xs font-semibold text-(--forest)">
            {d.reference}
          </p>
          <p className="text-xs text-(--slate)">{formatDate(d.dateCreation)}</p>
        </div>
      ),
    },
    {
      key: "client",
      header: "Client",
      className: "min-w-44",
      sortValue: (d) => d.nom,
      render: (d) => (
        <div>
          <p className="font-semibold">{d.nom}</p>
          <p className="text-xs text-(--slate)">{d.adresse}</p>
        </div>
      ),
    },
    {
      key: "produits",
      header: "Produits demandés",
      className: "min-w-56",
      sortValue: (d) => nombreArticles(d),
      render: (d) => (
        <div>
          <p className="line-clamp-1 text-sm">{resumeProduits(d)}</p>
          <p className="text-xs text-(--slate)">
            {nombreArticles(d)} article{nombreArticles(d) > 1 ? "s" : ""} ·{" "}
            {d.lignes.length} produit
            {d.lignes.length > 1 ? "s" : ""}
          </p>
        </div>
      ),
    },
    {
      key: "statut",
      header: "Statut",
      className: "w-px whitespace-nowrap",
      sortValue: (d) => d.statut,
      render: (d) => <StatusBadge statut={DEVIS_PANIER_STATUTS[d.statut]} />,
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Demandes clients"
        title="Devis (panier)"
        description="Demandes de devis envoyées depuis le panier du site. Les prix sont fixés ici, dans le devis."
        breadcrumb={[
          { label: "Accueil", href: "/" },
          { label: "Devis (panier)" },
        ]}
        actions={
          <Button
            variant="secondary"
            icon="download"
            onClick={exporter}
            disabled={resultats.length === 0}
          >
            Exporter (CSV)
          </Button>
        }
      />

      <Card className="overflow-hidden">
        {/* ----- Onglets + recherche ----- */}
        <div className="flex flex-col gap-3 border-b border-(--line) p-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="no-scrollbar flex gap-1 overflow-x-auto">
            {ONGLETS.map((o) => {
              const nombre =
                o.id === "toutes"
                  ? demandes.length
                  : demandes.filter((d) => d.statut === o.id).length;
              const actif = o.id === onglet;
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setOnglet(o.id)}
                  className={cn(
                    "flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors cursor-pointer",
                    actif
                      ? "bg-(--forest) text-(--cream)"
                      : "text-(--slate) hover:bg-(--sage) hover:text-(--forest)",
                  )}
                >
                  {o.label}
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-xs",
                      actif ? "bg-white/20" : "bg-(--cream-2)",
                    )}
                  >
                    {nombre}
                  </span>
                </button>
              );
            })}
          </div>
          <SearchInput
            className="xl:w-72"
            placeholder="Client, référence, produit…"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
          />
        </div>

        {/* ----- Tableau ----- */}
        <DataTable
          columns={colonnes}
          rows={resultats}
          rowKey={(d) => d.id}
          onRowClick={(d) => router.push(`/devis-panier/${d.id}`)}
          empty={
            <EmptyState
              icon="cart"
              title="Aucune demande ici"
              description={
                texte
                  ? "Aucune demande ne correspond à votre recherche."
                  : "Aucune demande avec ce statut."
              }
            />
          }
        />
      </Card>
    </>
  );
}
