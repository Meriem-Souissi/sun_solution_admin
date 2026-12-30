"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { COULEURS_PROJET } from "@/components/dashboard/EtudesParMoisChart";
import { StatusBadge } from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import EmptyState from "@/components/ui/EmptyState";
import { SearchInput, Select } from "@/components/ui/Field";
import PageHeader from "@/components/ui/PageHeader";
import { telechargerCSV } from "@/lib/csv";
import { formatDate } from "@/lib/format";
import { champsEtude, correspond } from "@/lib/recherche";
import {
  ETUDE_STATUTS,
  TYPE_CLIENT_LABELS,
  TYPE_PROJET_LABELS,
} from "@/lib/statuts";
import type { EtudeResume, EtudeStatut, TypeClient, TypeProjet } from "@/types";

/* Liste des demandes d'étude : recherche, filtres, tri, export CSV. */

export default function EtudesList({
  etudes,
  maintenant,
}: {
  etudes: EtudeResume[]; // lues dans la base (sans les étapes 2 et 3 ni le devis)
  maintenant: string; // heure de référence calculée par la page (texte ISO)
}) {
  const router = useRouter();
  const reference = new Date(maintenant); // pour les filtres de période

  // Valeurs des filtres ("" = pas de filtre)
  const [recherche, setRecherche] = useState("");
  const [typeProjet, setTypeProjet] = useState("");
  const [typeClient, setTypeClient] = useState("");
  const [statut, setStatut] = useState("");
  const [periode, setPeriode] = useState(""); // "7", "30" (jours) ou "mois"
  // Sur téléphone : nombre de cartes affichées (10 de plus à chaque « Afficher plus »)
  const [nbCartes, setNbCartes] = useState(10);

  /* ---------- Application des filtres ---------- */
  const resultats = etudes.filter((e) => {
    // Recherche : référence, nom, téléphone, e-mail (sans tenir compte des accents) ; mêmes champs que la barre du haut
    if (!correspond(champsEtude(e), recherche)) return false;
    if (typeProjet && e.typeProjet !== typeProjet) return false;
    if (typeClient && e.typeClient !== typeClient) return false;
    if (statut && e.statut !== statut) return false;

    if (periode) {
      const date = new Date(e.dateCreation);
      if (periode === "mois") {
        if (
          date.getMonth() !== reference.getMonth() ||
          date.getFullYear() !== reference.getFullYear()
        )
          return false;
      } else {
        const joursEcoules =
          (reference.getTime() - date.getTime()) / (24 * 3_600_000);
        if (joursEcoules > Number(periode)) return false;
      }
    }
    return true;
  });

  const filtresActifs =
    recherche || typeProjet || typeClient || statut || periode;

  function reinitialiser() {
    setRecherche("");
    setTypeProjet("");
    setTypeClient("");
    setStatut("");
    setPeriode("");
  }

  // Export des demandes affichées (filtres appliqués)
  function exporter() {
    telechargerCSV(
      "etudes.csv",
      [
        "Référence",
        "Date",
        "Nom",
        "Téléphone",
        "E-mail",
        "Adresse",
        "Type de client",
        "Matricule",
        "Type de projet",
        "Statut",
      ],
      resultats.map((e) => [
        e.reference,
        formatDate(e.dateCreation),
        e.nom,
        e.telephone,
        e.email,
        e.adresse,
        TYPE_CLIENT_LABELS[e.typeClient],
        e.matricule ?? "",
        TYPE_PROJET_LABELS[e.typeProjet],
        ETUDE_STATUTS[e.statut].label,
      ]),
    );
  }

  /* ---------- Colonnes du tableau ----------
     Largeurs : « w-px whitespace-nowrap » = juste la largeur du contenu (colonnes courtes),
     « min-w-… » = largeur minimale pour éviter que le texte soit trop compressé. */
  const colonnes: Column<EtudeResume>[] = [
    {
      // Référence + date de réception dans la même cellule (gain de place).
      // Les références sont numérotées dans l'ordre d'arrivée : trier par
      // référence revient donc à trier par date.
      key: "reference",
      header: "Référence",
      className: "w-px whitespace-nowrap",
      sortValue: (e) => e.reference,
      render: (e) => (
        <div>
          <p className="font-mono text-xs font-semibold text-(--forest)">
            {e.reference}
          </p>
          <p className="text-xs text-(--slate)">{formatDate(e.dateCreation)}</p>
        </div>
      ),
    },
    {
      key: "client",
      header: "Client",
      className: "min-w-48", // colonne la plus importante : elle garde de la place
      sortValue: (e) => e.nom,
      render: (e) => (
        <div>
          <p className="font-semibold">{e.nom}</p>
          <p className="text-xs text-(--slate)">
            {TYPE_CLIENT_LABELS[e.typeClient]}
          </p>
        </div>
      ),
    },
    {
      key: "projet",
      header: "Type de projet",
      className: "whitespace-nowrap",
      sortValue: (e) => e.typeProjet,
      render: (e) => (
        <span className="flex items-center gap-2">
          <span
            className="h-2.5 w-2.5 rounded-sm"
            style={{ backgroundColor: COULEURS_PROJET[e.typeProjet] }}
          />
          {TYPE_PROJET_LABELS[e.typeProjet]}
        </span>
      ),
    },
    {
      key: "ville",
      header: "Ville",
      className: "whitespace-nowrap",
      hideOnMobile: true,
      sortValue: (e) => e.adresse,
      render: (e) => e.adresse,
    },
    {
      key: "telephone",
      header: "Téléphone",
      className: "w-px whitespace-nowrap",
      hideOnMobile: true,
      render: (e) => e.telephone,
    },
    {
      key: "statut",
      header: "Statut",
      className: "w-px whitespace-nowrap",
      // Tri dans l'ordre de la procédure (Nouveau → … → Gagné → Perdu),
      // grâce à la position du statut dans ETUDE_STATUTS
      sortValue: (e) => Object.keys(ETUDE_STATUTS).indexOf(e.statut),
      render: (e) => <StatusBadge statut={ETUDE_STATUTS[e.statut]} />,
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Demandes clients"
        title="Études"
        description="Demandes reçues via le formulaire « Demander une étude » du site."
        breadcrumb={[{ label: "Accueil", href: "/" }, { label: "Études" }]}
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
        {/* ----- Barre de filtres ----- */}
        <div className="grid gap-3 border-b border-(--line) p-4 md:grid-cols-2 xl:grid-cols-6">
          <SearchInput
            className="md:col-span-2"
            placeholder="Référence, nom, téléphone, e-mail…"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
          />
          <Select
            aria-label="Type de projet"
            value={typeProjet}
            onChange={(e) => setTypeProjet(e.target.value)}
            placeholder="Tous les projets"
            options={(Object.keys(TYPE_PROJET_LABELS) as TypeProjet[]).map(
              (t) => ({ value: t, label: TYPE_PROJET_LABELS[t] }),
            )}
          />
          <Select
            aria-label="Type de client"
            value={typeClient}
            onChange={(e) => setTypeClient(e.target.value)}
            placeholder="Tous les clients"
            options={(Object.keys(TYPE_CLIENT_LABELS) as TypeClient[]).map(
              (t) => ({ value: t, label: TYPE_CLIENT_LABELS[t] }),
            )}
          />
          <Select
            aria-label="Statut"
            value={statut}
            onChange={(e) => setStatut(e.target.value)}
            placeholder="Tous les statuts"
            options={(Object.keys(ETUDE_STATUTS) as EtudeStatut[]).map((s) => ({
              value: s,
              label: ETUDE_STATUTS[s].label,
            }))}
          />
          <Select
            aria-label="Période"
            value={periode}
            onChange={(e) => setPeriode(e.target.value)}
            placeholder="Toutes les dates"
            options={[
              { value: "7", label: "7 derniers jours" },
              { value: "30", label: "30 derniers jours" },
              { value: "mois", label: "Ce mois-ci" },
            ]}
          />
        </div>

        {/* Nombre de résultats + réinitialisation */}
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px] text-(--slate)">
          <span>
            <strong className="text-(--ink)">{resultats.length}</strong> demande
            {resultats.length > 1 ? "s" : ""}
            {filtresActifs ? " correspondant aux filtres" : " au total"}
          </span>
          {filtresActifs && (
            <Button variant="ghost" size="sm" icon="x" onClick={reinitialiser}>
              Réinitialiser
            </Button>
          )}
        </div>

        {resultats.length === 0 ? (
          <EmptyState
            icon="search"
            title="Aucune demande trouvée"
            description="Essayez une autre recherche ou réinitialisez les filtres."
            action={
              <Button variant="secondary" onClick={reinitialiser}>
                Réinitialiser les filtres
              </Button>
            }
          />
        ) : (
          <>
            {/* Téléphone et petite tablette (sous 960 px) : une carte par demande, sans barre horizontale */}
            <ul className="divide-y divide-(--line) border-t border-(--line) md:hidden">
              {resultats.slice(0, nbCartes).map((e) => (
                <li key={e.id}>
                  <Link href={`/etudes/${e.id}`} className="block space-y-1.5 p-4 transition-colors hover:bg-(--sage)/60">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-xs">
                        <span className="font-mono font-semibold text-(--forest)">{e.reference}</span>
                        <span className="text-(--slate)"> · {formatDate(e.dateCreation)}</span>
                      </p>
                      <StatusBadge statut={ETUDE_STATUTS[e.statut]} />
                    </div>
                    <p className="font-semibold text-(--ink)">
                      {e.nom} <span className="text-xs font-normal text-(--slate)">· {TYPE_CLIENT_LABELS[e.typeClient]}</span>
                    </p>
                    <p className="flex items-center gap-2 text-sm text-(--ink)">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: COULEURS_PROJET[e.typeProjet] }} />
                      {TYPE_PROJET_LABELS[e.typeProjet]}
                    </p>
                    <p className="text-xs text-(--slate)">
                      {e.adresse} · {e.telephone}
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
                rowKey={(e) => e.id}
                pageSize={10}
                onRowClick={(e) => router.push(`/etudes/${e.id}`)}
              />
            </div>
          </>
        )}
      </Card>
    </>
  );
}
