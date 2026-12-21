/* Recherche commune à toutes les listes de l'admin. */

/** Met un texte en minuscules, enlève les accents et les espaces : « Étude 2 » → « etude2 ». */
export function normaliser(texte: string) {
  return texte
    .normalize("NFD") // sépare chaque lettre de son accent : « é » → « e » + « ´ »
    .replace(/[\u0300-\u036f]/g, "") // supprime les accents séparés
    .replace(/\s/g, "") // supprime les espaces : « 58 404 » → « 58404 »
    .toLowerCase();
}

/** Vrai si l'un des champs contient le texte recherché (sans tenir compte des accents, des majuscules ni des espaces). */
export function correspond(champs: string[], recherche: string) {
  const texte = normaliser(recherche);
  if (!texte) return true; // recherche vide : on garde tout
  // On teste chaque champ séparément, pour ne pas mélanger la fin d'un champ avec le début du suivant
  return champs.some((champ) => normaliser(champ).includes(texte));
}
