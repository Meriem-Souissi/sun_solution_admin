"use client";

import { useState, type ReactNode } from "react";
import { demarrerChargement } from "@/components/layout/BarreProgression";
import { cn } from "@/lib/cn";
import Icon from "./Icon";

/*
  Tableau réutilisable avec tri par colonne et pagination.

  `T` représente le type d'une ligne (un produit, un message…).
  Chaque colonne explique comment afficher une ligne (`render`)
  et, si elle est triable, quelle valeur comparer (`sortValue`).
*/

export type Column<T> = {
  key: string; // identifiant unique de la colonne
  header: string; // titre affiché en haut
  render: (row: T) => ReactNode; // contenu d'une cellule
  sortValue?: (row: T) => string | number; // si présent : colonne triable
  align?: "left" | "right";
  hideOnMobile?: boolean; // masquer la colonne sur mobile et tablette (visible à partir de 1280 px)
  // Classes de largeur appliquées à l'en-tête et aux cellules, par exemple :
  // "w-px whitespace-nowrap" → la colonne prend juste la largeur de son contenu
  // "min-w-48"               → la colonne ne descend pas sous cette largeur
  className?: string;
};

export default function DataTable<T>({
  columns,
  rows,
  rowKey,
  pageSize = 10,
  onRowClick,
  empty,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string; // identifiant unique d'une ligne
  pageSize?: number; // nombre de lignes par page
  onRowClick?: (row: T) => void; // clic sur une ligne (ex. : ouvrir la fiche)
  empty?: ReactNode; // affiché quand il n'y a aucune ligne
}) {
  // Colonne triée et sens du tri (null = pas de tri)
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);

  if (rows.length === 0 && empty) return <>{empty}</>;

  // 1. Tri des lignes
  let sortedRows = rows;
  const sortColumn = columns.find((c) => c.key === sortKey);
  if (sortColumn && sortColumn.sortValue) {
    const getValue = sortColumn.sortValue;
    sortedRows = [...rows].sort((a, b) => {
      const va = getValue(a);
      const vb = getValue(b);
      const result =
        typeof va === "number" && typeof vb === "number"
          ? va - vb
          : String(va).localeCompare(String(vb), "fr");
      return sortAsc ? result : -result;
    });
  }

  // Ouvre une ligne (clic ou clavier) : on affiche aussi la barre de progression
  function ouvrirLigne(row: T) {
    if (!onRowClick) return;
    demarrerChargement();
    onRowClick(row);
  }

  // 2. Découpage en pages
  const pageCount = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const currentPage = Math.min(page, pageCount); // évite une page vide après un filtre
  const start = (currentPage - 1) * pageSize;
  const visibleRows = sortedRows.slice(start, start + pageSize);

  // Clic sur un en-tête : tri croissant → décroissant → aucun tri
  function handleSort(key: string) {
    if (sortKey !== key) {
      setSortKey(key);
      setSortAsc(true);
    } else if (sortAsc) {
      setSortAsc(false);
    } else {
      setSortKey(null);
    }
  }

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-(--line) bg-(--cream)">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    "whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide text-(--slate)",
                    col.align === "right" ? "text-right" : "text-left",
                    col.hideOnMobile && "hidden xl:table-cell",
                    col.className,
                  )}
                >
                  {col.sortValue ? (
                    <button
                      type="button"
                      onClick={() => handleSort(col.key)}
                      className={cn(
                        "inline-flex items-center gap-1 uppercase cursor-pointer hover:text-(--forest)",
                        sortKey === col.key && "text-(--forest)",
                      )}
                    >
                      {col.header}
                      <SortIcon active={sortKey === col.key} asc={sortAsc} />
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {visibleRows.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => ouvrirLigne(row) : undefined}
                // Clavier : la ligne est atteignable avec Tab et s'ouvre avec Entrée ou Espace
                tabIndex={onRowClick ? 0 : undefined}
                onKeyDown={
                  onRowClick
                    ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault(); // Espace ne doit pas faire défiler la page
                          ouvrirLigne(row);
                        }
                      }
                    : undefined
                }
                className={cn(
                  "border-b border-(--line) last:border-b-0",
                  onRowClick &&
                    "cursor-pointer hover:bg-(--sage)/60 focus-visible:bg-(--sage)/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--forest)",
                )}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn(
                      "px-4 py-3.5 text-(--ink)",
                      col.align === "right" ? "text-right" : "text-left",
                      col.hideOnMobile && "hidden xl:table-cell",
                      col.className,
                    )}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pied du tableau : « 1–5 sur 9 » + boutons de pages */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-(--line) px-4 py-3 text-[13px] text-(--slate)">
        <span>
          {sortedRows.length === 0
            ? "Aucun résultat"
            : `${start + 1}–${Math.min(start + pageSize, sortedRows.length)} sur ${sortedRows.length}`}
        </span>

        {pageCount > 1 && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Page précédente"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
              className={pageButtonClass(false)}
            >
              <Icon name="chevron-left" size={15} />
            </button>

            {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setPage(n)}
                className={pageButtonClass(n === currentPage)}
              >
                {n}
              </button>
            ))}

            <button
              type="button"
              aria-label="Page suivante"
              disabled={currentPage === pageCount}
              onClick={() => setPage(currentPage + 1)}
              className={pageButtonClass(false)}
            >
              <Icon name="chevron-right" size={15} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// Style d'un bouton de pagination (la page en cours est en bleu)
function pageButtonClass(active: boolean) {
  return cn(
    "flex h-8 min-w-8 items-center justify-center rounded-lg px-2 font-semibold cursor-pointer disabled:cursor-default disabled:opacity-40",
    active ? "bg-(--forest) text-(--cream)" : "text-(--ink) hover:bg-(--sage)",
  );
}

// Petite flèche indiquant le sens du tri
function SortIcon({ active, asc }: { active: boolean; asc: boolean }) {
  if (!active) return <Icon name="chevrons-up-down" size={13} />;
  return <Icon name={asc ? "chevron-up" : "chevron-down"} size={13} />;
}
