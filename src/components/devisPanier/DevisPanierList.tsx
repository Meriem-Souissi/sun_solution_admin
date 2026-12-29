"use client";

import Link from "next/link";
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
import { correspond } from "@/lib/recherche";
import { DEVIS_PANIER_STATUTS } from "@/lib/statuts";
import { mouvementsStock } from "@/mocks/mouvementsStock";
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

// N° du bon de livraison d'une commande livrée (enregistré sur ses sorties de stock), ou "" s'il n'y en a pas
function bonLivraison(d: DevisPanier) {
  if (d.statut !== "livree") return "";
  const sortie = mouvementsStock.find((m) => m.type === "sortie" && m.reference === d.reference && m.bonLivraison);
  return sortie?.bonLivraison ?? "";
}

// Statut + (pour une commande livrée) n° du bon de livraison juste en dessous
function StatutEtBon({ d }: { d: DevisPanier }) {
  const bon = bonLivraison(d);
  return (
    <div className="flex flex-col items-end gap-1 md:items-start">
      <StatusBadge statut={DEVIS_PANIER_STATUTS[d.statut]} />
      {bon && <span className="font-mono text-[11px] text-(--slate)">BL : {bon}</span>}
    </div>
  );
}

export default function DevisPanierList({
  demandes,
}: {
  demandes: DevisPanier[];
}) {
  const router = useRouter();
  const [onglet, setOnglet] = useState<"toutes" | DevisPanierStatut>("toutes");
  const [recherche, setRecherche] = useState("");
  // Sur téléphone : nombre de cartes affichées (10 de plus à chaque « Afficher plus »)
  const [nbCartes, setNbCartes] = useState(10);

  /* ---------- Filtrage : onglet + recherche ---------- */
  const resultats = demandes.filter((d) => {
    if (onglet !== "toutes" && d.statut !== onglet) return false;
    // Recherche : nom, téléphone, e-mail, n° du bon de livraison (sans tenir compte des accents)
    return correspond([d.nom, d.telephone, d.email, bonLivraison(d)], recherche);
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
        "Bon de livraison",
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
        bonLivraison(d),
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
      // Tri dans l'ordre du suivi (Nouvelle → Devis envoyé → Confirmée → Livrée → Annulée),
      // grâce à la position du statut dans DEVIS_PANIER_STATUTS
      sortValue: (d) => Object.keys(DEVIS_PANIER_STATUTS).indexOf(d.statut),
      render: (d) => <StatutEtBon d={d} />,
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
        {/* Grand écran : onglets à gauche (ils passent à la ligne si besoin, jamais sous la recherche) */}
        <div className="flex flex-col gap-3 border-b border-(--line) p-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="no-scrollbar flex min-w-0 gap-1 overflow-x-auto xl:flex-1 xl:flex-wrap xl:overflow-visible">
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
                    // min-w-38 + justify-center : tous les onglets ont la même largeur (celle du plus long : « Devis envoyés »)
                    "flex min-w-38 shrink-0 items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors cursor-pointer",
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
            className="xl:w-64 xl:shrink-0" // largeur fixe : la recherche ne rétrécit pas
            placeholder="Nom, téléphone, e-mail, bon de livraison…"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
          />
        </div>

        {resultats.length === 0 ? (
          <EmptyState
            icon="cart"
            title="Aucune demande ici"
            description={
              recherche.trim()
                ? "Aucune demande ne correspond à votre recherche."
                : "Aucune demande avec ce statut."
            }
          />
        ) : (
          <>
            {/* Téléphone et petite tablette (sous 960 px) : une carte par demande, sans barre horizontale */}
            <ul className="divide-y divide-(--line) md:hidden">
              {resultats.slice(0, nbCartes).map((d) => (
                <li key={d.id}>
                  <Link href={`/devis-panier/${d.id}`} className="block space-y-1.5 p-4 transition-colors hover:bg-(--sage)/60">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-xs">
                        <span className="font-mono font-semibold text-(--forest)">{d.reference}</span>
                        <span className="text-(--slate)"> · {formatDate(d.dateCreation)}</span>
                      </p>
                      <StatutEtBon d={d} />
                    </div>
                    <p className="font-semibold text-(--ink)">
                      {d.nom} <span className="text-xs font-normal text-(--slate)">· {d.adresse}</span>
                    </p>
                    {/* Résumé des produits : 2 lignes au maximum */}
                    <p className="line-clamp-2 text-sm text-(--ink)">{resumeProduits(d)}</p>
                    <p className="text-xs text-(--slate)">
                      {nombreArticles(d)} article{nombreArticles(d) > 1 ? "s" : ""} · {d.lignes.length} produit
                      {d.lignes.length > 1 ? "s" : ""}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
            {/* « Afficher plus » remplace la pagination du tableau sur téléphone */}
            {resultats.length > nbCartes && (
              <div className="border-t border-(--line) p-4 md:hidden">
                <Button variant="secondary" className="w-full" onClick={() => setNbCartes(nbCartes + 10)}>
                  Afficher plus ({resultats.length - nbCartes} restante{resultats.length - nbCartes > 1 ? "s" : ""})
                </Button>
              </div>
            )}

            {/* Grand écran : le tableau (tri et pagination) */}
            <div className="hidden md:block">
              <DataTable
                columns={colonnes}
                rows={resultats}
                rowKey={(d) => d.id}
                onRowClick={(d) => router.push(`/devis-panier/${d.id}`)}
              />
            </div>
          </>
        )}
      </Card>
    </>
  );
}
