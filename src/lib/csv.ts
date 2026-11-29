/*
  Export CSV directement dans le navigateur (aucun serveur nécessaire).
  Séparateur « ; » et encodage UTF-8 avec BOM : le fichier s'ouvre
  correctement dans Excel en français (accents compris).
*/

export function telechargerCSV(nomFichier: string, entetes: string[], lignes: string[][]) {
  // Met une valeur entre guillemets et double les guillemets internes
  const cellule = (valeur: string) => `"${valeur.replace(/"/g, '""')}"`;

  const contenu = [entetes, ...lignes].map((ligne) => ligne.map(cellule).join(";")).join("\n");

  // "﻿" = BOM : indique à Excel que le fichier est en UTF-8
  const blob = new Blob(["﻿" + contenu], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  // Création d'un lien temporaire, clic automatique, puis nettoyage
  const lien = document.createElement("a");
  lien.href = url;
  lien.download = nomFichier;
  lien.click();
  URL.revokeObjectURL(url);
}
