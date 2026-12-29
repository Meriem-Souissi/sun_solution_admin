/*
  Pages du site public proposées dans le champ « Lien » d'une nouveauté.

  Liste fixe : elle ne change que si on ajoute une page au site.
  (Les fiches techniques, elles, viennent des produits de la base.)
  Fichier partagé : utilisable par le navigateur et par le serveur.
*/

/** Un lien proposé : l'adresse enregistrée, et le texte affiché dans la liste. */
export type LienSuggere = { valeur: string; label: string };

export const LIENS_SITE: LienSuggere[] = [
  { valeur: "/devis", label: "Page « Demander une étude »" },
  { valeur: "/equipements", label: "Page « Équipements »" },
  { valeur: "/projets", label: "Page « Projets »" },
  { valeur: "/#contact", label: "Formulaire de contact" },
  { valeur: "/calculateurs/module", label: "Calculateur de modules" },
  { valeur: "/calculateurs/onduleur", label: "Calculateur d'onduleur" },
  { valeur: "/calculateurs/batterie", label: "Calculateur de batterie" },
  { valeur: "/calculateurs/variateur", label: "Calculateur de variateur" },
];
