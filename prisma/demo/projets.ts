import type { CategorieProjet, Projet } from "@/types";

/* Projets RÉELS de Sun Solution — repris tels quels de la page /projets du site public
   (titres, puissances, descriptions, images, et le même ordre d'affichage).
   Seul le dernier (pompage-kairouan) est un brouillon d'exemple, jamais affiché sur le site. */

export const CATEGORIES_PROJET: CategorieProjet[] = ["Centrale", "Résidentiel", "Collectivité", "Agriculture", "Off-Grid"];

export const projets: Projet[] = [
  {
    id: "centrale-sidi-bouzid",
    titre: "Centrale Photovoltaïque",
    categorie: "Centrale",
    gouvernorat: "Sidi Bouzid",
    puissanceKwc: 1000,
    description: "Réalisation d'une centrale en régime d'autorisation.",
    image: "/images/projets/centrale.jpg",
    statut: "publie",
  },
  {
    id: "res-tunis",
    titre: "Autoconsommation Résidentielle",
    categorie: "Résidentiel",
    gouvernorat: "Tunis",
    puissanceKwc: 2.7,
    description: "Installation en toiture plate avec revente du surplus.",
    image: "/images/projets/residentiel.jpg",
    statut: "publie",
  },
  {
    id: "eclairage-zaghouan",
    titre: "Éclairage Public Solaire",
    categorie: "Collectivité",
    gouvernorat: "Zaghouan",
    puissanceKwc: 11,
    description: "Système autonome de luminaires LED par modules solaires.",
    image: "/images/projets/eclairage-public.jpg",
    statut: "publie",
  },
  {
    id: "pompage-gafsa",
    titre: "Pompage Solaire Photovoltaïque",
    categorie: "Agriculture",
    gouvernorat: "Gafsa",
    puissanceKwc: 52,
    description: "Extraction et distribution d'eau automatisée pour l'irrigation.",
    image: "/images/projets/pompage.jpg",
    statut: "publie",
  },
  {
    id: "tertiaire-mahdia",
    titre: "Toiture Solaire Tertiaire",
    categorie: "Off-Grid",
    gouvernorat: "Mahdia",
    puissanceKwc: 5.5,
    description:
      "Système autonome d’alimentation électrique d’une habitation par modules solaires photovoltaïques Off-Grid.",
    image: "/images/projets/installation-off-grid.jpg",
    statut: "publie",
  },
  {
    id: "centrale-palma",
    titre: "Centrale Photovoltaïque",
    categorie: "Centrale",
    gouvernorat: "Gafsa",
    puissanceKwc: 504,
    description:
      "Réalisation et accompagnement des projets de centrales photovoltaïques sous le régime d’autoproduction, de l’étude à la mise en service.",
    image: "/images/projets/centrale-gafsa.jpg",
    statut: "publie",
  },
  {
    id: "centrale-mecano",
    titre: "Centrale Solaire Photovoltaïque",
    categorie: "Centrale",
    gouvernorat: "Zaghouan",
    puissanceKwc: 165,
    description:
      "Réalisation et accompagnement des projets de centrales photovoltaïques sous le régime d’autoproduction, de l’étude à la mise en service.",
    image: "/images/projets/centrale-zaghouan.jpg",
    statut: "publie",
  },
  {
    // Exemple de brouillon (projet en cours de rédaction, non visible sur le site)
    id: "pompage-kairouan",
    titre: "Pompage Solaire pour Oliveraie",
    categorie: "Agriculture",
    gouvernorat: "Kairouan",
    puissanceKwc: 22,
    description: "Variateur INVT GD100-PV et champ de 40 modules pour l'irrigation d'une oliveraie de 15 hectares.",
    image: "/images/projets/pompage.jpg",
    statut: "brouillon",
  },
];
