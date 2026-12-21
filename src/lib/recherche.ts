/* Recherche commune à toutes les listes de l'admin. */

/** Met un texte en minuscules et enlève les accents : « Étude » → « etude ». */
export function normaliser(texte: string) {
  return texte
    .normalize("NFD") // sépare chaque lettre de son accent : « é » → « e » + « ´ »
    .replace(/[\u0300-\u036f]/g, "") // supprime les accents séparés
    .toLowerCase()
    .trim();
}

/** Vrai si l'un des champs contient le texte recherché (sans tenir compte des accents ni des majuscules). */
export function correspond(champs: string[], recherche: string) {
  const texte = normaliser(recherche);
  if (!texte) return true; // recherche vide : on garde tout
  return normaliser(champs.join(" ")).includes(texte);
}
