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

/* ------------------------------------------------------------------
   Champs cherchés pour chaque rubrique : UNE seule liste par rubrique,
   utilisée par la recherche de la page ET par la recherche globale (barre du haut).
   Ainsi, les deux trouvent toujours exactement les mêmes résultats.
------------------------------------------------------------------ */

/** Études : référence (ET-2026-016), nom, téléphone, e-mail. */
export function champsEtude(e: { reference: string; nom: string; telephone: string; email: string }) {
  return [e.reference, e.nom, e.telephone, e.email];
}

/** Devis panier : référence (DP-2026-002), nom, téléphone, e-mail, n° du bon de livraison (commande livrée). */
export function champsDevisPanier(d: {
  reference: string;
  nom: string;
  telephone: string;
  email: string;
  statut: string;
  bonLivraison?: string | null;
}) {
  return [d.reference, d.nom, d.telephone, d.email, d.statut === "livree" ? (d.bonLivraison ?? "") : ""];
}

/** Messages : nom, e-mail, téléphone. */
export function champsMessage(m: { nom: string; email: string; telephone: string }) {
  return [m.nom, m.email, m.telephone];
}

/** Équipements : nom, catégorie, marque. */
export function champsProduit(p: { nom: string; categorie: string; marque: string }) {
  return [p.nom, p.categorie, p.marque];
}

/** Projets : titre, gouvernorat, catégorie. */
export function champsProjet(p: { titre: string; gouvernorat: string; categorie: string }) {
  return [p.titre, p.gouvernorat, p.categorie];
}
